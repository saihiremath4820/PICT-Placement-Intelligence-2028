const mongoose = require("mongoose");

const OfferRecordSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  batch: { type: String, required: true, default: "2028" },
  recordId: { type: String, required: true, trim: true },
  studentRosterId: { type: mongoose.Schema.Types.ObjectId, ref: "StudentRoster", default: null },
  studentNameSnapshot: { type: String, default: "", trim: true },
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: "Company", default: null },
  driveRecordId: { type: mongoose.Schema.Types.ObjectId, ref: "Drive", default: null },
  company: { type: String, required: true, trim: true },
  driveId: { type: String, required: true, trim: true },
  selectionRecordId: { type: mongoose.Schema.Types.ObjectId, ref: "SelectionRecord", default: null },
  offerType: { type: String, enum: ["ppo", "full_time"], required: true },
  sourceType: { type: String, enum: ["new_hire", "ppo_conversion", "unknown"], default: "unknown" },
  status: { type: String, enum: ["offered", "accepted", "declined", "withdrawn", "hired", "unknown"], default: "unknown" },
  outcomeDate: { type: Date, default: null },
  amount: { type: Number, min: 0, default: null },
  rangeMin: { type: Number, min: 0, default: null },
  rangeMax: { type: Number, min: 0, default: null },
  currency: { type: String, default: "INR", trim: true },
  compensationPeriod: { type: String, enum: ["annual", "monthly", "one_time", "not_stated"], default: "not_stated" },
  amountUnit: { type: String, enum: ["INR", "INR_LPA", "INR_K", "other", "not_stated"], default: "not_stated" },
  stipendAmount: { type: Number, min: 0, default: null },
  stipendPeriod: { type: String, enum: ["monthly", "one_time", "not_stated"], default: "not_stated" },
  compensationStatus: { type: String, enum: ["confirmed", "advertised", "conditional", "estimated", "not_disclosed"], default: "not_disclosed" },
  sourceReference: { type: String, default: "", maxlength: 1000 },
  verificationStatus: { type: String, enum: ["pending", "verified", "disputed"], default: "pending" },
  visibility: { type: String, enum: ["campus", "public", "private"], default: "campus" },
  publicationApprovalStatus: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  publicationApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  publicationApprovedAt: { type: Date, default: null }
}, { timestamps: true });

OfferRecordSchema.index({ collegeId: 1, recordId: 1 }, { unique: true });
OfferRecordSchema.index({ collegeId: 1, batch: 1, company: 1, driveId: 1, offerType: 1 });
OfferRecordSchema.index({ collegeId: 1, batch: 1, studentRosterId: 1, offerType: 1 });
OfferRecordSchema.index({ collegeId: 1, visibility: 1, publicationApprovalStatus: 1, outcomeDate: -1 });
module.exports = mongoose.model("OfferRecord", OfferRecordSchema);
