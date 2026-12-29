import type { BookingStatus, UserRole } from "@/types";
import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";

export const BOOKING_STATUSES: readonly BookingStatus[] = [
  "pending_confirmation",
  "confirmed",
  "in_progress",
  "completed",
  "cancelled",
  "disputed",
] as const;

export const BOOKING_ACTIONS = [
  "confirm",
  "decline",
  "start",
  "complete",
  "cancel",
  "dispute",
  "resolve_complete",
  "resolve_cancel",
] as const;

export type BookingAction = (typeof BOOKING_ACTIONS)[number];

export const BOOKING_FILTER_BUCKETS = [
  "all",
  "upcoming",
  "active",
  "completed",
  "cancelled",
  ...BOOKING_STATUSES,
] as const;

export type BookingFilterBucket = (typeof BOOKING_FILTER_BUCKETS)[number];

const BOOKING_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  pending_confirmation: ["confirmed", "cancelled"],
  confirmed: ["in_progress", "cancelled", "disputed"],
  in_progress: ["completed", "cancelled", "disputed"],
  completed: ["disputed"],
  cancelled: [],
  disputed: ["completed", "cancelled"],
};

export function isValidBookingTransition(
  fromStatus: BookingStatus,
  toStatus: BookingStatus
): boolean {
  if (fromStatus === toStatus) return false;
  return BOOKING_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function getAllowedNextBookingStatuses(
  fromStatus: BookingStatus
): readonly BookingStatus[] {
  return BOOKING_TRANSITIONS[fromStatus] ?? [];
}

export function matchesBookingBucket(
  status: BookingStatus,
  bucket: BookingFilterBucket
): boolean {
  if (bucket === "all") return true;
  if (bucket === "upcoming") {
    return status === "pending_confirmation" || status === "confirmed";
  }
  if (bucket === "active") {
    return status === "in_progress" || status === "disputed";
  }
  if (bucket === "completed") {
    return status === "completed";
  }
  if (bucket === "cancelled") {
    return status === "cancelled";
  }
  return status === bucket;
}

/**
 * Computes which lifecycle actions the given viewer role can take for a booking's current state.
 */
export function getPermittedBookingActions({
  role,
  status,
  farmerConfirmedAt,
  labourConfirmedAt,
}: {
  role: UserRole;
  status: BookingStatus;
  farmerConfirmedAt: string | null;
  labourConfirmedAt: string | null;
}): BookingAction[] {
  const actions: BookingAction[] = [];

  if (role === "farmer") {
    if (status === "pending_confirmation") {
      if (!farmerConfirmedAt) {
        actions.push("confirm");
      }
      actions.push("cancel");
    } else if (status === "confirmed") {
      actions.push("start", "cancel", "dispute");
    } else if (status === "in_progress") {
      actions.push("complete", "cancel", "dispute");
    } else if (status === "completed") {
      actions.push("dispute");
    }
    return actions;
  }

  if (role === "labour") {
    if (status === "pending_confirmation") {
      if (!labourConfirmedAt) {
        actions.push("confirm");
      }
      actions.push("decline");
    } else if (status === "confirmed") {
      actions.push("cancel", "dispute");
    } else if (status === "in_progress") {
      actions.push("complete", "dispute");
    } else if (status === "completed") {
      actions.push("dispute");
    }
    return actions;
  }

  if (role === "admin") {
    if (status === "pending_confirmation") {
      actions.push("confirm", "cancel");
    } else if (status === "confirmed") {
      actions.push("start", "cancel", "dispute");
    } else if (status === "in_progress") {
      actions.push("complete", "cancel", "dispute");
    } else if (status === "completed") {
      actions.push("dispute");
    } else if (status === "disputed") {
      actions.push("resolve_complete", "resolve_cancel");
    }
    return actions;
  }

  return actions;
}

export interface CreateBookingInput {
  applicationId: string;
  workPostId?: string;
  workerCount: number;
  agreedTerms?: string;
  notes?: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

export function validateCreateBookingInput(
  raw: Record<string, unknown>
): ValidationResult<CreateBookingInput> {
  const errors: ValidationErrors = {};

  const applicationId =
    typeof raw.applicationId === "string" ? raw.applicationId.trim() : "";
  const workPostId =
    typeof raw.workPostId === "string" && raw.workPostId.trim()
      ? raw.workPostId.trim()
      : undefined;

  const rawWorkerCount =
    raw.workerCount === undefined || raw.workerCount === null || raw.workerCount === ""
      ? 1
      : Number(raw.workerCount);

  const agreedTerms =
    typeof raw.agreedTerms === "string" ? raw.agreedTerms.trim() : "";
  const notes = typeof raw.notes === "string" ? raw.notes.trim() : "";

  if (!applicationId) {
    errors.applicationId = "bookingApplicationRequired";
  }
  if (!Number.isInteger(rawWorkerCount) || rawWorkerCount < 1 || rawWorkerCount > 500) {
    errors.workerCount = "invalidBookingWorkerCount";
  }
  if (agreedTerms.length > 1000) {
    errors.agreedTerms = "invalidBookingTerms";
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
      applicationId,
      workPostId,
      workerCount: rawWorkerCount,
      agreedTerms: agreedTerms || undefined,
      notes: notes || undefined,
    },
  };
}

export interface BookingActionInput {
  action: BookingAction;
  reason?: string;
  expectedStatus?: BookingStatus;
}

export function validateBookingActionInput(
  raw: Record<string, unknown>
): ValidationResult<BookingActionInput> {
  const errors: ValidationErrors = {};

  const action = typeof raw.action === "string" ? raw.action.trim() : "";
  const reason = typeof raw.reason === "string" ? raw.reason.trim() : "";
  const expectedStatus =
    typeof raw.expectedStatus === "string" && raw.expectedStatus.trim()
      ? raw.expectedStatus.trim()
      : undefined;

  if (!(BOOKING_ACTIONS as readonly string[]).includes(action)) {
    errors.action = "invalidBookingAction";
  }

  if ((action === "cancel" || action === "decline") && reason.length < 5) {
    errors.reason = "cancellationReasonRequired";
  }

  if (action === "dispute" && reason.length < 10) {
    errors.reason = "disputeReasonRequired";
  }

  if (reason.length > 500) {
    errors.reason = "reasonTooLong";
  }

  if (
    expectedStatus !== undefined &&
    !(BOOKING_STATUSES as readonly string[]).includes(expectedStatus)
  ) {
    errors.expectedStatus = "invalidBookingStatus";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      action: action as BookingAction,
      reason: reason || undefined,
      expectedStatus: expectedStatus as BookingStatus | undefined,
    },
  };
}

