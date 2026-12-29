import type { APIRoute } from "astro";
import { LANGUAGE_COOKIE_NAME } from "@/lib/i18n";
import { normalizeLanguage } from "@/lib/auth/validation";

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const lang = normalizeLanguage(body.lang);
  cookies.set(LANGUAGE_COOKIE_NAME, lang, {
    path: "/",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 365,
  });

  return Response.json({ ok: true, lang });
};
