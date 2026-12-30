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

import { POST as vehiclesPost } from "@/pages/api/vehicles/index";
import { PATCH as vehiclePatch } from "@/pages/api/vehicles/[id]";
import { GET as vehiclesDiscoverGet } from "@/pages/api/vehicles/discover";
import {
  GET as privateDocsGet,
  POST as privateDocsPost,
} from "@/pages/api/vehicles/documents";
import { POST as vehicleBookingCreatePost } from "@/pages/api/vehicle-bookings/index";
import { GET as vehicleBookingDetailGet } from "@/pages/api/vehicle-bookings/[id]/index";
import { POST as vehicleBookingActionPost } from "@/pages/api/vehicle-bookings/[id]/action";
import { POST as chatOpenPost } from "@/pages/api/chat/index";

function createMockCookies() {
  return {
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
    has: () => false,
  } as unknown as Parameters<typeof vehiclesPost>[0]["cookies"];
}

function mockAuth(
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
              data: { id, role, is_active: true, latitude: 12.52, longitude: 76.89 },
              error: null,
            }),
          }),
        }),
      };
    }
    if (table === "vehicle_booking_events") {
      return {
        select: () => ({
          eq: () => ({
            order: async () => ({ data: [], error: null }),
          }),
        }),
      };
    }
    return {};
  });
}

