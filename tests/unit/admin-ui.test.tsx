import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";
import AdminFraudAlertsClient from "@/components/admin/AdminFraudAlertsClient";
import AdminAuditLogsClient from "@/components/admin/AdminAuditLogsClient";
import AdminDisputesClient from "@/components/admin/AdminDisputesClient";
import AdminReportsClient from "@/components/admin/AdminReportsClient";
import type {
  AdminAuditLogItemRow,
  AdminBookingDisputeItemRow,
  AdminChatReportItemRow,
  AdminDashboardSummary,
  AdminFraudAlertItemRow,
} from "@/types";

const SAMPLE_SUMMARY: AdminDashboardSummary = {
  usersByRole: {
    farmer: 12,
    labour: 19,
    vehicle_owner: 5,
    admin: 1,
    total: 37,
    suspended: 2,
  },
  pendingVerifications: 4,
  pendingVehicleDocs: 3,
  activeWorkPosts: 9,
  activeVehicleListings: 6,
  workBookings: {
    total: 14,
    pending_confirmation: 2,
    confirmed: 3,
    in_progress: 2,
    completed: 5,
    cancelled: 1,
    disputed: 1,
  },
  vehicleBookings: {
    total: 8,
    pending: 1,
    accepted: 1,
    confirmed: 2,
    in_progress: 1,
    completed: 2,
    cancelled: 0,
    disputed: 1,
  },
  openChatReports: 2,
  openDisputes: 2,
  openFraudAlerts: 1,
};

describe("Phase 8 Admin Dashboard & Moderation UI (EN & KN)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders real overview metrics in English and Kannada without synthetic defaults", () => {
    const { rerender } = render(
      <AdminOverviewClient
        initialSummary={SAMPLE_SUMMARY}
        supabaseConfigured={true}
        language="en"
      />
    );
    expect(
      screen.getByText("Admin Moderation & Safety Center")
    ).toBeInTheDocument();
    expect(screen.getByText("37")).toBeInTheDocument();

    rerender(
      <AdminOverviewClient
        initialSummary={SAMPLE_SUMMARY}
        supabaseConfigured={true}
        language="kn"
      />
    );
    expect(
      screen.getByText("ಆಡಳಿತ ಮತ್ತು ಸುರಕ್ಷತಾ ಕೇಂದ್ರ")
    ).toBeInTheDocument();
  });

  it("renders advisory fraud signals notice & false-positive dismissal controls", () => {
    const alerts: AdminFraudAlertItemRow[] = [
      {
        id: "al-1",
        signal_type: "excessive_cancellations",
        severity: "medium",
        status: "open",
        target_user_id: "u-1",
        target_user_name: "Mahesh Kumar",
        target_user_role: "farmer",
        target_user_active: true,
        related_entity_type: "profile",
        related_entity_id: "u-1",
        reason: "Account has 3 booking cancellations in the last 30 days.",
        evidence_summary: { cancellations_30d: 3 },
        review_notes: null,
        reviewed_by: null,
        reviewed_at: null,
        created_at: "2026-12-29T00:00:00Z",
      },
    ];

    render(<AdminFraudAlertsClient initialAlerts={alerts} language="en" />);
    expect(screen.getByText(/never auto-ban accounts/i)).toBeInTheDocument();
    expect(screen.getByText("Dismiss False Positive")).toBeInTheDocument();
  });

  it("renders append-only audit ledger notice and switches separated work/vehicle dispute views", async () => {
    const logs: AdminAuditLogItemRow[] = [
      {
        id: "log-1",
        admin_id: "adm-1",
        admin_name: "Chief Moderator",
        action_type: "vehicle_doc_viewed",
        entity_type: "vehicle_document",
        entity_id: "doc-1",
        target_user_id: "u-2",
        target_user_name: "Ramesh Owner",
        decision: "signed_url_issued",
        reason: "Admin accessed short-lived private vehicle document signed URL",
        metadata: {},
        created_at: "2026-12-29T00:00:00Z",
      },
    ];

    render(<AdminAuditLogsClient initialLogs={logs} language="kn" />);
    expect(
      screen.getByText("ಬದಲಾಯಿಸಲಾಗದ ಆಡಳಿತ ಆಡಿಟ್ ಲಾಗ್")
    ).toBeInTheDocument();
    expect(screen.getByText("Chief Moderator")).toBeInTheDocument();

    const disputes: AdminBookingDisputeItemRow[] = [
      {
        booking_kind_out: "work",
        booking_id: "wb-1",
        title: "Sugarcane Harvest Crew",
        farmer_id: "f-1",
        farmer_name: "Basavaraj",
        counterpart_id: "l-1",
        counterpart_name: "Siddappa",
        counterpart_role: "labour",
        agreed_amount: 600,
        rate_unit: "daily",
        dispute_reason: "Half day rain interruption settlement",
        disputed_at: "2026-12-29T00:00:00Z",
        created_at: "2026-12-29T00:00:00Z",
      },
    ];
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true, disputes: [] }), { status: 200 })
    );
    render(<AdminDisputesClient initialDisputes={disputes} language="en" />);
    expect(screen.getByText("Work Booking (1)")).toBeInTheDocument();
    expect(screen.getByText("Vehicle Rental (0)")).toBeInTheDocument();
    expect(screen.getByText("Sugarcane Harvest Crew")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Vehicle Rental" }));
    await waitFor(() => {
      expect(screen.queryByText("Sugarcane Harvest Crew")).not.toBeInTheDocument();
    });

    const reports: AdminChatReportItemRow[] = [
      {
        id: "rep-1",
        reporter_id: "f-1",
        reporter_name: "Basavaraj",
        reported_user_id: "l-2",
        reported_user_name: "Unknown Caller",
        reported_user_active: true,
        conversation_id: "conv-1",
        message_id: "msg-1",
        reason_code: "off_platform_payment",
        details: "Asked for advance UPI transfer outside booking terms",
        evidence_snapshot: { excerpt: "Send UPI advance before arrival" },
        status: "open",
        moderation_notes: null,
        moderation_action: null,
        reviewed_by: null,
        reviewed_at: null,
        created_at: "2026-12-29T00:00:00Z",
      },
    ];
    render(<AdminReportsClient initialReports={reports} language="en" />);
    expect(screen.getByText(/Send UPI advance before arrival/)).toBeInTheDocument();
    expect(
      screen.getByText(/database-locked and cannot be edited/i)
    ).toBeInTheDocument();
  });
});
