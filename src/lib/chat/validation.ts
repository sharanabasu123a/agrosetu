import type { ChatReportReason, BookingStatus } from "@/types";
import type { ValidationErrors, ValidationResult } from "@/lib/auth/validation";
import { ALLOWED_AVATAR_MIME_TYPES } from "@/lib/profile/validation";

export const MAX_CHAT_MESSAGE_LENGTH = 2000;
export const MAX_CHAT_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CHAT_ATTACHMENTS_PER_MESSAGE = 3;
export const CHAT_PAGE_LIMIT = 25;

export const CHAT_WRITABLE_BOOKING_STATUSES: readonly BookingStatus[] = [
  "pending_confirmation",
  "confirmed",
  "in_progress",
  "disputed",
] as const;

export const CHAT_READ_ONLY_BOOKING_STATUSES: readonly BookingStatus[] = [
  "completed",
  "cancelled",
] as const;

export const CHAT_REPORT_REASONS: readonly ChatReportReason[] = [
  "spam",
  "harassment",
  "fraud",
  "off_platform_payment",
  "inappropriate_content",
  "other",
] as const;

export function isBookingChatWritable(status: BookingStatus): boolean {
  return (CHAT_WRITABLE_BOOKING_STATUSES as readonly string[]).includes(status);
}

export function canCreateBookingConversation(status: BookingStatus): boolean {
  return isBookingChatWritable(status);
}

export interface ChatAttachmentDraft {
  storagePath: string;
  mimeType: (typeof ALLOWED_AVATAR_MIME_TYPES)[number];
  fileSizeBytes: number;
  originalFilename?: string;
}

export interface SendChatMessageInput {
  body?: string;
  attachments: ChatAttachmentDraft[];
  clientMessageId?: string;
}

export function validateChatAttachmentMetadata({
  mimeType,
  sizeBytes,
}: {
  mimeType: string;
  sizeBytes: number;
}): ValidationResult<{ mimeType: (typeof ALLOWED_AVATAR_MIME_TYPES)[number] }> {
  if (!(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return { success: false, errors: { attachment: "invalidChatAttachmentType" } };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_CHAT_ATTACHMENT_BYTES) {
    return { success: false, errors: { attachment: "chatAttachmentTooLarge" } };
  }
  return {
    success: true,
    errors: {},
    data: { mimeType: mimeType as (typeof ALLOWED_AVATAR_MIME_TYPES)[number] },
  };
}

export function validateSendChatMessageInput(
  raw: Record<string, unknown>,
  constraints?: {
    conversationId?: string;
    senderId?: string;
  }
): ValidationResult<SendChatMessageInput> {
  const errors: ValidationErrors = {};
  const body = typeof raw.body === "string" ? raw.body.trim() : "";
  const clientMessageId =
    typeof raw.clientMessageId === "string" && raw.clientMessageId.trim()
      ? raw.clientMessageId.trim()
      : undefined;

  if (body.length > MAX_CHAT_MESSAGE_LENGTH) {
    errors.body = "chatMessageTooLong";
  }

  if (
    clientMessageId !== undefined &&
    (clientMessageId.length < 6 || clientMessageId.length > 80)
  ) {
    errors.clientMessageId = "invalidClientMessageId";
  }

  const attachments: ChatAttachmentDraft[] = [];
  if (raw.attachments !== undefined) {
    if (!Array.isArray(raw.attachments)) {
      errors.attachments = "invalidChatAttachments";
    } else if (raw.attachments.length > MAX_CHAT_ATTACHMENTS_PER_MESSAGE) {
      errors.attachments = "tooManyChatAttachments";
    } else {
      for (const item of raw.attachments) {
        if (!item || typeof item !== "object") {
          errors.attachments = "invalidChatAttachments";
          break;
        }
        const rec = item as Record<string, unknown>;
        const storagePath =
          typeof rec.storagePath === "string" ? rec.storagePath.trim() : "";
        const mimeType =
          typeof rec.mimeType === "string" ? rec.mimeType.trim() : "";
        const fileSizeBytes = Number(rec.fileSizeBytes);
        const originalFilename =
          typeof rec.originalFilename === "string"
            ? rec.originalFilename.trim().slice(0, 180)
            : undefined;

        const metaCheck = validateChatAttachmentMetadata({
          mimeType,
          sizeBytes: fileSizeBytes,
        });

        const requiredPrefix =
          constraints?.conversationId && constraints?.senderId
            ? `${constraints.conversationId}/${constraints.senderId}/`
            : null;

        if (
          !storagePath ||
          storagePath.includes("..") ||
          (requiredPrefix && !storagePath.startsWith(requiredPrefix)) ||
          !metaCheck.success ||
          !metaCheck.data
        ) {
          errors.attachments = "unauthorizedAttachmentPath";
          break;
        }

        attachments.push({
          storagePath,
          mimeType: metaCheck.data.mimeType,
          fileSizeBytes: Math.round(fileSizeBytes),
          originalFilename: originalFilename || undefined,
        });
      }
    }
  }

  if (!body && attachments.length === 0 && !errors.attachments) {
    errors.body = "chatMessageEmpty";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      body: body || undefined,
      attachments,
      clientMessageId,
    },
  };
}

