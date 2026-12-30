import type {
  ChatReportStatus,
  FraudAlertStatus,
  VehicleDocReviewStatus,
  VerificationRequestStatus,
} from "@/types";
import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const VERIFICATION_DECISIONS: readonly Exclude<
  VerificationRequestStatus,
  "pending"
>[] = ["approved", "rejected", "needs_info"] as const;

export const VEHICLE_DOC_DECISIONS: readonly Exclude<
  VehicleDocReviewStatus,
  "pending"
>[] = ["approved", "rejected", "needs_info"] as const;

export const CHAT_REPORT_DECISIONS: readonly Exclude<ChatReportStatus, "open">[] = [
  "reviewed",
  "resolved",
  "dismissed",
] as const;

export const CHAT_REPORT_ACCOUNT_ACTIONS = [
  "none",
  "warned",
  "suspend_reported",
  "restore_reported",
] as const;

export type ChatReportAccountAction =
  (typeof CHAT_REPORT_ACCOUNT_ACTIONS)[number];

export const DISPUTE_RESOLUTION_ACTIONS = [
  "resolve_complete",
  "resolve_cancel",
] as const;

export type DisputeResolutionAction =
  (typeof DISPUTE_RESOLUTION_ACTIONS)[number];

export const FRAUD_ALERT_DECISIONS: readonly Exclude<FraudAlertStatus, "open">[] = [
  "reviewed",
  "dismissed_false_positive",
  "resolved",
] as const;

export interface UserSuspensionInput {
  targetUserId: string;
  nextActive: boolean;
  reason: string;
}

export interface VerificationSubmissionInput {
  submissionNotes: string;
  documentPaths: string[];
}

export interface VerificationDecisionInput {
  requestId: string;
  nextStatus: Exclude<VerificationRequestStatus, "pending">;
  reason: string;
  notes: string;
}

export interface VehicleDocDecisionInput {
  documentId: string;
  nextStatus: Exclude<VehicleDocReviewStatus, "pending">;
  reason: string;
}

export interface ChatReportModerationInput {
  reportId: string;
  nextStatus: Exclude<ChatReportStatus, "open">;
  notes: string;
  accountAction: ChatReportAccountAction;
}

export interface DisputeResolutionInput {
  bookingKind: "work" | "vehicle";
  bookingId: string;
  action: DisputeResolutionAction;
  reason: string;
}

export interface FraudAlertReviewInput {
  alertId: string;
  nextStatus: Exclude<FraudAlertStatus, "open">;
  notes: string;
}

function isNonEmptyId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value.trim());
}

export function validateUserSuspensionInput(
  input: Record<string, unknown>
): ValidationResult<UserSuspensionInput> {
  const errors: ValidationErrors = {};
  const targetUserId = String(input.targetUserId ?? "").trim();
  const nextActive = input.nextActive;
  const reason = String(input.reason ?? "").trim();

  if (!isNonEmptyId(targetUserId)) {
    errors.targetUserId = "invalidTargetUser";
  }
  if (typeof nextActive !== "boolean") {
    errors.nextActive = "invalidAccountState";
  }
  if (reason.length < 3 || reason.length > 500) {
    errors.reason = "reasonRequired";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      targetUserId,
      nextActive: nextActive as boolean,
      reason,
    },
  };
}

export function validateVerificationSubmissionInput(
  input: Record<string, unknown>
): ValidationResult<VerificationSubmissionInput> {
  const errors: ValidationErrors = {};
  const submissionNotes = String(input.submissionNotes ?? "").trim();
  const rawPaths = Array.isArray(input.documentPaths) ? input.documentPaths : [];

  if (submissionNotes.length > 1000) {
    errors.submissionNotes = "notesTooLong";
  }

  const documentPaths: string[] = [];
  for (const item of rawPaths) {
    if (typeof item === "string" && item.trim().length > 0) {
      documentPaths.push(item.trim());
    }
  }
  if (documentPaths.length > 4) {
    errors.documentPaths = "tooManyDocuments";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      submissionNotes,
      documentPaths,
    },
  };
}

export function validateVerificationDecisionInput(
  input: Record<string, unknown>
): ValidationResult<VerificationDecisionInput> {
  const errors: ValidationErrors = {};
  const requestId = String(input.requestId ?? "").trim();
  const nextStatus = String(input.nextStatus ?? "").trim();
  const reason = String(input.reason ?? "").trim();
  const notes = String(input.notes ?? "").trim();

  if (!isNonEmptyId(requestId)) {
    errors.requestId = "invalidRequestId";
  }
  if (
    !(VERIFICATION_DECISIONS as readonly string[]).includes(nextStatus)
  ) {
    errors.nextStatus = "invalidDecisionStatus";
  }
  if (
    (nextStatus === "rejected" || nextStatus === "needs_info") &&
    reason.length < 3
  ) {
    errors.reason = "reasonRequired";
  }
  if (reason.length > 1000) {
    errors.reason = "reasonTooLong";
  }
  if (notes.length > 1000) {
    errors.notes = "notesTooLong";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      requestId,
      nextStatus: nextStatus as Exclude<VerificationRequestStatus, "pending">,
      reason,
      notes,
    },
  };
}

