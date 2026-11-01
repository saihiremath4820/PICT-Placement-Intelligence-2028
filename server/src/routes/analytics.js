const express = require("express");
const SelectionRecord = require("../models/SelectionRecord");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();
router.use(requireAuth);

router.get("/summary", async (req, res, next) => {
  try {
    const match = req.user.role === "admin" || req.user.role === "tpo"
      ? { collegeId: req.user.collegeId }
      : { collegeId: req.user.collegeId, visibility: "campus", publicationApprovalStatus: "approved" };
    const [totalSelections, companies, driveCohorts, branchCounts, unverifiedCount] = await Promise.all([
      SelectionRecord.countDocuments(match),
      SelectionRecord.distinct("company", match),
      SelectionRecord.distinct("driveId", match),
      SelectionRecord.aggregate([
        { $match: { ...match, branchAttributionStatus: "verified_official_roster", branch: { $ne: null } } },
        { $group: { _id: "$branch", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } }
      ]),
      SelectionRecord.countDocuments({ ...match, branchAttributionStatus: { $ne: "verified_official_roster" } })
    ]);
    res.json({ totalSelections, companyCount: companies.length, driveCohortCount: driveCohorts.length, unverifiedBranchCount: unverifiedCount, branchCounts });
  } catch (error) { next(error); }
});

router.get("/companies", async (req, res, next) => {
  try {
    const data = await SelectionRecord.aggregate([
      { $match: req.user.role === "admin" || req.user.role === "tpo"
        ? { collegeId: req.user.collegeId }
        : { collegeId: req.user.collegeId, visibility: "campus", publicationApprovalStatus: "approved" } },
      { $group: { _id: "$company", selections: { $sum: 1 }, drives: { $addToSet: "$driveId" } } },
      { $project: { _id: 0, company: "$_id", selections: 1, driveCount: { $size: "$drives" } } },
      { $sort: { selections: -1, company: 1 } }
    ]);
    res.json({ data });
  } catch (error) { next(error); }
});
module.exports = router;
