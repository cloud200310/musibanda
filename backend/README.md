# Musibanda API

Express, TypeScript, and PostgreSQL API for account authentication, musician discovery, and administrator views.

## Local setup

Requirements: Node.js 20.9+, PostgreSQL, and `psql`.

1. Create a PostgreSQL database named `musibanda`.
2. From `backend/`, run `npm install`.
3. Copy `.env.example` to `.env` and set `DATABASE_URL` to the local database connection string. Keep `.env` private; it is ignored by Git. Set `DATABASE_URL` in your shell as well when running `psql` (`psql` does not load `.env` files).
4. Apply the initial schema from the repository root:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/001_initial_schema.sql
   ```

   In PowerShell, set `$env:DATABASE_URL` in the current terminal, then use `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f backend/migrations/001_initial_schema.sql`.

5. Apply the musician discovery migration:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/002_musician_discovery.sql
   ```

   In PowerShell, run `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f backend/migrations/002_musician_discovery.sql`. Existing profiles retain their current data; musicians can optionally add a starting price, event types, and image URL.

6. Apply the structured musician location migration:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/003_musician_locations.sql
   ```

   It adds nullable PSGC region, province, and city/municipality codes. Existing free-text city values are preserved and are not guessed or backfilled.

7. Apply the account profile image migration:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/004_user_profile_images.sql
   ```

   It adds a nullable image URL to user accounts. Existing musician image URLs remain in `musician_profiles`.

8. Apply the booking workflow migration:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/005_booking_workflow.sql
   ```

   In PowerShell, run `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f backend/migrations/005_booking_workflow.sql`. It adds event and venue fields, booking workflow statuses, deposit tracking, payment history, and notification references while preserving existing booking records.

9. Apply the musician video migration:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/006_musician_youtube_video.sql
   ```

   In PowerShell, run `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f backend/migrations/006_musician_youtube_video.sql`. It adds an optional YouTube video link to musician profiles.

10. Apply the direct-payment booking migration:

   ```sh
   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/migrations/007_direct_booking_payments.sql
   ```

   In PowerShell, run `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f backend/migrations/007_direct_booking_payments.sql`.
   This moves legacy accepted/payment-waiting bookings to confirmed and restricts new booking statuses to the direct booking lifecycle. Historical payment tables and records are retained but are no longer used by the booking workflow.

11. Start the API with `npm run dev`. The health check at `/api/health` verifies the PostgreSQL connection.

Set `FRONTEND_ORIGIN` to the exact browser origin allowed to call the API. For local Vite development, use `http://localhost:5173`.

## Initial administrator

Create the first administrator only after applying the schema. Supply the values in your local shell environment; do not put real passwords in source control or frontend variables.

PowerShell:

```powershell
$env:ADMIN_NAME = "Musibanda Administrator"
$env:ADMIN_EMAIL = "admin@gmail.com"
$env:ADMIN_PHONE = "+639171234567"
$env:ADMIN_PASSWORD = Read-Host "Administrator password"
npm run admin:create
```

The command requires 8–64 characters, matching customer and musician passwords, hashes the password with bcrypt, and inserts an administrator account. Enter `12345678` at the password prompt if using the requested demo credentials. The password is not stored in the repository.

## API routes

- `POST /api/auth/register` — create a customer or musician account; public registration cannot grant administrator role.
- `POST /api/auth/login` — authenticate and issue an HTTP-only session cookie.
- `POST /api/auth/change-password` — authenticated current-password check, bcrypt hash update, and revocation of the account's other sessions. Registration and password changes allow 8–64 characters without requiring a particular mix of letters, numbers, or symbols.
- `GET /api/auth/me` — return the current authenticated account.
- `POST /api/auth/logout` — revoke the current session.
- `GET /api/bookings/mine` — return only the authenticated customer's bookings or the authenticated musician's assigned bookings.
- `POST /api/bookings` — create a customer booking request using the musician's saved starting price, event schedule, combined location, and notes. Legacy venue columns are populated with compatible defaults.
- `PATCH /api/bookings/:id/status` — musician accepts/rejects a pending request or marks a past confirmed performance completed.
- `PATCH /api/bookings/:id/cancel` — customer cancels their own unconfirmed booking.
- `GET /api/notifications/mine` — return the authenticated customer's or musician's notifications, including an upcoming-performance reminder within 24 hours.
- `POST /api/profile-image` — authenticated multipart upload using the `image` field; JPG, PNG, and WebP files up to 5 MB are decoded, resized, and stored as WebP. Musician images update `musician_profiles`; other account images update `users`.
- `/uploads/profile-images/*` — public read-only access to processed profile images. Local development defaults to `backend/uploads`; set `UPLOAD_DIR` to the mounted persistent volume path in production.
- `/api/musicians/*` — authenticated musician listing and profile endpoints. Public listings and detail responses include only complete profiles (stage/band name, bio, at least one genre, and city). Search filters support PSGC location codes, multiple genres, event type, and price range. Listing responses exclude account email and phone; musician profile edits are limited to the authenticated musician's own profile and may include an optional YouTube video URL.
- `/api/admin/*` — administrator-only dashboard, users, musicians, bookings, and notification routes.

Sessions are random opaque tokens stored as SHA-256 hashes in PostgreSQL. Cookies are HTTP-only and `SameSite=Lax` in development. Production cookies use `SameSite=None; Secure` so browsers can send the session to a separately hosted frontend/API; configure `FRONTEND_ORIGIN` to the exact HTTPS frontend origin and `VITE_API_URL` to the HTTPS API base ending in `/api`. Sign-in is limited to 20 attempts per 15 minutes, and authenticated password changes are limited to 5 attempts per 15 minutes. Registration, session checks, and logout are not counted by the sign-in limiter. Invalid credentials and a temporarily limited sign-in both use the same generic message. Requests use parameterized SQL and backend validation.

## Tests and build

```sh
npm test
npm run build
```

Booking requests require an active musician profile with a starting price, which is saved as a performance-fee reference. When a musician accepts a pending request, the booking is confirmed after the overlap check. Customers and musicians arrange and settle payment directly with each other outside Musibanda, using a method they agree on such as cash, e-wallet, or bank transfer. The platform does not collect payment details, calculate a deposit, or verify transfers. Customers may cancel pending requests; confirmed bookings are managed directly by the customer and musician. In-app booking notifications are stored in the existing notifications table; email notifications are not configured.

The tests cover booking input validation and transitions, authentication, registration password rules, musician profile validation, and administrator authorization. Apply migrations `001` through `007` in order before using the current booking workflow.

## Railway

Configure `DATABASE_URL`, `FRONTEND_ORIGIN`, `NODE_ENV=production`, and `UPLOAD_DIR` in backend service variables. For example, mount a Railway Volume at `/data` and set `UPLOAD_DIR=/data` so profile images survive deploys and restarts. Uploads fail explicitly in production if `UPLOAD_DIR` is unset. Deploy the backend with `npm run build` and `npm start`. For a new Railway database, apply migrations `001` through `007`; for an existing database, apply any missing migrations in order. Configure frontend `VITE_API_URL` at build time with the deployed API base URL ending in `/api`.
