import { defineMiddleware } from "astro:middleware";
import { getMapLibreStyleUrl, getSupabaseEnv } from "@/lib/env";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getAuthenticatedUserAndProfile } from "@/services/auth";
import { evaluateRouteAccess } from "@/lib/auth/rbac";
import { LANGUAGE_COOKIE_NAME, resolvePreferredLanguage } from "@/lib/i18n";
import {
  applySecurityHeaders,
  collectInlineScriptSha256Hashes,
} from "@/lib/security/headers";
import { validateRequestHostHeaders } from "@/lib/security/origin";
import {
  checkEndpointRateLimit,
  extractClientRateLimitKey,
  resolveApiRateLimitRule,
} from "@/lib/security/rate-limit";

const STATIC_ASSET_PREFIXES = ["/_astro/", "/favicon.svg", "/assets/"] as const;

async function finalizeWithSecurityHeaders({
  request,
  response,
  isApi,
}: {
  request: Request;
  response: Response;
  isApi: boolean;
}): Promise<Response> {
  const { url: supabaseUrl } = getSupabaseEnv();
  const mapLibreStyleUrl = getMapLibreStyleUrl();
  const isDev = Boolean(import.meta.env.DEV);
  const contentType = response.headers.get("content-type") ?? "";
  const isHtml =
    !isApi &&
    contentType.toLowerCase().includes("text/html") &&
    response.status >= 200 &&
    response.status < 300 &&
    response.body !== null;

  const headers = new Headers(response.headers);

  if (isHtml) {
    const html = await response.text();
    const inlineScriptHashes = await collectInlineScriptSha256Hashes(html);
    applySecurityHeaders({
      headers,
      request,
      supabaseUrl,
      mapLibreStyleUrl,
      inlineScriptHashes,
      isDev,
      isApi: false,
    });
    return new Response(html, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  applySecurityHeaders({
    headers,
    request,
    supabaseUrl,
    mapLibreStyleUrl,
    isDev,
    isApi,
  });
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const isApi = pathname.startsWith("/api/");

  if (STATIC_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    const assetResponse = await next();
    const headers = new Headers(assetResponse.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers,
    });
  }

  // Reject untrusted/malformed Host or X-Forwarded-Host headers before auth or redirects
  const hostCheck = validateRequestHostHeaders({
    request: context.request,
    url: context.url,
  });
  if (!hostCheck.ok) {
    const rejectRes = isApi
      ? Response.json({ error: hostCheck.error }, { status: 400 })
      : new Response(hostCheck.error ?? "Invalid host header.", { status: 400 });
    return finalizeWithSecurityHeaders({
      request: context.request,
      response: rejectRes,
      isApi,
    });
  }

  if (isApi) {
    const rateRule = resolveApiRateLimitRule(pathname, context.request.method);
    if (rateRule) {
      const clientKey = extractClientRateLimitKey(context.request);
      const decision = checkEndpointRateLimit({
        key: clientKey,
        rule: rateRule,
      });
      if (!decision.allowed) {
        const throttledRes = Response.json(
          {
            error: "Too many requests. Please wait before trying again.",
            retryAfterSeconds: decision.retryAfterSeconds,
          },
          {
            status: 429,
            headers: {
              "Retry-After": String(decision.retryAfterSeconds),
            },
          }
        );
        return finalizeWithSecurityHeaders({
          request: context.request,
          response: throttledRes,
          isApi: true,
        });
      }
    }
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
  if (isApi) {
    const apiRes = await next();
    return finalizeWithSecurityHeaders({
      request: context.request,
      response: apiRes,
      isApi: true,
    });
  }

  // Allow password recovery session into /auth/reset-password even if profile fetch is unavailable.
  if (pathname === "/auth/reset-password" && user) {
    const resetRes = await next();
    return finalizeWithSecurityHeaders({
      request: context.request,
      response: resetRes,
      isApi: false,
    });
  }

  const decision = evaluateRouteAccess({
    pathname,
    isAuthenticated: Boolean(user),
    role,
    isActive: profile?.is_active ?? true,
  });

  if (!decision.allowed && decision.redirectTo) {
    return finalizeWithSecurityHeaders({
      request: context.request,
      response: context.redirect(decision.redirectTo, 302),
      isApi: false,
    });
  }

  const pageRes = await next();
  return finalizeWithSecurityHeaders({
    request: context.request,
    response: pageRes,
    isApi: false,
  });
});
