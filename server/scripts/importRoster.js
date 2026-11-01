require("dotenv").config();
const fs = require("fs");
const { parse } = require("csv-parse/sync");
const mongoose = require("mongoose");
const StudentRoster = require("../src/models/StudentRoster");
const { normalizeName } = require("../src/services/rosterMatcher");

(async () => {
  try {
    const file = process.argv[2];
    const adminId = process.env.ROSTER_IMPORTED_BY;
    if (!file) throw new Error("Usage: npm run import-roster -- path/to/official-student-roster.csv");
    if (!adminId || !process.env.MONGO_URI || !process.env.COLLEGE_ID) throw new Error("Set ROSTER_IMPORTED_BY (admin user ObjectId), MONGO_URI and COLLEGE_ID in server/.env");
    const rows = parse(fs.readFileSync(file, "utf8"), { columns: true, skip_empty_lines: true, trim: true });
    const docs = rows.map((r) => ({ collegeId: process.env.COLLEGE_ID, batch: r.batch || process.env.DEFAULT_BATCH || "2028", fullName: r.fullName, normalizedName: normalizeName(r.fullName), rollNumber: r.rollNumber, branch: r.branch, importedBy: adminId, sourceFile: "official student masterlist" }));
    if (docs.some((d) => !d.fullName || !d.normalizedName || !d.rollNumber || !d.branch)) throw new Error("Each CSV row needs fullName, rollNumber and branch");
    await mongoose.connect(process.env.MONGO_URI);
    const result = await StudentRoster.bulkWrite(docs.map((doc) => ({ updateOne: { filter: { collegeId: doc.collegeId, batch: doc.batch, rollNumber: doc.rollNumber }, update: { $set: doc }, upsert: true } })), { ordered: false });
    console.log(`Roster rows inserted: ${result.upsertedCount}; updated: ${result.modifiedCount}.`);
    console.log("Next step: run POST /api/admin/roster/match while logged in as an admin/TPO.");
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
