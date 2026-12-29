import type { APIRoute } from "astro";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  if (isSupabaseConfigured()) {
    try {
      const supabase = createSupabaseServerClient({ request, cookies });
      await supabase.auth.signOut();
    } catch {
      // Proceed to response cleanly even if session cookie was already invalid.
    }
  }

  return Response.json({
    ok: true,
    redirectTo: "/login",
  });
};
