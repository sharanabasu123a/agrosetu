const INLINE_SCRIPT_RE = /<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi;

export function extractOriginSafe(rawUrl?: string | null): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

export function toWebSocketOrigin(httpOrigin: string): string | null {
  try {
    const parsed = new URL(httpOrigin);
    if (parsed.protocol === "https:") {
      return `wss://${parsed.host}`;
    }
    if (parsed.protocol === "http:") {
      return `ws://${parsed.host}`;
    }
    return null;
  } catch {
    return null;
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

/**
 * Computes CSP SHA-256 hash tokens (`'sha256-...'`) for inline SSR `<script>` blocks
 * (such as Astro island hydration bootstrap scripts) using Web Crypto API so
 * `script-src` does not require `'unsafe-inline'`.
 */
export async function collectInlineScriptSha256Hashes(
  html: string
): Promise<string[]> {
  const hashes = new Set<string>();
  const encoder = new TextEncoder();
  let match: RegExpExecArray | null;
  INLINE_SCRIPT_RE.lastIndex = 0;

  while ((match = INLINE_SCRIPT_RE.exec(html)) !== null) {
    const body = match[1];
    if (!body || !body.trim()) continue;
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-256",
      encoder.encode(body)
    );
    const b64 = uint8ToBase64(new Uint8Array(digest));
    hashes.add(`'sha256-${b64}'`);
  }

  return Array.from(hashes);
}

export interface BuildCspOptions {
  supabaseUrl?: string;
  mapLibreStyleUrl?: string;
  inlineScriptHashes?: string[];
  isDev?: boolean;
  isApi?: boolean;
}

/**
 * Constructs a strict Content-Security-Policy header aligned with Astro SSR,
 * Supabase HTTPS + Realtime WSS, MapLibre GL JS tiles/workers, and React UI styling.
 */
export function buildContentSecurityPolicy({
  supabaseUrl,
  mapLibreStyleUrl,
  inlineScriptHashes = [],
  isDev = false,
  isApi = false,
}: BuildCspOptions): string {
  if (isApi) {
    return [
      "default-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
    ].join("; ");
  }

  const supabaseOrigin = extractOriginSafe(supabaseUrl);
  const supabaseWs = supabaseOrigin ? toWebSocketOrigin(supabaseOrigin) : null;
  const mapOrigin = extractOriginSafe(mapLibreStyleUrl);

  const scriptSources = ["'self'", ...inlineScriptHashes];
  if (isDev) {
    // Vite dev server HMR requires inline module preamble during development only
    scriptSources.push("'unsafe-inline'");
  }

  // Tailwind/React progress bars & MapLibre canvas markers use inline style attributes
  const styleSources = ["'self'", "'unsafe-inline'"];

  const imgSources = ["'self'", "data:", "blob:", "https://tile.openstreetmap.org"];
  if (supabaseOrigin) imgSources.push(supabaseOrigin);
  if (mapOrigin && mapOrigin !== "https://tile.openstreetmap.org") {
    imgSources.push(mapOrigin);
  }

  const connectSources = ["'self'", "https://tile.openstreetmap.org"];
  if (supabaseOrigin) connectSources.push(supabaseOrigin);
  if (supabaseWs) connectSources.push(supabaseWs);
  if (mapOrigin && mapOrigin !== "https://tile.openstreetmap.org") {
    connectSources.push(mapOrigin);
  }

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(" ")}`,
    `style-src ${styleSources.join(" ")}`,
    `img-src ${imgSources.join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${connectSources.join(" ")}`,
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function isHttpsProductionRequest(request: Request): boolean {
  try {
    const parsed = new URL(request.url);
    const isLocal =
      parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
    if (isLocal) return false;

    const proto = request.headers.get("x-forwarded-proto")?.trim().toLowerCase();
    return parsed.protocol === "https:" || proto === "https";
  } catch {
    return false;
  }
}

export function applySecurityHeaders({
  headers,
  request,
  supabaseUrl,
  mapLibreStyleUrl,
  inlineScriptHashes,
  isDev = false,
  isApi = false,
}: {
  headers: Headers;
  request: Request;
  supabaseUrl?: string;
  mapLibreStyleUrl?: string;
  inlineScriptHashes?: string[];
  isDev?: boolean;
  isApi?: boolean;
}): void {
  headers.set(
    "Content-Security-Policy",
    buildContentSecurityPolicy({
      supabaseUrl,
      mapLibreStyleUrl,
      inlineScriptHashes,
      isDev,
      isApi,
    })
  );
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(self)"
  );

  if (isHttpsProductionRequest(request)) {
    headers.set(
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains"
    );
  }
}
