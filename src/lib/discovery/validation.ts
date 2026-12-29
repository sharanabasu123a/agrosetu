import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";
import { LABOUR_WORK_CATEGORIES } from "@/lib/profile/validation";

export const PRESET_SEARCH_RADII = [5, 10, 25, 50, 100] as const;
export const DISCOVERABLE_AVAILABILITIES = [
  "available",
  "seasonal",
  "busy",
] as const;

export type DiscoverableAvailability =
  (typeof DISCOVERABLE_AVAILABILITIES)[number];

export interface LabourDiscoveryQueryInput {
  centerLat: number | null;
  centerLng: number | null;
  radiusKm: number;
  workCategories: string[];
  availability: DiscoverableAvailability | null;
  verifiedOnly: boolean;
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
  page: number;
  pageSize: number;
}

export function validateLabourDiscoveryQuery(
  raw: Record<string, unknown>
): ValidationResult<LabourDiscoveryQueryInput> {
  const errors: ValidationErrors = {};

  const hasLat =
    raw.centerLat !== undefined &&
    raw.centerLat !== null &&
    raw.centerLat !== "";
  const hasLng =
    raw.centerLng !== undefined &&
    raw.centerLng !== null &&
    raw.centerLng !== "";

  let centerLat: number | null = null;
  let centerLng: number | null = null;

  if (hasLat !== hasLng) {
    errors.center = "incompleteCoordinates";
  } else if (hasLat && hasLng) {
    const latNum = Number(raw.centerLat);
    const lngNum = Number(raw.centerLng);
    if (
      !Number.isFinite(latNum) ||
      !Number.isFinite(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      errors.center = "invalidCoordinates";
    } else {
      centerLat = Number(latNum.toFixed(6));
      centerLng = Number(lngNum.toFixed(6));
    }
  }

  let radiusKm = 25;
  if (
    raw.radiusKm !== undefined &&
    raw.radiusKm !== null &&
    raw.radiusKm !== ""
  ) {
    const r = Number(raw.radiusKm);
    if (!Number.isFinite(r) || r < 1 || r > 200) {
      errors.radiusKm = "invalidSearchRadius";
    } else {
      radiusKm = Math.round(r);
    }
  }

  let rawCategories: string[] = [];
  if (Array.isArray(raw.workCategories)) {
    rawCategories = raw.workCategories.filter(
      (x): x is string => typeof x === "string"
    );
  } else if (typeof raw.workCategories === "string" && raw.workCategories.trim()) {
    rawCategories = raw.workCategories.split(",");
  }

  const allowedCategorySet = new Set<string>(LABOUR_WORK_CATEGORIES);
  const workCategories: string[] = [];
  const seen = new Set<string>();
  for (const cat of rawCategories) {
    const normalized = cat.trim().toLowerCase();
    if (allowedCategorySet.has(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      workCategories.push(normalized);
    }
  }

  let availability: DiscoverableAvailability | null = null;
  if (typeof raw.availability === "string" && raw.availability.trim()) {
    const candidate = raw.availability.trim().toLowerCase();
    if ((DISCOVERABLE_AVAILABILITIES as readonly string[]).includes(candidate)) {
      availability = candidate as DiscoverableAvailability;
    } else {
      errors.availability = "invalidAvailabilityFilter";
    }
  }

  const verifiedOnly =
    raw.verifiedOnly === true || raw.verifiedOnly === "true";

  const state = typeof raw.state === "string" ? raw.state.trim().slice(0, 80) : "";
  const district =
    typeof raw.district === "string" ? raw.district.trim().slice(0, 80) : "";
  const taluk = typeof raw.taluk === "string" ? raw.taluk.trim().slice(0, 80) : "";
  const village =
    typeof raw.village === "string" ? raw.village.trim().slice(0, 120) : "";

  let page = 1;
  if (raw.page !== undefined && raw.page !== null && raw.page !== "") {
    const p = Number(raw.page);
    if (!Number.isInteger(p) || p < 1 || p > 1000) {
      errors.page = "invalidPage";
    } else {
      page = p;
    }
  }

  let pageSize = 12;
  if (
    raw.pageSize !== undefined &&
    raw.pageSize !== null &&
    raw.pageSize !== ""
  ) {
    const ps = Number(raw.pageSize);
    if (!Number.isInteger(ps) || ps < 1 || ps > 50) {
      errors.pageSize = "invalidPageSize";
    } else {
      pageSize = ps;
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      centerLat,
      centerLng,
      radiusKm,
      workCategories,
      availability,
      verifiedOnly,
      state: state || undefined,
      district: district || undefined,
      taluk: taluk || undefined,
      village: village || undefined,
      page,
      pageSize,
    },
  };
}
