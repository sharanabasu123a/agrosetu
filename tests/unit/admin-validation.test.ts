import { describe, expect, it } from "vitest";
import {
  mapAdminRpcError,
  validateChatReportModerationInput,
  validateDisputeResolutionInput,
  validateFraudAlertReviewInput,
  validateUserSuspensionInput,
  validateVehicleDocDecisionInput,
  validateVerificationDecisionInput,
  validateVerificationSubmissionInput,
} from "@/lib/admin/validation";

const VALID_UUID_A = "11111111-1111-4111-8111-111111111111";
const VALID_UUID_B = "22222222-2222-4222-8222-222222222222";

describe("Phase 8 Admin validation & error mapping", () => {
  it("validates account suspension/restoration inputs and requires clear reason", () => {
    const missingReason = validateUserSuspensionInput({
      targetUserId: VALID_UUID_A,
      nextActive: false,
      reason: "no",
    });
    expect(missingReason.success).toBe(false);
    expect(missingReason.errors.reason).toBe("reasonRequired");

    const invalidUser = validateUserSuspensionInput({
      targetUserId: "not-a-uuid",
      nextActive: false,
      reason: "Repeated harassment in booking chat",
    });
    expect(invalidUser.success).toBe(false);
    expect(invalidUser.errors.targetUserId).toBe("invalidTargetUser");

    const ok = validateUserSuspensionInput({
      targetUserId: VALID_UUID_A,
      nextActive: false,
      reason: "Confirmed multiple spam reports",
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.nextActive).toBe(false);
  });

  it("validates user verification submission and decision rules", () => {
    const subOk = validateVerificationSubmissionInput({
      submissionNotes: "Mandya farmer society member card",
      documentPaths: [`${VALID_UUID_A}/card.pdf`],
    });
    expect(subOk.success).toBe(true);

    const subTooMany = validateVerificationSubmissionInput({
      submissionNotes: "docs",
      documentPaths: ["a", "b", "c", "d", "e"],
    });
    expect(subTooMany.success).toBe(false);

    const rejectWithoutReason = validateVerificationDecisionInput({
      requestId: VALID_UUID_B,
      nextStatus: "rejected",
      reason: "",
    });
    expect(rejectWithoutReason.success).toBe(false);
    expect(rejectWithoutReason.errors.reason).toBe("reasonRequired");

    const infoWithoutReason = validateVerificationDecisionInput({
      requestId: VALID_UUID_B,
      nextStatus: "needs_info",
      reason: "x",
    });
    expect(infoWithoutReason.success).toBe(false);

    const approveValid = validateVerificationDecisionInput({
      requestId: VALID_UUID_B,
      nextStatus: "approved",
      reason: "ID matches profile records",
      notes: "Checked RC/Panchayat details",
    });
    expect(approveValid.success).toBe(true);
  });

  it("validates vehicle document review decisions", () => {
    const bad = validateVehicleDocDecisionInput({
      documentId: VALID_UUID_A,
      nextStatus: "rejected",
      reason: "",
    });
    expect(bad.success).toBe(false);

    const good = validateVehicleDocDecisionInput({
      documentId: VALID_UUID_A,
      nextStatus: "approved",
      reason: "RC verified cleanly",
    });
    expect(good.success).toBe(true);
  });

  it("validates chat report moderation and optional account actions", () => {
    const missingNotes = validateChatReportModerationInput({
      reportId: VALID_UUID_A,
      nextStatus: "resolved",
      notes: "",
      accountAction: "none",
    });
    expect(missingNotes.success).toBe(false);

    const badAction = validateChatReportModerationInput({
      reportId: VALID_UUID_A,
      nextStatus: "resolved",
      notes: "Verified harassment evidence",
      accountAction: "delete_forever",
    });
    expect(badAction.success).toBe(false);

    const valid = validateChatReportModerationInput({
      reportId: VALID_UUID_A,
      nextStatus: "resolved",
      notes: "Verified abusive language in snapshot; suspended user",
      accountAction: "suspend_reported",
    });
    expect(valid.success).toBe(true);
  });

  it("validates dispute resolution decisions for work and vehicle bookings", () => {
    const bad = validateDisputeResolutionInput({
      bookingKind: "invalid",
      bookingId: VALID_UUID_A,
      action: "resolve_complete",
      reason: "Both parties confirmed completion",
    });
    expect(bad.success).toBe(false);

    const ok = validateDisputeResolutionInput({
      bookingKind: "vehicle",
      bookingId: VALID_UUID_A,
      action: "resolve_cancel",
      reason: "Machine broke down before start; resolved as cancelled",
    });
    expect(ok.success).toBe(true);
  });

  it("validates fraud alert reviews including mandatory false-positive notes", () => {
    const noNotes = validateFraudAlertReviewInput({
      alertId: VALID_UUID_A,
      nextStatus: "dismissed_false_positive",
      notes: "  ",
    });
    expect(noNotes.success).toBe(false);

    const dismissed = validateFraudAlertReviewInput({
      alertId: VALID_UUID_A,
      nextStatus: "dismissed_false_positive",
      notes: "Legitimate joint family fleet sharing district address",
    });
    expect(dismissed.success).toBe(true);
  });

  it("maps SQL errors cleanly without leaking internal database details", () => {
    expect(mapAdminRpcError({ code: "42501" })).toEqual({
      error: "Administrator authorization is required for this operation.",
      statusCode: 403,
    });
    expect(mapAdminRpcError({ code: "P0002" }).statusCode).toBe(404);
    expect(mapAdminRpcError({ code: "40001" }).statusCode).toBe(409);
  });
});
