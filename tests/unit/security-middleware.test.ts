// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockSupabaseClient } = vi.hoisted(() => ({
  mockSupabaseClient: {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
      signUp: vi.fn().mockResolvedValue({
        data: { session: null, user: null },
        error: null,
      }),
      resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
      exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }),
      verifyOtp: vi.fn().mockResolvedValue({ error: null }),
    },
    from: vi.fn(),
  },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    createSupabaseServerClient: () => mockSupabaseClient,
  };
});

import {
  applySecurityHeaders,
  buildContentSecurityPolicy,
  collectInlineScriptSha256Hashes,
} from "@/lib/security/headers";
import {
  buildTrustedCallbackUrl,
  validateRequestHostHeaders,
} from "@/lib/security/origin";
import {
  checkEndpointRateLimit,
  resetEndpointRateLimits,
  resolveApiRateLimitRule,
} from "@/lib/security/rate-limit";
import { onRequest } from "@/middleware";
import { POST as registerPost } from "@/pages/api/auth/register";
import { POST as forgotPasswordPost } from "@/pages/api/auth/forgot-password";
import { GET as callbackGet } from "@/pages/auth/callback";

function createMockCookies() {
  const store = new Map<string, string>();
  return {
    get: (name: string) => {
      const value = store.get(name);
      return value !== undefined ? { value } : undefined;
    },
    set: (name: string, value: string) => {
      store.set(name, value);
    },
    delete: (name: string) => {
      store.delete(name);
    },
    has: (name: string) => store.has(name),
  } as unknown as Parameters<typeof registerPost>[0]["cookies"];
}

