// Synthetic fixture tooling. Deliberately does not load dotenv or print MongoDB URIs.
const mongoose=require("mongoose");
const bcrypt=require("bcryptjs");
const {createHash}=require("node:crypto");
const {assertDemoMode,DEMO_COLLEGE_ID}=require("../src/services/demoSafety");
const Company=require("../src/models/Company");
const Drive=require("../src/models/Drive");
const SelectionRecord=require("../src/models/SelectionRecord");
const StudentRoster=require("../src/models/StudentRoster");
const StudentStageEvent=require("../src/models/StudentStageEvent");
const PlacementUpdate=require("../src/models/PlacementUpdate");
const FeedbackSubmission=require("../src/models/FeedbackSubmission");
const BatchCoverage=require("../src/models/BatchCoverage");
const AuditLog=require("../src/models/AuditLog");
const User=require("../src/models/User");

const ORIGIN="synthetic_demo";
const mark={collegeId:DEMO_COLLEGE_ID,dataOrigin:ORIGIN};
const branches=["CE","IT","ENTC","ECE","AIDS"];
const companyDefs=[
  {id:"DEMO-COMP-01",name:"DEMO Juniper Labs",description:"Synthetic fixture company. Not a real recruiter or PICT outcome."},
  {id:"DEMO-COMP-02",name:"DEMO Cedar Robotics",description:"Synthetic fixture company. All details are invented for interface testing."},
  {id:"DEMO-COMP-03",name:"DEMO Prism Data",description:"Synthetic fixture company. All details are invented for interface testing."},
  {id:"DEMO-COMP-04",name:"DEMO Northstar Systems",description:"Synthetic fixture company. Not a real recruiter or PICT outcome."},
  {id:"DEMO-COMP-05",name:"DEMO Riverstone Software",description:"Synthetic fixture company. Not a real recruiter or PICT outcome."}
];
const driveDefs=[
  ["DEMO-COMP-01","DEMO-DRIVE-001","Second-year software internship", "internship", "2026-06-11",["IT","CE"],7.0,30000,"monthly","10 weeks",true],
  ["DEMO-COMP-01","DEMO-DRIVE-002","Third-year backend internship", "internship", "2026-06-12",["IT","CE","AIDS"],7.5,45000,"monthly","12 weeks",true],
  ["DEMO-COMP-02","DEMO-DRIVE-003","Embedded systems internship", "internship", "2026-07-18",["ENTC","ECE"],null,35000,"monthly","8 weeks",true],
  ["DEMO-COMP-02","DEMO-DRIVE-004","Robotics research internship", "internship", "2026-08-03",["ENTC","ECE","CE"],8.0,null,"not_disclosed","10 weeks",false],
  ["DEMO-COMP-03","DEMO-DRIVE-005","Data engineering internship", "internship", "2026-08-21",["IT","AIDS"],7.25,50000,"monthly","12 weeks",true],
  ["DEMO-COMP-03","DEMO-DRIVE-006","Analytics internship", "internship", "2026-09-05",["IT","CE","AIDS"],null,40000,"monthly","8 weeks",true],
  ["DEMO-COMP-04","DEMO-DRIVE-007","Hardware validation internship", "internship", "2026-09-17",["ENTC","ECE"],7.0,25000,"monthly","6 weeks",false],
  ["DEMO-COMP-04","DEMO-DRIVE-008","Cloud engineering internship", "internship", "2026-10-02",["IT","CE"],8.5,60000,"monthly","12 weeks",true],
  ["DEMO-COMP-05","DEMO-DRIVE-009","Applied AI internship", "internship", "2026-10-20",["AIDS","IT","ENTC"],7.5,55000,"monthly","10 weeks",true],
  ["DEMO-COMP-05","DEMO-DRIVE-010","Software quality internship", "internship", "2026-11-01",["CE","IT","ECE"],null,35000,"monthly","8 weeks",false],
  ["DEMO-COMP-05","DEMO-DRIVE-011","Research assistant opportunity", "other", null,["AIDS","ENTC"],null,null,"not_disclosed","Not specified",false]
];
const dates=rows=>rows.map(row=>new Date(`${row}T12:00:00+05:30`));
const enumOrNull=value=>value==="yes"?true:value==="no"?false:null;
async function upsert(Model,filter,value){await Model.updateOne(filter,{$set:value}, {upsert:true,runValidators:true});}
async function run(){
  const action=process.argv[2];if(!["seed","cleanup","create-admin"].includes(action))throw new Error("Choose seed, cleanup or create-admin.");
  const uri=process.env.PICT_DEMO_MONGO_URI;
  assertDemoMode({uri,collegeId:process.env.COLLEGE_ID,enabled:process.env.PICT_DEMO_MODE});
  const confirm=process.argv.includes("--confirm");
  if(action==="seed"&&!confirm){console.log(`Dry run only. Target is loopback database pict_placement_intelligence_demo, tenant ${DEMO_COLLEGE_ID}. Re-run with --confirm to write ${companyDefs.length} synthetic companies, ${driveDefs.length} drives and related demo records.`);return;}
  if(action==="cleanup"){await mongoose.connect(uri);try{if(confirm)await cleanup();else{const models=[Company,Drive,SelectionRecord,StudentRoster,StudentStageEvent,PlacementUpdate,FeedbackSubmission,BatchCoverage,AuditLog,User];const totals={};for(const Model of models)totals[Model.collection.collectionName]=await Model.countDocuments({...mark});console.log(JSON.stringify({dryRun:true,database:"pict_placement_intelligence_demo",tenant:DEMO_COLLEGE_ID,markedSyntheticDemoRecords:totals},null,2));}}finally{await mongoose.disconnect()}return;}
  if(action==="create-admin"){
    const {PICT_DEMO_ADMIN_NAME:name,PICT_DEMO_ADMIN_EMAIL:email,PICT_DEMO_ADMIN_PASSWORD:password}=process.env;
    if(!name||!email||!password||password.length<12)throw new Error("For a local demo admin, set PICT_DEMO_ADMIN_NAME, PICT_DEMO_ADMIN_EMAIL and a PICT_DEMO_ADMIN_PASSWORD of at least 12 characters.");
    await mongoose.connect(uri);try{const existing=await User.exists({collegeId:DEMO_COLLEGE_ID,email:email.toLowerCase()});if(existing)throw new Error("A demo account already exists for that email.");await User.create({...mark,fullName:name,email:email.toLowerCase(),passwordHash:await bcrypt.hash(password,12),role:"admin",active:true});console.log("Synthetic local demo admin created.");}finally{await mongoose.disconnect()}return;
  }
  await mongoose.connect(uri);try{await seed()}finally{await mongoose.disconnect()}
}

async function seed(){
  const seedActor=new mongoose.Types.ObjectId();
  const companyIds=new Map();
  for(const def of companyDefs){const row=await Company.findOneAndUpdate({...mark,normalizedName:def.name.toLowerCase()},{...mark,name:def.name,normalizedName:def.name.toLowerCase(),description:def.description,website:"https://demo.invalid",logoUrl:"",archived:false},{upsert:true,new:true,runValidators:true});companyIds.set(def.id,row._id);}
  const drives=[];
  for(const def of driveDefs){const [companyRef,driveId,title,driveType,date,eligibleBranches,minimumCgpa,stipend,stipendPeriod,duration,allBranchesEligible]=def;const company=companyDefs.find(x=>x.id===companyRef);const data={...mark,batch:"2028",companyId:companyIds.get(companyRef),companyName:company.name,driveId,title,recordKind:"internship_drive",driveType,driveDate:date?new Date(`${date}T12:00:00+05:30`):null,dateAnnounced:date?new Date(`${date}T08:00:00+05:30`):null,registrationOpenAt:date?new Date(`${date}T09:00:00+05:30`):null,registrationDeadline:date?new Date(`${date}T18:00:00+05:30`):null,driveClosedAt:null,resultDate:null,recruitmentYear:"2026",studentSeason:date&&date<"2026-06-12"?"SE":"TE",status:"applications_open",roleTitles:[title],eligibleBranches,allBranchesEligible,minimumCgpa,tenthPercentage:minimumCgpa===null?null:65,twelfthPercentage:minimumCgpa===null?null:65,activeBacklogsAllowed:false,backlogHistoryAllowed:true,maximumBacklogsAllowed:2,otherEligibilityRules:minimumCgpa===null?"Academic cut-off not stated.":"No active backlogs; additional rules are synthetic demo examples.",duration,location:"Pune (demo)",workMode:"hybrid",stipend,stipendPeriod,compensationCurrency:"INR",compensationStatus:stipend===null?"not_disclosed":"advertised",ppoOffered:"not_stated",ppoCtc:null,fullTimeCtc:null,sourceReference:"DEMO ONLY — synthetic fixture, not source evidence",sourceAdminNote:"Synthetic demo record. Do not represent as a PICT placement outcome.",verificationStatus:"source_checked",published:true,stages:[{name:"Application review",status:"demo"},{name:"Technical interview",status:"demo"}],notes:"Synthetic demo fixture; not real recruiter information."};await upsert(Drive,{...mark,driveId},data);drives.push(await Drive.findOne({...mark,driveId}).lean());}
  const roster=[];for(let i=0;i<15;i++){const branch=branches[i%branches.length],number=String(i+1).padStart(2,"0"),rollNumber=`DEMO-ONLY-${branch}-${number}`;const row=await StudentRoster.findOneAndUpdate({...mark,batch:"2028",rollNumber},{...mark,batch:"2028",fullName:`Synthetic Demo Learner ${number}`,normalizedName:`synthetic demo learner ${number}`,rollNumber,branch,importedBy:seedActor,sourceFile:"DEMO ONLY — synthetic fixture, not an official roster"},{upsert:true,new:true,runValidators:true});roster.push(row);}
  for(let i=0;i<15;i++){const person=roster[i],drive=drives[(i+1)%10],company=companyDefs.find(item=>item.name===drive.companyName);await upsert(SelectionRecord,{...mark,recordId:`DEMO-SELECTION-${String(i+1).padStart(2,"0")}`},{...mark,batch:"2028",recordId:`DEMO-SELECTION-${String(i+1).padStart(2,"0")}`,studentNameSnapshot:person.fullName,studentRosterId:person._id,rollNumber:null,branch:person.branch,branchAttributionStatus:"verified_official_roster",company:company.name,driveId:drive.driveId,driveTitleOrRole:drive.title,selectionType:"internship",selectionStatus:i%4===0?"shortlisted":"selected_announced",selectionAnnouncedAt:new Date(`${drive.driveDate.toISOString().slice(0,10)}T18:00:00+05:30`),selectionAnnouncementReference:"DEMO ONLY — synthetic",sourceGroup:"synthetic-fixture",sourceGroupIsBranchSpecific:false,sourceFile:"DEMO ONLY — synthetic fixture",verificationStatus:"admin_verified",visibility:"public",publicationApprovalStatus:"approved",publicationApprovedAt:new Date()});if(i<8)await upsert(StudentStageEvent,{...mark,eventId:`DEMO-STAGE-${String(i+1).padStart(2,"0")}`},{...mark,batch:"2028",eventId:`DEMO-STAGE-${String(i+1).padStart(2,"0")}`,studentRosterId:person._id,companyId:companyIds.get(company.id),driveRecordId:null,company:company.name,driveId:drive.driveId,stage:i%2?"Technical interview":"Application review",stageOrder:i%2?2:1,status:"passed",occurredAt:drive.driveDate,sourceReference:"DEMO ONLY — synthetic candidate progress",verificationStatus:"verified",visibility:"public",publicationApprovalStatus:"approved",createdBy:seedActor});}
  const updates=[{id:"DEMO-UPDATE-001",drive:drives[1],status:"published",category:"drive_announced",title:"Synthetic internship drive announced",summary:"This is an invented demo update for responsive and workflow testing."},{id:"DEMO-UPDATE-002",drive:drives[4],status:"published",category:"shortlist_announced",title:"Synthetic shortlist update",summary:"Synthetic data only. This is not a PICT announcement."},{id:"DEMO-UPDATE-003",drive:drives[8],status:"scheduled",category:"internship_result",title:"Synthetic scheduled update",summary:"Scheduled demo item to test the publisher workflow."}];
  for(const item of updates)await upsert(PlacementUpdate,{...mark,updateId:item.id},{...mark,batch:"2028",updateId:item.id,companyId:companyIds.get(companyDefs.find(x=>x.name===item.drive.companyName).id),companyName:item.drive.companyName,driveId:item.drive.driveId,driveRecordId:null,category:item.category,title:item.title,summary:item.summary,occurredAt:item.drive.driveDate||new Date("2026-10-01T12:00:00Z"),scheduledAt:item.status==="scheduled"?new Date(Date.now()+86400000):null,status:item.status,publishedAt:item.status==="published"?new Date():null,sourceReference:"DEMO ONLY — synthetic fixture",createdBy:seedActor,updatedBy:seedActor});
  for(const [id,status] of [["DEMO-FEEDBACK-001","pending"],["DEMO-FEEDBACK-002","resolved"],["DEMO-CORRECTION-001","pending"],["DEMO-CORRECTION-002","declined"]]){const isCorrection=id.includes("CORRECTION"),objectId=new mongoose.Types.ObjectId(createHash("sha256").update(id).digest("hex").slice(0,24));await FeedbackSubmission.updateOne({_id:objectId},{ $set:{...mark,kind:isCorrection?"correction":"feedback",company:isCorrection?companyDefs[0].name:"",driveId:isCorrection?drives[1].driveId:"",field:isCorrection?"stipend":"",currentValue:isCorrection?"DEMO amount A":"",proposedCorrection:isCorrection?"DEMO amount B":"",note:"Synthetic demo submission; no real placement data.",source:"DEMO ONLY",contact:"",status,adminNote:"Synthetic workflow fixture."}},{upsert:true});}
  await upsert(BatchCoverage,mark,{...mark,batch:"2028",outcomesComplete:false,sourceDescription:"DEMO ONLY — synthetic fixture. Outcome completeness intentionally not asserted."});
  await AuditLog.updateOne({...mark,entityId:"DEMO-SEED-V1"},{$set:{...mark,actorLabel:"Synthetic demo seed",action:"demo_seed",entityType:"SyntheticDemo",entityId:"DEMO-SEED-V1",summary:"Created synthetic demo records in the isolated local demo database.",changes:{companies:companyDefs.length,drives:driveDefs.length,selectionRecords:15}}},{upsert:true});
  console.log(JSON.stringify({message:"Synthetic demo records seeded. No real student, roster, or placement data was used.",database:"pict_placement_intelligence_demo",tenant:DEMO_COLLEGE_ID,companies:companyDefs.length,drives:driveDefs.length,syntheticLearners:roster.length,internshipSelectionRecords:15,laterStageOffers:0},null,2));
}

async function cleanup(){const models=[Company,Drive,SelectionRecord,StudentRoster,StudentStageEvent,PlacementUpdate,FeedbackSubmission,BatchCoverage,AuditLog,User];const removed={};for(const Model of models){const result=await Model.deleteMany({...mark});removed[Model.collection.collectionName]=result.deletedCount;}console.log(JSON.stringify({message:"Removed only records explicitly marked synthetic_demo for the reserved local demo tenant.",database:"pict_placement_intelligence_demo",tenant:DEMO_COLLEGE_ID,removed},null,2));}

run().catch(async error=>{console.error(error.message);if(mongoose.connection.readyState)await mongoose.disconnect();process.exitCode=1});
