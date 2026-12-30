import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  fetchMyConversations,
  getOrCreateBookingConversation,
  getOrCreateVehicleBookingConversation,
} from "@/services/chat";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const result = await fetchMyConversations(auth.supabase);
  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, conversations: result.conversations });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const bookingType =
    body.bookingType === "vehicle" ? "vehicle" : "work";
  const bookingId =
    typeof body.bookingId === "string" ? body.bookingId.trim() : "";

  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles:
      bookingType === "vehicle"
        ? ["farmer", "vehicle_owner", "admin"]
        : ["farmer", "labour", "admin"],
  });
  if (!auth.ok) return auth.response;

  if (!bookingId) {
    return Response.json(
      { error: "Booking ID is required to open chat." },
      { status: 400 }
    );
  }

  const result =
    bookingType === "vehicle"
      ? await getOrCreateVehicleBookingConversation(auth.supabase, bookingId)
      : await getOrCreateBookingConversation(auth.supabase, bookingId);

  if (result.error || !result.conversation) {
    return Response.json(
      { error: result.error ?? "Unable to open booking conversation." },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json(
    { ok: true, conversation: result.conversation },
    { status: 200 }
  );
};
