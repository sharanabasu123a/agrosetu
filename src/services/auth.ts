import type { AstroCookies } from "astro";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database, UserProfile, UserRole } from "@/types";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { isUserRole } from "@/lib/auth/roles";

export interface AuthenticatedContext {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole | null;
}

/**
 * Fetches the authenticated Supabase user via auth.getUser() (server-verified JWT)
 * and loads their authoritative role & profile from public.profiles.
 * Never trusts client-provided role metadata for authorization.
 */
export async function getAuthenticatedUserAndProfile({
  request,
  cookies,
}: {
  request: Request;
  cookies: AstroCookies;
}): Promise<AuthenticatedContext> {
  if (!isSupabaseConfigured()) {
    return { user: null, profile: null, role: null };
  }

  try {
    const supabase = createSupabaseServerClient({ request, cookies });
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return { user: null, profile: null, role: null };
    }

    const profile = await fetchUserProfile(supabase, user.id);
    if (!profile || !profile.is_active || !isUserRole(profile.role)) {
      return { user, profile: profile ?? null, role: null };
    }

    return {
      user,
      profile,
      role: profile.role,
    };
  } catch {
    return { user: null, profile: null, role: null };
  }
}

/**
 * Loads the user's authoritative profile row from PostgreSQL under RLS.
 */
export async function fetchUserProfile(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data;
}
