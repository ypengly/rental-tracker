const { z } = require('zod');
const pool = require('../config/db');
const { queueSync } = require('../services/syncQueue');

const tenantSchema = z.object({
  fullName: z.string().min(1, 'Full name is required'),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  referenceNo: z.string().optional(),
  propertyId: z.coerce.number().int().positive(),
  roomId: z.coerce.number().int().positive().optional().nullable(),
  monthlyRent: z.coerce.number().nonnegative(),
  moveInDate: z.string().optional().nullable(),
  leaseEndDate: z.string().optional().nullable(),
  status: z.enum(['Active', 'Inactive']).optional(),
});

async function listTenants(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT t.id, t.full_name, t.phone, t.email, t.reference_no, t.monthly_rent,
              t.move_in_date, t.lease_end_date, t.status,
              p.id AS property_id, p.name AS property_name,
              r.id AS room_id, r.room_number
       FROM tenants t
       JOIN properties p ON p.id = t.property_id
       LEFT JOIN rooms r ON r.id = t.room_id
       WHERE t.user_id = $1
       ORDER BY t.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows.map(mapTenant));
  } catch (err) {
    next(err);
  }
}

async function getTenant(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT t.id, t.full_name, t.phone, t.email, t.reference_no, t.monthly_rent,
              t.move_in_date, t.lease_end_date, t.status,
              p.id AS property_id, p.name AS property_name,
              r.id AS room_id, r.room_number
       FROM tenants t
       JOIN properties p ON p.id = t.property_id
       LEFT JOIN rooms r ON r.id = t.room_id
       WHERE t.id = $1 AND t.user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Tenant not found.' });

    const payments = await pool.query(
      `SELECT id, amount, payment_month, payment_date, payment_method, status, note
       FROM payments WHERE tenant_id = $1 ORDER BY payment_date DESC`,
      [req.params.id]
    );

    res.json({
      ...mapTenant(result.rows[0]),
      payments: payments.rows.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        paymentMonth: p.payment_month,
        paymentDate: p.payment_date,
        paymentMethod: p.payment_method,
        status: p.status,
        note: p.note,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createTenant(req, res, next) {
  const client = await pool.connect();
  try {
    const data = tenantSchema.parse(req.body);
    await client.query('BEGIN');

    const propCheck = await client.query('SELECT id FROM properties WHERE id = $1 AND user_id = $2', [
      data.propertyId,
      req.user.id,
    ]);
    if (propCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Property not found.' });
    }

    if (data.roomId) {
      const roomCheck = await client.query(
        'SELECT id, status FROM rooms WHERE id = $1 AND property_id = $2',
        [data.roomId, data.propertyId]
      );
      if (roomCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Room not found for this property.' });
      }
    }

    const result = await client.query(
      `INSERT INTO tenants (user_id, property_id, room_id, full_name, phone, email, reference_no, monthly_rent, move_in_date, lease_end_date, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING id`,
      [
        req.user.id,
        data.propertyId,
        data.roomId || null,
        data.fullName,
        data.phone || null,
        data.email || null,
        data.referenceNo || null,
        data.monthlyRent,
        data.moveInDate || null,
        data.leaseEndDate || null,
        data.status || 'Active',
      ]
    );

    // Assigning a tenant to a room -> Room status becomes Occupied.
    if (data.roomId && (data.status || 'Active') === 'Active') {
      await client.query(`UPDATE rooms SET status = 'Occupied', updated_at = now() WHERE id = $1`, [data.roomId]);
    }

    await client.query('COMMIT');
    queueSync(req.user.id, 'auto-tenant');

    const created = await pool.query(
      `SELECT t.id, t.full_name, t.phone, t.email, t.reference_no, t.monthly_rent,
              t.move_in_date, t.lease_end_date, t.status,
              p.id AS property_id, p.name AS property_name,
              r.id AS room_id, r.room_number
       FROM tenants t
       JOIN properties p ON p.id = t.property_id
       LEFT JOIN rooms r ON r.id = t.room_id
       WHERE t.id = $1`,
      [result.rows[0].id]
    );
    res.status(201).json(mapTenant(created.rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function updateTenant(req, res, next) {
  const client = await pool.connect();
  try {
    const data = tenantSchema.partial().parse(req.body);
    await client.query('BEGIN');

    const existing = await client.query('SELECT * FROM tenants WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tenant not found.' });
    }
    const prev = existing.rows[0];
    const newRoomId = data.roomId !== undefined ? data.roomId : prev.room_id;
    const newStatus = data.status || prev.status;

    // Room-status transitions: free the old room, occupy the new one.
    if (prev.room_id && (newRoomId !== prev.room_id || newStatus === 'Inactive')) {
      await client.query(`UPDATE rooms SET status = 'Available', updated_at = now() WHERE id = $1`, [prev.room_id]);
    }
    if (newRoomId && newStatus === 'Active') {
      await client.query(`UPDATE rooms SET status = 'Occupied', updated_at = now() WHERE id = $1`, [newRoomId]);
    }

    await client.query(
      `UPDATE tenants SET
         full_name = COALESCE($1, full_name),
         phone = COALESCE($2, phone),
         email = COALESCE($3, email),
         reference_no = COALESCE($4, reference_no),
         room_id = $5,
         monthly_rent = COALESCE($6, monthly_rent),
         move_in_date = COALESCE($7, move_in_date),
         lease_end_date = COALESCE($8, lease_end_date),
         status = COALESCE($9, status),
         updated_at = now()
       WHERE id = $10`,
      [
        data.fullName,
        data.phone,
        data.email,
        data.referenceNo,
        newRoomId,
        data.monthlyRent,
        data.moveInDate,
        data.leaseEndDate,
        data.status,
        req.params.id,
      ]
    );

    await client.query('COMMIT');
    queueSync(req.user.id, 'auto-tenant');

    const updated = await pool.query(
      `SELECT t.id, t.full_name, t.phone, t.email, t.reference_no, t.monthly_rent,
              t.move_in_date, t.lease_end_date, t.status,
              p.id AS property_id, p.name AS property_name,
              r.id AS room_id, r.room_number
       FROM tenants t
       JOIN properties p ON p.id = t.property_id
       LEFT JOIN rooms r ON r.id = t.room_id
       WHERE t.id = $1`,
      [req.params.id]
    );
    res.json(mapTenant(updated.rows[0]));
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function deleteTenant(req, res, next) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const existing = await client.query('SELECT room_id FROM tenants WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Tenant not found.' });
    }

    await client.query('DELETE FROM tenants WHERE id = $1', [req.params.id]);

    // Removing a tenant -> Room status becomes Available.
    if (existing.rows[0].room_id) {
      await client.query(`UPDATE rooms SET status = 'Available', updated_at = now() WHERE id = $1`, [
        existing.rows[0].room_id,
      ]);
    }

    await client.query('COMMIT');
    queueSync(req.user.id, 'auto-tenant');
    res.status(204).send();
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

function mapTenant(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    referenceNo: row.reference_no,
    monthlyRent: Number(row.monthly_rent),
    moveInDate: row.move_in_date,
    leaseEndDate: row.lease_end_date,
    status: row.status,
    property: { id: row.property_id, name: row.property_name },
    room: row.room_id ? { id: row.room_id, roomNumber: row.room_number } : null,
  };
}

module.exports = { listTenants, getTenant, createTenant, updateTenant, deleteTenant };
