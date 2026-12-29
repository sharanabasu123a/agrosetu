import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateWorkApplicationInput } from "@/lib/work/validation";
import { applyForWorkPost } from "@/services/work";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["labour"],
  });
  if (!auth.ok) return auth.response;

  const postId = params.id;
  if (!postId) {
    return Response.json({ error: "Work post ID required." }, { status: 400 });
  }

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text) as Record<string, unknown>;
    }
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  const validated = validateWorkApplicationInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await applyForWorkPost(auth.supabase, postId, validated.data);
  if (result.error || !result.data) {
    return Response.json(
      { error: result.error ?? "Failed to submit application." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, application: result.data }, { status: 201 });
};
