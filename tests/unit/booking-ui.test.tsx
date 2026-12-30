import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import BookingDashboard from "@/components/booking/BookingDashboard";
import BookingDetailClient from "@/components/booking/BookingDetailClient";
import type {
  BookingDetailRow,
  BookingEventRow,
  BookingListItemRow,
  NotificationRow,
} from "@/types";

function buildBookingItem(
  overrides: Partial<BookingListItemRow> = {}
): BookingListItemRow {
  return {
    id: "bk-1",
    work_post_id: "post-1",
    application_id: "app-1",
    farmer_id: "farmer-1",
    labour_id: "labour-1",
    status: "pending_confirmation",
    scheduled_start_date: "2027-02-10",
    agreed_wage_type: "daily",
    agreed_wage_amount: 750,
    worker_count: 1,
    agreed_duration_value: 3,
    agreed_duration_unit: "days",
    agreed_terms: "Meals provided on site",
    notes: null,
    farmer_confirmed_at: "2026-12-29T09:00:00Z",
    labour_confirmed_at: null,
    confirmed_at: null,
    started_at: null,
    completed_at: null,
    cancelled_at: null,
    cancellation_reason: null,
    disputed_at: null,
    dispute_reason: null,
    status_version: 1,
    created_at: "2026-12-29T09:00:00Z",
    updated_at: "2026-12-29T09:00:00Z",
    post_title: "Sugarcane Harvesting 6 Acres",
    post_category: "harvesting",
    post_state: "Karnataka",
    post_district: "Mandya",
    post_taluk: "Maddur",
    post_village: "Koppa",
    post_location_label: null,
    counterpart_id: "farmer-1",
    counterpart_name: "Basavaraj Patil",
    counterpart_role: "farmer",
    counterpart_verified: true,
    counterpart_district: "Mandya",
    counterpart_taluk: "Maddur",
    counterpart_village: "Koppa",
    counterpart_phone: null,
    ...overrides,
  };
}

function buildBookingDetail(
  overrides: Partial<BookingDetailRow> = {}
): BookingDetailRow {
  return {
    ...buildBookingItem(),
    cancelled_by: null,
    disputed_by: null,
    post_description: "Report at Koppa east plot by 7 AM.",
    approx_latitude: 12.712,
    approx_longitude: 76.982,
    exact_latitude: null,
    exact_longitude: null,
    location_is_exact: false,
    counterpart_skills: ["Harvesting"],
    counterpart_experience_years: 6,
    ...overrides,
  };
}

describe("Phase 5 Booking System UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("filters bookings into Upcoming, Active, Completed, and Cancelled tabs and toggles Kannada", () => {
    const bookings: BookingListItemRow[] = [
      buildBookingItem({
        id: "b-1",
        post_title: "Upcoming Harvest",
        status: "pending_confirmation",
      }),
      buildBookingItem({
        id: "b-2",
        post_title: "Ongoing Weeding",
        status: "in_progress",
      }),
      buildBookingItem({
        id: "b-3",
        post_title: "Finished Ploughing",
        status: "completed",
      }),
      buildBookingItem({
        id: "b-4",
        post_title: "Cancelled Spraying",
        status: "cancelled",
        cancellation_reason: "Heavy rainfall delayed schedule",
      }),
    ];

    const notifications: NotificationRow[] = [
      {
        id: "n-1",
        recipient_id: "farmer-1",
        actor_id: "labour-1",
        booking_id: "b-1",
        work_post_id: "post-1",
        conversation_id: null,
        vehicle_booking_id: null,
        vehicle_id: null,
        event_type: "booking_created",
        title: "New booking created",
        body: "Waiting for worker response.",
        dedupe_key: "booking:b-1:created:v1",
        read_at: null,
        created_at: "2026-12-29T09:00:00Z",
      },
    ];

    render(
      <BookingDashboard
        viewerId="farmer-1"
        viewerRole="farmer"
        initialBookings={bookings}
        initialNotifications={notifications}
      />
    );

    expect(screen.getByText("Upcoming Harvest")).toBeInTheDocument();
    expect(screen.getByText("Ongoing Weeding")).toBeInTheDocument();
    expect(screen.getByText("Heavy rainfall delayed schedule")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Active \(1\)/i }));
    expect(screen.queryByText("Upcoming Harvest")).not.toBeInTheDocument();
    expect(screen.getByText("Ongoing Weeding")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Completed \(1\)/i }));
    expect(screen.getByText("Finished Ploughing")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Cancelled \(1\)/i }));
    expect(screen.getByText("Cancelled Spraying")).toBeInTheDocument();

    // Switch to Kannada
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ರೈತ ಕೆಲಸದ ಬುಕಿಂಗ್‌ಗಳು")).toBeInTheDocument();
  });

  it("opens confirmation dialog for Labourer confirm/decline, enforces cancellation reason, and executes API", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      const sUrl = String(url);
      if (sUrl.includes("/action")) {
        return new Response(
          JSON.stringify({
            ok: true,
            booking: { id: "bk-1", status: "cancelled" },
          }),
          { status: 200 }
        );
      }
      if (sUrl.includes("/api/bookings")) {
        return new Response(
          JSON.stringify({
            ok: true,
            detail: buildBookingDetail({
              status: "cancelled",
              cancellation_reason: "Weather conflict at home",
            }),
            events: [],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });

    const events: BookingEventRow[] = [
      {
        id: "ev-1",
        booking_id: "bk-1",
        actor_id: "farmer-1",
        actor_role: "farmer",
        event_type: "created",
        from_status: null,
        to_status: "pending_confirmation",
        reason: null,
        created_at: "2026-12-29T09:00:00Z",
      },
    ];

    render(
      <BookingDetailClient
        initialDetail={buildBookingDetail()}
        initialEvents={events}
        viewerRole="labour"
        viewerId="labour-1"
      />
    );

    // Phone locked notice shown before confirmation
    expect(
      screen.getByText(/Phone number unlocks once both parties confirm/i)
    ).toBeInTheDocument();

    // Open Decline modal
    fireEvent.click(screen.getByRole("button", { name: /Decline Booking/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // Submitting without reason shows validation error
    fireEvent.click(screen.getByRole("button", { name: /Confirm Action/i }));
    expect(
      screen.getByText(/at least 5 characters/i)
    ).toBeInTheDocument();

    // Provide valid reason and submit
    fireEvent.change(screen.getByLabelText(/Reason/i), {
      target: { value: "Weather conflict at home" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Confirm Action/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/bookings/bk-1/action",
        expect.objectContaining({
          method: "POST",
        })
      );
    });
  });

  it("renders empty state on dashboard cleanly when no bookings exist", () => {
    render(
      <BookingDashboard
        viewerId="labour-1"
        viewerRole="labour"
        initialBookings={[]}
        initialNotifications={[]}
      />
    );

    expect(screen.getByText("My Work Bookings")).toBeInTheDocument();
    expect(screen.getByText(/No bookings in this view yet/i)).toBeInTheDocument();
  });
});
