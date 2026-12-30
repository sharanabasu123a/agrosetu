import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import OwnerVehicleDashboard from "@/components/vehicles/OwnerVehicleDashboard";
import VehicleDiscoveryWorkspace from "@/components/vehicles/VehicleDiscoveryWorkspace";
import VehicleBookingsDashboard from "@/components/vehicles/VehicleBookingsDashboard";
import type { VehicleBookingListItemRow, VehicleRow } from "@/types";

function buildVehicle(overrides: Partial<VehicleRow> = {}): VehicleRow {
  return {
    id: "veh-1",
    owner_id: "owner-1",
    category: "tractor",
    title: "Mahindra 575 DI Tractor",
    brand: "Mahindra",
    model: "575 DI",
    description: "47 HP tractor available with rotavator",
    manufacturing_year: 2022,
    capacity_specs: "47 HP",
    rental_rate_amount: 850,
    rental_rate_unit: "per_hour",
    minimum_rental_hours: 3,
    includes_operator: true,
    includes_fuel: false,
    availability_status: "available",
    listing_status: "active",
    registration_verified: false,
    state: "Karnataka",
    district: "Mandya",
    taluk: "Mandya",
    village: "Shivalli",
    location_label: null,
    latitude: 12.589,
    longitude: 76.867,
    service_radius_km: 25,
    share_exact_location: false,
    photo_paths: [],
    created_at: "2026-12-29T00:00:00Z",
    updated_at: "2026-12-29T00:00:00Z",
    ...overrides,
  };
}

describe("Phase 7 Vehicle Marketplace & Rental Booking UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders OwnerVehicleDashboard with listing filters, verification badge, and Kannada toggle", () => {
    const list = [
      buildVehicle({ id: "v-1", title: "Active Tractor", listing_status: "active" }),
      buildVehicle({ id: "v-2", title: "Paused Harvester", category: "harvester", listing_status: "paused" }),
    ];

    render(<OwnerVehicleDashboard initialVehicles={list} />);
    expect(screen.getByText("Active Tractor")).toBeInTheDocument();
    expect(screen.getByText("Paused Harvester")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Paused \(1\)/i }));
    expect(screen.queryByText("Active Tractor")).not.toBeInTheDocument();
    expect(screen.getByText("Paused Harvester")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ನನ್ನ ಕೃಷಿ ವಾಹನಗಳು")).toBeInTheDocument();
  });

  it("renders VehicleDiscoveryWorkspace privacy notice & category filters", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          results: [],
          totalCount: 0,
          totalPages: 0,
        }),
        { status: 200 }
      )
    );

    render(
      <VehicleDiscoveryWorkspace
        supabaseConfigured={true}
        farmerLocation={{
          latitude: 12.5218,
          longitude: 76.8951,
          label: "Mandya Town, Mandya, Karnataka",
        }}
      />
    );

    expect(
      screen.getByText(/private home coordinates and registration documents are never exposed/i)
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "JCB / Excavator" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ಹತ್ತಿರದ ಕೃಷಿ ವಾಹನಗಳನ್ನು ಹುಡುಕಿ")).toBeInTheDocument();
  });

  it("renders VehicleBookingsDashboard with confirmation modal & rejection reason validation", () => {
    const bookings: VehicleBookingListItemRow[] = [
      {
        id: "vb-1",
        vehicle_id: "veh-1",
        farmer_id: "farmer-1",
        owner_id: "owner-1",
        status: "pending",
        start_at: "2027-02-10T08:00:00Z",
        end_at: "2027-02-10T14:00:00Z",
        rental_pricing_type: "per_hour",
        agreed_rental_amount: 900,
        rental_terms_snapshot: "Mahindra 575 DI; Operator included",
        notes: null,
        accepted_at: null,
        rejected_at: null,
        rejection_reason: null,
        confirmed_at: null,
        started_at: null,
        completed_at: null,
        cancelled_at: null,
        cancellation_reason: null,
        disputed_at: null,
        dispute_reason: null,
        status_version: 1,
        created_at: "2026-12-29T00:00:00Z",
        updated_at: "2026-12-29T00:00:00Z",
        vehicle_title: "Mahindra 575 DI Tractor",
        vehicle_category: "tractor",
        vehicle_brand: "Mahindra",
        vehicle_model: "575 DI",
        vehicle_district: "Mandya",
        vehicle_taluk: "Mandya",
        vehicle_village: "Shivalli",
        counterpart_id: "farmer-1",
        counterpart_name: "Ravi Kumar",
        counterpart_role: "farmer",
        counterpart_verified: true,
        counterpart_district: "Mandya",
        counterpart_taluk: "Mandya",
        counterpart_phone: null,
      },
    ];

    render(
      <VehicleBookingsDashboard
        viewerId="owner-1"
        viewerRole="vehicle_owner"
        initialBookings={bookings}
        initialNotifications={[]}
      />
    );

    expect(screen.getByText("Mahindra 575 DI Tractor")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reject Request/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Confirm$/i }));
    expect(screen.getByText(/at least 5 characters/i)).toBeInTheDocument();
  });
});
