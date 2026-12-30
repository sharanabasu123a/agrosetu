import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ChatMessageReadRow,
  ChatMessageRow,
  ChatReportReason,
  ChatReportStatus,
  ConversationDetailRow,
  ConversationListItemRow,
  ConversationMessageRow,
  ConversationRow,
  Database,
  Json,
  UserBlockRow,
} from "@/types";
import {
  CHAT_PAGE_LIMIT,
  mapChatRpcError,
  type ChatReportInput,
  type SendChatMessageInput,
} from "@/lib/chat/validation";

export const CHAT_ATTACHMENTS_BUCKET = "chat-attachments";

export interface HydratedChatAttachment {
  id: string;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  originalFilename: string | null;
  createdAt: string;
  signedUrl: string | null;
}

export interface HydratedChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string | null;
  hasAttachments: boolean;
  clientMessageId: string | null;
  deliveredAt: string;
  createdAt: string;
  attachments: HydratedChatAttachment[];
}

interface RawAttachmentJson {
  id?: string;
  storage_path?: string;
  mime_type?: string;
  file_size_bytes?: number;
  original_filename?: string | null;
  created_at?: string;
}

function parseAttachmentsJson(raw: Json): RawAttachmentJson[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { [key: string]: Json | undefined } =>
        Boolean(item && typeof item === "object" && !Array.isArray(item))
    )
    .map((obj) => ({
      id: typeof obj.id === "string" ? obj.id : undefined,
      storage_path:
        typeof obj.storage_path === "string" ? obj.storage_path : undefined,
      mime_type: typeof obj.mime_type === "string" ? obj.mime_type : undefined,
      file_size_bytes:
        typeof obj.file_size_bytes === "number"
          ? obj.file_size_bytes
          : undefined,
      original_filename:
        typeof obj.original_filename === "string"
          ? obj.original_filename
          : null,
      created_at:
        typeof obj.created_at === "string" ? obj.created_at : undefined,
    }));
}

export async function signAttachmentUrls(
  supabase: SupabaseClient<Database>,
  rawAttachments: RawAttachmentJson[]
): Promise<HydratedChatAttachment[]> {
  if (!rawAttachments.length) return [];

  return Promise.all(
    rawAttachments.map(async (item, index) => {
      const storagePath = item.storage_path ?? "";
      let signedUrl: string | null = null;
      if (storagePath) {
        try {
          const { data, error } = await supabase.storage
            .from(CHAT_ATTACHMENTS_BUCKET)
            .createSignedUrl(storagePath, 3600);
          if (!error && data?.signedUrl) {
            signedUrl = data.signedUrl;
          }
        } catch {
          signedUrl = null;
        }
      }
      return {
        id: item.id ?? `att-${index}`,
        storagePath,
        mimeType: item.mime_type ?? "image/jpeg",
        fileSizeBytes: Number(item.file_size_bytes ?? 0),
        originalFilename: item.original_filename ?? null,
        createdAt: item.created_at ?? new Date().toISOString(),
        signedUrl,
      };
    })
  );
}

export async function fetchMyConversations(
  supabase: SupabaseClient<Database>
): Promise<{
  conversations: ConversationListItemRow[];
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("get_my_conversations");
  if (error) {
    const mapped = mapChatRpcError(error);
    return { conversations: [], error: mapped.error, statusCode: mapped.statusCode };
  }
  return {
    conversations: ((data ?? []) as ConversationListItemRow[]).map((row) => ({
      ...row,
      agreed_wage_amount: Number(row.agreed_wage_amount),
      unread_count: Number(row.unread_count ?? 0),
    })),
  };
}

