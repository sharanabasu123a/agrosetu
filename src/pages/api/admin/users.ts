import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateUserSuspensionInput } from "@/lib/admin/validation";
import { executeAdminUserSuspension, fetchAdminUsers } from "@/services/admin";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["admin"],
  });
  if (!auth.ok) return auth.response;

  const filterRole = url.searchParams.get("role")?.trim() || "all";
  const filterActive = url.searchParams.get("status")?.trim() || "all";
  const searchQuery = url.searchParams.get("q")?.trim() || null;

  const result = await fetchAdminUsers(auth.supabase, {
    filterRole,
    filterActive,
    searchQuery,
  });

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, users: result.users });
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

  const validated = validateUserSuspensionInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  if (validated.data.targetUserId === auth.user.id) {
    return Response.json(
      { error: "Administrators cannot suspend or alter their own active account." },
      { status: 400 }
    );
  }

  const result = await executeAdminUserSuspension(auth.supabase, validated.data);
  if (result.error || !result.profile) {
    return Response.json(
      { error: result.error ?? "Unable to update account status." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, profile: result.profile });
};
