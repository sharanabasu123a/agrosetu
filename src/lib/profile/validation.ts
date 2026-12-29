import type {
  IrrigationType,
  LabourAvailabilityStatus,
  PreferredContactMethod,
  RentalRateUnit,
  SupportedLanguage,
  VehicleAvailabilityStatus,
  VehicleDetailItem,
  WageUnit,
} from "@/types";
import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";
import { validateProfileUpdateInput } from "@/lib/auth/validation";

export { validateProfileUpdateInput as validateCommonProfileInput };
export type { ProfileUpdateInput as CommonProfileUpdateInput } from "@/lib/auth/validation";

export const IRRIGATION_TYPES: readonly IrrigationType[] = [
  "rainfed",
  "borewell",
  "canal",
  "drip",
  "sprinkler",
  "mixed",
] as const;

export const CONTACT_METHODS: readonly PreferredContactMethod[] = [
  "phone",
  "whatsapp",
  "in_app",
] as const;

export const LABOUR_WORK_CATEGORIES = [
  "ploughing",
  "sowing",
  "transplanting",
  "weeding",
  "spraying",
  "irrigation",
  "harvesting",
  "threshing",
  "loading",
] as const;

export const LABOUR_AVAILABILITY_STATUSES: readonly LabourAvailabilityStatus[] = [
  "available",
  "busy",
  "seasonal",
  "unavailable",
] as const;

export const WAGE_UNITS: readonly WageUnit[] = [
  "per_day",
  "per_hour",
  "per_acre",
  "contract",
] as const;

export const VEHICLE_CATEGORIES = [
  "tractor",
  "harvester",
  "rotavator",
  "power_tiller",
  "sprayer_drone",
  "seed_drill",
  "mini_truck",
  "water_tanker",
] as const;

export const VEHICLE_AVAILABILITY_STATUSES: readonly VehicleAvailabilityStatus[] = [
  "available",
  "booked",
  "maintenance",
  "unavailable",
] as const;

export const RENTAL_RATE_UNITS: readonly RentalRateUnit[] = [
  "per_hour",
  "per_day",
  "per_acre",
  "per_trip",
] as const;

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export interface FarmerProfileInput {
  farmName?: string;
  farmSizeAcres: number | null;
  irrigationType: IrrigationType | null;
  crops: string[];
  farmLocationNotes?: string;
  labourNeeded: boolean;
  labourRequirements?: string;
  preferredContactMethod: PreferredContactMethod;
  preferredContactHours?: string;
}

export interface LabourProfileInput {
  workCategories: string[];
  skills: string[];
  experienceYears: number;
  availabilityStatus: LabourAvailabilityStatus;
  availableDays: string[];
  preferredWorkLocations: string[];
  expectedWageAmount: number | null;
  expectedWageUnit: WageUnit;
  workDescription?: string;
}

export interface VehicleOwnerProfileInput {
  businessName?: string;
  vehicleCategories: string[];
  vehicleDetails: VehicleDetailItem[];
  serviceLocations: string[];
  availabilityStatus: VehicleAvailabilityStatus;
  rentalRateAmount: number | null;
  rentalRateUnit: RentalRateUnit;
  includesOperator: boolean;
  includesFuel: boolean;
  rentalNotes?: string;
}

function normalizeStringArray(
  raw: unknown,
  maxItems: number,
  maxLength = 60
): string[] {
  let items: string[] = [];
  if (Array.isArray(raw)) {
    items = raw.filter((item): item is string => typeof item === "string");
  } else if (typeof raw === "string") {
    items = raw.split(",");
  }

  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > maxLength) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(trimmed);
    }
    if (deduped.length >= maxItems) break;
  }
  return deduped;
}

function parseOptionalNumber(value: unknown): number | null | "invalid" {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) {
    return "invalid";
  }
  return num;
}

