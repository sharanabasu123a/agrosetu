/**
 * Pure staging harness target-safety & resilient cleanup helpers (Phase 10).
 * Ensures live staging tests fail safely before touching any database unless an
 * isolated non-production target is explicitly confirmed.
 */

export interface StagingEnvConfig {
  stagingUrl: string;
  anonKey: string;
  serviceKey: string;
  confirmed: boolean;
  allowLocalhost: boolean;
  publicSupabaseUrl?: string;
  serverSupabaseUrl?: string;
  productionSupabaseUrl?: string;
}

export type StagingGuardResult =
  | { mode: "skip" }
  | {
      mode: "ready";
      stagingUrl: string;
      anonKey: string;
      serviceKey: string;
      isLocalhost: boolean;
    };

const LOCALHOST_NAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "[::1]",
  "0.0.0.0",
]);

const PRODUCTION_HOSTNAME_PATTERNS: readonly RegExp[] = [
  /(^|[.-])prod(uction)?([.-]|$)/i,
  /(^|[.-])prd([.-]|$)/i,
  /(^|[.-])live([.-]|$)/i,
];

const NON_RETRYABLE_CODES = new Set([
  "42501",
  "23503",
  "23505",
  "23514",
  "22023",
  "P0002",
  "40001",
  "400",
  "401",
  "403",
  "404",
  "409",
  "422",
]);

const TRANSIENT_MESSAGE_PATTERNS: readonly RegExp[] = [
  /fetch failed/i,
  /network/i,
  /timeout/i,
  /timed out/i,
  /econnreset/i,
  /econnrefused/i,
  /enotfound/i,
  /und_err_/i,
  /bad gateway/i,
  /service unavailable/i,
  /gateway timeout/i,
];

export function isLocalhostHostname(hostname: string): boolean {
  return LOCALHOST_NAMES.has(hostname.trim().toLowerCase());
}

