import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import {
  VEHICLE_LISTING_STATUSES,
  validateVehicleInput,
} from "@/lib/vehicles/validation";
import { createVehicleListing, fetchOwnerVehicles } from "@/services/vehicles";
import type { VehicleListingStatus } from "@/types";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const rawStatus = url.searchParams.get("status");
  const statusFilter =
    rawStatus && (VEHICLE_LISTING_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as VehicleListingStatus)
      : null;

  const vehicles = await fetchOwnerVehicles(
    auth.supabase,
    auth.user.id,
    statusFilter
  );

  return Response.json({ ok: true, vehicles });
};

export const POST: APIRoute = async ({ request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const validated = validateVehicleInput(body, { isCreate: true });
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  // Strictly enforce uploaded photo ownership prefix (never trust client-supplied paths from other users)
  const safePhotos = validated.data.photoPaths.filter((p) =>
    p.startsWith(`${auth.user.id}/`)
  );

  const created = await createVehicleListing(auth.supabase, auth.user.id, {
    ...validated.data,
    photoPaths: safePhotos,
  });

  if (created.error || !created.data) {
    return Response.json(
      { error: created.error ?? "Failed to create vehicle listing." },
      { status: 400 }
    );
  }

  return Response.json({ ok: true, vehicle: created.data }, { status: 201 });
};
