/**
 * Web-Crypto HMAC-SHA256 stateless session tokens.
 * Compatible with both Node.js route handlers and Next.js 16 proxy.ts runtime.
 */

export type SessionRole = "user" | "admin";

export interface SessionPayload {
  readonly sub: string;
  readonly email: string;
  readonly displayName: string;
  readonly role: SessionRole;
  readonly iat: number;
  readonly exp: number;
  readonly jti: string;
  readonly ver: 1;
}

export const USER_SESSION_COOKIE = "overseas_session";
export const ADMIN_SESSION_COOKIE = "overseas_admin_session";

export const USER_SESSION_TTL_SEC = 60 * 60 * 12; // 12 hours
export const ADMIN_SESSION_TTL_SEC = 60 * 60 * 4; // 4 hours

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// Process-scoped ephemeral fallback secret for local dev / unit tests only
let ephemeralFallbackSecret: string | null = null;

// Process-scoped JTI revocation registry (pruned lazily on write/read)
const revokedJtis = new Map<string, number>();

export function revokeSessionJti(jti: string, expUnixSec?: number): void {
  if (!jti) return;
  const now = Math.floor(Date.now() / 1000);
  for (const [k, exp] of revokedJtis) {
    if (exp <= now) revokedJtis.delete(k);
  }
  revokedJtis.set(jti, expUnixSec ?? now + USER_SESSION_TTL_SEC);
}

// Subject-level revocation: every token issued to `sub` before the revocation second is dead, on every
// device. Used when an account is erased. Entries live as long as the longest session could.
const revokedSubjects = new Map<string, number>();

export function revokeSessionSubject(sub: string): void {
  if (!sub) return;
  const now = Math.floor(Date.now() / 1000);
  for (const [k, at] of revokedSubjects) {
    if (at + ADMIN_SESSION_TTL_SEC + USER_SESSION_TTL_SEC < now) revokedSubjects.delete(k);
  }
  revokedSubjects.set(sub, now);
}

export function isSessionSubjectRevoked(sub: string, issuedAtSec: number): boolean {
  const at = revokedSubjects.get(sub);
  return at !== undefined && issuedAtSec <= at;
}

export function isSessionJtiRevoked(jti: string): boolean {
  const exp = revokedJtis.get(jti);
  if (exp === undefined) return false;
  if (exp <= Math.floor(Date.now() / 1000)) {
    revokedJtis.delete(jti);
    return false;
  }
  return true;
}

export function getSessionSecret(): string {
  const configured = process.env.OVERSEAS_SESSION_SECRET?.trim();
  if (configured && configured.length >= 24) {
    return configured;
  }
  if (process.env.NODE_ENV === "production" && process.env.VITEST !== "true") {
    throw new Error(
      "OVERSEAS_SESSION_SECRET must be configured (>= 24 chars) in production.",
    );
  }
  if (!ephemeralFallbackSecret) {
    const bytes = new Uint8Array(32);
    globalThis.crypto.getRandomValues(bytes);
    ephemeralFallbackSecret = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return ephemeralFallbackSecret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(str)) return null;
  const pad = str.length % 4 === 0 ? "" : "=".repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + pad;
  try {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function signSessionToken(
  input: Omit<SessionPayload, "iat" | "exp" | "jti" | "ver"> & { ttlSec?: number },
  secretOverride?: string,
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const ttl =
    input.ttlSec ?? (input.role === "admin" ? ADMIN_SESSION_TTL_SEC : USER_SESSION_TTL_SEC);
  const jtiBytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(jtiBytes);
  const jti = Array.from(jtiBytes, (b) => b.toString(16).padStart(2, "0")).join("");

  const payload: SessionPayload = {
    sub: input.sub,
    email: input.email.trim().toLowerCase(),
    displayName: input.displayName.trim().slice(0, 80),
    role: input.role,
    iat: now,
    exp: now + ttl,
    jti,
    ver: 1,
  };

  const bodyB64 = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secretOverride ?? getSessionSecret());
  const sigBuf = await globalThis.crypto.subtle.sign("HMAC", key, encoder.encode(bodyB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuf));
  return `${bodyB64}.${sigB64}`;
}

export async function verifySessionToken(
  token: string | null | undefined,
  expectedRole?: SessionRole,
  secretOverride?: string,
): Promise<SessionPayload | null> {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [bodyB64, sigB64] = parts;
  if (!bodyB64 || !sigB64 || bodyB64.length > 2048 || sigB64.length > 128) return null;

  const providedSig = fromBase64Url(sigB64);
  if (!providedSig) return null;

  try {
    const key = await importHmacKey(secretOverride ?? getSessionSecret());
    const expectedSigBuf = await globalThis.crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(bodyB64),
    );
    const expectedSig = new Uint8Array(expectedSigBuf);
    if (!constantTimeEqual(providedSig, expectedSig)) {
      return null;
    }

    const bodyBytes = fromBase64Url(bodyB64);
    if (!bodyBytes) return null;
    const parsed = JSON.parse(decoder.decode(bodyBytes)) as Partial<SessionPayload>;

    if (
      parsed.ver !== 1 ||
      typeof parsed.sub !== "string" ||
      typeof parsed.email !== "string" ||
      typeof parsed.displayName !== "string" ||
      (parsed.role !== "user" && parsed.role !== "admin") ||
      typeof parsed.iat !== "number" ||
      typeof parsed.exp !== "number" ||
      typeof parsed.jti !== "string"
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now || parsed.iat > now + 60) {
      return null;
    }

    if (isSessionJtiRevoked(parsed.jti)) {
      return null;
    }

    if (isSessionSubjectRevoked(parsed.sub, parsed.iat)) {
      return null;
    }

    if (expectedRole && parsed.role !== expectedRole) {
      return null;
    }

    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name) {
      try {
        map.set(name, decodeURIComponent(val));
      } catch {
        // Malformed percent-encoding in cookie value — ignore safely instead of throwing URIError
        map.set(name, val);
      }
    }
  }
  return map;
}
