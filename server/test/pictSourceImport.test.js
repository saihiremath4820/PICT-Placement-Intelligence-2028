const test = require("node:test");
const assert = require("node:assert/strict");
const Company = require("../src/models/Company");
const SelectionRecord = require("../src/models/SelectionRecord");
const Drive = require("../src/models/Drive");
const AuditLog = require("../src/models/AuditLog");
const pictSourceImport = require("../src/services/pictSourceImport");
const { validatePayload } = pictSourceImport;

test("company source payload keeps stable source ids and leaves profile fields blank", () => {
  const [row] = validatePayload("companies", [{ companyId: "company-1", name: "Example Ltd" }]);
  assert.deepEqual(row.errors, []);
  assert.equal(row.value.sourceCompanyId, undefined);
  assert.equal(row.value.companyId, "company-1");
  assert.equal(row.value.website, "");
  assert.equal(row.value.description, "");
  assert.equal(row.value.reviewStatus, "pending_review");
});

test("drive and cohort source rows remain unpublished and retain stable drive ids", () => {
  const [drive] = validatePayload("drives", [{ driveId: "d-1", companyId: "c-1", companyName: "Example Ltd", recordKind: "internship_drive", driveDate: "2026-06-12" }]);
  const [cohort] = validatePayload("cohorts", [{ driveId: "c-2", companyId: "c-1", companyName: "Example Ltd" }]);
  assert.deepEqual(drive.errors, []);
  assert.equal(drive.value.driveId, "d-1");
  assert.equal(drive.value.published, false);
  assert.equal(drive.value.recordKind, "internship_drive");
  assert.equal(cohort.value.recordKind, "selection_only");
  assert.equal(cohort.value.published, false);
});

test("source patches require PICT keys and typed line/date/message evidence", () => {
  const valid = { collegeId: "PICT", recordId: "r-1", sourceFile: "export.txt", sourceEvidence: [{ startLine: 2, endLine: 4, date: "2026-01-01", kind: "selection" }] };
  assert.deepEqual(validatePayload("source_patch", [valid])[0].errors, []);
  assert.ok(validatePayload("source_patch", [{ ...valid, collegeId: "OTHER" }])[0].errors.includes("collegeId must be PICT"));
  assert.ok(validatePayload("source_patch", [{ ...valid, sourceEvidence: [{ startLine: 0 }] }])[0].errors.some(error => error.includes("sourceEvidence")));
});

test("payload row and byte limits are enforced", () => {
  assert.throws(() => validatePayload("companies", new Array(501).fill({ companyId: "c", name: "C" })), /1 to 500/);
  assert.throws(() => validatePayload("companies", [{ companyId: "c", name: "x".repeat(2 * 1024 * 1024) }]), /2 MB/);
});

test("company confirmation accepts the original previewed source payload", async (t) => {
  const originals={find:Company.find,findOne:Company.findOne,create:Company.create,auditCreate:AuditLog.create,secret:process.env.JWT_SECRET};
  t.after(()=>{Company.find=originals.find;Company.findOne=originals.findOne;Company.create=originals.create;AuditLog.create=originals.auditCreate;if(originals.secret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=originals.secret;});
  process.env.JWT_SECRET="synthetic-source-import-secret";
  Company.find=()=>({select(){return this;},lean:async()=>[]});
  Company.findOne=()=>({select(){return this;},lean:async()=>null});
  const inserted=[];Company.create=async row=>{inserted.push(row);return row;};AuditLog.create=async event=>event;
  const req={user:{collegeId:"PICT",_id:"synthetic-admin"}},records=[{companyId:"stable-company-1",name:"Example Ltd",website:"",description:""}];
  const preview=await pictSourceImport.preview({collegeId:"PICT",kind:"companies",records});
  const result=await pictSourceImport.confirm({req,kind:"companies",records,previewToken:preview.previewToken,backupReference:"synthetic-fixture-backup"});
  assert.equal(result.inserted,1);assert.equal(result.upserted,0);assert.equal(inserted.length,1);assert.equal(inserted[0].sourceCompanyId,"stable-company-1");assert.equal(inserted[0].reviewStatus,"pending_review");assert.equal(inserted[0].publicationApprovalStatus,"pending");
});

test("93-row provenance confirmation is update-only and audited", async (t) => {
  const originals = { find: SelectionRecord.find, bulkWrite: SelectionRecord.bulkWrite, distinct: Drive.distinct, auditCreate: AuditLog.create, secret: process.env.JWT_SECRET };
  t.after(() => { SelectionRecord.find=originals.find;SelectionRecord.bulkWrite=originals.bulkWrite;Drive.distinct=originals.distinct;AuditLog.create=originals.auditCreate;if(originals.secret===undefined)delete process.env.JWT_SECRET;else process.env.JWT_SECRET=originals.secret; });
  process.env.JWT_SECRET="synthetic-pict-source-test";
  const records=Array.from({length:93},(_,i)=>({collegeId:"PICT",recordId:`r-${i}`,sourceFile:"fixture.txt",sourceEvidence:[{startLine:i+1,endLine:i+1,date:"2026-01-01",kind:"selection"}],sourceMatchStatus:"source_extracted",selectionAnnouncementReference:`ref-${i}`,restrictionSourceText:"exact source restriction",furtherDriveRestriction:"same employer only"}));
  const selections=records.map((row,i)=>({_id:`mongo-${i}`,recordId:row.recordId,driveId:`d-${i%12}`,sourceFile:"",sourceEvidence:null,selectionAnnouncementReference:"",restrictionSourceText:"",furtherDriveRestriction:"",restrictionEnforcement:"record_only_requires_TPO_review"}));
  const queryResult=(rows)=>({select(){return this;},lean:async()=>rows});
  SelectionRecord.find=(filter)=>queryResult(filter?.recordId?.$in?selections.filter(row=>filter.recordId.$in.includes(row.recordId)):selections);
  Drive.distinct=async()=>Array.from({length:12},(_,i)=>`d-${i}`);
  let capturedOperations,audit;
  SelectionRecord.bulkWrite=async operations=>{capturedOperations=operations;return{modifiedCount:93};};
  AuditLog.create=async event=>{audit=event;return event;};
  const req={user:{collegeId:"PICT",_id:"synthetic-admin"}};
  const preview=await pictSourceImport.preview({collegeId:"PICT",kind:"source_patch",records});
  assert.equal(preview.requested,93);assert.equal(preview.matched,93);assert.equal(preview.missingIds.length,0);assert.equal(preview.catalogCoverage.mappedSelections,93);assert.equal(preview.catalogCoverage.sourceDriveKeys,12);assert.equal(preview.inserted,0);assert.equal(preview.upserted,0);
  const result=await pictSourceImport.confirm({req,kind:"source_patch",records,previewToken:preview.previewToken,backupReference:"synthetic-fixture-backup"});
  assert.equal(result.modified,93);assert.equal(result.inserted,0);assert.equal(result.upserted,0);assert.equal(capturedOperations.length,93);assert.ok(capturedOperations.every(operation=>operation.updateOne.upsert===false));assert.equal(capturedOperations[0].updateOne.update.$set.sourceEvidence[0].lineStart,1);assert.equal(Object.hasOwn(capturedOperations[0].updateOne.update.$set,"studentNameSnapshot"),false);assert.ok(audit);assert.equal(audit.action,"source_import_confirm");
});
