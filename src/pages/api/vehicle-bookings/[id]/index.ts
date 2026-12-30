import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { fetchVehicleBookingDetail } from "@/services/vehicles";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const bookingId = params.id;
  if (!bookingId) {
    return Response.json({ error: "Booking ID required." }, { status: 400 });
  }

  const result = await fetchVehicleBookingDetail(
    auth.supabase,
    bookingId,
    auth.user.id
  );
  if (result.error || !result.detail) {
    return Response.json(
      { error: result.error ?? "Vehicle booking not found." },
      { status: result.statusCode ?? 404 }
    );
  }

  return Response.json({
    ok: true,
    detail: result.detail,
    events: result.events,
  });
};