describe("Phase 7 Vehicle Marketplace, Rental Bookings & Chat APIs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("enforces vehicle-owner-only listing management and protects private registration docs", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    // Farmer forbidden from creating listings or reading private docs
    mockAuth("farmer", "farmer-1");
    const farmerCreate = await vehiclesPost({
      request: new Request("http://localhost:4321/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: "tractor",
          title: "Farm Tractor",
          brand: "Mahindra",
          model: "575 DI",
          description: "45 HP tractor with rotavator",
          manufacturingYear: 2022,
          rentalRateAmount: 800,
          rentalRateUnit: "per_hour",
          latitude: 12.52,
          longitude: 76.89,
          listingStatus: "active",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof vehiclesPost>[0]);
    expect(farmerCreate.status).toBe(403);

    const docUrl = new URL("http://localhost:4321/api/vehicles/documents?vehicleId=veh-1");
    const farmerReadDocs = await privateDocsGet({
      request: new Request(docUrl),
      cookies: createMockCookies(),
      url: docUrl,
    } as Parameters<typeof privateDocsGet>[0]);
    expect(farmerReadDocs.status).toBe(403);

    // Owner cannot patch another owner's vehicle listing (403)
    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "owner-2" } },
      error: null,
    });
    mockServerClient.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "owner-2", role: "vehicle_owner", is_active: true },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "vehicles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "veh-1", owner_id: "owner-1", listing_status: "active" },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    });

    const otherOwnerPatch = await vehiclePatch({
      params: { id: "veh-1" },
      request: new Request("http://localhost:4321/api/vehicles/veh-1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quickState: true, listingStatus: "paused" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof vehiclePatch>[0]);
    expect(otherOwnerPatch.status).toBe(403);

    // Rejects spoofed PDF upload for private documents
    const spoofForm = new FormData();
    spoofForm.append("vehicleId", "veh-1");
    spoofForm.append("documentType", "rc");
    spoofForm.append(
      "document",
      new File([new TextEncoder().encode("<html>bad</html>")], "rc.pdf", {
        type: "application/pdf",
      })
    );
    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "owner-1" } },
      error: null,
    });
    mockServerClient.from.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "owner-1", role: "vehicle_owner", is_active: true },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "vehicles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: "veh-1", owner_id: "owner-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    });

    const badDocRes = await privateDocsPost({
      request: new Request("http://localhost:4321/api/vehicles/documents", {
        method: "POST",
        body: spoofForm,
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof privateDocsPost>[0]);
    expect(badDocRes.status).toBe(400);
  });

  it("enforces farmer vehicle discovery spatial filters & privacy masking", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuth("farmer", "farmer-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: [
        {
          id: "veh-1",
          owner_id: "owner-1",
          owner_name: "Manjunath Gowda",
          owner_verified: true,
          business_name: "Gowda Agri Fleet",
          category: "tractor",
          title: "John Deere 5050D",
          brand: "John Deere",
          model: "5050D",
          description: "50 HP tractor",
          manufacturing_year: 2023,
          capacity_specs: "50 HP",
          rental_rate_amount: 950,
          rental_rate_unit: "per_hour",
          minimum_rental_hours: 3,
          includes_operator: true,
          includes_fuel: false,
          availability_status: "available",
          listing_status: "active",
          registration_verified: true,
          state: "Karnataka",
          district: "Mandya",
          taluk: "Maddur",
          village: "Koppa",
          location_label: "Koppa Area",
          approx_latitude: 12.705,
          approx_longitude: 76.98,
          approx_distance_km: 6.5,
          photo_paths: ["owner-1/veh-1.jpg"],
          total_count: 1,
        },
      ],
      error: null,
    });
    mockServerClient.storage.from.mockReturnValue({
      createSignedUrl: async (path: string) => ({
        data: { signedUrl: `https://signed.example.com/${path}` },
        error: null,
      }),
    });

    const url = new URL(
      "http://localhost:4321/api/vehicles/discover?centerLat=12.6&centerLng=76.9&radiusKm=25&categories=tractor&priceUnit=per_hour"
    );
    const res = await vehiclesDiscoverGet({
      request: new Request(url),
      cookies: createMockCookies(),
      url,
    } as Parameters<typeof vehiclesDiscoverGet>[0]);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      results: Record<string, unknown>[];
    };
    expect(json.results[0].approxLatitude).toBe(12.705);
    expect(json.results[0].thumbnailUrl).toContain("owner-1/veh-1.jpg");
    expect(json.results[0].registration_number).toBeUndefined();
  });

  it("handles rental booking creation, overlap prevention 409, concurrent transitions 409, participant access, and vehicle chat", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuth("farmer", "farmer-1");
    // Valid creation
    mockServerClient.rpc.mockResolvedValueOnce({
      data: { id: "vb-1", vehicle_id: "veh-1", status: "pending" },
      error: null,
    });
    const okReq = await vehicleBookingCreatePost({
      request: new Request("http://localhost:4321/api/vehicle-bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId: "veh-1",
          startAt: "2027-02-10T08:00:00Z",
          endAt: "2027-02-10T14:00:00Z",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof vehicleBookingCreatePost>[0]);
    expect(okReq.status).toBe(201);

    // Overlapping window rejected -> 409 Conflict
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "23P01",
        message: "Overlap conflict: vehicle is already booked during this time window",
      },
    });
    const overlapRes = await vehicleBookingCreatePost({
      request: new Request("http://localhost:4321/api/vehicle-bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId: "veh-1",
          startAt: "2027-02-10T10:00:00Z",
          endAt: "2027-02-10T16:00:00Z",
        }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof vehicleBookingCreatePost>[0]);
    expect(overlapRes.status).toBe(409);

    // Concurrent status conflict -> 409 Conflict
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "40001",
        message: "Conflict: booking status changed concurrently",
      },
    });
    const concurrentAction = await vehicleBookingActionPost({
      params: { id: "vb-1" },
      request: new Request("http://localhost:4321/api/vehicle-bookings/vb-1/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm", expectedStatus: "accepted" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof vehicleBookingActionPost>[0]);
    expect(concurrentAction.status).toBe(409);

    // Unrelated user denied booking detail access -> 403
    mockAuth("farmer", "unrelated-farmer");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "42501",
        message: "Unauthorized: vehicle booking access restricted to participants",
      },
    });
    const detailForbidden = await vehicleBookingDetailGet({
      params: { id: "vb-1" },
      request: new Request("http://localhost:4321/api/vehicle-bookings/vb-1"),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof vehicleBookingDetailGet>[0]);
    expect(detailForbidden.status).toBe(403);

    // Vehicle booking chat opening via polymorphic /api/chat
    mockAuth("vehicle_owner", "owner-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: {
        id: "conv-v1",
        booking_type: "vehicle",
        vehicle_booking_id: "vb-1",
        farmer_id: "farmer-1",
        vehicle_owner_id: "owner-1",
      },
      error: null,
    });
    const chatRes = await chatOpenPost({
      request: new Request("http://localhost:4321/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: "vb-1", bookingType: "vehicle" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof chatOpenPost>[0]);
    expect(chatRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "get_or_create_vehicle_booking_conversation",
      { target_vehicle_booking_id: "vb-1" }
    );
  });
});
