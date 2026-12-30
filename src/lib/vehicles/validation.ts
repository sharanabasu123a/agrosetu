import type {
  RentalRateUnit,
  UserRole,
  VehicleAvailabilityStatus,
  VehicleBookingStatus,
  VehicleCategory,
  VehicleListingStatus,
} from "@/types";
import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  RENTAL_RATE_UNITS,
  VEHICLE_AVAILABILITY_STATUSES,
} from "@/lib/profile/validation";
import {
  validateLabourDiscoveryQuery,
  type LabourDiscoveryQueryInput,
} from "@/lib/discovery/validation";

export const VEHICLE_MARKETPLACE_CATEGORIES: readonly VehicleCategory[] = [
  "tractor",
  "harvester",
  "jcb_excavator",
  "trailer",
  "transport_vehicle",
  "sprayer",
  "other_machinery",
] as const;

export const VEHICLE_LISTING_STATUSES: readonly VehicleListingStatus[] = [
  "draft",
  "active",
  "paused",
  "archived",
] as const;

export const VEHICLE_BOOKING_STATUSES: readonly VehicleBookingStatus[] = [
  "pending",
  "accepted",
  "rejected",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "disputed",
] as const;

export const VEHICLE_BOOKING_ACTIONS = [
  "accept",
  "reject",
  "confirm",
  "start",
  "complete",
  "cancel",
  "dispute",
  "resolve_complete",
  "resolve_cancel",
] as const;

export type VehicleBookingAction = (typeof VEHICLE_BOOKING_ACTIONS)[number];

export const VEHICLE_DOCUMENT_TYPES = [
  "rc",
  "insurance",
  "permit",
  "other",
] as const;

export const ALLOWED_VEHICLE_DOC_MIME_TYPES = [
  ...ALLOWED_AVATAR_MIME_TYPES,
  "application/pdf",
] as const;

export const MAX_VEHICLE_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_VEHICLE_PHOTOS = 6;
export const MAX_VEHICLE_DOC_BYTES = 5 * 1024 * 1024;

const LISTING_TRANSITIONS: Record<
  VehicleListingStatus,
  readonly VehicleListingStatus[]
> = {
  draft: ["active", "paused", "archived"],
  active: ["paused", "archived"],
  paused: ["active", "archived"],
  archived: ["paused"],
};

