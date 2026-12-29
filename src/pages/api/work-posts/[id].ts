import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  WORK_POST_STATUSES,
  isValidWorkPostStatusTransition,
  validateWorkPostInput,
} from "@/lib/work/validation";
import { fetchWorkPostDetail, updateWorkPost } from "@/services/work";
import type { WorkPostStatus } from "@/types";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "admin"],
  });
  if (!auth.ok) return auth.response;

  const postId = params.id;
  if (!postId) {
    return Response.json({ error: "Work post ID required." }, { status: 400 });
  }

  const result = await fetchWorkPostDetail(auth.supabase, postId, auth.user.id);
  if (!result.detail) {
    return Response.json({ error: "Work post not found." }, { status: 404 });
  }

  return Response.json({ ok: true, ...result });
};

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  if (body.statusOnly === true) {
    const nextStatus = typeof body.status === "string" ? body.status.trim() : "";
    if (!(WORK_POST_STATUSES as readonly string[]).includes(nextStatus)) {
      return Response.json(
        { errors: { status: "invalidWorkStatus" } },
        { status: 400 }
      );
    }

    const { data: existing, error: fetchError } = await auth.supabase
      .from("work_posts")
      .select("*")
      .eq("id", postId)
      .maybeSingle();

    if (fetchError || !existing) {
      return Response.json({ error: "Work post not found." }, { status: 404 });
    }
    if (existing.farmer_id !== auth.user.id && auth.profile.role !== "admin") {
      return Response.json({ error: "Unauthorized." }, { status: 403 });
    }
    if (
      !isValidWorkPostStatusTransition(
        existing.status,
        nextStatus as WorkPostStatus
      )
    ) {
      return Response.json(
        {
          error: `Invalid work post status transition from ${existing.status} to ${nextStatus}.`,
        },
        { status: 400 }
      );
    }

    const { data: updated, error: updateError } = await auth.supabase
      .from("work_posts")
      .update({ status: nextStatus as WorkPostStatus })
      .eq("id", postId)
      .select("*")
      .single();

    if (updateError || !updated) {
      return Response.json(
        { error: updateError?.message ?? "Failed to update status." },
        { status: 400 }
      );
    }

    return Response.json({ ok: true, post: updated });
  }

  const validated = validateWorkPostInput(body, { isCreate: false });
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const safeImages = validated.data.imagePaths.filter((p) =>
    p.startsWith(`${auth.user.id}/`)
  );

  const updated = await updateWorkPost(auth.supabase, auth.user.id, postId, {
    ...validated.data,
    imagePaths: safeImages,
  });

  if (updated.error || !updated.data) {
    return Response.json(
      { error: updated.error ?? "Failed to update work post." },
      { status: updated.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, post: updated.data });
};

export const DELETE: APIRoute = async ({ params, request, cookies }) => {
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

  const { data: existing } = await auth.supabase
    .from("work_posts")
    .select("id, farmer_id, status, accepted_workers_count")
    .eq("id", postId)
    .maybeSingle();

  if (!existing) {
    return Response.json({ error: "Work post not found." }, { status: 404 });
  }
  if (existing.farmer_id !== auth.user.id && auth.profile.role !== "admin") {
    return Response.json({ error: "Unauthorized." }, { status: 403 });
  }
  if (existing.status !== "draft" || existing.accepted_workers_count > 0) {
    return Response.json(
      {
        error:
          "Only draft work posts with zero accepted workers can be deleted. Close or cancel published posts instead.",
      },
      { status: 400 }
    );
  }

  const { error } = await auth.supabase
    .from("work_posts")
    .delete()
    .eq("id", postId);

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json({ ok: true });
};
