const mongoose = require("mongoose");

const DriveSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null },
  companyName: { type: String, required: true, trim: true },
  driveId: { type: String, required: true, trim: true },
  title: { type: String, default: "" },
  batch: { type: String, default: "2028" },
  recordKind: { type: String, enum: ["internship_drive", "selection_only", "hackathon"], default: "internship_drive" },
  driveType: { type: String, default: "internship" },
  driveDate: { type: Date, default: null },
  notes: { type: String, default: "" }
}, { timestamps: true });

DriveSchema.index({ collegeId:  1, driveId: 1 }, { unique: true });
module.exports = mongoose.model("Drive", DriveSchema);
