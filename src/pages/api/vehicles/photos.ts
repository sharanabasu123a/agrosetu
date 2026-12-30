import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { detectImageMimeFromMagicBytes } from "@/lib/profile/validation";
import { validateVehiclePhotoMetadata } from "@/lib/vehicles/validation";
import { VEHICLE_PHOTOS_BUCKET } from "@/services/vehicles";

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
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ errorCode: "invalidVehiclePhotoType" }, { status: 400 });
  }

  const file = formData.get("photo");
  if (!(file instanceof File)) {
    return Response.json({ errorCode: "invalidVehiclePhotoType" }, { status: 400 });
  }

  const metaCheck = validateVehiclePhotoMetadata({
    mimeType: file.type,
    sizeBytes: file.size,
  });
  if (!metaCheck.success || !metaCheck.data) {
    return Response.json(
      { errorCode: metaCheck.errors.photo ?? "invalidVehiclePhotoType" },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = detectImageMimeFromMagicBytes(bytes);
  if (!detected || detected !== metaCheck.data.mimeType) {
    return Response.json({ errorCode: "invalidVehiclePhotoType" }, { status: 400 });
  }

  const ext = EXT_BY_MIME[detected];
  const objectPath = `${auth.user.id}/veh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await auth.supabase.storage
    .from(VEHICLE_PHOTOS_BUCKET)
    .upload(objectPath, bytes, { contentType: detected, upsert: false });

  if (uploadError) {
    return Response.json({ error: "Failed to upload vehicle photo." }, { status: 400 });
  }

  const { data: signed } = await auth.supabase.storage
    .from(VEHICLE_PHOTOS_BUCKET)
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
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const path = typeof body.path === "string" ? body.path.trim() : "";
  if (!path || !path.startsWith(`${auth.user.id}/`) || path.includes("..")) {
    return Response.json({ error: "Unauthorized vehicle photo path." }, { status: 403 });
  }

  const { error } = await auth.supabase.storage
    .from(VEHICLE_PHOTOS_BUCKET)
    .remove([path]);

  if (error) {
    return Response.json({ error: "Failed to delete vehicle photo." }, { status: 400 });
  }

  return Response.json({ ok: true });
};
