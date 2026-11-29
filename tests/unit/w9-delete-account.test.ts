import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { POST as deletePost } from "@/app/api/auth/delete-account/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as sessionGet } from "@/app/api/auth/session/route";
import { registerUserAccount } from "@/frontend/lib/auth-server";
import { USER_SESSION_COOKIE, signSessionToken, verifySessionToken } from "@/frontend/lib/session-token";

const dir = mkdtempSync(path.join(tmpdir(), "overseas-del-"));
process.env.OVERSEAS_DATA_DIR = dir;

let ip = 1;
const nextIp = () => `10.5.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}`;

function req(url: string, init: { cookie?: string; body?: unknown; origin?: string | null } = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json", "x-real-ip": nextIp() };
  if (init.origin !== null) headers.Origin = init.origin ?? "http://localhost:3000";
  if (init.cookie) headers.Cookie = init.cookie;
  return new Request(`http://localhost:3000${url}`, {
    method: "POST",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function newAccount(tag: string) {
  const email = `${tag}.${Date.now().toString(36)}@example.test`;
  const reg = await registerUserAccount({ displayName: "Delete Me", email, password: "Passw0rdOK1" });
  if (!reg.ok) throw new Error("register failed");
  const token = await signSessionToken({
    sub: reg.user.id,
    email,
    displayName: "Delete Me",
    role: "user",
    ttlSec: 600,
  });
  return { email, id: reg.user.id, token, cookie: `${USER_SESSION_COOKIE}=${token}` };
}

const usersFile = () => readFileSync(path.join(dir, "users.json"), "utf8").toLowerCase();

describe("W9 Delete my data erases the server-side account", () => {
  it("removes the users.json record, ends the session and expires the cookie", async () => {
    const acct = await newAccount("erase");
    expect(usersFile()).toContain(acct.email);

    const res = await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, removed: true });
    const setCookie = res.headers.getSetCookie().join("\n");
    expect(setCookie).toContain(`${USER_SESSION_COOKIE}=;`);
    expect(setCookie).toMatch(/Max-Age=0/i);

    expect(usersFile()).not.toContain(acct.email);
    // The same token no longer opens a session, anywhere.
    expect(await verifySessionToken(acct.token, "user")).toBeNull();
    const session = await sessionGet(
      new Request("http://localhost:3000/api/auth/session", { headers: { Cookie: acct.cookie } }),
    );
    expect(((await session.json()) as { authenticated: boolean }).authenticated).toBe(false);
  });

  it("revokes other tokens issued to the same account before the deletion", async () => {
    const acct = await newAccount("revoke");
    const other = await signSessionToken({
      sub: acct.id,
      email: acct.email,
      displayName: "Delete Me",
      role: "user",
      ttlSec: 600,
    });
    expect(await verifySessionToken(other, "user")).not.toBeNull();
    // Subject revocation covers tokens issued before the deletion second.
    await new Promise((r) => setTimeout(r, 1100));
    await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
    expect(await verifySessionToken(other, "user")).toBeNull();
  });

  it("the deleted account can no longer sign in", async () => {
    const acct = await newAccount("nologin");
    await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
    const login = await loginPost(req("/api/auth/login", { body: { email: acct.email, password: "Passw0rdOK1" } }));
    expect(login.status).toBe(401);
  });

  it("needs the confirmation word", async () => {
    const acct = await newAccount("confirm");
    for (const body of [undefined, {}, { confirm: true }, { confirm: "delete" }, { confirm: "yes" }]) {
      const res = await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body }));
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    expect(usersFile()).toContain(acct.email);
  });

  it("needs a session", async () => {
    const res = await deletePost(req("/api/auth/delete-account", { body: { confirm: "DELETE" } }));
    expect(res.status).toBe(401);
  });

  it("rejects cross-origin requests (CSRF)", async () => {
    const acct = await newAccount("csrf");
    const cross = await deletePost(
      req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" }, origin: "https://evil.example" }),
    );
    expect(cross.status).toBe(403);
    expect(usersFile()).toContain(acct.email);
  });

  it("the strict limit is keyed by the signed-in user: anonymous traffic cannot block a real user", async () => {
    const acct = await newAccount("rate");
    // The limiter is bypassed under Vitest; switch it on for this test only.
    const savedVitest = process.env.VITEST;
    process.env.VITEST = "false";
    const call = (cookie: string | undefined, body: unknown) =>
      deletePost(
        new Request("http://localhost:3000/api/auth/delete-account", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:3000",
            "x-real-ip": "10.4.4.4",
            ...(cookie ? { Cookie: cookie } : {}),
          },
          body: JSON.stringify(body),
        }),
      );
    try {
      for (let i = 0; i < 40; i++) expect((await call(undefined, { confirm: "DELETE" })).status).toBe(401);
      const statuses: number[] = [];
      for (let i = 0; i < 7; i++) statuses.push((await call(acct.cookie, { confirm: "nope" })).status);
      expect(statuses.slice(0, 5)).toEqual([400, 400, 400, 400, 400]);
      expect(statuses.slice(5)).toEqual([429, 429]);
    } finally {
      process.env.VITEST = savedVitest;
    }
  });

  it("a failed write answers 500, keeps the record and revokes nothing (H1)", async () => {
    const acct = await newAccount("failwrite");
    const fsp = (await import("node:fs/promises")).default;
    const spy = vi.spyOn(fsp, "rename").mockRejectedValue(Object.assign(new Error("EROFS"), { code: "EROFS" }));
    try {
      const res = await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
      expect(res.status).toBe(500);
      expect(((await res.json()) as { error: string }).error).toBe("DELETE_FAILED");
      expect(res.headers.getSetCookie()).toEqual([]);
    } finally {
      spy.mockRestore();
    }
    expect(usersFile()).toContain(acct.email);
    expect(await verifySessionToken(acct.token, "user")).not.toBeNull();
    const login = await loginPost(req("/api/auth/login", { body: { email: acct.email, password: "Passw0rdOK1" } }));
    expect(login.status).toBe(200);
  });

  it("an unreadable users.json fails loudly instead of falling back to memory (H1)", async () => {
    const acct = await newAccount("corrupt");
    const file = path.join(dir, "users.json");
    const good = readFileSync(file, "utf8");
    writeFileSync(file, "{ not json");
    try {
      const res = await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
      expect(res.status).toBe(500);
    } finally {
      writeFileSync(file, good);
    }
  });

  it("a persisted tombstone kills a token even without the in-memory revocation (M1)", async () => {
    const acct = await newAccount("tomb");
    await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
    expect(JSON.parse(readFileSync(path.join(dir, "users.json"), "utf8")).deletedIds).toContain(acct.id);
    await new Promise((r) => setTimeout(r, 1100));
    const fresh = await signSessionToken({ sub: acct.id, email: acct.email, displayName: "x", role: "user", ttlSec: 600 });
    const { getUserSessionFromRequest } = await import("@/frontend/lib/auth-server");
    const session = await getUserSessionFromRequest(
      new Request("http://localhost:3000/api/auth/session", { headers: { Cookie: `${USER_SESSION_COOKIE}=${fresh}` } }),
    );
    expect(session).toBeNull();
  });

  it("a login that finishes after the erasure is refused (M1 race)", async () => {
    const { authenticateUser } = await import("@/frontend/lib/auth-server");
    const acct = await newAccount("race");
    const pending = authenticateUser(acct.email, "Passw0rdOK1");
    await deletePost(req("/api/auth/delete-account", { cookie: acct.cookie, body: { confirm: "DELETE" } }));
    expect((await pending).ok).toBe(false);
  });
});
