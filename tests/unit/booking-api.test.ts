// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockServerClient } = vi.hoisted(() => ({
  mockServerClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    createSupabaseServerClient: () => mockServerClient,
  };
});

import { GET as bookingsGet, POST as bookingsPost } from "@/pages/api/bookings/index";
import { GET as bookingDetailGet } from "@/pages/api/bookings/[id]/index";
import { POST as bookingActionPost } from "@/pages/api/bookings/[id]/action";
import {
  GET as notificationsGet,
  POST as notificationsPost,
} from "@/pages/api/notifications/index";

function createMockCookies() {
  return {
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
    has: () => false,
  } as unknown as Parameters<typeof bookingsGet>[0]["cookies"];
}

function mockAuthenticatedUser(
  role: "farmer" | "labour" | "vehicle_owner" | "admin",
  id: string
) {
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
    if (table === "booking_events") {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        }),
      };
    }
    if (table === "notifications") {
      const chain = {
        order: () => chain,
        limit: async () => ({
          data: [
            {
              id: "n-1",
              recipient_id: id,
              actor_id: "farmer-1",
              booking_id: "bk-1",
              work_post_id: "post-1",
              event_type: "booking_created",
              title: "New booking awaiting confirmation",
              body: "Confirm or decline booking.",
              dedupe_key: "booking:bk-1:created:v1",
              read_at: null,
              created_at: "2026-12-29T10:00:00Z",
            },
          ],
          error: null,
        }),
        is: () => chain,
      };
      return {
        select: () => ({
          eq: () => chain,
        }),
      };
    }
    return {};
  });
}

