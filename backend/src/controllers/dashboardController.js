const pool = require('../config/db');

async function getDashboard(req, res, next) {
  try {
    const userId = req.user.id;

    const statsRes = await pool.query(
      `SELECT
         (SELECT COUNT(*) FROM properties WHERE user_id = $1)::int AS total_properties,
         (SELECT COUNT(*) FROM rooms r JOIN properties p ON p.id = r.property_id WHERE p.user_id = $1)::int AS total_rooms,
         (SELECT COUNT(*) FROM rooms r JOIN properties p ON p.id = r.property_id WHERE p.user_id = $1 AND r.status = 'Occupied')::int AS occupied_rooms,
         (SELECT COUNT(*) FROM rooms r JOIN properties p ON p.id = r.property_id WHERE p.user_id = $1 AND r.status = 'Available')::int AS available_rooms,
         (SELECT COUNT(*) FROM tenants WHERE user_id = $1 AND status = 'Active')::int AS total_tenants,
         (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE user_id = $1 AND status IN ('Pending','Overdue'))::float AS unpaid_rent
      `,
      [userId]
    );
    const stats = statsRes.rows[0];

    // Rent summary for the current calendar month.
    const now = new Date();
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const currentMonthLabel = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;

    const expectedRes = await pool.query(
      `SELECT COALESCE(SUM(monthly_rent), 0)::float AS expected
       FROM tenants WHERE user_id = $1 AND status = 'Active'`,
      [userId]
    );
    const collectedRes = await pool.query(
      `SELECT COALESCE(SUM(amount), 0)::float AS collected
       FROM payments WHERE user_id = $1 AND payment_month = $2 AND status = 'Paid'`,
      [userId, currentMonthLabel]
    );
    const expected = expectedRes.rows[0].expected;
    const collected = collectedRes.rows[0].collected;

    const recentRes = await pool.query(
      `SELECT pay.id, t.full_name AS tenant_name, r.room_number, pay.amount, pay.status, pay.payment_date
       FROM payments pay
       JOIN tenants t ON t.id = pay.tenant_id
       LEFT JOIN rooms r ON r.id = pay.room_id
       WHERE pay.user_id = $1
       ORDER BY pay.payment_date DESC, pay.id DESC
       LIMIT 5`,
      [userId]
    );

    // Expected vs Collected rent for the last 6 months, by payment_month label.
    const monthLabels = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      monthLabels.push(`${monthNames[d.getMonth()]} ${d.getFullYear()}`);
    }

    const chartRes = await pool.query(
      `SELECT payment_month, COALESCE(SUM(amount) FILTER (WHERE status = 'Paid'), 0)::float AS collected
       FROM payments
       WHERE user_id = $1 AND payment_month = ANY($2::text[])
       GROUP BY payment_month`,
      [userId, monthLabels]
    );
    const collectedByMonth = Object.fromEntries(chartRes.rows.map((r) => [r.payment_month, r.collected]));

    const chart = monthLabels.map((label) => ({
      month: label,
      expected: Math.round(expected * 100) / 100,
      collected: collectedByMonth[label] || 0,
    }));

    res.json({
      stats: {
        totalProperties: stats.total_properties,
        totalRooms: stats.total_rooms,
        occupiedRooms: stats.occupied_rooms,
        availableRooms: stats.available_rooms,
        totalTenants: stats.total_tenants,
        unpaidRent: stats.unpaid_rent,
      },
      rentSummary: {
        month: currentMonthLabel,
        expected,
        collected,
        outstanding: Math.max(expected - collected, 0),
      },
      recentPayments: recentRes.rows.map((r) => ({
        id: r.id,
        tenantName: r.tenant_name,
        roomNumber: r.room_number,
        amount: Number(r.amount),
        status: r.status,
        paymentDate: r.payment_date,
      })),
      chart,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboard };
