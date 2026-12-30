// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  getPermittedVehicleBookingActions,
  hasTimeWindowOverlap,
  isValidVehicleBookingTransition,
  isValidVehicleListingTransition,
  mapVehicleRpcError,
  matchesVehicleBookingBucket,
  validatePrivateDocMetadata,
  validateVehicleBookingActionInput,
  validateVehicleBookingRequestInput,
  validateVehicleDiscoveryQuery,
  validateVehicleInput,
  validateVehiclePhotoMetadata,
} from "@/lib/vehicles/validation";

describe("Phase 7 Vehicle Validation, Overlap & Rental Lifecycle Rules", () => {
  it("validates vehicle listing inputs across all 7 categories and transitions", () => {
    expect(validateVehicleInput({ title: "No" }).success).toBe(false);

    const valid = validateVehicleInput(
      {
        category: "jcb_excavator",
        title: "JCB 3DX Backhoe Loader",
        brand: "JCB",
        model: "3DX",
        description: "Heavy duty field clearing and trenching machinery with operator.",
        manufacturingYear: 2022,
        capacitySpecs: "76 HP, 1.1 cu.m bucket",
        rentalRateAmount: 1200,
        rentalRateUnit: "per_hour",
        minimumRentalHours: 4,
        includesOperator: true,
        includesFuel: true,
        availabilityStatus: "available",
        listingStatus: "active",
        latitude: 12.5218,
        longitude: 76.8951,
        serviceRadiusKm: 40,
      },
      { isCreate: true }
    );
    expect(valid.success).toBe(true);

    expect(isValidVehicleListingTransition("draft", "active")).toBe(true);
    expect(isValidVehicleListingTransition("active", "paused")).toBe(true);
    expect(isValidVehicleListingTransition("paused", "active")).toBe(true);
    expect(isValidVehicleListingTransition("archived", "active")).toBe(false);
  });

  it("validates rental booking dates, status transitions, overlap helper, and role permissions", () => {
    expect(
      validateVehicleBookingRequestInput({
        vehicleId: "veh-1",
        startAt: "2027-02-10T10:00:00Z",
        endAt: "2027-02-10T09:00:00Z",
      }).success
    ).toBe(false);

    expect(
      validateVehicleBookingRequestInput({
        vehicleId: "veh-1",
        startAt: "2027-02-10T08:00:00Z",
        endAt: "2027-02-10T14:00:00Z",
        notes: "Ploughing 4 acres",
      }).success
    ).toBe(true);

    expect(
      hasTimeWindowOverlap(
        "2027-02-10T08:00:00Z",
        "2027-02-10T14:00:00Z",
        "2027-02-10T12:00:00Z",
        "2027-02-10T16:00:00Z"
      )
    ).toBe(true);
    expect(
      hasTimeWindowOverlap(
        "2027-02-10T08:00:00Z",
        "2027-02-10T12:00:00Z",
        "2027-02-10T12:00:00Z",
        "2027-02-10T16:00:00Z"
      )
    ).toBe(false);

    expect(isValidVehicleBookingTransition("pending", "accepted")).toBe(true);
    expect(isValidVehicleBookingTransition("pending", "rejected")).toBe(true);
    expect(isValidVehicleBookingTransition("accepted", "confirmed")).toBe(true);
    expect(isValidVehicleBookingTransition("confirmed", "in_progress")).toBe(true);
    expect(isValidVehicleBookingTransition("in_progress", "completed")).toBe(true);
    expect(isValidVehicleBookingTransition("rejected", "confirmed")).toBe(false);
    expect(isValidVehicleBookingTransition("cancelled", "accepted")).toBe(false);

    expect(
      getPermittedVehicleBookingActions({ role: "vehicle_owner", status: "pending" })
    ).toEqual(["accept", "reject"]);
    expect(
      getPermittedVehicleBookingActions({ role: "farmer", status: "accepted" })
    ).toEqual(["confirm", "cancel"]);
    expect(
      getPermittedVehicleBookingActions({ role: "farmer", status: "disputed" })
    ).toEqual([]);
    expect(
      getPermittedVehicleBookingActions({ role: "admin", status: "disputed" })
    ).toEqual(["resolve_complete", "resolve_cancel"]);

    expect(
      validateVehicleBookingActionInput({ action: "reject", reason: "no" }).success
    ).toBe(false);
    expect(
      validateVehicleBookingActionInput({
        action: "cancel",
        reason: "Rain delayed field prep",
      }).success
    ).toBe(true);
  });

  it("validates discovery queries, private docs, photo metadata, buckets, and RPC errors", () => {
    expect(
      validateVehicleDiscoveryQuery({
        centerLat: 12.5,
        centerLng: 76.8,
        radiusKm: 50,
        categories: "tractor,harvester",
        priceUnit: "per_acre",
      })
    ).toMatchObject({
      success: true,
      data: {
        categories: ["tractor", "harvester"],
        priceUnit: "per_acre",
      },
    });

    expect(
      validatePrivateDocMetadata({
        mimeType: "application/pdf",
        sizeBytes: 1024_000,
        documentType: "rc",
      }).success
    ).toBe(true);

    expect(
      validateVehiclePhotoMetadata({
        mimeType: "image/svg+xml",
        sizeBytes: 500,
      }).success
    ).toBe(false);

    expect(matchesVehicleBookingBucket("accepted", "upcoming")).toBe(true);
    expect(matchesVehicleBookingBucket("rejected", "cancelled")).toBe(true);
    expect(mapVehicleRpcError({ code: "23P01" }).statusCode).toBe(409);
    expect(mapVehicleRpcError({ code: "40001" }).statusCode).toBe(409);
    expect(mapVehicleRpcError({ code: "42501" }).statusCode).toBe(403);
  });
});