export function isValidVehicleListingTransition(
  fromStatus: VehicleListingStatus,
  toStatus: VehicleListingStatus
): boolean {
  if (fromStatus === toStatus) return true;
  return LISTING_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

const VEHICLE_BOOKING_TRANSITIONS: Record<
  VehicleBookingStatus,
  readonly VehicleBookingStatus[]
> = {
  pending: ["accepted", "rejected", "cancelled"],
  accepted: ["confirmed", "cancelled"],
  rejected: [],
  confirmed: ["in_progress", "cancelled", "disputed"],
  in_progress: ["completed", "cancelled", "disputed"],
  completed: ["disputed"],
  cancelled: [],
  disputed: ["completed", "cancelled"],
};

export function isValidVehicleBookingTransition(
  fromStatus: VehicleBookingStatus,
  toStatus: VehicleBookingStatus
): boolean {
  if (fromStatus === toStatus) return false;
  return VEHICLE_BOOKING_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function getAllowedNextVehicleBookingStatuses(
  fromStatus: VehicleBookingStatus
): readonly VehicleBookingStatus[] {
  return VEHICLE_BOOKING_TRANSITIONS[fromStatus] ?? [];
}

export function getPermittedVehicleBookingActions({
  role,
  status,
}: {
  role: UserRole;
  status: VehicleBookingStatus;
}): VehicleBookingAction[] {
  if (role === "vehicle_owner") {
    if (status === "pending") return ["accept", "reject"];
    if (status === "accepted") return ["cancel"];
    if (status === "confirmed") return ["start", "cancel", "dispute"];
    if (status === "in_progress") return ["complete", "cancel", "dispute"];
    if (status === "completed") return ["dispute"];
    return [];
  }

  if (role === "farmer") {
    if (status === "pending") return ["cancel"];
    if (status === "accepted") return ["confirm", "cancel"];
    if (status === "confirmed") return ["cancel", "dispute"];
    if (status === "in_progress") return ["complete", "dispute"];
    if (status === "completed") return ["dispute"];
    return [];
  }

  if (role === "admin") {
    if (status === "pending") return ["accept", "reject", "cancel"];
    if (status === "accepted") return ["confirm", "cancel"];
    if (status === "confirmed") return ["start", "cancel", "dispute"];
    if (status === "in_progress") return ["complete", "cancel", "dispute"];
    if (status === "completed") return ["dispute"];
    if (status === "disputed") return ["resolve_complete", "resolve_cancel"];
  }

  return [];
}

export function matchesVehicleBookingBucket(
  status: VehicleBookingStatus,
  bucket: string
): boolean {
  if (!bucket || bucket === "all") return true;
  if (bucket === "upcoming") {
    return status === "pending" || status === "accepted" || status === "confirmed";
  }
  if (bucket === "active") {
    return status === "in_progress" || status === "disputed";
  }
  if (bucket === "completed") {
    return status === "completed";
  }
  if (bucket === "cancelled") {
    return status === "cancelled" || status === "rejected";
  }
  return status === bucket;
}

export interface VehicleInput {
  category: VehicleCategory;
  title: string;
  brand: string;
  model: string;
  description: string;
  manufacturingYear: number;
  capacitySpecs?: string;
  rentalRateAmount: number;
  rentalRateUnit: RentalRateUnit;
  minimumRentalHours: number;
  includesOperator: boolean;
  includesFuel: boolean;
  availabilityStatus: VehicleAvailabilityStatus;
  listingStatus: VehicleListingStatus;
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
  locationLabel?: string;
  latitude: number;
  longitude: number;
  serviceRadiusKm: number;
  shareExactLocation: boolean;
  photoPaths: string[];
}

export function validateVehicleInput(
  raw: Record<string, unknown>,
  options: { isCreate?: boolean } = {}
): ValidationResult<VehicleInput> {
  const errors: ValidationErrors = {};

  const category =
    typeof raw.category === "string" ? raw.category.trim().toLowerCase() : "";
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const brand = typeof raw.brand === "string" ? raw.brand.trim() : "";
  const model = typeof raw.model === "string" ? raw.model.trim() : "";
  const description =
    typeof raw.description === "string" ? raw.description.trim() : "";
  const manufacturingYear = Number(raw.manufacturingYear);
  const capacitySpecs =
    typeof raw.capacitySpecs === "string" ? raw.capacitySpecs.trim() : "";
  const rentalRateAmount = Number(raw.rentalRateAmount);
  const rentalRateUnit =
    typeof raw.rentalRateUnit === "string" ? raw.rentalRateUnit.trim() : "per_hour";
  const minimumRentalHours =
    raw.minimumRentalHours === undefined ||
    raw.minimumRentalHours === null ||
    raw.minimumRentalHours === ""
      ? 2
      : Number(raw.minimumRentalHours);
  const includesOperator =
    raw.includesOperator === undefined ? true : Boolean(raw.includesOperator);
  const includesFuel = Boolean(raw.includesFuel);
  const availabilityStatus =
    typeof raw.availabilityStatus === "string"
      ? raw.availabilityStatus.trim()
      : "available";
  const listingStatus =
    typeof raw.listingStatus === "string" ? raw.listingStatus.trim() : "draft";

  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  const district = typeof raw.district === "string" ? raw.district.trim() : "";
  const taluk = typeof raw.taluk === "string" ? raw.taluk.trim() : "";
  const village = typeof raw.village === "string" ? raw.village.trim() : "";
  const locationLabel =
    typeof raw.locationLabel === "string" ? raw.locationLabel.trim() : "";

  const latNum =
    raw.latitude === null || raw.latitude === undefined || raw.latitude === ""
      ? NaN
      : Number(raw.latitude);
  const lngNum =
    raw.longitude === null || raw.longitude === undefined || raw.longitude === ""
      ? NaN
      : Number(raw.longitude);
  const serviceRadiusKm =
    raw.serviceRadiusKm === undefined ||
    raw.serviceRadiusKm === null ||
    raw.serviceRadiusKm === ""
      ? 25
      : Number(raw.serviceRadiusKm);
  const shareExactLocation = Boolean(raw.shareExactLocation);

  if (!(VEHICLE_MARKETPLACE_CATEGORIES as readonly string[]).includes(category)) {
    errors.category = "invalidVehicleCategory";
  }
  if (title.length < 4 || title.length > 140) {
    errors.title = "invalidVehicleTitle";
  }
  if (brand.length < 2 || brand.length > 60) {
    errors.brand = "invalidVehicleBrand";
  }
  if (model.length < 1 || model.length > 80) {
    errors.model = "invalidVehicleModel";
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description = "invalidVehicleDescription";
  }
  if (
    !Number.isInteger(manufacturingYear) ||
    manufacturingYear < 1970 ||
    manufacturingYear > 2035
  ) {
    errors.manufacturingYear = "invalidManufacturingYear";
  }
  if (capacitySpecs.length > 400) {
    errors.capacitySpecs = "invalidCapacitySpecs";
  }
  if (
    !Number.isFinite(rentalRateAmount) ||
    rentalRateAmount <= 0 ||
    rentalRateAmount > 500000
  ) {
    errors.rentalRateAmount = "invalidRentalRateAmount";
  }
  if (!(RENTAL_RATE_UNITS as readonly string[]).includes(rentalRateUnit)) {
    errors.rentalRateUnit = "invalidRentalRateUnit";
  }
  if (
    !Number.isInteger(minimumRentalHours) ||
    minimumRentalHours < 1 ||
    minimumRentalHours > 720
  ) {
    errors.minimumRentalHours = "invalidMinRentalHours";
  }
  if (
    !(VEHICLE_AVAILABILITY_STATUSES as readonly string[]).includes(
      availabilityStatus
    )
  ) {
    errors.availabilityStatus = "invalidVehicleAvailability";
  }

  if (options.isCreate) {
    if (listingStatus !== "draft" && listingStatus !== "active") {
      errors.listingStatus = "invalidListingStatus";
    }
  } else if (
    !(VEHICLE_LISTING_STATUSES as readonly string[]).includes(listingStatus)
  ) {
    errors.listingStatus = "invalidListingStatus";
  }

  if (
    !Number.isFinite(latNum) ||
    !Number.isFinite(lngNum) ||
    latNum < -90 ||
    latNum > 90 ||
    lngNum < -180 ||
    lngNum > 180
  ) {
    errors.location = "vehicleLocationRequired";
  }
  if (
    !Number.isInteger(serviceRadiusKm) ||
    serviceRadiusKm < 1 ||
    serviceRadiusKm > 250
  ) {
    errors.serviceRadiusKm = "invalidRadius";
  }

  const photoPaths: string[] = [];
  if (Array.isArray(raw.photoPaths)) {
    for (const p of raw.photoPaths.slice(0, MAX_VEHICLE_PHOTOS)) {
      if (typeof p === "string" && p.trim() && !p.includes("..")) {
        photoPaths.push(p.trim());
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      category: category as VehicleCategory,
      title,
      brand,
      model,
      description,
      manufacturingYear,
      capacitySpecs: capacitySpecs || undefined,
      rentalRateAmount: Number(rentalRateAmount.toFixed(2)),
      rentalRateUnit: rentalRateUnit as RentalRateUnit,
      minimumRentalHours,
      includesOperator,
      includesFuel,
      availabilityStatus: availabilityStatus as VehicleAvailabilityStatus,
      listingStatus: listingStatus as VehicleListingStatus,
      state: state || undefined,
      district: district || undefined,
      taluk: taluk || undefined,
      village: village || undefined,
      locationLabel: locationLabel || undefined,
      latitude: Number(latNum.toFixed(6)),
      longitude: Number(lngNum.toFixed(6)),
      serviceRadiusKm,
      shareExactLocation,
      photoPaths,
    },
  };
}

export interface VehicleDiscoveryQueryInput extends LabourDiscoveryQueryInput {
  categories: VehicleCategory[];
  priceUnit: RentalRateUnit | null;
}

export function validateVehicleDiscoveryQuery(
  raw: Record<string, unknown>
): ValidationResult<VehicleDiscoveryQueryInput> {
  const base = validateLabourDiscoveryQuery(raw);
  const errors: ValidationErrors = { ...base.errors };

  const categories: VehicleCategory[] = [];
  const rawCats = raw.categories ?? raw.category;
  const catTokens = Array.isArray(rawCats)
    ? rawCats.filter((v): v is string => typeof v === "string")
    : typeof rawCats === "string"
      ? rawCats.split(",")
      : [];

  for (const token of catTokens) {
    const clean = token.trim().toLowerCase();
    if (!clean) continue;
    if ((VEHICLE_MARKETPLACE_CATEGORIES as readonly string[]).includes(clean)) {
      if (!categories.includes(clean as VehicleCategory)) {
        categories.push(clean as VehicleCategory);
      }
    } else {
      errors.categories = "invalidVehicleCategory";
      break;
    }
  }

  let priceUnit: RentalRateUnit | null = null;
  if (typeof raw.priceUnit === "string" && raw.priceUnit.trim()) {
    const clean = raw.priceUnit.trim().toLowerCase();
    if ((RENTAL_RATE_UNITS as readonly string[]).includes(clean)) {
      priceUnit = clean as RentalRateUnit;
    } else {
      errors.priceUnit = "invalidRentalRateUnit";
    }
  }

  if (Object.keys(errors).length > 0 || !base.success || !base.data) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      ...base.data,
      categories,
      priceUnit,
    },
  };
}

export interface VehicleBookingRequestInput {
  vehicleId: string;
  startAt: string;
  endAt: string;
  agreedAmountOverride: number | null;
  notes?: string;
}

export function validateVehicleBookingRequestInput(
  raw: Record<string, unknown>
): ValidationResult<VehicleBookingRequestInput> {
  const errors: ValidationErrors = {};

  const vehicleId =
    typeof raw.vehicleId === "string" ? raw.vehicleId.trim() : "";
  const rawStart = typeof raw.startAt === "string" ? raw.startAt.trim() : "";
  const rawEnd = typeof raw.endAt === "string" ? raw.endAt.trim() : "";
  const notes = typeof raw.notes === "string" ? raw.notes.trim() : "";

  const startMs = Date.parse(rawStart);
  const endMs = Date.parse(rawEnd);

  if (!vehicleId) {
    errors.vehicleId = "invalidVehicleId";
  }
  if (!rawStart || !Number.isFinite(startMs)) {
    errors.startAt = "invalidStartDateTime";
  }
  if (!rawEnd || !Number.isFinite(endMs) || (Number.isFinite(startMs) && endMs <= startMs)) {
    errors.endAt = "invalidEndDateTime";
  }

  let agreedAmountOverride: number | null = null;
  if (
    raw.agreedAmountOverride !== undefined &&
    raw.agreedAmountOverride !== null &&
    raw.agreedAmountOverride !== ""
  ) {
    const val = Number(raw.agreedAmountOverride);
    if (!Number.isFinite(val) || val <= 0 || val > 5000000) {
      errors.agreedAmountOverride = "invalidRentalRateAmount";
    } else {
      agreedAmountOverride = Number(val.toFixed(2));
    }
  }

  if (notes.length > 500) {
    errors.notes = "invalidBookingNotes";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      vehicleId,
      startAt: new Date(startMs).toISOString(),
      endAt: new Date(endMs).toISOString(),
      agreedAmountOverride,
      notes: notes || undefined,
    },
  };
}

