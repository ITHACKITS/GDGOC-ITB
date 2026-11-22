import crypto from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SEC,
  USER_SESSION_COOKIE,
  USER_SESSION_TTL_SEC,
  parseCookieHeader,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "./session-token";

export interface StoredUserRecord {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly passwordHash: string;
  readonly role: "user";
  readonly createdAt: string;
}

interface UsersStoreFile {
  updatedAt: string;
  users: StoredUserRecord[];
}

export const DEMO_SCHOLAR_EMAIL = "arya@overseas.id";
export const DEMO_SCHOLAR_PASSWORD = "Overseas2026!";

let envLoadedOnce = false;
let memoryUsersStore: UsersStoreFile | null = null;
let cachedDemoHash: string | null = null;

export function ensureRootEnvLoaded(): void {
  if (envLoadedOnce) return;
  envLoadedOnce = true;
  if (process.env.OVERSEAS_ADMIN_PASSWORD_HASH && process.env.OVERSEAS_SESSION_SECRET) {
    return;
  }
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "..", ".env.local"),
  ];
  for (const filePath of candidates) {
    if (existsSync(filePath) && typeof process.loadEnvFile === "function") {
      try {
        process.loadEnvFile(filePath);
        break;
      } catch {
        // Ignore env read errors
      }
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function getDemoUserRecord(): StoredUserRecord {
  if (!cachedDemoHash) {
    cachedDemoHash = hashPassword(DEMO_SCHOLAR_PASSWORD);
  }
  return {
    id: "usr-demo-arya",
    email: DEMO_SCHOLAR_EMAIL,
    displayName: "Arya Refman",
    passwordHash: cachedDemoHash,
    role: "user",
    createdAt: "2026-11-20T00:00:00.000Z",
  };
}

function resolveUsersStorePath(): string {
  const cwd = process.cwd();
  if (existsSync(path.join(cwd, "data", "dataset"))) {
    return path.join(cwd, "data", "users.json");
  }
  if (existsSync(path.resolve(cwd, "..", "data", "dataset"))) {
    return path.resolve(cwd, "..", "data", "users.json");
  }
  return path.join(cwd, "data", "users.json");
}

async function readUsersStore(): Promise<UsersStoreFile> {
  const filePath = resolveUsersStorePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<UsersStoreFile>;
    const users = Array.isArray(parsed.users)
      ? parsed.users.filter(
          (u): u is StoredUserRecord =>
            Boolean(u) &&
            typeof u.email === "string" &&
            typeof u.passwordHash === "string" &&
            typeof u.displayName === "string",
        )
      : [];
    const store: UsersStoreFile = {
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
      users,
    };
    memoryUsersStore = store;
    return store;
  } catch {
    if (memoryUsersStore) {
      return structuredClone(memoryUsersStore);
    }
    const seeded: UsersStoreFile = {
      updatedAt: new Date().toISOString(),
      users: [getDemoUserRecord()],
    };
    memoryUsersStore = seeded;
    return seeded;
  }
}

async function writeUsersStore(store: UsersStoreFile): Promise<void> {
  const next: UsersStoreFile = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  memoryUsersStore = structuredClone(next);
  const filePath = resolveUsersStorePath();
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Read-only filesystem fallback keeps memoryUsersStore active
  }
}

export function getConfiguredAdminEmail(): string {
  ensureRootEnvLoaded();
  return (process.env.OVERSEAS_ADMIN_EMAIL?.trim() || "admin@overseas.id").toLowerCase();
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  ensureRootEnvLoaded();
  const configuredEmail = getConfiguredAdminEmail();
  const configuredHash = process.env.OVERSEAS_ADMIN_PASSWORD_HASH?.trim() || "";

  const normalizedInput = email.trim().toLowerCase();
  const emailMatch =
    normalizedInput.length === configuredEmail.length &&
    crypto.timingSafeEqual(Buffer.from(normalizedInput), Buffer.from(configuredEmail));

  if (!configuredHash) {
    // Fail closed if admin password hash is not provisioned
    return false;
  }

  const passwordMatch = verifyPassword(password, configuredHash);
  return emailMatch && passwordMatch;
}

export async function authenticateUser(
  email: string,
  password: string,
): Promise<{ ok: true; user: StoredUserRecord } | { ok: false }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) return { ok: false };

  // Built-in demo scholar account always works with its published demo password
  if (normalized === DEMO_SCHOLAR_EMAIL && password === DEMO_SCHOLAR_PASSWORD) {
    return { ok: true, user: getDemoUserRecord() };
  }

  const store = await readUsersStore();
  const found = store.users.find((u) => u.email.toLowerCase() === normalized);
  if (!found) {
    // Dummy scrypt run to equalize timing and prevent user enumeration
    verifyPassword(password, getDemoUserRecord().passwordHash);
    return { ok: false };
  }

  if (!verifyPassword(password, found.passwordHash)) {
    return { ok: false };
  }

  return { ok: true, user: found };
}

