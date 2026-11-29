import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE, DEMO_EMAIL, DEMO_PASSWORD, GOOD_PASSWORD, adminCookieFrom, freshIp, makeApi, registerApi, uniqueEmail } from "./helpers";

test.describe("health, headers, error pages", () => {
  test("GET /api/health is ok and leaks nothing secret", async ({ request }) => {
    const api = await makeApi(request);
    const r = await api.get("/api/health");
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ ok: true, llm: "off", llmMode: "disabled" });
    expect(r.text).not.toMatch(/AIza|sk-[A-Za-z0-9]|password|secret|scrypt/i);
    expect(r.headers["cache-control"]).toMatch(/no-store/);
  });

  test("security headers on a page", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["strict-transport-security"]).toBeTruthy();
    expect(h["referrer-policy"]).toBeTruthy();
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("unknown route renders the custom 404 page with status 404", async ({ page }) => {
    const res = await page.goto("/definitely-not-a-page-xyz");
    expect(res?.status()).toBe(404);
    await expect(page.locator("body")).toContainText(/not found|404|tidak ditemukan/i);
  });

  test("robots.txt and sitemap.xml are served", async ({ request }) => {
    expect((await request.get("/robots.txt")).status()).toBe(200);
    const sm = await request.get("/sitemap.xml");
    expect(sm.status()).toBe(200);
    expect(await sm.text()).toContain("<urlset");
  });
});

test.describe("auth API", () => {
  test("register, session, logout revokes the token, login again", async ({ request }) => {
    const api = await registerApi(request);
    const s1 = await api.get("/api/auth/session");
    expect(s1.json).toMatchObject({ authenticated: true, isAdmin: false });
    expect(s1.json.user.email).toBe(api.email);

    const out = await api.post("/api/auth/logout", {});
    expect(out.status).toBe(200);
    // the old token must be dead server-side (revoked jti), not just cleared client-side
    const s2 = await api.get("/api/auth/session");
    expect(s2.json.authenticated, "revoked token still accepted after logout").toBe(false);

    const login = await makeApi(request);
    const r = await login.post("/api/auth/login", { email: api.email, password: GOOD_PASSWORD });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ ok: true, role: "user" });
    expect(r.headers["set-cookie"]).toMatch(/HttpOnly/i);
    expect(r.headers["set-cookie"]).toMatch(/SameSite=Lax/i);
  });

  test("register validation: weak password, bad email, duplicate, reserved admin email", async ({ request }) => {
    const api = await makeApi(request);
    const email = uniqueEmail("val");
    expect((await api.post("/api/auth/register", { fullName: "A B", email, password: "short1" })).json.error).toBe("WEAK_PASSWORD");
    expect((await api.post("/api/auth/register", { fullName: "A B", email, password: "onlyletters" })).status).toBe(400);
    expect((await api.post("/api/auth/register", { fullName: "A B", email: "not-an-email", password: GOOD_PASSWORD })).status).toBe(400);
    expect((await api.post("/api/auth/register", { fullName: "A B", email, password: GOOD_PASSWORD })).status).toBe(201);
    expect((await api.post("/api/auth/register", { fullName: "A B", email, password: GOOD_PASSWORD })).status).toBe(409);
    expect((await api.post("/api/auth/register", { fullName: "Evil", email: ADMIN_EMAIL, password: GOOD_PASSWORD })).status).toBe(409);
  });

  // W3-2 (fixed): register serialised by an in-process mutex + atomic file replace.
  test("W3-2 concurrent registrations from different clients are all persisted (no lost update in the users store)", async ({ request }) => {
    const apis = await Promise.all(Array.from({ length: 8 }, () => makeApi(request)));
    const emails = apis.map(() => uniqueEmail("race"));
    const results = await Promise.all(apis.map((a, i) => a.post("/api/auth/register", { fullName: `Racer ${i}`, email: emails[i], password: GOOD_PASSWORD })));
    expect(results.map((r) => r.status)).toEqual(Array(8).fill(201));
    const logins = await Promise.all(emails.map(async (email) => (await makeApi(request)).post("/api/auth/login", { email, password: GOOD_PASSWORD })));
    expect(logins.map((r) => r.status), "a registered account could not log in afterwards (lost write)").toEqual(Array(8).fill(200));
  });

  test("login: wrong password and unknown user give the same generic 401", async ({ request }) => {
    const reg = await registerApi(request);
    const api = await makeApi(request);
    const wrong = await api.post("/api/auth/login", { email: reg.email, password: "WrongPass123" });
    const unknown = await api.post("/api/auth/login", { email: uniqueEmail("nouser"), password: "WrongPass123" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.json.message).toBe(unknown.json.message);
    expect((await api.post("/api/auth/login", { email: "", password: "" })).status).toBe(400);
  });

  test("demo account is blocked in production", async ({ request }) => {
    const api = await makeApi(request);
    const r = await api.post("/api/auth/login", { email: DEMO_EMAIL, password: DEMO_PASSWORD });
    // per-email lockout (10 per 15 min) can already be tripped by earlier runs against the same server: 429 is inconclusive, not a pass
    test.skip(r.status === 429, "demo email bucket exhausted by earlier runs; restart the server or wait 15 min");
    expect(r.status, "demo login must fail unless OVERSEAS_DEMO_ACCOUNT=on").toBe(401);
    // Registering that address is allowed in production (not reserved), but it must never inherit the well-known demo password.
    const reg = await api.post("/api/auth/register", { fullName: "Demo", email: DEMO_EMAIL, password: GOOD_PASSWORD });
    expect([201, 400, 409]).toContain(reg.status);
    const again = await makeApi(request);
    const demo = await again.post("/api/auth/login", { email: DEMO_EMAIL, password: DEMO_PASSWORD });
    // per-email lockout (10 per 15 min) can already be tripped by earlier runs against the same server: 429 is inconclusive, not a pass
    test.skip(demo.status === 429, "demo email bucket exhausted by earlier runs; restart the server or wait 15 min");
    expect(demo.status).toBe(401);
  });

  test("malformed bodies: bad JSON 400, oversize 413", async ({ request }) => {
    const api = await makeApi(request);
    expect((await api.post("/api/auth/login", "{nope")).status).toBe(400);
    expect((await api.post("/api/auth/login", { email: "a@b.co", password: "x".repeat(10_000) })).status).toBe(413);
  });
});

