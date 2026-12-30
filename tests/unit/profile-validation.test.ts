import { describe, expect, it } from "vitest";
import {
  detectImageMimeFromMagicBytes,
  validateAvatarFileMetadata,
  validateCommonProfileInput,
  validateFarmerProfileInput,
  validateLabourProfileInput,
  validateVehicleOwnerProfileInput,
} from "@/lib/profile/validation";
import { calculateProfileCompletion } from "@/lib/profile/completion";
import type { FarmerProfile, UserProfile } from "@/types";

describe("Phase 2 profile validation", () => {
  it("validates location coordinate pairs, service radius, and privacy default", () => {
    const missingLng = validateCommonProfileInput({
      fullName: "Basavaraj Patil",
      preferredLanguage: "en",
      latitude: 12.9716,
    });
    expect(missingLng.success).toBe(false);
    expect(missingLng.errors.location).toBe("incompleteCoordinates");

    const outOfRange = validateCommonProfileInput({
      fullName: "Basavaraj Patil",
      preferredLanguage: "en",
      latitude: 95,
      longitude: 76.6,
      serviceRadiusKm: 500,
    });
    expect(outOfRange.success).toBe(false);
    expect(outOfRange.errors.location).toBe("invalidCoordinates");
    expect(outOfRange.errors.serviceRadiusKm).toBe("invalidServiceRadius");

    const valid = validateCommonProfileInput({
      fullName: "Basavaraj Patil",
      phone: "9876543210",
      preferredLanguage: "kn",
      state: "Karnataka",
      district: "Mandya",
      latitude: 12.52184,
      longitude: 76.89512,
      serviceRadiusKm: 25,
    });
    expect(valid.success).toBe(true);
    expect(valid.data?.shareExactLocation).toBe(false);
    expect(valid.data?.phone).toBe("+919876543210");
    expect(valid.data?.serviceRadiusKm).toBe(25);
  });

  it("validates Farmer profile fields and deduplicates crops", () => {
    const badSize = validateFarmerProfileInput({
      farmSizeAcres: -5,
      preferredContactMethod: "phone",
    });
    expect(badSize.success).toBe(false);
    expect(badSize.errors.farmSizeAcres).toBe("invalidFarmSize");

    const valid = validateFarmerProfileInput({
      farmName: "Cauvery Farm",
      farmSizeAcres: 6.5,
      irrigationType: "drip",
      crops: "Paddy, Sugarcane, paddy, Ragi",
      labourNeeded: true,
      labourRequirements: "Need 4 workers for transplanting",
      preferredContactMethod: "whatsapp",
      preferredContactHours: "7 AM - 6 PM",
    });
    expect(valid.success).toBe(true);
    expect(valid.data?.crops).toEqual(["Paddy", "Sugarcane", "Ragi"]);
    expect(valid.data?.irrigationType).toBe("drip");
  });

  it("validates Labour work categories, wage bounds, and experience", () => {
    const emptyCategories = validateLabourProfileInput({
      workCategories: [],
      experienceYears: 5,
    });
    expect(emptyCategories.success).toBe(false);
    expect(emptyCategories.errors.workCategories).toBe("workCategoryRequired");

    const badWage = validateLabourProfileInput({
      workCategories: ["harvesting"],
      experienceYears: 80,
      expectedWageAmount: 0,
    });
    expect(badWage.success).toBe(false);
    expect(badWage.errors.experienceYears).toBe("invalidExperienceYears");
    expect(badWage.errors.expectedWageAmount).toBe("invalidWageAmount");

    const valid = validateLabourProfileInput({
      workCategories: ["harvesting", "weeding"],
      skills: "Paddy harvesting, Pruning",
      experienceYears: 6,
      availabilityStatus: "available",
      preferredWorkLocations: "Mandya, Maddur",
      expectedWageAmount: 650,
      expectedWageUnit: "per_day",
      workDescription: "Experienced in paddy and sugarcane field operations.",
    });
    expect(valid.success).toBe(true);
    expect(valid.data?.preferredWorkLocations).toEqual(["Mandya", "Maddur"]);
  });

  it("validates Vehicle Owner categories, structured fleet details, and rental terms", () => {
    const missingCat = validateVehicleOwnerProfileInput({
      vehicleCategories: [],
      rentalRateAmount: 900,
    });
    expect(missingCat.success).toBe(false);
    expect(missingCat.errors.vehicleCategories).toBe("vehicleCategoryRequired");

    const valid = validateVehicleOwnerProfileInput({
      businessName: "Nandi Agro Fleet",
      vehicleCategories: ["tractor", "rotavator"],
      vehicleDetails: [
        {
          name: "Mahindra 575 DI",
          category: "tractor",
          modelYear: 2023,
          registrationNumber: "KA-11-T-1234",
          capacityNotes: "47 HP with rotavator",
        },
        {
          name: "",
          category: "tractor",
        },
      ],
      serviceLocations: "Mandya, Mysuru",
      availabilityStatus: "available",
      rentalRateAmount: 1100,
      rentalRateUnit: "per_hour",
      includesOperator: true,
      includesFuel: false,
    });

    expect(valid.success).toBe(true);
    expect(valid.data?.vehicleDetails).toHaveLength(1);
    expect(valid.data?.vehicleDetails[0]?.modelYear).toBe(2023);
  });

  it("validates image magic bytes and rejects spoofed non-image payloads", () => {
    const jpegMagic = new Uint8Array([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const pngMagic = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const spoofedSvg = new TextEncoder().encode("<svg onload=alert(1)></svg>");

    expect(detectImageMimeFromMagicBytes(jpegMagic)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(pngMagic)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(spoofedSvg)).toBeNull();

    expect(
      validateAvatarFileMetadata({ mimeType: "image/svg+xml", sizeBytes: 1024 })
        .success
    ).toBe(false);
    expect(
      validateAvatarFileMetadata({
        mimeType: "image/jpeg",
        sizeBytes: 3 * 1024 * 1024,
      }).errors.avatar
    ).toBe("avatarTooLarge");
  });

  it("calculates profile completion accurately from real profile fields", () => {
    const baseProfile: UserProfile = {
      id: "00000000-0000-0000-0000-000000000001",
      role: "farmer",
      full_name: "Lakshmi Narayana",
      email: "lakshmi@example.com",
      phone: null,
      preferred_language: "kn",
      state: "Karnataka",
      district: "Mandya",
      taluk: "Pandavapura",
      village: "Melukote",
      avatar_url: "user/avatar.jpg",
      latitude: 12.66,
      longitude: 76.65,
      location_label: "Melukote East",
      share_exact_location: false,
      service_radius_km: 15,
      role_verified: false,
      is_active: true,
      suspended_reason: null,
      suspended_at: null,
      suspended_by: null,
      created_at: "2026-12-29T00:00:00Z",
      updated_at: "2026-12-29T00:00:00Z",
    };

    const incomplete = calculateProfileCompletion(baseProfile, null);
    expect(incomplete.percentage).toBe(71);
    expect(incomplete.missingItems).toEqual(["farmerDetails", "farmerContact"]);

    const farmerRole: FarmerProfile = {
      user_id: baseProfile.id,
      farm_name: "Melukote Farm",
      farm_size_acres: 4,
      irrigation_type: "rainfed",
      crops: ["Ragi"],
      farm_location_notes: null,
      labour_needed: false,
      labour_requirements: null,
      preferred_contact_method: "phone",
      preferred_contact_hours: null,
      created_at: "2026-12-29T00:00:00Z",
      updated_at: "2026-12-29T00:00:00Z",
    };

    const complete = calculateProfileCompletion(baseProfile, farmerRole);
    expect(complete.percentage).toBe(100);
    expect(complete.missingItems).toEqual([]);
  });
});
