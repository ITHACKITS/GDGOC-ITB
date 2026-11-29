import crypto from "node:crypto";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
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
  /** Ids (not PII) of erased accounts: a token issued to one of them never opens a session again. */
  deletedIds?: string[];
}

export const DEMO_SCHOLAR_EMAIL = "arya@overseas.id";
export const DEMO_SCHOLAR_PASSWORD = "Overseas2026!";

const scryptAsync = promisify(crypto.scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

/** Demo account is a dev/test convenience. In production it needs an explicit opt-in. */
export function isDemoAccountEnabled(): boolean {
  if (process.env.OVERSEAS_DEMO_ACCOUNT === "on") return true;
  if (process.env.OVERSEAS_DEMO_ACCOUNT === "off") return false;
  return process.env.NODE_ENV !== "production";
}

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
  // Production reads env from the platform (Docker/host), never from .env.local on disk.
  if (process.env.NODE_ENV === "production") return;
  for (const filePath of candidates) {
    if (existsSync(/* turbopackIgnore: true */ filePath) && typeof process.loadEnvFile === "function") {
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

export async function hashPasswordAsync(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)).toString("hex");
  return `${salt}:${derived}`;
}

export async function verifyPasswordAsync(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex || !/^[0-9a-f]+$/i.test(expectedHex)) return false;
  try {
    const derived = await scryptAsync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

let cachedDummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  cachedDummyHash ??= hashPasswordAsync(crypto.randomBytes(12).toString("hex"));
  return cachedDummyHash;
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
  const explicit = process.env.OVERSEAS_DATA_DIR?.trim();
  if (explicit) return path.join(explicit, "users.json");
  if (existsSync(/* turbopackIgnore: true */ path.join(cwd, "data", "dataset"))) {
    return path.join(cwd, "data", "users.json");
  }
  if (existsSync(/* turbopackIgnore: true */ path.resolve(cwd, "..", "data", "dataset"))) {
    return path.resolve(cwd, "..", "data", "users.json");
  }
  return path.join(cwd, "data", "users.json");
}

async function readUsersStore(strict = false): Promise<UsersStoreFile> {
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
            typeof u.displayName === "string" &&
            // A demo record persisted by an earlier dev run must not authenticate in production.
            (isDemoAccountEnabled() || u.email.toLowerCase() !== DEMO_SCHOLAR_EMAIL),
        )
      : [];
    const store: UsersStoreFile = {
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
      users,
      deletedIds: Array.isArray(parsed.deletedIds)
        ? parsed.deletedIds.filter((id): id is string => typeof id === "string").slice(-5000)
        : [],
    };
    memoryUsersStore = store;
    return store;
  } catch (error) {
    if (strict) {
      // Erasure must see the real file: a missing file means there is nothing to erase, anything else
      // (corrupt JSON, permissions) must fail loudly instead of falling back to a memory copy.
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "ENOENT" || code === "ENOTDIR") return { updatedAt: new Date().toISOString(), users: [], deletedIds: [] };
      throw error;
    }
    if (memoryUsersStore) {
      return structuredClone(memoryUsersStore);
    }
    const seeded: UsersStoreFile = {
      updatedAt: new Date().toISOString(),
      users: isDemoAccountEnabled() ? [getDemoUserRecord()] : [],
    };
    memoryUsersStore = seeded;
    return seeded;
  }
}

async function writeUsersStore(store: UsersStoreFile, strict = false): Promise<void> {
  const next: UsersStoreFile = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  const filePath = resolveUsersStorePath();
  if (!strict) memoryUsersStore = structuredClone(next);
  usersCache = null;
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    // Atomic replace: write a temp file next to the target, then rename over it, so a crash or a
    // concurrent reader never sees a half-written users.json.
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(next, null, 2), { encoding: "utf8", mode: 0o600 });
    try {
      await fs.rename(tmpPath, filePath);
    } catch (renameError) {
      await fs.rm(tmpPath, { force: true }).catch(() => {});
      throw renameError;
    }
    if (strict) memoryUsersStore = structuredClone(next);
  } catch (error) {
    // Erasure needs the write to really happen: the caller must see the failure.
    if (strict) throw error;
    // Read-only filesystem fallback keeps memoryUsersStore active, but accounts will not survive a restart.
    console.error(
      `[overseas] Could not persist users.json (${(error as NodeJS.ErrnoException).code ?? "error"}). ` +
        "Check that OVERSEAS_DATA_DIR is writable by the app user.",
    );
  }
}

