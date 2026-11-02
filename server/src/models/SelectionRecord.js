const mongoose = require("mongoose");

const SelectionRecordSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  batch: { type: String, required: true, default: "2028" },
  recordId: { type: String, required: true, trim: true },
  studentNameSnapshot: { type: String, required: true, trim: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  studentRosterId: { type: mongoose.Schema.Types.ObjectId, ref: "StudentRoster", default: null },
  rollNumber: { type: String, default: null, trim: true },
  branch: { type: String, default: null, trim: true },
  branchAttributionStatus: {
    type: String,
    enum: ["pending_official_student_master_match", "verified_official_roster", "no_match", "ambiguous", "manual_review"],
    default: "pending_official_student_master_match"
  },
  company: { type: String, required: true, trim: true },
  driveId: { type: String, required: true, trim: true },
  driveRecordKind: { type: String, enum: ["internship_drive", "selection_only", "hackathon"], default: "internship_drive" },
  driveTitleOrRole: { type: String, default: "" },
  selectionType: { type: String, default: "internship" },
  selectionStatus: { type: String, default: "selected_announced" },
  selectionAnnouncedAt: { type: Date, default: null },
  selectionAnnouncementReference: { type: String, default: "" },
  sourceGroup: { type: String, default: "" },
  sourceGroupIsBranchSpecific: { type: Boolean, default: false },
  furtherDriveRestriction: { type: String, default: "" },
  restrictionSourceText: { type: String, default: "" },
  restrictionEnforcement: { type: String, default: "record_only_requires_TPO_review" },
  sourceMatchStatus: { type: String, default: "source_extracted" },
  officialRosterMatchStatus: { type: String, default: "pending_official_student_master_match" },
  sourceFile: { type: String, default: "" },
  sourceEvidence: { type: [{
    lineStart: { type: Number, required: true },
    lineEnd: { type: Number, required: true },
    date: { type: Date, required: true },
    messageKind: { type: String, required: true }
  }], default: [] },
  verificationStatus: { type: String, enum: ["source_extracted", "roster_matched", "admin_verified", "disputed", "corrected"], default: "source_extracted" },
  visibility: { type: String, enum: ["campus", "public", "private"], default: "campus" },
  publicationApprovalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  publicationApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  publicationApprovedAt: { type: Date, default: null }
}, { timestamps: true });

SelectionRecordSchema.index({ collegeId: 1, recordId: 1 }, { unique: true });
SelectionRecordSchema.index({ collegeId: 1, company: 1, driveId: 1 });
SelectionRecordSchema.index({ collegeId: 1, branch: 1, branchAttributionStatus: 1 });
SelectionRecordSchema.index({ collegeId: 1, studentId: 1 });
SelectionRecordSchema.index({ collegeId: 1, batch: 1, selectionAnnouncedAt: -1 });
SelectionRecordSchema.index({ collegeId: 1, visibility: 1, publicationApprovalStatus: 1 });
module.exports = mongoose.model("SelectionRecord", SelectionRecordSchema);
