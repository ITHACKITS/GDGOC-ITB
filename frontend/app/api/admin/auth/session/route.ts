import { NO_STORE_HEADERS } from "@/frontend/lib/api-security";
import { getAdminSessionFromRequest } from "@/frontend/lib/auth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const admin = await getAdminSessionFromRequest(request);
  return Response.json(
    {
      ok: true,
      authenticated: Boolean(admin && admin.role === "admin"),
      admin: admin
        ? {
            email: admin.email,
            displayName: admin.displayName,
            role: admin.role,
            expiresAt: new Date(admin.exp * 1000).toISOString(),
          }
        : null,
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}
