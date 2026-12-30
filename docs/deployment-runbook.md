# Agro Setu — Production Deployment Runbook

Target architecture: **Astro 7 (`@astrojs/node` standalone SSR) + Supabase (Auth, PostgreSQL + PostGIS, Storage, Realtime) + Edge/Reverse Proxy (TLS, CSP, Rate Limiting)**.

---

## 1. Prerequisites
- Managed Supabase project created (or dedicated PostgreSQL 15+ + Supabase stack) with **Daily Backups & PITR** enabled.
- Custom SMTP provider credentials ready (recommended for reliable Auth verification/reset emails).
- SMS provider configured in Supabase Auth if enabling Phone OTP in production.
- Reverse proxy / CDN (Nginx, Cloudflare, Caddy, or Cloud Load Balancer) capable of TLS termination, HTTP security headers, and edge rate limiting.

---

## 2. Database Migration & Supabase Configuration

### Step 2.1 Apply Migrations in Chronological Order
Run via Supabase CLI from repository root (`D:\agro setu`):
```bash
npx supabase link --project-ref <YOUR_PROJECT_REF>
npx supabase db push
```
Or execute the 9 files sequentially in **Supabase SQL Editor** (order is critical):
1. `20261229000001_phase1_auth_profiles.sql`
2. `20261229000002_phase2_profiles_and_roles.sql`
3. `20261229000003_phase3_location_discovery.sql`
4. `20261229000004_phase4_work_posts_and_applications.sql`
5. `20261229000005_phase5_booking_enums.sql` *(must commit before 0006)*
6. `20261229000006_phase5_bookings_and_notifications.sql`
7. `20261229000007_phase6_chat_and_messaging.sql`
8. `20261229000008_phase7_vehicles_and_rentals.sql`
9. `20261229000009_phase8_admin_moderation_fraud_audit.sql`

### Step 2.2 Post-Migration Sanity Queries
Verify extensions, triggers, and buckets cleanly:
```sql
SELECT extname, extversion FROM pg_extension WHERE extname IN ('postgis', 'btree_gist');
SELECT id, public, file_size_limit FROM storage.buckets ORDER BY id;
SELECT conname FROM pg_constraint WHERE conname = 'excl_vehicle_bookings_no_overlap';
SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
```
Expect **all 6 buckets** to show `public = false`.

### Step 2.3 Configure Supabase Auth Settings
In **Supabase Dashboard -> Authentication -> URL Configuration**:
- **Site URL:** `https://<YOUR_PRODUCTION_DOMAIN>`
- **Redirect URLs:**
  - `https://<YOUR_PRODUCTION_DOMAIN>/auth/callback`
  - `https://<YOUR_PRODUCTION_DOMAIN>/auth/reset-password`

### Step 2.4 Provision Initial Admin Account
Admins cannot self-register (blocked by `handle_new_user()` and `protect_profile_privileged_columns()` triggers). Create the admin user via Supabase Auth UI, then run via SQL Editor (`postgres` role):
```sql
UPDATE public.profiles
SET role = 'admin', role_verified = true, is_active = true
WHERE email = '<ADMIN_EMAIL>';
```

---

## 3. Application Build & Environment Variables

Set environment variables on the host process (never commit `.env` and never configure `SUPABASE_SERVICE_ROLE_KEY` in frontend/`PUBLIC_*` vars):
```env
HOST=0.0.0.0
PORT=4321
PUBLIC_SUPABASE_URL=https://<YOUR_PROJECT_REF>.supabase.co
PUBLIC_SUPABASE_ANON_KEY=<YOUR_ANON_KEY>
PUBLIC_MAPLIBRE_STYLE_URL=https://<OPTIONAL_TILE_STYLE_URL>
```

Install dependencies, validate types/tests, build, and start Node standalone server:
```bash
npm ci
npm run typecheck
npm run build
npm test
node ./dist/server/entry.mjs
```

---

## 4. Reverse Proxy Security Headers, CSP & Rate Limiting

Apply these headers at the reverse proxy / CDN before serving traffic:
- `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
- `Content-Security-Policy`:
  ```text
  default-src 'self';
  script-src 'self';
  style-src 'self' 'unsafe-inline';
  worker-src 'self' blob:;
  img-src 'self' data: blob: https://<YOUR_PROJECT_REF>.supabase.co https://tile.openstreetmap.org;
  connect-src 'self' https://<YOUR_PROJECT_REF>.supabase.co wss://<YOUR_PROJECT_REF>.supabase.co https://tile.openstreetmap.org;
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
  ```
- **Proxy Header Hygiene:** Overwrite/lock `Host` and `X-Forwarded-Host` cleanly at the reverse proxy so auth callback links generated from request origin cannot be spoofed.
- **Rate Limiting:** Configure WAF / proxy throttling (`e.g., 10–30 req/min/IP`) on `/api/auth/*`, `/api/profile/verification`, `/api/vehicles/documents`, `/api/chat/*`, and `/api/admin/*`.

---

## 5. Post-Deployment Verification & Backups
1. Run smoke checks from [`docs/manual-e2e-testing.md`](file:///D:/agro%20setu/docs/manual-e2e-testing.md) on a staging/canary account.
2. Confirm HTTP `403` when accessing `/api/admin/summary` as non-admin and redirect to `/login` when visiting `/admin` logged out.
3. Verify scheduled Supabase automated backups + weekly test restore drill into an isolated staging branch.
