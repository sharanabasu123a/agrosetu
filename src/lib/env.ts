export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

function readEnvString(name: string): string {
  const procEnv = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process?.env;
  const metaEnv = import.meta.env as Record<string, string | undefined>;
  return (metaEnv[name] ?? procEnv?.[name] ?? "").trim();
}

/**
 * Reads Supabase configuration from Astro public or server environment variables.
 */
export function getSupabaseEnv(): SupabaseEnvConfig {
  const url = readEnvString("PUBLIC_SUPABASE_URL") || readEnvString("SUPABASE_URL");
  const anonKey =
    readEnvString("PUBLIC_SUPABASE_ANON_KEY") || readEnvString("SUPABASE_ANON_KEY");

  return { url, anonKey };
}

/**
 * Returns true when both a valid-looking Supabase URL and anon key are set.
 */
export function isSupabaseEnvValid(
  config: SupabaseEnvConfig = getSupabaseEnv()
): boolean {
  return Boolean(config.url && config.anonKey);
}

/**
 * Returns the optional MapLibre GL style URL from environment variables.
 */
export function getMapLibreStyleUrl(): string | undefined {
  const styleUrl = readEnvString("PUBLIC_MAPLIBRE_STYLE_URL");
  return styleUrl ? styleUrl : undefined;
}

/**
 * Returns the configured canonical application origin (scheme + host + optional port)
 * used for auth callbacks without trusting arbitrary incoming Host headers.
 */
export function getCanonicalAppOrigin(): string | undefined {
  const raw = readEnvString("APP_ORIGIN") || readEnvString("PUBLIC_APP_ORIGIN");
  if (!raw) return undefined;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

/**
 * Returns normalized origin strings from APP_ORIGIN, PUBLIC_APP_ORIGIN, and TRUSTED_ORIGINS.
 */
export function getConfiguredTrustedOrigins(): string[] {
  const origins = new Set<string>();
  const canonical = getCanonicalAppOrigin();
  if (canonical) {
    origins.add(canonical);
  }

  const rawList = readEnvString("TRUSTED_ORIGINS");
  if (rawList) {
    for (const entry of rawList.split(",")) {
      const trimmed = entry.trim();
      if (!trimmed) continue;
      try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          origins.add(parsed.origin);
        }
      } catch {
        // Ignore malformed entry cleanly
      }
    }
  }

  return Array.from(origins);
}
