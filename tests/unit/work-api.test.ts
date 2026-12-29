// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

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

import { POST as workPostsPost } from "@/pages/api/work-posts/index";
import {
  PATCH as workPostPatch,
  DELETE as workPostDelete,
} from "@/pages/api/work-posts/[id]";
import { GET as workDiscoverGet } from "@/pages/api/work-posts/discover";
import { POST as applyPost } from "@/pages/api/work-posts/[id]/apply";
import { POST as decisionPost } from "@/pages/api/applications/[id]/decision";
import { POST as bookPost } from "@/pages/api/applications/[id]/book";
import { POST as workImagePost } from "@/pages/api/work-posts/images";

function createMockCookies() {
  return {
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
    has: () => false,
  } as unknown as Parameters<typeof workPostsPost>[0]["cookies"];
}

function mockAuthenticatedProfile(role: "farmer" | "labour" | "vehicle_owner", id = "user-1") {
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
              data: {
                id,
                role,
                is_active: true,
                latitude: 12.5218,
                longitude: 76.8951,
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

describe("Phase 4 Work Post & Application APIs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("forbids non-farmers from creating work posts and allows farmers", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthenticatedProfile("labour", "labour-1");
    const body = JSON.stringify({
      title: "Paddy Harvest",
      description: "Need 4 workers for paddy harvest in Mandya.",
      workCategory: "harvesting",
      requiredWorkers: 4,
      startDate: "2027-02-01",
      expectedDurationValue: 3,
      expectedDurationUnit: "days",
      wageType: "daily",
      wageAmount: 700,
      latitude: 12.5218,
      longitude: 76.8951,
      status: "published",
    });

    const labourRes = await workPostsPost({
      request: new Request("http://localhost:4321/api/work-posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof workPostsPost>[0]);
    expect(labourRes.status).toBe(403);

    // Farmer creation succeeds and derives farmer_id from session
    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "farmer-1" } },
      error: null,
    });
    const insertMock = vi.fn().mockReturnValue({
      select: () => ({
        single: async () => ({
          data: { id: "post-1", farmer_id: "farmer-1", status: "published" },
          error: null,
        }),
      }),
    });
    mockServerClient.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "farmer-1", role: "farmer", is_active: true },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "work_posts") {
        return { insert: insertMock };
      }
      return {};
    });

    const farmerRes = await workPostsPost({
      request: new Request("http://localhost:4321/api/work-posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof workPostsPost>[0]);

    expect(farmerRes.status).toBe(201);
    expect(insertMock).toHaveBeenCalledWith(
      expect.objectContaining({ farmer_id: "farmer-1" })
    );
  });

  it("enforces ownership and prevents reducing requiredWorkers below accepted count", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "farmer-1" } },
      error: null,
    });
    mockServerClient.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "farmer-1", role: "farmer", is_active: true },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "work_posts") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "post-1",
                  farmer_id: "farmer-1",
                  status: "published",
                  accepted_workers_count: 3,
                  required_workers: 4,
                },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await workPostPatch({
      params: { id: "post-1" },
      request: new Request("http://localhost:4321/api/work-posts/post-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Updated Work",
          description: "Updated detailed description for harvesting.",
          workCategory: "harvesting",
          requiredWorkers: 2,
          startDate: "2027-02-01",
          expectedDurationValue: 3,
          expectedDurationUnit: "days",
          wageType: "daily",
          wageAmount: 700,
          latitude: 12.52,
          longitude: 76.89,
          status: "published",
        }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof workPostPatch>[0]);

    expect(res.status).toBe(400);

    // Prevent deleting non-draft posts
    const delRes = await workPostDelete({
      params: { id: "post-1" },
      request: new Request("http://localhost:4321/api/work-posts/post-1", {
        method: "DELETE",
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof workPostDelete>[0]);
    expect(delRes.status).toBe(400);
  });

  it("enforces labour-only work discovery and passes location & wage filters to RPC", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthenticatedProfile("farmer", "farmer-1");
    const forbiddenUrl = new URL("http://localhost:4321/api/work-posts/discover");
    const forbiddenRes = await workDiscoverGet({
      request: new Request(forbiddenUrl),
      cookies: createMockCookies(),
      url: forbiddenUrl,
    } as Parameters<typeof workDiscoverGet>[0]);
    expect(forbiddenRes.status).toBe(403);

    mockAuthenticatedProfile("labour", "labour-1");
    mockServerClient.rpc.mockResolvedValue({ data: [], error: null });

    const validUrl = new URL(
      "http://localhost:4321/api/work-posts/discover?centerLat=12.1199&centerLng=76.6801&radiusKm=50&workCategories=harvesting&wageType=daily"
    );
    const okRes = await workDiscoverGet({
      request: new Request(validUrl),
      cookies: createMockCookies(),
      url: validUrl,
    } as Parameters<typeof workDiscoverGet>[0]);
    expect(okRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "search_nearby_work_posts",
      expect.objectContaining({
        center_lat: 12.1199,
        center_lng: 76.6801,
        radius_km: 50,
        filter_work_categories: ["harvesting"],
        filter_wage_type: "daily",
      })
    );
  });

  it("returns 409 on duplicate applications and 409 on worker capacity overflow", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthenticatedProfile("labour", "labour-1");
    mockServerClient.rpc.mockResolvedValue({
      data: null,
      error: {
        code: "23505",
        message: "Duplicate application: you have already applied for this work post",
      },
    });

    const dupRes = await applyPost({
      params: { id: "post-1" },
      request: new Request("http://localhost:4321/api/work-posts/post-1/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverNote: "Applying again" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof applyPost>[0]);
    expect(dupRes.status).toBe(409);

    // Farmer decision hitting capacity limit -> 409 Conflict
    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "farmer-1" } },
      error: null,
    });
    mockServerClient.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "farmer-1", role: "farmer", is_active: true },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "work_applications") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { status: "pending" },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    });
    mockServerClient.rpc.mockResolvedValue({
      data: null,
      error: { code: "23514", message: "Worker capacity reached (2 / 2)" },
    });

    const capRes = await decisionPost({
      params: { id: "app-3" },
      request: new Request("http://localhost:4321/api/applications/app-3/decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus: "accepted" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof decisionPost>[0]);
    expect(capRes.status).toBe(409);

    // Booking creation from accepted application
    mockServerClient.rpc.mockResolvedValue({
      data: { id: "booking-1", status: "confirmed" },
      error: null,
    });
    const bookRes = await bookPost({
      params: { id: "app-1" },
      request: new Request("http://localhost:4321/api/applications/app-1/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: "Report at 7 AM" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof bookPost>[0]);
    expect(bookRes.status).toBe(201);
  });

  it("blocks spoofed work post images via magic-byte check", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthenticatedProfile("farmer", "farmer-1");
    const formData = new FormData();
    formData.append(
      "image",
      new File([new TextEncoder().encode("<svg>xss</svg>")], "bad.png", {
        type: "image/png",
      })
    );

    const res = await workImagePost({
      request: new Request("http://localhost:4321/api/work-posts/images", {
        method: "POST",
        body: formData,
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof workImagePost>[0]);

    expect(res.status).toBe(400);
  });
});
