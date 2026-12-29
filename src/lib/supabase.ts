import { type SupabaseClient } from "@supabase/supabase-js";
import {
  createBrowserClient,
  createServerClient,
  parseCookieHeader,
} from "@supabase/ssr";
import type { AstroCookieSetOptions, AstroCookies } from "astro";
import type { Database } from "@/types/database";
import { getSupabaseEnv, isSupabaseEnvValid } from "@/lib/env";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Returns true if Supabase URL and anon key environment variables are populated.
 */
export function isSupabaseConfigured(): boolean {
  return isSupabaseEnvValid();
}

/**
 * Returns a memoized cookie-backed browser Supabase client, or null if env vars are not set.
 * Uses @supabase/ssr createBrowserClient so session tokens are stored in cookies, never localStorage.
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const env = getSupabaseEnv();
  if (!isSupabaseEnvValid(env)) {
    return null;
  }

  if (!browserClient) {
    browserClient = createBrowserClient<Database>(env.url, env.anonKey, {
      isSingleton: false,
      cookieOptions: {
        path: "/",
        sameSite: "lax",
      },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return browserClient;
}

/**
 * Returns a browser Supabase client or throws a descriptive setup error.
 */
export function requireSupabaseBrowserClient(): SupabaseClient<Database> {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error(
      "Supabase is not configured. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in .env."
    );
  }
  return client;
}

/**
 * Creates a cookie-aware Supabase server client for Astro SSR pages, middleware, and API routes.
 */
export function createSupabaseServerClient({
  request,
  cookies,
}: {
  request: Request;
  cookies: AstroCookies;
}): SupabaseClient<Database> {
  const env = getSupabaseEnv();
  if (!isSupabaseEnvValid(env)) {
    throw new Error(
      "Supabase is not configured. Set PUBLIC_SUPABASE_URL and PUBLIC_SUPABASE_ANON_KEY in .env."
    );
  }

  const cookieHeader = request.headers.get("Cookie") ?? "";
  const isHttps =
    request.url.startsWith("https://") ||
    request.headers.get("x-forwarded-proto") === "https";

  return createServerClient<Database>(env.url, env.anonKey, {
    cookieOptions: {
      path: "/",
      sameSite: "lax",
      secure: isHttps,
    },
    cookies: {
      getAll() {
        return parseCookieHeader(cookieHeader).map(({ name, value }) => ({
          name,
          value: value ?? "",
        }));
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          cookies.set(name, value, {
            ...(options as AstroCookieSetOptions),
            path: "/",
            sameSite: "lax",
            secure: isHttps,
          });
        });
      },
    },
  });
}

/**
 * Resets the memoized browser client instance (primarily useful in unit tests).
 */
export function resetSupabaseBrowserClient(): void {
  browserClient = null;
}