describe("Phase 10 HTTP Security Headers, Host Guard & Rate Limiting", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    resetEndpointRateLimits();
  });

  it("computes SHA-256 script hashes and includes exact Supabase HTTPS/WSS & MapLibre CSP origins", async () => {
    const html =
      '<html><head></head><body><script type="module">console.log("island");</script><script src="/_astro/app.js"></script></body></html>';
    const hashes = await collectInlineScriptSha256Hashes(html);
    expect(hashes).toHaveLength(1);
    expect(hashes[0]).toMatch(/^'sha256-[A-Za-z0-9+/=]+'$/);

    const csp = buildContentSecurityPolicy({
      supabaseUrl: "https://demo-proj.supabase.co",
      mapLibreStyleUrl: "https://tiles.example.org/style.json",
      inlineScriptHashes: hashes,
      isDev: false,
      isApi: false,
    });

    expect(csp).toContain(`script-src 'self' ${hashes[0]}`);
    expect(csp).not.toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("https://demo-proj.supabase.co");
    expect(csp).toContain("wss://demo-proj.supabase.co");
    expect(csp).toContain("https://tile.openstreetmap.org");
    expect(csp).toContain("https://tiles.example.org");
    expect(csp).toContain("worker-src 'self' blob:");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("https://*");
  });

  it("sets HSTS only on non-localhost HTTPS responses and standard security headers", () => {
    const localHeaders = new Headers();
    applySecurityHeaders({
      headers: localHeaders,
      request: new Request("http://localhost:4321/"),
    });
    expect(localHeaders.get("X-Content-Type-Options")).toBe("nosniff");
    expect(localHeaders.get("X-Frame-Options")).toBe("DENY");
    expect(localHeaders.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(localHeaders.get("Permissions-Policy")).toContain("geolocation=(self)");
    expect(localHeaders.get("Strict-Transport-Security")).toBeNull();

    const prodHeaders = new Headers();
    applySecurityHeaders({
      headers: prodHeaders,
      request: new Request("https://agrosetu.example.com/", {
        headers: { "x-forwarded-proto": "https" },
      }),
    });
    expect(prodHeaders.get("Strict-Transport-Security")).toBe(
      "max-age=31536000; includeSubDomains"
    );
  });

  it("rejects untrusted Host / X-Forwarded-Host headers and locks callback URLs to canonical origin", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://demo-proj.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("APP_ORIGIN", "https://agrosetu.example.com");
    vi.stubEnv("TRUSTED_ORIGINS", "https://agrosetu.example.com");

    const spoofedReq = new Request("https://agrosetu.example.com/api/auth/forgot-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-Host": "evil.attacker.com",
      },
      body: JSON.stringify({ email: "farmer@example.com" }),
    });

    const hostCheck = validateRequestHostHeaders({
      request: spoofedReq,
      url: new URL(spoofedReq.url),
    });
    expect(hostCheck.ok).toBe(false);

    const forgotRes = await forgotPasswordPost({
      request: spoofedReq,
      cookies: createMockCookies(),
      url: new URL(spoofedReq.url),
    } as Parameters<typeof forgotPasswordPost>[0]);
    expect(forgotRes.status).toBe(400);
    expect(mockSupabaseClient.auth.resetPasswordForEmail).not.toHaveBeenCalled();

    const trustedReq = new Request("https://agrosetu.example.com/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Host: "agrosetu.example.com",
      },
      body: JSON.stringify({
        mode: "email",
        fullName: "Ravi Gowda",
        email: "ravi@example.com",
        password: "Password123",
        confirmPassword: "Password123",
        role: "farmer",
        preferredLanguage: "en",
      }),
    });

    const regRes = await registerPost({
      request: trustedReq,
      cookies: createMockCookies(),
      url: new URL(trustedReq.url),
    } as Parameters<typeof registerPost>[0]);
    expect(regRes.status).toBe(200);
    expect(mockSupabaseClient.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          emailRedirectTo: "https://agrosetu.example.com/auth/callback",
        }),
      })
    );

    const badCallbackPath = buildTrustedCallbackUrl({
      path: "//evil.example.com",
      request: trustedReq,
      url: new URL(trustedReq.url),
    });
    expect(badCallbackPath.ok).toBe(false);

    const cbSpoof = await callbackGet({
      request: new Request("https://agrosetu.example.com/auth/callback", {
        headers: { "X-Forwarded-Host": "phishing.attacker.org" },
      }),
      cookies: createMockCookies(),
      url: new URL("https://agrosetu.example.com/auth/callback"),
      redirect: (to: string, status: number) =>
        new Response(null, { status, headers: { Location: to } }),
    } as unknown as Parameters<typeof callbackGet>[0]);
    expect(cbSpoof.status).toBe(400);
  });

  it("enforces middleware endpoint rate limits and attaches security headers cleanly", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("APP_ORIGIN", "http://localhost:4321");
    vi.stubEnv("TRUSTED_ORIGINS", "http://localhost:4321");

    const rule = resolveApiRateLimitRule("/api/auth/register", "POST");
    expect(rule?.bucket).toBe("auth_strict");

    for (let i = 0; i < 8; i++) {
      expect(
        checkEndpointRateLimit({ key: "198.51.100.10", rule: rule!, nowMs: 10_000 })
          .allowed
      ).toBe(true);
    }
    const blocked = checkEndpointRateLimit({
      key: "198.51.100.10",
      rule: rule!,
      nowMs: 10_500,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Invoke middleware cleanly for an HTML page & verify CSP + security headers
    resetEndpointRateLimits();
    const request = new Request("http://localhost:4321/");
    const middlewareRes = (await onRequest(
      {
        request,
        url: new URL(request.url),
        cookies: createMockCookies(),
        locals: {},
        redirect: (to: string, status: number) =>
          new Response(null, { status, headers: { Location: to } }),
      } as unknown as Parameters<typeof onRequest>[0],
      async () =>
        new Response("<html><body><script>window.__ok=1;</script></body></html>", {
          status: 200,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        })
    )) as Response;

    expect(middlewareRes.status).toBe(200);
    expect(middlewareRes.headers.get("X-Frame-Options")).toBe("DENY");
    expect(middlewareRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(middlewareRes.headers.get("Content-Security-Policy")).toContain(
      "frame-ancestors 'none'"
    );
  });
});
