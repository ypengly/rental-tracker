const { z } = require('zod');
const pool = require('../config/db');

const settingsSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
});

async function updateSettings(req, res, next) {
  try {
    const data = settingsSchema.parse(req.body);
    const result = await pool.query(
      `UPDATE users SET
         full_name = COALESCE($1, full_name),
         phone = COALESCE($2, phone),
         email = COALESCE($3, email)
       WHERE id = $4
       RETURNING id, full_name, email, phone`,
      [data.fullName, data.phone, data.email, req.user.id]
    );
    const user = result.rows[0];
    res.json({ id: user.id, fullName: user.full_name, email: user.email, phone: user.phone });
  } catch (err) {
    next(err);
  }
}

module.exports = { updateSettings };
