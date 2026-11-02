const DEMO_DATABASE = "pict_placement_intelligence_demo";
const DEMO_COLLEGE_ID = "PICT-DEMO-LOCAL";
const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

function inspectDemoTarget(uri) {
  if (typeof uri !== "string" || !uri.trim()) throw new Error("Set the explicit local demo URI before continuing.");
  let parsed;
  try { parsed = new URL(uri); } catch { throw new Error("The demo target is not a valid MongoDB URI."); }
  if (parsed.protocol !== "mongodb:" || !LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase())) throw new Error("Synthetic demo data is restricted to MongoDB on loopback; cloud and Atlas targets are refused.");
  if (parsed.username || parsed.password) throw new Error("Use a local loopback demo URI without credentials.");
  if (parsed.pathname.replace(/^\//, "") !== DEMO_DATABASE) throw new Error(`The demo database must be named ${DEMO_DATABASE}.`);
  return { database: DEMO_DATABASE, host: parsed.hostname };
}

function assertDemoMode({ uri, collegeId, enabled }) {
  inspectDemoTarget(uri);
  if (enabled !== "true") throw new Error("Set PICT_DEMO_MODE=true explicitly for demo operations.");
  if (collegeId !== DEMO_COLLEGE_ID) throw new Error(`Demo operations require tenant ${DEMO_COLLEGE_ID}.`);
}

module.exports = { DEMO_DATABASE, DEMO_COLLEGE_ID, inspectDemoTarget, assertDemoMode };
