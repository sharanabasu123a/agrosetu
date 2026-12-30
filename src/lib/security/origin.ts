import { getCanonicalAppOrigin, getConfiguredTrustedOrigins } from "@/lib/env";

const UNSAFE_HOST_CHAR_RE = /[\s,@/\\]/;

export interface HostValidationResult {
  ok: boolean;
  error?: string;
}

export function isLocalDevelopmentHost(hostHeader: string): boolean {
  const lower = hostHeader.trim().toLowerCase();
  return (
    lower === "localhost" ||
    lower.startsWith("localhost:") ||
    lower === "127.0.0.1" ||
    lower.startsWith("127.0.0.1:")
  );
}

export function isSafeLocalOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

/**
 * Validates incoming Host and X-Forwarded-Host headers against configured trusted origins.
 * Rejects malformed, multi-value, or untrusted forwarded host headers cleanly.
 */
export function validateRequestHostHeaders({
  request,
  url,
}: {
  request: Request;
  url: URL;
}): HostValidationResult {
  const trustedOrigins = getConfiguredTrustedOrigins();
  const allowedHosts = new Set(trustedOrigins.map((o) => new URL(o).host.toLowerCase()));

  const rawHost = request.headers.get("host");
  if (rawHost !== null) {
    const cleanHost = rawHost.trim().toLowerCase();
    if (!cleanHost || UNSAFE_HOST_CHAR_RE.test(cleanHost)) {
      return { ok: false, error: "Malformed Host header." };
    }
    if (allowedHosts.size > 0 && !allowedHosts.has(cleanHost)) {
      return { ok: false, error: "Untrusted Host header." };
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost !== null) {
    const cleanFwd = forwardedHost.trim().toLowerCase();
    if (!cleanFwd || UNSAFE_HOST_CHAR_RE.test(cleanFwd)) {
      return { ok: false, error: "Malformed X-Forwarded-Host header." };
    }

    if (allowedHosts.size > 0) {
      if (!allowedHosts.has(cleanFwd)) {
        return { ok: false, error: "Untrusted X-Forwarded-Host header." };
      }
    } else if (!isLocalDevelopmentHost(cleanFwd) || cleanFwd !== url.host.toLowerCase()) {
      return { ok: false, error: "Untrusted X-Forwarded-Host header." };
    }
  }

  return { ok: true };
}

/**
 * Resolves the authoritative application origin without trusting spoofable headers.
 * Uses configured APP_ORIGIN / PUBLIC_APP_ORIGIN first; falls back to safe local origin only.
 */
export function resolveCanonicalAppOrigin({
  request,
  url,
}: {
  request: Request;
  url: URL;
}): { ok: true; origin: string } | { ok: false; error: string } {
  const hostCheck = validateRequestHostHeaders({ request, url });
  if (!hostCheck.ok) {
    return { ok: false, error: hostCheck.error ?? "Untrusted host header." };
  }

  const configuredCanonical = getCanonicalAppOrigin();
  if (configuredCanonical) {
    return { ok: true, origin: configuredCanonical };
  }

  const trustedOrigins = getConfiguredTrustedOrigins();
  if (trustedOrigins.includes(url.origin)) {
    return { ok: true, origin: url.origin };
  }

  if (trustedOrigins.length === 0 && isSafeLocalOrigin(url.origin)) {
    return { ok: true, origin: url.origin };
  }

  return {
    ok: false,
    error: "Application origin is not in trusted origins.",
  };
}

/**
 * Builds and validates a full authentication callback/reset URL against trusted origins.
 */
export function buildTrustedCallbackUrl({
  path,
  request,
  url,
}: {
  path: string;
  request: Request;
  url: URL;
}): { ok: true; callbackUrl: string } | { ok: false; error: string } {
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    return { ok: false, error: "Invalid callback path." };
  }

  const resolvedOrigin = resolveCanonicalAppOrigin({ request, url });
  if (!resolvedOrigin.ok) {
    return resolvedOrigin;
  }

  const fullUrl = new URL(path, resolvedOrigin.origin);
  if (fullUrl.origin !== resolvedOrigin.origin) {
    return { ok: false, error: "Callback URL origin mismatch." };
  }

  return { ok: true, callbackUrl: fullUrl.toString() };
}
