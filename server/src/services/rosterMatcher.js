const StudentRoster = require("../models/StudentRoster");
const SelectionRecord = require("../models/SelectionRecord");

function normalizeName(value = "") {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

async function matchSelectionsToRoster({ collegeId, batch = "2028", StudentRosterModel = StudentRoster, SelectionRecordModel = SelectionRecord }) {
  const [roster, selections] = await Promise.all([
    StudentRosterModel.find({ collegeId, batch }).lean(),
    SelectionRecordModel.find({ collegeId, batch, branchAttributionStatus: { $in: ["pending_official_student_master_match", "no_match", "ambiguous", "manual_review"] } })
  ]);
  const map = new Map();
  for (const student of roster) {
    const key = student.normalizedName || normalizeName(student.fullName);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(student);
  }
  const summary = { processed: selections.length, matched: 0, ambiguous: 0, noMatch: 0, manualReviewRequired: 0 };
  for (const selection of selections) {
    const hits = map.get(normalizeName(selection.studentNameSnapshot)) || [];
    if (hits.length === 1) {
      const student = hits[0];
      selection.studentRosterId = student._id;
      selection.studentId = student.userId || null;
      selection.rollNumber = student.rollNumber;
      selection.branch = student.branch;
      // A name match proposes an identity; an administrator must verify it before approval.
      selection.branchAttributionStatus = "manual_review";
      selection.officialRosterMatchStatus = "matched";
      await selection.save();
      summary.matched += 1;
      summary.manualReviewRequired += 1;
    } else if (hits.length > 1) {
      selection.branchAttributionStatus = "ambiguous";
      selection.officialRosterMatchStatus = "ambiguous";
      await selection.save();
      summary.ambiguous += 1;
      summary.manualReviewRequired += 1;
    } else {
      selection.branchAttributionStatus = "no_match";
      selection.officialRosterMatchStatus = "no_match";
      await selection.save();
      summary.noMatch += 1;
      summary.manualReviewRequired += 1;
    }
  }
  return summary;
}

module.exports = { normalizeName, matchSelectionsToRoster };
