import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateCreateBookingInput } from "@/lib/booking/validation";
import { createBookingFromApplication } from "@/services/work";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  const applicationId = params.id;
  if (!applicationId) {
    return Response.json({ error: "Application ID required." }, { status: 400 });
  }

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text) {
      body = JSON.parse(text) as Record<string, unknown>;
    }
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  const validated = validateCreateBookingInput({
    ...body,
    applicationId,
  });
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await createBookingFromApplication(
    auth.supabase,
    applicationId,
    validated.data.notes,
    {
      workPostId: validated.data.workPostId,
      workerCount: validated.data.workerCount,
      agreedTerms: validated.data.agreedTerms,
    }
  );

  if (result.error || !result.data) {
    return Response.json(
      { error: result.error ?? "Failed to create booking." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, booking: result.data }, { status: 201 });
};
