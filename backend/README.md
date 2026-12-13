# Musibanda API

Express, TypeScript, and PostgreSQL API for account authentication, musician discovery, bookings, and administrator views.

## Local setup

Requirements: Node.js 20.9+, PostgreSQL, and `psql`.

1. Create a disposable local PostgreSQL database named `railway`. Migration `008` checks the database name before making destructive changes.
2. From `backend/`, run `npm install`.
3. Copy `.env.example` to `.env`. Set `DATABASE_URL` to the local database. Keep `.env` private; it is ignored by Git.
4. To initialize a fresh local database, apply migrations `001` through `007` in order, then apply `008_reset_to_teacher_approved_erd.sql`. These first seven files are historical schema changes; `008` removes their legacy schema, creates the current three-table ERD, and adds a supporting `sessions` table for server-side authentication. Run `psql` commands from the repository root, for example:

   ```powershell
   $env:DATABASE_URL = "postgresql://postgres:password@localhost:5432/railway"
   psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f backend\migrations\001_initial_schema.sql
   ```

   Repeat the command with each numbered migration in order, ending with `008_reset_to_teacher_approved_erd.sql`. Do not use a Railway connection for local setup.
5. From `backend/`, run `npm run dev`. The health check at `/api/health` verifies the PostgreSQL connection.

Set `FRONTEND_ORIGIN` to the exact browser origin allowed to call the API. For local Vite development, use `http://localhost:5173`.

## Initial administrator

Create the first administrator only after applying the schema. Supply the values in your local shell environment; do not put real passwords in source control or frontend variables.

PowerShell:

```powershell
$env:ADMIN_FIRST_NAME = "Musibanda"
$env:ADMIN_LAST_NAME = "Administrator"
$env:ADMIN_EMAIL = "admin@gmail.com"
$env:ADMIN_CONTACT_NUMBER = "+639171234567"
$env:ADMIN_PASSWORD = Read-Host "Administrator password"
npm run admin:create
```

`ADMIN_MIDDLE_NAME` is optional. The command requires an 8–64 character password, hashes it with bcrypt, and inserts an administrator account.

## API routes

- `POST /api/auth/register` — create a customer or musician account with separate first, optional middle, and last names; public registration cannot grant administrator role.
- `POST /api/auth/login` — authenticate and issue an HTTP-only cookie for a server-side session.
- `PATCH /api/auth/profile` — update the authenticated account's names and contact number.
- `POST /api/auth/change-password` — verify the current password, update the bcrypt hash, and revoke the account's other sessions while preserving the current session.
- `GET /api/auth/me` — return the current authenticated account.
- `POST /api/auth/logout` — revoke the current server-side session and clear its browser cookie.
- `GET /api/bookings/mine` — return only the authenticated customer's bookings or the authenticated musician's assigned bookings.
- `POST /api/bookings` — create a customer booking request with event date, start time, duration, separate address fields, and optional event details.
- `PATCH /api/bookings/:id/status` — musician accepts/rejects a pending request or marks a past confirmed performance completed.
- `PATCH /api/bookings/:id/cancel` — customer cancels their own pending booking.
- `GET /api/notifications/mine` — derive reminders for confirmed performances scheduled within the next 24 hours; nothing is persisted or marked read.
- `POST /api/profile-image` — musician-only image upload; JPG, PNG, and WebP files up to 5 MB are resized and stored as WebP in `UPLOAD_DIR`.
- `/uploads/profile-images/*` — public read-only access to processed musician profile images.
- `/api/musicians/*` — authenticated musician listing and profile endpoints. Public listings include only complete profiles. Search supports separate city/municipality and province text, multiple genres, event type, and price range.
- `/api/admin/*` — administrator-only dashboard, users, musicians, and bookings.

Authentication uses random 32-byte opaque tokens in HTTP-only cookies; only SHA-256 token hashes are stored in the `sessions` supporting table. Middleware checks the stored hash, expiry, and active account status on each request. Registration sessions last 7 days, ordinary sign-ins last 8 hours, and “Remember me” sessions last 30 days. Logout deletes the current session row, and password changes revoke the account's other sessions. Cookies use `SameSite=Lax` by default and `SameSite=None; Secure` for production or an HTTPS frontend; configure `FRONTEND_ORIGIN` to the exact HTTPS frontend origin and `VITE_API_URL` to the HTTPS API base ending in `/api`. Sign-in is limited to 20 attempts per 15 minutes; password changes are limited to 5 attempts per 15 minutes.

## Tests and build

```sh
npm test
npm run build
```

Booking requests require an active musician profile with a positive starting price. Customers and musicians arrange payment directly outside Musibanda; the platform does not collect payment details, calculate a deposit, or verify transfers. Booking status remains visible on booking pages. Since the approved schema has no notifications table, event-notification history, read/unread state, and admin announcements are unavailable; the reminder panel derives imminent confirmed performances from `bookings`. Non-musician account images are not supported because the approved `users` table has no image field.

## Railway deployment

Configure `DATABASE_URL`, `FRONTEND_ORIGIN`, `NODE_ENV=production`, and `UPLOAD_DIR` in backend service variables. For musician images, mount a Railway Volume at `/data` and set `UPLOAD_DIR=/data`. Deploy the backend with `npm run build` and `npm start`; configure frontend `VITE_API_URL` at build time with the deployed API base URL ending in `/api`.

### Approved destructive ERD reset

Migration `008_reset_to_teacher_approved_erd.sql` permanently drops legacy tables and records, then creates the three ERD tables plus `sessions` as a technical authentication-support table. It creates no payments, notifications, user-image table, or migration ledger, and refuses to run if `public.musibanda_migration_history` exists; it will not modify or delete that table. Migrations `001` through `007` remain unchanged as history. **Do not run migration 008 until the exact Railway target and backup are confirmed and final approval is given.**

Once approved, select Railway project `spectacular-contentment` → environment `production` → service `Postgres`, confirm its database is `railway`, arrange a backup, and privately set `DATABASE_URL` to that service's connection string. From `backend/`, apply exactly once with:

```powershell
psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f migrations\008_reset_to_teacher_approved_erd.sql
```

The migration runs in a transaction, checks that `current_database()` equals `railway`, refuses to run again if the ERD schema already exists, aborts if `public.musibanda_migration_history` exists, and rolls back if any other public tables remain after the reset. The expected public tables are the three ERD tables plus `sessions`. The database-name check does not independently prove the Railway project, environment, or service, so verify the selected Railway target before setting `DATABASE_URL`. This repository uses manually applied SQL files and has no migration runner or database tracking table; record successful application of `008` in the Railway deployment/change record.
