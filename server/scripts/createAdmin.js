require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../src/models/User");

(async () => {
  try {
    const { MONGO_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, COLLEGE_ID } = process.env;
    if (!MONGO_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD || !COLLEGE_ID) throw new Error("Set MONGO_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD and COLLEGE_ID in server/.env");
    if (ADMIN_PASSWORD.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");
    await mongoose.connect(MONGO_URI);
    const email = ADMIN_EMAIL.toLowerCase().trim();
    const existing = await User.findOne({ collegeId: COLLEGE_ID, email });
    if (existing) throw new Error("An account with this email already exists for this college");
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    await User.create({ collegeId: COLLEGE_ID, fullName: ADMIN_NAME, email, passwordHash, role: "admin" });
    console.log(`Admin created: ${email}`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await mongoose.disconnect(); }
})();
