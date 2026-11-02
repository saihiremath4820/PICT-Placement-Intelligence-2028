const mongoose = require("mongoose");
const BatchCoverageSchema = new mongoose.Schema({
  collegeId: { type: String, required: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  batch: { type: String, required: true },
  outcomesComplete: { type: Boolean, default: false },
  sourceDescription: { type: String, default: "", maxlength: 1000 },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
}, { timestamps: true });
BatchCoverageSchema.index({ collegeId: 1, batch: 1 }, { unique: true });
module.exports = mongoose.model("BatchCoverage", BatchCoverageSchema);