export interface VehicleBookingActionInput {
  action: VehicleBookingAction;
  reason?: string;
  expectedStatus?: VehicleBookingStatus;
}

export function validateVehicleBookingActionInput(
  raw: Record<string, unknown>
): ValidationResult<VehicleBookingActionInput> {
  const errors: ValidationErrors = {};
  const action = typeof raw.action === "string" ? raw.action.trim() : "";
  const reason = typeof raw.reason === "string" ? raw.reason.trim() : "";
  const expectedStatus =
    typeof raw.expectedStatus === "string" && raw.expectedStatus.trim()
      ? raw.expectedStatus.trim()
      : undefined;

  if (!(VEHICLE_BOOKING_ACTIONS as readonly string[]).includes(action)) {
    errors.action = "invalidBookingAction";
  }
  if ((action === "reject" || action === "cancel") && reason.length < 5) {
    errors.reason = "reasonRequiredFive";
  }
  if (action === "dispute" && reason.length < 10) {
    errors.reason = "disputeReasonRequired";
  }
  if (reason.length > 500) {
    errors.reason = "reasonTooLong";
  }
  if (
    expectedStatus !== undefined &&
    !(VEHICLE_BOOKING_STATUSES as readonly string[]).includes(expectedStatus)
  ) {
    errors.expectedStatus = "invalidListingStatus";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      action: action as VehicleBookingAction,
      reason: reason || undefined,
      expectedStatus: expectedStatus as VehicleBookingStatus | undefined,
    },
  };
}

