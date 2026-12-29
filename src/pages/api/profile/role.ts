import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { fetchUserProfile } from "@/services/auth";
import {
  fetchRoleSpecificProfile,
  upsertFarmerProfile,
  upsertLabourProfile,
  upsertVehicleOwnerProfile,
} from "@/services/profile";
import {
  validateFarmerProfileInput,
  validateLabourProfileInput,
  validateVehicleOwnerProfileInput,
} from "@/lib/profile/validation";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies }) => {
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
  if (!profile || !profile.is_active) {
    return Response.json({ error: "Profile unavailable." }, { status: 403 });
  }

  const roleProfile = await fetchRoleSpecificProfile(
    supabase,
    user.id,
    profile.role
  );

  return Response.json({
    ok: true,
    role: profile.role,
    roleProfile,
  });
};

export const PUT: APIRoute = async ({ request, cookies }) => {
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

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  const profile = await fetchUserProfile(supabase, user.id);
  if (!profile || !profile.is_active) {
    return Response.json({ error: "Profile unavailable." }, { status: 403 });
  }

  // Never trust a client-supplied role; reject mismatch explicitly.
  if (
    typeof body.targetRole === "string" &&
    body.targetRole !== profile.role
  ) {
    return Response.json(
      { error: "Unauthorized: cannot modify another role profile." },
      { status: 403 }
    );
  }

  if (profile.role === "farmer") {
    const validated = validateFarmerProfileInput(body);
    if (!validated.success || !validated.data) {
      return Response.json({ errors: validated.errors }, { status: 400 });
    }
    const { data, error } = await upsertFarmerProfile(
      supabase,
      user.id,
      validated.data
    );
    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true, role: "farmer", roleProfile: data });
  }

  if (profile.role === "labour") {
    const validated = validateLabourProfileInput(body);
    if (!validated.success || !validated.data) {
      return Response.json({ errors: validated.errors }, { status: 400 });
    }
    const { data, error } = await upsertLabourProfile(
      supabase,
      user.id,
      validated.data
    );
    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({ ok: true, role: "labour", roleProfile: data });
  }

  if (profile.role === "vehicle_owner") {
    const validated = validateVehicleOwnerProfileInput(body);
    if (!validated.success || !validated.data) {
      return Response.json({ errors: validated.errors }, { status: 400 });
    }
    const { data, error } = await upsertVehicleOwnerProfile(
      supabase,
      user.id,
      validated.data
    );
    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json({
      ok: true,
      role: "vehicle_owner",
      roleProfile: data,
    });
  }

  return Response.json(
    { error: "Role-specific profile is not applicable for this role." },
    { status: 403 }
  );
};
