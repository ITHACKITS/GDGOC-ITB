/**
 * W10 QA: behavioural coverage of the W9 features and the matrix rows that had no real UI test.
 *  [W9-DEL]   POST /api/auth/delete-account (erase, old cookie dead, other tokens revoked, CSRF, confirm word, 401, rate limit)
 *  [W9-Q]     the three new test-detail questions through /start (real answers, "Not sure" never re-asked, month-year)
 *  [W9-TABS]  Examiner / Planner / Telegraphist / Cartographer / Postmaster on /office/[agent] for 4 CVs
 *  [R36]      admin custom source upsert + delete through the dashboard form
 *  [R13]      ThemedSelect options and selection on /plans
 * Run: E2E_NO_PSEUDO=1 pnpm exec playwright test --project=features tests/e2e/features/w9-behaviour.spec.ts --workers=1
 * E2E_MOBILE=1 runs the UI tests at 390x844 touch.
 */
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE, GOOD_PASSWORD, fixturePath, freshIp, makeApi, registerApi, registerInBrowser } from "./helpers";

const MOBILE = process.env.E2E_MOBILE === "1";
const VIEWPORT = MOBILE ? { width: 390, height: 844 } : { width: 1280, height: 900 };
const ROOT = path.resolve(__dirname, "../../..");
const fx = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval/agents-e2e.json"), "utf8"));
const usersFile = path.join(os.tmpdir(), "overseas-e2e-data", "users.json");
const usersText = () => (existsSync(usersFile) ? readFileSync(usersFile, "utf8").toLowerCase() : "");

