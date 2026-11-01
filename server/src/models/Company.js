const mongoose = require("mongoose");

const CompanySchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true },
  normalizedName: { type: String, required: true, trim: true },
  website: { type: String, default: "" },
  description: { type: String, default: "" }
}, { timestamps: true });

CompanySchema.index({ collegeId: 1, normalizedName: 1 }, { unique: true });
module.exports = mongoose.model("Company", CompanySchema);
