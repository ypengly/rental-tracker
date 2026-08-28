const { google } = require('googleapis');
const pool = require('../config/db');
require('dotenv').config();

const SPREADSHEET_TITLE = 'Rental Property Records';
const SHEET_NAMES = ['Properties', 'Rooms', 'Tenants', 'Payments'];

const HEADERS = {
  Properties: ['ID', 'Property Name', 'Address', 'Description', 'Created Date'],
  Rooms: ['ID', 'Property', 'Room Number', 'Floor', 'Monthly Rent', 'Status', 'Tenant'],
  Tenants: ['ID', 'Full Name', 'Phone', 'Email', 'Property', 'Room', 'Monthly Rent', 'Move-in Date', 'Lease End Date', 'Status'],
  Payments: ['ID', 'Tenant', 'Property', 'Room', 'Amount', 'Payment Month', 'Payment Date', 'Payment Method', 'Status', 'Note'],
};

function getOAuthClient() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

function getAuthUrl(state) {
  const oAuth2Client = getOAuthClient();
  return oAuth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent', // ensures a refresh_token is always returned
    scope: [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/userinfo.email',
    ],
    state,
  });
}

// Exchanges the OAuth code for tokens, creates (or reuses) the spreadsheet,
// and stores everything in google_connections. Tokens never touch the frontend.
async function handleOAuthCallback(userId, code) {
  const oAuth2Client = getOAuthClient();
  const { tokens } = await oAuth2Client.getToken(code);
  oAuth2Client.setCredentials(tokens);

  const sheets = google.sheets({ version: 'v4', auth: oAuth2Client });
  const drive = google.drive({ version: 'v3', auth: oAuth2Client });

  // Look for an existing "Rental Property Records" spreadsheet owned by this user first.
  let spreadsheetId;
  const existing = await drive.files.list({
    q: `name='${SPREADSHEET_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`,
    fields: 'files(id, name)',
    spaces: 'drive',
  });

  if (existing.data.files && existing.data.files.length > 0) {
    spreadsheetId = existing.data.files[0].id;
  } else {
    const created = await sheets.spreadsheets.create({
      requestBody: {
        properties: { title: SPREADSHEET_TITLE },
        sheets: SHEET_NAMES.map((title) => ({ properties: { title } })),
      },
    });
    spreadsheetId = created.data.spreadsheetId;

    // Write header rows for each sheet.
    for (const sheetName of SHEET_NAMES) {
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${sheetName}!A1`,
        valueInputOption: 'RAW',
        requestBody: { values: [HEADERS[sheetName]] },
      });
    }
  }

  const expiryDate = tokens.expiry_date ? new Date(tokens.expiry_date) : null;

  await pool.query(
    `INSERT INTO google_connections (user_id, access_token, refresh_token, token_expiry, spreadsheet_id, spreadsheet_name)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id) DO UPDATE SET
       access_token = EXCLUDED.access_token,
       refresh_token = COALESCE(EXCLUDED.refresh_token, google_connections.refresh_token),
       token_expiry = EXCLUDED.token_expiry,
       spreadsheet_id = EXCLUDED.spreadsheet_id,
       spreadsheet_name = EXCLUDED.spreadsheet_name`,
    [userId, tokens.access_token, tokens.refresh_token, expiryDate, spreadsheetId, SPREADSHEET_TITLE]
  );

  return spreadsheetId;
}

// Builds an authenticated client for a user, auto-refreshing the access token if needed.
async function getAuthedClientForUser(userId) {
  const res = await pool.query('SELECT * FROM google_connections WHERE user_id = $1', [userId]);
  const conn = res.rows[0];
  if (!conn) {
    const err = new Error('Google Sheets is not connected for this account.');
    err.status = 400;
    throw err;
  }

  const oAuth2Client = getOAuthClient();
  oAuth2Client.setCredentials({
    access_token: conn.access_token,
    refresh_token: conn.refresh_token,
    expiry_date: conn.token_expiry ? new Date(conn.token_expiry).getTime() : undefined,
  });

  // Persist refreshed tokens automatically.
  oAuth2Client.on('tokens', async (tokens) => {
    if (tokens.access_token || tokens.refresh_token) {
      await pool.query(
        `UPDATE google_connections SET
           access_token = COALESCE($1, access_token),
           refresh_token = COALESCE($2, refresh_token),
           token_expiry = COALESCE($3, token_expiry)
         WHERE user_id = $4`,
        [
          tokens.access_token || null,
          tokens.refresh_token || null,
          tokens.expiry_date ? new Date(tokens.expiry_date) : null,
          userId,
        ]
      );
    }
  });

  return { oAuth2Client, spreadsheetId: conn.spreadsheet_id };
}

async function getStatus(userId) {
  const res = await pool.query('SELECT * FROM google_connections WHERE user_id = $1', [userId]);
  const conn = res.rows[0];
  if (!conn) return { connected: false };

  return {
    connected: true,
    spreadsheetId: conn.spreadsheet_id,
    spreadsheetName: conn.spreadsheet_name,
    lastSyncedAt: conn.last_synced_at,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${conn.spreadsheet_id}/edit`,
  };
}

async function disconnect(userId) {
  await pool.query('DELETE FROM google_connections WHERE user_id = $1', [userId]);
}

