const express = require("express");
const { requireAuth, requireRoles } = require("../middleware/auth");
const SelectionRecord = require("../models/SelectionRecord");
const StudentRoster = require("../models/StudentRoster");
const FeedbackSubmission = require("../models/FeedbackSubmission");
const { parse } = require("csv-parse/sync");
const { normalizeName, matchSelectionsToRoster } = require("../services/rosterMatcher");
const { writeAudit } = require("../services/audit");

const router = express.Router();
router.use(requireAuth, requireRoles("admin", "tpo"));

// All imports must pass the preview/confirmation contract in adminCatalog.
router.post("/selections/import", (_req, res) => res.status(428).json({ message: "Preview and confirm this import through /api/admin/imports/preview and /confirm" }));
router.post("/roster/import", (_req, res) => res.status(428).json({ message: "Preview and confirm this import through /api/admin/imports/preview and /confirm" }));
router.get("/roster/summary", async (req,res,next) => { try { const base={collegeId:req.user.collegeId,batch:"2028"}; const [count,branches]=await Promise.all([StudentRoster.countDocuments(base),StudentRoster.aggregate([{$match:base},{$group:{_id:"$branch",students:{$sum:1}}},{$sort:{_id:1}}])]);res.json({count,branches,dataAvailable:count>0,source:"official roster import only"}); } catch(error){next(error);} });

router.get("/submissions", async (req, res, next) => { try { const data = await FeedbackSubmission.find({ collegeId: req.user.collegeId }).sort({ createdAt: -1 }).limit(200).lean(); res.json({ data }); } catch (e) { next(e); } });
router.patch("/submissions/:id", async (req, res, next) => { try { const { status, adminNote = "" } = req.body || {}; if (!["resolved","declined"].includes(status)) return res.status(400).json({ message: "Status must be resolved or declined" }); const row = await FeedbackSubmission.findOneAndUpdate({ _id: req.params.id, collegeId: req.user.collegeId }, { status, adminNote: String(adminNote).slice(0,1000) }, { returnDocument:"after", runValidators: true }); if (!row) return res.status(404).json({ message: "Submission not found" }); await writeAudit({req,action:"feedback_review",entityType:"FeedbackSubmission",entityId:row._id,summary:`${row.kind} submission ${status}`}); res.json({ data: row }); } catch (e) { next(e); } });


router.get("/selections/review", async (req, res, next) => {
  try {
    const eligibleCount = await SelectionRecord.countDocuments({
      collegeId: req.user.collegeId,
      batch: "2028",
      branchAttributionStatus: "verified_official_roster",
      studentRosterId: { $exists: true, $ne: null },
      publicationApprovalStatus: { $ne: "rejected" }
    });
    const data = await SelectionRecord.find({ collegeId: req.user.collegeId })
      .sort({ company: 1, driveId: 1, studentNameSnapshot: 1 })
      .limit(1000)
      .select("batch studentNameSnapshot company driveId driveTitleOrRole studentRosterId rollNumber branch branchAttributionStatus officialRosterMatchStatus verificationStatus visibility publicationApprovalStatus sourceFile sourceEvidence selectionAnnouncementReference restrictionSourceText furtherDriveRestriction")
      .lean();
    res.json({ data, total: data.length, eligibleCount });
  } catch (error) { next(error); }
});

router.post("/selections/bulk-approval", async (req, res, next) => {
  try {
    const scope = { collegeId: req.user.collegeId, batch: "2028" };
    const eligibleFilter = {
      ...scope,
      branchAttributionStatus: "verified_official_roster",
      studentRosterId: { $exists: true, $ne: null },
      publicationApprovalStatus: { $ne: "rejected" }
    };
    const [eligible, alreadyApproved] = await Promise.all([
      SelectionRecord.countDocuments(eligibleFilter),
      SelectionRecord.countDocuments({ ...eligibleFilter, publicationApprovalStatus: "approved", visibility: "public" })
    ]);
    const result = await SelectionRecord.updateMany({
      ...eligibleFilter,
      $or: [
        { publicationApprovalStatus: { $ne: "approved" } },
        { visibility: { $ne: "public" } }
      ]
    }, {
      $set: {
        publicationApprovalStatus: "approved",
        visibility: "public",
        publicationApprovedBy: req.user._id,
        publicationApprovedAt: new Date()
      }
    });
    const approved = result.modifiedCount ?? result.nModified ?? 0;
    const skipped = Math.max(0, await SelectionRecord.countDocuments(scope) - eligible);
    await writeAudit({
      req,
      action: "selection_bulk_approval",
      entityType: "SelectionRecord",
      entityId: `batch-2028-${req.user.collegeId}`,
      summary: `Bulk aggregate publication approval for batch 2028: ${result.matchedCount ?? result.n ?? 0} matched, ${approved} modified`,
      changes: { batch: "2028", matchedCount: result.matchedCount ?? result.n ?? 0, modifiedCount: approved, eligible, approved, alreadyApproved, skipped }
    });
    res.json({ eligible, approved, alreadyApproved, skipped });
  } catch (error) { next(error); }
});

