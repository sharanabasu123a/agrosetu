# Staging Test Accounts & Isolation Runbook

Use this procedure to provision, manage, and clean up **disposable staging test accounts** without touching production data or credentials.

---

## 1. Account Isolation Principles

1. Use a **separate staging Supabase project** (`AGRO_STAGING_SUPABASE_URL`), never a production URL.
2. Prefix all automated/manual test users cleanly with an isolated domain/tag (e.g., `p10-<timestamp>-farmer@staging.agrosetu.test`) so staging test records remain immediately identifiable.
3. Normal user/API tests operate strictly using authenticated `anon`-key JWT sessions; the staging `SERVICE_ROLE` key is permitted **only** inside automated harness `beforeAll` / `afterAll` account setup/teardown and **never** placed in `PUBLIC_*` variables or browser code.

---

## 2. Manual Staging Account Setup (Interactive UI / Exploratory QA)

1. Register three ordinary users via `/register`:
   - Farmer (`staging-farmer@example.test`)
   - Labourer (`staging-labour@example.test`)
   - Vehicle Owner (`staging-owner@example.test`)
2. Register one initial account as Farmer (`staging-admin@example.test`), then promote it once using the **Supabase Staging SQL Editor** (`postgres` role):
   ```sql
   UPDATE public.profiles
   SET role = 'admin', role_verified = true, is_active = true
   WHERE email = 'staging-admin@example.test';
   ```
   *(Direct UI registration as `'admin'` is intentionally blocked by `handle_new_user()` trigger.)*

---

## 3. Automated Suite Account Lifecycle (`npm run test:staging`)

When executing [`tests/staging/live-supabase.test.ts`](file:///D:/agro%20setu/tests/staging/live-supabase.test.ts):
- **`beforeAll`:** Creates 5 isolated accounts (`farmer`, `labour`, `labour2`, `owner`, `admin`), records every created ID in memory (`trackedUserIds`, `trackedVehicleIds`, `trackedWorkPostIds`, `trackedStorageObjects`), and signs each client in with its own credentials via the anon key.
- **`afterAll`:**
  - Deletes ONLY exact tracked Storage paths (`storage.remove([item.path])`) created during that run.
  - Deletes ONLY tracked `vehicles` where `owner_id = owner.id` and `work_posts` where `farmer_id = farmer.id`.
  - Deletes disposable test users via Auth Admin API and outputs a **non-secret summary report**:
    `[Phase 10 Staging Cleanup Report] { runTag, storageRemoved, vehiclesDeleted, workPostsDeleted, usersDeleted, usersRetainedByAuditRestrict }`.
  - Note: Test users referenced by immutable `admin_audit_logs.admin_id` (`ON DELETE RESTRICT`) are intentionally preserved by the database rather than bypassing audit integrity; reset only on ephemeral staging branches when authorized.

---

## 4. Manual Staging Cleanup SQL (For Disposable Staging Projects Only)

Never run bulk cleanup against production. On a dedicated staging database, to archive/deactivate old automated test users safely without violating audit foreign keys:
```sql
UPDATE public.profiles
SET is_active = false, suspended_reason = 'Deactivated staging test actor'
WHERE email LIKE '%@staging.agrosetu.test'
  AND is_active = true;
```
