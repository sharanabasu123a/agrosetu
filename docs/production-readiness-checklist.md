# Agro Setu — Production Readiness Checklist

Use this checklist as a hard release gate before enabling public production traffic.
> [!CAUTION]
> Passing local Vitest (`30` files / `126` tests) proves TypeScript, validation logic, SSR route guards, and SQL text invariants only. **Do not launch** until every unchecked live-environment item below passes against staging/production Supabase.

---

## 1. Database, Migrations & Extensions

- [ ] Provision production PostgreSQL/Supabase project with automated **Daily Backups** & **Point-in-Time Recovery (PITR)** enabled.
- [ ] Apply migrations `20261229000001` through `20261229000009` sequentially via Supabase CLI (`supabase db push`) or Supabase SQL Editor (running as privileged `postgres` role).
- [ ] Verify PostGIS extension enabled in `extensions` schema (`SELECT postgis_version();`) and GiST spatial indexes exist on `profiles`, `work_posts`, and `vehicles`.
- [ ] Verify `btree_gist` extension enabled and `excl_vehicle_bookings_no_overlap` active on `public.vehicle_bookings`:
  ```sql
  SELECT conname FROM pg_constraint WHERE conname = 'excl_vehicle_bookings_no_overlap';
  ```
- [ ] Verify `supabase_realtime` publication includes:
  - `public.work_bookings`
  - `public.vehicle_bookings`
  - `public.notifications`
  - `public.conversations`
  - `public.chat_messages`
  - `public.chat_message_reads`
- [ ] Verify `admin_audit_logs` immutability trigger (`trg_prevent_admin_audit_mutation`) and `chat_reports` evidence immutability trigger (`trg_protect_chat_report_evidence`) reject updates/deletes even from authenticated admin JWT sessions.

---

## 2. Live RLS & Cross-Tenant Authorization Verification

Execute with real signed JWT sessions for **anon**, **Farmer**, **Labourer**, **Vehicle Owner**, and **Admin**:

- [ ] **Unauthenticated (`anon`):** Denied `SELECT` on `profiles`, private buckets, work/vehicle bookings, conversations, reports, fraud alerts, and `admin_audit_logs`.
- [ ] **Role escalation protection:** Ordinary user cannot `UPDATE public.profiles SET role = 'admin'` or `SET role_verified = true` or `SET is_active = false` (`42501`).
- [ ] **Verification safety:** Uploading files to `verification-documents` or `vehicle-documents` leaves `profiles.role_verified = false` and `vehicles.registration_verified = false`.
- [ ] **Private documents:** Farmer/Labourer receives permission error attempting to create signed URL for another user's `vehicle-documents` (`RC`/`Insurance`/`Permit`) or `verification-documents`.
- [ ] **Applicant & booking isolation:** Unrelated Farmer/Labourer cannot call `get_applications_for_work_post`, `get_booking_detail`, `get_vehicle_booking_detail`, or `get_conversation_detail` for another pair's records.
- [ ] **Admin separation:** Non-admin receives `403` from all `/admin/*` pages and `/api/admin/*` endpoints, and `42501` calling any `admin_*` or `get_admin_dashboard_summary` SQL RPC directly.
- [ ] **Evidence isolation:** Reporter/Reported users cannot select `chat_reports.evidence_snapshot`; authorized Admin can inspect snapshot without being able to mutate it.

---

## 3. Supabase Authentication & Provisioning

- [ ] Set **Site URL** in **Supabase Dashboard -> Authentication -> URL Configuration** to exact production origin (`https://agrosetu.example.com`).
- [ ] Add exact **Redirect URLs**:
  - `https://agrosetu.example.com/auth/callback`
  - `https://agrosetu.example.com/auth/reset-password`
- [ ] Configure custom **SMTP provider** for signup confirmation and password reset emails (avoid Supabase default rate-limited shared mailer in production).
- [ ] Configure **Phone Auth SMS provider** (if Mobile OTP login/signup is enabled) and verify rate limits / OTP expiry (`60–300s`).
- [ ] Provision initial Admin user via Supabase Auth Dashboard + privileged SQL promotion (`UPDATE public.profiles SET role = 'admin', role_verified = true WHERE id = '<admin-uuid>';`), ensuring `admin` accounts are protected with MFA.

---

## 4. Storage Security & Buckets

- [ ] Confirm all 6 buckets exist with **`public = false`**:
  - `profile-photos` (`2 MB`, JPG/PNG/WEBP)
  - `work-images` (`5 MB`, JPG/PNG/WEBP)
  - `chat-attachments` (`5 MB`, JPG/PNG/WEBP)
  - `vehicle-photos` (`5 MB`, JPG/PNG/WEBP)
  - `vehicle-documents` (`5 MB`, JPG/PNG/WEBP/PDF)
  - `verification-documents` (`5 MB`, JPG/PNG/WEBP/PDF)
- [ ] Confirm expired signed URL (`> 300s` for admin vehicle doc, `> 3600s` for photos) returns HTTP error (`400`/`403`) from Storage API.
- [ ] Confirm every admin view of a vehicle private document inserts a `vehicle_doc_viewed` entry in `admin_audit_logs`.

---

## 5. Secrets, Network Security Headers, CSP & Rate Limiting

- [ ] Production secrets set strictly in server environment variables (`PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, optional `PUBLIC_MAPLIBRE_STYLE_URL`); **never** set `SUPABASE_SERVICE_ROLE_KEY` in client/Astro bundle.
- [ ] Reverse proxy / CDN enforces **HTTPS** (`HSTS`) and normalizes `Host` / `X-Forwarded-Host` headers so auth callback links cannot be spoofed.
- [ ] Configure edge/proxy **HTTP Security Headers**:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`
  - `Content-Security-Policy` allowing:
    - `default-src 'self'`
    - `connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co https://tile.openstreetmap.org <CUSTOM_MAP_STYLE_ORIGIN>`
    - `img-src 'self' data: blob: https://<project>.supabase.co https://tile.openstreetmap.org <CUSTOM_MAP_STYLE_ORIGIN>`
    - `worker-src 'self' blob:` (required by MapLibre GL JS)
    - `frame-ancestors 'none'`
- [ ] Enable edge/WAF/API **distributed rate limiting** on `/api/auth/*`, `/api/profile/verification`, `/api/chat/*`, `/api/vehicles/documents`, and `/api/admin/*`.
- [ ] Review log retention & confirm production logs do not dump PII (`phone`, raw home GPS, auth tokens, or signed URLs).

---

## 6. Concurrency & Business Logic Sanity Checks

- [ ] Verify two simultaneous vehicle booking confirmations over overlapping time slots allow **one** confirmation and fail the second cleanly with conflict (`409` / `23P01`).
- [ ] Verify simultaneous application acceptance exceeding `required_workers` rejects overflow cleanly without exceeding `accepted_workers_count`.
- [ ] Verify chat rate limiting rejects burst spam (`429`) and blocked participants cannot send messages or upload attachments.
- [ ] Verify completed/cancelled bookings transition associated chat rooms into read-only mode.

---

## 7. Operational Readiness

- [ ] Run complete smoke check using [`docs/manual-e2e-testing.md`](file:///D:/agro%20setu/docs/manual-e2e-testing.md).
- [ ] Verify monitoring alerts (HTTP 5xx rate, DB CPU/connections, Supabase Auth errors, open dispute/report backlog).
- [ ] Rehearse database backup restore and deployment rollback using [`docs/deployment-runbook.md`](file:///D:/agro%20setu/docs/deployment-runbook.md) and [`docs/rollback-runbook.md`](file:///D:/agro%20setu/docs/rollback-runbook.md).
