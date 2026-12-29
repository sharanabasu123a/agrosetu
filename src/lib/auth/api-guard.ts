import type { AstroCookies } from "astro";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database, UserProfile, UserRole } from "@/types";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { fetchUserProfile } from "@/services/auth";

export type ApiAuthResult =
  | {
      ok: true;
      supabase: SupabaseClient<Database>;
      user: User;
      profile: UserProfile;
    }
  | {
      ok: false;
      response: Response;
    };

/**
 * Authenticates an API request via Supabase SSR cookies and enforces authoritative DB role authorization.
 */
export async function requireAuthenticatedRole({
  request,
  cookies,
  allowedRoles,
}: {
  request: Request;
  cookies: AstroCookies;
  allowedRoles: readonly UserRole[];
}): Promise<ApiAuthResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: Response.json(
        { errorCode: "supabaseNotConfigured" },
        { status: 503 }
      ),
    };
  }

  const supabase = createSupabaseServerClient({ request, cookies });
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      ok: false,
      response: Response.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  const profile = await fetchUserProfile(supabase, user.id);
  if (!profile || !profile.is_active) {
    return {
      ok: false,
      response: Response.json(
        { error: "Account profile is inactive or unavailable." },
        { status: 403 }
      ),
    };
  }

  if (!allowedRoles.includes(profile.role)) {
    return {
      ok: false,
      response: Response.json(
        { error: "Unauthorized for this resource." },
        { status: 403 }
      ),
    };
  }

  return { ok: true, supabase, user, profile };
}
