require("dotenv").config();
const fs = require("fs");
const mongoose = require("mongoose");
const SelectionRecord = require("../src/models/SelectionRecord");

function toRecord(item, collegeId) {
  return {
    collegeId,
    batch: String(item.cohortLabel || "PICT 2028").match(/20\d{2}/)?.[0] || "2028",
    recordId: String(item.recordId || "").trim(),
    studentNameSnapshot: String(item.studentName || "").trim(),
    studentId: null, rollNumber: null, branch: null,
    branchAttributionStatus: "pending_official_student_master_match",
    company: String(item.company || "").trim(),
    driveId: String(item.driveId || "").trim(),
    driveRecordKind: String(item.driveRecordKind || "internship-drive").replace(/-/g, "_"),
    driveTitleOrRole: item.driveTitleOrRole || "",
    selectionType: item.selectionType || "internship",
    selectionStatus: item.selectionStatus || "selected_announced",
    selectionAnnouncedAt: item.selectionAnnouncedAt || null,
    selectionAnnouncementReference: item.selectionAnnouncementReference || "",
    sourceGroup: item.sourceGroup || "",
    sourceGroupIsBranchSpecific: false,
    furtherDriveRestriction: item.furtherDriveRestriction || "",
    restrictionSourceText: item.restrictionSourceText || "",
    restrictionEnforcement: "record_only_requires_TPO_review",
    sourceMatchStatus: item.sourceMatchStatus || "source_extracted",
    officialRosterMatchStatus: "pending_official_student_master_match",
    sourceFile: item.sourceFile || "",
    verificationStatus: "source_extracted",
    visibility: "campus",
    publicationApprovalStatus: "pending"
  };
}

(async () => {
  try {
    const file = process.argv[2];
    if (!file) throw new Error("Usage: npm run import-selections -- path/to/selections.json");
    if (!process.env.MONGO_URI || !process.env.COLLEGE_ID) throw new Error("MONGO_URI and COLLEGE_ID are required in server/.env");
    const payload = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(payload.records)) throw new Error("JSON must contain a records array");
    const records = payload.records.map((item) => toRecord(item, process.env.COLLEGE_ID));
    const invalid = records.find((item) => !item.recordId || !item.studentNameSnapshot || !item.company || !item.driveId);
    if (invalid) throw new Error("A record is missing recordId, studentName, company or driveId");
    await mongoose.connect(process.env.MONGO_URI);
    const result = await SelectionRecord.bulkWrite(records.map((doc) => ({ updateOne: { filter: { collegeId: doc.collegeId, recordId: doc.recordId }, update: { $setOnInsert: doc }, upsert: true } })), { ordered: false });
    console.log(`Imported ${result.upsertedCount}; already existed ${result.matchedCount}.`);
    console.log("All imported branch values remain unverified/null pending official roster matching.");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
