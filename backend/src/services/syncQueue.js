// Fire-and-forget auto-sync trigger.
// Whenever a property/room/tenant/payment changes, we queue a background sync
// to Google Sheets. This NEVER blocks the API response and NEVER throws back
// to the caller — a Google Sheets outage must not affect PostgreSQL writes.
const pool = require('../config/db');

let sheetsService = null;
// Lazy require to avoid circular dependency (googleSheetsService also touches db).
function getSheetsService() {
  if (!sheetsService) {
    sheetsService = require('./googleSheetsService');
  }
  return sheetsService;
}

async function queueSync(userId, syncType) {
  // Only attempt a sync if this landlord has connected Google Sheets.
  setImmediate(async () => {
    try {
      const conn = await pool.query('SELECT id FROM google_connections WHERE user_id = $1', [userId]);
      if (conn.rows.length === 0) return; // not connected, nothing to do

      const svc = getSheetsService();
      await svc.syncAll(userId, syncType);
    } catch (err) {
      // Swallow errors here - syncAll already logs to sync_logs and marks
      // affected payments as sheet_sync_status = 'failed'. This background
      // trigger must never crash the request/response cycle.
      console.error(`Background sync (${syncType}) failed for user ${userId}:`, err.message);
    }
  });
}

module.exports = { queueSync };
