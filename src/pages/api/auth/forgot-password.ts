import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { validateForgotPasswordInput } from "@/lib/auth/validation";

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

  const supabase = createSupabaseServerClient({ request, cookies });
  const redirectTo = new URL("/auth/callback?next=/auth/reset-password", url.origin).toString();

  await supabase.auth.resetPasswordForEmail(validated.data.email, {
    redirectTo,
  });

  // Always return neutral success to prevent email enumeration.
  return Response.json({ ok: true });
};
