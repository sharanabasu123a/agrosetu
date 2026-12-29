export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
}

/**
 * Reads Supabase configuration from Astro public or server environment variables.
 */
export function getSupabaseEnv(): SupabaseEnvConfig {
  const url = (
    import.meta.env.PUBLIC_SUPABASE_URL ??
    import.meta.env.SUPABASE_URL ??
    ""
  ).trim();
  const anonKey = (
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY ??
    import.meta.env.SUPABASE_ANON_KEY ??
    ""
  ).trim();

  return { url, anonKey };
}

/**
 * Returns true when both a valid-looking Supabase URL and anon key are set.
 */
export function isSupabaseEnvValid(config: SupabaseEnvConfig = getSupabaseEnv()): boolean {
  return Boolean(config.url && config.anonKey);
}

/**
 * Returns the optional MapLibre GL style URL from environment variables.
 */
export function getMapLibreStyleUrl(): string | undefined {
  const styleUrl = import.meta.env.PUBLIC_MAPLIBRE_STYLE_URL?.trim();
  return styleUrl ? styleUrl : undefined;
}
