import { NO_STORE_HEADERS, verifySameOrigin } from "@/frontend/lib/api-security";
import {
  clearCookieHeader,
  getAdminSessionFromRequest,
  getUserSessionFromRequest,
} from "@/frontend/lib/auth-server";
import { clearGeminiKeyCookie } from "@/frontend/lib/gemini-key";
import {
  ADMIN_SESSION_COOKIE,
  USER_SESSION_COOKIE,
  revokeSessionJti,
} from "@/frontend/lib/session-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const [userSession, adminSession] = await Promise.all([
    getUserSessionFromRequest(request),
    getAdminSessionFromRequest(request),
  ]);
  if (userSession) revokeSessionJti(userSession.jti, userSession.exp);
  if (adminSession) revokeSessionJti(adminSession.jti, adminSession.exp);

  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", clearCookieHeader(USER_SESSION_COOKIE, "Lax", request));
  headers.append("Set-Cookie", clearCookieHeader(ADMIN_SESSION_COOKIE, "Strict", request));
  // The Gemini key belongs to the session: signing out forgets it in this browser too.
  headers.append("Set-Cookie", clearGeminiKeyCookie(request));

  return Response.json({ ok: true }, { status: 200, headers });
}
