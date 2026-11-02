const AuditLog = require("../models/AuditLog");

async function writeAudit({ req, action, entityType, entityId, summary, changes = null }) {
  return AuditLog.create({
    collegeId: req.user.collegeId,
    actorId: req.user._id,
    action,
    entityType,
    entityId: String(entityId),
    summary,
    changes,
    ipHash: ""
  });
}

module.exports = { writeAudit };
