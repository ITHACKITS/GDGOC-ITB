import { clearGeminiKeyCookie } from "@/frontend/lib/gemini-key";
import { NO_STORE_HEADERS, enforceRateLimit, verifySameOrigin } from "@/frontend/lib/api-security";
import { clearCookieHeader, deleteUserAccount } from "@/frontend/lib/auth-server";
import { checkRateLimit } from "@/frontend/lib/rate-limit";
import {
  ADMIN_SESSION_COOKIE,
  USER_SESSION_COOKIE,
  parseCookieHeader,
  revokeSessionJti,
  revokeSessionSubject,
  verifySessionToken,
} from "@/frontend/lib/session-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The caller must send exactly this word: a stray or forged request cannot erase an account. */
const DELETE_ACCOUNT_CONFIRMATION = "DELETE";

/**
 * "Delete my data" (UU PDP erasure): removes the signed-in user's stored account record (name, email,
 * password hash) with a strict write, then revokes the session and expires the cookies. If the store
 * cannot be written the answer is 500 and nothing is revoked or cleared, so the page never reports an
 * erasure that did not happen. A tombstone of the account id is persisted, so tokens issued to it stop
 * working after a restart and on other instances. Same-origin only; a loose per-IP limit runs first,
 * the strict limit is keyed by the signed-in user so anonymous traffic cannot block a real user.
 */
export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const ipErr = enforceRateLimit(request, "api-delete-account-ip", 30, 15 * 60_000);
  if (ipErr) return ipErr;

  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const token = cookies.get(USER_SESSION_COOKIE);
  const session = token ? await verifySessionToken(token, "user") : null;
  if (!session) {
    return Response.json(
      { ok: false, error: "UNAUTHORIZED", message: "Sign in to delete your account." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const userLimit = checkRateLimit({
    key: `api-delete-account-user:${session.sub}`,
    limit: 5,
    windowMs: 15 * 60_000,
  });
  if (!userLimit.allowed) {
    return Response.json(
      { ok: false, error: "RATE_LIMITED", message: "Too many attempts. Please wait.", retryAfterSec: userLimit.retryAfterSec },
      { status: 429, headers: { ...NO_STORE_HEADERS, "Retry-After": String(userLimit.retryAfterSec) } },
    );
  }

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const confirm =
    body && typeof body === "object" ? (body as { confirm?: unknown }).confirm : undefined;
  if (confirm !== DELETE_ACCOUNT_CONFIRMATION) {
    return Response.json(
      {
        ok: false,
        error: "CONFIRMATION_REQUIRED",
        message: `Send {"confirm":"${DELETE_ACCOUNT_CONFIRMATION}"} to confirm erasing the account.`,
      },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  let removed: boolean;
  try {
    removed = await deleteUserAccount(session.email);
  } catch {
    return Response.json(
      { ok: false, error: "DELETE_FAILED", message: "The account could not be erased. Nothing was changed; try again." },
      { status: 500, headers: NO_STORE_HEADERS },
    );
  }

  revokeSessionJti(session.jti, session.exp);
  revokeSessionSubject(session.sub);
  // The admin cookie is cleared below, so its token is revoked too (a copied token must not outlive it).
  const adminToken = cookies.get(ADMIN_SESSION_COOKIE);
  const adminSession = adminToken ? await verifySessionToken(adminToken, "admin") : null;
  if (adminSession) revokeSessionJti(adminSession.jti, adminSession.exp);

  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", clearCookieHeader(USER_SESSION_COOKIE, "Lax", request));
  headers.append("Set-Cookie", clearCookieHeader(ADMIN_SESSION_COOKIE, "Strict", request));
  headers.append("Set-Cookie", clearGeminiKeyCookie(request));
  return Response.json({ ok: true, removed }, { status: 200, headers });
}
