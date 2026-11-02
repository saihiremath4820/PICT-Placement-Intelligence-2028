const mongoose = require("mongoose");
const FeedbackSubmissionSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, index: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  kind: { type: String, enum: ["feedback", "correction"], required: true },
  company: { type: String, default: "", maxlength: 120 },
  driveId: { type: String, default: "", maxlength: 120 },
  field: { type: String, default: "", maxlength: 120 },
  currentValue: { type: String, default: "", maxlength: 1000 },
  proposedCorrection: { type: String, default: "", maxlength: 2000 },
  note: { type: String, required: true, maxlength: 3000 },
  source: { type: String, default: "", maxlength: 1000 },
  contact: { type: String, default: "", maxlength: 200 },
  status: { type: String, enum: ["pending", "resolved", "declined"], default: "pending" },
  adminNote: { type: String, default: "", maxlength: 1000 }
}, { timestamps: true });
FeedbackSubmissionSchema.index({ collegeId: 1, status: 1, createdAt: -1 });
module.exports = mongoose.model("FeedbackSubmission", FeedbackSubmissionSchema);