export function validateVehicleDocDecisionInput(
  input: Record<string, unknown>
): ValidationResult<VehicleDocDecisionInput> {
  const errors: ValidationErrors = {};
  const documentId = String(input.documentId ?? "").trim();
  const nextStatus = String(input.nextStatus ?? "").trim();
  const reason = String(input.reason ?? "").trim();

  if (!isNonEmptyId(documentId)) {
    errors.documentId = "invalidDocumentId";
  }
  if (!(VEHICLE_DOC_DECISIONS as readonly string[]).includes(nextStatus)) {
    errors.nextStatus = "invalidDecisionStatus";
  }
  if (
    (nextStatus === "rejected" || nextStatus === "needs_info") &&
    reason.length < 3
  ) {
    errors.reason = "reasonRequired";
  }
  if (reason.length > 1000) {
    errors.reason = "reasonTooLong";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      documentId,
      nextStatus: nextStatus as Exclude<VehicleDocReviewStatus, "pending">,
      reason,
    },
  };
}

export function validateChatReportModerationInput(
  input: Record<string, unknown>
): ValidationResult<ChatReportModerationInput> {
  const errors: ValidationErrors = {};
  const reportId = String(input.reportId ?? "").trim();
  const nextStatus = String(input.nextStatus ?? "").trim();
  const notes = String(input.notes ?? "").trim();
  const accountAction = String(input.accountAction ?? "none").trim();

  if (!isNonEmptyId(reportId)) {
    errors.reportId = "invalidReportId";
  }
  if (!(CHAT_REPORT_DECISIONS as readonly string[]).includes(nextStatus)) {
    errors.nextStatus = "invalidDecisionStatus";
  }
  if (
    (nextStatus === "resolved" || nextStatus === "dismissed") &&
    notes.length < 3
  ) {
    errors.notes = "reasonRequired";
  }
  if (notes.length > 1000) {
    errors.notes = "notesTooLong";
  }
  if (
    !(CHAT_REPORT_ACCOUNT_ACTIONS as readonly string[]).includes(accountAction)
  ) {
    errors.accountAction = "invalidAccountAction";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      reportId,
      nextStatus: nextStatus as Exclude<ChatReportStatus, "open">,
      notes,
      accountAction: accountAction as ChatReportAccountAction,
    },
  };
}

export function validateDisputeResolutionInput(
  input: Record<string, unknown>
): ValidationResult<DisputeResolutionInput> {
  const errors: ValidationErrors = {};
  const bookingKind = String(input.bookingKind ?? "").trim();
  const bookingId = String(input.bookingId ?? "").trim();
  const action = String(input.action ?? "").trim();
  const reason = String(input.reason ?? "").trim();

  if (bookingKind !== "work" && bookingKind !== "vehicle") {
    errors.bookingKind = "invalidBookingKind";
  }
  if (!isNonEmptyId(bookingId)) {
    errors.bookingId = "invalidBookingId";
  }
  if (!(DISPUTE_RESOLUTION_ACTIONS as readonly string[]).includes(action)) {
    errors.action = "invalidDisputeAction";
  }
  if (reason.length < 3 || reason.length > 500) {
    errors.reason = "reasonRequired";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      bookingKind: bookingKind as "work" | "vehicle",
      bookingId,
      action: action as DisputeResolutionAction,
      reason,
    },
  };
}

export function validateFraudAlertReviewInput(
  input: Record<string, unknown>
): ValidationResult<FraudAlertReviewInput> {
  const errors: ValidationErrors = {};
  const alertId = String(input.alertId ?? "").trim();
  const nextStatus = String(input.nextStatus ?? "").trim();
  const notes = String(input.notes ?? "").trim();

  if (!isNonEmptyId(alertId)) {
    errors.alertId = "invalidAlertId";
  }
  if (!(FRAUD_ALERT_DECISIONS as readonly string[]).includes(nextStatus)) {
    errors.nextStatus = "invalidDecisionStatus";
  }
  if (
    (nextStatus === "dismissed_false_positive" || nextStatus === "resolved") &&
    notes.length < 3
  ) {
    errors.notes = "reasonRequired";
  }
  if (notes.length > 1000) {
    errors.notes = "notesTooLong";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      alertId,
      nextStatus: nextStatus as Exclude<FraudAlertStatus, "open">,
      notes,
    },
  };
}

export function mapAdminRpcError(error: {
  code?: string;
  message?: string;
}): { error: string; statusCode: number } {
  const code = error.code ?? "";
  const msg = (error.message ?? "").toLowerCase();

  if (code === "42501" || msg.includes("forbidden") || msg.includes("unauthorized")) {
    return {
      error: "Administrator authorization is required for this operation.",
      statusCode: 403,
    };
  }
  if (code === "P0002" || msg.includes("not found")) {
    return {
      error: "Requested moderation record was not found.",
      statusCode: 404,
    };
  }
  if (code === "40001" || msg.includes("conflict") || msg.includes("not disputed")) {
    return {
      error: "This record changed state elsewhere. Please refresh and try again.",
      statusCode: 409,
    };
  }
  if (code === "22023" || msg.includes("required") || msg.includes("unsupported")) {
    return {
      error: error.message ?? "Invalid moderation input.",
      statusCode: 400,
    };
  }

  return {
    error: "Unable to complete administrative action. Please try again.",
    statusCode: 500,
  };
}
