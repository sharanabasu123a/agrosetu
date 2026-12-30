import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateVehicleDocDecisionInput } from "@/lib/admin/validation";
import {
  executeAdminVehicleDocDecision,
  fetchAdminVehicleDocuments,
  issueAuditedVehicleDocSignedUrl,
} from "@/services/admin";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["admin"],
  });
  if (!auth.ok) return auth.response;

  const filterStatus = url.searchParams.get("status")?.trim() || "all";
  const result = await fetchAdminVehicleDocuments(auth.supabase, {
    filterStatus,
  });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, documents: result.documents });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["admin"],
  });
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (body.mode === "signed_url") {
    const documentId = String(body.documentId ?? "").trim();
    if (!documentId) {
      return Response.json(
        { error: "Document ID is required." },
        { status: 400 }
      );
    }

    const signed = await issueAuditedVehicleDocSignedUrl(
      auth.supabase,
      documentId
    );
    if (signed.error || !signed.signedUrl) {
      return Response.json(
        { error: signed.error ?? "Unable to issue private document preview." },
        { status: signed.statusCode ?? 400 }
      );
    }

    return Response.json({
      ok: true,
      signedUrl: signed.signedUrl,
      documentType: signed.documentType,
      expiresInSeconds: signed.expiresInSeconds,
    });
  }

  const validated = validateVehicleDocDecisionInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await executeAdminVehicleDocDecision(
    auth.supabase,
    validated.data
  );

  if (result.error || !result.document) {
    return Response.json(
      { error: result.error ?? "Unable to review vehicle document." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, document: result.document });
};
