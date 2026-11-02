const mongoose = require("mongoose");
const PlacementUpdateSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  batch: { type: String, required: true, default: "2028" },
  updateId: { type: String, required: true, trim: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null },
  companyName: { type: String, required: true, trim: true },
  driveId: { type: String, default: "", trim: true },
  driveRecordId: { type: mongoose.Schema.Types.ObjectId, ref: "Drive", default: null },
  category: { type: String, enum: ["drive_announced", "shortlist_announced", "internship_result", "ppo_result", "full_time_result", "postponed", "rescheduled", "cancelled", "status_change", "other"], required: true },
  title: { type: String, required: true, maxlength: 180 },
  summary: { type: String, required: true, maxlength: 2000 },
  occurredAt: { type: Date, required: true },
  scheduledAt: { type: Date, default: null },
  sourceReference: { type: String, default: "", maxlength: 1000 },
  status: { type: String, enum: ["draft", "scheduled", "published", "archived"], default: "draft" },
  publishedAt: { type: Date, default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });
PlacementUpdateSchema.index({ collegeId: 1, updateId: 1 }, { unique: true });
PlacementUpdateSchema.index({ collegeId: 1, batch: 1, status: 1, occurredAt: -1 });
PlacementUpdateSchema.index({ collegeId: 1, scheduledAt: 1, status: 1 });
module.exports = mongoose.model("PlacementUpdate", PlacementUpdateSchema);
