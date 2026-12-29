import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  fetchMyNotifications,
  markNotificationsRead,
} from "@/services/booking";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const unreadOnly = url.searchParams.get("unreadOnly") === "true";
  const result = await fetchMyNotifications(auth.supabase, auth.user.id, {
    unreadOnly,
  });

  return Response.json({
    ok: true,
    notifications: result.notifications,
    unreadCount: result.unreadCount,
  });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  let notificationId: string | null = null;
  try {
    const text = await request.text();
    if (text) {
      const body = JSON.parse(text) as Record<string, unknown>;
      if (typeof body.notificationId === "string" && body.notificationId.trim()) {
        notificationId = body.notificationId.trim();
      }
    }
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const result = await markNotificationsRead(auth.supabase, notificationId);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  return Response.json({ ok: true, updatedCount: result.updatedCount });
};
