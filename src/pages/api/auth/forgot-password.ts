import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { validateForgotPasswordInput } from "@/lib/auth/validation";
import { buildTrustedCallbackUrl } from "@/lib/security/origin";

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

  const validated = validateForgotPasswordInput(body);
  if (!validated.success || !validated.data) {
    return Response.json({ errors: validated.errors }, { status: 400 });
  }

  const callbackResolution = buildTrustedCallbackUrl({
    path: "/auth/callback?next=/auth/reset-password",
    request,
    url,
  });
  if (!callbackResolution.ok) {
    return Response.json(
      { error: "Untrusted application origin." },
      { status: 400 }
    );
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const redirectTo = callbackResolution.callbackUrl;

  await supabase.auth.resetPasswordForEmail(validated.data.email, {
    redirectTo,
  });

  // Always return neutral success to prevent email enumeration.
  return Response.json({ ok: true });
};
