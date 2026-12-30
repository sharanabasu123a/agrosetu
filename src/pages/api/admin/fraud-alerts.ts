import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateFraudAlertReviewInput } from "@/lib/admin/validation";
import {
  executeAdminFraudAlertReview,
  fetchAdminFraudAlerts,
  runAdminFraudScan,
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
  const result = await fetchAdminFraudAlerts(auth.supabase, { filterStatus });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, alerts: result.alerts });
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

  if (body.mode === "scan") {
    const scanResult = await runAdminFraudScan(auth.supabase);
    if (scanResult.error) {
      return Response.json(
        { error: scanResult.error },
        { status: scanResult.statusCode ?? 400 }
      );
    }
    return Response.json({
      ok: true,
      newAlertsCount: scanResult.newAlertsCount,
    });
  }

  const validated = validateFraudAlertReviewInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await executeAdminFraudAlertReview(
    auth.supabase,
    validated.data
  );

  if (result.error || !result.alert) {
    return Response.json(
      { error: result.error ?? "Unable to review fraud alert." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, alert: result.alert });
};