export function validateVehiclePhotoMetadata({
  mimeType,
  sizeBytes,
}: {
  mimeType: string;
  sizeBytes: number;
}): ValidationResult<{ mimeType: (typeof ALLOWED_AVATAR_MIME_TYPES)[number] }> {
  if (!(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return { success: false, errors: { photo: "invalidVehiclePhotoType" } };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_VEHICLE_PHOTO_BYTES) {
    return { success: false, errors: { photo: "vehiclePhotoTooLarge" } };
  }
  return {
    success: true,
    errors: {},
    data: { mimeType: mimeType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number] },
  };
}

export function validatePrivateDocMetadata({
  mimeType,
  sizeBytes,
  documentType,
}: {
  mimeType: string;
  sizeBytes: number;
  documentType: string;
}): ValidationResult<{
  mimeType: (typeof ALLOWED_VEHICLE_DOC_MIME_TYPES)[number];
  documentType: (typeof VEHICLE_DOCUMENT_TYPES)[number];
}> {
  if (!(ALLOWED_VEHICLE_DOC_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return { success: false, errors: { document: "invalidPrivateDocType" } };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_VEHICLE_DOC_BYTES) {
    return { success: false, errors: { document: "privateDocTooLarge" } };
  }
  const cleanType = documentType.trim().toLowerCase();
  if (!(VEHICLE_DOCUMENT_TYPES as readonly string[]).includes(cleanType)) {
    return { success: false, errors: { document: "invalidPrivateDocCategory" } };
  }
  return {
    success: true,
    errors: {},
    data: {
      mimeType: mimeType as (typeof ALLOWED_VEHICLE_DOC_MIME_TYPES)[number],
      documentType: cleanType as (typeof VEHICLE_DOCUMENT_TYPES)[number],
    },
  };
}

export function detectPdfMagicBytes(bytes: Uint8Array): boolean {
  // %PDF-
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export function hasTimeWindowOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string
): boolean {
  const aStart = Date.parse(aStartIso);
  const aEnd = Date.parse(aEndIso);
  const bStart = Date.parse(bStartIso);
  const bEnd = Date.parse(bEndIso);
  if (
    !Number.isFinite(aStart) ||
    !Number.isFinite(aEnd) ||
    !Number.isFinite(bStart) ||
    !Number.isFinite(bEnd)
  ) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
}

export function mapVehicleRpcError(error: {
  code?: string;
  message?: string;
}): { statusCode: number; error: string } {
  const code = error.code ?? "";
  const msg = error.message ?? "";

  if (code === "23P01" || /overlap conflict/i.test(msg)) {
    return {
      statusCode: 409,
      error: "Selected schedule overlaps an existing confirmed vehicle booking.",
    };
  }

  if (code === "40001" || code === "55P03" || /conflict:/i.test(msg)) {
    return {
      statusCode: 409,
      error: "This vehicle booking was already updated. Please refresh.",
    };
  }

  if (code === "42501" || /unauthorized|authentication required/i.test(msg)) {
    return {
      statusCode: 403,
      error: "You are not authorized for this vehicle action.",
    };
  }

  if (code === "P0002" || /not found/i.test(msg)) {
    return {
      statusCode: 404,
      error: "Vehicle or rental booking could not be found.",
    };
  }

  if (code === "22023" || code === "23514") {
    return {
      statusCode: 400,
      error: "Please verify vehicle details, schedule dates, and status rules.",
    };
  }

  return {
    statusCode: 400,
    error: "Unable to process vehicle marketplace request right now.",
  };
}
