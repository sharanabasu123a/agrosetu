import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { fetchMyLabourApplications } from "@/services/work";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["labour", "admin"],
  });
  if (!auth.ok) return auth.response;

  const result = await fetchMyLabourApplications(auth.supabase);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({ ok: true, applications: result.data });
};
