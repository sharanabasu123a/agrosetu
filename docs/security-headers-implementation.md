# Agro Setu — Security Headers, Host Protection & Rate Limiting

This document records the Phase 10 security hardening implemented across the Astro SSR layer ([`src/middleware.ts`](file:///D:/agro%20setu/src/middleware.ts), [`src/lib/security/`](file:///D:/agro%20setu/src/lib/security)) and the remaining production edge requirements.

---

## 1. HTTP Security Headers & Content Security Policy

Implemented in [`src/lib/security/headers.ts`](file:///D:/agro%20setu/src/lib/security/headers.ts) and applied to every SSR HTML, API, redirect, and error response by [`src/middleware.ts`](file:///D:/agro%20setu/src/middleware.ts):

| Header | Policy / Value | Scope & Justification |
| --- | --- | --- |
| `Content-Security-Policy` (HTML) | See breakdown below | Computed dynamically per runtime env + per-response inline SSR `<script>` SHA-256 hashes |
| `Content-Security-Policy` (`/api/*`) | `default-src 'none'; frame-ancestors 'none'; base-uri 'none'` | JSON API responses never render scripts, frames, or documents |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Emitted **only** on non-localhost HTTPS requests (`request.url` `https:` or `x-forwarded-proto: https`) |
| `X-Content-Type-Options` | `nosniff` | All responses including static `/_astro/` assets |
| `X-Frame-Options` | `DENY` | Prevents clickjacking across all routes (`frame-ancestors 'none'` also enforced) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Protects private paths/signed-URL referrers from cross-origin leaks |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(self)` | Allows optional user location permission cleanly on own origin only |

### HTML Content-Security-Policy Directives & Origin Justification
- **`default-src 'self'`** — Default same-origin restriction; no `*` wildcards.
- **`script-src 'self' '<sha256-...>'`** — Computes SHA-256 hashes (`collectInlineScriptSha256Hashes`) of Astro `<astro-island>` hydration bootstrap scripts in production SSR HTML (avoiding `'unsafe-inline'` for scripts). Adds `'unsafe-inline'` **only** when `import.meta.env.DEV === true` for Vite dev HMR.
- **`style-src 'self' 'unsafe-inline'`** — Justified because React components (`style={{ width: ... }}`) and MapLibre GL JS canvas/marker containers apply runtime inline style attributes; external stylesheet hosts remain disabled.
- **`img-src 'self' data: blob: https://tile.openstreetmap.org <PUBLIC_SUPABASE_URL> [<PUBLIC_MAPLIBRE_STYLE_URL>]`** — Covers static icons, client file previews (`data:`/`blob:`), signed Supabase Storage image URLs, and MapLibre raster/vector tiles.
- **`font-src 'self' data:`** — Self-hosted / data-URI fonts only.
- **`connect-src 'self' https://tile.openstreetmap.org <PUBLIC_SUPABASE_URL> <wss://SUPABASE_HOST> [<PUBLIC_MAPLIBRE_STYLE_URL>]`** — Explicitly permits Supabase REST/Auth/Storage HTTPS and Supabase Realtime WSS channels alongside MapLibre tiles.
- **`worker-src 'self' blob:` & `child-src 'self' blob:`** — Required by MapLibre GL JS WebGL map workers.
- **`object-src 'none'`, `frame-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`** — Blocks plugins, embeds, base-tag hijacking, and cross-site form posts.

---

## 2. Host Header & Auth Callback Protection

Implemented in [`src/lib/security/origin.ts`](file:///D:/agro%20setu/src/lib/security/origin.ts), [`astro.config.mjs`](file:///D:/agro%20setu/astro.config.mjs) (`security: { checkOrigin: true }`), [`src/pages/api/auth/register.ts`](file:///D:/agro%20setu/src/pages/api/auth/register.ts), [`src/pages/api/auth/forgot-password.ts`](file:///D:/agro%20setu/src/pages/api/auth/forgot-password.ts), and [`src/pages/auth/callback.ts`](file:///D:/agro%20setu/src/pages/auth/callback.ts):

- Incoming `Host` and `X-Forwarded-Host` headers are rejected (`400`) if malformed (spaces, commas, `@`, slashes) or mismatched against `TRUSTED_ORIGINS` / `APP_ORIGIN` / `PUBLIC_APP_ORIGIN` (or non-localhost unconfigured `X-Forwarded-Host`).
- Auth email confirmation and password recovery URLs (`emailRedirectTo`, `redirectTo`) are constructed exclusively via `buildTrustedCallbackUrl()`, preferring configured canonical origin (`APP_ORIGIN` / `PUBLIC_APP_ORIGIN`) and validating path prefixes (`/` without `//`).

---

## 3. Rate Limiting Architecture & Production Edge Rules

### Implemented Single-Instance Safeguards ([`src/lib/security/rate-limit.ts`](file:///D:/agro%20setu/src/lib/security/rate-limit.ts) & DB RPCs)
| Route Category | Bucket Name | Local Process Limit | Authoritative Persistence / Secondary Control |
| --- | --- | --- | --- |
| `POST /api/auth/register`, `/api/auth/forgot-password` | `auth_strict` | `8` req / `60s` | Supabase Auth email/SMS rate limits |
| `POST /api/auth/*` (login, OTP verify, reset, logout) | `auth_login` | `15` req / `60s` | Supabase Auth cooldown & JWT throttling |
| Uploads (`avatar`, `verification`, `work-posts/images`, `chat/*/attachments`, `vehicles/photos`, `vehicles/documents`) | `uploads` | `20` req / `60s` | Storage bucket size limits + magic-byte checks |
| `POST /api/chat/*/messages` | `marketplace_write` + Chat limiter | `5` / `10s`, `15` / `60s` | **PostgreSQL sliding-window enforcement inside `send_chat_message`** |
| `POST /api/chat/*/report` | `chat_report` | `8` req / `60s` | Unique active open-report check in DB |
| `POST /api/admin/fraud-alerts` | `admin_fraud_scan` | `10` req / `60s` | `current_user_is_admin()` RPC check |
| Other `POST/PATCH/DELETE /api/*` | `marketplace_write` / `admin_ops` | `35`–`60` req / `60s` | Transactional locking & RBAC checks |

> [!WARNING]
> **Single-Instance Limitation:** Process memory Maps in `src/lib/security/rate-limit.ts` and `checkInMemoryRateLimit` are **not distributed across multiple Node instances or serverless workers**. Before multi-instance production deployment, enforce edge WAF / CDN / Redis distributed rate-limiting rules matching the table above and normalize `X-Forwarded-For` / `Host` headers at the reverse proxy.
