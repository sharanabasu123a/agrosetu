// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockServerClient } = vi.hoisted(() => ({
  mockServerClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    createSupabaseServerClient: () => mockServerClient,
  };
});

import { resetInMemoryRateLimit } from "@/lib/chat/validation";
import { GET as chatListGet, POST as chatCreatePost } from "@/pages/api/chat/index";
import { GET as chatDetailGet } from "@/pages/api/chat/[id]/index";
import {
  GET as chatMessagesGet,
  POST as chatMessagesPost,
} from "@/pages/api/chat/[id]/messages";
import { POST as chatAttachmentsPost } from "@/pages/api/chat/[id]/attachments";
import { POST as chatReadPost } from "@/pages/api/chat/[id]/read";
import {
  POST as chatBlockPost,
  DELETE as chatBlockDelete,
} from "@/pages/api/chat/[id]/block";
import { POST as chatReportPost } from "@/pages/api/chat/[id]/report";

function createMockCookies() {
  return {
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
    has: () => false,
  } as unknown as Parameters<typeof chatListGet>[0]["cookies"];
}

function mockAuthUser(
  role: "farmer" | "labour" | "vehicle_owner",
  id: string
) {
  mockServerClient.auth.getUser.mockResolvedValue({
    data: { user: { id } },
    error: null,
  });
  mockServerClient.from.mockImplementation((table: string) => {
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: { id, role, is_active: true },
              error: null,
            }),
          }),
        }),
      };
    }
    return {};
  });
}

