# Live Supabase Staging Verification Guide

This document explains how to execute [`tests/staging/live-supabase.test.ts`](file:///D:/agro%20setu/tests/staging/live-supabase.test.ts) safely against an **isolated staging Supabase project** after migrations `0001`–`0009` are applied.

---

## 1. Credential Safety & Local Configuration

- **Never paste credentials into chat, Git commits, logs, or frontend `PUBLIC_*` variables.**
- `.gitignore` ignores both `.env` and `.env.*` (`git check-ignore -v .env.staging.local` -> ignored).

### Option A: PowerShell Process Variables (Recommended)
```powershell
$env:AGRO_STAGING_SUPABASE_URL = "https://<staging-project-ref>.supabase.co"
$env:AGRO_STAGING_SUPABASE_ANON_KEY = "<staging-anon-key>"
$env:AGRO_STAGING_SUPABASE_SERVICE_ROLE_KEY = "<staging-service-role-key>"
$env:AGRO_STAGING_CONFIRMED = "true"
# Optional: safeguard blocking accidental targeting of production URL
$env:AGRO_PRODUCTION_SUPABASE_URL = "https://<prod-project-ref>.supabase.co"
```

### Option B: Ignored Local Secrets File (`.env.staging.local`)
> [!IMPORTANT]
> **Vitest does NOT automatically load `.env.staging.local`.** After verifying it is Git-ignored, you must load its variables into your PowerShell process environment before running `npm run test:staging`.

```powershell
git check-ignore -v .env.staging.local
Get-Content .env.staging.local | ForEach-Object {
  if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
    [System.Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), 'Process')
  }
}
```
> If **partial** staging variables, `http://` remote URLs, localhost without `AGRO_STAGING_ALLOW_LOCALHOST=true`, overlapping `PUBLIC_SUPABASE_URL` / `AGRO_PRODUCTION_SUPABASE_URL`, or missing `AGRO_STAGING_CONFIRMED=true` are detected, [`tests/staging/live-supabase.test.ts`](file:///D:/agro%20setu/tests/staging/live-supabase.test.ts) throws **before** creating any Supabase client or test user.

---

## 2. Migration Verification Before Running Tests

Run inside Windows PowerShell after linking to your dedicated staging project:
```powershell
npx supabase link --project-ref <STAGING_PROJECT_REF>
npx supabase db push
```
Confirm in Supabase Dashboard SQL Editor:
```sql
SELECT id, public FROM storage.buckets ORDER BY id;
-- Expected: 6 buckets, ALL with public = false
SELECT tablename FROM pg_publication_tables WHERE pubname = 'supabase_realtime';
-- Expected: chat_message_reads, chat_messages, conversations, notifications, vehicle_bookings, work_bookings
```

---

## 3. Running Tests

```powershell
# Normal unit + mocked SSR suite (skips live staging tests when AGRO_STAGING_* vars are absent)
npm test

# Live staging suite ONLY (requires all 3 AGRO_STAGING_SUPABASE_* vars)
npm run test:staging
```

---

## 4. Expected Live Verification Coverage

| Suite Case | Verified Guarantee |
| --- | --- |
| Anon denial | Unauthenticated requests get 0 rows on `profiles`, `work_bookings`, `admin_audit_logs` and private storage buckets |
| Privilege escalation | Farmer/Labour/Owner fail `UPDATE profiles SET role = 'admin'` & fail `role_verified = true` & receive error on `get_admin_dashboard_summary` |
| Verification safety | User upload to `verification-documents` keeps `role_verified = false`; cross-user signed URL fails; admin approval activates `role_verified = true` |
| Private RC docs & expiry | Farmer cannot query `vehicle_private_documents` or sign URLs; admin access logs `vehicle_doc_viewed`; 2s signed URL returns HTTP 200 immediately and fails after expiration |
| Concurrency & overlaps | Two simultaneous `request_vehicle_booking` calls generate distinct rows; concurrent `confirm` transitions allow strictly `1` winner and reject the overlapping confirmation |
| Work capacity, Chat & Audit | Single-slot `work_posts` blocks over-acceptance; unrelated owner fails `send_chat_message`; `SUBSCRIBED` Realtime listener receives live inserts; `block_chat_user` blocks messages; completed booking rejects sends (`read-only`); `evidence_snapshot` hidden from non-admins; `admin_audit_logs` blocks `UPDATE` and `DELETE` |

---

## 5. Cleanup & Troubleshooting

- **`afterAll` cleanup:** Removes strictly the tracked storage objects, vehicles, work posts, and disposable auth users created during that run and prints non-secret summary counts (`[Phase 10 Staging Cleanup Report]`).
- **Expected `usersRetainedByAuditRestrict`:** Because `admin_audit_logs.admin_id` enforces `ON DELETE RESTRICT` to protect audit trails, a staging admin account that generated audit records cannot be cascade-deleted while logs reference it. See [`docs/staging-test-accounts.md`](file:///D:/agro%20setu/docs/staging-test-accounts.md) for safe staging cleanup.
- **Realtime timeout:** Ensure `supabase_realtime` publication includes `chat_messages` and Realtime WebSockets are enabled on the Supabase project.
- **Signed URL expiry test timing:** Wait window (`4000ms` on a `2s` signed URL) assumes normal NTP-synced host clocks; verify system clock accuracy if immediate expiry fails.