export function normalizeComparisonOrigin(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function validateStagingTargetEnv(
  config: StagingEnvConfig
): StagingGuardResult {
  const stagingUrl = config.stagingUrl.trim();
  const anonKey = config.anonKey.trim();
  const serviceKey = config.serviceKey.trim();

  const anyStagingCredentialOrFlag = Boolean(
    stagingUrl ||
      anonKey ||
      serviceKey ||
      config.confirmed ||
      config.allowLocalhost
  );

  if (!anyStagingCredentialOrFlag) {
    return { mode: "skip" };
  }

  if (!stagingUrl || !anonKey || !serviceKey) {
    throw new Error(
      "Partial staging configuration detected: set AGRO_STAGING_SUPABASE_URL, AGRO_STAGING_SUPABASE_ANON_KEY, AGRO_STAGING_SUPABASE_SERVICE_ROLE_KEY, and AGRO_STAGING_CONFIRMED=true in your PowerShell process environment."
    );
  }

  if (!config.confirmed) {
    throw new Error(
      "Refusing to run staging tests without explicit confirmation: set AGRO_STAGING_CONFIRMED=true after verifying AGRO_STAGING_SUPABASE_URL points only to an isolated staging database."
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(stagingUrl);
  } catch {
    throw new Error("Invalid AGRO_STAGING_SUPABASE_URL: URL parsing failed.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(
      "Invalid AGRO_STAGING_SUPABASE_URL: only HTTP/HTTPS schemes are supported."
    );
  }

  if (parsed.username || parsed.password) {
    throw new Error(
      "Invalid AGRO_STAGING_SUPABASE_URL: embedded credentials in URL are forbidden."
    );
  }

  const isLocal = isLocalhostHostname(parsed.hostname);
  if (isLocal) {
    if (!config.allowLocalhost) {
      throw new Error(
        "Refusing localhost target for staging tests: set AGRO_STAGING_ALLOW_LOCALHOST=true explicitly to target local Supabase CLI."
      );
    }
  } else if (parsed.protocol !== "https:") {
    throw new Error(
      "Remote AGRO_STAGING_SUPABASE_URL must use HTTPS."
    );
  }

  const stagingOrigin = parsed.origin.toLowerCase();

  // Compare explicitly against known app / production project URLs regardless of project naming
  const forbiddenComparisons: [string, string | undefined][] = [
    ["PUBLIC_SUPABASE_URL", config.publicSupabaseUrl],
    ["SUPABASE_URL", config.serverSupabaseUrl],
    ["AGRO_PRODUCTION_SUPABASE_URL", config.productionSupabaseUrl],
  ];

  for (const [varName, candidateUrl] of forbiddenComparisons) {
    if (!candidateUrl || !candidateUrl.trim()) continue;
    const candidateOrigin = normalizeComparisonOrigin(candidateUrl);
    if (candidateOrigin && candidateOrigin === stagingOrigin) {
      throw new Error(
        `Safety block: AGRO_STAGING_SUPABASE_URL matches ${varName}. Refusing to execute staging tests against a configured application/production project URL.`
      );
    }
  }

  if (
    !isLocal &&
    PRODUCTION_HOSTNAME_PATTERNS.some((pattern) => pattern.test(parsed.hostname))
  ) {
    throw new Error(
      "Safety block: AGRO_STAGING_SUPABASE_URL hostname resembles a production/live endpoint."
    );
  }

  return {
    mode: "ready",
    stagingUrl: parsed.origin,
    anonKey,
    serviceKey,
    isLocalhost: isLocal,
  };
}

export function extractNonSecretErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "ERR_UNKNOWN";
  const record = err as { code?: unknown; status?: unknown; statusCode?: unknown; name?: unknown };
  if (typeof record.code === "string" && record.code.trim()) {
    return record.code.trim();
  }
  if (typeof record.status === "number") {
    return `HTTP_${record.status}`;
  }
  if (typeof record.statusCode === "number") {
    return `HTTP_${record.statusCode}`;
  }
  if (typeof record.name === "string" && record.name.trim()) {
    return record.name.trim();
  }
  return "ERR_OP";
}

export type RpcDenialCategory =
  | "none"
  | "permission_denied"
  | "function_resolution_error"
  | "authentication_error"
  | "unexpected_error";

export interface RpcDenialClassification {
  category: RpcDenialCategory;
  code: string;
  message: string;
}

const FUNCTION_RESOLUTION_CODES = new Set([
  "PGRST202",
  "PGRST203",
  "PGRST204",
  "42883",
]);

const AUTHENTICATION_ERROR_CODES = new Set([
  "PGRST301",
  "PGRST302",
  "PGRST303",
]);

const FUNCTION_RESOLUTION_MESSAGE_PATTERNS: readonly RegExp[] = [
  /could not find the function/i,
  /in the schema cache/i,
  /function .* does not exist/i,
  /could not choose the best candidate function/i,
];

const AUTHENTICATION_MESSAGE_PATTERNS: readonly RegExp[] = [
  /authentication required/i,
  /not authenticated/i,
  /invalid api key/i,
  /\bjwt\b/i,
  /invalid token/i,
  /token is expired/i,
];

export function classifyRpcDenialError(err: unknown): RpcDenialClassification {
  if (!err || typeof err !== "object") {
    return {
      category: "none",
      code: "NONE",
      message: err ? String(err) : "No error returned",
    };
  }

  const record = err as {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
    details?: unknown;
    hint?: unknown;
  };

  const code = typeof record.code === "string" ? record.code.trim() : "";
  const status =
    typeof record.status === "number"
      ? record.status
      : typeof record.statusCode === "number"
      ? record.statusCode
      : undefined;
  const message = typeof record.message === "string" ? record.message.trim() : "";
  const details = typeof record.details === "string" ? record.details.trim() : "";
  const hint = typeof record.hint === "string" ? record.hint.trim() : "";
  const combinedMessage = [message, details, hint].filter(Boolean).join(" | ");

  // Reject missing-function / schema-cache / ambiguous overload resolution first
  if (
    FUNCTION_RESOLUTION_CODES.has(code) ||
    FUNCTION_RESOLUTION_MESSAGE_PATTERNS.some((pattern) =>
      pattern.test(combinedMessage)
    )
  ) {
    return {
      category: "function_resolution_error",
      code: code || extractNonSecretErrorCode(err),
      message: combinedMessage || "Function could not be resolved in schema cache",
    };
  }

  // Distinguish authentication / JWT failures and internal body auth checks
  if (
    AUTHENTICATION_ERROR_CODES.has(code) ||
    (status === 401 && code !== "42501") ||
    AUTHENTICATION_MESSAGE_PATTERNS.some((pattern) =>
      pattern.test(combinedMessage)
    )
  ) {
    return {
      category: "authentication_error",
      code: code || (status ? `HTTP_${status}` : "AUTH_ERR"),
      message: combinedMessage || "Authentication error",
    };
  }

  // Require PostgreSQL 42501 ACL permission denied (and reject body-level checks if non-empty message lacks permission denied)
  if (
    code === "42501" &&
    (combinedMessage === "" || /permission denied/i.test(combinedMessage))
  ) {
    return {
      category: "permission_denied",
      code: "42501",
      message: combinedMessage || "permission denied",
    };
  }

  return {
    category: "unexpected_error",
    code: code || extractNonSecretErrorCode(err),
    message: combinedMessage || "Unexpected RPC failure",
  };
}

export function assertAnonRpcPermissionDenied(
  groupName: string,
  fnName: string,
  err: unknown
): RpcDenialClassification {
  const classified = classifyRpcDenialError(err);

  if (classified.category === "permission_denied") {
    return classified;
  }

  if (classified.category === "none") {
    throw new Error(
      `Anon PostgREST RPC ${groupName}.${fnName} unexpectedly succeeded without error; expected PostgreSQL 42501 permission denied.`
    );
  }

  if (classified.category === "function_resolution_error") {
    throw new Error(
      `Anon PostgREST RPC ${groupName}.${fnName} failed with function-resolution error (${classified.code}: ${classified.message}); schema-cache/missing-function errors must not count as permission denial.`
    );
  }

  if (classified.category === "authentication_error") {
    throw new Error(
      `Anon PostgREST RPC ${groupName}.${fnName} failed with authentication error (${classified.code}: ${classified.message}) instead of PostgreSQL 42501 permission denied.`
    );
  }

  throw new Error(
    `Anon PostgREST RPC ${groupName}.${fnName} failed with unexpected error (${classified.code}: ${classified.message}) instead of PostgreSQL 42501 permission denied.`
  );
}

export function isTransientNetworkFailure(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
    message?: unknown;
  };

  const rawCode = record.code ? String(record.code).trim() : "";
  const rawStatus =
    typeof record.status === "number"
      ? String(record.status)
      : typeof record.statusCode === "number"
      ? String(record.statusCode)
      : "";

  if (NON_RETRYABLE_CODES.has(rawCode) || NON_RETRYABLE_CODES.has(rawStatus)) {
    return false;
  }

  if (rawStatus === "502" || rawStatus === "503" || rawStatus === "504") {
    return true;
  }

  if (
    rawCode === "ECONNRESET" ||
    rawCode === "ETIMEDOUT" ||
    rawCode === "ECONNREFUSED" ||
    rawCode === "UND_ERR_CONNECT_TIMEOUT"
  ) {
    return true;
  }

  const msg = typeof record.message === "string" ? record.message : "";
  return TRANSIENT_MESSAGE_PATTERNS.some((p) => p.test(msg));
}

export async function runWithSingleTransientRetry<T extends { error: unknown }>(
  operation: () => Promise<T>,
  delayMs = 300
): Promise<{ result: T | null; errorCode: string | null }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await operation();
      if (!res.error) {
        return { result: res, errorCode: null };
      }
      if (attempt === 0 && isTransientNetworkFailure(res.error)) {
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        continue;
      }
      return { result: res, errorCode: extractNonSecretErrorCode(res.error) };
    } catch (thrown) {
      if (attempt === 0 && isTransientNetworkFailure(thrown)) {
        if (delayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
        continue;
      }
      return { result: null, errorCode: extractNonSecretErrorCode(thrown) };
    }
  }
  return { result: null, errorCode: "ERR_RETRY_EXHAUSTED" };
}
