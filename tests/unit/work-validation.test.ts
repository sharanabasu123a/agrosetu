import { describe, expect, it } from "vitest";
import {
  MAX_WORK_IMAGE_BYTES,
  canAcceptMoreWorkers,
  canWithdrawApplication,
  isValidApplicationDecisionTransition,
  isValidWorkPostStatusTransition,
  validateApplicationDecisionInput,
  validateWorkApplicationInput,
  validateWorkDiscoveryQuery,
  validateWorkImageMetadata,
  validateWorkPostInput,
} from "@/lib/work/validation";

describe("Phase 4 work post & application validation", () => {
  it("validates work post creation fields, wage types, and coordinates", () => {
    const invalid = validateWorkPostInput(
      {
        title: "ab",
        description: "short",
        workCategory: "unknown",
        requiredWorkers: 0,
        startDate: "2026-02-30",
        expectedDurationValue: 0,
        expectedDurationUnit: "months",
        wageType: "weekly",
        wageAmount: -100,
      },
      { isCreate: true }
    );

    expect(invalid.success).toBe(false);
    expect(invalid.errors.title).toBe("invalidWorkTitle");
    expect(invalid.errors.description).toBe("invalidWorkDescription");
    expect(invalid.errors.workCategory).toBe("invalidWorkCategory");
    expect(invalid.errors.requiredWorkers).toBe("invalidRequiredWorkers");
    expect(invalid.errors.startDate).toBe("invalidStartDate");
    expect(invalid.errors.wageType).toBe("invalidWageType");
    expect(invalid.errors.wageAmount).toBe("invalidWageAmount");
    expect(invalid.errors.location).toBe("workLocationRequired");

    for (const wageType of ["daily", "hourly", "fixed"] as const) {
      const valid = validateWorkPostInput(
        {
          title: "Paddy Harvesting Work",
          description: "Need skilled workers for 4 acres paddy harvesting.",
          workCategory: "harvesting",
          requiredWorkers: 6,
          startDate: "2027-01-15",
          expectedDurationValue: 3,
          expectedDurationUnit: "days",
          wageType,
          wageAmount: 750,
          latitude: 12.5218,
          longitude: 76.8951,
          foodProvided: true,
          accommodationProvided: false,
          status: "published",
        },
        { isCreate: true }
      );
      expect(valid.success).toBe(true);
      expect(valid.data?.wageType).toBe(wageType);
    }
  });

  it("enforces valid work post and application state transitions", () => {
    expect(isValidWorkPostStatusTransition("draft", "published")).toBe(true);
    expect(isValidWorkPostStatusTransition("published", "filled")).toBe(true);
    expect(isValidWorkPostStatusTransition("filled", "in_progress")).toBe(true);
    expect(isValidWorkPostStatusTransition("in_progress", "completed")).toBe(true);
    expect(isValidWorkPostStatusTransition("completed", "published")).toBe(false);
    expect(isValidWorkPostStatusTransition("cancelled", "published")).toBe(false);

    expect(isValidApplicationDecisionTransition("pending", "accepted")).toBe(true);
    expect(isValidApplicationDecisionTransition("pending", "rejected")).toBe(true);
    expect(isValidApplicationDecisionTransition("accepted", "pending")).toBe(true);
    expect(isValidApplicationDecisionTransition("withdrawn", "accepted")).toBe(false);
    expect(isValidApplicationDecisionTransition("pending", "withdrawn")).toBe(false);
  });

  it("enforces worker capacity and withdrawal eligibility checks", () => {
    expect(
      canAcceptMoreWorkers({
        requiredWorkers: 3,
        acceptedWorkersCount: 2,
        postStatus: "published",
      })
    ).toBe(true);

    expect(
      canAcceptMoreWorkers({
        requiredWorkers: 3,
        acceptedWorkersCount: 3,
        postStatus: "filled",
      })
    ).toBe(false);

    expect(
      canWithdrawApplication({
        appStatus: "pending",
        postStatus: "published",
      })
    ).toBe(true);

    expect(
      canWithdrawApplication({
        appStatus: "accepted",
        postStatus: "in_progress",
      })
    ).toBe(false);

    expect(
      canWithdrawApplication({
        appStatus: "accepted",
        postStatus: "filled",
        hasActiveBooking: true,
      })
    ).toBe(false);
  });

  it("validates application payloads, decisions, work discovery filters, and work image limits", () => {
    expect(
      validateWorkApplicationInput({
        coverNote: "Experienced in paddy harvesting.",
        expectedWageOverride: 800,
      }).success
    ).toBe(true);

    expect(
      validateWorkApplicationInput({ expectedWageOverride: -50 }).success
    ).toBe(false);

    expect(
      validateApplicationDecisionInput({ nextStatus: "withdrawn" }).success
    ).toBe(false);

    const discovery = validateWorkDiscoveryQuery({
      centerLat: "12.5218",
      centerLng: "76.8951",
      radiusKm: "25",
      workCategories: "harvesting,weeding",
      wageType: "daily",
      page: "1",
    });
    expect(discovery.success).toBe(true);
    expect(discovery.data?.wageType).toBe("daily");

    expect(
      validateWorkImageMetadata({
        mimeType: "image/jpeg",
        sizeBytes: MAX_WORK_IMAGE_BYTES + 1,
      }).errors.image
    ).toBe("workImageTooLarge");
  });
});
