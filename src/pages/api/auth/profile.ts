import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { validateProfileUpdateInput } from "@/lib/auth/validation";
import { LANGUAGE_COOKIE_NAME } from "@/lib/i18n";
import type { Database } from "@/types";

export const prerender = false;

const FORBIDDEN_PROFILE_KEYS = [
  "role",
  "role_verified",
  "is_active",
  "id",
  "email",
  "created_at",
] as const;

export const PATCH: APIRoute = async ({ request, cookies }) => {
  if (!isSupabaseConfigured()) {
    return Response.json(
      { errorCode: "supabaseNotConfigured" },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ errorCode: "unexpected" }, { status: 400 });
  }

  // Defense in depth: reject any client attempt to modify privileged or read-only columns.
  if (FORBIDDEN_PROFILE_KEYS.some((key) => key in body)) {
    return Response.json(
      { error: "Role and privileged account flags cannot be self-modified." },
      { status: 403 }
    );
  }

  const validated = validateProfileUpdateInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  const d = validated.data;
  const updatePayload: Database["public"]["Tables"]["profiles"]["Update"] = {
    full_name: d.fullName,
    preferred_language: d.preferredLanguage,
    district: d.district ?? null,
    taluk: d.taluk ?? null,
    village: d.village ?? null,
  };

  if ("state" in body) {
    updatePayload.state = d.state ?? null;
  }
  if ("phone" in body) {
    updatePayload.phone = d.phone ?? null;
  }
  if ("latitude" in body || "longitude" in body) {
    updatePayload.latitude = d.latitude;
    updatePayload.longitude = d.longitude;
  }
  if ("locationLabel" in body) {
    updatePayload.location_label = d.locationLabel ?? null;
  }
  if ("shareExactLocation" in body) {
    updatePayload.share_exact_location = d.shareExactLocation;
  }
  if ("serviceRadiusKm" in body) {
    updatePayload.service_radius_km = d.serviceRadiusKm;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  cookies.set(LANGUAGE_COOKIE_NAME, d.preferredLanguage, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  return Response.json({ ok: true, profile: data });
};
