const { z } = require('zod');
const pool = require('../config/db');
const { queueSync } = require('../services/syncQueue');

const roomSchema = z.object({
  propertyId: z.coerce.number().int().positive(),
  roomNumber: z.string().min(1, 'Room number is required'),
  floor: z.string().optional(),
  monthlyRent: z.coerce.number().nonnegative(),
  status: z.enum(['Available', 'Occupied', 'Maintenance']).optional(),
});

async function assertPropertyOwnership(propertyId, userId) {
  const res = await pool.query('SELECT id FROM properties WHERE id = $1 AND user_id = $2', [propertyId, userId]);
  return res.rows.length > 0;
}

async function listRooms(req, res, next) {
  try {
    const { propertyId } = req.query;
    const params = [req.user.id];
    let where = 'p.user_id = $1';
    if (propertyId) {
      params.push(propertyId);
      where += ` AND r.property_id = $${params.length}`;
    }
    const result = await pool.query(
      `SELECT r.id, r.property_id, p.name AS property_name, r.room_number, r.floor, r.monthly_rent, r.status,
              t.id AS tenant_id, t.full_name AS tenant_name
       FROM rooms r
       JOIN properties p ON p.id = r.property_id
       LEFT JOIN tenants t ON t.room_id = r.id AND t.status = 'Active'
       WHERE ${where}
       ORDER BY p.name, r.room_number`,
      params
    );
    res.json(result.rows.map(mapRoom));
  } catch (err) {
    next(err);
  }
}

async function createRoom(req, res, next) {
  try {
    const data = roomSchema.parse(req.body);
    const owns = await assertPropertyOwnership(data.propertyId, req.user.id);
    if (!owns) return res.status(404).json({ error: 'Property not found.' });

    const result = await pool.query(
      `INSERT INTO rooms (property_id, room_number, floor, monthly_rent, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, property_id, room_number, floor, monthly_rent, status`,
      [data.propertyId, data.roomNumber, data.floor || null, data.monthlyRent, data.status || 'Available']
    );
    queueSync(req.user.id, 'auto-room');
    res.status(201).json(mapRoom(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

async function updateRoom(req, res, next) {
  try {
    const data = roomSchema.partial().parse(req.body);
    const existing = await pool.query(
      `SELECT r.id FROM rooms r JOIN properties p ON p.id = r.property_id
       WHERE r.id = $1 AND p.user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Room not found.' });

    const result = await pool.query(
      `UPDATE rooms SET
         room_number = COALESCE($1, room_number),
         floor = COALESCE($2, floor),
         monthly_rent = COALESCE($3, monthly_rent),
         status = COALESCE($4, status),
         updated_at = now()
       WHERE id = $5
       RETURNING id, property_id, room_number, floor, monthly_rent, status`,
      [data.roomNumber, data.floor, data.monthlyRent, data.status, req.params.id]
    );
    queueSync(req.user.id, 'auto-room');
    res.json(mapRoom(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

async function deleteRoom(req, res, next) {
  try {
    const result = await pool.query(
      `DELETE FROM rooms r USING properties p
       WHERE r.property_id = p.id AND r.id = $1 AND p.user_id = $2
       RETURNING r.id`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Room not found.' });
    queueSync(req.user.id, 'auto-room');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

function mapRoom(row) {
  return {
    id: row.id,
    propertyId: row.property_id,
    propertyName: row.property_name,
    roomNumber: row.room_number,
    floor: row.floor,
    monthlyRent: Number(row.monthly_rent),
    status: row.status,
    tenant: row.tenant_id ? { id: row.tenant_id, fullName: row.tenant_name } : null,
  };
}

module.exports = { listRooms, createRoom, updateRoom, deleteRoom };
