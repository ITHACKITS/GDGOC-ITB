import { NO_STORE_HEADERS, verifySameOrigin } from "@/frontend/lib/api-security";
import { clearCookieHeader } from "@/frontend/lib/auth-server";
import { ADMIN_SESSION_COOKIE, USER_SESSION_COOKIE } from "@/frontend/lib/session-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", clearCookieHeader(USER_SESSION_COOKIE, "Lax", request));
  headers.append("Set-Cookie", clearCookieHeader(ADMIN_SESSION_COOKIE, "Strict", request));

  return Response.json({ ok: true }, { status: 200, headers });
}
