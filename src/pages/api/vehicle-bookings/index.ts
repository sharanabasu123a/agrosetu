import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateVehicleBookingRequestInput } from "@/lib/vehicles/validation";
import {
  fetchMyVehicleBookings,
  requestVehicleBooking,
} from "@/services/vehicles";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const filter = url.searchParams.get("filter") ?? "all";
  const result = await fetchMyVehicleBookings(auth.supabase, filter);
  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, bookings: result.bookings });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const validated = validateVehicleBookingRequestInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const res = await requestVehicleBooking(auth.supabase, validated.data);
  if (res.error || !res.booking) {
    return Response.json(
      { error: res.error ?? "Unable to create vehicle booking request." },
      { status: res.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, booking: res.booking }, { status: 201 });
};
