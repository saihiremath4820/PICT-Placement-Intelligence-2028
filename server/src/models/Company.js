const mongoose = require("mongoose");

const CompanySchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  name: { type: String, required: true, trim: true },
  normalizedName: { type: String, required: true, trim: true },
  sourceCompanyId: { type: String, default: "", trim: true },
  sourceCatalog: { type: String, default: "" },
  sourcePayloadHash: { type: String, default: "" },
  sourceFile: { type: String, default: "" },
  sourceReference: { type: String, default: "" },
  sourceEvidence: { type: mongoose.Schema.Types.Mixed, default: [] },
  organizationType: { type: String, default: "employer" },
  identityVerificationStatus: { type: String, default: "name_as_stated_in_source_pending_official_verification" },
  visibility: { type: String, enum: ["campus", "public", "private"], default: "campus" },
  publicationApprovalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  reviewStatus: { type: String, enum: ["pending_review", "reviewed"], default: "pending_review" },
  website: { type: String, default: "" },
  description: { type: String, default: "" },
  logoUrl: { type: String, default: "" },
  archived: { type: Boolean, default: false }
}, { timestamps: true });

CompanySchema.index({ collegeId: 1, normalizedName: 1 }, { unique: true });
module.exports = mongoose.model("Company", CompanySchema);
