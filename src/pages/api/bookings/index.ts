import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  validateBookingFilterBucket,
  validateCreateBookingInput,
} from "@/lib/booking/validation";
import { fetchMyBookings } from "@/services/booking";
import { createBookingFromApplication } from "@/services/work";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "labour", "admin"],
  });
  if (!auth.ok) return auth.response;

  const filter = validateBookingFilterBucket(url.searchParams.get("filter"));
  const result = await fetchMyBookings(auth.supabase, filter);

  if (result.error) {
    return Response.json(
      { error: result.error },
      { status: result.statusCode ?? 400 }
    );
  }

  return Response.json({
    ok: true,
    filter,
    bookings: result.bookings,
  });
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

  const validated = validateCreateBookingInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const result = await createBookingFromApplication(
    auth.supabase,
    validated.data.applicationId,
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
