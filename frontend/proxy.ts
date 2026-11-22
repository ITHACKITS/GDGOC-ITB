import { NextResponse, type NextRequest } from "next/server";
import { ensureRootEnvLoaded } from "./lib/auth-server";
import {
  ADMIN_SESSION_COOKIE,
  USER_SESSION_COOKIE,
  verifySessionToken,
} from "./lib/session-token";

const PROTECTED_USER_PREFIXES = ["/start", "/office", "/plans", "/map"];

function isProtectedUserPath(pathname: string): boolean {
  return PROTECTED_USER_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function proxy(request: NextRequest) {
  ensureRootEnvLoaded();
  const { pathname, search } = request.nextUrl;

  const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const userToken = request.cookies.get(USER_SESSION_COOKIE)?.value;

  // Strict server-side RBAC on /admin: only signed admin sessions may enter.
  // Unauthenticated visitors go to unified /login; regular users go to /start.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const validAdmin = adminToken
      ? await verifySessionToken(adminToken, "admin")
      : null;

    if (!validAdmin) {
      const validUser = userToken
        ? await verifySessionToken(userToken, "user")
        : null;
      const target = validUser ? new URL("/start", request.url) : new URL("/login", request.url);
      const redirectRes = NextResponse.redirect(target, 307);
      redirectRes.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      redirectRes.headers.set("Cache-Control", "no-store, private");
      return redirectRes;
    }

    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store, private");
    return res;
  }

  if (isProtectedUserPath(pathname)) {
    const validAdmin = adminToken
      ? await verifySessionToken(adminToken, "admin")
      : null;
    const validUser =
      validAdmin ?? (userToken ? await verifySessionToken(userToken, "user") : null);

    if (!validUser) {
      const loginUrl = new URL("/login", request.url);
      const nextTarget = `${pathname}${search}`;
      loginUrl.searchParams.set("next", nextTarget);
      const redirectRes = NextResponse.redirect(loginUrl, 307);
      redirectRes.headers.set("Cache-Control", "no-store, private");
      return redirectRes;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/start/:path*",
    "/office/:path*",
    "/plans/:path*",
    "/map/:path*",
    "/admin/:path*",
  ],
};
