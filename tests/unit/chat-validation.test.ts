// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import {
  canCreateBookingConversation,
  checkInMemoryRateLimit,
  isBookingChatWritable,
  mapChatRpcError,
  MAX_CHAT_ATTACHMENT_BYTES,
  MAX_CHAT_MESSAGE_LENGTH,
  resetInMemoryRateLimit,
  validateChatAttachmentMetadata,
  validateChatBlockInput,
  validateChatReportInput,
  validateSendChatMessageInput,
} from "@/lib/chat/validation";

describe("Phase 6 Chat Validation, Safety & Rate Limiting", () => {
  afterEach(() => {
    resetInMemoryRateLimit();
  });

  it("enforces booking lifecycle chat eligibility and read-only states", () => {
    expect(canCreateBookingConversation("pending_confirmation")).toBe(true);
    expect(canCreateBookingConversation("confirmed")).toBe(true);
    expect(canCreateBookingConversation("in_progress")).toBe(true);
    expect(canCreateBookingConversation("disputed")).toBe(true);
    expect(canCreateBookingConversation("completed")).toBe(false);
    expect(canCreateBookingConversation("cancelled")).toBe(false);

    expect(isBookingChatWritable("confirmed")).toBe(true);
    expect(isBookingChatWritable("completed")).toBe(false);
    expect(isBookingChatWritable("cancelled")).toBe(false);
  });

  it("validates message length, attachment paths, file sizes, and MIME types", () => {
    expect(validateSendChatMessageInput({ body: "   " }).success).toBe(false);
    expect(
      validateSendChatMessageInput({
        body: "a".repeat(MAX_CHAT_MESSAGE_LENGTH + 1),
      }).success
    ).toBe(false);

    // Ownership/prefix spoof blocked
    const spoofedPath = validateSendChatMessageInput(
      {
        body: "Check photo",
        attachments: [
          {
            storagePath: "other-conv/other-user/pic.jpg",
            mimeType: "image/jpeg",
            fileSizeBytes: 1200,
          },
        ],
      },
      { conversationId: "conv-1", senderId: "user-1" }
    );
    expect(spoofedPath.success).toBe(false);
    expect(spoofedPath.errors.attachments).toBe("unauthorizedAttachmentPath");

    // Path traversal blocked
    const traversalPath = validateSendChatMessageInput(
      {
        attachments: [
          {
            storagePath: "conv-1/user-1/../secret.jpg",
            mimeType: "image/jpeg",
            fileSizeBytes: 1200,
          },
        ],
      },
      { conversationId: "conv-1", senderId: "user-1" }
    );
    expect(traversalPath.success).toBe(false);

    // Valid image attachment with empty body allowed
    const validAtt = validateSendChatMessageInput(
      {
        attachments: [
          {
            storagePath: "conv-1/user-1/pic.webp",
            mimeType: "image/webp",
            fileSizeBytes: 250_000,
            originalFilename: "field.webp",
          },
        ],
      },
      { conversationId: "conv-1", senderId: "user-1" }
    );
    expect(validAtt.success).toBe(true);

    expect(
      validateChatAttachmentMetadata({
        mimeType: "image/svg+xml",
        sizeBytes: 1000,
      }).success
    ).toBe(false);
    expect(
      validateChatAttachmentMetadata({
        mimeType: "image/png",
        sizeBytes: MAX_CHAT_ATTACHMENT_BYTES + 1,
      }).success
    ).toBe(false);
  });

  it("validates abuse reports and block inputs and enforces burst rate limiting", () => {
    expect(
      validateChatReportInput({ reasonCode: "invalid_reason", details: "short" }).success
    ).toBe(false);
    expect(
      validateChatReportInput({
        reasonCode: "off_platform_payment",
        details: "Asked to pay cash deposit outside platform",
        messageId: "msg-1",
      }).success
    ).toBe(true);

    expect(
      validateChatBlockInput({ reason: "a".repeat(501) }).success
    ).toBe(false);

    const now = 1_700_000_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(
        checkInMemoryRateLimit({ userId: "sender-1", nowMs: now + i * 100 }).allowed
      ).toBe(true);
    }
    const burst = checkInMemoryRateLimit({
      userId: "sender-1",
      nowMs: now + 600,
    });
    expect(burst.allowed).toBe(false);
    expect(burst.retryAfterSeconds).toBeGreaterThan(0);

    expect(mapChatRpcError({ code: "42901" }).statusCode).toBe(429);
    expect(mapChatRpcError({ code: "42501", message: "blocked" }).statusCode).toBe(403);
    expect(mapChatRpcError({ code: "22023", message: "read-only" }).statusCode).toBe(400);
  });
});
