import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateApplicationDecisionInput } from "@/lib/work/validation";
import { decideWorkApplication } from "@/services/work";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  const applicationId = params.id;
  if (!applicationId) {
    return Response.json({ error: "Application ID required." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  const validated = validateApplicationDecisionInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await decideWorkApplication(
    auth.supabase,
    applicationId,
    validated.data.nextStatus,
    validated.data.decisionNote
  );

  if (result.error || !result.data) {
    return Response.json(
      { error: result.error ?? "Failed to update application decision." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, application: result.data });
};
