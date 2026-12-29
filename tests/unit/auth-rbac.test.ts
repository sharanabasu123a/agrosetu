import { describe, expect, it } from "vitest";
import { evaluateRouteAccess, sanitizeRedirectPath } from "@/lib/auth/rbac";
import { getRoleHomePath } from "@/lib/auth/roles";

describe("RBAC and route protection", () => {
  it("maps each role to its dedicated workspace path", () => {
    expect(getRoleHomePath("farmer")).toBe("/dashboard/farmer");
    expect(getRoleHomePath("labour")).toBe("/dashboard/labour");
    expect(getRoleHomePath("vehicle_owner")).toBe("/dashboard/vehicle-owner");
  });

  it("redirects unauthenticated visitors away from protected routes", () => {
    const decision = evaluateRouteAccess({
      pathname: "/dashboard/farmer",
      isAuthenticated: false,
      role: null,
    });

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("unauthenticated");
    expect(decision.redirectTo).toBe("/login?next=%2Fdashboard%2Ffarmer");
  });

  it("enforces strict role separation across Farmer, Labour, and Vehicle Owner dashboards", () => {
    expect(
      evaluateRouteAccess({
        pathname: "/dashboard/farmer",
        isAuthenticated: true,
        role: "farmer",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/dashboard/labour",
        isAuthenticated: true,
        role: "farmer",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });

    expect(
      evaluateRouteAccess({
        pathname: "/dashboard/vehicle-owner",
        isAuthenticated: true,
        role: "labour",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });

    expect(
      evaluateRouteAccess({
        pathname: "/dashboard/vehicle-owner",
        isAuthenticated: true,
        role: "vehicle_owner",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/discover/labour",
        isAuthenticated: true,
        role: "farmer",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/discover/labour",
        isAuthenticated: true,
        role: "labour",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });

    expect(
      evaluateRouteAccess({
        pathname: "/farmer/work/new",
        isAuthenticated: true,
        role: "farmer",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/farmer/work",
        isAuthenticated: true,
        role: "labour",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });

    expect(
      evaluateRouteAccess({
        pathname: "/discover/work",
        isAuthenticated: true,
        role: "labour",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/discover/work",
        isAuthenticated: true,
        role: "farmer",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });

    expect(
      evaluateRouteAccess({
        pathname: "/labour/applications",
        isAuthenticated: true,
        role: "labour",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/farmer/bookings",
        isAuthenticated: true,
        role: "farmer",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/farmer/bookings",
        isAuthenticated: true,
        role: "labour",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });

    expect(
      evaluateRouteAccess({
        pathname: "/labour/bookings",
        isAuthenticated: true,
        role: "labour",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/bookings/bk-1",
        isAuthenticated: true,
        role: "farmer",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/bookings/bk-1",
        isAuthenticated: true,
        role: "labour",
      }).allowed
    ).toBe(true);

    expect(
      evaluateRouteAccess({
        pathname: "/bookings/bk-1",
        isAuthenticated: true,
        role: "vehicle_owner",
      })
    ).toEqual({
      allowed: false,
      redirectTo: "/unauthorized",
      reason: "forbidden",
    });
  });

  it("blocks inactive accounts even if authenticated", () => {
    const decision = evaluateRouteAccess({
      pathname: "/profile",
      isAuthenticated: true,
      role: "farmer",
      isActive: false,
    });

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("unauthenticated");
  });

  it("redirects authenticated users away from guest-only pages", () => {
    const decision = evaluateRouteAccess({
      pathname: "/login",
      isAuthenticated: true,
      role: "vehicle_owner",
    });

    expect(decision.allowed).toBe(false);
    expect(decision.reason).toBe("already_authenticated");
    expect(decision.redirectTo).toBe("/dashboard/vehicle-owner");
  });

  it("sanitizes redirect targets against open-redirect payloads", () => {
    expect(sanitizeRedirectPath("/dashboard/farmer")).toBe("/dashboard/farmer");
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.example.com")).toBe("/dashboard");
  });
});
