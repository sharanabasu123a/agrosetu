import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { detectImageMimeFromMagicBytes } from "@/lib/profile/validation";
import { validateWorkImageMetadata } from "@/lib/work/validation";
import { WORK_IMAGES_BUCKET } from "@/services/work";

export const prerender = false;

const EXT_BY_MIME: Record<"image/jpeg" | "image/png" | "image/webp", string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ errorCode: "invalidWorkImageType" }, { status: 400 });
  }

  const file = formData.get("image");
  if (!(file instanceof File)) {
    return Response.json({ errorCode: "invalidWorkImageType" }, { status: 400 });
  }

  const metadataCheck = validateWorkImageMetadata({
    mimeType: file.type,
    sizeBytes: file.size,
  });
  if (!metadataCheck.success || !metadataCheck.data) {
    return Response.json(
      { errorCode: metadataCheck.errors.image ?? "invalidWorkImageType" },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(bytes);
  if (!detectedMime || detectedMime !== metadataCheck.data.mimeType) {
    return Response.json({ errorCode: "invalidWorkImageType" }, { status: 400 });
  }

  const ext = EXT_BY_MIME[detectedMime];
  const objectPath = `${auth.user.id}/work-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await auth.supabase.storage
    .from(WORK_IMAGES_BUCKET)
    .upload(objectPath, bytes, {
      contentType: detectedMime,
      upsert: false,
    });

  if (uploadError) {
    return Response.json({ error: uploadError.message }, { status: 400 });
  }

  const { data: signed } = await auth.supabase.storage
    .from(WORK_IMAGES_BUCKET)
    .createSignedUrl(objectPath, 3600);

  return Response.json({
    ok: true,
    path: objectPath,
    signedUrl: signed?.signedUrl ?? null,
  });
};

export const DELETE: APIRoute = async ({ request, cookies }) => {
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
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const path = typeof body.path === "string" ? body.path.trim() : "";
  if (!path || !path.startsWith(`${auth.user.id}/`) || path.includes("..")) {
    return Response.json({ error: "Unauthorized image path." }, { status: 403 });
  }

  const { error } = await auth.supabase.storage
    .from(WORK_IMAGES_BUCKET)
    .remove([path]);

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json({ ok: true });
};
