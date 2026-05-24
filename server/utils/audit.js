const db = require('../config/db');

async function logAudit(userId, action, entityType = null, entityId = null, details = null, ip = null) {
  try {
    await db.query(
      `SELECT log_audit_event($1, $2, $3, $4, $5::jsonb, $6::inet)`,
      [userId, action, entityType, entityId, details ? JSON.stringify(details) : null, ip || null]
    );
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

module.exports = { logAudit };
