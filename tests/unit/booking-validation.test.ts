// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  buildBookingNotificationDedupeKey,
  getAllowedNextBookingStatuses,
  getPermittedBookingActions,
  isValidBookingTransition,
  mapBookingRpcError,
  matchesBookingBucket,
  validateBookingActionInput,
  validateBookingFilterBucket,
  validateCreateBookingInput,
} from "@/lib/booking/validation";

describe("Phase 5 Booking Validation, Transitions & Permissions", () => {
  it("enforces valid and invalid booking status transitions", () => {
    expect(isValidBookingTransition("pending_confirmation", "confirmed")).toBe(true);
    expect(isValidBookingTransition("pending_confirmation", "cancelled")).toBe(true);
    expect(isValidBookingTransition("confirmed", "in_progress")).toBe(true);
    expect(isValidBookingTransition("in_progress", "completed")).toBe(true);
    expect(isValidBookingTransition("in_progress", "disputed")).toBe(true);
    expect(isValidBookingTransition("completed", "disputed")).toBe(true);
    expect(isValidBookingTransition("disputed", "completed")).toBe(true);
    expect(isValidBookingTransition("disputed", "cancelled")).toBe(true);

    // Invalid skips and terminal locks
    expect(isValidBookingTransition("pending_confirmation", "completed")).toBe(false);
    expect(isValidBookingTransition("pending_confirmation", "in_progress")).toBe(false);
    expect(isValidBookingTransition("cancelled", "confirmed")).toBe(false);
    expect(isValidBookingTransition("completed", "cancelled")).toBe(false);
    expect(getAllowedNextBookingStatuses("cancelled")).toEqual([]);
  });

  it("computes role-based permitted booking actions accurately", () => {
    // When Farmer created booking, Farmer confirmed; Labourer can confirm or decline
    expect(
      getPermittedBookingActions({
        role: "farmer",
        status: "pending_confirmation",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: null,
      })
    ).toEqual(["cancel"]);

    expect(
      getPermittedBookingActions({
        role: "labour",
        status: "pending_confirmation",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: null,
      })
    ).toEqual(["confirm", "decline"]);

    // When Farmer hasn't stamped confirmation yet, Farmer gets confirm option
    expect(
      getPermittedBookingActions({
        role: "farmer",
        status: "pending_confirmation",
        farmerConfirmedAt: null,
        labourConfirmedAt: "2026-12-29T10:00:00Z",
      })
    ).toEqual(["confirm", "cancel"]);

    // Confirmed state actions
    expect(
      getPermittedBookingActions({
        role: "farmer",
        status: "confirmed",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: "2026-12-29T10:05:00Z",
      })
    ).toEqual(["start", "cancel", "dispute"]);

    expect(
      getPermittedBookingActions({
        role: "labour",
        status: "confirmed",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: "2026-12-29T10:05:00Z",
      })
    ).toEqual(["cancel", "dispute"]);

    // In-progress actions permit both parties to complete where workflow allows, and raise dispute
    expect(
      getPermittedBookingActions({
        role: "labour",
        status: "in_progress",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: "2026-12-29T10:05:00Z",
      })
    ).toEqual(["complete", "dispute"]);

    // Disputed lock: only admin can resolve
    expect(
      getPermittedBookingActions({
        role: "farmer",
        status: "disputed",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: "2026-12-29T10:05:00Z",
      })
    ).toEqual([]);
    expect(
      getPermittedBookingActions({
        role: "admin",
        status: "disputed",
        farmerConfirmedAt: "2026-12-29T10:00:00Z",
        labourConfirmedAt: "2026-12-29T10:05:00Z",
      })
    ).toEqual(["resolve_complete", "resolve_cancel"]);
  });

  it("validates cancellation reasons, dispute reasons, creation payloads, and filter buckets", () => {
    expect(
      validateBookingActionInput({ action: "cancel", reason: "no" }).success
    ).toBe(false);
    expect(
      validateBookingActionInput({
        action: "decline",
        reason: "Already booked elsewhere",
      }).success
    ).toBe(true);
    expect(
      validateBookingActionInput({
        action: "dispute",
        reason: "too short",
      }).success
    ).toBe(false);
    expect(
      validateBookingActionInput({
        action: "dispute",
        reason: "Agreed wage payment did not match terms",
      }).success
    ).toBe(true);

    expect(
      validateCreateBookingInput({
        applicationId: "app-1",
        workerCount: 0,
      }).success
    ).toBe(false);
    expect(
      validateCreateBookingInput({
        applicationId: "app-1",
        workPostId: "post-1",
        workerCount: 3,
        agreedTerms: "Lunch + 7 AM start",
      })
    ).toMatchObject({
      success: true,
      data: {
        applicationId: "app-1",
        workPostId: "post-1",
        workerCount: 3,
        agreedTerms: "Lunch + 7 AM start",
      },
    });

    expect(validateBookingFilterBucket("upcoming")).toBe("upcoming");
    expect(validateBookingFilterBucket("invalid_tab")).toBe("all");
    expect(matchesBookingBucket("pending_confirmation", "upcoming")).toBe(true);
    expect(matchesBookingBucket("confirmed", "upcoming")).toBe(true);
    expect(matchesBookingBucket("in_progress", "active")).toBe(true);
    expect(matchesBookingBucket("disputed", "active")).toBe(true);
    expect(matchesBookingBucket("completed", "completed")).toBe(true);
    expect(matchesBookingBucket("cancelled", "cancelled")).toBe(true);
  });

  it("generates deterministic notification dedupe keys and masks raw PostgreSQL errors", () => {
    expect(
      buildBookingNotificationDedupeKey({
        bookingId: "bk-1",
        eventLabel: "confirmed",
        statusVersion: 2,
      })
    ).toBe("booking:bk-1:event:confirmed:v2");

    expect(mapBookingRpcError({ code: "23505" }).statusCode).toBe(409);
    expect(mapBookingRpcError({ code: "40001" }).statusCode).toBe(409);
    expect(mapBookingRpcError({ code: "42501" }).statusCode).toBe(403);
    expect(mapBookingRpcError({ code: "P0002" }).statusCode).toBe(404);

    // Ensure internal Postgres detail is not leaked cleanly
    const unknown = mapBookingRpcError({
      code: "XX000",
      message: 'internal pg detail on relation "work_bookings_secret"',
    });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.error).not.toContain("work_bookings_secret");
  });
});
