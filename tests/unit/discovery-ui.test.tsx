import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import LabourDiscoveryWorkspace from "@/components/discovery/LabourDiscoveryWorkspace";
import type { PublicLabourSearchResult } from "@/services/discovery";

function mockWorker(
  overrides: Partial<PublicLabourSearchResult> = {}
): PublicLabourSearchResult {
  return {
    userId: "labour-1",
    fullName: "Ravi Kumar",
    state: "Karnataka",
    district: "Mandya",
    taluk: "Mandya",
    village: "Shivalli",
    serviceRadiusKm: 20,
    roleVerified: false,
    approxLatitude: 12.585,
    approxLongitude: 76.865,
    approxDistanceKm: 7.5,
    locationPrecision: "approximate",
    workCategories: ["harvesting", "ploughing"],
    skills: ["Paddy harvesting"],
    experienceYears: 5,
    availabilityStatus: "available",
    availableDays: ["Mon", "Tue"],
    preferredWorkLocations: ["Mandya"],
    expectedWageAmount: 650,
    expectedWageUnit: "per_day",
    workDescription: "Experienced paddy harvest worker",
    ...overrides,
  };
}

describe("Phase 3 LabourDiscoveryWorkspace UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads nearby labour around farmer default location, applies filters, and displays privacy notice", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          results: [
            mockWorker({ userId: "l-1", fullName: "Ravi Kumar", roleVerified: false, approxDistanceKm: 4.5 }),
            mockWorker({ userId: "l-2", fullName: "Suresh Gowda", roleVerified: true, approxDistanceKm: 11.5 }),
          ],
          totalCount: 2,
          page: 1,
          pageSize: 12,
          totalPages: 1,
        }),
        { status: 200 }
      )
    );

    render(
      <LabourDiscoveryWorkspace
        supabaseConfigured={true}
        farmerLocation={{
          latitude: 12.5218,
          longitude: 76.8951,
          label: "Mandya Town, Mandya, Karnataka",
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Ravi Kumar")).toBeInTheDocument();
      expect(screen.getByText("Suresh Gowda")).toBeInTheDocument();
    });

    expect(screen.getByText(/Privacy protection active/i)).toBeInTheDocument();
    expect(screen.getByText("~4.5 km away (approx.)")).toBeInTheDocument();
    expect(screen.getByText("Pending Verification")).toBeInTheDocument();
    expect(screen.getByText("Verified Account")).toBeInTheDocument();

    // Radius 50 km + Harvesting filter + Verified only
    fireEvent.click(screen.getByRole("button", { name: "50 km" }));
    fireEvent.click(screen.getByRole("button", { name: "Harvesting" }));
    fireEvent.click(screen.getByLabelText(/Verified profiles only/i));

    await waitFor(() => {
      const lastCallUrl = String(
        fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] ?? ""
      );
      expect(lastCallUrl).toContain("radiusKm=50");
      expect(lastCallUrl).toContain("workCategories=harvesting");
      expect(lastCallUrl).toContain("verifiedOnly=true");
    });
  });

  it("supports custom location search dialog (Village B) and resetting back to farmer location", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          results: [],
          totalCount: 0,
          page: 1,
          pageSize: 12,
          totalPages: 0,
        }),
        { status: 200 }
      )
    );

    render(
      <LabourDiscoveryWorkspace
        supabaseConfigured={true}
        farmerLocation={{
          latitude: 12.5218,
          longitude: 76.8951,
          label: "Mandya Town, Mandya, Karnataka",
        }}
      />
    );

    await waitFor(() => {
      expect(
        screen.getAllByText(/No matching labour profiles in this radius/i).length
      ).toBeGreaterThan(0);
    });

    fireEvent.click(
      screen.getByRole("button", { name: /Change Search Location/i })
    );

    const dialog = screen.getByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText(/^District$/i), {
      target: { value: "Mysuru" },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Taluk$/i), {
      target: { value: "Nanjangud" },
    });
    fireEvent.change(within(dialog).getByLabelText(/^Village$/i), {
      target: { value: "Hullahalli" },
    });

    fireEvent.click(within(dialog).getByRole("button", { name: /100 km/i }));
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Search This Location/i })
    );

    await waitFor(() => {
      expect(screen.getByText("Custom Search Location")).toBeInTheDocument();
      expect(
        screen.getByText(/Hullahalli, Nanjangud, Mysuru, Karnataka/i)
      ).toBeInTheDocument();
    });

    const latestUrl = String(
      fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] ?? ""
    );
    expect(latestUrl).toContain("centerLat=12.0942");
    expect(latestUrl).toContain("centerLng=76.5653");
    expect(latestUrl).toContain("radiusKm=100");

    // Reset back to farmer's saved profile location
    fireEvent.click(screen.getByRole("button", { name: /Reset to My Location/i }));
    await waitFor(() => {
      expect(
        screen.getByText("Your Saved Profile Location")
      ).toBeInTheDocument();
    });
  });

  it("handles pagination, map/list view toggling, and Kannada localization", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          results: [mockWorker()],
          totalCount: 18,
          page: 1,
          pageSize: 12,
          totalPages: 2,
        }),
        { status: 200 }
      )
    );

    render(
      <LabourDiscoveryWorkspace
        supabaseConfigured={true}
        farmerLocation={{
          latitude: 12.5218,
          longitude: 76.8951,
          label: "Mandya Town, Mandya, Karnataka",
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Page 1 / 2")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Next$/i }));
    await waitFor(() => {
      const latestUrl = String(
        fetchMock.mock.calls[fetchMock.mock.calls.length - 1]?.[0] ?? ""
      );
      expect(latestUrl).toContain("page=2");
    });

    // Switch to Map only, then List only
    fireEvent.click(screen.getByRole("button", { name: /^Map$/i }));
    expect(screen.queryByText("Page 2 / 2")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^List$/i }));
    expect(screen.getByText("Ravi Kumar")).toBeInTheDocument();

    // Switch to Kannada
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ಹತ್ತಿರದ ಕೃಷಿ ಕಾರ್ಮಿಕರನ್ನು ಹುಡುಕಿ")).toBeInTheDocument();
  });

  it("prompts farmer cleanly when no profile location is saved and avoids fake results when unconfigured", () => {
    render(
      <LabourDiscoveryWorkspace
        supabaseConfigured={false}
        farmerLocation={{
          latitude: null,
          longitude: null,
          label: "",
        }}
      />
    );

    expect(screen.getByText(/Supabase Credentials Required/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Set a search center to discover nearby labour/i)
    ).toBeInTheDocument();
  });
});
