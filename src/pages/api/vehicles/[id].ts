import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { VEHICLE_AVAILABILITY_STATUSES } from "@/lib/profile/validation";
import {
  VEHICLE_LISTING_STATUSES,
  validateVehicleInput,
} from "@/lib/vehicles/validation";
import {
  fetchVehicleDetail,
  updateVehicleListing,
  updateVehicleListingQuickState,
} from "@/services/vehicles";
import type { VehicleAvailabilityStatus, VehicleListingStatus } from "@/types";

export const prerender = false;

export const GET: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const vehicleId = params.id;
  if (!vehicleId) {
    return Response.json({ error: "Vehicle ID required." }, { status: 400 });
  }

  const result = await fetchVehicleDetail(auth.supabase, vehicleId, auth.user.id);
  if (!result.detail) {
    return Response.json({ error: "Vehicle listing not found." }, { status: 404 });
  }

  return Response.json({ ok: true, ...result });
};

export const PATCH: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const vehicleId = params.id;
  if (!vehicleId) {
    return Response.json({ error: "Vehicle ID required." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request payload." }, { status: 400 });
  }

  if (body.quickState === true) {
    const listingStatus =
      typeof body.listingStatus === "string" &&
      (VEHICLE_LISTING_STATUSES as readonly string[]).includes(body.listingStatus)
        ? (body.listingStatus as VehicleListingStatus)
        : undefined;
    const availabilityStatus =
      typeof body.availabilityStatus === "string" &&
      (VEHICLE_AVAILABILITY_STATUSES as readonly string[]).includes(
        body.availabilityStatus
      )
        ? (body.availabilityStatus as VehicleAvailabilityStatus)
        : undefined;

    if (!listingStatus && !availabilityStatus) {
      return Response.json({ error: "Invalid quick state update." }, { status: 400 });
    }

    const updatedQuick = await updateVehicleListingQuickState(
      auth.supabase,
      auth.user.id,
      vehicleId,
      { listingStatus, availabilityStatus }
    );
    if (updatedQuick.error || !updatedQuick.data) {
      return Response.json(
        { error: updatedQuick.error ?? "Failed to update vehicle." },
        { status: updatedQuick.statusCode ?? 400 }
      );
    }
    return Response.json({ ok: true, vehicle: updatedQuick.data });
  }

  const validated = validateVehicleInput(body, { isCreate: false });
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const safePhotos = validated.data.photoPaths.filter((p) =>
    p.startsWith(`${auth.user.id}/`)
  );

  const updated = await updateVehicleListing(
    auth.supabase,
    auth.user.id,
    vehicleId,
    { ...validated.data, photoPaths: safePhotos }
  );

  if (updated.error || !updated.data) {
    return Response.json(
      { error: updated.error ?? "Failed to update vehicle listing." },
      { status: updated.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, vehicle: updated.data });
};

export const DELETE: APIRoute = async ({ params, request, cookies }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["vehicle_owner", "admin"],
  });
  if (!auth.ok) return auth.response;

  const vehicleId = params.id;
  if (!vehicleId) {
    return Response.json({ error: "Vehicle ID required." }, { status: 400 });
  }

  const { data: existing } = await auth.supabase
    .from("vehicles")
    .select("id, owner_id, listing_status")
    .eq("id", vehicleId)
    .maybeSingle();

  if (!existing) {
    return Response.json({ error: "Vehicle listing not found." }, { status: 404 });
  }
  if (existing.owner_id !== auth.user.id && auth.profile.role !== "admin") {
    return Response.json({ error: "Unauthorized." }, { status: 403 });
  }
  if (existing.listing_status !== "draft" && existing.listing_status !== "paused") {
    return Response.json(
      { error: "Pause an active vehicle listing before deleting it." },
      { status: 400 }
    );
  }

  const { error } = await auth.supabase
    .from("vehicles")
    .delete()
    .eq("id", vehicleId);

  if (error) {
    return Response.json({ error: "Failed to delete vehicle listing." }, { status: 400 });
  }

  return Response.json({ ok: true });
};