export async function registerUserAccount(params: {
  displayName: string;
  email: string;
  password: string;
}): Promise<
  | { ok: true; user: StoredUserRecord }
  | { ok: false; code: "RESERVED_EMAIL" | "EMAIL_EXISTS" | "WEAK_PASSWORD" | "INVALID_INPUT" }
> {
  const displayName = params.displayName.trim().slice(0, 80);
  const email = params.email.trim().toLowerCase();
  const password = params.password;

  if (displayName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, code: "INVALID_INPUT" };
  }

  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { ok: false, code: "WEAK_PASSWORD" };
  }

  if (email === getConfiguredAdminEmail()) {
    return { ok: false, code: "RESERVED_EMAIL" };
  }

  const store = await readUsersStore();
  if (
    email === DEMO_SCHOLAR_EMAIL ||
    store.users.some((u) => u.email.toLowerCase() === email)
  ) {
    return { ok: false, code: "EMAIL_EXISTS" };
  }

  const record: StoredUserRecord = {
    id: `usr-${crypto.randomBytes(8).toString("hex")}`,
    email,
    displayName,
    passwordHash: hashPassword(password),
    role: "user",
    createdAt: new Date().toISOString(),
  };

  store.users.push(record);
  await writeUsersStore(store);
  return { ok: true, user: record };
}

export function isHttpsRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto === "https") return true;
  if (proto === "http") return false;
  return request.url.startsWith("https://");
}

export function serializeSessionCookie(params: {
  name: string;
  value: string;
  maxAgeSec: number;
  sameSite: "Lax" | "Strict";
  secure: boolean;
}): string {
  const parts = [
    `${params.name}=${encodeURIComponent(params.value)}`,
    "Path=/",
    `Max-Age=${Math.max(0, Math.floor(params.maxAgeSec))}`,
    "HttpOnly",
    `SameSite=${params.sameSite}`,
  ];
  if (params.secure) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export async function createUserSessionCookie(
  user: Pick<StoredUserRecord, "id" | "email" | "displayName">,
  request: Request,
): Promise<string> {
  ensureRootEnvLoaded();
  const token = await signSessionToken({
    sub: user.id,
    email: user.email,
    displayName: user.displayName,
    role: "user",
    ttlSec: USER_SESSION_TTL_SEC,
  });
  return serializeSessionCookie({
    name: USER_SESSION_COOKIE,
    value: token,
    maxAgeSec: USER_SESSION_TTL_SEC,
    sameSite: "Lax",
    secure: isHttpsRequest(request),
  });
}

export async function createAdminSessionCookie(
  adminEmail: string,
  request: Request,
): Promise<string> {
  ensureRootEnvLoaded();
  const token = await signSessionToken({
    sub: "admin-primary",
    email: adminEmail,
    displayName: "Overseas Administrator",
    role: "admin",
    ttlSec: ADMIN_SESSION_TTL_SEC,
  });
  return serializeSessionCookie({
    name: ADMIN_SESSION_COOKIE,
    value: token,
    maxAgeSec: ADMIN_SESSION_TTL_SEC,
    sameSite: "Strict",
    secure: isHttpsRequest(request),
  });
}

export function clearCookieHeader(
  name: string,
  sameSite: "Lax" | "Strict",
  request: Request,
): string {
  return serializeSessionCookie({
    name,
    value: "",
    maxAgeSec: 0,
    sameSite,
    secure: isHttpsRequest(request),
  });
}

export async function getUserSessionFromRequest(
  request: Request,
): Promise<SessionPayload | null> {
  ensureRootEnvLoaded();
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const adminToken = cookies.get(ADMIN_SESSION_COOKIE);
  if (adminToken) {
    const adminSession = await verifySessionToken(adminToken, "admin");
    if (adminSession) return adminSession;
  }
  const userToken = cookies.get(USER_SESSION_COOKIE);
  if (!userToken) return null;
  return verifySessionToken(userToken, "user");
}

export async function getAdminSessionFromRequest(
  request: Request,
): Promise<SessionPayload | null> {
  ensureRootEnvLoaded();
  const cookies = parseCookieHeader(request.headers.get("cookie"));
  const adminToken = cookies.get(ADMIN_SESSION_COOKIE);
  if (!adminToken) return null;
  return verifySessionToken(adminToken, "admin");
}

export async function getAdminSessionFromCookieStore(cookieStore: {
  get(name: string): { value: string } | undefined;
}): Promise<SessionPayload | null> {
  ensureRootEnvLoaded();
  const adminCookie = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!adminCookie) return null;
  return verifySessionToken(adminCookie, "admin");
}
