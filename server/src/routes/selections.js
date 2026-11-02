const express = require("express");
const SelectionRecord = require("../models/SelectionRecord");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const { company, branch, driveId, search, page = 1, limit = 25 } = req.query;
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 25));
    const filter = req.user.role === "admin" || req.user.role === "tpo"
      ? { collegeId: req.user.collegeId }
      : { collegeId: req.user.collegeId, visibility: "campus", publicationApprovalStatus: "approved" };
    if (company) filter.company = String(company);
    if (branch === "unverified") filter.branchAttributionStatus = { $ne: "verified_official_roster" };
    else if (branch) filter.branch = String(branch);
    if (driveId) filter.driveId = String(driveId);
    if (req.query.selectionType) filter.selectionType = String(req.query.selectionType).slice(0, 40);
    if (req.query.selectionStatus) filter.selectionStatus = String(req.query.selectionStatus).slice(0, 50);
    if (req.query.from || req.query.to) {
      filter.selectionAnnouncedAt = {};
      if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filter.selectionAnnouncedAt.$gte = new Date(req.query.from);
      if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) filter.selectionAnnouncedAt.$lte = new Date(req.query.to);
      if (!Object.keys(filter.selectionAnnouncedAt).length) delete filter.selectionAnnouncedAt;
    }
    if (search) filter.studentNameSnapshot = { $regex: String(search).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    const [data, total] = await Promise.all([
      SelectionRecord.find(filter).sort({ company: 1, driveId: 1, studentNameSnapshot: 1 }).skip((safePage - 1) * safeLimit).limit(safeLimit).select("studentNameSnapshot company driveId driveTitleOrRole branch branchAttributionStatus selectionType selectionStatus selectionAnnouncedAt driveRecordKind visibility publicationApprovalStatus").lean(),
      SelectionRecord.countDocuments(filter)
    ]);
    res.json({ data, total, page: safePage, limit: safeLimit, totalPages: Math.ceil(total / safeLimit) });
  } catch (error) { next(error); }
});

router.get("/companies", async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" || req.user.role === "tpo"
      ? { collegeId: req.user.collegeId }
      : { collegeId: req.user.collegeId, visibility: "campus", publicationApprovalStatus: "approved" };
    const companies = await SelectionRecord.distinct("company", filter);
    res.json({ data: companies.sort() });
  } catch (error) { next(error); }
});

router.get("/branches", async (req, res, next) => {
  try {
    const filter = req.user.role === "admin" || req.user.role === "tpo"
      ? { collegeId: req.user.collegeId, branchAttributionStatus: "verified_official_roster", branch: { $ne: null } }
      : { collegeId: req.user.collegeId, visibility: "campus", publicationApprovalStatus: "approved", branchAttributionStatus: "verified_official_roster", branch: { $ne: null } };
    const branches = await SelectionRecord.distinct("branch", filter);
    res.json({ data: branches.filter(Boolean).sort() });
  } catch (error) { next(error); }
});
module.exports = router;
