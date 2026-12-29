// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

const { mockServerClient } = vi.hoisted(() => ({
  mockServerClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    storage: {
      from: vi.fn(),
    },
  },
}));

vi.mock("@/lib/supabase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/supabase")>();
  return {
    ...actual,
    createSupabaseServerClient: () => mockServerClient,
  };
});

import { PATCH as profilePatch } from "@/pages/api/auth/profile";
import { GET as roleGet, PUT as rolePut } from "@/pages/api/profile/role";
import { POST as avatarPost } from "@/pages/api/profile/avatar";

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
  } as unknown as Parameters<typeof profilePatch>[0]["cookies"];
}

describe("Profile API role authorization & upload security", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("blocks privileged field tampering on PATCH /api/auth/profile", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    for (const forbidden of [
      { role: "admin" },
      { role_verified: true },
      { is_active: false },
      { email: "hijack@example.com" },
    ]) {
      const request = new Request("http://localhost:4321/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: "Farmer User",
          preferredLanguage: "en",
          ...forbidden,
        }),
      });

      const res = await profilePatch({
        request,
        cookies: createMockCookies(),
      } as Parameters<typeof profilePatch>[0]);

      expect(res.status).toBe(403);
    }
  });

  it("rejects mismatched targetRole writes on PUT /api/profile/role with 403", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-farmer-1" } },
      error: null,
    });
    mockServerClient.from.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: "user-farmer-1", role: "farmer", is_active: true },
            error: null,
          }),
        }),
      }),
    });

    const request = new Request("http://localhost:4321/api/profile/role", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetRole: "vehicle_owner",
        vehicleCategories: ["tractor"],
      }),
    });

    const res = await rolePut({
      request,
      cookies: createMockCookies(),
    } as Parameters<typeof rolePut>[0]);

    expect(res.status).toBe(403);
  });

  it("requires authentication on GET /api/profile/role", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "No session" },
    });

    const request = new Request("http://localhost:4321/api/profile/role");
    const res = await roleGet({
      request,
      cookies: createMockCookies(),
    } as Parameters<typeof roleGet>[0]);

    expect(res.status).toBe(401);
  });

  it("rejects spoofed non-image bytes uploaded to POST /api/profile/avatar", async () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    mockServerClient.auth.getUser.mockResolvedValue({
      data: { user: { id: "user-farmer-1" } },
      error: null,
    });

    const formData = new FormData();
    const fakePng = new File(
      [new TextEncoder().encode("<html><script>alert(1)</script></html>")],
      "evil.png",
      { type: "image/png" }
    );
    formData.append("avatar", fakePng);

    const request = new Request("http://localhost:4321/api/profile/avatar", {
      method: "POST",
      body: formData,
    });

    const res = await avatarPost({
      request,
      cookies: createMockCookies(),
    } as Parameters<typeof avatarPost>[0]);

    expect(res.status).toBe(400);
    const json = (await res.json()) as { errorCode?: string };
    expect(json.errorCode).toBe("invalidAvatarType");
  });
});
