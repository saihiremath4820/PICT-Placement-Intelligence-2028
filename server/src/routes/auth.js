const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { requireAuth } = require("../middleware/auth");
const rateLimit = require("express-rate-limit");

const router = express.Router();
const loginRateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: { message: "Too many login attempts. Try again later." } });
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 24 * 60 * 60 * 1000, path: "/" });

router.post("/login", loginRateLimit, async (req, res, next) => {
  try {
    const { email, password, collegeId } = req.body || {};
    if (!email || !password || !collegeId) return res.status(400).json({ message: "Email, password and college ID are required" });
    const user = await User.findOne({ email: String(email).toLowerCase().trim(), collegeId: String(collegeId).trim(), active: true });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ message: "Invalid login details" });
    const token = jwt.sign({ sub: user._id.toString(), collegeId: user.collegeId, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || "1d" });
    res.cookie("pict_session", token, cookieOptions());
    res.json({ user: { id: user._id, fullName: user.fullName, email: user.email, role: user.role, collegeId: user.collegeId } });
  } catch (error) { next(error); }
});

router.post("/logout", (req, res) => { res.clearCookie("pict_session", { path: "/" }); res.json({ message: "Logged out" }); });
router.get("/me", requireAuth, (req, res) => res.json({ user: { id: req.user._id, fullName: req.user.fullName, email: req.user.email, role: req.user.role, collegeId: req.user.collegeId } }));

module.exports = router;
