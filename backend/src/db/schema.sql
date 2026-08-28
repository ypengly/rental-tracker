-- Rental Property Tracker - PostgreSQL schema
-- PostgreSQL is the source of truth. Google Sheets is a mirror only.

CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  full_name       VARCHAR(150) NOT NULL,
  email           VARCHAR(150) UNIQUE NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  phone           VARCHAR(50),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS properties (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            VARCHAR(150) NOT NULL,
  address         VARCHAR(255),
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rooms (
  id              SERIAL PRIMARY KEY,
  property_id     INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  room_number     VARCHAR(50) NOT NULL,
  floor           VARCHAR(50),
  monthly_rent    NUMERIC(10,2) NOT NULL DEFAULT 0,
  status          VARCHAR(20) NOT NULL DEFAULT 'Available'
                    CHECK (status IN ('Available', 'Occupied', 'Maintenance')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (property_id, room_number)
);

CREATE TABLE IF NOT EXISTS tenants (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id     INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  room_id         INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  full_name       VARCHAR(150) NOT NULL,
  phone           VARCHAR(50),
  email           VARCHAR(150),
  reference_no    VARCHAR(100),
  monthly_rent    NUMERIC(10,2) NOT NULL DEFAULT 0,
  move_in_date    DATE,
  lease_end_date  DATE,
  status          VARCHAR(20) NOT NULL DEFAULT 'Active'
                    CHECK (status IN ('Active', 'Inactive')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS payments (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tenant_id       INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  property_id     INTEGER NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  room_id         INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  amount          NUMERIC(10,2) NOT NULL,
  payment_month   VARCHAR(20) NOT NULL, -- e.g. "August 2026"
  payment_date    DATE NOT NULL,
  payment_method  VARCHAR(20) NOT NULL DEFAULT 'Cash'
                    CHECK (payment_method IN ('Cash', 'ABA', 'Bank Transfer', 'Other')),
  status          VARCHAR(20) NOT NULL DEFAULT 'Pending'
                    CHECK (status IN ('Paid', 'Pending', 'Overdue')),
  note            TEXT,
  sheet_sync_status VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (sheet_sync_status IN ('synced', 'pending', 'failed')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS google_connections (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  access_token    TEXT NOT NULL,
  refresh_token   TEXT,
  token_expiry    TIMESTAMPTZ,
  spreadsheet_id  VARCHAR(255),
  spreadsheet_name VARCHAR(255) DEFAULT 'Rental Property Records',
  connected_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_synced_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id              SERIAL PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sync_type       VARCHAR(50) NOT NULL, -- 'manual', 'auto-payment', 'auto-tenant', 'auto-room', etc.
  status          VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failed', 'in_progress')),
  started_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at    TIMESTAMPTZ,
  error_message   TEXT
);

CREATE INDEX IF NOT EXISTS idx_properties_user ON properties(user_id);
CREATE INDEX IF NOT EXISTS idx_rooms_property ON rooms(property_id);
CREATE INDEX IF NOT EXISTS idx_tenants_user ON tenants(user_id);
CREATE INDEX IF NOT EXISTS idx_tenants_room ON tenants(room_id);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_tenant ON payments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sync_logs_user ON sync_logs(user_id);
