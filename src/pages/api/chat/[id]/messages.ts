import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  CHAT_PAGE_LIMIT,
  checkInMemoryRateLimit,
  validateSendChatMessageInput,
} from "@/lib/chat/validation";
import {
  fetchConversationMessages,
  sendChatMessage,
} from "@/services/chat";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const conversationId = params.id;
  if (!conversationId) {
    return Response.json({ error: "Conversation ID required." }, { status: 400 });
  }

  const before = url.searchParams.get("before");
  const rawLimit = Number(url.searchParams.get("limit"));
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50
      ? rawLimit
      : CHAT_PAGE_LIMIT;

  const result = await fetchConversationMessages(auth.supabase, conversationId, {
    before: before || null,
    limit,
  });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({
    ok: true,
    messages: result.messages,
    hasMore: result.hasMore,
    nextCursor: result.nextCursor,
  });
};

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const conversationId = params.id;
  if (!conversationId) {
    return Response.json({ error: "Conversation ID required." }, { status: 400 });
  }

  const rate = checkInMemoryRateLimit({ userId: auth.user.id });
  if (!rate.allowed) {
    return Response.json(
      {
        error: "You are sending messages too quickly. Please wait before trying again.",
        retryAfterSeconds: rate.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const validated = validateSendChatMessageInput(body, {
    conversationId,
    senderId: auth.user.id,
  });

  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await sendChatMessage(
    auth.supabase,
    conversationId,
    validated.data
  );

  if (result.error || !result.message) {
    return Response.json(
      { error: result.error ?? "Unable to send message." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, message: result.message }, { status: 201 });
};