router.post("/roster/import", async (req, res, next) => {
  try {
    const csvText = req.body?.csv;
    if (typeof csvText !== "string" || !csvText.trim()) return res.status(400).json({ message: "Provide the official roster CSV text" });
    const rows = parse(csvText, { columns: true, skip_empty_lines: true, trim: true });
    if (rows.length > 10000) return res.status(413).json({ message: "Roster import is limited to 10,000 rows" });
    const docs = rows.map((row) => ({
      collegeId: req.user.collegeId,
      batch: String(row.batch || "2028"),
      fullName: String(row.fullName || "").trim(),
      normalizedName: normalizeName(row.fullName || ""),
      rollNumber: String(row.rollNumber || "").trim(),
      branch: String(row.branch || "").trim(),
      importedBy: req.user._id,
      sourceFile: "official student masterlist"
    }));
    if (docs.some((row) => !row.fullName || !row.normalizedName || !row.rollNumber || !row.branch)) {
      return res.status(400).json({ message: "Each roster row needs fullName, rollNumber and branch columns" });
    }
    const result = await StudentRoster.bulkWrite(docs.map((doc) => ({
      updateOne: { filter: { collegeId: doc.collegeId, batch: doc.batch, rollNumber: doc.rollNumber }, update: { $set: doc }, upsert: true }
    })), { ordered: false });
    res.status(201).json({ inserted: result.upsertedCount, updated: result.modifiedCount, received: docs.length });
  } catch (error) { next(error); }
});

router.post("/selections/import", async (req, res, next) => {
  try {
    const records = req.body?.records;
    if (!Array.isArray(records) || records.length === 0) return res.status(400).json({ message: "Provide a non-empty records array" });
    if (records.length > 5000) return res.status(413).json({ message: "Import is limited to 5,000 records per request" });
    const docs = records.map((item) => ({
      collegeId: req.user.collegeId,
      batch: String(item.cohortLabel || item.batch || "2028").match(/20\d{2}/)?.[0] || "2028",
      recordId: String(item.recordId || "").trim(),
      studentNameSnapshot: String(item.studentName || item.studentNameSnapshot || "").trim(),
      studentId: null,
      rollNumber: null,
      branch: null,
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
    }));
    const invalid = docs.find((doc) => !doc.recordId || !doc.studentNameSnapshot || !doc.company || !doc.driveId);
    if (invalid) return res.status(400).json({ message: "Each record needs recordId, studentName, company and driveId" });
    const result = await SelectionRecord.bulkWrite(docs.map((doc) => ({ updateOne: { filter: { collegeId: req.user.collegeId, recordId: doc.recordId }, update: { $setOnInsert: doc }, upsert: true } })), { ordered: false });
    res.status(201).json({ message: "Import processed. Existing record IDs were not overwritten.", inserted: result.upsertedCount, matchedExisting: result.matchedCount });
  } catch (error) { next(error); }
});

router.post("/roster/match", async (req, res, next) => {
  try {
    const batch = "2028";
    const result = await matchSelectionsToRoster({ collegeId: req.user.collegeId, batch });
    await writeAudit({req,action:"roster_match",entityType:"SelectionRecord",entityId:`batch-${batch}`,summary:"Matched selection records against official roster; all results require manual review",changes:result});
    res.json({ message: "Roster matching completed. Review all proposed matches and unresolved names before approval.", batch, unmatched: result.noMatch, ...result });
  } catch (error) { next(error); }
});

router.patch("/selections/:id/approval", async (req, res, next) => {
  try {
    const { publicationApprovalStatus, visibility } = req.body || {};
    if (!['pending', 'approved', 'rejected'].includes(publicationApprovalStatus)) return res.status(400).json({ message: "Invalid publication approval status" });
    if (visibility && !['campus', 'public', 'private'].includes(visibility)) return res.status(400).json({ message: "Invalid visibility" });
    const update = { publicationApprovalStatus, visibility: visibility || "campus" };
    if (publicationApprovalStatus === "approved") { update.publicationApprovedBy = req.user._id; update.publicationApprovedAt = new Date(); }
    else { update.publicationApprovedBy = null; update.publicationApprovedAt = null; }
    const record = await SelectionRecord.findOneAndUpdate({ _id: req.params.id, collegeId: req.user.collegeId }, update, { returnDocument:"after" });
    if (!record) return res.status(404).json({ message: "Selection record not found" });
    await writeAudit({req,action:"selection_approval",entityType:"SelectionRecord",entityId:record._id,summary:`Selection ${record.recordId} ${publicationApprovalStatus}/${update.visibility}`});
    res.json({ data: record });
  } catch (error) { next(error); }
});
module.exports = router;
