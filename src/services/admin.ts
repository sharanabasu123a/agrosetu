import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AdminAuditLogItemRow,
  AdminBookingDisputeItemRow,
  AdminChatReportItemRow,
  AdminDashboardSummary,
  AdminFraudAlertItemRow,
  AdminUserListItemRow,
  AdminVehicleDocumentItemRow,
  AdminVerificationRequestItemRow,
  Database,
} from "@/types";
import {
  mapAdminRpcError,
  type ChatReportModerationInput,
  type DisputeResolutionInput,
  type FraudAlertReviewInput,
  type UserSuspensionInput,
  type VehicleDocDecisionInput,
  type VerificationDecisionInput,
  type VerificationSubmissionInput,
} from "@/lib/admin/validation";
import { VEHICLE_DOCUMENTS_BUCKET } from "@/services/vehicles";

export const VERIFICATION_DOCS_BUCKET = "verification-documents";
export const ADMIN_SIGNED_URL_TTL_SECONDS = 300;

export const EMPTY_ADMIN_DASHBOARD_SUMMARY: AdminDashboardSummary = {
  usersByRole: {
    farmer: 0,
    labour: 0,
    vehicle_owner: 0,
    admin: 0,
    total: 0,
    suspended: 0,
  },
  pendingVerifications: 0,
  pendingVehicleDocs: 0,
  activeWorkPosts: 0,
  activeVehicleListings: 0,
  workBookings: {
    total: 0,
    pending_confirmation: 0,
    confirmed: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
    disputed: 0,
  },
  vehicleBookings: {
    total: 0,
    pending: 0,
    accepted: 0,
    confirmed: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
    disputed: 0,
  },
  openChatReports: 0,
  openDisputes: 0,
  openFraudAlerts: 0,
};

export async function fetchAdminDashboardSummary(
  supabase: SupabaseClient<Database>
): Promise<{
  summary: AdminDashboardSummary;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("get_admin_dashboard_summary");
  if (error || !data || typeof data !== "object") {
    if (error) {
      const mapped = mapAdminRpcError(error);
      return {
        summary: EMPTY_ADMIN_DASHBOARD_SUMMARY,
        error: mapped.error,
        statusCode: mapped.statusCode,
      };
    }
    return { summary: EMPTY_ADMIN_DASHBOARD_SUMMARY, error: null };
  }

  return {
    summary: data as unknown as AdminDashboardSummary,
    error: null,
  };
}

