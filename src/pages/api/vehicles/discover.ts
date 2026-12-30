import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateVehicleDiscoveryQuery } from "@/lib/vehicles/validation";
import { searchNearbyVehicles } from "@/services/vehicles";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["farmer", "admin"],
  });
  if (!auth.ok) return auth.response;

  const sp = url.searchParams;
  const raw: Record<string, unknown> = {
    centerLat: sp.get("centerLat") ?? auth.profile.latitude ?? "",
    centerLng: sp.get("centerLng") ?? auth.profile.longitude ?? "",
    radiusKm: sp.get("radiusKm") ?? 25,
    categories: sp.get("categories") ?? "",
    priceUnit: sp.get("priceUnit") ?? "",
    availability: sp.get("availability") ?? "",
    verifiedOnly: sp.get("verifiedOnly") === "true",
    state: sp.get("state") ?? "",
    district: sp.get("district") ?? "",
    taluk: sp.get("taluk") ?? "",
    village: sp.get("village") ?? "",
    page: sp.get("page") ?? 1,
    pageSize: sp.get("pageSize") ?? 12,
  };

  const validated = validateVehicleDiscoveryQuery(raw);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  if (
    validated.data.centerLat === null ||
    validated.data.centerLng === null
  ) {
    return Response.json(
      { error: "Select a location to search for nearby vehicles." },
      { status: 400 }
    );
  }

  const res = await searchNearbyVehicles(auth.supabase, {
    ...validated.data,
    centerLat: validated.data.centerLat,
    centerLng: validated.data.centerLng,
  });

  if (res.error || !res.data) {
    return Response.json(
      { error: res.error ?? "Unable to search vehicles." },
      { status: res.statusCode ?? 400 }
    );
  }

  return Response.json({ ok: true, ...res.data });
};
