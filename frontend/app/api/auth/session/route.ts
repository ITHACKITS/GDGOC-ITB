import { NO_STORE_HEADERS } from "@/frontend/lib/api-security";
import {
  getAdminSessionFromRequest,
  getUserSessionFromRequest,
} from "@/frontend/lib/auth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const [userSession, adminSession] = await Promise.all([
    getUserSessionFromRequest(request),
    getAdminSessionFromRequest(request),
  ]);

  const active = userSession ?? adminSession;
  return Response.json(
    {
      ok: true,
      authenticated: Boolean(active),
      isAdmin: Boolean(adminSession && adminSession.role === "admin"),
      user: active
        ? {
            id: active.sub,
            email: active.email,
            displayName: active.displayName,
            role: active.role,
            expiresAt: new Date(active.exp * 1000).toISOString(),
          }
        : null,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
