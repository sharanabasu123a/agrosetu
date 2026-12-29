import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { withdrawWorkApplication } from "@/services/work";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["labour", "admin"],
  });
  if (!auth.ok) return auth.response;

  const applicationId = params.id;
  if (!applicationId) {
    return Response.json({ error: "Application ID required." }, { status: 400 });
  }

  const result = await withdrawWorkApplication(auth.supabase, applicationId);
  if (result.error || !result.data) {
    return Response.json(
      { error: result.error ?? "Unable to withdraw application." },
      { status: 400 }
    );
  }

  return Response.json({ ok: true, application: result.data });
};
