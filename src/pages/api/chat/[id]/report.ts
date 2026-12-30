import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateChatReportInput } from "@/lib/chat/validation";
import { submitChatReport } from "@/services/chat";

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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const validated = validateChatReportInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await submitChatReport(
    auth.supabase,
    conversationId,
    validated.data
  );

  if (result.error || !result.report) {
    return Response.json(
      { error: result.error ?? "Unable to submit report." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, report: result.report }, { status: 201 });
};