export function validateBookingFilterBucket(
  value: string | null | undefined
): BookingFilterBucket {
  if (!value) return "all";
  const candidate = value.trim();
  if ((BOOKING_FILTER_BUCKETS as readonly string[]).includes(candidate)) {
    return candidate as BookingFilterBucket;
  }
  return "all";
}

export function buildBookingNotificationDedupeKey({
  bookingId,
  eventLabel,
  statusVersion,
}: {
  bookingId: string;
  eventLabel: string;
  statusVersion: number;
}): string {
  return `booking:${bookingId}:event:${eventLabel}:v${statusVersion}`;
}

/**
 * Translates database / RPC errors into safe HTTP codes and public messages without leaking raw DB internals.
 */
export function mapBookingRpcError(error: {
  code?: string;
  message?: string;
}): { statusCode: number; error: string } {
  const code = error.code ?? "";
  const msg = error.message ?? "";

  if (code === "23505" || /already exists|duplicate/i.test(msg)) {
    return {
      statusCode: 409,
      error: "A booking already exists for this application.",
    };
  }

  if (code === "40001" || code === "55P03" || /conflict:/i.test(msg)) {
    return {
      statusCode: 409,
      error:
        "This booking was updated by another request. Refresh to view the latest status.",
    };
  }

  if (code === "42501" || /unauthorized|authentication required/i.test(msg)) {
    return {
      statusCode: 403,
      error: "You are not authorized to perform this booking action.",
    };
  }

  if (code === "P0002" || /not found/i.test(msg)) {
    return {
      statusCode: 404,
      error: "Booking or application could not be found.",
    };
  }

  if (
    code === "22023" ||
    code === "23514" ||
    /accepted|work post|reason|capacity/i.test(msg)
  ) {
    return {
      statusCode: 400,
      error: "This booking request does not satisfy the workflow rules.",
    };
  }

  return {
    statusCode: 400,
    error: "Unable to process booking request right now.",
  };
}
