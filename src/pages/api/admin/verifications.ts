import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateVerificationDecisionInput } from "@/lib/admin/validation";
import {
  executeAdminVerificationDecision,
  fetchAdminVerifications,
  signVerificationDocumentForAdmin,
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
  const result = await fetchAdminVerifications(auth.supabase, { filterStatus });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, requests: result.requests });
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
    const requestId = String(body.requestId ?? "").trim();
    const storagePath = String(body.storagePath ?? "").trim();
    if (!requestId || !storagePath) {
      return Response.json(
        { error: "Request ID and document path are required." },
        { status: 400 }
      );
    }

    const { data: reqRow } = await auth.supabase
      .from("verification_requests")
      .select("id, document_paths")
      .eq("id", requestId)
      .maybeSingle();

    if (!reqRow || !reqRow.document_paths.includes(storagePath)) {
      return Response.json(
        { error: "Requested verification document does not belong to this request." },
        { status: 404 }
      );
    }

    const signed = await signVerificationDocumentForAdmin(auth.supabase, storagePath);
    if (signed.error || !signed.signedUrl) {
      return Response.json(
        { error: signed.error ?? "Unable to generate preview URL." },
        { status: 400 }
      );
    }

    return Response.json({
      ok: true,
      signedUrl: signed.signedUrl,
      expiresInSeconds: signed.expiresInSeconds,
    });
  }

  const validated = validateVerificationDecisionInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await executeAdminVerificationDecision(
    auth.supabase,
    validated.data
  );

  if (result.error || !result.request) {
    return Response.json(
      { error: result.error ?? "Unable to record verification decision." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, request: result.request });
};