test.describe("CSRF", () => {
  for (const route of ["/api/auth/login", "/api/auth/register", "/api/auth/logout", "/api/cv-analyze", "/api/run", "/api/chat", "/api/document-review", "/api/review"]) {
    test(`cross-origin POST to ${route} is rejected`, async ({ request }) => {
      const api = await registerApi(request);
      const r = await api.post(route, { email: "a@b.co", password: "x" }, { origin: "https://evil.example" });
      expect(r.status).toBe(403);
      expect(r.json.error).toMatch(/CSRF/);
    });
  }

  test("Sec-Fetch-Site cross-site is rejected, Referer mismatch is rejected", async ({ request }) => {
    const api = await makeApi(request);
    const a = await api.post("/api/auth/login", { email: "a@b.co", password: "x" }, { "sec-fetch-site": "cross-site" });
    expect(a.status).toBe(403);
    const b = await request.post("/api/auth/login", {
      headers: { "content-type": "application/json", referer: "https://evil.example/page", "x-real-ip": freshIp() },
      data: { email: "a@b.co", password: "x" },
    });
    expect(b.status()).toBe(403);
  });

  test("same-origin request passes the CSRF gate", async ({ request }) => {
    const api = await makeApi(request);
    const r = await api.post("/api/auth/login", { email: "a@b.co", password: "x" }, { "sec-fetch-site": "same-origin" });
    expect(r.status).toBe(401);
  });
});

