import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { fetchUserProfile } from "@/services/auth";
import {
  PROFILE_PHOTOS_BUCKET,
  resolveProfileAvatarSignedUrl,
} from "@/services/profile";
import {
  detectImageMimeFromMagicBytes,
  validateAvatarFileMetadata,
} from "@/lib/profile/validation";

export const prerender = false;

const EXTENSION_BY_MIME: Record<"image/jpeg" | "image/png" | "image/webp", string> =
  {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { errorCode: "supabaseNotConfigured" },
      { status: 503 }
    );
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ errorCode: "invalidAvatarType" }, { status: 400 });
  }

  const uploaded = formData.get("avatar");
  if (!(uploaded instanceof File)) {
    return Response.json({ errorCode: "invalidAvatarType" }, { status: 400 });
  }

  const metadataCheck = validateAvatarFileMetadata({
    mimeType: uploaded.type,
    sizeBytes: uploaded.size,
  });
  if (!metadataCheck.success || !metadataCheck.data) {
    return Response.json(
      {
        errorCode: metadataCheck.errors.avatar ?? "invalidAvatarType",
      },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await uploaded.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(bytes);
  if (!detectedMime || detectedMime !== metadataCheck.data.mimeType) {
    return Response.json({ errorCode: "invalidAvatarType" }, { status: 400 });
  }

  const existingProfile = await fetchUserProfile(supabase, user.id);
  const ext = EXTENSION_BY_MIME[detectedMime];
  const objectPath = `${user.id}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(PROFILE_PHOTOS_BUCKET)
    .upload(objectPath, bytes, {
      contentType: detectedMime,
      upsert: true,
    });

  if (uploadError) {
    return Response.json({ error: uploadError.message }, { status: 400 });
  }

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar_url: objectPath })
    .eq("id", user.id);

  if (updateError) {
    await supabase.storage.from(PROFILE_PHOTOS_BUCKET).remove([objectPath]);
    return Response.json({ error: updateError.message }, { status: 400 });
  }

  if (
    existingProfile?.avatar_url &&
    existingProfile.avatar_url.startsWith(`${user.id}/`) &&
    existingProfile.avatar_url !== objectPath
  ) {
    await supabase.storage
      .from(PROFILE_PHOTOS_BUCKET)
      .remove([existingProfile.avatar_url]);
  }

  const signedUrl = await resolveProfileAvatarSignedUrl(supabase, objectPath);

  return Response.json({
    ok: true,
    avatarPath: objectPath,
    signedUrl,
  });
};

export const DELETE: APIRoute = async ({ request, cookies }) => {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { errorCode: "supabaseNotConfigured" },
      { status: 503 }
    );
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  const existingProfile = await fetchUserProfile(supabase, user.id);
  if (
    existingProfile?.avatar_url &&
    existingProfile.avatar_url.startsWith(`${user.id}/`)
  ) {
    await supabase.storage
      .from(PROFILE_PHOTOS_BUCKET)
      .remove([existingProfile.avatar_url]);
  }

  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", user.id);

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json({ ok: true });
};