describe("Phase 5 Booking & Notification APIs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("creates booking from accepted application, blocks unaccepted/wrong-post, and prevents duplicate 409", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    // Non-farmer cannot create bookings
    mockAuthenticatedUser("labour", "labour-1");
    const labourAttempt = await bookingsPost({
      request: new Request("http://localhost:4321/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: "app-1", workerCount: 1 }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof bookingsPost>[0]);
    expect(labourAttempt.status).toBe(403);

    // Farmer creates booking validly
    mockAuthenticatedUser("farmer", "farmer-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: {
        id: "bk-1",
        application_id: "app-1",
        work_post_id: "post-1",
        farmer_id: "farmer-1",
        labour_id: "labour-1",
        status: "pending_confirmation",
      },
      error: null,
    });

    const createdRes = await bookingsPost({
      request: new Request("http://localhost:4321/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: "app-1",
          workPostId: "post-1",
          workerCount: 2,
          agreedTerms: "Meals provided; 7 AM start",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof bookingsPost>[0]);
    expect(createdRes.status).toBe(201);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "create_booking_from_application",
      expect.objectContaining({
        target_application_id: "app-1",
        target_work_post_id: "post-1",
        agreed_worker_count: 2,
      })
    );

    // Duplicate booking prevented -> 409 Conflict
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: "23505", message: "Booking already exists for this application" },
    });
    const dupRes = await bookingsPost({
      request: new Request("http://localhost:4321/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: "app-1" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof bookingsPost>[0]);
    expect(dupRes.status).toBe(409);

    // Invalid unaccepted / wrong post -> 400 Bad Request
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "22023",
        message: "Only accepted applications can be converted into a booking",
      },
    });
    const badAppRes = await bookingsPost({
      request: new Request("http://localhost:4321/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: "app-pending" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof bookingsPost>[0]);
    expect(badAppRes.status).toBe(400);
  });

  it("enforces participant-only access and masks private phone before confirmation", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    // Unrelated user rejected with 403
    mockAuthenticatedUser("farmer", "farmer-unrelated");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "42501",
        message: "Unauthorized: booking access restricted to participants",
      },
    });

    const forbiddenRes = await bookingDetailGet({
      params: { id: "bk-1" },
      request: new Request("http://localhost:4321/api/bookings/bk-1"),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof bookingDetailGet>[0]);
    expect(forbiddenRes.status).toBe(403);

    // Participant views pending_confirmation booking -> phone and exact coords stripped by defense-in-depth sanitizer
    mockAuthenticatedUser("labour", "labour-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: [
        {
          id: "bk-1",
          work_post_id: "post-1",
          application_id: "app-1",
          farmer_id: "farmer-1",
          labour_id: "labour-1",
          status: "pending_confirmation",
          scheduled_start_date: "2027-02-10",
          agreed_wage_type: "daily",
          agreed_wage_amount: 750,
          worker_count: 1,
          agreed_duration_value: 3,
          agreed_duration_unit: "days",
          agreed_terms: "Meals provided",
          notes: null,
          farmer_confirmed_at: "2026-12-29T10:00:00Z",
          labour_confirmed_at: null,
          confirmed_at: null,
          started_at: null,
          completed_at: null,
          cancelled_at: null,
          cancellation_reason: "Should be masked when not cancelled",
          cancelled_by: null,
          disputed_at: null,
          dispute_reason: null,
          disputed_by: null,
          status_version: 1,
          created_at: "2026-12-29T10:00:00Z",
          updated_at: "2026-12-29T10:00:00Z",
          post_title: "Paddy Harvest",
          post_description: "Harvesting work",
          post_category: "harvesting",
          post_state: "Karnataka",
          post_district: "Mandya",
          post_taluk: "Maddur",
          post_village: "Koppa",
          post_location_label: null,
          approx_latitude: 12.52,
          approx_longitude: 76.89,
          exact_latitude: 12.521899,
          exact_longitude: 76.895199,
          location_is_exact: true,
          counterpart_id: "farmer-1",
          counterpart_name: "Ramesh Gowda",
          counterpart_role: "farmer",
          counterpart_verified: true,
          counterpart_district: "Mandya",
          counterpart_taluk: "Maddur",
          counterpart_village: "Koppa",
          counterpart_phone: "+919999999999",
          counterpart_skills: [],
          counterpart_experience_years: null,
        },
      ],
      error: null,
    });

    const okDetail = await bookingDetailGet({
      params: { id: "bk-1" },
      request: new Request("http://localhost:4321/api/bookings/bk-1"),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof bookingDetailGet>[0]);
    expect(okDetail.status).toBe(200);
    const json = (await okDetail.json()) as {
      detail: {
        counterpart_phone: string | null;
        exact_latitude: number | null;
        cancellation_reason: string | null;
      };
    };
    expect(json.detail.counterpart_phone).toBeNull();
    expect(json.detail.exact_latitude).toBeNull();
    expect(json.detail.cancellation_reason).toBeNull();
  });

  it("handles booking actions, mandatory cancellation reasons, and concurrent 409 conflicts safely", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthenticatedUser("labour", "labour-1");

    // Missing cancellation reason rejected at validation layer (400)
    const missingReasonRes = await bookingActionPost({
      params: { id: "bk-1" },
      request: new Request("http://localhost:4321/api/bookings/bk-1/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel", reason: "no" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof bookingActionPost>[0]);
    expect(missingReasonRes.status).toBe(400);

    // Concurrent booking modification returns 409 without leaking raw Postgres errors
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "40001",
        message: "Conflict: booking status changed concurrently to cancelled",
      },
    });
    const conflictRes = await bookingActionPost({
      params: { id: "bk-1" },
      request: new Request("http://localhost:4321/api/bookings/bk-1/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          expectedStatus: "pending_confirmation",
        }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof bookingActionPost>[0]);
    expect(conflictRes.status).toBe(409);

    // Valid transition executes via RPC cleanly
    mockServerClient.rpc.mockResolvedValueOnce({
      data: { id: "bk-1", status: "confirmed", status_version: 2 },
      error: null,
    });
    const confirmRes = await bookingActionPost({
      params: { id: "bk-1" },
      request: new Request("http://localhost:4321/api/bookings/bk-1/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm",
          expectedStatus: "pending_confirmation",
        }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof bookingActionPost>[0]);
    expect(confirmRes.status).toBe(200);
    const confirmJson = (await confirmRes.json()) as {
      ok: boolean;
      booking: { status: string };
    };
    expect(confirmJson.booking.status).toBe("confirmed");
  });

  it("lists bookings by filter bucket and reads/marks notifications cleanly", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthenticatedUser("farmer", "farmer-1");
    mockServerClient.rpc.mockResolvedValueOnce({ data: [], error: null });

    const url = new URL("http://localhost:4321/api/bookings?filter=upcoming");
    const listRes = await bookingsGet({
      request: new Request(url),
      cookies: createMockCookies(),
      url,
    } as Parameters<typeof bookingsGet>[0]);
    expect(listRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith("get_my_bookings", {
      filter_bucket: "upcoming",
    });

    const notifUrl = new URL("http://localhost:4321/api/notifications");
    const notifGetRes = await notificationsGet({
      request: new Request(notifUrl),
      cookies: createMockCookies(),
      url: notifUrl,
    } as Parameters<typeof notificationsGet>[0]);
    expect(notifGetRes.status).toBe(200);
    const notifJson = (await notifGetRes.json()) as {
      unreadCount: number;
      notifications: { dedupe_key: string }[];
    };
    expect(notifJson.unreadCount).toBe(1);
    expect(notifJson.notifications[0].dedupe_key).toBe("booking:bk-1:created:v1");

    mockServerClient.rpc.mockResolvedValueOnce({ data: 1, error: null });
    const markReadRes = await notificationsPost({
      request: new Request("http://localhost:4321/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: "n-1" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof notificationsPost>[0]);
    expect(markReadRes.status).toBe(200);
  });
});
