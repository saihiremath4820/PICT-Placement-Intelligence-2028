const express = require("express");
const path = require("node:path");
const fs = require("node:fs");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const rateLimit = require("express-rate-limit");
const crypto = require("node:crypto");
const mongoose = require("mongoose");
const { publishScheduledUpdates } = require("./services/scheduledUpdates");

const app = express();
app.disable("x-powered-by");
app.use(helmet());
const devOrigins = process.env.NODE_ENV === "production" ? [] : ["http://localhost:5173", "http://127.0.0.1:5173"];
const allowedOrigins = new Set([process.env.CLIENT_URL, ...devOrigins, ...(process.env.TRUSTED_ORIGINS || "").split(",")].map(value => value && value.trim()).filter(Boolean));
app.use(cors({ origin(origin, callback) { callback(null, !origin || allowedOrigins.has(origin)); }, credentials: true }));
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method) || !req.cookies?.pict_session) return next();
  const origin = req.get("origin");
  if (!origin || !allowedOrigins.has(origin)) return res.status(403).json({ message: "Request origin is not allowed" });
  next();
});
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: true, legacyHeaders: false }));
app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "pict-placement-intelligence-api" }));
app.get("/api/ready", (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ status: ready ? "ready" : "not_ready" });
});
app.post("/api/cron/publish-scheduled", async (req, res, next) => {
  const supplied = req.get("authorization")?.replace(/^Bearer\s+/i, "") || "";
  const expected = process.env.CRON_SECRET || "";
  if (!expected || supplied.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))) return res.status(401).json({ message: "Unauthorized" });
  try { res.json({ published: await publishScheduledUpdates() }); } catch (error) { next(error); }
});
app.use("/api/auth", require("./routes/auth"));
app.use("/api/public", require("./routes/public"));
app.use("/api/selections", require("./routes/selections"));
app.use("/api/analytics", require("./routes/analytics"));
app.use("/api/admin", require("./routes/admin"));
app.use("/api/admin", require("./routes/adminCatalog"));
const clientDist = path.resolve(__dirname, "../../client/dist");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false, maxAge: process.env.NODE_ENV === "production" ? "1y" : 0 }));
  app.get(/^(?!\/api\/).*/, (_req, res) => res.sendFile(path.join(clientDist, "index.html")));
}
app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((error, _req, res, _next) => {
  if (process.env.NODE_ENV === "production") console.error(JSON.stringify({ event: "request_error", status: error.status || 500, code: error.code || "internal" }));
  else console.error(error);
  res.status(error.status || 500).json({ message: process.env.NODE_ENV === "production" ? "Internal server error" : error.message });
});
module.exports = app;
