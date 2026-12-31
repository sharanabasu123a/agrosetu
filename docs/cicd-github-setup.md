# Agro Setu — GitHub Actions CI/CD Setup Guide

Repository: `https://github.com/sharanabasu123a/agrosetu.git`  
Target Architecture: **Astro 7 (`@astrojs/node` standalone SSR) + Supabase (PostgreSQL, PostGIS, Auth, Storage, Realtime)**

---

## 1. Included Workflows

| Workflow | File | Triggers | Purpose |
| --- | --- | --- | --- |
| **CI** | [`.github/workflows/ci.yml`](file:///d:/agro%20setu/.github/workflows/ci.yml) | Push / PR to `main`, manual dispatch | Runs `tsc --noEmit`, `vitest run`, `astro build`, boots an isolated local Supabase stack via CLI, applies migrations `0001`–`0010`, runs `supabase/tests/rls_trigger_security_test.sql` via `psql`, runs `npm run test:staging` against `127.0.0.1:54321`, and uploads CI SSR artifact (`agro-setu-ci-node-ssr`). |
| **Staging CD** | [`.github/workflows/staging.yml`](file:///d:/agro%20setu/.github/workflows/staging.yml) | Manual dispatch, or push to `main` when `vars.ENABLE_STAGING_CD == 'true'` | Runs `supabase db push --dry-run` + `supabase db push` against **staging**, executes live `npm run test:staging`, builds staging SSR bundle (`PUBLIC_*` vars injected at build time), and uploads `agro-setu-staging-node-ssr`. |
| **Production Release CD** | [`.github/workflows/production-release.yml`](file:///d:/agro%20setu/.github/workflows/production-release.yml) | Version tag push (`v*.*.*`) or manual dispatch | Builds & checksums portable `.tar.gz` SSR artifact (`dist/`, `package.json`, `package-lock.json`, `.env.example`), optionally pushes forward migrations to **production** (`ENABLE_PRODUCTION_DB_PUSH == 'true'` or manual toggle), and publishes a GitHub Release with attached bundle + `.sha256`. |

> [!IMPORTANT]
> Never set `SUPABASE_SERVICE_ROLE_KEY` in any `PUBLIC_*` variable. Client bundles bake in `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` at `npm run build` time.

---

## 2. GitHub Environments, Variables & Secrets Setup

In **GitHub Repository -> Settings**:

### A. Repository Variables (`Settings -> Secrets and variables -> Actions -> Variables`)
- `ENABLE_STAGING_CD`: `"true"` *(set only after staging secrets below are populated)*
- `ENABLE_PRODUCTION_DB_PUSH`: `"true"` *(optional: enables automatic `supabase db push` when pushing a `v*.*.*` tag)*

### B. `staging` Environment (`Settings -> Environments -> New environment: staging`)
**Environment Variables:**
- `STAGING_SUPABASE_PROJECT_REF` — Staging Supabase project ref (e.g., `abcdefghijklmnop`)
- `STAGING_APP_ORIGIN` — Canonical staging app origin (e.g., `https://staging.agrosetu.example.com`)
- `STAGING_TRUSTED_ORIGINS` — Allowed host origins (comma-separated)
- `PUBLIC_MAPLIBRE_STYLE_URL` — Optional custom MapLibre style origin
- `AGRO_PRODUCTION_SUPABASE_URL` — Optional production project URL so staging tests block accidental overlap

**Environment Secrets:**
- `SUPABASE_ACCESS_TOKEN` — Supabase personal access token for `supabase link` / `supabase db push`
- `SUPABASE_DB_PASSWORD` — Staging Supabase Postgres database password
- `STAGING_PUBLIC_SUPABASE_URL` — Staging HTTPS URL (`https://<staging-ref>.supabase.co`)
- `STAGING_PUBLIC_SUPABASE_ANON_KEY` — Staging anon/publishable key
- `AGRO_STAGING_SUPABASE_SERVICE_ROLE_KEY` — Staging service-role key (used only for isolated staging test user creation/cleanup)

### C. `production` Environment (`Settings -> Environments -> New environment: production`)
Enable **Required reviewers** on the `production` environment so production DB pushes and release packaging require manual approval before executing.

**Environment Variables:**
- `PROD_SUPABASE_PROJECT_REF` — Production Supabase project ref
- `PROD_APP_ORIGIN` — Canonical production origin (e.g., `https://agrosetu.example.com`)
- `PROD_TRUSTED_ORIGINS` — Allowed host origins (comma-separated)
- `PUBLIC_MAPLIBRE_STYLE_URL` — Optional custom MapLibre style origin

**Environment Secrets:**
- `SUPABASE_ACCESS_TOKEN` — Supabase personal access token
- `SUPABASE_DB_PASSWORD` — Production Supabase Postgres database password
- `PROD_PUBLIC_SUPABASE_URL` — Production HTTPS URL (`https://<prod-ref>.supabase.co`)
- `PROD_PUBLIC_SUPABASE_ANON_KEY` — Production anon/publishable key

---

## 3. Branch Protection & Tag Release Flow

1. Under **Settings -> Branches -> Add branch rule (`main`)**:
   - Require pull request before merging (optional for solo maintainer, recommended for team collaboration).
   - Enable **Require status checks to pass before merging** and select:
     - `Typecheck, Vitest & Astro SSR Build`
     - `Replay Migrations, SQL Security Suite & Live Local Staging Tests`
2. To deploy a production release:
   ```powershell
   git tag v1.0.0
   git push origin v1.0.0
   ```
3. Download `agro-setu-v1.0.0-node-ssr.tar.gz` and verify its checksum on your Node 24 host:
   ```bash
   sha256sum -c agro-setu-v1.0.0-node-ssr.tar.gz.sha256
   tar -xzf agro-setu-v1.0.0-node-ssr.tar.gz
   npm ci --omit=dev
   PORT=4321 HOST=0.0.0.0 node dist/server/entry.mjs
   ```
