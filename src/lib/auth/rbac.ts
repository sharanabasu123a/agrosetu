import type { UserRole } from "@/types";
import { getRoleHomePath } from "./roles";

export interface RouteAccessDecision {
  allowed: boolean;
  redirectTo?: string;
  reason?: "unauthenticated" | "forbidden" | "already_authenticated";
}

interface RoleRouteRule {
  prefix: string;
  allowedRoles: readonly UserRole[];
}

const ROLE_ROUTE_RULES: readonly RoleRouteRule[] = [
  { prefix: "/dashboard/farmer", allowedRoles: ["farmer", "admin"] },
  { prefix: "/dashboard/labour", allowedRoles: ["labour", "admin"] },
  { prefix: "/dashboard/vehicle-owner", allowedRoles: ["vehicle_owner", "admin"] },
  { prefix: "/discover/labour", allowedRoles: ["farmer", "admin"] },
  { prefix: "/discover/work", allowedRoles: ["labour", "admin"] },
  { prefix: "/farmer", allowedRoles: ["farmer", "admin"] },
  { prefix: "/labour", allowedRoles: ["labour", "admin"] },
  { prefix: "/owner", allowedRoles: ["vehicle_owner", "admin"] },
  { prefix: "/work", allowedRoles: ["labour", "farmer", "admin"] },
  { prefix: "/vehicles", allowedRoles: ["farmer", "vehicle_owner", "admin"] },
  { prefix: "/bookings", allowedRoles: ["labour", "farmer", "admin"] },
  { prefix: "/vehicle-bookings", allowedRoles: ["farmer", "vehicle_owner", "admin"] },
  { prefix: "/chat", allowedRoles: ["labour", "farmer", "vehicle_owner", "admin"] },
  { prefix: "/admin", allowedRoles: ["admin"] },
];

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/profile",
  "/discover",
  "/farmer",
  "/labour",
  "/owner",
  "/work",
  "/vehicles",
  "/bookings",
  "/vehicle-bookings",
  "/chat",
  "/admin",
  "/auth/reset-password",
] as const;
const GUEST_ONLY_PATHS = ["/login", "/register", "/forgot-password"] as const;

export function matchesPathPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => matchesPathPrefix(pathname, prefix));
}

export function isGuestOnlyPath(pathname: string): boolean {
  return GUEST_ONLY_PATHS.some((prefix) => matchesPathPrefix(pathname, prefix));
}

/**
 * Prevents open redirects by allowing only local relative application paths.
 */
export function sanitizeRedirectPath(
  nextPath: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!nextPath) {
    return fallback;
  }

  const trimmed = nextPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return fallback;
  }

  return trimmed;
}

/**
 * Evaluates whether a request with the given authoritative database role can access a route.
 */
export function evaluateRouteAccess({
  pathname,
  isAuthenticated,
  role,
  isActive = true,
}: {
  pathname: string;
  isAuthenticated: boolean;
  role: UserRole | null;
  isActive?: boolean;
}): RouteAccessDecision {
  if (isGuestOnlyPath(pathname) && isAuthenticated && role && isActive) {
    return {
      allowed: false,
      redirectTo: getRoleHomePath(role),
      reason: "already_authenticated",
    };
  }

  if (!isProtectedPath(pathname)) {
    return { allowed: true };
  }

  if (!isAuthenticated || !role || !isActive) {
    const loginNext = encodeURIComponent(sanitizeRedirectPath(pathname));
    return {
      allowed: false,
      redirectTo: `/login?next=${loginNext}`,
      reason: "unauthenticated",
    };
  }

  if (pathname === "/dashboard" || pathname === "/dashboard/") {
    return {
      allowed: false,
      redirectTo: getRoleHomePath(role),
      reason: "forbidden",
    };
  }

  const matchedRule = ROLE_ROUTE_RULES.find((rule) =>
    matchesPathPrefix(pathname, rule.prefix)
  );

  if (matchedRule && !matchedRule.allowedRoles.includes(role)) {
    return {
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    };
  }

  return { allowed: true };
}
