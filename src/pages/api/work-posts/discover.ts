import type { APIRoute } from "astro";
import { requireAuthenticatedRole } from "@/lib/auth/api-guard";
import { validateWorkDiscoveryQuery } from "@/lib/work/validation";
import { searchNearbyWorkPosts } from "@/services/work";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  const auth = await requireAuthenticatedRole({
    request,
    cookies,
    allowedRoles: ["labour", "admin"],
  });
  if (!auth.ok) return auth.response;

  const validated = validateWorkDiscoveryQuery({
    centerLat: url.searchParams.get("centerLat"),
    centerLng: url.searchParams.get("centerLng"),
    radiusKm: url.searchParams.get("radiusKm"),
    workCategories: url.searchParams.get("workCategories"),
    wageType: url.searchParams.get("wageType"),
    page: url.searchParams.get("page"),
    pageSize: url.searchParams.get("pageSize"),
  });

  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const query = validated.data;
  const effectiveLat = query.centerLat ?? auth.profile.latitude;
  const effectiveLng = query.centerLng ?? auth.profile.longitude;

  if (effectiveLat === null || effectiveLng === null) {
    return Response.json({
      ok: true,
      needsCenterLocation: true,
      results: [],
      totalCount: 0,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: 0,
      radiusKm: query.radiusKm,
    });
  }

  const result = await searchNearbyWorkPosts(auth.supabase, {
    ...query,
    centerLat: effectiveLat,
    centerLng: effectiveLng,
  });

  if (result.error || !result.data) {
    return Response.json(
      { error: result.error ?? "Failed to search work posts." },
      { status: 400 }
    );
  }

  return Response.json({
    ok: true,
    needsCenterLocation: false,
    usingCustomCenter: query.centerLat !== null && query.centerLng !== null,
    ...result.data,
  });
};
