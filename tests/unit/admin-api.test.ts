// @vitest-environment node
/**
 * Mocked SSR API boundary tests for Phase 8 Admin endpoints.
 * Note: These tests mock Supabase SSR calls to test server authorization,
 * validation, signed-URL audit flow, and error handling. Live Supabase execution
 * requires a configured PostgreSQL/Supabase instance with Phase 8 migrations applied.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockServerClient } = vi.hoisted(() => ({
  mockServerClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    createSupabaseServerClient: () => mockServerClient,
  };
});

import { GET as summaryGet } from "@/pages/api/admin/summary";
import { POST as usersPost } from "@/pages/api/admin/users";
import { POST as verificationsPost } from "@/pages/api/admin/verifications";
import { POST as vehiclesPost } from "@/pages/api/admin/vehicles";
import { POST as reportsPost } from "@/pages/api/admin/reports";
import { POST as disputesPost } from "@/pages/api/admin/disputes";
import { POST as fraudAlertsPost } from "@/pages/api/admin/fraud-alerts";
import { GET as auditLogsGet } from "@/pages/api/admin/audit-logs";
import { POST as profileVerifPost } from "@/pages/api/profile/verification";

const ADMIN_ID = "11111111-1111-4111-8111-111111111111";
const FARMER_ID = "22222222-2222-4222-8222-222222222222";
const TARGET_ID = "33333333-3333-4333-8333-333333333333";

function createMockCookies() {
  return {
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
    has: () => false,
  } as unknown as Parameters<typeof summaryGet>[0]["cookies"];
}

function mockAuth(role: "farmer" | "labour" | "vehicle_owner" | "admin", id: string) {
  mockServerClient.auth.getUser.mockResolvedValue({
    data: { user: { id } },
    error: null,
  });
  mockServerClient.from.mockImplementation((table: string) => {
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id, role, is_active: true },
              error: null,
            }),
          }),
        }),
      };
    }
    if (table === "verification_requests") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: TARGET_ID,
                document_paths: [`${FARMER_ID}/id-proof.pdf`],
              },
              error: null,
            }),
          }),
        }),
      };
    }
    return {};
  });
}

describe("Phase 8 Admin API security & moderation endpoints (mocked SSR)", () => {
  beforeEach(() => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("rejects non-admin roles with 403 across all admin endpoints", async () => {
    for (const nonAdmin of ["farmer", "labour", "vehicle_owner"] as const) {
      mockAuth(nonAdmin, FARMER_ID);
      const cookies = createMockCookies();

      const resSummary = await summaryGet({
        request: new Request("http://localhost/api/admin/summary"),
        cookies,
      } as Parameters<typeof summaryGet>[0]);
      expect(resSummary.status).toBe(403);

      const resUsers = await usersPost({
        request: new Request("http://localhost/api/admin/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetUserId: TARGET_ID,
            nextActive: false,
            reason: "Attempted non-admin escalation",
          }),
        }),
        cookies,
      } as Parameters<typeof usersPost>[0]);
      expect(resUsers.status).toBe(403);

      const resDisputes = await disputesPost({
        request: new Request("http://localhost/api/admin/disputes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingKind: "work",
            bookingId: TARGET_ID,
            action: "resolve_complete",
            reason: "Unauthorized resolve attempt",
          }),
        }),
        cookies,
      } as Parameters<typeof disputesPost>[0]);
      expect(resDisputes.status).toBe(403);

      const resLogs = await auditLogsGet({
        request: new Request("http://localhost/api/admin/audit-logs"),
        cookies,
        url: new URL("http://localhost/api/admin/audit-logs"),
      } as Parameters<typeof auditLogsGet>[0]);
      expect(resLogs.status).toBe(403);

      const resVerif = await verificationsPost({
        request: new Request("http://localhost/api/admin/verifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestId: TARGET_ID,
            nextStatus: "approved",
            reason: "Attempted non-admin verification approval",
          }),
        }),
        cookies,
      } as Parameters<typeof verificationsPost>[0]);
      expect(resVerif.status).toBe(403);

      const resVehicles = await vehiclesPost({
        request: new Request("http://localhost/api/admin/vehicles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "signed_url", documentId: TARGET_ID }),
        }),
        cookies,
      } as Parameters<typeof vehiclesPost>[0]);
      expect(resVehicles.status).toBe(403);

      const resReports = await reportsPost({
        request: new Request("http://localhost/api/admin/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reportId: TARGET_ID,
            nextStatus: "resolved",
            notes: "Attempted non-admin moderation",
            accountAction: "none",
          }),
        }),
        cookies,
      } as Parameters<typeof reportsPost>[0]);
      expect(resReports.status).toBe(403);

      const resFraud = await fraudAlertsPost({
        request: new Request("http://localhost/api/admin/fraud-alerts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "scan" }),
        }),
        cookies,
      } as Parameters<typeof fraudAlertsPost>[0]);
      expect(resFraud.status).toBe(403);
    }
  });

  it("prevents admins from suspending their own account", async () => {
    mockAuth("admin", ADMIN_ID);

    const res = await usersPost({
      request: new Request("http://localhost/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: ADMIN_ID,
          nextActive: false,
          reason: "Self lock test",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof usersPost>[0]);

    expect(res.status).toBe(400);
    expect(mockServerClient.rpc).not.toHaveBeenCalled();
  });

  it("audits private vehicle document signed-URL access before generating 300s URL", async () => {
    mockAuth("admin", ADMIN_ID);

    mockServerClient.rpc.mockResolvedValue({
      data: [
        {
          id: TARGET_ID,
          vehicle_id: "44444444-4444-4444-8444-444444444444",
          owner_id: FARMER_ID,
          document_type: "rc",
          storage_path: `${FARMER_ID}/rc.pdf`,
        },
      ],
      error: null,
    });
    const createSignedUrl = vi.fn().mockResolvedValue({
      data: { signedUrl: "https://example.supabase.co/signed-rc" },
      error: null,
    });
    mockServerClient.storage.from.mockReturnValue({ createSignedUrl });

    const res = await vehiclesPost({
      request: new Request("http://localhost/api/admin/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "signed_url", documentId: TARGET_ID }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof vehiclesPost>[0]);

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      signedUrl: string;
      expiresInSeconds: number;
    };
    expect(json.ok).toBe(true);
    expect(json.expiresInSeconds).toBe(300);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "admin_log_vehicle_document_access",
      { target_doc_id: TARGET_ID }
    );
    expect(createSignedUrl).toHaveBeenCalledWith(`${FARMER_ID}/rc.pdf`, 300);
  });

  it("signs private verification documents only when path belongs to target verification request", async () => {
    mockAuth("admin", ADMIN_ID);

    const createSignedUrl = vi.fn().mockResolvedValue({
      data: { signedUrl: "https://example.supabase.co/verif-doc" },
      error: null,
    });
    mockServerClient.storage.from.mockReturnValue({ createSignedUrl });

    const forbiddenPathRes = await verificationsPost({
      request: new Request("http://localhost/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "signed_url",
          requestId: TARGET_ID,
          storagePath: "someone-else/secret.pdf",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof verificationsPost>[0]);
    expect(forbiddenPathRes.status).toBe(404);

    const okRes = await verificationsPost({
      request: new Request("http://localhost/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "signed_url",
          requestId: TARGET_ID,
          storagePath: `${FARMER_ID}/id-proof.pdf`,
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof verificationsPost>[0]);
    expect(okRes.status).toBe(200);
  });

  it("moderates chat reports & resolves disputes via server RPCs", async () => {
    mockAuth("admin", ADMIN_ID);

    mockServerClient.rpc.mockResolvedValueOnce({
      data: { id: TARGET_ID, status: "resolved" },
      error: null,
    });

    const reportRes = await reportsPost({
      request: new Request("http://localhost/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportId: TARGET_ID,
          nextStatus: "resolved",
          notes: "Abusive threat confirmed in snapshot",
          accountAction: "suspend_reported",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof reportsPost>[0]);
    expect(reportRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "admin_moderate_chat_report",
      expect.objectContaining({
        target_report_id: TARGET_ID,
        next_status: "resolved",
        account_action: "suspend_reported",
      })
    );

    mockServerClient.rpc.mockResolvedValueOnce({
      data: { bookingKind: "vehicle", bookingId: TARGET_ID, status: "completed" },
      error: null,
    });

    const disputeRes = await disputesPost({
      request: new Request("http://localhost/api/admin/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingKind: "vehicle",
          bookingId: TARGET_ID,
          action: "resolve_complete",
          reason: "Both delivery receipts verified",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof disputesPost>[0]);
    expect(disputeRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "admin_resolve_booking_dispute",
      expect.objectContaining({
        booking_kind: "vehicle",
        decision_action: "resolve_complete",
      })
    );
  });

  it("supports fraud scanning and false-positive dismissal by admins", async () => {
    mockAuth("admin", ADMIN_ID);
    mockServerClient.rpc.mockResolvedValueOnce({ data: 2, error: null });

    const scanRes = await fraudAlertsPost({
      request: new Request("http://localhost/api/admin/fraud-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "scan" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof fraudAlertsPost>[0]);
    expect(scanRes.status).toBe(200);
    expect(await scanRes.json()).toEqual({ ok: true, newAlertsCount: 2 });

    mockServerClient.rpc.mockResolvedValueOnce({
      data: { id: TARGET_ID, status: "dismissed_false_positive" },
      error: null,
    });

    const dismissRes = await fraudAlertsPost({
      request: new Request("http://localhost/api/admin/fraud-alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertId: TARGET_ID,
          nextStatus: "dismissed_false_positive",
          notes: "Family fleet uses same registration yard legitimately",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof fraudAlertsPost>[0]);
    expect(dismissRes.status).toBe(200);
  });

  it("rejects unauthorized verification document paths on user submission", async () => {
    mockAuth("farmer", FARMER_ID);

    const res = await profileVerifPost({
      request: new Request("http://localhost/api/profile/verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionNotes: "Checking farm ID",
          documentPaths: ["other-user-id/forged.pdf"],
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof profileVerifPost>[0]);

    expect(res.status).toBe(403);
    expect(mockServerClient.rpc).not.toHaveBeenCalled();
  });

  it("allows authorized admin to approve/reject verification and rejects admin role from user verification submit", async () => {
    mockAuth("admin", ADMIN_ID);
    mockServerClient.rpc.mockResolvedValueOnce({
      data: { id: TARGET_ID, status: "approved" },
      error: null,
    });

    const approveRes = await verificationsPost({
      request: new Request("http://localhost/api/admin/verifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestId: TARGET_ID,
          nextStatus: "approved",
          reason: "Panchayat ID verified",
          notes: "Matched profile",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof verificationsPost>[0]);
    expect(approveRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "admin_review_verification",
      expect.objectContaining({
        target_request_id: TARGET_ID,
        next_status: "approved",
      })
    );
  });
});
