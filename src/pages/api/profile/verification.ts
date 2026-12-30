import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateVerificationSubmissionInput } from "@/lib/admin/validation";
import { detectImageMimeFromMagicBytes } from "@/lib/profile/validation";
import {
  detectPdfMagicBytes,
  validatePrivateDocMetadata,
} from "@/lib/vehicles/validation";
import {
  fetchLatestOwnVerificationRequest,
  submitUserVerification,
  VERIFICATION_DOCS_BUCKET,
} from "@/services/admin";

export const prerender = false;

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const GET: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner"],
  });
  if (!auth.ok) return auth.response;

  const latest = await fetchLatestOwnVerificationRequest(
    auth.supabase,
    auth.user.id
  );
  return Response.json({ ok: true, request: latest });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner"],
  });
  if (!auth.ok) return auth.response;

  const contentType = request.headers.get("content-type") ?? "";

  let submissionNotes = "";
  const uploadedPaths: string[] = [];

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json(
        { error: "Invalid verification form payload." },
        { status: 400 }
      );
    }

    submissionNotes = String(formData.get("submissionNotes") ?? "").trim();
    const files = formData
      .getAll("documents")
      .filter((item): item is File => item instanceof File && item.size > 0);

    if (files.length > 4) {
      return Response.json(
        { error: "Maximum 4 supporting verification documents allowed." },
        { status: 400 }
      );
    }

    for (const file of files) {
      const meta = validatePrivateDocMetadata({
        mimeType: file.type,
        sizeBytes: file.size,
        documentType: "other",
      });
      if (!meta.success || !meta.data) {
        return Response.json(
          { error: "Unsupported document format or file exceeds 5 MB limit." },
          { status: 400 }
        );
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const expectedMime = meta.data.mimeType;
      const isPdfOk =
        expectedMime === "application/pdf" && detectPdfMagicBytes(bytes);
      const detectedImage =
        expectedMime !== "application/pdf"
          ? detectImageMimeFromMagicBytes(bytes)
          : null;

      if (!isPdfOk && detectedImage !== expectedMime) {
        return Response.json(
          { error: "Uploaded document failed file-type verification." },
          { status: 400 }
        );
      }

      const ext = EXT_BY_MIME[expectedMime] ?? "bin";
      const objectPath = `${auth.user.id}/verif-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error: uploadError } = await auth.supabase.storage
        .from(VERIFICATION_DOCS_BUCKET)
        .upload(objectPath, bytes, {
          contentType: expectedMime,
          upsert: false,
        });

      if (uploadError) {
        return Response.json(
          { error: "Unable to upload private verification document." },
          { status: 400 }
        );
      }
      uploadedPaths.push(objectPath);
    }
  } else {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return Response.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    submissionNotes = String(body.submissionNotes ?? "").trim();
    if (Array.isArray(body.documentPaths)) {
      for (const path of body.documentPaths) {
        if (typeof path === "string" && path.trim().length > 0) {
          if (!path.trim().startsWith(`${auth.user.id}/`)) {
            return Response.json(
              { error: "Unauthorized document reference." },
              { status: 403 }
            );
          }
          uploadedPaths.push(path.trim());
        }
      }
    }
  }

  const validated = validateVerificationSubmissionInput({
    submissionNotes,
    documentPaths: uploadedPaths,
  });
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await submitUserVerification(auth.supabase, validated.data);
  if (result.error || !result.request) {
    return Response.json(
      { error: result.error ?? "Unable to submit verification request." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, request: result.request }, { status: 201 });
};
