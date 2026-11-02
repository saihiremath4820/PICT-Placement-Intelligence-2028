const mongoose = require("mongoose");
const AuditLogSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  actorLabel: { type: String, default: "", maxlength: 80 },
  action: { type: String, required: true, maxlength: 100 },
  entityType: { type: String, required: true, maxlength: 80 },
  entityId: { type: String, required: true, maxlength: 120 },
  summary: { type: String, required: true, maxlength: 500 },
  changes: { type: mongoose.Schema.Types.Mixed, default: null },
  ipHash: { type: String, default: "" }
}, { timestamps: true });
AuditLogSchema.index({ collegeId: 1, createdAt: -1 });
AuditLogSchema.index({ collegeId: 1, entityType: 1, entityId: 1, createdAt: -1 });
module.exports = mongoose.model("AuditLog", AuditLogSchema);
