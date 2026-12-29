import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { fetchFarmerApplicationsForPost } from "@/services/work";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  const postId = params.id;
  if (!postId) {
    return Response.json({ error: "Work post ID required." }, { status: 400 });
  }

  const result = await fetchFarmerApplicationsForPost(auth.supabase, postId);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 403 });
  }

  return Response.json({ ok: true, applications: result.data });
};
