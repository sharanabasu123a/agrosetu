import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  WORK_POST_STATUSES,
  validateWorkPostInput,
} from "@/lib/work/validation";
import { createWorkPost, fetchFarmerWorkPosts } from "@/services/work";
import type { WorkPostStatus } from "@/types";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  const rawStatus = url.searchParams.get("status");
  const statusFilter =
    rawStatus && (WORK_POST_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as WorkPostStatus)
      : null;

  const posts = await fetchFarmerWorkPosts(
    auth.supabase,
    auth.user.id,
    statusFilter
  );

  return Response.json({ ok: true, posts });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  const validated = validateWorkPostInput(body, { isCreate: true });
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  // Always enforce image paths belong to caller's own folder
  const safeImages = validated.data.imagePaths.filter((p) =>
    p.startsWith(`${auth.user.id}/`)
  );

  const created = await createWorkPost(auth.supabase, auth.user.id, {
    ...validated.data,
    imagePaths: safeImages,
  });

  if (created.error || !created.data) {
    return Response.json(
      { error: created.error ?? "Failed to create work post." },
      { status: 400 }
    );
  }

  return Response.json({ ok: true, post: created.data }, { status: 201 });
};
