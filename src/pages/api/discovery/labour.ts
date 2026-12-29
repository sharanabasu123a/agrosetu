import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { fetchUserProfile } from "@/services/auth";
import { validateLabourDiscoveryQuery } from "@/lib/discovery/validation";
import { searchNearbyLabour } from "@/services/discovery";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url }) => {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { errorCode: "supabaseNotConfigured" },
      { status: 503 }
    );
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  const profile = await fetchUserProfile(supabase, user.id);
  if (
    !profile ||
    !profile.is_active ||
    (profile.role !== "farmer" && profile.role !== "admin")
  ) {
    return Response.json(
      { error: "Unauthorized: only active farmers can discover nearby labour." },
      { status: 403 }
    );
  }

  const validated = validateLabourDiscoveryQuery({
    centerLat: url.searchParams.get("centerLat"),
    centerLng: url.searchParams.get("centerLng"),
    radiusKm: url.searchParams.get("radiusKm"),
    workCategories: url.searchParams.get("workCategories"),
    availability: url.searchParams.get("availability"),
    verifiedOnly: url.searchParams.get("verifiedOnly"),
    state: url.searchParams.get("state"),
    district: url.searchParams.get("district"),
    taluk: url.searchParams.get("taluk"),
    village: url.searchParams.get("village"),
    page: url.searchParams.get("page"),
    pageSize: url.searchParams.get("pageSize"),
  });

  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const query = validated.data;
  const effectiveLat = query.centerLat ?? profile.latitude;
  const effectiveLng = query.centerLng ?? profile.longitude;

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

  const searchResult = await searchNearbyLabour(supabase, {
    ...query,
    centerLat: effectiveLat,
    centerLng: effectiveLng,
  });

  if (searchResult.error || !searchResult.data) {
    return Response.json(
      { error: searchResult.error ?? "Failed to search nearby labour." },
      { status: 400 }
    );
  }

  return Response.json({
    ok: true,
    needsCenterLocation: false,
    usingCustomCenter:
      query.centerLat !== null && query.centerLng !== null,
    ...searchResult.data,
  });
};
