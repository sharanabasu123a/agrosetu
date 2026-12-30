/**
 * Single-instance sliding-window rate limiter for Astro SSR endpoints.
 * IMPORTANT: In multi-instance deployments, pair this local safeguard with
 * edge WAF / CDN / distributed Redis rate limiting because Maps are process-local.
 */

export interface EndpointRateRule {
  bucket: string;
  maxRequests: number;
  windowMs: number;
}

const slidingBuckets = new Map<string, number[]>();

export function resolveApiRateLimitRule(
  pathname: string,
  method: string
): EndpointRateRule | null {
  const upperMethod = method.toUpperCase();
  if (upperMethod === "GET" || upperMethod === "HEAD" || upperMethod === "OPTIONS") {
    return null;
  }

  if (
    pathname === "/api/auth/register" ||
    pathname === "/api/auth/forgot-password"
  ) {
    return { bucket: "auth_strict", maxRequests: 8, windowMs: 60_000 };
  }

  if (pathname.startsWith("/api/auth/")) {
    return { bucket: "auth_login", maxRequests: 15, windowMs: 60_000 };
  }

  if (
    pathname === "/api/profile/avatar" ||
    pathname === "/api/profile/verification" ||
    pathname === "/api/work-posts/images" ||
    pathname === "/api/vehicles/photos" ||
    pathname === "/api/vehicles/documents" ||
    /^\/api\/chat\/[^/]+\/attachments$/.test(pathname)
  ) {
    return { bucket: "uploads", maxRequests: 20, windowMs: 60_000 };
  }

  if (/^\/api\/chat\/[^/]+\/report$/.test(pathname)) {
    return { bucket: "chat_report", maxRequests: 8, windowMs: 60_000 };
  }

  if (pathname === "/api/admin/fraud-alerts") {
    return { bucket: "admin_fraud_scan", maxRequests: 10, windowMs: 60_000 };
  }

  if (pathname.startsWith("/api/admin/")) {
    return { bucket: "admin_ops", maxRequests: 60, windowMs: 60_000 };
  }

  if (pathname.startsWith("/api/")) {
    return { bucket: "marketplace_write", maxRequests: 35, windowMs: 60_000 };
  }

  return null;
}

export function extractClientRateLimitKey(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local-client";
}

export function checkEndpointRateLimit({
  key,
  rule,
  nowMs = Date.now(),
}: {
  key: string;
  rule: EndpointRateRule;
  nowMs?: number;
}): { allowed: boolean; retryAfterSeconds: number; remaining: number } {
  const mapKey = `${rule.bucket}:${key}`;
  const recent = (slidingBuckets.get(mapKey) ?? []).filter(
    (ts) => nowMs - ts < rule.windowMs
  );

  if (recent.length >= rule.maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((rule.windowMs - (nowMs - oldest)) / 1000)
    );
    slidingBuckets.set(mapKey, recent);
    return { allowed: false, retryAfterSeconds, remaining: 0 };
  }

  recent.push(nowMs);
  slidingBuckets.set(mapKey, recent);
  return {
    allowed: true,
    retryAfterSeconds: 0,
    remaining: Math.max(0, rule.maxRequests - recent.length),
  };
}

export function resetEndpointRateLimits(): void {
  slidingBuckets.clear();
}
