import {
  NO_STORE_HEADERS,
  emailBucketKey,
  enforceEmailRateLimit,
  enforceRateLimit,
  getClientIp,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import {
  authenticateUser,
  clearCookieHeader,
  createAdminSessionCookie,
  createUserSessionCookie,
  getConfiguredAdminEmail,
  verifyAdminCredentials,
} from "@/frontend/lib/auth-server";
import { resetRateLimitKey } from "@/frontend/lib/rate-limit";
import { ADMIN_SESSION_COOKIE, USER_SESSION_COOKIE } from "@/frontend/lib/session-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4_096;

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const rateErr = enforceRateLimit(
    request,
    "auth-login",
    10,
    15 * 60 * 1000,
    10 * 60 * 1000,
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
      { ok: false, error: "MISSING_CREDENTIALS", message: "Enter both email and password." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const emailRateErr = enforceEmailRateLimit(email, "auth-login", 10, 15 * 60 * 1000, 10 * 60 * 1000);
  if (emailRateErr) return emailRateErr;

  // Enforce unified strict admin lockout bucket when an admin email is attempted here
  const configuredAdminEmail = getConfiguredAdminEmail();
  if (email.toLowerCase() === configuredAdminEmail) {
    const adminRateErr = enforceRateLimit(
      request,
      "admin-login",
      5,
      15 * 60 * 1000,
      15 * 60 * 1000,
    );
    if (adminRateErr) return adminRateErr;
  }

  // Unified login: administrator credentials elevate to /admin directly
  if (await verifyAdminCredentials(email, password)) {
    resetRateLimitKey(`auth-login:${getClientIp(request)}`);
    resetRateLimitKey(`admin-login:${getClientIp(request)}`);
    resetRateLimitKey(emailBucketKey("auth-login", email));
    const normalizedEmail = email.toLowerCase();
    const adminCookie = await createAdminSessionCookie(normalizedEmail, request);
    const headers = new Headers(NO_STORE_HEADERS);
    headers.append("Set-Cookie", adminCookie);
    headers.append("Set-Cookie", clearCookieHeader(USER_SESSION_COOKIE, "Lax", request));

    return Response.json(
      {
        ok: true,
        role: "admin",
        redirectTo: "/admin",
        user: {
          id: "admin-primary",
          email: normalizedEmail,
          displayName: "Overseas Administrator",
          role: "admin",
        },
      },
      { status: 200, headers },
    );
  }

  const result = await authenticateUser(email, password);
  if (!result.ok) {
    return Response.json(
      {
        ok: false,
        error: "INVALID_CREDENTIALS",
        message: "Invalid email or password.",
      },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  resetRateLimitKey(`auth-login:${getClientIp(request)}`);
  resetRateLimitKey(emailBucketKey("auth-login", email));
  const userCookie = await createUserSessionCookie(result.user, request);
  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", userCookie);
  headers.append("Set-Cookie", clearCookieHeader(ADMIN_SESSION_COOKIE, "Strict", request));

  return Response.json(
    {
      ok: true,
      role: "user",
      redirectTo: null,
      user: {
        id: result.user.id,
        email: result.user.email,
        displayName: result.user.displayName,
        role: result.user.role,
      },
    },
    { status: 200, headers },
  );
}
