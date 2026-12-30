import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateChatBlockInput } from "@/lib/chat/validation";
import { blockChatUser, unblockChatUser } from "@/services/chat";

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

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text) as Record<string, unknown>;
    }
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const validated = validateChatBlockInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await blockChatUser(
    auth.supabase,
    conversationId,
    validated.data.reason
  );

  if (result.error || !result.block) {
    return Response.json(
      { error: result.error ?? "Unable to block user." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, block: result.block });
};

export const DELETE: APIRoute = async ({ params, request, cookies }) => {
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

  const result = await unblockChatUser(auth.supabase, conversationId);
  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, unblocked: result.unblocked });
};
