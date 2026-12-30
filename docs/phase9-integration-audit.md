# Phase 9 — Agro Setu Live Integration & Production Readiness Audit

> [!IMPORTANT]
> **Live Database Execution Status: BLOCKED / NOT EXECUTED.**
> No live PostgreSQL or Supabase instance is connected in this environment (`.env` is absent and `supabase`, `psql`, `docker`, `pg_isready`, and `pg_ctl` binaries are not installed locally). Consequently, **nothing in Agro Setu is marked production-ready**, and every finding below strictly distinguishes **Static SQL / Code Inspection**, **Mocked / Unit Automated Tests**, and **Blocked Live Verification**.

---

## 1. Environment & Tooling Check

| Item | Status | Observed Evidence |
| --- | --- | --- |
| `.env` file | Absent | `Test-Path "D:\agro setu\.env"` -> `False` |
| `.env.example` | Present | [`.env.example`](file:///D:/agro%20setu/.env.example) defines `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `PUBLIC_MAPLIBRE_STYLE_URL` |
| `supabase` CLI | Not installed | `Get-Command supabase` -> `NOT_FOUND` |
| `psql` / `pg_isready` / `pg_ctl` | Not installed | `Get-Command psql, pg_isready, pg_ctl` -> `NOT_FOUND` |
| `docker` | Not installed | `Get-Command docker` -> `NOT_FOUND` |
| `supabase/config.toml` | Absent | No local CLI config file under `supabase/` |
| `supabase/functions/` | Absent | Zero Edge Functions currently exist; business logic runs via Astro SSR + PostgreSQL RPCs |
| Secret exposure check | Clean (static) | Recursive scan of [src/](file:///D:/agro%20setu/src) confirmed zero `SUPABASE_SERVICE_ROLE_KEY`, zero `sessionStorage`, and zero runtime `localStorage` auth usage |

---

## 2. Verification Classification Matrix

| Area | Verified vs Live Supabase | Verified via Automated Tests (Mocked / Static) | Verified via Static Inspection | Not Verified / Blocked |
| --- | --- | --- | --- | --- |
| **Migrations 0001–0009 syntax, order & dependencies** | No | Yes ([rls-migration.test.ts](file:///D:/agro%20setu/tests/unit/rls-migration.test.ts)) | Yes (chronological inspection) | Live `supabase db push` / `psql` replay |
| **PostgreSQL RLS & `FORCE ROW LEVEL SECURITY`** | No | Static regex assertions only | Yes (all 22 tables inspected) | Live `SET ROLE authenticated` / JWT `SELECT/INSERT/UPDATE/DELETE` tests across all roles + anon |
| **Auth SSR RBAC & Redirect Sanitization** | No | Yes ([auth-rbac.test.ts](file:///D:/agro%20setu/tests/unit/auth-rbac.test.ts), mocked [auth-api.test.ts](file:///D:/agro%20setu/tests/unit/auth-api.test.ts)) | Yes ([middleware.ts](file:///D:/agro%20setu/src/middleware.ts), [rbac.ts](file:///D:/agro%20setu/src/lib/auth/rbac.ts), [api-guard.ts](file:///D:/agro%20setu/src/lib/auth/api-guard.ts)) | Live Supabase Auth session issuance, PKCE callback, Phone SMS OTP delivery |
| **Storage Buckets & Signed URL Access Control** | No | Mocked upload/signed-URL tests only | Yes (all 6 bucket definitions & `storage.objects` policies) | Live cross-user signed URL rejection & TTL expiry |
| **Booking Concurrency & Dispute Transitions** | No | Mocked API & validator tests | Yes (`FOR UPDATE`, `excl_vehicle_bookings_no_overlap`, `status_version`, `resolve_complete`/`resolve_cancel`) | Concurrent DB transactions (`pgbench` / parallel promises against Postgres) |
| **Realtime & Chat Messaging** | No | Mocked SSR API & UI tests ([chat-api.test.ts](file:///D:/agro%20setu/tests/unit/chat-api.test.ts)) | Yes (publication additions, participant/block/rate-limit/read-only SQL) | Live WebSocket `supabase_realtime` Postgres Changes subscription authorization |
| **Admin, Verification, Fraud & Audit Immutability** | No | Mocked SSR API & static SQL tests ([admin-api.test.ts](file:///D:/agro%20setu/tests/unit/admin-api.test.ts)) | Yes (`trg_prevent_admin_audit_mutation`, `trg_protect_chat_report_evidence`, `admin_scan_fraud_alerts`) | Live admin promotion test, trigger mutation rejection in Postgres, live fraud rule SQL execution |
| **Production Security Headers / CSP / Distributed Rate Limiting** | No | None (headers missing) | Yes — **gaps identified** (see Section 5) | Reverse proxy & browser CSP enforcement |

---

## 3. Chronological Migration Audit (Phases 1–8)

All nine SQL files in [supabase/migrations/](file:///D:/agro%20setu/supabase/migrations) were inspected in filename order:

| # | Migration File | Purpose & Objects Created | Transaction / Ordering / Portability Findings |
| --- | --- | --- | --- |
| 1 | [20261229000001_phase1_auth_profiles.sql](file:///D:/agro%20setu/supabase/migrations/20261229000001_phase1_auth_profiles.sql) | `user_role` enum, `profiles` (`1:1` `auth.users`), `set_updated_at()`, `current_user_is_admin()`, `protect_profile_privileged_columns()`, signup & auth sync triggers, `FORCE RLS` | Clean `BEGIN/COMMIT`. Depends on Supabase `auth.users` schema. `handle_new_user()` blocks client-supplied `'admin'` self-registration (`22023`). |
| 2 | [20261229000002_phase2_profiles_and_roles.sql](file:///D:/agro%20setu/supabase/migrations/20261229000002_phase2_profiles_and_roles.sql) | Extends `profiles` (`state`, lat/lng, `share_exact_location`, `service_radius_km`), column-level `GRANT UPDATE`, role tables (`farmer_profiles`, `labour_profiles`, `vehicle_owner_profiles`), `get_safe_profile_location()`, private `profile-photos` bucket (`2 MB`) | Clean `BEGIN/COMMIT`. `storage.buckets`/`storage.objects` safely guarded by `information_schema.tables`. Column grant properly excludes `role`, `role_verified`, `is_active`. |
| 3 | [20261229000003_phase3_location_discovery.sql](file:///D:/agro%20setu/supabase/migrations/20261229000003_phase3_location_discovery.sql) | Conditionally enables `postgis` (`extensions` schema), `location_geog` GiST index & trigger, `search_nearby_labour()` RPC (with Haversine fallback when PostGIS unavailable) | Clean `BEGIN/COMMIT`. Spatial fallback handles PostGIS absence gracefully. Restricts execution to `farmer`/`admin` + active accounts. |
| 4 | [20261229000004_phase4_work_posts_and_applications.sql](file:///D:/agro%20setu/supabase/migrations/20261229000004_phase4_work_posts_and_applications.sql) | `work_post_status`, `work_wage_type`, `work_application_status`, `booking_status` enums; `work_posts`, `work_applications`, `work_bookings`; capacity check & triggers; `apply_for_work_post`, `decide_work_application`, `withdraw_work_application`, `create_booking_from_application`, `search_nearby_work_posts`, `get_work_post_detail`; private `work-images` bucket (`5 MB`) | Clean `BEGIN/COMMIT`. Guards `storage.buckets` cleanly. Enforces `accepted_workers_count <= required_workers` atomically via `FOR UPDATE`. |
| 5 | [20261229000005_phase5_booking_enums.sql](file:///D:/agro%20setu/supabase/migrations/20261229000005_phase5_booking_enums.sql) | Adds `'pending_confirmation'` & `'disputed'` to `public.booking_status` | Intentionally outside `BEGIN/COMMIT` so new enum values commit before `0006` references them (avoids PostgreSQL `55P04`). Verified safe for `IF NOT EXISTS` replay. |
| 6 | [20261229000006_phase5_bookings_and_notifications.sql](file:///D:/agro%20setu/supabase/migrations/20261229000006_phase5_bookings_and_notifications.sql) | Extends `work_bookings` (`status_version`, confirmation/dispute/cancellation cols); `booking_events`, `notifications` (`uq_notifications_recipient_dedupe`), `transition_booking_status`, `get_my_bookings`, `get_booking_detail`, `mark_notification_read`; registers `work_bookings` & `notifications` in `supabase_realtime` | Clean `BEGIN/COMMIT`. Depends on `0005` having committed `booking_status` enum values. Realtime publication registration uses `exception when duplicate_object then null`. |
| 7 | [20261229000007_phase6_chat_and_messaging.sql](file:///D:/agro%20setu/supabase/migrations/20261229000007_phase6_chat_and_messaging.sql) | `chat_report_reason`, `chat_report_status` enums; `conversations`, `chat_messages`, `chat_attachments`, `chat_message_reads`, `user_blocks`, `chat_reports`; rate limiting & idempotent `client_message_id`; restricted column `GRANT SELECT` on `chat_reports`; private `chat-attachments` bucket (`5 MB`); registers `conversations`, `chat_messages`, `chat_message_reads` in `supabase_realtime` | Clean `BEGIN/COMMIT`. Keeps `evidence_snapshot` hidden from non-admin direct table reads. Safely guards `storage.buckets` and `supabase_realtime`. |
| 8 | [20261229000008_phase7_vehicles_and_rentals.sql](file:///D:/agro%20setu/supabase/migrations/20261229000008_phase7_vehicles_and_rentals.sql) | `vehicle_category`, `vehicle_listing_status`, `vehicle_booking_status`; `vehicles`, `vehicle_private_documents`, `vehicle_bookings` (`excl_vehicle_bookings_no_overlap` via conditional `btree_gist`), `vehicle_booking_events`; extends `conversations` & `notifications` for polymorphic vehicle chat/alerts; updates `chat-attachments` policies; adds `vehicle-photos` & `vehicle-documents` buckets; registers `vehicle_bookings` in `supabase_realtime` | Clean `BEGIN/COMMIT`. **Finding:** `btree_gist` exclusion constraint checks `pg_opclass where opcname = 'gist_uuid_ops'`; on Postgres setups where `extensions` is outside active `search_path`, the constraint block logs a notice and falls back gracefully to `SELECT ... FOR UPDATE` overlap checks in RPCs. |
| 9 | [20261229000009_phase8_admin_moderation_fraud_audit.sql](file:///D:/agro%20setu/supabase/migrations/20261229000009_phase8_admin_moderation_fraud_audit.sql) | Dedicated Phase 8 enums; suspension/moderation extensions on `profiles`, `chat_reports`, `vehicle_private_documents`; `protect_chat_report_evidence`, `protect_vehicle_doc_review_fields`; append-only `admin_audit_logs` + `prevent_admin_audit_mutation()`; `verification_requests` + `verification-documents` bucket (`5 MB`); `fraud_alerts` + 6-rule scanner + all admin RPCs | Clean `BEGIN/COMMIT` with dedicated enums (avoids `55P04`). **Portability Finding:** Lines 431–466 insert into `storage.buckets` and create policies on `storage.objects` without wrapping in an `information_schema.tables` existence check like migrations `0002`–`0008`. Safe on Supabase (where `storage` schema exists), but would fail on vanilla Postgres without Supabase Storage. Also omits user `DELETE`/`UPDATE` policies on `verification-documents` intentionally so submitted evidence cannot be altered after review starts. |

> **Important Note on Managed Supabase Privileges:** Running `create policy ... on storage.objects` across `0002`, `0004`, `0007`, `0008`, and `0009` requires execution by the Supabase SQL Editor / `supabase db push` role (`postgres`) that has DDL rights on `storage.objects`.

---

## 4. Database, RLS, Storage, Concurrency & Messaging Static Findings

### 4.1 RLS & Authorization Highlights
- **Default-Deny Discipline:** Every domain table in Phases 1–8 runs `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, and `REVOKE ALL ... FROM anon, authenticated`.
- **Self-Escalation Prevention:** `profiles` restricts column-level `GRANT UPDATE` to `(full_name, preferred_language, district, taluk, village, avatar_url)`, backed by `protect_profile_privileged_columns()` blocking `role`, `role_verified`, `is_active`, `suspended_reason`, `suspended_at`, and `suspended_by` updates by non-admins.
- **No Unapproved Auto-Verification:** `submit_user_verification_request()` and `POST /api/profile/verification` never modify `profiles.role_verified`; `admin_review_verification()` enforces `current_user_is_admin()`. Similarly, vehicle RC uploads default to `review_status = 'pending'` without setting `vehicles.registration_verified = true`.
- **Evidence & Audit Log Protection:** `chat_reports` restricts column-level `SELECT` grants for ordinary authenticated users so `evidence_snapshot` is readable only via admin-checked `admin_list_chat_reports()`, while `trg_protect_chat_report_evidence` blocks altering snapshots. `admin_audit_logs` has zero `INSERT`/`UPDATE`/`DELETE` policies for clients and blocks mutations via `trg_prevent_admin_audit_mutation`.

### 4.2 Private Storage Buckets
All 6 buckets configure `public = false` with explicit size and MIME limits plus server-side magic-byte checks prior to upload:

| Bucket | Max Size | Allowed MIME Types | Access Scope (Static Policy) |
| --- | --- | --- | --- |
| `profile-photos` | 2 MB | JPEG, PNG, WEBP | Owner `<uid>/...` + Admin |
| `work-images` | 5 MB | JPEG, PNG, WEBP | Owner upload/delete; authenticated read for active published `work_posts` + Owner + Admin |
| `chat-attachments` | 5 MB | JPEG, PNG, WEBP | Updated in `0008` for both `work` and `vehicle` conversation participants (`farmer_id`, `labour_id`, `vehicle_owner_id`) during writable states & non-blocked pairs + Admin |
| `vehicle-photos` | 5 MB | JPEG, PNG, WEBP | Owner (`vehicle_owner`/`admin`) upload/delete; authenticated read on `listing_status = 'active'` + Owner + Admin |
| `vehicle-documents` | 5 MB | JPEG, PNG, WEBP, PDF | **Strictly Owner + Admin only**; every admin signed URL preview invokes `admin_log_vehicle_document_access` (`vehicle_doc_viewed`) with 300s TTL |
| `verification-documents` | 5 MB | JPEG, PNG, WEBP, PDF | Owner upload `<uid>/...`; **Strictly Owner + Admin SELECT only** |

### 4.3 Concurrency & Messaging Static Findings
- **Work Post Capacity:** `decide_work_application` locks `work_posts FOR UPDATE`, enforces `accepted_workers_count <= required_workers`, and prevents duplicate active applications/bookings (`uq_work_bookings_application`).
- **Vehicle Overlap Safety:** `request_vehicle_booking` & `transition_vehicle_booking_status` acquire `FOR UPDATE` on `vehicles`, validate range overlap against `('confirmed', 'in_progress', 'disputed')`, and pair with `excl_vehicle_bookings_no_overlap` when `btree_gist` is active.
- **Dispute Transitions:** Reuses `transition_booking_status` and `transition_vehicle_booking_status` (`resolve_complete` / `resolve_cancel`) inside `admin_resolve_booking_dispute`, enforcing `status = 'disputed'` and bumping `status_version`.
- **Chat Idempotency & Rate Limits:** Duplicate sends with identical `client_message_id` return existing rows idempotently (`send_chat_message`); both DB sliding windows and API in-memory checks enforce send rate limits, while completed/cancelled bookings transition conversations to read-only (`is_read_only = true`).

---

## 5. Production Configuration & Security Audit Gaps

Inspecting [astro.config.mjs](file:///D:/agro%20setu/astro.config.mjs), [src/middleware.ts](file:///D:/agro%20setu/src/middleware.ts), [src/layouts/BaseLayout.astro](file:///D:/agro%20setu/src/layouts/BaseLayout.astro), [src/lib/supabase.ts](file:///D:/agro%20setu/src/lib/supabase.ts), [src/lib/map/style.ts](file:///D:/agro%20setu/src/lib/map/style.ts), and `src/pages/api/auth/*` revealed the following concrete production gaps that **must be closed before launch**:

1. **Missing HTTP Security Headers & CSP (High Priority):**
   - [src/middleware.ts](file:///D:/agro%20setu/src/middleware.ts) does not attach `Content-Security-Policy`, `X-Frame-Options: DENY` (or CSP `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, or `Strict-Transport-Security`.
   - Because `@supabase/ssr` cookie transport keeps client session cookies readable by browser JavaScript for Supabase Realtime auth (`httpOnly: false` by library design in [src/lib/supabase.ts](file:///D:/agro%20setu/src/lib/supabase.ts#L88-L103)), a strict **Content Security Policy** defending against XSS is essential prior to production go-live. Note MapLibre GL JS requires `worker-src 'self' blob:`, `img-src`/`connect-src` permissions for `https://tile.openstreetmap.org` (or `PUBLIC_MAPLIBRE_STYLE_URL`), `PUBLIC_SUPABASE_URL` (`https:` and `wss:`), and private Storage signed URLs.
2. **Distributed Rate Limiting (Medium Priority):**
   - Chat has PostgreSQL DB rate limiting (`send_chat_message`), plus single-process in-memory throttling (`checkInMemoryRateLimit` in [src/lib/chat/validation.ts](file:///D:/agro%20setu/src/lib/chat/validation.ts#L241)). Multi-instance Node deployments will not share in-memory Maps, and Auth/Upload/Work/Vehicle/Admin API routes rely solely on Supabase Auth / CDN WAF limits. Add reverse-proxy / Redis / Upstash rate limiting ahead of `@astrojs/node`.
3. **Origin & Reverse Proxy Trust (`emailRedirectTo` / `Host` Header):**
   - [register.ts](file:///D:/agro%20setu/src/pages/api/auth/register.ts#L70) and [forgot-password.ts](file:///D:/agro%20setu/src/pages/api/auth/forgot-password.ts#L28) construct `redirectTo` from `url.origin`. Ensure the reverse proxy strips/normalizes untrusted `Host`/`X-Forwarded-Host` headers AND only allowlists exact callback URLs in Supabase Dashboard (**Authentication -> URL Configuration**).
4. **Raw Auth Error Forwarding:**
   - [login.ts](file:///D:/agro%20setu/src/pages/api/auth/login.ts#L45) (`signInWithOtp`), [register.ts](file:///D:/agro%20setu/src/pages/api/auth/register.ts#L50), and [verify-otp.ts](file:///D:/agro%20setu/src/pages/api/auth/verify-otp.ts#L38) return `error.message` directly from Supabase Auth on HTTP 400/401, whereas [forgot-password.ts](file:///D:/agro%20setu/src/pages/api/auth/forgot-password.ts#L33) properly uses a neutral `{ ok: true }` response. Consider normalizing registration/OTP error messages if stricter anti-enumeration is required.
5. **No Supabase CLI Project Config (`supabase/config.toml`) or SMS Provider Configured Locally:**
   - Must configure Email SMTP (custom SMTP recommended over Supabase built-in limits), Phone OTP SMS provider (e.g., Twilio / MessageBird / Vonage), Site URL, Redirect URLs, and admin bootstrap account manually during deployment (see [docs/deployment-runbook.md](file:///D:/agro%20setu/docs/deployment-runbook.md)).
6. **Non-Blocking React Test Warnings & Bundle Chunk Warning:**
   - `vite` warns that client chunks exceed `500 kB` (`maplibre-gl` client bundle); code-splitting is optional.
   - `VehicleDiscoveryWorkspace` in [tests/unit/vehicle-ui.test.tsx](file:///D:/agro%20setu/tests/unit/vehicle-ui.test.tsx) emits React `act(...)` stderr warnings during async state updates in jsdom even though assertions pass.

---

## 6. Automated Test & Build Results

Executed against the repository in `D:\agro setu`:
- `$env:ASTRO_TELEMETRY_DISABLED = "1"; npm run build` -> Passed (`Server built in 2.63s`, `@astrojs/node` standalone adapter).
- `npm run typecheck` (`tsc --noEmit`) -> Passed (`0` errors).
- `npm test` (`vitest run`) -> Passed (`30` test files, `126` unit/mocked-SSR/DOM/static-SQL tests passing).

**None** of those automated checks hit a live Supabase/PostgreSQL runtime. Follow [docs/production-readiness-checklist.md](file:///D:/agro%20setu/docs/production-readiness-checklist.md) and [docs/manual-e2e-testing.md](file:///D:/agro%20setu/docs/manual-e2e-testing.md) on a real staging Supabase project before shipping to users.
