# Agro Setu — Deployment & Database Rollback Runbook

Use this procedure when a release introduces regressions, high HTTP 5xx rates, auth/session failures, or unexpected moderation/database behavior.

> [!CAUTION]
> **Never execute destructive `DROP TABLE`, `TRUNCATE`, or `DELETE` migration down-scripts on production.** Existing tables contain user accounts, bookings, immutable `chat_reports` evidence, and append-only `admin_audit_logs`. Always preserve data integrity first.

---

## 1. Decision Tree

| Failure Type | Immediate Action |
| --- | --- |
| **Astro / UI / API Server Regression** (schema compatible) | Re-deploy previous known-good release tag / Node `dist/` build artifact |
| **Misconfigured Env Vars / Redirect URLs / CSP** | Restore previous env config / Supabase URL Configuration / proxy headers & restart `@astrojs/node` |
| **Faulty Migration Logic / Broken RPC Function** | Apply an **additive forward-fix migration** replacing the broken RPC or trigger (`CREATE OR REPLACE FUNCTION`), or disable affected entrypoints cleanly |
| **Data Corruption / Accidental Write Bug** | Put app into maintenance mode + restore PostgreSQL from Supabase **Point-in-Time Recovery (PITR)** to timestamp immediately prior to incident |

---

## 2. Application Rollback (Zero-Data-Loss)

1. Identify the last healthy Git commit / release build tag:
   ```bash
   git log -n 5 --oneline
   ```
2. Switch deployment artifact / checkout the previous stable release tag on build server:
   ```bash
   git checkout <LAST_GOOD_TAG_OR_COMMIT>
   npm ci
   npm run typecheck
   npm run build
   ```
3. Restart `@astrojs/node` (`node ./dist/server/entry.mjs`) via your process manager (`systemd`, `pm2`, or container orchestrator).
4. Verify `/`, `/login`, `/api/admin/summary` (expect `401`/`403` unauthenticated), and active user flows recover.

---

## 3. Database / Migration Safe Mitigation & Rollback

### Case A: RPC or Trigger Regression (No Schema Destruction Required)
Because Phases 1–8 RPCs (`SECURITY DEFINER`) are versioned via `CREATE OR REPLACE FUNCTION`:
1. Write a new chronologically later migration file (e.g., `20261230000001_hotfix_*.sql`) restoring the previous function definition or temporarily revoking `EXECUTE` on a faulty RPC from `authenticated`:
   ```sql
   -- Example emergency circuit breaker without dropping tables or data:
   REVOKE EXECUTE ON FUNCTION public.admin_scan_fraud_alerts() FROM authenticated;
   ```
2. Apply via `npx supabase db push` cleanly.

### Case B: Schema Isolation of Phase 8 Admin Access During Emergency
If `/admin` must be taken offline immediately while keeping user marketplace/bookings running:
- Block `/admin/*` and `/api/admin/*` routes cleanly at reverse proxy / WAF (`503 Service Temporarily Unavailable` for maintenance), OR revert admin profile privileges temporarily:
  ```sql
  UPDATE public.profiles SET is_active = false WHERE role = 'admin';
  ```
- **Do not** drop `admin_audit_logs`, `verification_requests`, or `fraud_alerts`—they preserve forensic records.

### Case C: Full Database Restore via Supabase PITR / Backup
Use only for catastrophic data corruption when forward-fixes cannot repair state:
1. Place web application / reverse proxy in maintenance mode to halt new writes.
2. Open **Supabase Dashboard -> Database -> Backups -> Point in Time Recovery**.
3. Select exact UTC timestamp immediately preceding the faulty deployment or script execution.
4. Restore into a **staging clone / new project first** when feasible to inspect row counts and booking integrity, OR restore directly per incident severity.
5. Re-verify `PUBLIC_SUPABASE_URL` / `PUBLIC_SUPABASE_ANON_KEY`, redeploy matching application version, and confirm audit log integrity (`SELECT count(*) FROM public.admin_audit_logs;`) before reopening traffic.

---

## 4. Post-Incident Verification
1. Confirm `work_bookings` & `vehicle_bookings` counts match expected state prior to incident.
2. Verify all 6 Storage buckets remain private (`public = false`).
3. Document root cause, affected bookings/users, recovery timestamp, and corrective test coverage before next deployment.
