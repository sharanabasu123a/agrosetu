import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  validateEmailRegisterInput,
  validatePhoneRegisterInput,
} from "@/lib/auth/validation";
import { getRoleHomePath } from "@/lib/auth/roles";
import { buildTrustedCallbackUrl } from "@/lib/security/origin";
import { fetchUserProfile } from "@/services/auth";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, url }) => {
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
    const validated = validatePhoneRegisterInput(body);
    if (!validated.success || !validated.data) {
      return Response.json({ errors: validated.errors }, { status: 400 });
    }

    const { fullName, phone, district, role, preferredLanguage } = validated.data;
    const { error } = await supabase.auth.signInWithOtp({
      phone,
      options: {
        shouldCreateUser: true,
        data: {
          full_name: fullName,
          role,
          district: district ?? null,
          preferred_language: preferredLanguage,
        },
      },
    });

    if (error) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    return Response.json({
      ok: true,
      mode: "phone",
      otpSent: true,
      phone,
    });
  }

  const validated = validateEmailRegisterInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const { fullName, email, phone, district, password, role, preferredLanguage } =
    validated.data;

  const callbackResolution = buildTrustedCallbackUrl({
    path: "/auth/callback",
    request,
    url,
  });
  if (!callbackResolution.ok) {
    return Response.json(
      { error: "Untrusted application origin." },
      { status: 400 }
    );
  }
  const callbackUrl = callbackResolution.callbackUrl;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callbackUrl,
      data: {
        full_name: fullName,
        role,
        phone: phone ?? null,
        district: district ?? null,
        preferred_language: preferredLanguage,
      },
    },
  });

  if (error) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  if (!data.session || !data.user) {
    return Response.json({
      ok: true,
      mode: "email",
      requiresEmailConfirmation: true,
    });
  }

  const profile = await fetchUserProfile(supabase, data.user.id);
  const authoritativeRole = profile?.role ?? role;

  return Response.json({
    ok: true,
    mode: "email",
    requiresEmailConfirmation: false,
    redirectTo: getRoleHomePath(authoritativeRole),
  });
};