export async function getOrCreateBookingConversation(
  supabase: SupabaseClient<Database>,
  bookingId: string
): Promise<{
  conversation?: ConversationRow;
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc(
    "get_or_create_booking_conversation",
    { target_booking_id: bookingId }
  );

  if (error || !data) {
    const mapped = mapChatRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { conversation: data as ConversationRow };
}

export async function getOrCreateVehicleBookingConversation(
  supabase: SupabaseClient<Database>,
  vehicleBookingId: string
): Promise<{
  conversation?: ConversationRow;
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc(
    "get_or_create_vehicle_booking_conversation",
    { target_vehicle_booking_id: vehicleBookingId }
  );

  if (error || !data) {
    const mapped = mapChatRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { conversation: data as ConversationRow };
}

export async function fetchConversationDetail(
  supabase: SupabaseClient<Database>,
  conversationId: string
): Promise<{
  detail: ConversationDetailRow | null;
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("get_conversation_detail", {
    target_conversation_id: conversationId,
  });

  if (error) {
    const mapped = mapChatRpcError(error);
    return { detail: null, error: mapped.error, statusCode: mapped.statusCode };
  }

  const row =
    Array.isArray(data) && data.length > 0
      ? (data[0] as ConversationDetailRow)
      : null;

  if (!row) {
    return { detail: null, statusCode: 404 };
  }

  return {
    detail: {
      ...row,
      agreed_wage_amount: Number(row.agreed_wage_amount),
    },
  };
}

export async function fetchConversationMessages(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  options: { before?: string | null; limit?: number } = {}
): Promise<{
  messages: HydratedChatMessage[];
  hasMore: boolean;
  nextCursor: string | null;
  error?: string;
  statusCode?: number;
}> {
  const limit = Math.min(Math.max(options.limit ?? CHAT_PAGE_LIMIT, 1), 50);

  const { data, error } = await supabase.rpc("get_conversation_messages", {
    target_conversation_id: conversationId,
    before_ts: options.before ?? null,
    limit_count: limit,
  });

  if (error) {
    const mapped = mapChatRpcError(error);
    return {
      messages: [],
      hasMore: false,
      nextCursor: null,
      error: mapped.error,
      statusCode: mapped.statusCode,
    };
  }

  const rawRows = (data ?? []) as ConversationMessageRow[];
  const hasMore = rawRows.length > limit;
  const trimmedDesc = hasMore ? rawRows.slice(0, limit) : rawRows;
  const chronological = [...trimmedDesc].reverse();

  const messages = await Promise.all(
    chronological.map(async (row) => ({
      id: row.id,
      conversationId: row.conversation_id,
      senderId: row.sender_id,
      body: row.body,
      hasAttachments: Boolean(row.has_attachments),
      clientMessageId: row.client_message_id,
      deliveredAt: row.delivered_at,
      createdAt: row.created_at,
      attachments: await signAttachmentUrls(
        supabase,
        parseAttachmentsJson(row.attachments)
      ),
    }))
  );

  const nextCursor =
    hasMore && messages.length > 0 ? messages[0].createdAt : null;

  return { messages, hasMore, nextCursor };
}

export async function sendChatMessage(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  input: SendChatMessageInput
): Promise<{
  message?: HydratedChatMessage;
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("send_chat_message", {
    target_conversation_id: conversationId,
    message_body: input.body ?? null,
    attachment_items: input.attachments as unknown as Json,
    client_msg_id: input.clientMessageId ?? null,
  });

  if (error || !data) {
    const mapped = mapChatRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  const msg = data as ChatMessageRow;
  const rawAtts: RawAttachmentJson[] = input.attachments.map((att, idx) => ({
    id: `pending-${idx}`,
    storage_path: att.storagePath,
    mime_type: att.mimeType,
    file_size_bytes: att.fileSizeBytes,
    original_filename: att.originalFilename ?? null,
    created_at: msg.created_at,
  }));

  const attachments = await signAttachmentUrls(supabase, rawAtts);

  return {
    message: {
      id: msg.id,
      conversationId: msg.conversation_id,
      senderId: msg.sender_id,
      body: msg.body,
      hasAttachments: msg.has_attachments,
      clientMessageId: msg.client_message_id,
      deliveredAt: msg.delivered_at,
      createdAt: msg.created_at,
      attachments,
    },
  };
}

export async function markConversationRead(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  messageId?: string | null
): Promise<{
  readReceipt?: ChatMessageReadRow;
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("mark_conversation_read", {
    target_conversation_id: conversationId,
    target_message_id: messageId ?? null,
  });

  if (error || !data) {
    const mapped = mapChatRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { readReceipt: data as ChatMessageReadRow };
}

export async function blockChatUser(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  reason?: string
): Promise<{ block?: UserBlockRow; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("block_chat_user", {
    target_conversation_id: conversationId,
    block_reason: reason ?? null,
  });

  if (error || !data) {
    const mapped = mapChatRpcError(error ?? {});
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  return { block: data as UserBlockRow };
}

export async function unblockChatUser(
  supabase: SupabaseClient<Database>,
  conversationId: string
): Promise<{ unblocked: boolean; error?: string; statusCode?: number }> {
  const { data, error } = await supabase.rpc("unblock_chat_user", {
    target_conversation_id: conversationId,
  });

  if (error) {
    const mapped = mapChatRpcError(error);
    return { unblocked: false, error: mapped.error, statusCode: mapped.statusCode };
  }

  return { unblocked: Boolean(data) };
}

export async function submitChatReport(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  input: ChatReportInput
): Promise<{
  report?: {
    id: string;
    reason_code: ChatReportReason;
    status: ChatReportStatus;
    created_at: string;
  };
  error?: string;
  statusCode?: number;
}> {
  const { data, error } = await supabase.rpc("report_chat_content", {
    target_conversation_id: conversationId,
    target_reason: input.reasonCode,
    report_details: input.details,
    target_message_id: input.messageId ?? null,
  });

  if (error) {
    const mapped = mapChatRpcError(error);
    return { error: mapped.error, statusCode: mapped.statusCode };
  }

  const row = Array.isArray(data) && data.length > 0 ? data[0] : null;
  if (!row) {
    return { error: "Failed to submit report.", statusCode: 400 };
  }

  return { report: row };
}
