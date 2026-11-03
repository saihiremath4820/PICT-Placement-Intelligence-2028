const test = require("node:test");
const assert = require("node:assert/strict");
const { matchSelectionsToRoster, normalizeName } = require("../src/services/rosterMatcher");

function harness(rosterRows, selectionRows) {
  const rosterQueries = [];
  const selectionQueries = [];
  const StudentRosterModel = { find(query) { rosterQueries.push(query); return { lean: async () => rosterRows }; } };
  const SelectionRecordModel = { find(query) { selectionQueries.push(query); return Promise.resolve(selectionRows.filter(row => row.collegeId === query.collegeId && row.batch === query.batch && query.branchAttributionStatus.$in.includes(row.branchAttributionStatus))); } };
  return { StudentRosterModel, SelectionRecordModel, rosterQueries, selectionQueries };
}

function selection(overrides = {}) {
  return { collegeId:"college-a", batch:"2028", studentNameSnapshot:"Alex Student", branchAttributionStatus:"pending_official_student_master_match", verificationStatus:"source_extracted", publicationApprovalStatus:"pending", saves:0, async save(){this.saves += 1;}, ...overrides };
}

test("normalizes names and attributes an exact match for manual review", async () => {
  assert.equal(normalizeName("  José  STUDENT "), "jose student");
  const row = selection({ studentNameSnapshot:"  Jose Student " });
  const h = harness([{_id:"roster-1",collegeId:"college-a",batch:"2028",fullName:"José Student",normalizedName:"jose student",rollNumber:"R42",branch:"ENTC"}], [row]);
  const result = await matchSelectionsToRoster({collegeId:"college-a",batch:"2028",...h});
  assert.deepEqual({processed:result.processed,matched:result.matched,ambiguous:result.ambiguous,noMatch:result.noMatch,manualReviewRequired:result.manualReviewRequired},{processed:1,matched:1,ambiguous:0,noMatch:0,manualReviewRequired:1});
  assert.equal(row.studentRosterId,"roster-1");
  assert.equal(row.rollNumber,"R42");
  assert.equal(row.branch,"ENTC");
  assert.equal(row.branchAttributionStatus,"manual_review");
  assert.equal(row.verificationStatus,"source_extracted");
  assert.equal(row.publicationApprovalStatus,"pending");
});

test("marks unmatched and ambiguous names for manual review", async () => {
  const missing = selection({studentNameSnapshot:"Nobody Here"});
  const ambiguous = selection({studentNameSnapshot:"Alex Student"});
  const roster = [{_id:"one",fullName:"Alex Student"},{_id:"two",fullName:"Alex Student"}];
  const h = harness(roster,[missing,ambiguous]);
  const result = await matchSelectionsToRoster({collegeId:"college-a",...h});
  assert.equal(result.processed,2);
  assert.equal(result.noMatch,1);
  assert.equal(result.ambiguous,1);
  assert.equal(result.manualReviewRequired,2);
  assert.equal(missing.branchAttributionStatus,"no_match");
  assert.equal(ambiguous.branchAttributionStatus,"ambiguous");
});

test("repeat execution updates the same selection without creating records", async () => {
  const row = selection();
  const selections = [row];
  const h = harness([{_id:"roster-1",fullName:"Alex Student",rollNumber:"R1",branch:"CE"}], selections);
  const first = await matchSelectionsToRoster({collegeId:"college-a",...h});
  const second = await matchSelectionsToRoster({collegeId:"college-a",...h});
  assert.equal(first.matched,1);
  assert.equal(second.matched,1);
  assert.equal(selections.length,1);
  assert.equal(row.saves,2);
});

test("roster and selection queries are scoped to the authenticated college and batch", async () => {
  const own = selection();
  const other = selection({collegeId:"college-b"});
  const h = harness([{_id:"roster-a",collegeId:"college-a",batch:"2028",fullName:"Alex Student"}], [own,other]);
  const result = await matchSelectionsToRoster({collegeId:"college-a",batch:"2028",...h});
  assert.deepEqual(h.rosterQueries,[{collegeId:"college-a",batch:"2028"}]);
  assert.deepEqual(h.selectionQueries,[{collegeId:"college-a",batch:"2028",branchAttributionStatus:{$in:["pending_official_student_master_match","no_match","ambiguous","manual_review"]}}]);
  assert.equal(result.processed,1);
  assert.equal(other.saves,0);
});