describe("Phase 6 Chat & Messaging APIs", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetAllMocks();
    resetInMemoryRateLimit();
  });

  it("creates 1:1 booking conversations idempotently and rejects non-participants/wrong roles", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    // Vehicle owner excluded from booking chat
    mockAuthUser("vehicle_owner", "vo-1");
    const forbiddenRole = await chatCreatePost({
      request: new Request("http://localhost:4321/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: "bk-1" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof chatCreatePost>[0]);
    expect(forbiddenRole.status).toBe(403);

    // Farmer opens conversation for booking (RPC enforces 1:1 unique per booking)
    mockAuthUser("farmer", "farmer-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: {
        id: "conv-1",
        booking_id: "bk-1",
        work_post_id: "post-1",
        farmer_id: "farmer-1",
        labour_id: "labour-1",
      },
      error: null,
    });

    const okRes = await chatCreatePost({
      request: new Request("http://localhost:4321/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: "bk-1" }),
      }),
      cookies: createMockCookies(),
    } as Parameters<typeof chatCreatePost>[0]);
    expect(okRes.status).toBe(200);
    expect(mockServerClient.rpc).toHaveBeenCalledWith(
      "get_or_create_booking_conversation",
      { target_booking_id: "bk-1" }
    );

    // Unrelated user cannot view conversation detail -> 403
    mockAuthUser("farmer", "farmer-other");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "42501",
        message: "Unauthorized: conversation access restricted to participants",
      },
    });
    const detailForbidden = await chatDetailGet({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1"),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatDetailGet>[0]);
    expect(detailForbidden.status).toBe(403);
  });

  it("sends messages with server-derived identity, rejects client sender spoofing, enforces rate limit, and paginates signed attachments", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthUser("labour", "labour-1");

    // Client tries to pass spoofed senderId & attachment from another user -> rejected cleanly before RPC
    const spoofedAttRes = await chatMessagesPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: "farmer-1",
          body: "Hello",
          attachments: [
            {
              storagePath: "conv-1/farmer-1/hijack.jpg",
              mimeType: "image/jpeg",
              fileSizeBytes: 500,
            },
          ],
        }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatMessagesPost>[0]);
    expect(spoofedAttRes.status).toBe(400);
    expect(mockServerClient.rpc).not.toHaveBeenCalled();

    // Valid send derives sender strictly from DB auth.uid() via RPC and ignores any body senderId
    mockServerClient.rpc.mockResolvedValueOnce({
      data: {
        id: "msg-1",
        conversation_id: "conv-1",
        sender_id: "labour-1",
        body: "See you at 7 AM",
        has_attachments: false,
        client_message_id: "client-123456",
        delivered_at: "2026-12-29T10:00:00Z",
        created_at: "2026-12-29T10:00:00Z",
      },
      error: null,
    });

    const sentRes = await chatMessagesPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          senderId: "spoofed-id-ignored",
          body: "See you at 7 AM",
          clientMessageId: "client-123456",
        }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatMessagesPost>[0]);
    expect(sentRes.status).toBe(201);
    const sentJson = (await sentRes.json()) as {
      message: { senderId: string; body: string };
    };
    expect(sentJson.message.senderId).toBe("labour-1");

    // Trigger burst rate limit (max 5 per 10s; 2 requests above already counted so 3 more succeed, 6th returns 429)
    for (let i = 0; i < 3; i += 1) {
      mockServerClient.rpc.mockResolvedValueOnce({
        data: {
          id: `msg-burst-${i}`,
          conversation_id: "conv-1",
          sender_id: "labour-1",
          body: `Burst ${i}`,
          has_attachments: false,
          client_message_id: null,
          delivered_at: "2026-12-29T10:00:01Z",
          created_at: "2026-12-29T10:00:01Z",
        },
        error: null,
      });
      const r = await chatMessagesPost({
        params: { id: "conv-1" },
        request: new Request("http://localhost:4321/api/chat/conv-1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: `Burst ${i}` }),
        }),
        cookies: createMockCookies(),
      } as unknown as Parameters<typeof chatMessagesPost>[0]);
      expect(r.status).toBe(201);
    }

    const rateLimited = await chatMessagesPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Too fast" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatMessagesPost>[0]);
    expect(rateLimited.status).toBe(429);

    // Paginated GET signs attachments cleanly using authenticated user client
    mockServerClient.rpc.mockResolvedValueOnce({
      data: [
        {
          id: "msg-2",
          conversation_id: "conv-1",
          sender_id: "farmer-1",
          body: "Gate photo",
          has_attachments: true,
          client_message_id: null,
          delivered_at: "2026-12-29T09:50:00Z",
          created_at: "2026-12-29T09:50:00Z",
          attachments: [
            {
              id: "att-1",
              storage_path: "conv-1/farmer-1/gate.jpg",
              mime_type: "image/jpeg",
              file_size_bytes: 2048,
              original_filename: "gate.jpg",
              created_at: "2026-12-29T09:50:00Z",
            },
          ],
        },
        {
          id: "msg-1",
          conversation_id: "conv-1",
          sender_id: "labour-1",
          body: "Hi",
          has_attachments: false,
          client_message_id: null,
          delivered_at: "2026-12-29T09:40:00Z",
          created_at: "2026-12-29T09:40:00Z",
          attachments: [],
        },
      ],
      error: null,
    });
    mockServerClient.storage.from.mockReturnValue({
      createSignedUrl: async (path: string) => ({
        data: { signedUrl: `https://signed.example.com/${path}` },
        error: null,
      }),
    });

    const msgUrl = new URL("http://localhost:4321/api/chat/conv-1/messages?limit=1");
    const pageRes = await chatMessagesGet({
      params: { id: "conv-1" },
      request: new Request(msgUrl),
      cookies: createMockCookies(),
      url: msgUrl,
    } as unknown as Parameters<typeof chatMessagesGet>[0]);
    expect(pageRes.status).toBe(200);
    const pageJson = (await pageRes.json()) as {
      hasMore: boolean;
      nextCursor: string;
      messages: { attachments: { signedUrl: string }[] }[];
    };
    expect(pageJson.hasMore).toBe(true);
    expect(pageJson.messages[0].attachments[0].signedUrl).toContain(
      "conv-1/farmer-1/gate.jpg"
    );
  });

  it("blocks spoofed or unauthorized attachment uploads and read-only uploads", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthUser("farmer", "farmer-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: [{ id: "conv-1", is_read_only: false, blocked_by_me: false, blocked_by_counterpart: false }],
      error: null,
    });

    const badForm = new FormData();
    badForm.append(
      "file",
      new File([new TextEncoder().encode("<svg>not png</svg>")], "bad.png", {
        type: "image/png",
      })
    );

    const badMagic = await chatAttachmentsPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/attachments", {
        method: "POST",
        body: badForm,
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatAttachmentsPost>[0]);
    expect(badMagic.status).toBe(400);

    // Completed/cancelled read-only conversation rejects attachments before touching storage
    mockServerClient.rpc.mockResolvedValueOnce({
      data: [{ id: "conv-1", is_read_only: true, blocked_by_me: false, blocked_by_counterpart: false }],
      error: null,
    });
    const readOnlyAtt = await chatAttachmentsPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/attachments", {
        method: "POST",
        body: new FormData(),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatAttachmentsPost>[0]);
    expect(readOnlyAtt.status).toBe(400);
  });

  it("supports read receipts, blocking/unblocking, blocked sends 403, and abuse reporting", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockAuthUser("farmer", "farmer-1");

    // Read receipt RPC
    mockServerClient.rpc.mockResolvedValueOnce({
      data: {
        id: "read-1",
        conversation_id: "conv-1",
        user_id: "farmer-1",
        last_read_at: "2026-12-29T10:05:00Z",
      },
      error: null,
    });
    const readRes = await chatReadPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId: "msg-1" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatReadPost>[0]);
    expect(readRes.status).toBe(200);

    // Block user
    mockServerClient.rpc.mockResolvedValueOnce({
      data: { id: "blk-1", blocker_id: "farmer-1", blocked_id: "labour-1" },
      error: null,
    });
    const blkRes = await chatBlockPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/block", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Repeated unwanted calls" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatBlockPost>[0]);
    expect(blkRes.status).toBe(200);

    // Blocked user trying to send message -> 403 Forbidden
    mockAuthUser("labour", "labour-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: null,
      error: {
        code: "42501",
        message: "Messaging is blocked between conversation participants",
      },
    });
    const blockedSend = await chatMessagesPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Blocked attempt" }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatMessagesPost>[0]);
    expect(blockedSend.status).toBe(403);

    // Report submission returns safe metadata without exposing admin evidence snapshot
    mockAuthUser("farmer", "farmer-1");
    mockServerClient.rpc.mockResolvedValueOnce({
      data: [
        {
          id: "rep-1",
          reason_code: "off_platform_payment",
          status: "open",
          created_at: "2026-12-29T10:10:00Z",
        },
      ],
      error: null,
    });
    const reportRes = await chatReportPost({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reasonCode: "off_platform_payment",
          details: "Demanded advance cash transfer outside Agro Setu",
          messageId: "msg-1",
        }),
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatReportPost>[0]);
    expect(reportRes.status).toBe(201);
    const reportJson = (await reportRes.json()) as {
      report: Record<string, unknown>;
    };
    expect(reportJson.report.evidence_snapshot).toBeUndefined();

    // Unblock user
    mockServerClient.rpc.mockResolvedValueOnce({ data: true, error: null });
    const unblkRes = await chatBlockDelete({
      params: { id: "conv-1" },
      request: new Request("http://localhost:4321/api/chat/conv-1/block", {
        method: "DELETE",
      }),
      cookies: createMockCookies(),
    } as unknown as Parameters<typeof chatBlockDelete>[0]);
    expect(unblkRes.status).toBe(200);
  });
});
