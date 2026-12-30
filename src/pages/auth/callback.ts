import type { APIRoute } from "astro";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { sanitizeRedirectPath } from "@/lib/auth/rbac";
import { validateRequestHostHeaders } from "@/lib/security/origin";

export const prerender = false;

export const GET: APIRoute = async ({ request, cookies, url, redirect }) => {
  const hostCheck = validateRequestHostHeaders({ request, url });
  if (!hostCheck.ok) {
    return new Response("Untrusted host header.", { status: 400 });
  }

  const safeNext = sanitizeRedirectPath(url.searchParams.get("next"), "/dashboard");

  if (!isSupabaseConfigured()) {
    return redirect("/login?error=supabase_unconfigured", 302);
  }

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;

  const supabase = createSupabaseServerClient({ request, cookies });

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return redirect(safeNext, 302);
    }
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (!error) {
      return redirect(safeNext, 302);
    }
  }

  return redirect("/login?error=auth_callback_failed", 302);
};
