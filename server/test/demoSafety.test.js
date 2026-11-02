const test=require("node:test");
const assert=require("node:assert/strict");
const {assertDemoMode,inspectDemoTarget,DEMO_DATABASE,DEMO_COLLEGE_ID}=require("../src/services/demoSafety");

test("demo target accepts only the exact loopback demo database",()=>{
  assert.deepEqual(inspectDemoTarget(`mongodb://127.0.0.1:27017/${DEMO_DATABASE}`),{database:DEMO_DATABASE,host:"127.0.0.1"});
  for(const uri of ["mongodb+srv://example.invalid/db","mongodb://example.invalid/db",`mongodb://127.0.0.1:27017/other`,"mongodb://user:password@127.0.0.1:27017/pict_placement_intelligence_demo",""]) assert.throws(()=>inspectDemoTarget(uri));
});

test("demo write commands require explicit mode and the reserved synthetic tenant",()=>{
  const uri=`mongodb://127.0.0.1:27017/${DEMO_DATABASE}`;
  assert.doesNotThrow(()=>assertDemoMode({uri,collegeId:DEMO_COLLEGE_ID,enabled:"true"}));
  assert.throws(()=>assertDemoMode({uri,collegeId:DEMO_COLLEGE_ID,enabled:"false"}));
  assert.throws(()=>assertDemoMode({uri,collegeId:"PICT",enabled:"true"}));
});
