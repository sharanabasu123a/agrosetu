import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateVehicleBookingActionInput } from "@/lib/vehicles/validation";
import { executeVehicleBookingAction } from "@/services/vehicles";

export const prerender = false;

export const POST: APIRoute = async ({ params, request, cookies }) => {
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const validated = validateVehicleBookingActionInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await executeVehicleBookingAction(
    auth.supabase,
    bookingId,
    validated.data
  );

  if (result.error || !result.booking) {
    return Response.json(
      { error: result.error ?? "Unable to update vehicle booking." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, booking: result.booking });
};