export async function fetchAdminUsers(
  supabase: SupabaseClient<Database>,
  params: {
    filterRole?: string;
    filterActive?: string;
    searchQuery?: string | null;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  users: AdminUserListItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_users", {
    filter_role: params.filterRole ?? "all",
    filter_active: params.filterActive ?? "all",
    search_query: params.searchQuery ?? null,
    limit_count: params.limit ?? 50,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { users: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { users: data ?? [], error: null };
}

export async function executeAdminUserSuspension(
  supabase: SupabaseClient<Database>,
  input: UserSuspensionInput
): Promise<{
  profile: Database["public"]["Tables"]["profiles"]["Row"] | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_set_user_suspension", {
    target_user_id: input.targetUserId,
    next_active: input.nextActive,
    reason_text: input.reason,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { profile: null, error: mapped.error, statusCode: mapped.statusCode };
  }

  return { profile: data ?? null, error: null };
}

export async function fetchLatestOwnVerificationRequest(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<Database["public"]["Tables"]["verification_requests"]["Row"] | null> {
  const { data } = await supabase
    .from("verification_requests")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return data ?? null;
}

export async function submitUserVerification(
  supabase: SupabaseClient<Database>,
  input: VerificationSubmissionInput
): Promise<{
  request: Database["public"]["Tables"]["verification_requests"]["Row"] | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("submit_user_verification_request", {
    submission_notes_text: input.submissionNotes || null,
    doc_paths: input.documentPaths,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { request: null, error: mapped.error, statusCode: mapped.statusCode };
  }
  return { request: data ?? null, error: null };
}

export async function fetchAdminVerifications(
  supabase: SupabaseClient<Database>,
  params: {
    filterStatus?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  requests: AdminVerificationRequestItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_verification_requests", {
    filter_status: params.filterStatus ?? "all",
    limit_count: params.limit ?? 50,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { requests: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { requests: data ?? [], error: null };
}

export async function signVerificationDocumentForAdmin(
  supabase: SupabaseClient<Database>,
  storagePath: string
): Promise<{
  signedUrl: string | null;
  expiresInSeconds: number;
  error: string | null;
}> {
  if (!storagePath || storagePath.includes("..")) {
    return { signedUrl: null, expiresInSeconds: 0, error: "Invalid document path." };
  }

  const { data, error } = await supabase.storage
    .from(VERIFICATION_DOCS_BUCKET)
    .createSignedUrl(storagePath, ADMIN_SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    return {
      signedUrl: null,
      expiresInSeconds: 0,
      error: "Unable to generate short-lived preview URL.",
    };
  }

  return {
    signedUrl: data.signedUrl,
    expiresInSeconds: ADMIN_SIGNED_URL_TTL_SECONDS,
    error: null,
  };
}

export async function executeAdminVerificationDecision(
  supabase: SupabaseClient<Database>,
  input: VerificationDecisionInput
): Promise<{
  request: Database["public"]["Tables"]["verification_requests"]["Row"] | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_review_verification", {
    target_request_id: input.requestId,
    next_status: input.nextStatus,
    reason_text: input.reason || null,
    notes_text: input.notes || null,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { request: null, error: mapped.error, statusCode: mapped.statusCode };
  }
  return { request: data ?? null, error: null };
}

export async function fetchAdminVehicleDocuments(
  supabase: SupabaseClient<Database>,
  params: {
    filterStatus?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  documents: AdminVehicleDocumentItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_vehicle_documents", {
    filter_status: params.filterStatus ?? "all",
    limit_count: params.limit ?? 50,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { documents: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { documents: data ?? [], error: null };
}

export async function issueAuditedVehicleDocSignedUrl(
  supabase: SupabaseClient<Database>,
  documentId: string
): Promise<{
  signedUrl: string | null;
  documentType: string | null;
  expiresInSeconds: number;
  error: string | null;
  statusCode?: number;
}> {
  const { data: logRows, error: logError } = await supabase.rpc(
    "admin_log_vehicle_document_access",
    {
      target_doc_id: documentId,
    }
  );

  if (logError || !logRows || logRows.length === 0) {
    const mapped = logError
      ? mapAdminRpcError(logError)
      : { error: "Private vehicle document not found.", statusCode: 404 };
    return {
      signedUrl: null,
      documentType: null,
      expiresInSeconds: 0,
      error: mapped.error,
      statusCode: mapped.statusCode,
    };
  }

  const record = logRows[0];
  const { data: signedData, error: signError } = await supabase.storage
    .from(VEHICLE_DOCUMENTS_BUCKET)
    .createSignedUrl(record.storage_path, ADMIN_SIGNED_URL_TTL_SECONDS);

  if (signError || !signedData?.signedUrl) {
    return {
      signedUrl: null,
      documentType: record.document_type,
      expiresInSeconds: 0,
      error: "Failed to generate short-lived signed URL for vehicle document.",
      statusCode: 500,
    };
  }

  return {
    signedUrl: signedData.signedUrl,
    documentType: record.document_type,
    expiresInSeconds: ADMIN_SIGNED_URL_TTL_SECONDS,
    error: null,
  };
}

export async function executeAdminVehicleDocDecision(
  supabase: SupabaseClient<Database>,
  input: VehicleDocDecisionInput
): Promise<{
  document:
    | Database["public"]["Tables"]["vehicle_private_documents"]["Row"]
    | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_review_vehicle_document", {
    target_doc_id: input.documentId,
    next_status: input.nextStatus,
    reason_text: input.reason || null,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { document: null, error: mapped.error, statusCode: mapped.statusCode };
  }
  return { document: data ?? null, error: null };
}

export async function fetchAdminChatReports(
  supabase: SupabaseClient<Database>,
  params: {
    filterStatus?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  reports: AdminChatReportItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_chat_reports", {
    filter_status: params.filterStatus ?? "all",
    limit_count: params.limit ?? 50,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { reports: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { reports: data ?? [], error: null };
}

export async function executeAdminChatReportModeration(
  supabase: SupabaseClient<Database>,
  input: ChatReportModerationInput
): Promise<{
  report: Database["public"]["Tables"]["chat_reports"]["Row"] | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_moderate_chat_report", {
    target_report_id: input.reportId,
    next_status: input.nextStatus,
    notes_text: input.notes || null,
    account_action: input.accountAction,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { report: null, error: mapped.error, statusCode: mapped.statusCode };
  }
  return { report: data ?? null, error: null };
}

export async function fetchAdminBookingDisputes(
  supabase: SupabaseClient<Database>,
  params: {
    bookingKind?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  disputes: AdminBookingDisputeItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_booking_disputes", {
    booking_kind: params.bookingKind ?? "all",
    limit_count: params.limit ?? 50,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { disputes: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { disputes: data ?? [], error: null };
}

export async function executeAdminDisputeResolution(
  supabase: SupabaseClient<Database>,
  input: DisputeResolutionInput
): Promise<{
  result: { bookingKind: "work" | "vehicle"; bookingId: string; status: string } | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_resolve_booking_dispute", {
    booking_kind: input.bookingKind,
    target_booking_id: input.bookingId,
    decision_action: input.action,
    reason_text: input.reason,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { result: null, error: mapped.error, statusCode: mapped.statusCode };
  }
  return {
    result: data as unknown as {
      bookingKind: "work" | "vehicle";
      bookingId: string;
      status: string;
    } | null,
    error: null,
  };
}

export async function runAdminFraudScan(
  supabase: SupabaseClient<Database>
): Promise<{
  newAlertsCount: number;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_scan_fraud_alerts");
  if (error) {
    const mapped = mapAdminRpcError(error);
    return { newAlertsCount: 0, error: mapped.error, statusCode: mapped.statusCode };
  }
  return { newAlertsCount: Number(data ?? 0), error: null };
}

export async function fetchAdminFraudAlerts(
  supabase: SupabaseClient<Database>,
  params: {
    filterStatus?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  alerts: AdminFraudAlertItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_fraud_alerts", {
    filter_status: params.filterStatus ?? "all",
    limit_count: params.limit ?? 50,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { alerts: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { alerts: data ?? [], error: null };
}

export async function executeAdminFraudAlertReview(
  supabase: SupabaseClient<Database>,
  input: FraudAlertReviewInput
): Promise<{
  alert: Database["public"]["Tables"]["fraud_alerts"]["Row"] | null;
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_review_fraud_alert", {
    target_alert_id: input.alertId,
    next_status: input.nextStatus,
    notes_text: input.notes || null,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { alert: null, error: mapped.error, statusCode: mapped.statusCode };
  }
  return { alert: data ?? null, error: null };
}

export async function fetchAdminAuditLogs(
  supabase: SupabaseClient<Database>,
  params: {
    filterAction?: string;
    limit?: number;
    offset?: number;
  } = {}
): Promise<{
  logs: AdminAuditLogItemRow[];
  error: string | null;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("admin_list_audit_logs", {
    filter_action: params.filterAction ?? "all",
    limit_count: params.limit ?? 80,
    offset_count: params.offset ?? 0,
  });

  if (error) {
    const mapped = mapAdminRpcError(error);
    return { logs: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return { logs: data ?? [], error: null };
}