export function validateFarmerProfileInput(
  raw: Record<string, unknown>
): ValidationResult<FarmerProfileInput> {
  const errors: ValidationErrors = {};

  const farmName = typeof raw.farmName === "string" ? raw.farmName.trim() : "";
  const farmLocationNotes =
    typeof raw.farmLocationNotes === "string" ? raw.farmLocationNotes.trim() : "";
  const labourNeeded = Boolean(raw.labourNeeded);
  const labourRequirements =
    typeof raw.labourRequirements === "string" ? raw.labourRequirements.trim() : "";
  const preferredContactHours =
    typeof raw.preferredContactHours === "string"
      ? raw.preferredContactHours.trim()
      : "";

  if (farmName.length > 120) errors.farmName = "invalidFarmName";
  if (farmLocationNotes.length > 300) {
    errors.farmLocationNotes = "invalidFarmLocationNotes";
  }
  if (labourRequirements.length > 500) {
    errors.labourRequirements = "invalidLabourRequirements";
  }
  if (preferredContactHours.length > 80) {
    errors.preferredContactHours = "invalidContactHours";
  }

  const parsedSize = parseOptionalNumber(raw.farmSizeAcres);
  let farmSizeAcres: number | null = null;
  if (parsedSize === "invalid") {
    errors.farmSizeAcres = "invalidFarmSize";
  } else if (parsedSize !== null) {
    if (parsedSize <= 0 || parsedSize > 50000) {
      errors.farmSizeAcres = "invalidFarmSize";
    } else {
      farmSizeAcres = Number(parsedSize.toFixed(2));
    }
  }

  const rawIrrigation =
    typeof raw.irrigationType === "string" ? raw.irrigationType.trim() : "";
  let irrigationType: IrrigationType | null = null;
  if (rawIrrigation) {
    if ((IRRIGATION_TYPES as readonly string[]).includes(rawIrrigation)) {
      irrigationType = rawIrrigation as IrrigationType;
    } else {
      errors.irrigationType = "invalidIrrigationType";
    }
  }

  const rawMethod =
    typeof raw.preferredContactMethod === "string"
      ? raw.preferredContactMethod.trim()
      : "phone";
  const preferredContactMethod: PreferredContactMethod = (
    CONTACT_METHODS as readonly string[]
  ).includes(rawMethod)
    ? (rawMethod as PreferredContactMethod)
    : "phone";

  if (!(CONTACT_METHODS as readonly string[]).includes(rawMethod)) {
    errors.preferredContactMethod = "invalidContactMethod";
  }

  const crops = normalizeStringArray(raw.crops, 30, 50);

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      farmName: farmName || undefined,
      farmSizeAcres,
      irrigationType,
      crops,
      farmLocationNotes: farmLocationNotes || undefined,
      labourNeeded,
      labourRequirements: labourRequirements || undefined,
      preferredContactMethod,
      preferredContactHours: preferredContactHours || undefined,
    },
  };
}

export function validateLabourProfileInput(
  raw: Record<string, unknown>
): ValidationResult<LabourProfileInput> {
  const errors: ValidationErrors = {};

  const workCategories = normalizeStringArray(raw.workCategories, 20, 40);
  const skills = normalizeStringArray(raw.skills, 30, 50);
  const availableDays = normalizeStringArray(raw.availableDays, 7, 20);
  const preferredWorkLocations = normalizeStringArray(
    raw.preferredWorkLocations,
    25,
    80
  );
  const workDescription =
    typeof raw.workDescription === "string" ? raw.workDescription.trim() : "";

  if (workCategories.length === 0) {
    errors.workCategories = "workCategoryRequired";
  }
  if (workDescription.length > 800) {
    errors.workDescription = "invalidWorkDescription";
  }

  const parsedExp = parseOptionalNumber(raw.experienceYears);
  let experienceYears = 0;
  if (parsedExp === "invalid") {
    errors.experienceYears = "invalidExperienceYears";
  } else if (parsedExp !== null) {
    const rounded = Math.round(parsedExp);
    if (rounded < 0 || rounded > 70) {
      errors.experienceYears = "invalidExperienceYears";
    } else {
      experienceYears = rounded;
    }
  }

  const rawStatus =
    typeof raw.availabilityStatus === "string"
      ? raw.availabilityStatus.trim()
      : "available";
  let availabilityStatus: LabourAvailabilityStatus = "available";
  if ((LABOUR_AVAILABILITY_STATUSES as readonly string[]).includes(rawStatus)) {
    availabilityStatus = rawStatus as LabourAvailabilityStatus;
  } else {
    errors.availabilityStatus = "invalidAvailabilityStatus";
  }

  const parsedWage = parseOptionalNumber(raw.expectedWageAmount);
  let expectedWageAmount: number | null = null;
  if (parsedWage === "invalid") {
    errors.expectedWageAmount = "invalidWageAmount";
  } else if (parsedWage !== null) {
    const rounded = Math.round(parsedWage);
    if (rounded <= 0 || rounded > 100000) {
      errors.expectedWageAmount = "invalidWageAmount";
    } else {
      expectedWageAmount = rounded;
    }
  }

  const rawWageUnit =
    typeof raw.expectedWageUnit === "string"
      ? raw.expectedWageUnit.trim()
      : "per_day";
  let expectedWageUnit: WageUnit = "per_day";
  if ((WAGE_UNITS as readonly string[]).includes(rawWageUnit)) {
    expectedWageUnit = rawWageUnit as WageUnit;
  } else {
    errors.expectedWageUnit = "invalidWageUnit";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      workCategories,
      skills,
      experienceYears,
      availabilityStatus,
      availableDays,
      preferredWorkLocations,
      expectedWageAmount,
      expectedWageUnit,
      workDescription: workDescription || undefined,
    },
  };
}

