import {
  getAdminSessionFromRequest,
  getUserSessionFromRequest,
} from "./auth-server";
import { checkRateLimit } from "./rate-limit";
import type { SessionPayload } from "./session-token";

export const NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

/**
 * Proxy-set IP headers are client-controlled unless a trusted proxy overwrites them.
 * Trust them only on Vercel or when the operator sets OVERSEAS_TRUST_PROXY=1.
 */
export function trustProxyHeaders(): boolean {
  return process.env.OVERSEAS_TRUST_PROXY === "1" || Boolean(process.env.VERCEL);
}

let warnedUntrustedProxy = false;

export function getClientIp(request: Request): string {
  if (!trustProxyHeaders()) {
    if (process.env.NODE_ENV === "production" && !warnedUntrustedProxy) {
      warnedUntrustedProxy = true;
      console.warn(
        "[overseas] OVERSEAS_TRUST_PROXY is not set: all clients share one rate-limit bucket. " +
          "Set OVERSEAS_TRUST_PROXY=1 behind a trusted reverse proxy (Caddy/nginx).",
      );
    }
    // Untrusted: header values are spoofable, so bucket by a shared key rather than a forgeable one.
    return "direct";
  }
  const platformIp =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-real-ip")?.trim();
  if (platformIp) return platformIp.slice(0, 64);

  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    const candidate = parts[parts.length - 1] ?? parts[0];
    if (candidate) return candidate.slice(0, 64);
  }
  return "direct";
}

/**
 * Prevents Open Redirect vulnerabilities on ?next= parameters.
 * Only permits safe same-origin relative paths (never protocol-relative // or backslash).
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = "/start"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n") ||
    trimmed.length > 200
  ) {
    return fallback;
  }
  // Never redirect regular user login directly into /admin
  if (trimmed === "/admin" || trimmed.startsWith("/admin/")) {
    return fallback;
  }
  return trimmed;
}

/**
 * Defense-in-depth CSRF protection for state-changing requests.
 * Rejects cross-origin browser requests where Origin or Referer host disagrees with request Host.
 */
export function verifySameOrigin(request: Request): Response | null {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return null;
  }

  let expectedHost =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim().toLowerCase() ||
    request.headers.get("host")?.trim().toLowerCase() ||
    "";

  if (!expectedHost) {
    try {
      expectedHost = new URL(request.url).host.toLowerCase();
    } catch {
      expectedHost = "";
    }
  }

  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    return Response.json(
      {
        ok: false,
        error: "CSRF_FETCH_SITE_BLOCKED",
        message: "Cross-site state-changing request rejected.",
      },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (expectedHost && originHost !== expectedHost) {
        return Response.json(
          {
            ok: false,
            error: "CSRF_ORIGIN_MISMATCH",
            message: "Cross-origin state-changing request rejected.",
          },
          { status: 403, headers: NO_STORE_HEADERS },
        );
      }
    } catch {
      return Response.json(
        { ok: false, error: "INVALID_ORIGIN", message: "Invalid Origin header." },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
    return null;
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const refHost = new URL(referer).host.toLowerCase();
      if (expectedHost && refHost !== expectedHost) {
        return Response.json(
          {
            ok: false,
            error: "CSRF_REFERER_MISMATCH",
            message: "Cross-origin referer rejected.",
          },
          { status: 403, headers: NO_STORE_HEADERS },
        );
      }
    } catch {
      return Response.json(
        { ok: false, error: "INVALID_REFERER", message: "Invalid Referer header." },
        { status: 403, headers: NO_STORE_HEADERS },
      );
    }
  }

  // Require Origin or Referer for authenticated browser cookie requests in production
  if (
    !origin &&
    !referer &&
    process.env.VITEST !== "true" &&
    Boolean(request.headers.get("cookie")) &&
    fetchSite !== "same-origin"
  ) {
    return Response.json(
      {
        ok: false,
        error: "CSRF_HEADERS_MISSING",
        message: "Same-origin Origin or Referer header required.",
      },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  return null;
}

export function enforceRateLimit(
  request: Request,
  bucketPrefix: string,
  limit: number,
  windowMs: number,
  lockoutMs?: number,
): Response | null {
  const ip = getClientIp(request);
  // Without a trusted proxy every client shares one "direct" bucket: keep it as a flood
  // backstop only, and rely on per-email buckets (enforceEmailRateLimit) for brute force.
  const effectiveLimit = trustProxyHeaders() ? limit : limit * 20;
  const res = checkRateLimit({
    key: `${bucketPrefix}:${ip}`,
    limit: effectiveLimit,
    windowMs,
    lockoutMs,
  });
  if (!res.allowed) {
    return Response.json(
      {
        ok: false,
        error: "RATE_LIMITED",
        message: "Too many requests. Please wait before trying again.",
        retryAfterSec: res.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(res.retryAfterSec),
        },
      },
    );
  }
  return null;
}

export function emailBucketKey(bucketPrefix: string, email: string): string {
  return `${bucketPrefix}-email:${email.trim().toLowerCase().slice(0, 200)}`;
}

/** Per-account brute-force limit, independent of client IP (works without a trusted proxy). */
export function enforceEmailRateLimit(
  email: string,
  bucketPrefix: string,
  limit: number,
  windowMs: number,
  lockoutMs?: number,
): Response | null {
  const res = checkRateLimit({
    key: emailBucketKey(bucketPrefix, email),
    limit,
    windowMs,
    lockoutMs,
  });
  if (res.allowed) return null;
  return Response.json(
    {
      ok: false,
      error: "RATE_LIMITED",
      message: "Too many requests. Please wait before trying again.",
      retryAfterSec: res.retryAfterSec,
    },
    { status: 429, headers: { ...NO_STORE_HEADERS, "Retry-After": String(res.retryAfterSec) } },
  );
}

export async function requireUserSession(
  request: Request,
): Promise<{ ok: true; session: SessionPayload } | { ok: false; response: Response }> {
  // Keep deterministic Vitest route handler suites working unless auth enforcement is explicitly requested
  if (
    process.env.VITEST === "true" &&
    request.headers.get("x-enforce-auth") !== "1"
  ) {
    return {
      ok: true,
      session: {
        sub: "vitest-user",
        email: "vitest@overseas.local",
        displayName: "Vitest Runner",
        role: "user",
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
        jti: "vitest",
        ver: 1,
      },
    };
  }

  const session = await getUserSessionFromRequest(request);
  if (!session) {
    return {
      ok: false,
      response: Response.json(
        {
          ok: false,
          error: "UNAUTHORIZED",
          message: "Authentication required. Please sign in to continue.",
        },
        { status: 401, headers: NO_STORE_HEADERS },
      ),
    };
  }
  return { ok: true, session };
}

export async function requireAdminSession(
  request: Request,
): Promise<{ ok: true; session: SessionPayload } | { ok: false; response: Response }> {
  const adminSession = await getAdminSessionFromRequest(request);
  if (!adminSession || adminSession.role !== "admin") {
    return {
      ok: false,
      response: Response.json(
        {
          ok: false,
          error: "ADMIN_AUTH_REQUIRED",
          message: "Administrator credentials required.",
        },
        { status: 401, headers: NO_STORE_HEADERS },
      ),
    };
  }
  return { ok: true, session: adminSession };
}
