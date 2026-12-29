import type {
  WorkApplicationStatus,
  WorkDurationUnit,
  WorkPostStatus,
  WorkWageType,
} from "@/types";
import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  LABOUR_WORK_CATEGORIES,
} from "@/lib/profile/validation";
import {
  validateLabourDiscoveryQuery,
  type LabourDiscoveryQueryInput,
} from "@/lib/discovery/validation";

export const WORK_POST_STATUSES: readonly WorkPostStatus[] = [
  "draft",
  "published",
  "paused",
  "filled",
  "in_progress",
  "completed",
  "cancelled",
  "expired",
] as const;

export const WORK_WAGE_TYPES: readonly WorkWageType[] = [
  "daily",
  "hourly",
  "fixed",
] as const;

export const WORK_DURATION_UNITS: readonly WorkDurationUnit[] = [
  "hours",
  "days",
  "weeks",
] as const;

export const WORK_APPLICATION_STATUSES: readonly WorkApplicationStatus[] = [
  "pending",
  "accepted",
  "rejected",
  "withdrawn",
] as const;

export const MAX_WORK_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_WORK_IMAGES = 5;

const WORK_POST_TRANSITIONS: Record<WorkPostStatus, readonly WorkPostStatus[]> = {
  draft: ["published", "cancelled"],
  published: ["paused", "filled", "in_progress", "cancelled", "expired"],
  paused: ["published", "cancelled", "expired"],
  filled: ["published", "in_progress", "cancelled", "completed"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  expired: [],
};

export function isValidWorkPostStatusTransition(
  fromStatus: WorkPostStatus,
  toStatus: WorkPostStatus
): boolean {
  if (fromStatus === toStatus) return true;
  return WORK_POST_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function getAllowedNextWorkPostStatuses(
  fromStatus: WorkPostStatus
): readonly WorkPostStatus[] {
  return WORK_POST_TRANSITIONS[fromStatus] ?? [];
}

export function isValidApplicationDecisionTransition(
  fromStatus: WorkApplicationStatus,
  toStatus: WorkApplicationStatus
): boolean {
  if (toStatus === "withdrawn" || fromStatus === "withdrawn") {
    return false;
  }
  if (fromStatus === toStatus) return true;
  if (fromStatus === "pending") {
    return toStatus === "accepted" || toStatus === "rejected";
  }
  if (fromStatus === "accepted") {
    return toStatus === "pending" || toStatus === "rejected";
  }
  if (fromStatus === "rejected") {
    return toStatus === "pending";
  }
  return false;
}

export function canAcceptMoreWorkers({
  requiredWorkers,
  acceptedWorkersCount,
  postStatus,
}: {
  requiredWorkers: number;
  acceptedWorkersCount: number;
  postStatus: WorkPostStatus;
}): boolean {
  return (
    (postStatus === "published" || postStatus === "paused") &&
    acceptedWorkersCount < requiredWorkers
  );
}

export function canWithdrawApplication({
  appStatus,
  postStatus,
  hasActiveBooking = false,
}: {
  appStatus: WorkApplicationStatus;
  postStatus: WorkPostStatus;
  hasActiveBooking?: boolean;
}): boolean {
  if (appStatus !== "pending" && appStatus !== "accepted") {
    return false;
  }
  if (
    postStatus === "in_progress" ||
    postStatus === "completed" ||
    postStatus === "cancelled" ||
    postStatus === "expired"
  ) {
    return false;
  }
  return !hasActiveBooking;
}

export interface WorkPostInput {
  title: string;
  description: string;
  workCategory: string;
  requiredWorkers: number;
  startDate: string;
  expectedDurationValue: number;
  expectedDurationUnit: WorkDurationUnit;
  wageType: WorkWageType;
  wageAmount: number;
  state?: string;
  district?: string;
  taluk?: string;
  village?: string;
  locationLabel?: string;
  latitude: number;
  longitude: number;
  shareExactLocation: boolean;
  imagePaths: string[];
  foodProvided: boolean;
  accommodationProvided: boolean;
  foodAccommodationNotes?: string;
  status: WorkPostStatus;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateWorkPostInput(
  raw: Record<string, unknown>,
  options: { isCreate?: boolean } = {}
): ValidationResult<WorkPostInput> {
  const errors: ValidationErrors = {};

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const description =
    typeof raw.description === "string" ? raw.description.trim() : "";
  const workCategory =
    typeof raw.workCategory === "string"
      ? raw.workCategory.trim().toLowerCase()
      : "";
  const requiredWorkersNum = Number(raw.requiredWorkers);
  const startDate =
    typeof raw.startDate === "string" ? raw.startDate.trim() : "";
  const durationValNum = Number(raw.expectedDurationValue);
  const durationUnit =
    typeof raw.expectedDurationUnit === "string"
      ? raw.expectedDurationUnit.trim()
      : "days";
  const wageType =
    typeof raw.wageType === "string" ? raw.wageType.trim() : "daily";
  const wageAmountNum = Number(raw.wageAmount);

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
  const shareExactLocation = Boolean(raw.shareExactLocation);
  const foodProvided = Boolean(raw.foodProvided);
  const accommodationProvided = Boolean(raw.accommodationProvided);
  const foodAccommodationNotes =
    typeof raw.foodAccommodationNotes === "string"
      ? raw.foodAccommodationNotes.trim()
      : "";

  const statusCandidate =
    typeof raw.status === "string" ? raw.status.trim() : "draft";

  if (title.length < 4 || title.length > 140) {
    errors.title = "invalidWorkTitle";
  }
  if (description.length < 10 || description.length > 2000) {
    errors.description = "invalidWorkDescription";
  }
  if (!(LABOUR_WORK_CATEGORIES as readonly string[]).includes(workCategory)) {
    errors.workCategory = "invalidWorkCategory";
  }
  if (
    !Number.isInteger(requiredWorkersNum) ||
    requiredWorkersNum < 1 ||
    requiredWorkersNum > 500
  ) {
    errors.requiredWorkers = "invalidRequiredWorkers";
  }
  if (!isValidIsoDate(startDate)) {
    errors.startDate = "invalidStartDate";
  }
  if (
    !Number.isInteger(durationValNum) ||
    durationValNum < 1 ||
    durationValNum > 365
  ) {
    errors.expectedDurationValue = "invalidDurationValue";
  }
  if (!(WORK_DURATION_UNITS as readonly string[]).includes(durationUnit)) {
    errors.expectedDurationUnit = "invalidDurationUnit";
  }
  if (!(WORK_WAGE_TYPES as readonly string[]).includes(wageType)) {
    errors.wageType = "invalidWageType";
  }
  if (
    !Number.isFinite(wageAmountNum) ||
    wageAmountNum <= 0 ||
    wageAmountNum > 1000000
  ) {
    errors.wageAmount = "invalidWageAmount";
  }
  if (
    !Number.isFinite(latNum) ||
    !Number.isFinite(lngNum) ||
    latNum < -90 ||
    latNum > 90 ||
    lngNum < -180 ||
    lngNum > 180
  ) {
    errors.location = "workLocationRequired";
  }
  if (state.length > 80) errors.state = "invalidState";
  if (district.length > 80) errors.district = "invalidDistrict";
  if (taluk.length > 80) errors.taluk = "invalidTaluk";
  if (village.length > 120) errors.village = "invalidVillage";
  if (locationLabel.length > 160) errors.locationLabel = "invalidLocationLabel";
  if (foodAccommodationNotes.length > 500) {
    errors.foodAccommodationNotes = "invalidFoodNotes";
  }

  if (options.isCreate) {
    if (statusCandidate !== "draft" && statusCandidate !== "published") {
      errors.status = "invalidWorkStatus";
    }
  } else if (!(WORK_POST_STATUSES as readonly string[]).includes(statusCandidate)) {
    errors.status = "invalidWorkStatus";
  }

  const imagePaths: string[] = [];
  if (Array.isArray(raw.imagePaths)) {
    for (const entry of raw.imagePaths.slice(0, MAX_WORK_IMAGES)) {
      if (typeof entry === "string" && entry.trim() && !entry.includes("..")) {
        imagePaths.push(entry.trim());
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
      title,
      description,
      workCategory,
      requiredWorkers: requiredWorkersNum,
      startDate,
      expectedDurationValue: durationValNum,
      expectedDurationUnit: durationUnit as WorkDurationUnit,
      wageType: wageType as WorkWageType,
      wageAmount: Number(wageAmountNum.toFixed(2)),
      state: state || undefined,
      district: district || undefined,
      taluk: taluk || undefined,
      village: village || undefined,
      locationLabel: locationLabel || undefined,
      latitude: Number(latNum.toFixed(6)),
      longitude: Number(lngNum.toFixed(6)),
      shareExactLocation,
      imagePaths,
      foodProvided,
      accommodationProvided,
      foodAccommodationNotes: foodAccommodationNotes || undefined,
      status: statusCandidate as WorkPostStatus,
    },
  };
}

export interface WorkDiscoveryQueryInput extends LabourDiscoveryQueryInput {
  wageType: WorkWageType | null;
}

export function validateWorkDiscoveryQuery(
  raw: Record<string, unknown>
): ValidationResult<WorkDiscoveryQueryInput> {
  const base = validateLabourDiscoveryQuery(raw);
  const errors: ValidationErrors = { ...base.errors };

  let wageType: WorkWageType | null = null;
  if (typeof raw.wageType === "string" && raw.wageType.trim()) {
    const candidate = raw.wageType.trim().toLowerCase();
    if ((WORK_WAGE_TYPES as readonly string[]).includes(candidate)) {
      wageType = candidate as WorkWageType;
    } else {
      errors.wageType = "invalidWageType";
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
      wageType,
    },
  };
}

export interface WorkApplicationInput {
  coverNote?: string;
  expectedWageOverride: number | null;
}

export function validateWorkApplicationInput(
  raw: Record<string, unknown>
): ValidationResult<WorkApplicationInput> {
  const errors: ValidationErrors = {};
  const coverNote =
    typeof raw.coverNote === "string" ? raw.coverNote.trim() : "";

  if (coverNote.length > 1000) {
    errors.coverNote = "invalidCoverNote";
  }

  let expectedWageOverride: number | null = null;
  if (
    raw.expectedWageOverride !== undefined &&
    raw.expectedWageOverride !== null &&
    raw.expectedWageOverride !== ""
  ) {
    const num = Number(raw.expectedWageOverride);
    if (!Number.isFinite(num) || num <= 0 || num > 1000000) {
      errors.expectedWageOverride = "invalidWageAmount";
    } else {
      expectedWageOverride = Number(num.toFixed(2));
    }
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      coverNote: coverNote || undefined,
      expectedWageOverride,
    },
  };
}

export interface ApplicationDecisionInput {
  nextStatus: "accepted" | "rejected" | "pending";
  decisionNote?: string;
}

export function validateApplicationDecisionInput(
  raw: Record<string, unknown>
): ValidationResult<ApplicationDecisionInput> {
  const errors: ValidationErrors = {};
  const nextStatus =
    typeof raw.nextStatus === "string" ? raw.nextStatus.trim() : "";
  const decisionNote =
    typeof raw.decisionNote === "string" ? raw.decisionNote.trim() : "";

  if (
    nextStatus !== "accepted" &&
    nextStatus !== "rejected" &&
    nextStatus !== "pending"
  ) {
    errors.nextStatus = "invalidDecisionStatus";
  }

  if (decisionNote.length > 500) {
    errors.decisionNote = "invalidDecisionNote";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      nextStatus: nextStatus as "accepted" | "rejected" | "pending",
      decisionNote: decisionNote || undefined,
    },
  };
}

export function validateWorkImageMetadata({
  mimeType,
  sizeBytes,
}: {
  mimeType: string;
  sizeBytes: number;
}): ValidationResult<{ mimeType: (typeof ALLOWED_AVATAR_MIME_TYPES)[number] }> {
  if (!(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return { success: false, errors: { image: "invalidWorkImageType" } };
  }
  if (sizeBytes <= 0 || sizeBytes > MAX_WORK_IMAGE_BYTES) {
    return { success: false, errors: { image: "workImageTooLarge" } };
  }
  return {
    success: true,
    errors: {},
    data: { mimeType: mimeType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number] },
  };
}
