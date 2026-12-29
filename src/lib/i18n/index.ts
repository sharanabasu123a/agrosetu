import type { AstroCookies } from "astro";
import type { SupportedLanguage } from "@/types";
import { normalizeLanguage } from "@/lib/auth/validation";

export const LANGUAGE_COOKIE_NAME = "agro_setu_lang";

export * from "./auth";

/**
 * Resolves the UI language from query parameter (?lang=kn|en), user profile preference,
 * or non-sensitive language preference cookie.
 */
export function resolvePreferredLanguage({
  url,
  cookies,
  profileLanguage,
}: {
  url?: URL;
  cookies?: AstroCookies;
  profileLanguage?: SupportedLanguage | null;
}): SupportedLanguage {
  const queryLang = url?.searchParams.get("lang");
  if (queryLang === "en" || queryLang === "kn") {
    return queryLang;
  }

  const cookieLang = cookies?.get(LANGUAGE_COOKIE_NAME)?.value;
  if (cookieLang === "en" || cookieLang === "kn") {
    return cookieLang;
  }

  if (profileLanguage) {
    return normalizeLanguage(profileLanguage);
  }

  return "en";
}
