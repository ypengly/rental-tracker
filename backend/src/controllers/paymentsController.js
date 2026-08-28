const { z } = require('zod');
const pool = require('../config/db');
const { queueSync } = require('../services/syncQueue');
const sheetsService = require('../services/googleSheetsService');

const paymentSchema = z.object({
  tenantId: z.coerce.number().int().positive(),
  paymentMonth: z.string().min(1, 'Payment month is required'),
  amount: z.coerce.number().positive('Amount must be greater than zero'),
  paymentDate: z.string().min(1, 'Payment date is required'),
  paymentMethod: z.enum(['Cash', 'ABA', 'Bank Transfer', 'Other']),
  status: z.enum(['Paid', 'Pending', 'Overdue']).optional(),
  note: z.string().optional(),
});

async function listPayments(req, res, next) {
  try {
    const { tenantId, propertyId, status } = req.query;
    const params = [req.user.id];
    let where = 'pay.user_id = $1';
    if (tenantId) {
      params.push(tenantId);
      where += ` AND pay.tenant_id = $${params.length}`;
    }
    if (propertyId) {
      params.push(propertyId);
      where += ` AND pay.property_id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      where += ` AND pay.status = $${params.length}`;
    }

    const result = await pool.query(
      `SELECT pay.id, pay.amount, pay.payment_month, pay.payment_date, pay.payment_method,
              pay.status, pay.note, pay.sheet_sync_status,
              t.id AS tenant_id, t.full_name AS tenant_name,
              p.id AS property_id, p.name AS property_name,
              r.id AS room_id, r.room_number
       FROM payments pay
       JOIN tenants t ON t.id = pay.tenant_id
       JOIN properties p ON p.id = pay.property_id
       LEFT JOIN rooms r ON r.id = pay.room_id
       WHERE ${where}
       ORDER BY pay.payment_date DESC, pay.id DESC`,
      params
    );
    res.json(result.rows.map(mapPayment));
  } catch (err) {
    next(err);
  }
}

async function createPayment(req, res, next) {
  try {
    const data = paymentSchema.parse(req.body);

    const tenantRes = await pool.query(
      'SELECT id, property_id, room_id FROM tenants WHERE id = $1 AND user_id = $2',
      [data.tenantId, req.user.id]
    );
    if (tenantRes.rows.length === 0) {
      return res.status(404).json({ error: 'Tenant not found.' });
    }
    const tenant = tenantRes.rows[0];

    // 1. Save to PostgreSQL first. This must never be lost, regardless of Sheets availability.
    const result = await pool.query(
      `INSERT INTO payments (user_id, tenant_id, property_id, room_id, amount, payment_month, payment_date, payment_method, status, note, sheet_sync_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'pending')
       RETURNING id, amount, payment_month, payment_date, payment_method, status, note, sheet_sync_status`,
      [
        req.user.id,
        data.tenantId,
        tenant.property_id,
        tenant.room_id,
        data.amount,
        data.paymentMonth,
        data.paymentDate,
        data.paymentMethod,
        data.status || 'Paid',
        data.note || null,
      ]
    );
    const payment = result.rows[0];

    // 2 & 3. Dashboard stats and tenant history are always derived live from
    // PostgreSQL (see dashboardController / tenantsController), so no extra
    // write is needed here - they update automatically the next time they're read.

    // 4 & 5. Attempt an immediate sync to Google Sheets (if connected). If it fails,
    // the payment stays safely in PostgreSQL with sheet_sync_status = 'failed'
    // and the frontend shows a Retry Sync action.
    let syncResult = { attempted: false, success: false };
    const conn = await pool.query('SELECT id FROM google_connections WHERE user_id = $1', [req.user.id]);
    if (conn.rows.length > 0) {
      syncResult.attempted = true;
      try {
        await sheetsService.syncAll(req.user.id, 'auto-payment');
        syncResult.success = true;
      } catch (err) {
        syncResult.success = false;
        syncResult.error = err.message;
      }
    }

    const refreshed = await pool.query(
      `SELECT id, amount, payment_month, payment_date, payment_method, status, note, sheet_sync_status
       FROM payments WHERE id = $1`,
      [payment.id]
    );

    res.status(201).json({
      payment: mapPayment({
        ...refreshed.rows[0],
        tenant_id: tenant.id,
        tenant_name: undefined,
        property_id: tenant.property_id,
        room_id: tenant.room_id,
      }),
      sync: syncResult,
    });
  } catch (err) {
    next(err);
  }
}

async function updatePayment(req, res, next) {
  try {
    const data = paymentSchema.partial().parse(req.body);
    const existing = await pool.query('SELECT id FROM payments WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Payment not found.' });

    const result = await pool.query(
      `UPDATE payments SET
         amount = COALESCE($1, amount),
         payment_month = COALESCE($2, payment_month),
         payment_date = COALESCE($3, payment_date),
         payment_method = COALESCE($4, payment_method),
         status = COALESCE($5, status),
         note = COALESCE($6, note),
         sheet_sync_status = 'pending',
         updated_at = now()
       WHERE id = $7
       RETURNING id, amount, payment_month, payment_date, payment_method, status, note, sheet_sync_status`,
      [data.amount, data.paymentMonth, data.paymentDate, data.paymentMethod, data.status, data.note, req.params.id]
    );
    queueSync(req.user.id, 'auto-payment');
    res.json(mapPayment(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

async function deletePayment(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM payments WHERE id = $1 AND user_id = $2 RETURNING id', [
      req.params.id,
      req.user.id,
    ]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Payment not found.' });
    queueSync(req.user.id, 'auto-payment');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

// Explicit retry for a payment that previously failed to sync.
async function retrySync(req, res, next) {
  try {
    const existing = await pool.query('SELECT id FROM payments WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Payment not found.' });

    await sheetsService.syncAll(req.user.id, 'retry-payment');
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

function mapPayment(row) {
  return {
    id: row.id,
    amount: Number(row.amount),
    paymentMonth: row.payment_month,
    paymentDate: row.payment_date,
    paymentMethod: row.payment_method,
    status: row.status,
    note: row.note,
    syncStatus: row.sheet_sync_status,
    tenant: row.tenant_id ? { id: row.tenant_id, fullName: row.tenant_name } : undefined,
    property: row.property_id ? { id: row.property_id, name: row.property_name } : undefined,
    room: row.room_id ? { id: row.room_id, roomNumber: row.room_number } : undefined,
  };
}

module.exports = { listPayments, createPayment, updatePayment, deletePayment, retrySync };
