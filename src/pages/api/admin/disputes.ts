import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateDisputeResolutionInput } from "@/lib/admin/validation";
import {
  executeAdminDisputeResolution,
  fetchAdminBookingDisputes,
} from "@/services/admin";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["admin"],
  });
  if (!auth.ok) return auth.response;

  const bookingKind = url.searchParams.get("kind")?.trim() || "all";
  const result = await fetchAdminBookingDisputes(auth.supabase, { bookingKind });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, disputes: result.disputes });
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

  const validated = validateDisputeResolutionInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await executeAdminDisputeResolution(
    auth.supabase,
    validated.data
  );

  if (result.error || !result.result) {
    return Response.json(
      { error: result.error ?? "Unable to resolve booking dispute." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, resolution: result.result });
};
