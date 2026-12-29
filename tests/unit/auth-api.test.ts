// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as registerPost } from "@/pages/api/auth/register";
import { POST as loginPost } from "@/pages/api/auth/login";
import { PATCH as profilePatch } from "@/pages/api/auth/profile";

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

describe("Auth API security guards", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 503 when Supabase credentials are missing instead of mocking auth", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_ANON_KEY", "");

    const request = new Request("http://localhost:4321/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "email",
        email: "farmer@example.com",
        password: "Password123",
      }),
    });

    const response = await loginPost({
      request,
      cookies: createMockCookies(),
    } as Parameters<typeof loginPost>[0]);

    expect(response.status).toBe(503);
    const json = (await response.json()) as { errorCode?: string };
    expect(json.errorCode).toBe("supabaseNotConfigured");
  });

  it("rejects tampered signup roles like admin on /api/auth/register", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key-placeholder");

    const request = new Request("http://localhost:4321/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "email",
        fullName: "Malicious User",
        email: "attacker@example.com",
        password: "Password123",
        confirmPassword: "Password123",
        role: "admin",
        preferredLanguage: "en",
      }),
    });

    const response = await registerPost({
      request,
      cookies: createMockCookies(),
      url: new URL(request.url),
    } as Parameters<typeof registerPost>[0]);

    expect(response.status).toBe(400);
    const json = (await response.json()) as { errors?: Record<string, string> };
    expect(json.errors?.role).toBe("invalidRole");
  });

  it("rejects role modification attempts on PATCH /api/auth/profile with 403", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key-placeholder");

    const request = new Request("http://localhost:4321/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: "Farmer User",
        preferredLanguage: "en",
        role: "admin",
      }),
    });

    const response = await profilePatch({
      request,
      cookies: createMockCookies(),
    } as Parameters<typeof profilePatch>[0]);

    expect(response.status).toBe(403);
  });
});
