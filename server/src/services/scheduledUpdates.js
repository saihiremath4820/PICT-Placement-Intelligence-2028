const PlacementUpdate = require("../models/PlacementUpdate");
const AuditLog = require("../models/AuditLog");

async function publishScheduledUpdates() {
  const now = new Date();
  let published = 0;
  while (true) {
    const row = await PlacementUpdate.findOneAndUpdate(
      { status: "scheduled", scheduledAt: { $lte: now } },
      { $set: { status: "published", publishedAt: now } },
      { returnDocument:"after", sort: { scheduledAt: 1, _id: 1 } }
    ).select("_id collegeId updateId").lean();
    if (!row) break;
    await AuditLog.create({ collegeId: row.collegeId, action: "scheduled_publish", entityType: "PlacementUpdate", entityId: String(row._id), actorLabel: "System", summary: `Automatically published scheduled update ${row.updateId}` });
    published += 1;
  }
  return published;
}
module.exports = { publishScheduledUpdates };
