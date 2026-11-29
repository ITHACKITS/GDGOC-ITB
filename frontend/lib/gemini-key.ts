import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { runWithGeminiKey } from "@/lib/agents/gemini-client";
import { getAdminSessionFromRequest, getUserSessionFromRequest, isHttpsRequest } from "./auth-server";
import { getSessionSecret, parseCookieHeader, USER_SESSION_TTL_SEC } from "./session-token";

// Each user brings their own Gemini API key (the models are chosen by the server). The key
// lives in this browser only, in an HttpOnly cookie the page's scripts cannot read,
// encrypted (AES-256-GCM) with a key derived from the session secret and bound to the
// account that saved it. It is cleared on logout. The server never writes it to disk.

export const GEMINI_KEY_COOKIE = "overseas_gemini_key";

interface StoredKey {
  sub: string;
  key: string;
}

function cipherKey(): Buffer {
  return createHash("sha256").update(`overseas-gemini-key-v1:${getSessionSecret()}`).digest();
}

function seal(payload: StoredKey): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", cipherKey(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64url");
}

function open(sealed: string): StoredKey | null {
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length < 29) return null;
    const decipher = createDecipheriv("aes-256-gcm", cipherKey(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const text = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(text) as Partial<StoredKey>;
    return typeof parsed.sub === "string" && typeof parsed.key === "string" ? { sub: parsed.sub, key: parsed.key } : null;
  } catch {
    return null;
  }
}

/** The signed-in account's subject (user or admin), or null when nobody is signed in. */
export async function sessionSubject(request: Request): Promise<string | null> {
  const [user, admin] = await Promise.all([getUserSessionFromRequest(request), getAdminSessionFromRequest(request)]);
  return (user ?? admin)?.sub ?? null;
}

/** A plausible Gemini API key: URL-safe characters and dots ("AIza…" or the newer "AQ.…" keys). */
export function isPlausibleGeminiKey(key: string): boolean {
  return /^[A-Za-z0-9._-]{30,200}$/.test(key);
}

export function maskGeminiKey(key: string): string {
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

/** The key the signed-in account saved in this browser, or null. */
export async function readGeminiKey(request: Request): Promise<string | null> {
  const sealed = parseCookieHeader(request.headers.get("cookie")).get(GEMINI_KEY_COOKIE);
  if (!sealed) return null;
  const stored = open(sealed);
  if (!stored) return null;
  const sub = await sessionSubject(request);
  return sub && sub === stored.sub ? stored.key : null;
}

function cookie(value: string, maxAgeSec: number, request: Request): string {
  const parts = [`${GEMINI_KEY_COOKIE}=${value}`, "Path=/", `Max-Age=${maxAgeSec}`, "HttpOnly", "SameSite=Strict"];
  if (isHttpsRequest(request)) parts.push("Secure");
  return parts.join("; ");
}

export function geminiKeyCookie(sub: string, key: string, request: Request): string {
  return cookie(seal({ sub, key }), USER_SESSION_TTL_SEC, request);
}

export function clearGeminiKeyCookie(request: Request): string {
  return cookie("", 0, request);
}

/** Runs an AI route with the caller's own key; without one the AI stays off (offline fallback). */
export async function withRequestGeminiKey<T>(request: Request, handler: () => Promise<T>): Promise<T> {
  const key = await readGeminiKey(request);
  return runWithGeminiKey(key, handler);
}

/** Asks Google whether the key works, without spending tokens (lists one model). */
export async function checkGeminiKeyWithGoogle(key: string): Promise<"ok" | "invalid" | "unreachable"> {
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1", {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return "ok";
    if (res.status === 400 || res.status === 401 || res.status === 403) return "invalid";
    return "unreachable";
  } catch {
    return "unreachable";
  }
}