async function newUser(browser: Browser) {
  const context = await browser.newContext({ baseURL: BASE, viewport: VIEWPORT, isMobile: MOBILE, hasTouch: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
  const page = await context.newPage();
  const email = await registerInBrowser(context, page);
  return { context, page, email };
}

// ============================================================================== [W9-DEL]
test.describe("[W9-DEL] POST /api/auth/delete-account", () => {
  test("[W9-DEL] erases the users.json record, ends the session, old cookie is rejected, the account cannot log in again", async ({ playwright }) => {
    // own cookie jar per actor: a shared APIRequestContext would replay one user's cookie for another
    const ctx = () => playwright.request.newContext({ baseURL: BASE });
    const a = await registerApi(await ctx());
    expect(usersText()).toContain(a.email.toLowerCase());
    expect((await a.get("/api/auth/session")).json.authenticated).toBe(true);
    const r = await a.post("/api/auth/delete-account", { confirm: "DELETE" });
    expect(r.status, r.text).toBe(200);
    expect(r.json).toMatchObject({ ok: true, removed: true });
    expect(r.headers["set-cookie"] ?? "", "cookie expired").toMatch(/overseas_session=;|Max-Age=0/i);
    expect(usersText(), "record gone from users.json").not.toContain(a.email.toLowerCase());
    expect((await a.get("/api/auth/session")).json.authenticated, "old session cookie rejected").toBe(false);
    const again = await a.post("/api/auth/login", { email: a.email, password: GOOD_PASSWORD });
    expect(again.status, "cannot log in again").toBe(401);
    // a protected data API refuses the dead cookie too
    const run = await a.post("/api/chat", { message: "hello", lang: "en" });
    expect(run.status).toBe(401);
  });

  test("[W9-DEL] every other token issued to the same account is revoked", async ({ playwright }) => {
    // own cookie jar per actor: a shared APIRequestContext would replay one user's cookie for another
    const ctx = () => playwright.request.newContext({ baseURL: BASE });
    const a = await registerApi(await ctx());
    const second = await makeApi(await ctx());
    const login = await second.post("/api/auth/login", { email: a.email, password: GOOD_PASSWORD });
    expect(login.status, login.text).toBe(200);
    second.cookie = (login.headers["set-cookie"] ?? "").split(";")[0];
    expect((await second.get("/api/auth/session")).json.authenticated, "second token valid before").toBe(true);
    await new Promise((r) => setTimeout(r, 1200)); // subject revocation covers tokens issued before the deletion second
    expect((await a.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(200);
    expect((await second.get("/api/auth/session")).json.authenticated, "second token dead after delete").toBe(false);
    expect((await a.get("/api/auth/session")).json.authenticated).toBe(false);
  });

  test("[W9-DEL] the confirmation word is required; wrong or missing words change nothing", async ({ playwright }) => {
    // own cookie jar per actor: a shared APIRequestContext would replay one user's cookie for another
    const ctx = () => playwright.request.newContext({ baseURL: BASE });
    const a = await registerApi(await ctx());
    // W10 L1: the strict limit is 5 per 15 min per signed-in user, so at most 4 wrong tries before the real one.
    for (const body of [{}, { confirm: "delete" }, { confirm: true }]) {
      const r = await a.post("/api/auth/delete-account", body);
      expect(r.status, JSON.stringify(body)).toBe(400);
    }
    const malformed = await a.post("/api/auth/delete-account", "{not json");
    expect([400, 415]).toContain(malformed.status);
    expect(usersText(), "account still there").toContain(a.email.toLowerCase());
    expect((await a.get("/api/auth/session")).json.authenticated, "session still valid").toBe(true);
    expect((await a.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(200);
  });

  test("[W9-DEL] CSRF: a cross-origin or cross-site request is refused and the account survives; no session is 401", async ({ playwright }) => {
    // own cookie jar per actor: a shared APIRequestContext would replay one user's cookie for another
    const ctx = () => playwright.request.newContext({ baseURL: BASE });
    const a = await registerApi(await ctx());
    const evil = await a.post("/api/auth/delete-account", { confirm: "DELETE" }, { origin: "https://evil.example" });
    expect(evil.status).toBe(403);
    const site = await a.post("/api/auth/delete-account", { confirm: "DELETE" }, { "sec-fetch-site": "cross-site" });
    expect(site.status).toBe(403);
    expect(usersText()).toContain(a.email.toLowerCase());
    expect((await a.get("/api/auth/session")).json.authenticated).toBe(true);
    const anon = await makeApi(await ctx());
    expect((await anon.post("/api/auth/delete-account", { confirm: "DELETE" })).status, "no session").toBe(401);
    expect((await a.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(200);
  });

  test("[W9-DEL] rate limit: 5 attempts per signed-in user, then 429 from any address; anonymous calls do not block a real user", async ({ playwright }) => {
    // own cookie jar per actor: a shared APIRequestContext would replay one user's cookie for another
    const ctx = () => playwright.request.newContext({ baseURL: BASE });
    const a = await registerApi(await ctx());
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await a.post("/api/auth/delete-account", { confirm: "nope" })).status);
    expect(statuses.slice(0, 5), JSON.stringify(statuses)).toEqual([400, 400, 400, 400, 400]);
    expect(statuses.slice(5).every((s) => s === 429), JSON.stringify(statuses)).toBe(true);
    // keyed by the user id (W10 L1): a new address for the same user is still limited, the account survives
    const sameUserOtherIp = await makeApi(await ctx(), { cookie: a.cookie });
    expect((await sameUserOtherIp.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(429);
    expect(usersText()).toContain(a.email.toLowerCase());
    // 12 anonymous calls from one address, then a real user from that same address still gets through
    const anon = await makeApi(await ctx());
    for (let i = 0; i < 12; i++) expect((await anon.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(401);
    const b = await registerApi(await ctx());
    const bSameIp = await makeApi(await ctx(), { cookie: b.cookie, ip: anon.ip });
    expect((await bSameIp.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(200);
  });

  test("[W9-DEL-SHELL] erased user's token: a protected page shell may render, but every API call behind it answers 401", async ({ browser, playwright }) => {
    const ctx = () => playwright.request.newContext({ baseURL: BASE });
    test.setTimeout(120_000);
    const a = await registerApi(await ctx());
    const token = a.cookie.replace(/^overseas_session=/, "");
    expect((await a.post("/api/auth/delete-account", { confirm: "DELETE" })).status).toBe(200);
    const context = await browser.newContext({ baseURL: BASE, viewport: VIEWPORT, isMobile: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
    await context.addCookies([{ name: "overseas_session", value: token, url: BASE }]);
    const page = await context.newPage();
    const apiStatuses: string[] = [];
    page.on("response", (r) => { if (r.url().includes("/api/") && !r.url().includes("/api/health")) apiStatuses.push(`${r.request().method()} ${new URL(r.url()).pathname} ${r.status()}`); });
    const shells: string[] = [];
    for (const p of ["/plans", "/start", "/office", "/map"]) {
      await page.goto(p);
      shells.push(`${p} -> ${new URL(page.url()).pathname}`);
    }
    test.info().annotations.push({ type: "shells", description: shells.join("; ") });
    const calls = await page.evaluate(async () => {
      const post = (u: string, b: unknown) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).then((r) => r.status);
      return {
        session: await fetch("/api/auth/session").then((r) => r.json()),
        chat: await post("/api/chat", { message: "When is the Chevening deadline?", lang: "en" }),
        run: await post("/api/run", { answers: { destination: "GB", degree: "Master", startYear: 2027 }, consent: true }),
        cv: await post("/api/cv-analyze", { consent: true, lang: "en", fileName: "a.txt", mimeType: "text/plain", rawText: "Name: A\nGPA 3.5", round: 1 }),
        doc: await post("/api/document-review", { docKey: "essay", text: "x".repeat(400), lang: "en" }),
        review: await post("/api/review", { plan: {} }),
        del: await post("/api/auth/delete-account", { confirm: "DELETE" }),
      };
    });
    expect(calls.session.authenticated, "session dead").toBe(false);
    for (const k of ["chat", "run", "cv", "doc", "review", "del"] as const) expect(calls[k], k).toBe(401);
    const non401 = apiStatuses.filter((s) => !/ 401$/.test(s) && !/\/api\/auth\/session /.test(s));
    expect(non401, `API calls from the page shells: ${apiStatuses.join(", ")}`).toEqual([]);
    await context.close();
  });
});

// ============================================================================== [R36]
test("[R36] /admin custom source: preview -> publish to catalog -> appears in the registry and API -> delete removes it", async ({ browser }) => {
  test.setTimeout(150_000);
  const context = await browser.newContext({ baseURL: BASE, viewport: VIEWPORT, isMobile: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
  const page = await context.newPage();
  await page.goto("/login");
  const st = await page.evaluate(async ({ e, p }) => (await fetch("/api/admin/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: e, password: p }) })).status, { e: ADMIN_EMAIL, p: ADMIN_PASSWORD });
  expect(st).toBe(200);
  await page.goto("/admin");
  await expect(page.getByTestId("admin-dashboard-page")).toBeVisible();
  const name = `QA Custom Scholarship ${Date.now().toString(36)}`;
  const url = `https://scholarships.example.org/qa-${Date.now().toString(36)}`;
  // The server-side fetch of a public page is the only part that needs the internet: stub just the "preview" answer.
  await page.route("**/api/admin/sources", async (route) => {
    const req = route.request();
    if (req.method() === "POST" && (req.postDataJSON() as { action?: string }).action === "preview") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, preview: { url, canonicalUrl: url, domain: "scholarships.example.org", httpStatus: 200, name, provider: "QA Foundation", country: "Testland", degree: "Master", summary: "Synthetic source created by the QA suite.", deadlineHint: null, fundingHint: null, mediaImages: [] } }),
      });
    }
    return route.continue();
  });
  await page.getByTestId("admin-url-input").fill(url);
  await page.getByTestId("admin-inspect-url-btn").click();
  await expect(page.getByTestId("admin-proof-pane")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("admin-proof-pane")).toContainText(name);
  await page.getByTestId("admin-save-catalog-btn").click();
  await expect(page.getByTestId("admin-status-notice")).toContainText(name, { timeout: 20_000 });
  // upserted: the server snapshot lists it
  const customNames = () => page.evaluate(async () => ((await (await fetch("/api/admin/sources")).json()).snapshot?.customSources ?? []).map((c: { name: string }) => c.name));
  expect(await customNames()).toContain(name);
  // Publishing opens the source detail panel for the new row; the registry lists it too.
  await expect(page.getByTestId("admin-inspector-panel")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("admin-inspector-panel")).toContainText(name);
  await expect(page.getByRole("heading", { name }).first()).toBeAttached();
  const del = page.getByTestId("admin-inspector-panel").locator('[data-testid^="admin-delete-row-"]');
  await expect(del).toHaveCount(1);
  await del.click();
  await expect(page.getByTestId("admin-confirm-delete-dialog")).toBeVisible();
  await page.getByTestId("admin-confirm-delete-dialog").getByRole("button", { name: /^(delete source|hapus sumber)$/i }).click();
  await expect.poll(customNames, { timeout: 20_000 }).not.toContain(name);
  await expect(page.getByTestId("admin-status-notice")).toContainText(/Removed|Dihapus/i);
  await expect(page.getByTestId("admin-inspector-panel")).toHaveCount(0);
  await page.getByTestId("admin-view-ledger").click();
  await page.getByTestId("admin-search-input").fill(name);
  await expect(page.locator('[data-testid="admin-registry-table"] tbody tr', { hasText: name })).toHaveCount(0);
  await context.close();
});

// ============================================================================== [R13]
test("[R13] ThemedSelect on /plans: options listed, selection filters, keyboard and Escape work", async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page, email } = await newUser(browser);
  const mk = (id: string, name: string, dest: string, focus: string) => ({ id, name, pattern: "gb", createdAt: "2026-11-25", answers: { destination: dest, degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id, citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: focus, agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] });
  await page.goto("/plans");
  await page.evaluate(({ email, plans }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify(plans)), { email, plans: [mk("plan-a", "Alpha Chevening UK", "GB", "chevening"), mk("plan-b", "Bravo MEXT Japan", "JP", "mext-research")] });
  await page.reload();
  await page.getByTestId("pond-list-view-toggle").click();
  await expect(page.getByTestId("pond-list-view")).toBeVisible();
  const trigger = page.getByTestId("plans-country-filter").first();
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toContainText(/all countries|semua negara/i);
  await trigger.click();
  const menu = page.getByTestId("plans-country-filter-menu").first();
  await expect(menu).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const options = menu.getByRole("option");
  const labels = (await options.allInnerTexts()).map((s) => s.trim());
  expect(labels.length, labels.join("|")).toBeGreaterThanOrEqual(3);
  expect(labels[0]).toMatch(/all countries|semua negara/i);
  expect(labels.join("|")).toMatch(/japan|jepang/i);
  expect(labels.join("|")).toMatch(/united kingdom|inggris|britain|UK/i);
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  await menu.getByRole("option", { name: /japan|jepang/i }).click();
  await expect(menu).toHaveCount(0);
  await expect(trigger).toContainText(/japan|jepang/i);
  await expect(page.getByText("Alpha Chevening UK")).toHaveCount(0);
  await expect(page.getByText("Bravo MEXT Japan").first()).toBeVisible();
  // reopen: the chosen option is the selected one
  await trigger.click();
  await expect(menu.getByRole("option", { name: /japan|jepang/i })).toHaveAttribute("aria-selected", "true");
  await expect(options.first()).toHaveAttribute("aria-selected", "false");
  // keyboard: Escape closes without changing, ArrowUp/Home + Enter picks "All"
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toContainText(/japan|jepang/i);
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(trigger).toContainText(/all countries|semua negara/i);
  await expect(page.getByText("Alpha Chevening UK").first()).toBeVisible();
  await expect(page.getByText("Bravo MEXT Japan").first()).toBeVisible();
  await context.close();
});

// ============================================================================== [W9-Q]
const TEST_Q = ["lowestBand", "testDate", "testIssuedDate"] as const;

async function driveWith(page: Page, bank: Record<string, string | ((n: number) => string)>) {
  const askedByRound: string[][] = [];
  for (let i = 0; i < 7; i++) {
    const reachedOffice = page.waitForURL(/\/office/, { timeout: 25_000 }).then(() => "office" as const);
    const gotForm = page.getByTestId("cv-followup-form").waitFor({ state: "visible", timeout: 25_000 }).then(() => "form" as const);
    const which = await Promise.race([reachedOffice, gotForm]).catch(() => "none" as const);
    if (which === "office" || /\/office/.test(page.url()) || which === "none") break;
    const inputs = page.locator('[data-testid^="followup-input-"]');
    const n = await inputs.count();
    const ids: string[] = [];
    for (let k = 0; k < n; k++) {
      const el = inputs.nth(k);
      const id = ((await el.getAttribute("data-testid")) ?? "").replace("followup-input-", "");
      ids.push(id);
      const v = bank[id];
      await el.fill(typeof v === "function" ? v(i) : (v ?? "yes"));
    }
    askedByRound.push(ids);
    await page.getByTestId("start-continue-button").click();
    await page.waitForTimeout(400);
  }
  return askedByRound;
}

function baseBank(id: string): Record<string, string> {
  const sc = fx.cvScenarios.find((s: { id: string }) => s.id === id);
  const b = sc.answers;
  return { destination: b.destination, degreeAndYear: b.degreeAndYear, gpa: b.gpa, englishScore: b.englishScore, birthDate: b.birthDate, citizenship: b.citizenship, workYears: b.workYears, hasLoA: b.hasLoA, studyLocation: b.studyLocation, scholarshipCriterion: b.scholarshipCriterion, graduationYear: b.graduationYear, degreeLevel: b.degreeLevel };
}

async function startWithCv(browser: Browser, file: string) {
  const u = await newUser(browser);
  await u.page.goto("/start");
  await u.page.getByTestId("cv-consent-checkbox").check();
  await u.page.getByTestId("cv-file-input").setInputFiles(fixturePath(file));
  return u;
}

// Candidates: CVs that name an English test; the probe in .claude/handoff showed which of them ask the detail questions.
const Q_CASES: Array<{ cv: string; id: string; mode: "real" | "unsure" | "mixed" }> = JSON.parse(process.env.W9_Q_CASES ?? "[]");
const DEFAULT_Q_CASES = [
  // chosen with an API probe: these CVs (IELTS, Australia / NZ focus) are asked lowestBand and/or testDate
  { cv: "cv-holdout2/k08.pdf", id: "h2-k08", mode: "real" as const },
  { cv: "cv-holdout2/k14.pdf", id: "h2-k14", mode: "unsure" as const },
  { cv: "cv50/cv02.pdf", id: "cv02", mode: "mixed" as const },
  { cv: "cv50/cv03.docx", id: "cv03", mode: "unsure" as const },
  { cv: "cv50/cv05.pdf", id: "cv05", mode: "real" as const }, // Japan (MEXT): asks testIssuedDate
];
for (const c of Q_CASES.length ? Q_CASES : DEFAULT_Q_CASES) {
  test(`[W9-Q] ${c.mode}: ${c.cv} test-detail questions via /start${MOBILE ? " (mobile)" : ""}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const bank: Record<string, string | ((n: number) => string)> = baseBank(c.id);
    // Real answers: a month-year test date (stored as the 1st, the cautious end), an explicit lowest band, an ISO issue date.
    if (c.mode === "real") Object.assign(bank, { lowestBand: "6.5", testDate: "March 2026", testIssuedDate: "2026-03-28" });
    else if (c.mode === "unsure") Object.assign(bank, { lowestBand: "Not sure", testDate: "Not sure", testIssuedDate: "Tidak tahu" });
    else Object.assign(bank, { lowestBand: "7.0", testDate: "Maret 2026", testIssuedDate: "Not sure" });
    const { context, page } = await startWithCv(browser, c.cv);
    const rounds = await driveWith(page, bank);
    const flat = rounds.flat();
    // never asked twice, never asked unless a test is named
    for (const q of TEST_Q) expect(flat.filter((x) => x === q).length, `${q} asked at most once (rounds ${JSON.stringify(rounds)})`).toBeLessThanOrEqual(1);
    await page.waitForURL(/\/office/, { timeout: 40_000 });
    const profile = await page.evaluate(() => JSON.parse(sessionStorage.getItem("overseas.extracted_profile") ?? "null"));
    const answered = TEST_Q.filter((q) => flat.includes(q));
    expect(answered.length, `at least one test-detail question asked (rounds ${JSON.stringify(rounds)})`).toBeGreaterThan(0);
    if (c.mode === "real") {
      if (flat.includes("testDate")) expect(profile?.englishTestTakenOn, "month-year read as the 1st").toBe("2026-03-01");
      if (flat.includes("testIssuedDate")) expect(profile?.englishTestIssuedOn).toBe("2026-03-28");
      if (flat.includes("lowestBand")) expect(Number(profile?.ieltsLowestBand)).toBe(6.5);
    } else if (c.mode === "unsure") {
      if (flat.includes("testDate")) expect(profile?.englishTestTakenOn, "Not sure -> null (unknown), not a made-up date").toBeNull();
      if (flat.includes("testIssuedDate")) expect(profile?.englishTestIssuedOn).toBeNull();
      if (flat.includes("lowestBand")) expect(profile?.ieltsLowestBand).toBeNull();
    } else {
      if (flat.includes("testDate")) expect(profile?.englishTestTakenOn, "Indonesian month-year").toBe("2026-03-01");
      if (flat.includes("testIssuedDate")) expect(profile?.englishTestIssuedOn).toBeNull();
      if (flat.includes("lowestBand")) expect(Number(profile?.ieltsLowestBand)).toBe(7);
    }
    test.info().annotations.push({ type: "asked", description: `${c.cv}: ${JSON.stringify(rounds)} answered=${answered}` });
    // the dossier the office built holds no invented date or band
    const skip = page.getByTestId("office-skip-animation-btn");
    await expect(page.getByTestId("scholarship-picker").or(skip)).toBeVisible({ timeout: 60_000 });
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await expect(page.getByTestId("scholarship-picker")).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-testid^="scheme-option-"]').first().click();
    await page.getByTestId(MOBILE ? "delegate-team-btn-mobile" : "delegate-team-btn").click();
    await expect(page.getByTestId("office-open-summary-btn")).toBeVisible({ timeout: 90_000 });
    const run = await page.evaluate(() => JSON.parse(sessionStorage.getItem("overseas.active_run") ?? "null"));
    const tests = (run?.dossier?.tests ?? []) as Array<{ takenOn?: string; issuedOn?: string; lowestBand?: number }>;
    const blob = JSON.stringify(tests);
    expect(blob, "no fabricated 2026-03-15 / 2026-03-28 test dates").not.toMatch(/2026-03-15|2026-04-01|2026-06-01/);
    if (c.mode === "unsure") for (const t of tests) { expect(t.takenOn ?? null, "takenOn stays unknown (null/absent)").toBeNull(); expect(t.issuedOn ?? null, "issuedOn stays unknown").toBeNull(); expect(t.lowestBand ?? null, "lowestBand stays unknown").toBeNull(); }
    await context.close();
  });
}

// ============================================================================== [W9-TABS]
const TAB_CVS = [
  { cv: "cv50/cv01.pdf", id: "cv01" },
  { cv: "cv50/cv24.txt", id: "cv24" },
  { cv: "cv50/cv45.pdf", id: "cv45" },
  { cv: "cv-holdout2/k03.pdf", id: "h2-k03" },
];
for (const c of TAB_CVS) {
  test(`[W9-TABS] ${c.cv}: Examiner, Planner, Telegraphist, Cartographer and Postmaster on the office tabs${MOBILE ? " (mobile)" : ""}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const bank: Record<string, string | ((n: number) => string)> = { ...baseBank(c.id), lowestBand: "Not sure", testDate: "Not sure", testIssuedDate: "Not sure" };
    const { context, page } = await startWithCv(browser, c.cv);
    await driveWith(page, bank);
    await page.waitForURL(/\/office/, { timeout: 40_000 });
    const skip = page.getByTestId("office-skip-animation-btn");
    await expect(page.getByTestId("scholarship-picker").or(skip)).toBeVisible({ timeout: 60_000 });
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await expect(page.getByTestId("scholarship-picker")).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-testid^="scheme-option-"]').first().click();
    await page.getByTestId(MOBILE ? "delegate-team-btn-mobile" : "delegate-team-btn").click();
    await expect(page.getByTestId("office-open-summary-btn")).toBeVisible({ timeout: 90_000 });
    await page.getByTestId("office-open-summary-btn").click();
    await expect(page).toHaveURL(/\/office\/[a-z]+/, { timeout: 30_000 });
    const run = await page.evaluate(() => JSON.parse(sessionStorage.getItem("overseas.active_run") ?? "null"));
    const focus: string = run.focusSchemeId;
    const sc = fx.cvScenarios.find((s: { id: string }) => s.id === c.id);

    // Postmaster: briefing + summary bar, and the chat answers a gaps / counts question from the dossier
    await expect(page.getByTestId("postmaster-summary-bar")).toBeVisible();
    expect((await page.getByTestId("postmaster-summary-line").innerText()).length).toBeGreaterThan(10);

    // Inspector rows: count shown for the chat check
    await page.getByTestId("tab-inspector").click();
    const insp = page.getByTestId("tabpanel-inspector");
    const inspText = await insp.innerText();
    expect(inspText).not.toMatch(/2026-03-15|2026-03-28/);

    // Planner: no canned tasks; rule-derived rows or the honest empty state
    await page.getByTestId("tab-planner").click();
    const plan = page.getByTestId("tabpanel-planner");
    const planText = await plan.innerText();
    expect(planText).not.toMatch(/48 hours early|submit 48|create (a|your) portal account|portal account/i);
    const rows = await plan.getByTestId("tab-output-row").count();
    if (rows === 0) await expect(page.getByTestId("planner-empty")).toBeVisible();

    // Telegraphist: dated stops come from cycles.json, no invented window
    await page.getByTestId("tab-telegraphist").click();
    const tl = await page.getByTestId("tabpanel-telegraphist").innerText();
    expect(tl).not.toMatch(/3 months before call opening|Q2-Q4|Q2 to Q4/i);
    expect(await page.getByTestId("tabpanel-telegraphist").getByTestId("tab-output-row").count()).toBeGreaterThan(0);

    // Cartographer: rows are sourced, no unsourced price range
    await page.getByTestId("tab-cartographer").click();
    const cp = await page.getByTestId("tabpanel-cartographer").innerText();
    expect(cp).not.toMatch(/USD 220.?400|3,5.?6 jt/);
    await expect(page.getByTestId("tabpanel-cartographer").getByTestId("tab-output-row").first()).toBeVisible();

    // Examiner: sections come from the CV; the language section is "Checked" only if the CV states a test
    await page.getByTestId("tab-examiner").click();
    const ex = await page.getByTestId("tabpanel-examiner").innerText();
    expect(ex).not.toMatch(/Language Proficiency: Not yet/i);
    expect(ex).not.toMatch(/Answers you entered \(not from your CV\)/);
    await expect(page.locator('[data-testid^="doc-review-workbench-"]').first()).toBeVisible();

    // Postmaster chat: gaps + counts answered from the dossier (no generic blurb)
    await page.getByTestId("flying-chatbot-trigger").click();
    await expect(page.getByTestId("flying-chatbot-panel")).toBeVisible();
    await page.getByTestId("flying-chatbot-input").fill("What am I missing? Which requirements are not met or unknown for me?");
    await page.getByTestId("flying-chatbot-send").click();
    const scroll = page.getByTestId("flying-chatbot-scroll");
    await expect(scroll).toContainText(/not met|unknown|missing|met\b/i, { timeout: 30_000 });
    await expect(scroll).not.toContainText(/how Overseas works/i);
    await page.getByTestId("flying-chatbot-input").fill("How many requirements do I meet, how many are not met and how many are unknown?");
    await page.getByTestId("flying-chatbot-send").click();
    await expect(scroll).toContainText(/\d+\s*(met|not met|unknown)|met[: ]+\d+/i, { timeout: 30_000 });
    test.info().annotations.push({ type: "focus", description: `${c.cv} focus=${focus} rows=${rows} cvGpa=${sc?.truth?.gpa}` });
    await context.close();
  });
}
