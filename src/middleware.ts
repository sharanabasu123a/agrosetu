import { defineMiddleware } from "astro:middleware";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getAuthenticatedUserAndProfile } from "@/services/auth";
import { evaluateRouteAccess } from "@/lib/auth/rbac";
import { LANGUAGE_COOKIE_NAME, resolvePreferredLanguage } from "@/lib/i18n";

const STATIC_ASSET_PREFIXES = ["/_astro/", "/favicon.svg", "/assets/"] as const;

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;

  if (STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return next();
  }

  const supabaseConfigured = isSupabaseConfigured();
  const queryLang = context.url.searchParams.get("lang");
  if (queryLang === "en" || queryLang === "kn") {
    context.cookies.set(LANGUAGE_COOKIE_NAME, queryLang, {
      path: "/",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  const { user, profile, role } = await getAuthenticatedUserAndProfile({
    request: context.request,
    cookies: context.cookies,
  });

  const lang = resolvePreferredLanguage({
    url: context.url,
    cookies: context.cookies,
    profileLanguage: profile?.preferred_language ?? null,
  });

  context.locals.user = user;
  context.locals.profile = profile;
  context.locals.role = role;
  context.locals.lang = lang;
  context.locals.supabaseConfigured = supabaseConfigured;

  // API routes handle their own JSON 401/403 status responses.
  if (pathname.startsWith("/api/")) {
    return next();
  }

  // Allow password recovery session into /auth/reset-password even if profile fetch is unavailable.
  if (pathname === "/auth/reset-password" && user) {
    return next();
  }

  const decision = evaluateRouteAccess({
    pathname,
    isAuthenticated: Boolean(user),
    role,
    isActive: profile?.is_active ?? true,
  });

  if (!decision.allowed && decision.redirectTo) {
    return context.redirect(decision.redirectTo, 302);
  }

  return next();
});
