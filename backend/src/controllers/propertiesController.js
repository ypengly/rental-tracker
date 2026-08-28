const { z } = require('zod');
const pool = require('../config/db');
const { queueSync } = require('../services/syncQueue');

const propertySchema = z.object({
  name: z.string().min(1, 'Property name is required'),
  address: z.string().optional(),
  description: z.string().optional(),
});

async function listProperties(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT p.id, p.name, p.address, p.description, p.created_at,
              COUNT(r.id)::int AS room_count,
              COUNT(r.id) FILTER (WHERE r.status = 'Occupied')::int AS occupied_count
       FROM properties p
       LEFT JOIN rooms r ON r.property_id = p.id
       WHERE p.user_id = $1
       GROUP BY p.id
       ORDER BY p.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows.map(mapProperty));
  } catch (err) {
    next(err);
  }
}

async function getProperty(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT id, name, address, description, created_at FROM properties WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Property not found.' });

    const rooms = await pool.query(
      `SELECT r.id, r.room_number, r.floor, r.monthly_rent, r.status,
              t.id AS tenant_id, t.full_name AS tenant_name
       FROM rooms r
       LEFT JOIN tenants t ON t.room_id = r.id AND t.status = 'Active'
       WHERE r.property_id = $1
       ORDER BY r.room_number`,
      [req.params.id]
    );

    res.json({
      ...mapProperty(result.rows[0]),
      rooms: rooms.rows.map((r) => ({
        id: r.id,
        roomNumber: r.room_number,
        floor: r.floor,
        monthlyRent: Number(r.monthly_rent),
        status: r.status,
        tenant: r.tenant_id ? { id: r.tenant_id, fullName: r.tenant_name } : null,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function createProperty(req, res, next) {
  try {
    const data = propertySchema.parse(req.body);
    const result = await pool.query(
      `INSERT INTO properties (user_id, name, address, description)
       VALUES ($1, $2, $3, $4) RETURNING id, name, address, description, created_at`,
      [req.user.id, data.name, data.address || null, data.description || null]
    );
    queueSync(req.user.id, 'auto-property');
    res.status(201).json(mapProperty(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

async function updateProperty(req, res, next) {
  try {
    const data = propertySchema.partial().parse(req.body);
    const existing = await pool.query('SELECT id FROM properties WHERE id = $1 AND user_id = $2', [
      req.params.id,
      req.user.id,
    ]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Property not found.' });

    const result = await pool.query(
      `UPDATE properties SET
         name = COALESCE($1, name),
         address = COALESCE($2, address),
         description = COALESCE($3, description),
         updated_at = now()
       WHERE id = $4 AND user_id = $5
       RETURNING id, name, address, description, created_at`,
      [data.name, data.address, data.description, req.params.id, req.user.id]
    );
    queueSync(req.user.id, 'auto-property');
    res.json(mapProperty(result.rows[0]));
  } catch (err) {
    next(err);
  }
}

async function deleteProperty(req, res, next) {
  try {
    const result = await pool.query('DELETE FROM properties WHERE id = $1 AND user_id = $2 RETURNING id', [
      req.params.id,
      req.user.id,
    ]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Property not found.' });
    queueSync(req.user.id, 'auto-property');
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

function mapProperty(row) {
  return {
    id: row.id,
    name: row.name,
    address: row.address,
    description: row.description,
    createdAt: row.created_at,
    roomCount: row.room_count ?? undefined,
    occupiedCount: row.occupied_count ?? undefined,
  };
}

module.exports = { listProperties, getProperty, createProperty, updateProperty, deleteProperty };
