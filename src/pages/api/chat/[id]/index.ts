import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { fetchConversationDetail } from "@/services/chat";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies }) => {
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

  const result = await fetchConversationDetail(auth.supabase, conversationId);
  if (result.error || !result.detail) {
    return Response.json(
      { error: result.error ?? "Conversation not found." },
      { status: result.statusCode ?? 404 }
    );
  }

  return Response.json({ ok: true, detail: result.detail });
};
