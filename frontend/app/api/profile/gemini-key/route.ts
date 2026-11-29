import { enforceRateLimit, NO_STORE_HEADERS, verifySameOrigin } from "@/frontend/lib/api-security";
import {
  checkGeminiKeyWithGoogle,
  clearGeminiKeyCookie,
  geminiKeyCookie,
  isPlausibleGeminiKey,
  maskGeminiKey,
  readGeminiKey,
  sessionSubject,
} from "@/frontend/lib/gemini-key";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The signed-in user's own Gemini API key. GET says whether one is set (masked, never the
// key itself), PUT checks it with Google and saves it, DELETE removes it.

const unauthorized = () =>
  Response.json({ ok: false, error: "UNAUTHORIZED" }, { status: 401, headers: NO_STORE_HEADERS });

export async function GET(request: Request): Promise<Response> {
  if (!(await sessionSubject(request))) return unauthorized();
  const key = await readGeminiKey(request);
  return Response.json(
    { ok: true, hasKey: Boolean(key), masked: key ? maskGeminiKey(key) : null },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function PUT(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;
  const sub = await sessionSubject(request);
  if (!sub) return unauthorized();
  const limited = enforceRateLimit(request, "gemini-key", 10, 60_000);
  if (limited) return limited;

  let key = "";
  try {
    const body = (await request.json()) as { key?: unknown };
    key = typeof body.key === "string" ? body.key.trim() : "";
  } catch {
    // fall through to the format check
  }
  if (!isPlausibleGeminiKey(key)) {
    return Response.json({ ok: false, error: "INVALID_FORMAT" }, { status: 400, headers: NO_STORE_HEADERS });
  }
  const check = await checkGeminiKeyWithGoogle(key);
  if (check === "invalid") {
    return Response.json({ ok: false, error: "REJECTED_BY_GOOGLE" }, { status: 400, headers: NO_STORE_HEADERS });
  }
  if (check === "unreachable") {
    return Response.json({ ok: false, error: "GOOGLE_UNREACHABLE" }, { status: 502, headers: NO_STORE_HEADERS });
  }

  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", geminiKeyCookie(sub, key, request));
  return Response.json({ ok: true, hasKey: true, masked: maskGeminiKey(key) }, { status: 200, headers });
}

export async function DELETE(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;
  if (!(await sessionSubject(request))) return unauthorized();
  const headers = new Headers(NO_STORE_HEADERS);
  headers.append("Set-Cookie", clearGeminiKeyCookie(request));
  return Response.json({ ok: true, hasKey: false, masked: null }, { status: 200, headers });
}
