import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { detectImageMimeFromMagicBytes } from "@/lib/profile/validation";
import {
  detectPdfMagicBytes,
  validatePrivateDocMetadata,
} from "@/lib/vehicles/validation";
import {
  fetchOwnerPrivateDocs,
  VEHICLE_DOCUMENTS_BUCKET,
} from "@/services/vehicles";

export const prerender = false;

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const vehicleId = url.searchParams.get("vehicleId")?.trim() ?? "";
  if (!vehicleId) {
    return Response.json({ error: "Vehicle ID required." }, { status: 400 });
  }

  const docs = await fetchOwnerPrivateDocs(auth.supabase, auth.user.id, vehicleId);
  return Response.json({ ok: true, documents: docs });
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
    return Response.json({ errorCode: "invalidPrivateDocType" }, { status: 400 });
  }

  const vehicleId = String(formData.get("vehicleId") ?? "").trim();
  const documentType = String(formData.get("documentType") ?? "rc").trim();
  const registrationNumber = String(
    formData.get("registrationNumber") ?? ""
  ).trim();
  const file = formData.get("document");

  if (!vehicleId || !(file instanceof File)) {
    return Response.json(
      { error: "Vehicle ID and private document file are required." },
      { status: 400 }
    );
  }

  // Verify vehicle ownership strictly server-side before uploading private doc
  const { data: veh } = await auth.supabase
    .from("vehicles")
    .select("id, owner_id")
    .eq("id", vehicleId)
    .maybeSingle();

  if (!veh || (veh.owner_id !== auth.user.id && auth.profile.role !== "admin")) {
    return Response.json({ error: "Unauthorized vehicle ownership." }, { status: 403 });
  }

  const metaCheck = validatePrivateDocMetadata({
    mimeType: file.type,
    sizeBytes: file.size,
    documentType,
  });
  if (!metaCheck.success || !metaCheck.data) {
    return Response.json(
      { errorCode: metaCheck.errors.document ?? "invalidPrivateDocType" },
      { status: 400 }
    );
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const expectedMime = metaCheck.data.mimeType;
  const isPdfOk = expectedMime === "application/pdf" && detectPdfMagicBytes(bytes);
  const detectedImage =
    expectedMime !== "application/pdf"
      ? detectImageMimeFromMagicBytes(bytes)
      : null;

  if (!isPdfOk && detectedImage !== expectedMime) {
    return Response.json({ errorCode: "invalidPrivateDocType" }, { status: 400 });
  }

  const ext = EXT_BY_MIME[expectedMime] ?? "bin";
  const objectPath = `${auth.user.id}/${vehicleId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error: uploadError } = await auth.supabase.storage
    .from(VEHICLE_DOCUMENTS_BUCKET)
    .upload(objectPath, bytes, { contentType: expectedMime, upsert: false });

  if (uploadError) {
    return Response.json(
      { error: "Unable to upload private document." },
      { status: 400 }
    );
  }

  const { data: docRow, error: insertError } = await auth.supabase
    .from("vehicle_private_documents")
    .insert({
      vehicle_id: vehicleId,
      owner_id: auth.user.id,
      registration_number: registrationNumber ? registrationNumber.slice(0, 40) : null,
      document_type: metaCheck.data.documentType,
      storage_path: objectPath,
      mime_type: expectedMime,
      file_size_bytes: file.size,
    })
    .select("*")
    .single();

  if (insertError || !docRow) {
    return Response.json(
      { error: "Unable to record private document metadata." },
      { status: 400 }
    );
  }

  const { data: signed } = await auth.supabase.storage
    .from(VEHICLE_DOCUMENTS_BUCKET)
    .createSignedUrl(objectPath, 3600);

  return Response.json(
    {
      ok: true,
      document: { ...docRow, signedUrl: signed?.signedUrl ?? null },
    },
    { status: 201 }
  );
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

  const docId = typeof body.docId === "string" ? body.docId.trim() : "";
  if (!docId) {
    return Response.json({ error: "Document ID required." }, { status: 400 });
  }

  const { data: existing } = await auth.supabase
    .from("vehicle_private_documents")
    .select("*")
    .eq("id", docId)
    .maybeSingle();

  if (!existing) {
    return Response.json({ error: "Document not found." }, { status: 404 });
  }
  if (existing.owner_id !== auth.user.id && auth.profile.role !== "admin") {
    return Response.json({ error: "Unauthorized." }, { status: 403 });
  }

  await auth.supabase.storage
    .from(VEHICLE_DOCUMENTS_BUCKET)
    .remove([existing.storage_path]);

  await auth.supabase
    .from("vehicle_private_documents")
    .delete()
    .eq("id", docId);

  return Response.json({ ok: true });
};
