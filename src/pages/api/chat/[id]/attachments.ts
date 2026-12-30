import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { detectImageMimeFromMagicBytes } from "@/lib/profile/validation";
import { validateChatAttachmentMetadata } from "@/lib/chat/validation";
import {
  CHAT_ATTACHMENTS_BUCKET,
  fetchConversationDetail,
} from "@/services/chat";

export const prerender = false;

const EXT_BY_MIME: Record<"image/jpeg" | "image/png" | "image/webp", string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const conversationId = params.id;
  if (!conversationId) {
    return Response.json({ error: "Conversation ID required." }, { status: 400 });
  }

  // Verify conversation membership, non-blocked state, and active booking before handling upload
  const convCheck = await fetchConversationDetail(auth.supabase, conversationId);
  if (convCheck.error || !convCheck.detail) {
    return Response.json(
      { error: convCheck.error ?? "Conversation not found." },
      { status: convCheck.statusCode ?? 404 }
    );
  }

  if (convCheck.detail.is_read_only) {
    return Response.json(
      { error: "This conversation is read-only; attachments are disabled." },
      { status: 400 }
    );
  }

  if (
    convCheck.detail.blocked_by_me ||
    convCheck.detail.blocked_by_counterpart
  ) {
    return Response.json(
      { error: "Attachments are blocked between participants in this conversation." },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ errorCode: "invalidChatAttachmentType" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ errorCode: "invalidChatAttachmentType" }, { status: 400 });
  }

  const metaCheck = validateChatAttachmentMetadata({
    mimeType: file.type,
    sizeBytes: file.size,
  });
  if (!metaCheck.success || !metaCheck.data) {
    return Response.json(
      { errorCode: metaCheck.errors.attachment ?? "invalidChatAttachmentType" },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const detectedMime = detectImageMimeFromMagicBytes(bytes);
  if (!detectedMime || detectedMime !== metaCheck.data.mimeType) {
    return Response.json(
      { errorCode: "invalidChatAttachmentType" },
      { status: 400 }
    );
  }

  const ext = EXT_BY_MIME[detectedMime];
  const objectPath = `${conversationId}/${auth.user.id}/chat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await auth.supabase.storage
    .from(CHAT_ATTACHMENTS_BUCKET)
    .upload(objectPath, bytes, {
      contentType: detectedMime,
      upsert: false,
    });

  if (uploadError) {
    return Response.json(
      { error: "Unable to store attachment in private chat storage." },
      { status: 400 }
    );
  }

  const { data: signed } = await auth.supabase.storage
    .from(CHAT_ATTACHMENTS_BUCKET)
    .createSignedUrl(objectPath, 3600);

  return Response.json(
    {
      ok: true,
      attachment: {
        storagePath: objectPath,
        mimeType: detectedMime,
        fileSizeBytes: file.size,
        originalFilename: file.name ? file.name.slice(0, 180) : undefined,
        signedUrl: signed?.signedUrl ?? null,
      },
    },
    { status: 201 }
  );
};
