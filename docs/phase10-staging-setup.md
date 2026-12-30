# Phase 10 — Agro Setu Staging Environment Setup & Migration Plan

This guide prepares Agro Setu for connecting an isolated **Staging Supabase Project** (or local Supabase CLI Docker stack) with strict credential safety, host validation, and security headers.

Related guides:
- [`docs/security-headers-implementation.md`](file:///D:/agro%20setu/docs/security-headers-implementation.md)
- [`docs/staging-test-accounts.md`](file:///D:/agro%20setu/docs/staging-test-accounts.md)
- [`docs/live-supabase-verification.md`](file:///D:/agro%20setu/docs/live-supabase-verification.md)

---

## Step 1 — Staging Environment Requirements

### Required & Security Environment Variables ([`.env.example`](file:///D:/agro%20setu/.env.example))
| Variable | Scope | Purpose |
| --- | --- | --- |
| `HOST` / `PORT` | Server | Bind host/port for `@astrojs/node` (`0.0.0.0`, `4321`) |
| `PUBLIC_APP_ORIGIN` / `APP_ORIGIN` | Public / Server | Canonical origin (`https://<staging-domain>`) used to generate verified auth callback URLs |
| `TRUSTED_ORIGINS` | Server | Comma-separated origin allowlist checked against `Host` / `X-Forwarded-Host` |
| `PUBLIC_SUPABASE_URL` | Client & SSR | Staging Supabase HTTPS project URL |
| `PUBLIC_SUPABASE_ANON_KEY` | Client & SSR | Staging Supabase anon / publishable key |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Server fallback | Optional non-`PUBLIC_` fallbacks |
| `PUBLIC_MAPLIBRE_STYLE_URL` | Client & SSR | Optional MapLibre GL style JSON origin (included in CSP automatically) |
| `AGRO_STAGING_SUPABASE_URL` | Staging test only | HTTPS staging Supabase URL for `npm run test:staging` |
| `AGRO_STAGING_SUPABASE_ANON_KEY` | Staging test only | Anon key for `npm run test:staging` |
| `AGRO_STAGING_SUPABASE_SERVICE_ROLE_KEY` | Staging test only | **Never `PUBLIC_*`**: ephemeral test-user creation & cleanup only |
| `AGRO_STAGING_CONFIRMED` | Staging test only | Must equal `true` to arm live staging test execution |
| `AGRO_STAGING_ALLOW_LOCALHOST` | Staging test only | Must equal `true` only when testing local Supabase CLI (`http://127.0.0.1:54321`) |
| `AGRO_PRODUCTION_SUPABASE_URL` | Staging test only | Optional guard comparing and blocking accidental production project overlap |

### Auth Redirect & OTP Settings (Supabase Dashboard -> Authentication)
- **Site URL:** Matches `PUBLIC_APP_ORIGIN` (e.g., `http://localhost:4321` or `https://<staging-domain>`)
- **Redirect URLs:** Exact matches only:
  - `http://localhost:4321/auth/callback`
  - `http://localhost:4321/auth/reset-password`
  - `https://<staging-domain>/auth/callback`
  - `https://<staging-domain>/auth/reset-password`
- **Email & Phone Auth:** Configure SMTP sender (email confirmation & recovery) and SMS provider under **Authentication -> Providers -> Phone**.

---

## Step 2 — Supabase CLI Setup (Windows PowerShell)

A non-secret CLI config file is stored at [`supabase/config.toml`](file:///D:/agro%20setu/supabase/config.toml).

```powershell
# Install Supabase CLI (choose one when authorized)
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase

# OR Winget
winget install Supabase.CLI

# OR run without installing globally
npx supabase --version
```

Link strictly to your **dedicated staging** project ref:
```powershell
npx supabase login
npx supabase link --project-ref <STAGING_PROJECT_REF>
npx supabase db push --dry-run
npx supabase db push
```

> [!WARNING]
> **Never execute `supabase db reset --linked` against staging or production.**

---

## Step 3 — Chronological Migration Plan (`0001`–`0009`)

| Order | Migration | Dependencies | Notes |
| --- | --- | --- | --- |
| 1 | `20261229000001_phase1_auth_profiles.sql` | `auth.users` | Core `user_role`, `profiles`, privilege column guards, signup trigger |
| 2 | `20261229000002_phase2_profiles_and_roles.sql` | `0001` | Role tables, safe coordinate accessor, `profile-photos` bucket |
| 3 | `20261229000003_phase3_location_discovery.sql` | `0001`–`0002` | Conditional PostGIS (`extensions`), spatial index / Haversine fallback |
| 4 | `20261229000004_phase4_work_posts_and_applications.sql` | `0001`–`0003` | Work posts, applications, work bookings, `work-images` bucket |
| 5 | `20261229000005_phase5_booking_enums.sql` | `0004` | Non-transactional `ALTER TYPE booking_status ADD VALUE` (`55P04` guard) |
| 6 | `20261229000006_phase5_bookings_and_notifications.sql` | `0005` | `transition_booking_status`, `notifications`, `supabase_realtime` |
| 7 | `20261229000007_phase6_chat_and_messaging.sql` | `0006` | Conversations, messages, blocks, `chat_reports`, `chat-attachments`, Realtime |
| 8 | `20261229000008_phase7_vehicles_and_rentals.sql` | `0007` | Vehicles, conditional `btree_gist` overlap exclusion, vehicle bookings, `vehicle-photos`, `vehicle-documents`, Realtime |
| 9 | `20261229000009_phase8_admin_moderation_fraud_audit.sql` | `0008` | Guarded `verification-documents` bucket, `admin_audit_logs` immutability, `fraud_alerts`, verification & admin RPCs |
