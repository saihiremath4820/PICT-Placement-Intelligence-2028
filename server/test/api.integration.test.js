const test = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const User = require("../src/models/User");
const SelectionRecord = require("../src/models/SelectionRecord");
const Company = require("../src/models/Company");

test("health endpoint responds without database startup", async (t) => {
  const server=app.listen(0);
  t.after(()=>server.close());
  const address=server.address();
  const response=await fetch(`http://127.0.0.1:${address.port}/api/health`);
  assert.equal(response.status,200);
  assert.equal((await response.json()).status,"ok");
});

test("cookie-authenticated writes reject untrusted request origins and cron publishing requires its secret", async (t) => {
  const server=app.listen(0);
  t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}/api`;
  const blocked=await fetch(`${base}/auth/logout`,{method:"POST",headers:{cookie:"pict_session=fixture",origin:"https://untrusted.example"}});
  assert.equal(blocked.status,403);
  const cron=await fetch(`${base}/cron/publish-scheduled`,{method:"POST"});
  assert.equal(cron.status,401);
});

test("named selections and admin catalog require authentication", async (t) => {
  const server=app.listen(0);
  t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}/api`;
  for (const path of ["/selections","/admin/companies","/admin/imports/preview"]) {
    const response=await fetch(`${base}${path}`,{method:path.endsWith("preview")?"POST":"GET",headers:{"content-type":"application/json"},body:path.endsWith("preview")?JSON.stringify({kind:"offers",records:[]}):undefined});
    assert.equal(response.status,401,path);
  }
});

test("import preview validates rows through the authenticated API without writing them", async (t) => {
  const originalFindOne=User.findOne,originalSelectionFind=SelectionRecord.find;
  const priorSecret=process.env.JWT_SECRET;
  process.env.JWT_SECRET="integration-test-secret";
  const person={_id:"user-1",collegeId:"PICT",role:"tpo",active:true};
  User.findOne=()=>({select:()=>({lean:async()=>person})});
  SelectionRecord.find=()=>({distinct:async()=>[]});
  const server=app.listen(0);t.after(()=>{server.close();User.findOne=originalFindOne;SelectionRecord.find=originalSelectionFind;if(priorSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=priorSecret;});
  const record={recordId:"fixture-1",studentName:"Synthetic Test Student",company:"Fixture Co",driveId:"fixture-drive",selectionType:"internship"};
  const response=await fetch(`http://127.0.0.1:${server.address().port}/api/admin/imports/preview`,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${jwt.sign({sub:"user-1",collegeId:"PICT"},process.env.JWT_SECRET)}`},body:JSON.stringify({kind:"selections",records:[record]})});
  assert.equal(response.status,200);
  const result=await response.json();
  assert.equal(result.validCount,1);assert.equal(result.errorCount,0);
  assert.equal(result.previewRecords[0].studentName,"Synthetic Test Student");
  assert.ok(result.previewToken);
});

test("PICT source catalog preview is authenticated, tenant-scoped and non-mutating", async (t) => {
  const originalFindOne=User.findOne,originalCompanyFind=Company.find,originalCompanyCreate=Company.create;
  const priorSecret=process.env.JWT_SECRET;
  process.env.JWT_SECRET="source-preview-test-secret";
  let writes=0;
  const person={_id:"source-preview-admin",collegeId:"PICT",role:"admin",active:true};
  User.findOne=()=>({select:()=>({lean:async()=>person})});
  Company.find=()=>({select:()=>({lean:async()=>[]})});
  Company.create=async()=>{writes++;};
  const server=app.listen(0);
  t.after(()=>{server.close();User.findOne=originalFindOne;Company.find=originalCompanyFind;Company.create=originalCompanyCreate;if(priorSecret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=priorSecret;});
  const records=[{companyId:"synthetic-company-1",name:"Synthetic Preview Co"}];
  const response=await fetch(`http://127.0.0.1:${server.address().port}/api/admin/source-imports/preview`,{method:"POST",headers:{"content-type":"application/json",authorization:`Bearer ${jwt.sign({sub:person._id,collegeId:"PICT"},process.env.JWT_SECRET)}`},body:JSON.stringify({kind:"companies",records})});
  assert.equal(response.status,200);
  const result=await response.json();
  assert.equal(result.counts.new,1);
  assert.ok(result.previewToken);
  assert.equal(writes,0);
});
