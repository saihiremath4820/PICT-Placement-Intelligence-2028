const test = require("node:test");
const assert = require("node:assert/strict");
const { validateImportRow, signPreview, verifyPreview } = require("../src/services/adminValidation");

test("validates offer schema and rejects malformed compensation", () => {
  const valid = validateImportRow("offers", {recordId:"o-1",company:"Acme",driveId:"d-1",offerType:"full_time",amount:12}, 0);
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.amount, 12);
  assert.ok(validateImportRow("offers", {recordId:"o-2",company:"Acme",driveId:"d-1",offerType:"internship",amount:-2}, 1).errors.length >= 2);
});

test("validates roster fields and limits batch to portal scope", () => {
  const valid = validateImportRow("roster", {fullName:"A Student",rollNumber:"R1",branch:"IT"}, 0);
  assert.deepEqual(valid.errors, []);
  const invalid = validateImportRow("roster", {fullName:"A Student",rollNumber:"R1",branch:"IT",batch:"2027"}, 0);
  assert.ok(invalid.errors.includes("batch must be 2028"));
});

test("preview signature binds college, kind, exact records and expiry", () => {
  const rows=[{recordId:"s1",studentName:"Student",company:"Acme",driveId:"d1",selectionType:"internship"}];
  const token=signPreview("test-secret","college-1","selections",rows,Date.now()+10000);
  assert.equal(verifyPreview("test-secret",token,"college-1","selections",rows),true);
  assert.equal(verifyPreview("test-secret",token,"college-2","selections",rows),false);
  assert.equal(verifyPreview("test-secret",token,"college-1","offers",rows),false);
  assert.equal(verifyPreview("test-secret",token,"college-1","selections",[...rows,{recordId:"x"}]),false);
  assert.equal(verifyPreview("test-secret",token,"college-1","selections",rows,Date.now()+20000),false);
});