test.describe("rate limiting", () => {
  test("login locks out after repeated failures (429 with Retry-After)", async ({ request }) => {
    const api = await makeApi(request);
    const email = uniqueEmail("rl");
    const codes: number[] = [];
    for (let i = 0; i < 14; i++) codes.push((await api.post("/api/auth/login", { email, password: "WrongPass123" })).status);
    expect(codes.slice(0, 10).every((c) => c === 401), codes.join()).toBe(true);
    expect(codes).toContain(429);
    const locked = await api.post("/api/auth/login", { email, password: "WrongPass123" });
    expect(locked.status).toBe(429);
    expect(locked.headers["retry-after"]).toBeTruthy();
    const other = await makeApi(request);
    expect((await other.post("/api/auth/login", { email: uniqueEmail("rl2"), password: "WrongPass123" })).status).toBe(401);
  });

  test("register is rate limited per client", async ({ request }) => {
    const api = await makeApi(request);
    const codes: number[] = [];
    for (let i = 0; i < 10; i++) codes.push((await api.post("/api/auth/register", { fullName: "R L", email: uniqueEmail("rr"), password: GOOD_PASSWORD })).status);
    expect(codes).toContain(429);
  });

  test("a second email from the same client cannot dodge the per-IP bucket", async ({ request }) => {
    const api = await makeApi(request);
    for (let i = 0; i < 12; i++) await api.post("/api/auth/login", { email: uniqueEmail("sp"), password: "WrongPass123" });
    const r = await api.post("/api/auth/login", { email: uniqueEmail("sp2"), password: "WrongPass123" });
    expect(r.status).toBe(429);
  });
});

test.describe("admin gating", () => {
  test("anonymous and user sessions cannot open /admin or /api/admin/sources", async ({ request }) => {
    const anon = await makeApi(request);
    const page1 = await anon.get("/admin");
    expect([302, 307]).toContain(page1.status);
    expect(page1.headers["location"]).toContain("/login");
    expect((await anon.get("/api/admin/sources")).status).toBe(401);

    const user = await registerApi(request);
    const page2 = await user.get("/admin");
    expect([302, 307]).toContain(page2.status);
    expect(page2.headers["location"]).toContain("/start");
    const r = await user.get("/api/admin/sources");
    expect([401, 403]).toContain(r.status);
  });

  test("wrong admin password fails, right one opens the admin dashboard and API", async ({ request }) => {
    const api = await makeApi(request);
    expect((await api.post("/api/auth/login", { email: ADMIN_EMAIL, password: "Not-The-Password-1" })).status).toBe(401);
    const ok = await api.post("/api/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    expect(ok.status).toBe(200);
    expect(ok.json).toMatchObject({ role: "admin", redirectTo: "/admin" });
    api.cookie = adminCookieFrom(ok.headers["set-cookie"]);
    expect(api.cookie.length).toBeGreaterThan(0);
    const page = await api.get("/admin");
    expect(page.status).toBe(200);
    expect(page.headers["x-robots-tag"]).toMatch(/noindex/);
    const src = await api.get("/api/admin/sources");
    expect(src.status).toBe(200);
  });

  test("admin writes need same-origin and reject SSRF targets", async ({ request }) => {
    const api = await makeApi(request);
    const ok = await api.post("/api/auth/login", { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
    api.cookie = adminCookieFrom(ok.headers["set-cookie"]);
    const csrf = await api.post("/api/admin/sources", { action: "discover", url: "http://example.test" }, { origin: "https://evil.example" });
    expect(csrf.status).toBe(403);
    for (const url of ["http://127.0.0.1:3100/api/health", "http://169.254.169.254/latest/meta-data/", "file:///etc/passwd", "http://localhost/"]) {
      const r = await api.post("/api/admin/sources", { action: "discover", url });
      expect(r.status, `${url} -> ${r.text.slice(0, 120)}`).toBeGreaterThanOrEqual(400);
      expect(r.text).not.toMatch(/"ok":true/);
    }
  });
});

test.describe("protected pages redirect to login", () => {
  for (const p of ["/start", "/office", "/plans", "/map"]) {
    test(`${p} without session -> /login?next=`, async ({ request }) => {
      const r = await request.get(p, { maxRedirects: 0, headers: { "x-real-ip": freshIp() } });
      expect([302, 307]).toContain(r.status());
      expect(r.headers()["location"]).toContain(`/login?next=${encodeURIComponent(p)}`);
    });
  }

  test("open redirect via ?next= is neutralised", async ({ page }) => {
    await page.goto("/login?next=//evil.example/x");
    await expect(page.getByTestId("login-page")).toBeVisible();
    expect(page.url()).toContain(BASE.replace("http://", ""));
  });
});
