import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import ConversationListClient from "@/components/chat/ConversationListClient";
import ChatRoomClient from "@/components/chat/ChatRoomClient";
import type {
  ConversationDetailRow,
  ConversationListItemRow,
} from "@/types";
import type { HydratedChatMessage } from "@/services/chat";

function buildConversationDetail(
  overrides: Partial<ConversationDetailRow> = {}
): ConversationDetailRow {
  return {
    id: "conv-1",
    booking_type: "work",
    booking_id: "bk-1",
    work_post_id: "post-1",
    vehicle_booking_id: null,
    vehicle_id: null,
    booking_status: "confirmed",
    scheduled_start_date: "2027-02-12",
    agreed_wage_type: "daily",
    agreed_wage_amount: 800,
    worker_count: 1,
    agreed_duration_value: 3,
    agreed_duration_unit: "days",
    post_title: "Areca Nut Harvesting",
    post_category: "harvesting",
    post_district: "Shivamogga",
    post_taluk: "Sagara",
    post_village: "Keladi",
    farmer_id: "farmer-1",
    labour_id: "labour-1",
    vehicle_owner_id: null,
    counterpart_id: "labour-1",
    counterpart_name: "Mahesh Gowda",
    counterpart_role: "labour",
    counterpart_verified: true,
    counterpart_district: "Shivamogga",
    counterpart_taluk: "Sagara",
    my_last_read_at: "2026-12-29T10:00:00Z",
    counterpart_last_read_at: "2026-12-29T10:05:00Z",
    is_read_only: false,
    blocked_by_me: false,
    blocked_by_counterpart: false,
    created_at: "2026-12-29T09:50:00Z",
    ...overrides,
  };
}

describe("Phase 6 Chat & Messaging UI", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders conversation list with unread badge, empty state, and Kannada switching", () => {
    const conversations: ConversationListItemRow[] = [
      {
        id: "conv-1",
        booking_type: "work",
        booking_id: "bk-1",
        work_post_id: "post-1",
        vehicle_booking_id: null,
        vehicle_id: null,
        booking_status: "confirmed",
        scheduled_start_date: "2027-02-12",
        agreed_wage_type: "daily",
        agreed_wage_amount: 800,
        worker_count: 1,
        post_title: "Areca Nut Harvesting",
        post_category: "harvesting",
        farmer_id: "farmer-1",
        labour_id: "labour-1",
        vehicle_owner_id: null,
        counterpart_id: "labour-1",
        counterpart_name: "Mahesh Gowda",
        counterpart_role: "labour",
        counterpart_verified: true,
        counterpart_district: "Shivamogga",
        counterpart_taluk: "Sagara",
        last_message_at: "2026-12-29T10:10:00Z",
        last_message_preview: "Will reach Keladi farm at 7 AM.",
        last_sender_id: "labour-1",
        unread_count: 2,
        is_read_only: false,
        blocked_by_me: false,
        blocked_by_counterpart: false,
        created_at: "2026-12-29T09:50:00Z",
      },
    ];

    render(
      <ConversationListClient
        viewerId="farmer-1"
        viewerRole="farmer"
        initialConversations={conversations}
      />
    );

    expect(screen.getByText("Mahesh Gowda")).toBeInTheDocument();
    expect(screen.getByText(/2 unread/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    expect(screen.getByText("ಸಂದೇಶಗಳು ಮತ್ತು ಕೆಲಸದ ಚಾಟ್‌ಗಳು")).toBeInTheDocument();
  });

  it("displays read receipts, booking summary, and performs safe optimistic rollback on failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: "Messaging temporarily unavailable.",
        }),
        { status: 500 }
      )
    );

    const messages: HydratedChatMessage[] = [
      {
        id: "m-1",
        conversationId: "conv-1",
        senderId: "farmer-1",
        body: "Please arrive by 7 AM.",
        hasAttachments: false,
        clientMessageId: "cid-1",
        deliveredAt: "2026-12-29T10:00:00Z",
        createdAt: "2026-12-29T10:00:00Z",
        attachments: [],
      },
    ];

    render(
      <ChatRoomClient
        initialDetail={buildConversationDetail()}
        initialMessages={messages}
        initialHasMore={false}
        initialNextCursor={null}
        viewerId="farmer-1"
      />
    );

    // Booking summary + read receipt shown
    expect(screen.getByText("Areca Nut Harvesting")).toBeInTheDocument();
    expect(screen.getByText("Read")).toBeInTheDocument();
    expect(
      screen.getByText(/does not modify booking status/i)
    ).toBeInTheDocument();

    // Send message that fails -> rolls back optimistic bubble and restores draft text
    const input = screen.getByLabelText(/Type a message/i) as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: "Bring harvesting tools" } });
    fireEvent.click(screen.getByRole("button", { name: /Send/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Messaging temporarily unavailable.")
      ).toBeInTheDocument();
    });

    // Draft restored safely & failed message rolled back from thread
    expect(input.value).toBe("Bring harvesting tools");
    expect(
      screen.queryByText("Bring harvesting tools", { selector: "p" })
    ).not.toBeInTheDocument();
  });

  it("disables composer on read-only completed bookings and supports report modal", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          ok: true,
          report: { id: "r-1", status: "open" },
        }),
        { status: 201 }
      )
    );

    render(
      <ChatRoomClient
        initialDetail={buildConversationDetail({
          booking_status: "completed",
          is_read_only: true,
        })}
        initialMessages={[]}
        initialHasMore={false}
        initialNextCursor={null}
        viewerId="farmer-1"
      />
    );

    expect(screen.getByText(/booking is closed/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Type a message/i)).toBeDisabled();

    // Open Report dialog and validate minimum details length
    fireEvent.click(screen.getByRole("button", { name: /Report Conversation/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Submit Report/i }));
    expect(screen.getByText(/at least 10 characters/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Details/i), {
      target: { value: "Repeated spam messages after job completion" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Report/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/chat/conv-1/report",
        expect.objectContaining({ method: "POST" })
      );
    });
  });
});
