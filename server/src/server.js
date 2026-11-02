const demoMode = process.env.PICT_DEMO_MODE === "true";
if (!demoMode) require("dotenv").config();
else require("./services/demoSafety").assertDemoMode({ uri: process.env.MONGO_URI, collegeId: process.env.COLLEGE_ID, enabled: process.env.PICT_DEMO_MODE });
const connectDatabase = require("./config/db");
const app = require("./app");

const port = Number(process.env.PORT || 5000);
if (process.env.NODE_ENV === "production") {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must be configured with at least 32 characters in production");
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32) throw new Error("CRON_SECRET must be configured with at least 32 characters in production");
}
connectDatabase().then(() => {
  const server = app.listen(port, () => console.log(`Placement Intelligence API listening on ${port}`));
  const shutdown = (signal) => {
    console.log(JSON.stringify({ event: "shutdown", signal }));
    server.close(() => require("mongoose").disconnect().finally(() => process.exit(0)));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}).catch((error) => {
  console.error(JSON.stringify({ event: "database_connection_failed", code: error.name || "connection_error" }));
  process.exit(1);
});
