const mongoose = require("mongoose");

const StudentRosterSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  batch: { type: String, required: true, default: "2028" },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  fullName: { type: String, required: true, trim: true },
  normalizedName: { type: String, required: true, trim: true },
  rollNumber: { type: String, required: true, trim: true },
  branch: { type: String, required: true, trim: true },
  importedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  sourceFile: { type: String, default: "official student masterlist" }
}, { timestamps: true });

StudentRosterSchema.index({ collegeId: 1, batch: 1, rollNumber: 1 }, { unique: true });
StudentRosterSchema.index({ collegeId: 1, batch: 1, normalizedName: 1 });
module.exports = mongoose.model("StudentRoster", StudentRosterSchema);