export interface ChatReportInput {
  reasonCode: ChatReportReason;
  details: string;
  messageId?: string;
}

export function validateChatReportInput(
  raw: Record<string, unknown>
): ValidationResult<ChatReportInput> {
  const errors: ValidationErrors = {};
  const reasonCode =
    typeof raw.reasonCode === "string" ? raw.reasonCode.trim() : "";
  const details = typeof raw.details === "string" ? raw.details.trim() : "";
  const messageId =
    typeof raw.messageId === "string" && raw.messageId.trim()
      ? raw.messageId.trim()
      : undefined;

  if (!(CHAT_REPORT_REASONS as readonly string[]).includes(reasonCode)) {
    errors.reasonCode = "invalidReportReason";
  }

  if (details.length < 10 || details.length > 1000) {
    errors.details = "invalidReportDetails";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: {
      reasonCode: reasonCode as ChatReportReason,
      details,
      messageId,
    },
  };
}

export interface ChatBlockInput {
  reason?: string;
}

export function validateChatBlockInput(
  raw: Record<string, unknown>
): ValidationResult<ChatBlockInput> {
  const errors: ValidationErrors = {};
  const reason = typeof raw.reason === "string" ? raw.reason.trim() : "";

  if (reason.length > 500) {
    errors.reason = "invalidBlockReason";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return {
    success: true,
    errors: {},
    data: { reason: reason || undefined },
  };
}

/**
 * In-memory burst rate guard complemented by PostgreSQL per-sender window checks in send_chat_message().
 */
const recentMemoryTimestamps = new Map<string, number[]>();

export function checkInMemoryRateLimit({
  userId,
  nowMs = Date.now(),
  maxPerTenSeconds = 5,
  maxPerMinute = 15,
}: {
  userId: string;
  nowMs?: number;
  maxPerTenSeconds?: number;
  maxPerMinute?: number;
}): { allowed: boolean; retryAfterSeconds: number } {
  const existing = (recentMemoryTimestamps.get(userId) ?? []).filter(
    (t) => nowMs - t < 60_000
  );
  const inLast10s = existing.filter((t) => nowMs - t < 10_000);

  if (inLast10s.length >= maxPerTenSeconds) {
    const oldest10 = inLast10s[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((10_000 - (nowMs - oldest10)) / 1000)),
    };
  }

  if (existing.length >= maxPerMinute) {
    const oldest60 = existing[0] ?? nowMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((60_000 - (nowMs - oldest60)) / 1000)),
    };
  }

  existing.push(nowMs);
  recentMemoryTimestamps.set(userId, existing);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetInMemoryRateLimit(): void {
  recentMemoryTimestamps.clear();
}

export function mapChatRpcError(error: {
  code?: string;
  message?: string;
}): { statusCode: number; error: string } {
  const code = error.code ?? "";
  const msg = error.message ?? "";

  if (code === "42901" || /rate limit/i.test(msg)) {
    return {
      statusCode: 429,
      error: "You are sending messages too quickly. Please wait a few seconds and try again.",
    };
  }

  if (code === "23505" && /report/i.test(msg)) {
    return {
      statusCode: 409,
      error: "You already have an open report for this item.",
    };
  }

  if (code === "42501" || /blocked|unauthorized|authentication required/i.test(msg)) {
    return {
      statusCode: 403,
      error: /blocked/i.test(msg)
        ? "Messaging is blocked between participants in this conversation."
        : "You are not authorized to access this chat resource.",
    };
  }

  if (code === "P0002" || /not found/i.test(msg)) {
    return {
      statusCode: 404,
      error: "Conversation or booking could not be found.",
    };
  }

  if (code === "22023") {
    return {
      statusCode: 400,
      error: /read-only|completed|cancelled|started/i.test(msg)
        ? "This conversation is read-only because the booking is closed."
        : "Chat message or report input failed validation.",
    };
  }

  return {
    statusCode: 400,
    error: "Unable to process chat request right now.",
  };
}