export function validateVehicleOwnerProfileInput(
  raw: Record<string, unknown>
): ValidationResult<VehicleOwnerProfileInput> {
  const errors: ValidationErrors = {};

  const businessName =
    typeof raw.businessName === "string" ? raw.businessName.trim() : "";
  const vehicleCategories = normalizeStringArray(raw.vehicleCategories, 20, 40);
  const serviceLocations = normalizeStringArray(raw.serviceLocations, 25, 80);
  const rentalNotes =
    typeof raw.rentalNotes === "string" ? raw.rentalNotes.trim() : "";
  const includesOperator =
    raw.includesOperator === undefined ? true : Boolean(raw.includesOperator);
  const includesFuel = Boolean(raw.includesFuel);

  if (businessName.length > 120) errors.businessName = "invalidBusinessName";
  if (vehicleCategories.length === 0) {
    errors.vehicleCategories = "vehicleCategoryRequired";
  }
  if (rentalNotes.length > 800) errors.rentalNotes = "invalidRentalNotes";

  const rawStatus =
    typeof raw.availabilityStatus === "string"
      ? raw.availabilityStatus.trim()
      : "available";
  let availabilityStatus: VehicleAvailabilityStatus = "available";
  if ((VEHICLE_AVAILABILITY_STATUSES as readonly string[]).includes(rawStatus)) {
    availabilityStatus = rawStatus as VehicleAvailabilityStatus;
  } else {
    errors.availabilityStatus = "invalidAvailabilityStatus";
  }

  const parsedRate = parseOptionalNumber(raw.rentalRateAmount);
  let rentalRateAmount: number | null = null;
  if (parsedRate === "invalid") {
    errors.rentalRateAmount = "invalidRentalRate";
  } else if (parsedRate !== null) {
    const rounded = Math.round(parsedRate);
    if (rounded <= 0 || rounded > 500000) {
      errors.rentalRateAmount = "invalidRentalRate";
    } else {
      rentalRateAmount = rounded;
    }
  }

  const rawRateUnit =
    typeof raw.rentalRateUnit === "string" ? raw.rentalRateUnit.trim() : "per_hour";
  let rentalRateUnit: RentalRateUnit = "per_hour";
  if ((RENTAL_RATE_UNITS as readonly string[]).includes(rawRateUnit)) {
    rentalRateUnit = rawRateUnit as RentalRateUnit;
  } else {
    errors.rentalRateUnit = "invalidRentalRateUnit";
  }

  const vehicleDetails: VehicleDetailItem[] = [];
  if (Array.isArray(raw.vehicleDetails)) {
    for (const entry of raw.vehicleDetails.slice(0, 15)) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const name = typeof obj.name === "string" ? obj.name.trim() : "";
      const category =
        typeof obj.category === "string" ? obj.category.trim() : "";
      if (!name || !category) continue;

      const parsedYear = parseOptionalNumber(obj.modelYear);
      let modelYear: number | undefined;
      if (
        parsedYear !== null &&
        parsedYear !== "invalid" &&
        parsedYear >= 1970 &&
        parsedYear <= 2035
      ) {
        modelYear = Math.round(parsedYear);
      }

      const registrationNumber =
        typeof obj.registrationNumber === "string" &&
        obj.registrationNumber.trim()
          ? obj.registrationNumber.trim().slice(0, 32)
          : undefined;

      const capacityNotes =
        typeof obj.capacityNotes === "string" && obj.capacityNotes.trim()
          ? obj.capacityNotes.trim().slice(0, 120)
          : undefined;

      vehicleDetails.push({
        name: name.slice(0, 80),
        category: category.slice(0, 40),
        modelYear,
        registrationNumber,
        capacityNotes,
      });
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      businessName: businessName || undefined,
      vehicleCategories,
      vehicleDetails,
      serviceLocations,
      availabilityStatus,
      rentalRateAmount,
      rentalRateUnit,
      includesOperator,
      includesFuel,
      rentalNotes: rentalNotes || undefined,
    },
  };
}

/**
 * Verifies image magic bytes so spoofed HTML/script uploads are rejected even if Content-Type is forged.
 */
export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array
): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // WebP: "RIFF" .... "WEBP"
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  return null;
}

export function validateAvatarFileMetadata({
  mimeType,
  sizeBytes,
}: {
  mimeType: string;
  sizeBytes: number;
}): ValidationResult<{ mimeType: (typeof ALLOWED_AVATAR_MIME_TYPES)[number] }> {
  if (
    !(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(mimeType)
  ) {
    return { success: false, errors: { avatar: "invalidAvatarType" } };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_AVATAR_BYTES) {
    return { success: false, errors: { avatar: "avatarTooLarge" } };
  }
  return {
    success: true,
    errors: {},
    data: { mimeType: mimeType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number] },
  };
}
