import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingDetailRow,
  BookingEventRow,
  BookingListItemRow,
  Database,
  NotificationRow,
  WorkBookingRow,
} from "@/types";
import {
  mapBookingRpcError,
  type BookingActionInput,
  type BookingFilterBucket,
} from "@/lib/booking/validation";

const PHONE_VISIBLE_STATUSES = new Set(["confirmed", "in_progress", "disputed"]);

export function sanitizeBookingListItem(
  row: BookingListItemRow
): BookingListItemRow {
  const showPhone = PHONE_VISIBLE_STATUSES.has(row.status);
  return {
    ...row,
    agreed_wage_amount: Number(row.agreed_wage_amount),
    counterpart_phone: showPhone ? row.counterpart_phone : null,
    cancellation_reason:
      row.status === "cancelled" ? row.cancellation_reason : null,
    dispute_reason: row.status === "disputed" ? row.dispute_reason : null,
  };
}

export function sanitizeBookingDetail(
  row: BookingDetailRow,
  viewerId: string
): BookingDetailRow {
  const showPhone = PHONE_VISIBLE_STATUSES.has(row.status);
  const canSeeExact =
    row.farmer_id === viewerId ||
    (Boolean(row.location_is_exact) && PHONE_VISIBLE_STATUSES.has(row.status));

  return {
    ...row,
    agreed_wage_amount: Number(row.agreed_wage_amount),
    counterpart_phone: showPhone ? row.counterpart_phone : null,
    cancellation_reason:
      row.status === "cancelled" ? row.cancellation_reason : null,
    cancelled_by: row.status === "cancelled" ? row.cancelled_by : null,
    dispute_reason: row.status === "disputed" ? row.dispute_reason : null,
    disputed_by: row.status === "disputed" ? row.disputed_by : null,
    exact_latitude: canSeeExact ? row.exact_latitude : null,
    exact_longitude: canSeeExact ? row.exact_longitude : null,
    location_is_exact: canSeeExact,
  };
}

export async function fetchMyBookings(
  supabase: SupabaseClient<Database>,
  filterBucket: BookingFilterBucket = "all"
): Promise<{ bookings: BookingListItemRow[]; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("get_my_bookings", {
    filter_bucket: filterBucket,
  });

  if (error) {
    const mapped = mapBookingRpcError(error);
    return { bookings: [], error: mapped.error, statusCode: mapped.statusCode };
  }

  const rows = ((data ?? []) as BookingListItemRow[]).map(sanitizeBookingListItem);
  return { bookings: rows };
}

export async function fetchBookingDetail(
  supabase: SupabaseClient<Database>,
  bookingId: string,
  viewerId: string
): Promise<{
  detail: BookingDetailRow | null;
  events: BookingEventRow[];
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("get_booking_detail", {
    target_booking_id: bookingId,
  });

  if (error) {
    const mapped = mapBookingRpcError(error);
    return {
      detail: null,
      events: [],
      error: mapped.error,
      statusCode: mapped.statusCode,
    };
  }

  const rawDetail =
    Array.isArray(data) && data.length > 0 ? (data[0] as BookingDetailRow) : null;

  if (!rawDetail) {
    return { detail: null, events: [], statusCode: 404 };
  }

  const { data: eventRows } = await supabase
    .from("booking_events")
    .select("*")
    .eq("booking_id", bookingId)
    .order("created_at", { ascending: false });

  return {
    detail: sanitizeBookingDetail(rawDetail, viewerId),
    events: (eventRows ?? []) as BookingEventRow[],
  };
}

export async function executeBookingAction(
  supabase: SupabaseClient<Database>,
  bookingId: string,
  input: BookingActionInput
): Promise<{ booking?: WorkBookingRow; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("transition_booking_status", {
    target_booking_id: bookingId,
    booking_action: input.action,
    action_reason: input.reason ?? null,
    expected_status: input.expectedStatus ?? null,
  });

  if (error || !data) {
    const mapped = mapBookingRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { booking: data as WorkBookingRow };
}

export async function fetchMyNotifications(
  supabase: SupabaseClient<Database>,
  recipientId: string,
  options: { unreadOnly?: boolean; limit?: number } = {}
): Promise<{ notifications: NotificationRow[]; unreadCount: number }> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 50);

  let query = supabase
    .from("notifications")
    .select("*")
    .eq("recipient_id", recipientId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (options.unreadOnly) {
    query = query.is("read_at", null);
  }

  const { data, error } = await query;
  if (error || !data) {
    return { notifications: [], unreadCount: 0 };
  }

  const rows = data as NotificationRow[];
  const unreadCount = rows.filter((n) => !n.read_at).length;
  return { notifications: rows, unreadCount };
}

export async function markNotificationsRead(
  supabase: SupabaseClient<Database>,
  notificationId?: string | null
): Promise<{ updatedCount: number; error?: string }> {
  const { data, error } = await supabase.rpc("mark_notification_read", {
    target_notification_id: notificationId ?? null,
  });

  if (error) {
    const mapped = mapBookingRpcError(error);
    return { updatedCount: 0, error: mapped.error };
  }

  return { updatedCount: Number(data ?? 0) };
}