export function getConfiguredAdminEmail(): string {
  ensureRootEnvLoaded();
  return (process.env.OVERSEAS_ADMIN_EMAIL?.trim() || "admin@overseas.id").toLowerCase();
}

export async function verifyAdminCredentials(email: string, password: string): Promise<boolean> {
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

  const passwordMatch = await verifyPasswordAsync(password, configuredHash);
  return emailMatch && passwordMatch;
}

export async function authenticateUser(
  email: string,
  password: string,
): Promise<{ ok: true; user: StoredUserRecord } | { ok: false }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !password) return { ok: false };

  // Built-in demo scholar account: dev/test only unless OVERSEAS_DEMO_ACCOUNT=on.
  if (
    isDemoAccountEnabled() &&
    normalized === DEMO_SCHOLAR_EMAIL &&
    password === DEMO_SCHOLAR_PASSWORD
  ) {
    return { ok: true, user: getDemoUserRecord() };
  }

  const store = await readUsersStore();
  const found = store.users.find((u) => u.email.toLowerCase() === normalized);
  if (!found) {
    // Dummy scrypt run to equalize timing and prevent user enumeration
    await verifyPasswordAsync(password, await getDummyHash());
    return { ok: false };
  }

  if (!(await verifyPasswordAsync(password, found.passwordHash))) {
    return { ok: false };
  }

  // The hash check takes about 100 ms: an erasure that landed meanwhile must not still log in.
  const after = await readUsersStore();
  if (!after.users.some((u) => u.id === found.id) || (after.deletedIds ?? []).includes(found.id)) {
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

  // The demo address is always reserved (also in production, where the demo account is disabled),
  // otherwise anyone could register it and see demo-seed plans.
  if (email === DEMO_SCHOLAR_EMAIL) {
    return { ok: false, code: "EMAIL_EXISTS" };
  }

  // Hash outside the lock (slow), then serialise read-check-write so concurrent registrations
  // cannot overwrite each other's record.
  const passwordHash = await hashPasswordAsync(password);
  return withUsersLock(async () => {
    const store = await readUsersStore();
    if (store.users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false as const, code: "EMAIL_EXISTS" as const };
    }
    const record: StoredUserRecord = {
      id: `usr-${crypto.randomBytes(8).toString("hex")}`,
      email,
      displayName,
      passwordHash,
      role: "user",
      createdAt: new Date().toISOString(),
    };
    store.users.push(record);
    await writeUsersStore(store);
    return { ok: true as const, user: record };
  });
}

/**
 * Erases the stored account (name, email, password hash) for `email`. Returns whether a record was
 * removed. The built-in demo account has no stored record, so it reports `false` and nothing else
 * changes. Serialised with registration through the same lock.
 */
export async function deleteUserAccount(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return withUsersLock(async () => {
    // Strict read and write: a failed or unreadable store throws, so the route can answer 500 instead
    // of reporting an erasure that did not happen, and a later read cannot bring the record back.
    const store = await readUsersStore(true);
    const found = store.users.find((u) => u.email.toLowerCase() === normalized);
    if (!found) return false;
    const kept = store.users.filter((u) => u.id !== found.id);
    const deletedIds = [...(store.deletedIds ?? []), found.id].slice(-5000);
    await writeUsersStore({ ...store, users: kept, deletedIds }, true);
    return true;
  });
}

let usersCache: { at: number; deleted: Set<string> } | null = null;

/** True when the account id was erased (persisted tombstone, so it holds across restarts and instances). */
export async function isUserIdDeleted(id: string): Promise<boolean> {
  if (!id) return false;
  const now = Date.now();
  if (!usersCache || now - usersCache.at > 2000) {
    const store = await readUsersStore();
    usersCache = { at: now, deleted: new Set(store.deletedIds ?? []) };
  }
  return usersCache.deleted.has(id);
}

// In-process mutex (promise chain) for users.json read-modify-write.
let usersLockChain: Promise<unknown> = Promise.resolve();
function withUsersLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = usersLockChain.then(fn, fn);
  usersLockChain = run.catch(() => undefined);
  return run;
}

export function isHttpsRequest(request: Request): boolean {
  // Always Secure in production: TLS may be terminated upstream without x-forwarded-proto.
  if (process.env.NODE_ENV === "production" && process.env.OVERSEAS_INSECURE_COOKIES !== "1") {
    return true;
  }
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
  const session = await verifySessionToken(userToken, "user");
  if (session && (await isUserIdDeleted(session.sub))) return null;
  return session;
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
