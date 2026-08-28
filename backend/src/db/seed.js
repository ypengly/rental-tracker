// Seeds the database with a demo landlord account and realistic Cambodian rental data.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../config/db');

async function seed() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Wipe existing demo data (idempotent seeding)
    await client.query('TRUNCATE sync_logs, google_connections, payments, tenants, rooms, properties, users RESTART IDENTITY CASCADE');

    // 1. Landlord user
    const passwordHash = await bcrypt.hash('demo1234', 10);
    const userRes = await client.query(
      `INSERT INTO users (full_name, email, password_hash, phone)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      ['Sok Vichea', 'landlord@demo.com', passwordHash, '012 345 678']
    );
    const userId = userRes.rows[0].id;

    // 2. Property
    const propRes = await client.query(
      `INSERT INTO properties (user_id, name, address, description)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, 'Mekong Residence', 'Street 271, Phnom Penh', '12-room rental building near the riverside, mix of single and double rooms.']
    );
    const propertyId = propRes.rows[0].id;

    // 3. Rooms
    const roomsData = [
      { number: '101', floor: '1st Floor', rent: 150, status: 'Occupied' },
      { number: '102', floor: '1st Floor', rent: 150, status: 'Occupied' },
      { number: '103', floor: '1st Floor', rent: 180, status: 'Available' },
      { number: '104', floor: '1st Floor', rent: 180, status: 'Maintenance' },
      { number: '201', floor: '2nd Floor', rent: 200, status: 'Occupied' },
      { number: '202', floor: '2nd Floor', rent: 200, status: 'Available' },
    ];
    const roomIds = {};
    for (const r of roomsData) {
      const res = await client.query(
        `INSERT INTO rooms (property_id, room_number, floor, monthly_rent, status)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [propertyId, r.number, r.floor, r.rent, r.status]
      );
      roomIds[r.number] = res.rows[0].id;
    }

    // 4. Tenants (assigned to occupied rooms)
    const tenantsData = [
      { name: 'Sok Dara', phone: '012 111 222', email: 'sokdara@gmail.com', ref: 'ID-00123', room: '101', rent: 150, moveIn: '2025-11-01', leaseEnd: '2026-11-01' },
      { name: 'Chan Vanna', phone: '012 333 444', email: 'chanvanna@gmail.com', ref: 'ID-00124', room: '102', rent: 150, moveIn: '2025-09-15', leaseEnd: '2026-09-15' },
      { name: 'Kim Srey', phone: '012 555 666', email: 'kimsrey@gmail.com', ref: 'ID-00125', room: '201', rent: 200, moveIn: '2026-01-10', leaseEnd: '2027-01-10' },
      { name: 'Chea Rithy', phone: '012 777 888', email: 'chearithy@gmail.com', ref: 'ID-00126', room: null, rent: 180, moveIn: '2025-06-01', leaseEnd: '2026-06-01', status: 'Inactive' },
      { name: 'Lim Sophea', phone: '012 999 000', email: 'limsophea@gmail.com', ref: 'ID-00127', room: null, rent: 150, moveIn: '2025-03-01', leaseEnd: '2026-03-01', status: 'Inactive' },
    ];
    const tenantIds = {};
    for (const t of tenantsData) {
      const roomId = t.room ? roomIds[t.room] : null;
      const res = await client.query(
        `INSERT INTO tenants (user_id, property_id, room_id, full_name, phone, email, reference_no, monthly_rent, move_in_date, lease_end_date, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [userId, propertyId, roomId, t.name, t.phone, t.email, t.ref, t.rent, t.moveIn, t.leaseEnd, t.status || 'Active']
      );
      tenantIds[t.name] = res.rows[0].id;
    }

    // 5. Payment history for the last 6 months for active tenants
    const activeTenants = [
      { name: 'Sok Dara', room: '101', rent: 150 },
      { name: 'Chan Vanna', room: '102', rent: 150 },
      { name: 'Kim Srey', room: '201', rent: 200 },
    ];

    const months = [];
    const now = new Date(2026, 7, 1); // August 2026 (month index 7)
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push(d);
    }
    const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const methods = ['ABA', 'Cash', 'Bank Transfer'];

    for (const t of activeTenants) {
      for (let idx = 0; idx < months.length; idx++) {
        const d = months[idx];
        const monthLabel = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
        const isLatestMonth = idx === months.length - 1;
        // Make the current month partially pending to give the dashboard realistic "outstanding" figures
        let status = 'Paid';
        if (isLatestMonth && t.name === 'Kim Srey') status = 'Pending';
        const payDate = new Date(d.getFullYear(), d.getMonth(), 20 + (idx % 5));
        const method = methods[idx % methods.length];
        await client.query(
          `INSERT INTO payments (user_id, tenant_id, property_id, room_id, amount, payment_month, payment_date, payment_method, status, note, sheet_sync_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            userId,
            tenantIds[t.name],
            propertyId,
            roomIds[t.room],
            t.rent,
            monthLabel,
            payDate.toISOString().slice(0, 10),
            method,
            status,
            status === 'Pending' ? 'Awaiting payment' : null,
            status === 'Pending' ? 'pending' : 'synced',
          ]
        );
      }
    }

    await client.query('COMMIT');
    console.log('Seed complete.');
    console.log('Demo login -> email: landlord@demo.com | password: demo1234');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
