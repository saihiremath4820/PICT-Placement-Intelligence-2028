const test=require("node:test");
const assert=require("node:assert/strict");
const {selectionAnalytics,compensationAnalytics}=require("../src/services/placementAnalytics");

test("selection analytics separates recorded stages, offer types, companies, and verified branches",()=>{
  const selections=[
    {company:"Acme",driveId:"d1",selectionType:"internship",selectionStatus:"shortlisted",studentRosterId:"s1",branchAttributionStatus:"verified_official_roster"},
    {company:"Acme",driveId:"d1",selectionType:"internship",selectionStatus:"selected_announced",studentRosterId:"s1",branchAttributionStatus:"verified_official_roster"},
    {company:"Beta",driveId:"d2",selectionType:"internship",selectionStatus:"shortlisted",studentRosterId:null,branchAttributionStatus:"pending_official_student_master_match"}
  ];
  const offers=[
    {company:"Acme",driveId:"d1",offerType:"full_time",sourceType:"new_hire",status:"hired",studentRosterId:"s1"},
    {company:"Acme",driveId:"d1",offerType:"ppo",sourceType:"ppo_conversion",status:"accepted",studentRosterId:"s1"}
  ];
  const result=selectionAnalytics(selections,offers,[{stages:[{name:"Interview",status:"complete"}]}],new Map([["s1","IT"]]));
  assert.equal(result.funnel.shortlistedRecords,2);
  assert.equal(result.funnel.selectedRecords,1);
  assert.equal(result.funnel.fullTimeNewHires,1);
  assert.equal(result.funnel.ppoConversionsLinkedToInternship,1);
  assert.equal(result.byCompany.find(x=>x.company==="Acme").ppoOffers,1);
  assert.equal(result.byBranch[0].branch,"IT");
  assert.equal(result.byBranch[0].fullTimeOffers,1);
  assert.equal(result.driveStageBreakdown[0].drives,1);
  assert.equal(result.driveStageBreakdown[0].metric,"drives_with_stage_definition");
  const withEvents=selectionAnalytics(selections,offers,[],new Map([ ["s1","IT"] ]),[
    {stage:"Technical interview",stageOrder:2,status:"passed",studentRosterId:"s1",company:"Acme"},
    {stage:"Technical interview",stageOrder:2,status:"passed",studentRosterId:"s1",company:"Acme"},
    {stage:"Technical interview",stageOrder:2,status:"not_advanced",studentRosterId:"s2",company:"Beta"}
  ]);
  assert.deepEqual(withEvents.recordedStageBreakdown,[
    {stage:"Technical interview",stageOrder:2,status:"not_advanced",eventRecords:1,uniqueStudents:1,metric:"recorded_student_stage_events"},
    {stage:"Technical interview",stageOrder:2,status:"passed",eventRecords:2,uniqueStudents:1,metric:"recorded_student_stage_events"}
  ]);
  assert.equal(withEvents.recordedStageByCompany.find(row=>row.company==="Acme").uniqueStudents,1);
  assert.equal(withEvents.recordedStageByBranch[0].branch,"IT");
  assert.deepEqual(withEvents.recordedStageFunnel,[{stageOrder:2,stage:"Technical interview",eventRecords:3,uniqueStudents:2}]);
});

test("selection analytics never invents candidate progression from drive stage definitions",()=>{
  const result=selectionAnalytics([],[],[{stages:[{name:"Online assessment",status:"complete"}]}]);
  assert.equal(result.driveStageBreakdown[0].drives,1);
  assert.deepEqual(result.recordedStageBreakdown,[]);
});

test("compensation analytics keeps units separate and reports zero, missing, ranges, and undisclosed",()=>{
  const offers=[
    {offerType:"full_time",sourceType:"new_hire",amount:0,currency:"INR",amountUnit:"INR_LPA",compensationPeriod:"annual",compensationStatus:"confirmed"},
    {offerType:"full_time",sourceType:"new_hire",amount:12,currency:"INR",amountUnit:"INR_LPA",compensationPeriod:"annual",compensationStatus:"confirmed"},
    {offerType:"ppo",sourceType:"ppo_conversion",amount:12,currency:"INR",amountUnit:"INR_LPA",compensationPeriod:"annual",compensationStatus:"confirmed"},
    {offerType:"full_time",sourceType:"unknown",amount:null,rangeMin:8,rangeMax:10,compensationStatus:"advertised"},
    {offerType:"full_time",sourceType:"unknown",amount:null,compensationStatus:"not_disclosed"},
    {offerType:"full_time",sourceType:"unknown",amount:null,compensationStatus:"confirmed"}
  ];
  const drives=[{fullTimeCtc:0,ppoCtcRangeMin:5,ppoCtcRangeMax:7,stipend:0,stipendPeriod:"monthly",compensationCurrency:"INR",compensationStatus:"advertised"}];
  const result=compensationAnalytics(offers,drives);
  assert.equal(result.byOfferType.full_time[0].count,2);
  assert.equal(result.byOfferType.full_time[0].lowest,0);
  assert.equal(result.byHiringPath.new_hire[0].highest,12);
  assert.equal(result.byHiringPath.ppo_conversion[0].count,1);
  assert.equal(result.monthlyStipends[0].lowest,0);
  assert.equal(result.disclosure.rangeOnlyOffers,1);
  assert.equal(result.disclosure.undisclosedOffers,1);
  assert.equal(result.disclosure.missingAmountOffers,1);
  assert.equal(result.disclosure.zeroAmountOffers,1);
  assert.equal(result.disclosure.advertisedRangeOnlyValues,1);
  assert.equal(result.disclosure.zeroAdvertisedValues,2);
});
