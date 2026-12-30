import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { markConversationRead } from "@/services/chat";

export const prerender = false;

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

  let messageId: string | null = null;
  try {
    const text = await request.text();
    if (text) {
      const body = JSON.parse(text) as Record<string, unknown>;
      if (typeof body.messageId === "string" && body.messageId.trim()) {
        messageId = body.messageId.trim();
      }
    }
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const result = await markConversationRead(
    auth.supabase,
    conversationId,
    messageId
  );

  if (result.error || !result.readReceipt) {
    return Response.json(
      { error: result.error ?? "Unable to update read receipt." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, readReceipt: result.readReceipt });
};
