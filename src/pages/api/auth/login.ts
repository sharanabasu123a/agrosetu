import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  validateEmailLoginInput,
  validatePhoneOtpRequestInput,
} from "@/lib/auth/validation";
import { getRoleHomePath } from "@/lib/auth/roles";
import { sanitizeRedirectPath } from "@/lib/auth/rbac";
import { fetchUserProfile } from "@/services/auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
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

  const mode = body.mode === "phone" ? "phone" : "email";
  const supabase = createSupabaseServerClient({ request, cookies });

  if (mode === "phone") {
    const validated = validatePhoneOtpRequestInput(body);
    if (!validated.success || !validated.data) {
      return Response.json({ errors: validated.errors }, { status: 400 });
    }

    const { error } = await supabase.auth.signInWithOtp({
      phone: validated.data.phone,
      options: {
        shouldCreateUser: false,
      },
    });

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json({
      ok: true,
      mode: "phone",
      otpSent: true,
      phone: validated.data.phone,
    });
  }

  const validated = validateEmailLoginInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: validated.data.email,
    password: validated.data.password,
  });

  if (error || !data.user) {
    return Response.json(
      { error: error?.message ?? "Invalid email or password." },
      { status: 401 }
    );
  }

  const profile = await fetchUserProfile(supabase, data.user.id);
  if (!profile || !profile.is_active) {
    await supabase.auth.signOut();
    return Response.json(
      { error: "Account profile is inactive or unavailable." },
      { status: 403 }
    );
  }

  const requestedNext = typeof body.next === "string" ? body.next : null;
  const fallbackPath = getRoleHomePath(profile.role);
  const redirectTo = sanitizeRedirectPath(requestedNext, fallbackPath);

  return Response.json({
    ok: true,
    redirectTo,
  });
};
