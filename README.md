# RentLedger — Rental Property Tracker

A small, practical rental property tracker for landlords: manage properties, rooms,
tenants, and rent payments, with everything mirrored automatically to a Google Sheet.

Built with React + TypeScript + Vite + Tailwind on the frontend, and Node.js/Express +
PostgreSQL on the backend. PostgreSQL is always the source of truth — Google Sheets is
a read-friendly mirror that's kept in sync, never the other way around.

## What's included

- Dashboard with live stats, a rent summary, recent payments, and a 6-month expected-vs-collected chart
- Properties → Rooms → Tenants → Payments, each with full create/edit/delete
- Assigning a tenant to a room automatically marks it Occupied; removing them frees it up
- Recording a payment saves to PostgreSQL first, then attempts a Google Sheets sync — a Sheets outage never loses a payment, and failed syncs show a Retry Sync action
- Google OAuth 2.0 connection flow: connects your Google account, creates (or reuses) a
  "Rental Property Records" spreadsheet with Properties / Rooms / Tenants / Payments tabs,
  and keeps them updated automatically as data changes, plus a manual Sync Now
  button and a sync log
- JWT-based login, with every landlord scoped strictly to their own data
- Mobile-responsive throughout
- Demo data: a "Mekong Residence" property with 6 rooms and 5 tenants, and 6 months of
  realistic payment history, ready to explore immediately after seeding

## Project structure

```
rental-tracker/
  backend/     Express API, PostgreSQL access, Google Sheets integration
  frontend/    React + TypeScript + Vite + Tailwind
```

## Prerequisites

- Node.js 18+
- PostgreSQL 14+ running locally (or reachable via a connection string)

## 1. Backend setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` and set `DATABASE_URL` to point at your PostgreSQL instance, for example:

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/rental_tracker
```

Create the database, then run the migration and seed:

```bash
createdb rental_tracker   # or: psql -c "CREATE DATABASE rental_tracker;"
npm run migrate
npm run seed
```

The seed script prints a demo login:

```
email: landlord@demo.com
password: demo1234
```

Start the API:

```bash
npm run dev      # nodemon, auto-restarts on changes
# or
npm start        # plain node
```

The API runs on `http://localhost:4000` by default (`PORT` in `.env`).

## 2. Frontend setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The app runs on `http://localhost:5173` and expects the API at the URL in
`VITE_API_URL` (defaults to `http://localhost:4000/api`).

Log in with the demo account above, or register a new landlord account from the login screen.

## 3. Connecting Google Sheets (optional, for the sync feature)

The app works fully without this — Properties/Rooms/Tenants/Payments all function
normally. Google Sheets sync is an optional add-on that requires your own Google Cloud
credentials:

1. In the [Google Cloud Console](https://console.cloud.google.com/), create a project
   (or use an existing one).
2. Enable the **Google Sheets API** and **Google Drive API**.
3. Configure the OAuth consent screen (External is fine for personal use; add your own
   Google account as a test user if the app is in Testing mode).
4. Create an **OAuth 2.0 Client ID** of type "Web application" with this authorized
   redirect URI:
   ```
   http://localhost:4000/api/google/callback
   ```
5. Copy the generated Client ID and Client Secret into `backend/.env`:
   ```
   GOOGLE_CLIENT_ID=...
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:4000/api/google/callback
   ```
6. Restart the backend, then go to **Settings → Google Sheets → Connect Google
   Account** in the app.

Once connected, a spreadsheet named "Rental Property Records" is created in your Google
Drive with four tabs (Properties, Rooms, Tenants, Payments), and it's kept in sync
automatically as you make changes, plus on demand via **Sync Now**.

## Notes on the sync design

- Every write goes to PostgreSQL first and is never rolled back because of a Sheets
  failure.
- Automatic sync runs in the background after any property/room/tenant/payment change,
  and never blocks the API response.
- Every payment tracks its own `sheet_sync_status` (`synced` / `pending` / `failed`),
  shown in the Payments table with a one-click **Retry Sync** when a sync failed.
- Every sync attempt (manual or automatic) is logged to `sync_logs`, viewable in
  Settings.

## Building for production

```bash
# backend
cd backend && npm start

# frontend
cd frontend && npm run build   # outputs to frontend/dist
```
