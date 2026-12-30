import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateChatReportModerationInput } from "@/lib/admin/validation";
import {
  executeAdminChatReportModeration,
  fetchAdminChatReports,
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
  const result = await fetchAdminChatReports(auth.supabase, { filterStatus });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, reports: result.reports });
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

  const validated = validateChatReportModerationInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await executeAdminChatReportModeration(
    auth.supabase,
    validated.data
  );

  if (result.error || !result.report) {
    return Response.json(
      { error: result.error ?? "Unable to moderate chat report." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, report: result.report });
};
