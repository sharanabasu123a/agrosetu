import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
  requireSupabaseBrowserClient,
  resetSupabaseBrowserClient,
} from "@/lib/supabase";

describe("Supabase client configuration", () => {
  afterEach(() => {
    resetSupabaseBrowserClient();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it("returns null when Supabase environment variables are missing", () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "");
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_ANON_KEY", "");

    expect(isSupabaseConfigured()).toBe(false);
    expect(getSupabaseBrowserClient()).toBeNull();
    expect(() => requireSupabaseBrowserClient()).toThrow(/Supabase is not configured/i);
  });

  it("creates and memoizes a cookie-backed browser client without writing auth data to localStorage", () => {
    vi.stubEnv("PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("PUBLIC_SUPABASE_ANON_KEY", "public-anon-key-placeholder");

    expect(isSupabaseConfigured()).toBe(true);

    const first = getSupabaseBrowserClient();
    const second = getSupabaseBrowserClient();

    expect(first).not.toBeNull();
    expect(first).toBe(second);
    expect(window.localStorage.length).toBe(0);
  });
});