// Pulls every row of live data straight from PostgreSQL (source of truth) and
// overwrites each sheet tab. Simple, predictable, and always consistent —
// no incremental-diff bugs to worry about for a tracker this size.
async function syncAll(userId, syncType = 'manual') {
  const logRes = await pool.query(
    `INSERT INTO sync_logs (user_id, sync_type, status) VALUES ($1, $2, 'in_progress') RETURNING id`,
    [userId, syncType]
  );
  const logId = logRes.rows[0].id;

  try {
    const { oAuth2Client, spreadsheetId } = await getAuthedClientForUser(userId);
    if (!spreadsheetId) throw new Error('No spreadsheet linked to this account.');
    const sheets = google.sheets({ version: 'v4', auth: oAuth2Client });

    const properties = await pool.query(
      `SELECT id, name, address, description, created_at FROM properties WHERE user_id = $1 ORDER BY id`,
      [userId]
    );
    const rooms = await pool.query(
      `SELECT r.id, p.name AS property_name, r.room_number, r.floor, r.monthly_rent, r.status, t.full_name AS tenant_name
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       LEFT JOIN tenants t ON t.room_id = r.id AND t.status = 'Active'
       WHERE p.user_id = $1
       ORDER BY r.id`,
      [userId]
    );
    const tenants = await pool.query(
      `SELECT t.id, t.full_name, t.phone, t.email, p.name AS property_name, r.room_number,
              t.monthly_rent, t.move_in_date, t.lease_end_date, t.status
       FROM tenants t
       JOIN properties p ON p.id = t.property_id
       LEFT JOIN rooms r ON r.id = t.room_id
       WHERE t.user_id = $1
       ORDER BY t.id`,
      [userId]
    );
    const payments = await pool.query(
      `SELECT pay.id, t.full_name AS tenant_name, p.name AS property_name, r.room_number,
              pay.amount, pay.payment_month, pay.payment_date, pay.payment_method, pay.status, pay.note
       FROM payments pay
       JOIN tenants t ON t.id = pay.tenant_id
       JOIN properties p ON p.id = pay.property_id
       LEFT JOIN rooms r ON r.id = pay.room_id
       WHERE pay.user_id = $1
       ORDER BY pay.id`,
      [userId]
    );

    const dataByRange = [
      {
        range: 'Properties!A1',
        values: [
          HEADERS.Properties,
          ...properties.rows.map((r) => [
            r.id,
            r.name,
            r.address || '',
            r.description || '',
            new Date(r.created_at).toLocaleDateString('en-GB'),
          ]),
        ],
      },
      {
        range: 'Rooms!A1',
        values: [
          HEADERS.Rooms,
          ...rooms.rows.map((r) => [
            r.id,
            r.property_name,
            r.room_number,
            r.floor || '',
            Number(r.monthly_rent),
            r.status,
            r.tenant_name || '',
          ]),
        ],
      },
      {
        range: 'Tenants!A1',
        values: [
          HEADERS.Tenants,
          ...tenants.rows.map((t) => [
            t.id,
            t.full_name,
            t.phone || '',
            t.email || '',
            t.property_name,
            t.room_number || '',
            Number(t.monthly_rent),
            t.move_in_date ? new Date(t.move_in_date).toLocaleDateString('en-GB') : '',
            t.lease_end_date ? new Date(t.lease_end_date).toLocaleDateString('en-GB') : '',
            t.status,
          ]),
        ],
      },
      {
        range: 'Payments!A1',
        values: [
          HEADERS.Payments,
          ...payments.rows.map((p) => [
            p.id,
            p.tenant_name,
            p.property_name,
            p.room_number || '',
            Number(p.amount),
            p.payment_month,
            p.payment_date ? new Date(p.payment_date).toLocaleDateString('en-GB') : '',
            p.payment_method,
            p.status,
            p.note || '',
          ]),
        ],
      },
    ];

    for (const { range, values } of dataByRange) {
      // Clear old content first so shrinking data doesn't leave stale rows behind.
      const sheetName = range.split('!')[0];
      await sheets.spreadsheets.values.clear({ spreadsheetId, range: sheetName });
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range,
        valueInputOption: 'RAW',
        requestBody: { values },
      });
    }

    await pool.query('UPDATE google_connections SET last_synced_at = now() WHERE user_id = $1', [userId]);
    await pool.query(
      `UPDATE sync_logs SET status = 'success', completed_at = now() WHERE id = $1`,
      [logId]
    );
    await pool.query(
      `UPDATE payments SET sheet_sync_status = 'synced' WHERE user_id = $1 AND sheet_sync_status != 'synced'`,
      [userId]
    );

    return { success: true, syncedAt: new Date().toISOString() };
  } catch (err) {
    await pool.query(
      `UPDATE sync_logs SET status = 'failed', completed_at = now(), error_message = $1 WHERE id = $2`,
      [err.message, logId]
    );
    await pool.query(
      `UPDATE payments SET sheet_sync_status = 'failed' WHERE user_id = $1 AND sheet_sync_status = 'pending'`,
      [userId]
    );
    const wrapped = new Error(err.message || 'Google Sheets synchronization failed.');
    wrapped.status = 502;
    throw wrapped;
  }
}

async function getLogs(userId) {
  const res = await pool.query(
    `SELECT id, sync_type, status, started_at, completed_at, error_message
     FROM sync_logs WHERE user_id = $1 ORDER BY started_at DESC LIMIT 20`,
    [userId]
  );
  return res.rows.map((r) => ({
    id: r.id,
    syncType: r.sync_type,
    status: r.status,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    errorMessage: r.error_message,
  }));
}

module.exports = {
  getAuthUrl,
  handleOAuthCallback,
  getStatus,
  disconnect,
  syncAll,
  getLogs,
};
