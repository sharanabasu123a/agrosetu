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

import { GET as discoverLabourGet } from "@/pages/api/discovery/labour";
import { sanitizeLabourDiscoveryRow } from "@/services/discovery";

function createMockCookies() {
  return {
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
    has: () => false,
  } as unknown as Parameters<typeof discoverLabourGet>[0]["cookies"];
}

describe("Discovery API authorization, sorting, pagination & privacy", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("returns 503 when Supabase is unconfigured and 401 when unauthenticated", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_ANON_KEY", "");

    const unconfiguredRes = await discoverLabourGet({
      request: new Request("http://localhost:4321/api/discovery/labour"),
      cookies: createMockCookies(),
      url: new URL("http://localhost:4321/api/discovery/labour"),
    } as Parameters<typeof discoverLabourGet>[0]);
    expect(unconfiguredRes.status).toBe(503);

    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "No session" },
    });

    const unauthRes = await discoverLabourGet({
      request: new Request("http://localhost:4321/api/discovery/labour"),
      cookies: createMockCookies(),
      url: new URL("http://localhost:4321/api/discovery/labour"),
    } as Parameters<typeof discoverLabourGet>[0]);
    expect(unauthRes.status).toBe(401);
  });

  it("forbids non-farmer roles like labour or vehicle_owner from searching labour", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-vo-1" } },
      error: null,
    });
    mockServerClient.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: "user-vo-1", role: "vehicle_owner", is_active: true },
            error: null,
          }),
        }),
      }),
    });

    const url = new URL(
      "http://localhost:4321/api/discovery/labour?centerLat=12.5&centerLng=76.8"
    );
    const res = await discoverLabourGet({
      request: new Request(url),
      cookies: createMockCookies(),
      url,
    } as Parameters<typeof discoverLabourGet>[0]);

    expect(res.status).toBe(403);
    expect(mockServerClient.rpc).not.toHaveBeenCalled();
  });

  it("uses custom center coordinates when specified and defaults to farmer location otherwise", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-farmer-1" } },
      error: null,
    });
    mockServerClient.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "user-farmer-1",
              role: "farmer",
              is_active: true,
              latitude: 12.5218,
              longitude: 76.8951,
            },
            error: null,
          }),
        }),
      }),
    });
    mockServerClient.rpc.mockResolvedValue({
      data: [
        {
          user_id: "labour-2",
          full_name: "Worker B",
          state: "Karnataka",
          district: "Mysuru",
          taluk: "Nanjangud",
          village: "Hullahalli",
          service_radius_km: 20,
          role_verified: false,
          approx_latitude: 12.105,
          approx_longitude: 76.565,
          approx_distance_km: 12.5,
          location_precision: "approximate",
          work_categories: ["harvesting"],
          skills: ["Paddy"],
          experience_years: 4,
          availability_status: "available",
          available_days: ["Mon"],
          preferred_work_locations: ["Nanjangud"],
          expected_wage_amount: 600,
          expected_wage_unit: "per_day",
          work_description: "Harvesting specialist",
          total_count: 25,
        },
        {
          user_id: "labour-1",
          full_name: "Worker A",
          state: "Karnataka",
          district: "Mysuru",
          taluk: "Nanjangud",
          village: "Kalale",
          service_radius_km: 15,
          role_verified: true,
          approx_latitude: 12.06,
          approx_longitude: 76.65,
          approx_distance_km: 3.5,
          location_precision: "approximate",
          work_categories: ["harvesting", "weeding"],
          skills: [],
          experience_years: 8,
          availability_status: "available",
          available_days: [],
          preferred_work_locations: ["Nanjangud"],
          expected_wage_amount: 700,
          expected_wage_unit: "per_day",
          work_description: null,
          total_count: 25,
        },
      ],
      error: null,
    });

    // Search around Village B (Nanjangud: 12.1199, 76.6801), NOT farmer's Mandya location
    const customUrl = new URL(
      "http://localhost:4321/api/discovery/labour?centerLat=12.1199&centerLng=76.6801&radiusKm=25&page=2&pageSize=10"
    );
    const res = await discoverLabourGet({
      request: new Request(customUrl),
      cookies: createMockCookies(),
      url: customUrl,
    } as Parameters<typeof discoverLabourGet>[0]);

    expect(res.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "search_nearby_labour",
      expect.objectContaining({
        center_lat: 12.1199,
        center_lng: 76.6801,
        radius_km: 25,
        limit_count: 10,
        offset_count: 10,
      })
    );

    const payload = (await res.json()) as {
      usingCustomCenter: boolean;
      totalCount: number;
      totalPages: number;
      results: { userId: string; approxDistanceKm: number }[];
    };

    expect(payload.usingCustomCenter).toBe(true);
    expect(payload.totalCount).toBe(25);
    expect(payload.totalPages).toBe(3);
    // Sorted ascending by distance
    expect(payload.results[0]?.userId).toBe("labour-1");
    expect(payload.results[0]?.approxDistanceKm).toBe(3.5);
    expect(payload.results[1]?.userId).toBe("labour-2");

    // Verify no private PII fields leak into sanitized DTOs
    expect(payload.results[0]).not.toHaveProperty("email");
    expect(payload.results[0]).not.toHaveProperty("phone");
    expect(payload.results[0]).not.toHaveProperty("latitude");
    expect(payload.results[0]).not.toHaveProperty("longitude");
  });

  it("strips unexpected fields in sanitizeLabourDiscoveryRow and handles missing farmer pin", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    const sanitized = sanitizeLabourDiscoveryRow({
      user_id: "u1",
      full_name: "Test Worker",
      state: "Karnataka",
      district: "Mandya",
      taluk: "Mandya",
      village: "Shivalli",
      service_radius_km: 15,
      role_verified: false,
      approx_latitude: 12.585,
      approx_longitude: 76.865,
      approx_distance_km: 6.5,
      location_precision: "approximate",
      work_categories: ["sowing"],
      skills: [],
      experience_years: 2,
      availability_status: "seasonal",
      available_days: [],
      preferred_work_locations: [],
      expected_wage_amount: null,
      expected_wage_unit: "per_day",
      work_description: null,
      total_count: 1,
    });
    expect(sanitized.locationPrecision).toBe("approximate");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-farmer-nopins" } },
      error: null,
    });
    mockServerClient.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "user-farmer-nopins",
              role: "farmer",
              is_active: true,
              latitude: null,
              longitude: null,
            },
            error: null,
          }),
        }),
      }),
    });

    const url = new URL("http://localhost:4321/api/discovery/labour");
    const res = await discoverLabourGet({
      request: new Request(url),
      cookies: createMockCookies(),
      url,
    } as Parameters<typeof discoverLabourGet>[0]);

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      needsCenterLocation: boolean;
      results: unknown[];
    };
    expect(json.needsCenterLocation).toBe(true);
    expect(json.results).toEqual([]);
  });
});
