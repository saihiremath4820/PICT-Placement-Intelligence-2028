// This suite never loads dotenv and refuses every URI except a loopback test database.
const test=require("node:test");
const assert=require("node:assert/strict");
const {randomUUID}=require("node:crypto");
const mongoose=require("mongoose");
const jwt=require("jsonwebtoken");
const app=require("../src/app");
const User=require("../src/models/User");
const Company=require("../src/models/Company");
const Drive=require("../src/models/Drive");
const OfferRecord=require("../src/models/OfferRecord");
const PlacementUpdate=require("../src/models/PlacementUpdate");
const SelectionRecord=require("../src/models/SelectionRecord");
const StudentRoster=require("../src/models/StudentRoster");
const StudentStageEvent=require("../src/models/StudentStageEvent");
const AuditLog=require("../src/models/AuditLog");
const FeedbackSubmission=require("../src/models/FeedbackSubmission");
const BatchCoverage=require("../src/models/BatchCoverage");
const {publishScheduledUpdates}=require("../src/services/scheduledUpdates");

const mongoUri=process.env.PICT_TEST_MONGO_URI;
function assertIsolatedLocalTestUri(uri){
  const parsed=new URL(uri);
  const host=parsed.hostname.toLowerCase();
  if(!["localhost","127.0.0.1","::1"].includes(host))throw new Error("PICT_TEST_MONGO_URI must point to localhost/loopback");
  if(parsed.pathname.replace(/^\//,"")!=="pict_placement_intelligence_test")throw new Error("PICT_TEST_MONGO_URI must use database pict_placement_intelligence_test");
  if(parsed.protocol!=="mongodb:")throw new Error("Use a local mongodb:// test URI; mongodb+srv is not permitted");
}
async function request(base,path,token,method="GET",body){
  const response=await fetch(`${base}${path}`,{method,headers:{...(body?{"content-type":"application/json"}:{}),...(token?{authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined});
  const payload=await response.json().catch(()=>({}));
  return {response,payload};
}

test("isolated Mongo API workflows persist and retrieve authorized records",{skip:!mongoUri&&"Set PICT_TEST_MONGO_URI to a local isolated MongoDB test database to run"},async(t)=>{
  assertIsolatedLocalTestUri(mongoUri);
  const oldSecret=process.env.JWT_SECRET;
  const oldCollege=process.env.COLLEGE_ID;
  const secret=`test-${randomUUID()}`;
  process.env.JWT_SECRET=secret;
  const collegeId=`PICT-TEST-${randomUUID()}`;
  process.env.COLLEGE_ID=collegeId;
  const suffix=randomUUID();
  let server;
  let admin;
  let student;
  try{
    await mongoose.connect(mongoUri,{serverSelectionTimeoutMS:3000});
    admin=await User.create({collegeId,fullName:"Isolated Test Admin",email:`admin-${suffix}@test.invalid`,passwordHash:"test-only",role:"admin",active:true});
    student=await User.create({collegeId,fullName:"Isolated Test Student",email:`student-${suffix}@test.invalid`,passwordHash:"test-only",role:"student",active:true});
    const adminToken=jwt.sign({sub:String(admin._id),collegeId},secret,{expiresIn:"10m"});
    const studentToken=jwt.sign({sub:String(student._id),collegeId},secret,{expiresIn:"10m"});
    server=app.listen(0);
    const base=`http://127.0.0.1:${server.address().port}/api`;

    let result=await request(base,"/admin/companies",studentToken,"POST",{name:`Test Company ${suffix}`});
    assert.equal(result.response.status,403,"student cannot create companies");

    result=await request(base,"/admin/companies",adminToken,"POST",{name:`Test Company ${suffix}`,website:"https://example.test",description:"Isolated fixture"});
    assert.equal(result.response.status,201);const companyId=result.payload.data._id;
    await Company.findByIdAndUpdate(companyId,{$set:{visibility:"public",publicationApprovalStatus:"approved",reviewStatus:"reviewed"}});
    result=await request(base,`/admin/companies/${companyId}`,adminToken,"PATCH",{description:"Updated fixture"});
    assert.equal(result.response.status,200);assert.equal(result.payload.data.description,"Updated fixture");

    const driveId=`drive-${suffix}`;
    result=await request(base,"/admin/drives",adminToken,"POST",{companyId,driveId,title:"Fixture internship",batch:"2028",driveType:"internship",published:true,minimumCgpa:7.5,eligibleBranches:["IT"],stipend:0,stipendPeriod:"monthly"});
    assert.equal(result.response.status,201);const driveRecordId=result.payload.data._id;
    result=await request(base,`/admin/drives/${driveRecordId}`,adminToken,"PATCH",{companyId,driveId,title:"Updated internship",batch:"2028",driveType:"internship",published:true,minimumCgpa:7.5});
    assert.equal(result.response.status,200);assert.equal(result.payload.data.title,"Updated internship");
    const privateSelectionName="Synthetic Private Selection Identity";
    await SelectionRecord.create({
      collegeId,batch:"2028",recordId:`public-summary-${suffix}`,
      studentNameSnapshot:privateSelectionName,company:`Test Company ${suffix}`,driveId,
      selectionType:"internship",selectionStatus:"selected_announced",
      sourceMatchStatus:"matched_in_original_chat_export",
      branchAttributionStatus:"pending_official_student_master_match",
      visibility:"campus",publicationApprovalStatus:"pending"
    });

    result=await request(base,"/admin/offers",adminToken,"POST",{recordId:`offer-${suffix}`,company:`Test Company ${suffix}`,driveId,offerType:"full_time",sourceType:"new_hire",status:"hired",amount:0,currency:"INR",amountUnit:"INR_LPA",compensationPeriod:"annual",compensationStatus:"confirmed"});
    assert.equal(result.response.status,201);assert.equal(String(result.payload.data.companyId),String(companyId));assert.equal(String(result.payload.data.driveRecordId),String(driveRecordId));
    result=await request(base,`/admin/offers/${result.payload.data._id}`,adminToken,"PATCH",{status:"accepted",verificationStatus:"verified"});
    assert.equal(result.response.status,200);assert.equal(result.payload.data.status,"accepted");
    result=await request(base,`/admin/offers/${result.payload.data._id}/approval`,adminToken,"PATCH",{publicationApprovalStatus:"approved",visibility:"public"});
    assert.equal(result.response.status,200);
    result=await request(base,"/public/selection-summary",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.sourceReportedSelectionRecords,1);
    assert.equal(result.payload.suppressedRecordCount,1);
    assert.equal(result.payload.cohorts.length,0);
    assert.equal(JSON.stringify(result.payload).includes(privateSelectionName),false);
    assert.equal(JSON.stringify(result.payload).includes("studentNameSnapshot"),false);
    result=await request(base,"/public/companies?sort=name",null);
    assert.equal(result.response.status,200);assert.equal(result.payload.summary.fullTimeOfferRecords,1,JSON.stringify(result.payload));assert.equal(result.payload.summary.fullTimeCtc[0].median,0);assert.equal(result.payload.data[0].outcomes.fullTimeOffers,1);

    const roster=await StudentRoster.create({collegeId,batch:"2028",fullName:"Synthetic Stage Student",normalizedName:"synthetic stage student",rollNumber:`stage-${suffix}`,branch:"IT",sourceFile:"isolated test fixture",importedBy:admin._id});
    result=await request(base,"/admin/stage-events",adminToken,"POST",{eventId:`stage-${suffix}`,studentRosterId:String(roster._id),company:`Test Company ${suffix}`,driveId,stage:"Technical interview",status:"passed",verificationStatus:"verified",visibility:"public",publicationApprovalStatus:"approved",sourceReference:"synthetic test evidence"});
    assert.equal(result.response.status,201);assert.equal(String(result.payload.data.driveRecordId),String(driveRecordId));
    result=await request(base,"/admin/stage-events",adminToken,"GET");
    assert.equal(result.response.status,200);assert.equal(result.payload.data.length,1);
    result=await request(base,"/public/analytics/selections",null);
    assert.equal(result.response.status,200);assert.equal(result.payload.recordedStageBreakdown[0].uniqueStudents,1);assert.equal(JSON.stringify(result.payload).includes("studentRosterId"),false);

    result=await request(base,"/admin/updates",adminToken,"POST",{companyId,companyName:`Test Company ${suffix}`,driveId,category:"drive_announced",title:"Fixture update",summary:"Draft update",occurredAt:new Date().toISOString(),status:"draft",sourceReference:"test fixture"});
    assert.equal(result.response.status,201);const updateId=result.payload.data._id;
    result=await request(base,`/admin/updates/${updateId}`,adminToken,"PATCH",{status:"published"});
    assert.equal(result.response.status,200);assert.equal(result.payload.data.status,"published");
    const scheduled=await PlacementUpdate.create({collegeId,batch:"2028",updateId:`scheduled-${suffix}`,companyName:`Test Company ${suffix}`,driveId,category:"other",title:"Due scheduled fixture",summary:"Due",occurredAt:new Date(),scheduledAt:new Date(Date.now()-1000),status:"scheduled",createdBy:admin._id,updatedBy:admin._id});
    assert.equal(await publishScheduledUpdates(),1);
    assert.equal((await PlacementUpdate.findById(scheduled._id).lean()).status,"published");

    const importRow={recordId:`selection-${suffix}`,studentName:"Synthetic Isolated Student",company:`Test Company ${suffix}`,driveId,selectionType:"internship",selectionStatus:"shortlisted"};
    result=await request(base,"/admin/imports/preview",adminToken,"POST",{kind:"selections",records:[importRow,importRow]});
    assert.equal(result.response.status,200);assert.equal(result.payload.errorCount,1,"in-file duplicate is rejected");assert.equal(result.payload.validCount,1);
    result=await request(base,"/admin/imports/confirm",adminToken,"POST",{kind:"selections",records:result.payload.previewRecords,previewToken:result.payload.previewToken});
    assert.equal(result.response.status,201);assert.equal(result.payload.inserted,1);
    result=await request(base,"/admin/imports/preview",adminToken,"POST",{kind:"selections",records:[importRow]});
    assert.equal(result.payload.existingCount,1,"existing record is detected before confirmation");

    result=await request(base,"/public/feedback",null,"POST",{kind:"correction",company:`Test Company ${suffix}`,driveId,field:"duration",note:"Test correction",proposedCorrection:"12 weeks"});
    assert.equal(result.response.status,201);const feedbackId=result.payload.id;
    result=await request(base,`/admin/submissions/${feedbackId}`,adminToken,"PATCH",{status:"resolved",adminNote:"Checked fixture"});
    assert.equal(result.response.status,200);assert.equal(result.payload.data.status,"resolved");

    result=await request(base,"/admin/audit?limit=100",adminToken);
    assert.equal(result.response.status,200);assert.ok(result.payload.data.some(row=>row.entityType==="OfferRecord"));assert.ok(result.payload.data.some(row=>row.action==="feedback_review"));assert.ok(result.payload.data.some(row=>row.action==="scheduled_publish"));
    result=await request(base,`/admin/drives/${driveRecordId}/archive`,adminToken,"POST",{confirmed:true});assert.equal(result.response.status,200);assert.equal(result.payload.data.published,false);
    result=await request(base,`/admin/companies/${companyId}/archive`,adminToken,"POST",{confirmed:true});assert.equal(result.response.status,200);assert.equal(result.payload.data.archived,true);
    assert.equal(await SelectionRecord.countDocuments({collegeId}),2);
    assert.equal(await BatchCoverage.countDocuments({collegeId}),0);
    t.after(async()=>{
      await Promise.all([AuditLog,FeedbackSubmission,StudentStageEvent,SelectionRecord,OfferRecord,PlacementUpdate,Drive,Company,StudentRoster,User,BatchCoverage].map(Model=>Model.deleteMany({collegeId})));
      await mongoose.disconnect();
      if(server)await new Promise(resolve=>server.close(resolve));
      if(oldSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=oldSecret;
      if(oldCollege===undefined)delete process.env.COLLEGE_ID;else process.env.COLLEGE_ID=oldCollege;
    });
  }catch(error){
    if(server)await new Promise(resolve=>server.close(resolve));
    if(mongoose.connection.readyState===1){
      await Promise.all([AuditLog,FeedbackSubmission,StudentStageEvent,SelectionRecord,OfferRecord,PlacementUpdate,Drive,Company,StudentRoster,User,BatchCoverage].map(Model=>Model.deleteMany({collegeId})));
      await mongoose.disconnect();
    }
    if(oldSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=oldSecret;
    if(oldCollege===undefined)delete process.env.COLLEGE_ID;else process.env.COLLEGE_ID=oldCollege;
    throw error;
  }
});


test("PICT public release publishes the source catalogue and aggregate-only selection counts", { skip: !mongoUri && "Set PICT_TEST_MONGO_URI to a local isolated MongoDB test database to run" }, async (t) => {
  assertIsolatedLocalTestUri(mongoUri);
  const priorSecret=process.env.JWT_SECRET;
  const priorCollege=process.env.COLLEGE_ID;
  const secret=`pict-release-test-${randomUUID()}`;
  process.env.JWT_SECRET=secret;
  process.env.COLLEGE_ID="PICT";
  let server;
  const collegeId="PICT";
  const batch="2028";
  try{
    await mongoose.connect(mongoUri,{serverSelectionTimeoutMS:5000});
    await Promise.all([
      User.deleteMany({collegeId}),
      Company.deleteMany({collegeId,sourceCatalog:"pict_2028"}),
      Drive.deleteMany({collegeId,sourceCatalog:"pict_2028"}),
      SelectionRecord.deleteMany({collegeId,batch}),
      AuditLog.deleteMany({collegeId})
    ]);

    const admin=await User.create({collegeId,fullName:"PICT Release Test Admin",email:"pict-release-admin@test.invalid",passwordHash:"test-only",role:"admin",active:true});
    const token=jwt.sign({sub:String(admin._id),collegeId},secret,{expiresIn:"10m"});
    const companyNames=["Barclays","Bloomberg","Cognisphere","Finarkein","General Mills","Siemens","TUF","BMC Helix","BNY","Mastercard","Dell Technologies"];
    const companies=await Company.insertMany(companyNames.map((name,index)=>({
      collegeId,name,normalizedName:name.toLowerCase().replace(/[^a-z0-9]+/g," ").trim(),
      sourceCompanyId:`release-fixture-${index}`,sourceCatalog:"pict_2028",
      organizationType:name==="Dell Technologies"?"competition_organizer":"employer",
      identityVerificationStatus:"name_as_stated_in_source_pending_official_verification",
      visibility:"campus",publicationApprovalStatus:"pending",reviewStatus:"pending_review"
    })));
    const companyByName=new Map(companies.map(row=>[row.name,row]));
    const detailed=[
      ["Barclays","barclays-fixture-drive","third_year"],
      ["Bloomberg","bloomberg-fixture-drive","third_year"],
      ["Cognisphere","cognisphere-fixture-drive","third_year"],
      ["Finarkein","finarkein-fixture-drive","third_year"],
      ["General Mills","general-mills-fixture-drive","third_year"],
      ["Siemens","siemens-second-year-fixture-drive","second_year"],
      ["Siemens","siemens-third-year-fixture-drive","third_year"],
      ["TUF","tuf-fixture-drive","third_year"]
    ];
    const historicalDeadline=new Date("2026-10-01T10:00:00.000Z");
    await Drive.insertMany(detailed.map(([companyName,driveId,period],index)=>({
      collegeId,batch,companyId:companyByName.get(companyName)._id,companyName,driveId,
      sourceCatalog:"pict_2028",recordKind:"internship_drive",driveType:"internship",
      title:`${companyName} Internship Fixture`,eligibleBranchesText:"All Branches",
      sourceEligibility:{
        academicCriteria:[{metric:"cgpa",operator:">=",value:7.0,sourceText:"CGPA: 7 and above"}],
        backlogRule:{type:"no_active_backlogs",sourceText:"No active backlogs"}
      },
      sourceStipend:{amount:25000,currency:"INR",period:"month",sourceText:"INR 25,000 per month"},
      sourceDuration:"8 weeks",sourcePpoMention:null,
      applicationState:"deadline_passed",sourceAcademicPeriod:period,
      academicPeriodBasis:"Isolated test fixture source classification",
      dateAnnounced:new Date("2026-08-01T10:00:00.000Z"),
      registrationDeadline:historicalDeadline,status:"closed",
      sourceEvidence:[{lineStart:index+1,lineEnd:index+3,date:new Date("2026-08-01T10:00:00.000Z"),messageKind:"internship_notice"}],
      reviewStatus:"pending_review",verificationStatus:"unverified",published:false
    })));
    const selectionOnly=[
      ["Barclays","barclays-selection-only-fixture-1"],
      ["BNY","bny-selection-only-fixture"],
      ["Mastercard","mastercard-selection-only-fixture"],
      ["BMC Helix","bmc-selection-only-fixture"]
    ];
    await Drive.insertMany(selectionOnly.map(([companyName,driveId])=>({
      collegeId,batch,companyId:companyByName.get(companyName)._id,companyName,driveId,
      sourceCatalog:"pict_2028",recordKind:"selection_only",driveType:"internship",
      status:"not_known",applicationState:"not_stated",published:false,
      reviewStatus:"pending_review",verificationStatus:"unverified"
    })));

    const selectionGroups=[
      ["Barclays",31],["Mastercard",26],["Siemens",19],
      ["General Mills",7],["BNY",5],["BMC Helix",2],["Bloomberg",2]
    ];
    const selectionRows=[];
    let sequence=0;
    for(const [company,count] of selectionGroups){
      for(let index=0;index<count;index++){
        sequence++;
        selectionRows.push({
          collegeId,batch,recordId:`release-selection-${sequence}`,
          studentNameSnapshot:`Synthetic Student ${sequence}`,
          company,driveId:detailed.find(row=>row[0]===company)?.[1]||selectionOnly.find(row=>row[0]===company)?.[1]||"selection-only-fixture",
          selectionType:"internship",selectionStatus:"selected_announced",
          sourceMatchStatus:"matched_in_original_chat_export",
          branchAttributionStatus:"pending_official_student_master_match",
          visibility:"campus",publicationApprovalStatus:"pending"
        });
      }
    }
    selectionRows.push({
      collegeId,batch,recordId:"release-selection-withheld",
      studentNameSnapshot:"Synthetic Withheld Student",
      company:"TUF",driveId:"tuf-fixture-drive",selectionType:"internship",
      selectionStatus:"selected_announced",sourceMatchStatus:"matched_in_original_chat_export",
      branchAttributionStatus:"pending_official_student_master_match",
      visibility:"private",publicationApprovalStatus:"rejected"
    });
    await SelectionRecord.insertMany(selectionRows);
    assert.equal(selectionRows.length,93);

    server=app.listen(0);
    const base=`http://127.0.0.1:${server.address().port}/api`;
    let result=await request(base,"/admin/source-publication/preview",token);
    assert.equal(result.response.status,200,JSON.stringify(result.payload));
    assert.equal(result.payload.ready,true,JSON.stringify(result.payload.checks));
    assert.equal(result.payload.checks.companyAndOrganizerProfiles,11);
    assert.equal(result.payload.checks.companiesWithDetailedInternshipNotices,7);
    assert.equal(result.payload.checks.detailedInternshipDrives,8);
    assert.equal(result.payload.checks.sourceSelectionRecords,93);
    assert.equal(result.payload.checks.pendingCampusSelections,92);
    assert.equal(result.payload.checks.withheldPrivateOrRejectedSelections,1);
    assert.equal(result.payload.checks.selectionOnlyCohortsKeptOutOfJobDirectory,4);
    assert.ok(result.payload.previewToken);

    result=await request(base,"/admin/source-publication/confirm",token,"POST",{previewToken:result.payload.previewToken});
    assert.equal(result.response.status,200,JSON.stringify(result.payload));
    assert.equal(result.payload.companyAndOrganizerProfilesPublished,11);
    assert.equal(result.payload.detailedInternshipDrivesPublished,8);
    assert.equal(result.payload.selectionOnlyCohortsPublished,0);
    assert.equal(result.payload.studentSelectionRecordsModified,0);
    assert.equal(result.payload.studentNamesPublished,0);

    const publishedCompanies=await Company.find({collegeId,sourceCatalog:"pict_2028",visibility:"public",publicationApprovalStatus:"approved"});
    const publishedDrives=await Drive.find({collegeId,sourceCatalog:"pict_2028",recordKind:"internship_drive",published:true});
    const selectionOnlyDrives=await Drive.find({collegeId,sourceCatalog:"pict_2028",recordKind:"selection_only",published:true});
    assert.equal(publishedCompanies.length,11);
    assert.equal(publishedDrives.length,8);
    assert.equal(selectionOnlyDrives.length,0);
    assert.equal(await SelectionRecord.countDocuments({collegeId,batch}),93);
    assert.equal(await SelectionRecord.countDocuments({collegeId,batch,visibility:"campus",publicationApprovalStatus:"pending"}),92);

    result=await request(base,"/public/overview",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.driveCount,8);
    assert.equal(result.payload.companyCount,7);
    assert.equal(result.payload.secondYearDrives,1);
    assert.equal(result.payload.thirdYearInternshipDrives,7);

    result=await request(base,"/public/companies?limit=20&sort=name",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.total,11);
    assert.equal(result.payload.summary.internshipDrives,8);
    assert.equal(result.payload.summary.selectionOnlyCompanies,3);
    assert.equal(result.payload.summary.competitionOrganizers,1);
    assert.equal(result.payload.data.some(row=>row.name==="Dell Technologies"&&row.selectionSummary.classification==="competition_organizer"),true);

    result=await request(base,"/public/selection-summary",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.sourceReportedSelectionRecords,92);
    assert.equal(result.payload.rosterMatchedRecords,0);
    assert.equal(result.payload.cohorts.length,5);
    assert.equal(result.payload.suppressedCohortCount,2);
    assert.equal(result.payload.suppressedRecordCount,4);
    const publicSelectionJson=JSON.stringify(result.payload);
    assert.equal(publicSelectionJson.includes("Synthetic Student"),false);
    assert.equal(publicSelectionJson.includes("studentNameSnapshot"),false);
    assert.equal(publicSelectionJson.includes("rollNumber"),false);

    result=await request(base,"/public/companies/bmc-helix",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.data.cohortType,"selection_only_cohort");
    assert.equal(result.payload.data.selectionSummary.suppressed,true);
    assert.equal(result.payload.data.drives.length,0);

    result=await request(base,"/public/companies/dell-technologies",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.data.cohortType,"competition_organizer");
    assert.equal(result.payload.data.drives.length,0);

    result=await request(base,"/public/drives/siemens-third-year-fixture-drive",null);
    assert.equal(result.response.status,200);
    assert.equal(result.payload.data.status,"closed");
    assert.equal(result.payload.data.sourceStipend.sourceText,"INR 25,000 per month");
    assert.equal(result.payload.data.driveDate,null);

    const audit=await AuditLog.find({collegeId,action:{$in:["public_catalog_release","public_drive_release"]}});
    assert.equal(audit.length,2);
  }finally{
    if(server)await new Promise(resolve=>server.close(resolve));
    if(mongoose.connection.readyState===1){
      await Promise.all([AuditLog,FeedbackSubmission,StudentStageEvent,SelectionRecord,OfferRecord,PlacementUpdate,Drive,Company,StudentRoster,User,BatchCoverage].map(Model=>Model.deleteMany({collegeId})));
      await mongoose.disconnect();
    }
    if(priorSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=priorSecret;
    if(priorCollege===undefined)delete process.env.COLLEGE_ID;else process.env.COLLEGE_ID=priorCollege;
  }
});
