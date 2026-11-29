import {
  NO_STORE_HEADERS,
  emailBucketKey,
  enforceEmailRateLimit,
  enforceRateLimit,
  getClientIp,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import {
  clearCookieHeader,
  createAdminSessionCookie,
  verifyAdminCredentials,
} from "@/frontend/lib/auth-server";
import { resetRateLimitKey } from "@/frontend/lib/rate-limit";
import { USER_SESSION_COOKIE } from "@/frontend/lib/session-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4_096;

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  // Strict brute-force lockout on admin login (max 5 attempts per 15 min, 15 min lockout)
  const rateErr = enforceRateLimit(
    request,
    "admin-login",
    5,
    15 * 60 * 1000,
    15 * 60 * 1000,
  );
  if (rateErr) return rateErr;

  let raw = "";
  try {
    raw = await request.text();
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_BODY", message: "Could not read request body." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (raw.length > MAX_BODY_BYTES) {
    return Response.json(
      { ok: false, error: "PAYLOAD_TOO_LARGE", message: "Request too large." },
      { status: 413, headers: NO_STORE_HEADERS },
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = JSON.parse(raw) as { email?: unknown; password?: unknown };
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_JSON", message: "Invalid JSON payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const email = typeof body.email === "string" ? body.email.trim() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return Response.json(
      {
        ok: false,
        error: "MISSING_CREDENTIALS",
        message: "Enter administrator email and passphrase.",
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const emailRateErr = enforceEmailRateLimit(email, "admin-login", 5, 15 * 60 * 1000, 15 * 60 * 1000);
  if (emailRateErr) return emailRateErr;

  if (!(await verifyAdminCredentials(email, password))) {
    return Response.json(
      {
        ok: false,
        error: "INVALID_ADMIN_CREDENTIALS",
        message: "Administrator credentials were rejected.",
      },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  resetRateLimitKey(`admin-login:${getClientIp(request)}`);
  resetRateLimitKey(emailBucketKey("admin-login", email));
  const adminCookie = await createAdminSessionCookie(email.toLowerCase(), request);
  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", adminCookie);
  headers.append("Set-Cookie", clearCookieHeader(USER_SESSION_COOKIE, "Lax", request));

  return Response.json(
    {
      ok: true,
      admin: {
        email: email.toLowerCase(),
        role: "admin",
      },
    },
    { status: 200, headers },
  );
}
