import {
  NO_STORE_HEADERS,
  enforceRateLimit,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import {
  createUserSessionCookie,
  registerUserAccount,
} from "@/frontend/lib/auth-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4_096;

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const rateErr = enforceRateLimit(
    request,
    "auth-register",
    8,
    15 * 60 * 1000,
    5 * 60 * 1000,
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

  let body: { fullName?: unknown; displayName?: unknown; email?: unknown; password?: unknown };
  try {
    body = JSON.parse(raw) as {
      fullName?: unknown;
      displayName?: unknown;
      email?: unknown;
      password?: unknown;
    };
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_JSON", message: "Invalid JSON payload." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const displayName =
    typeof body.fullName === "string"
      ? body.fullName
      : typeof body.displayName === "string"
        ? body.displayName
        : "";
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";

  const result = await registerUserAccount({ displayName, email, password });
  if (!result.ok) {
    const status =
      result.code === "EMAIL_EXISTS" || result.code === "RESERVED_EMAIL" ? 409 : 400;
    const message =
      result.code === "WEAK_PASSWORD"
        ? "Password must be at least 8 characters and include letters and numbers."
        : result.code === "EMAIL_EXISTS" || result.code === "RESERVED_EMAIL"
          ? "An account with this email already exists."
          : "Enter a valid name and email address.";
    return Response.json(
      { ok: false, error: result.code, message },
      { status, headers: NO_STORE_HEADERS },
    );
  }

  const cookie = await createUserSessionCookie(result.user, request);
  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", cookie);

  return Response.json(
    {
      ok: true,
      user: {
        id: result.user.id,
        email: result.user.email,
        displayName: result.user.displayName,
        role: result.user.role,
      },
    },
    { status: 201, headers },
  );
}
