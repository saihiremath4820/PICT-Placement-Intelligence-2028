const mongoose = require("mongoose");

const StudentStageEventSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  batch: { type: String, required: true, default: "2028" },
  eventId: { type: String, required: true, trim: true },
  studentRosterId: { type: mongoose.Schema.Types.ObjectId, ref: "StudentRoster", required: true },
  selectionRecordId: { type: mongoose.Schema.Types.ObjectId, ref: "SelectionRecord", default: null },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null },
  driveRecordId: { type: mongoose.Schema.Types.ObjectId, ref: "Drive", default: null },
  company: { type: String, required: true, trim: true },
  driveId: { type: String, required: true, trim: true },
  stage: { type: String, required: true, trim: true, maxlength: 80 },
  stageOrder: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ["reached", "passed", "not_advanced", "withdrawn", "unknown"], default: "reached" },
  occurredAt: { type: Date, default: null },
  sourceReference: { type: String, default: "", maxlength: 1000 },
  verificationStatus: { type: String, enum: ["pending", "verified", "disputed"], default: "pending" },
  visibility: { type: String, enum: ["campus", "public", "private"], default: "campus" },
  publicationApprovalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
}, { timestamps: true });

StudentStageEventSchema.index({ collegeId: 1, eventId: 1 }, { unique: true });
StudentStageEventSchema.index({ collegeId: 1, batch: 1, company: 1, driveId: 1, stage: 1 });
StudentStageEventSchema.index({ collegeId: 1, visibility: 1, publicationApprovalStatus: 1, occurredAt: -1 });

module.exports = mongoose.model("StudentStageEvent", StudentStageEventSchema);
