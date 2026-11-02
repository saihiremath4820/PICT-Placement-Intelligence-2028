const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  collegeId: { type: String, required: true, trim: true },
  dataOrigin: { type: String, enum: ["production", "synthetic_demo"], default: "production", index: true },
  fullName: { type: String, required: true, trim: true },
  email: { type: String, required: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["admin", "tpo", "student"], default: "student" },
  active: { type: Boolean, default: true }
}, { timestamps: true });

UserSchema.index({ collegeId: 1, email: 1 }, { unique: true });
module.exports = mongoose.model("User", UserSchema);
