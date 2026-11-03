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
    assert.equal(await SelectionRecord.countDocuments({collegeId}),1);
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
