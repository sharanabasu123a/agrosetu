// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  assertAnonRpcPermissionDenied,
  classifyRpcDenialError,
  extractNonSecretErrorCode,
  isTransientNetworkFailure,
  runWithSingleTransientRetry,
  validateStagingTargetEnv,
} from "../staging/harness-safety";

describe("Phase 10 Staging Target Protection & Cleanup Retry Logic", () => {
  it("skips cleanly when no staging variables are configured", () => {
    expect(
      validateStagingTargetEnv({
        stagingUrl: "",
        anonKey: "",
        serviceKey: "",
        confirmed: false,
        allowLocalhost: false,
      })
    ).toEqual({ mode: "skip" });
  });

  it("throws loudly on partial config, missing confirmation, malformed URLs, or non-HTTPS remote URLs", () => {
    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "https://staging-ref.supabase.co",
        anonKey: "",
        serviceKey: "",
        confirmed: true,
        allowLocalhost: false,
      })
    ).toThrow(/Partial staging configuration/i);

    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "https://staging-ref.supabase.co",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: false,
        allowLocalhost: false,
      })
    ).toThrow(/AGRO_STAGING_CONFIRMED=true/i);

    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "http://remote-staging.supabase.co",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
      })
    ).toThrow(/must use HTTPS/i);

    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "https://user:pass@staging-ref.supabase.co",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
      })
    ).toThrow(/embedded credentials/i);
  });

  it("blocks localhost unless AGRO_STAGING_ALLOW_LOCALHOST=true and blocks production URLs regardless of name", () => {
    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "http://127.0.0.1:54321",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
      })
    ).toThrow(/localhost/i);

    expect(
      validateStagingTargetEnv({
        stagingUrl: "http://127.0.0.1:54321",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: true,
      })
    ).toMatchObject({ mode: "ready", isLocalhost: true });

    // Even an innocuous neutral URL matching PUBLIC_SUPABASE_URL or AGRO_PRODUCTION_SUPABASE_URL is blocked
    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "https://xyzkernel01.supabase.co",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
        publicSupabaseUrl: "https://xyzkernel01.supabase.co",
      })
    ).toThrow(/PUBLIC_SUPABASE_URL/i);

    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "https://neutral-ref.supabase.co",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
        productionSupabaseUrl: "https://neutral-ref.supabase.co/",
      })
    ).toThrow(/AGRO_PRODUCTION_SUPABASE_URL/i);

    expect(() =>
      validateStagingTargetEnv({
        stagingUrl: "https://prod.agrosetu.example.com",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
      })
    ).toThrow(/production\/live/i);

    expect(
      validateStagingTargetEnv({
        stagingUrl: "https://staging-agro.supabase.co",
        anonKey: "anon",
        serviceKey: "svc",
        confirmed: true,
        allowLocalhost: false,
        productionSupabaseUrl: "https://other-prod.supabase.co",
      })
    ).toEqual({
      mode: "ready",
      stagingUrl: "https://staging-agro.supabase.co",
      anonKey: "anon",
      serviceKey: "svc",
      isLocalhost: false,
    });
  });

  it("retries transient network failures once without retrying RLS, FK, or auth errors", async () => {
    expect(isTransientNetworkFailure({ code: "42501", message: "permission denied" })).toBe(
      false
    );
    expect(isTransientNetworkFailure({ code: "23503", message: "foreign key" })).toBe(
      false
    );
    expect(isTransientNetworkFailure({ status: 403 })).toBe(false);
    expect(isTransientNetworkFailure({ status: 503 })).toBe(true);
    expect(isTransientNetworkFailure({ message: "fetch failed" })).toBe(true);

    const transientOp = vi
      .fn<() => Promise<{ error: unknown }>>()
      .mockResolvedValueOnce({ error: { status: 503, message: "Service Unavailable" } })
      .mockResolvedValueOnce({ error: null });

    const okAfterRetry = await runWithSingleTransientRetry(transientOp, 0);
    expect(okAfterRetry.errorCode).toBeNull();
    expect(transientOp).toHaveBeenCalledTimes(2);

    const rlsOp = vi
      .fn<() => Promise<{ error: unknown }>>()
      .mockResolvedValue({ error: { code: "42501", message: "secret db detail" } });

    const rlsNoRetry = await runWithSingleTransientRetry(rlsOp, 0);
    expect(rlsOp).toHaveBeenCalledTimes(1);
    expect(rlsNoRetry.errorCode).toBe("42501");
    expect(extractNonSecretErrorCode({ code: "23503" })).toBe("23503");
  });

  it("strictly requires 42501 permission denied and rejects PGRST202/PGRST203, auth errors, or unexpected responses", () => {
    expect(
      classifyRpcDenialError({
        code: "42501",
        message: "permission denied for function get_admin_dashboard_summary",
      })
    ).toMatchObject({ category: "permission_denied", code: "42501" });

    expect(() =>
      assertAnonRpcPermissionDenied(
        "verificationAndAdminModeration",
        "get_admin_dashboard_summary",
        {
          code: "42501",
          message: "permission denied for function get_admin_dashboard_summary",
        }
      )
    ).not.toThrow();

    // Missing function / schema-cache resolution errors must NEVER count as permission denial
    expect(
      classifyRpcDenialError({
        code: "PGRST202",
        message:
          "Could not find the function public.send_chat_message(target_conversation_id) in the schema cache",
      })
    ).toMatchObject({ category: "function_resolution_error", code: "PGRST202" });

    expect(() =>
      assertAnonRpcPermissionDenied("chatAndMessaging", "send_chat_message", {
        code: "PGRST202",
        message: "Could not find the function public.send_chat_message in the schema cache",
      })
    ).toThrow(/send_chat_message.*function-resolution error/i);

    expect(() =>
      assertAnonRpcPermissionDenied("discoveryAndWork", "search_nearby_labour", {
        code: "PGRST203",
        message: "Could not choose the best candidate function between candidates",
      })
    ).toThrow(/search_nearby_labour.*PGRST203/i);

    // Authentication / JWT or function-body auth errors must fail distinctly from ACL 42501
    expect(() =>
      assertAnonRpcPermissionDenied("authAndProfiles", "get_safe_profile_location", {
        code: "42501",
        message: "Authentication required",
      })
    ).toThrow(/get_safe_profile_location.*authentication error/i);

    expect(() =>
      assertAnonRpcPermissionDenied("authAndProfiles", "get_safe_profile_location", {
        code: "PGRST301",
        message: "JWT expired",
      })
    ).toThrow(/get_safe_profile_location.*authentication error/i);

    // Body-level admin check rather than PostgreSQL ACL 42501 must fail
    expect(() =>
      assertAnonRpcPermissionDenied(
        "verificationAndAdminModeration",
        "get_admin_dashboard_summary",
        {
          code: "42501",
          message: "Forbidden: admin access required",
        }
      )
    ).toThrow(/get_admin_dashboard_summary.*unexpected error/i);

    // Null / no error must fail with function name
    expect(() =>
      assertAnonRpcPermissionDenied("authAndProfiles", "current_user_is_admin", null)
    ).toThrow(/current_user_is_admin.*unexpectedly succeeded/i);
  });
});
