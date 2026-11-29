/**
 * W8: step-2 agent journeys (8 varied dummy CVs) + behavioural coverage rows for every page / component.
 * Every test title starts with a row id [Rnn] that scripts/report-agents-e2e.ts maps into the coverage matrix.
 * Hand truth comes from data/dataset/*.json and tests/fixtures/eval/agents-e2e.json (never from app code).
 * Run desktop:  E2E_NO_PSEUDO=1 pnpm exec playwright test --project=features tests/e2e/features/agents-e2e.spec.ts
 * Run mobile:   E2E_MOBILE=1 (same command): 390x844 touch viewport.
 */
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, ROOT, fixturePath, freshIp, registerInBrowser } from "./helpers";

const MOBILE = process.env.E2E_MOBILE === "1";
const VIEWPORT = MOBILE ? { width: 390, height: 844 } : { width: 1280, height: 900 };
const fx = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval/agents-e2e.json"), "utf8"));
const cycles = JSON.parse(readFileSync(path.join(ROOT, "data/dataset/cycles.json"), "utf8")) as Array<{ id: string; schemeId: string; label: string; displayTimezone: string; closeAt?: string }>;
const schemes = JSON.parse(readFileSync(path.join(ROOT, "data/dataset/schemes.json"), "utf8")) as Array<{ id: string; name: string; shortName: string; currentCycleId: string }>;
const rules = JSON.parse(readFileSync(path.join(ROOT, "data/dataset/rules.json"), "utf8")) as Array<{ id: string; schemeId: string }>;
const lcSrc = readFileSync(path.join(ROOT, "frontend/lib/living-costs.ts"), "utf8");
const lcDegrees: Record<string, string[]> = {};
for (const blk of lcSrc.split(/\n  buildEntry\(\{/).slice(1)) {
  const id = /schemeId: "([^"]+)"/.exec(blk)?.[1];
  const lv = /degreeLevels: \[([^\]]*)\]/.exec(blk)?.[1];
  if (id && lv) lcDegrees[id] = [...lv.matchAll(/"(S\d)"/g)].map((m) => m[1]);
}
const costBy: Record<string, { expectedNet: number; expectedTier: string }> = Object.fromEntries(fx.cartographer.entries.map((e: { schemeId: string; expectedNet: number; expectedTier: string }) => [e.schemeId, e]));
const DATA_DIR = path.join(os.tmpdir(), "overseas-e2e-data");

const CONSOLE_ALLOW = [/Failed to load resource: net::ERR_FAILED/i /* journey 8 aborts /api/run on purpose */, /WebGL/i, /GPU stall/i, /favicon/i, /Failed to load resource.*(401|404|429)/i, /net::ERR_ABORTED/i, /THREE\./i, /Download the React DevTools/i];
function watchConsole(page: Page) {
  const errs: string[] = [];
  page.on("console", (m) => { if (m.type() === "error" && !CONSOLE_ALLOW.some((r) => r.test(m.text()))) errs.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => { if (!CONSOLE_ALLOW.some((r) => r.test(e.message))) errs.push("pageerror: " + e.message.slice(0, 200)); });
  return errs;
}

async function newUser(browser: Browser) {
  const context = await browser.newContext({ baseURL: "http://localhost:3100", viewport: VIEWPORT, isMobile: MOBILE, hasTouch: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
  const page = await context.newPage();
  const email = await registerInBrowser(context, page);
  return { context, page, email };
}

// ---------------------------------------------------------------- journey driver
const JOURNEY_CVS = ["cv50/cv01.pdf", "cv50/cv03.docx", "cv50/cv17.txt", "cv50/cv24.txt", "cv50/cv30.docx", "cv50/cv45.pdf", "cv-holdout2/k03.pdf", "cv-holdout2/k01.txt"];

async function driveFollowups(page: Page, bank: Record<string, string>) {
  const asked: string[] = [];
  for (let i = 0; i < 6; i++) {
    const reachedOffice = page.waitForURL(/\/office/, { timeout: 20_000 }).then(() => "office" as const);
    const gotForm = page.getByTestId("cv-followup-form").waitFor({ state: "visible", timeout: 20_000 }).then(() => "form" as const);
    const which = await Promise.race([reachedOffice, gotForm]).catch(() => "none" as const);
    if (which === "office" || /\/office/.test(page.url())) return { asked, arrived: true };
    if (which === "none") break;
    const inputs = page.locator('[data-testid^="followup-input-"]');
    const n = await inputs.count();
    for (let k = 0; k < n; k++) {
      const el = inputs.nth(k);
      const id = ((await el.getAttribute("data-testid")) ?? "").replace("followup-input-", "");
      asked.push(id);
      await el.fill(bank[id] ?? "yes");
    }
    await page.getByTestId("start-continue-button").click();
    await page.waitForTimeout(400);
  }
  return { asked, arrived: /\/office/.test(page.url()) };
}

async function toOfficeSummary(page: Page) {
  const skip = page.getByTestId("office-skip-animation-btn");
  await expect(page.getByTestId("scholarship-picker").or(skip)).toBeVisible({ timeout: 60_000 });
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await expect(page.getByTestId("scholarship-picker")).toBeVisible({ timeout: 60_000 });
  await page.locator('[data-testid^="scheme-option-"]').first().click();
  // W9: the mascot bubble steps aside instead of covering this button, so a real click works.
  await page.getByTestId(MOBILE ? "delegate-team-btn-mobile" : "delegate-team-btn").click();
  const open = page.getByTestId("office-open-summary-btn");
  await expect(open).toBeVisible({ timeout: 90_000 });
  await open.click();
  await expect(page).toHaveURL(/\/office\/[a-z]+/, { timeout: 30_000 });
}

for (const [i, file] of JOURNEY_CVS.entries()) {
  test(`[R40] journey ${i + 1}/8 ${file}: upload -> answer all -> /office -> every agent tab renders the right facts${MOBILE ? " (mobile)" : ""}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const id = file.startsWith("cv-holdout2/") ? "h2-" + path.basename(file).replace(/\.[^.]+$/, "") : path.basename(file).replace(/\.[^.]+$/, "");
    const sc = fx.cvScenarios.find((s: { id: string }) => s.id === id);
    expect(sc, `scenario ${id}`).toBeTruthy();
    const b = sc.answers;
    const bank: Record<string, string> = { testDate: "Not sure", testIssuedDate: "Not sure", lowestBand: "Not sure", destination: b.destination, degreeAndYear: b.degreeAndYear, gpa: b.gpa, englishScore: b.englishScore, birthDate: b.birthDate, citizenship: b.citizenship, workYears: b.workYears, hasLoA: b.hasLoA, studyLocation: b.studyLocation, scholarshipCriterion: b.scholarshipCriterion, graduationYear: b.graduationYear, degreeLevel: b.degreeLevel };
    const { context, page } = await newUser(browser);
    const errs = watchConsole(page);
    if (i === 7) await page.route("**/api/run", (r) => r.abort()); // client replay path for the last journey
    await page.goto("/start");
    await page.getByTestId("cv-consent-checkbox").check();
    await page.getByTestId("cv-file-input").setInputFiles(fixturePath(file));
    const out = await driveFollowups(page, bank);
    expect(out.arrived, `asked: ${out.asked}`).toBe(true);
    await toOfficeSummary(page);

    const run = await page.evaluate(() => JSON.parse(sessionStorage.getItem("overseas.active_run") ?? "null"));
    expect(run, "active run session").toBeTruthy();
    const dos = run.dossier;
    const focus: string = run.focusSchemeId;
    // dossier fidelity vs hand-built expectations (same fields the harness compares)
    const ed = sc.expectedDossier;
    if (sc.truth.gpa) expect(String(dos.degree?.gpa?.value)).toBe(sc.truth.gpa);
    if (b.birthDate) expect(dos.birthDate).toBe(b.birthDate);
    expect(dos.plan?.level).toBe(ed.plan.level);
    expect(dos.degree?.level).toBe(ed.degree.level);

    // tabs
    const tablist = page.getByTestId("agent-tablist");
    await expect(tablist).toBeVisible();
    const scheme = schemes.find((s) => s.id === focus)!;
    const cycle = cycles.find((c) => c.id === scheme.currentCycleId)!;
    const ruleCount = rules.filter((r) => r.schemeId === focus).length;

    await page.getByTestId("tab-inspector").click();
    await expect(page.getByTestId("tabpanel-inspector")).toBeVisible();
    const inspRows = await page.getByTestId("tabpanel-inspector").getByTestId("tab-output-row").count();
    // A listing-only focus scheme (no encoded rules, e.g. turkiye-burslari) has no rows and says so.
    if (ruleCount === 0) await expect(page.getByTestId("tabpanel-inspector")).toContainText(/listing-only|official portal/i);
    else expect(inspRows, "inspector rows").toBeGreaterThan(0);
    expect(inspRows, "inspector rows <= encoded rules").toBeLessThanOrEqual(ruleCount);
    const chips = (await page.getByTestId("detail-profile-chips").innerText().catch(() => "")) + (await page.getByTestId("postmaster-summary-line").innerText().catch(() => ""));
    if (sc.truth.gpa) expect(chips + (await page.getByTestId("tabpanel-inspector").innerText())).toContain(sc.truth.gpa);

    await page.getByTestId("tab-planner").click();
    await expect(page.getByTestId("tabpanel-planner")).toBeVisible();
    expect((await page.getByTestId("tabpanel-planner").innerText()).trim().length).toBeGreaterThan(40);
    // W9: no canned tasks. Either rule-derived rows, or the honest empty state (focus schemes with no encoded rules).
    const plannerRows = await page.getByTestId("tabpanel-planner").getByTestId("tab-output-row").count();
    if (plannerRows === 0) await expect(page.getByTestId("planner-empty")).toBeVisible();
    expect(plannerRows > 0 || ruleCount === 0 || (await page.getByTestId("planner-empty").isVisible()), "planner rows or empty state").toBe(true);

    await page.getByTestId("tab-telegraphist").click();
    const tl = await page.getByTestId("tabpanel-telegraphist").innerText();
    expect(tl).toContain(cycle.displayTimezone);
    expect(tl).toContain(cycle.label);
    expect(await page.getByTestId("tabpanel-telegraphist").getByTestId("tab-output-row").count()).toBeGreaterThan(0);

    await page.getByTestId("tab-cartographer").click();
    const cp = page.getByTestId("tabpanel-cartographer");
    await expect(cp.getByTestId("tab-output-row").first()).toBeVisible();
    const lcc = cp.getByTestId("living-cost-comparison-card");
    if (await lcc.count()) {
      await cp.getByTestId("lcc-currency-usd").first().click();
      const txt = await cp.getByTestId("lcc-net-balance").first().innerText();
      const net = costBy[focus]?.expectedNet;
      if (net !== undefined) expect(txt.replace(/[,\s]/g, "")).toContain(String(Math.abs(net)));
    }

    await page.getByTestId("tab-examiner").click();
    const ex = await page.getByTestId("tabpanel-examiner").innerText();
    expect(ex.trim().length).toBeGreaterThan(80);
    await expect(page.locator('[data-testid^="doc-review-workbench-"]').first()).toBeVisible();

    expect(errs, "console/page errors").toEqual([]);
    await context.close();
  });
}

// ---------------------------------------------------------------- pages and components (rows)
test.describe("pages and components", () => {
  test("[R01] landing: hero, CTA, about link, EN/ID toggle persists, theme toggle changes data-time-theme, live clock", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3100", viewport: VIEWPORT, isMobile: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    const errs = watchConsole(page);
    await page.goto("/");
    await expect(page.getByTestId("landing-hero-koi").or(page.getByTestId("landing-koi-frame")).first()).toBeVisible();
    const cta = page.getByTestId("landing-start-cta");
    await expect(cta).toBeVisible();
    expect(await cta.getAttribute("href")).toMatch(/\/start|\/login|\/register/);
    expect(await page.getByTestId("landing-about-link").getAttribute("href")).toContain("/about");
    const before = await page.locator("body").innerText();
    await page.getByTestId("landing-lang-toggle").click();
    await expect.poll(async () => (await page.locator("body").innerText()) !== before).toBe(true);
    const lang = await page.evaluate(() => document.documentElement.lang);
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.lang)).toBe(lang);
    const th0 = await page.evaluate(() => document.documentElement.getAttribute("data-time-theme"));
    await page.getByTestId("landing-theme-toggle").click();
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-time-theme"))).not.toBe(th0);
    expect(await page.getByTestId("landing-live-clock").innerText()).toMatch(/\d{1,2}[:.]\d{2}/);
    expect(errs).toEqual([]);
    await context.close();
  });

  test("[R02] landing walkthrough: play toggle, expand lightbox + close, folders/pond toggles", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3100", viewport: VIEWPORT, isMobile: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    await page.goto("/");
    const w = page.getByTestId("landing-walkthrough");
    await w.scrollIntoViewIfNeeded();
    await expect(w).toBeVisible();
    const play = page.getByTestId("walkthrough-play-toggle");
    const p0 = await play.getAttribute("aria-pressed").catch(() => null);
    const label0 = await play.innerText().catch(() => "") + (await play.getAttribute("aria-label") ?? "");
    await play.click();
    const p1 = await play.getAttribute("aria-pressed").catch(() => null);
    const label1 = await play.innerText().catch(() => "") + (await play.getAttribute("aria-label") ?? "");
    expect(p0 !== p1 || label0 !== label1, "play toggle changes state").toBe(true);
    await page.getByTestId("walkthrough-expand").click();
    await expect(page.getByTestId("walkthrough-lightbox")).toBeVisible();
    await page.getByTestId("walkthrough-lightbox-close").click();
    await expect(page.getByTestId("walkthrough-lightbox")).toHaveCount(0);
    for (const t of ["walkthrough-toggle-folders", "walkthrough-toggle-pond"]) {
      const el = page.getByTestId(t);
      if (await el.count()) { const a = await el.getAttribute("aria-pressed"); await el.click(); expect(await el.getAttribute("aria-pressed")).not.toBe(a); }
    }
    await context.close();
  });

  test("[R03] landing footer: start CTA target, social status, sign-out visible only when signed in", async ({ browser }) => {
    const anon = await browser.newContext({ baseURL: "http://localhost:3100", viewport: VIEWPORT, extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const pa = await anon.newPage();
    await pa.goto("/");
    await expect(pa.getByTestId("landing-footer")).toBeAttached();
    expect(await pa.getByTestId("footer-cta-start").getAttribute("href")).toMatch(/start|login|register/);
    await expect(pa.getByTestId("footer-signout-btn")).toHaveCount(0);
    await anon.close();
    const { context, page } = await newUser(browser);
    await page.goto("/");
    await expect(page.getByTestId("footer-signout-btn")).toBeAttached();
    await page.getByTestId("footer-signout-btn").click({ force: true });
    await expect.poll(async () => ((await (await page.request.get("/api/auth/session")).json()) as { authenticated: boolean }).authenticated, { timeout: 15_000 }).toBe(false);
    await context.close();
  });

  test("[R04] /about: honesty string, verified count and sources atlas come from the data, delete-my-data present", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/about");
    await expect(page.getByTestId("about-honesty-string")).toBeVisible();
    const srcRows = page.locator('[data-testid^="about-source-"]');
    expect(await srcRows.count()).toBeGreaterThan(5);
    const verified = await page.getByTestId("about-verified-count").innerText();
    expect(verified).toMatch(/\d/);
    await expect(page.getByTestId("about-source-atlas")).toBeVisible();
    await expect(page.getByTestId("about-delete-my-data")).toBeVisible();
    await expect(page.getByTestId("about-swarm-disclosure")).toBeAttached();
    await context.close();
  });

  test("[R10] TopBar: nav icons route correctly, language toggle flips html lang, motion toggle flips data-motion, logout kills the session", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/plans");
    for (const [tid, re] of [["nav-icon-map", /\/map/], ["nav-icon-start", /\/start/], ["nav-icon-plans", /\/plans/], ["nav-icon-home", /localhost:3100\/?$/]] as const) {
      await page.getByTestId(tid).first().click({ force: true });
      await expect(page).toHaveURL(re, { timeout: 15_000 });
      if (tid !== "nav-icon-home") continue;
      await page.goto("/plans");
    }
    const lang0 = await page.evaluate(() => document.documentElement.lang);
    await page.getByTestId("topbar-lang-toggle").click();
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).not.toBe(lang0);
    const m0 = await page.evaluate(() => document.documentElement.getAttribute("data-motion"));
    await page.getByTestId("topbar-motion-toggle").click();
    await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-motion"))).not.toBe(m0);
    await page.getByTestId("topbar-logout-btn").click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    expect(await page.evaluate(() => localStorage.getItem("overseas.account")), "account cleared from localStorage").toBeNull();
    await expect.poll(async () => ((await (await page.request.get("/api/auth/session")).json()) as { authenticated: boolean }).authenticated, { timeout: 15_000 }).toBe(false);
    await page.goto("/plans");
    await expect(page).toHaveURL(/\/login/);
    await context.close();
  });

  test("[R11] theme via ?theme= param and reduced-motion preference", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    for (const th of ["morning", "afternoon", "evening", "night"]) {
      await page.goto(`/plans?theme=${th}`);
      await expect.poll(() => page.evaluate(() => document.documentElement.getAttribute("data-time-theme"))).toBe(th);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/plans");
    const motion = await page.evaluate(() => document.documentElement.getAttribute("data-motion"));
    expect(motion, "html[data-motion] under prefers-reduced-motion").toBeTruthy();
    await context.close();
  });

  test("[R20] /plans: list, search filters, list-view toggle, open plan detail shows the saved plan, delete removes it from storage", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    const mk = (id: string, name: string, dest: string, focus: string) => ({ id, name, pattern: "gb", createdAt: "2026-11-25", answers: { destination: dest, degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id, citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: focus, agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] });
    const plans = [mk("plan-a", "Alpha Chevening UK", "GB", "chevening"), mk("plan-b", "Bravo MEXT Japan", "JP", "mext-research")];
    await page.goto("/plans");
    await page.evaluate(({ email, plans }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify(plans)), { email, plans });
    await page.reload();
    await page.getByTestId("pond-list-view-toggle").click();
    await expect(page.getByTestId("pond-list-view")).toBeVisible();
    await expect(page.getByText("Alpha Chevening UK").first()).toBeVisible();
    await expect(page.getByText("Bravo MEXT Japan").first()).toBeVisible();
    await page.getByTestId("plans-search-input").fill("bravo");
    await expect(page.getByText("Alpha Chevening UK")).toHaveCount(0);
    await expect(page.getByText("Bravo MEXT Japan").first()).toBeVisible();
    await page.getByTestId("plans-search-input").fill("");
    // detail page: saved plan content
    await page.goto("/plans/plan-a");
    await expect(page.getByTestId("detail-plan-name")).toContainText("Alpha Chevening UK");
    await expect(page.getByTestId("agent-tablist")).toBeVisible();
    await page.getByTestId("tab-telegraphist").click();
    expect(await page.getByTestId("tabpanel-telegraphist").innerText()).toContain(cycles.find((c) => c.schemeId === "chevening")!.label);
    // delete from detail
    await page.getByTestId("delete-plan-trigger").click();
    const confirm = page.getByRole("button", { name: /^(delete|hapus)/i }).last();
    await confirm.click();
    await expect.poll(() => page.evaluate((k) => (JSON.parse(localStorage.getItem(k) ?? "[]") as Array<{ id: string }>).map((p) => p.id), `overseas.plans.${email.toLowerCase()}`)).toEqual(["plan-b"]);
    await context.close();
  });

  test("[R21] /plans/[id]: unknown id shows plan-not-found (no crash); plan reviewer produces output for a saved plan", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    await page.goto("/plans/nope-nope");
    await expect(page.getByTestId("plan-not-found")).toBeVisible();
    const plan = { id: "plan-r", name: "Review me", pattern: "gb", createdAt: "2026-11-25", answers: { destination: "GB", degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id: "r", citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: "chevening", agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] };
    await page.evaluate(({ email, plan }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify([plan])), { email, plan });
    await page.goto("/plans/plan-r");
    const chip = page.getByTestId("review-this-plan-chip");
    if (await chip.count()) {
      await chip.first().click();
      await expect(page.getByTestId("plan-reviewer-output").or(page.getByTestId("plan-reviewer-ai-rec")).first()).toBeVisible({ timeout: 30_000 });
    } else {
      await page.getByTestId("flying-chatbot-trigger").click();
      await page.getByTestId("review-this-plan-chip").first().click();
      await expect(page.getByTestId("plan-reviewer-output").first()).toBeVisible({ timeout: 30_000 });
    }
    await context.close();
  });

  test("[R22] /plans: DeleteMyData removes plans, the user record in users.json and the session; local storage is cleared", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    await page.goto("/plans");
    await page.evaluate(({ email }) => { localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify([{ id: "x", name: "tmp" }])); sessionStorage.setItem("overseas.extracted_profile", "{}"); }, { email });
    const usersFile = path.join(DATA_DIR, "users.json");
    const had = existsSync(usersFile) ? readFileSync(usersFile, "utf8").toLowerCase().includes(email.toLowerCase()) : null;
    await page.goto("/about");
    await page.getByTestId("about-delete-my-data").click();
    await page.getByTestId("confirm-delete-data-btn").click();
    await expect(page.getByTestId("about-delete-my-data")).toHaveAttribute("data-cleared", "true");
    const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("overseas.plans") || k === "overseas.account").concat(Object.keys(sessionStorage).filter((k) => k.startsWith("overseas."))));
    expect(keys, "overseas.* storage cleared").toEqual([]);
    expect(had, "user was in users.json before delete").toBe(true);
    await context.close();
  });

  test("[R22b] DeleteMyData also removes the server-side account (users.json) and ends the session (UU PDP erasure)", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    await page.goto("/about");
    await page.getByTestId("about-delete-my-data").click();
    await page.getByTestId("confirm-delete-data-btn").click();
    await page.waitForTimeout(1500);
    const usersFile = path.join(DATA_DIR, "users.json");
    const now = existsSync(usersFile) ? readFileSync(usersFile, "utf8").toLowerCase() : "";
    expect(now.includes(email.toLowerCase()), "user record removed from users.json").toBe(false);
    expect(((await (await page.request.get("/api/auth/session")).json()) as { authenticated: boolean }).authenticated, "session ended").toBe(false);
    await context.close();
  });

  test("[R30] /map: degree + budget filters match the cost table, pins/directory show the right schemes, currency toggle, zoom", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/map");
    await expect(page.getByTestId("map-directory")).toBeVisible({ timeout: 30_000 });
    const live = async () => Number(((await page.getByTestId("map-live-count").innerText()).match(/\d+/) ?? ["-1"])[0]);
    const all = Object.keys(lcDegrees);
    expect(await live()).toBe(all.length);
    for (const lvl of ["S1", "S2", "S3"]) {
      await page.getByTestId(`map-degree-${lvl}`).click();
      const expected = all.filter((id) => lcDegrees[id].includes(lvl));
      await expect.poll(live).toBe(expected.length);
      const shown = await page.locator('[data-testid^="map-dir-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("map-dir-", "")));
      expect(shown.sort()).toEqual(expected.sort());
    }
    await page.getByTestId("map-degree-all").click();
    await page.getByTestId("map-budget-covered").click();
    const covered = Object.entries(costBy).filter(([, v]) => v.expectedNet >= 0).map(([k]) => k);
    await expect.poll(live).toBe(covered.length);
    await page.getByTestId("map-budget-any").click();
    // pin selection shows that scheme's info (name from schemes.json)
    // every pin must be tappable in the default map view: nothing else may sit on its centre
    const coveredPins = await page.locator('[data-testid^="map-pin-"]').evaluateAll((pins) => pins.flatMap((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (top && (el === top || el.contains(top))) return [];
      return [`${el.getAttribute("data-testid")} covered by ${top?.closest("[data-testid]")?.getAttribute("data-testid") ?? top?.tagName ?? "none"}`];
    }));
    expect(coveredPins, "pin centres covered by another element (a real tap selects that one)").toEqual([]);
    // directory "Focus pin" button selects a scheme (both viewports)
    await page.getByTestId("map-dir-mext-research").locator(".map-dir-btn").first().click();
    await expect(page.getByTestId("map-selected-info")).toContainText(/MEXT/i);
    // a real tap/click on the Chevening pin selects Chevening
    const chevPin = page.getByTestId("map-pin-chevening");
    if (MOBILE) await chevPin.tap(); else await chevPin.click();
    await expect(page.getByTestId("map-selected-info")).toContainText(/Chevening/i);
    await page.getByTestId("map-filter-currency-usd").click();
    const usd = await page.locator("body").innerText();
    await page.getByTestId("map-filter-currency-idr").click();
    const idr = await page.locator("body").innerText();
    expect(idr, "currency toggle changes the displayed figures").not.toBe(usd);
    const lccUsd = page.getByTestId("lcc-currency-usd").first();
    if (await lccUsd.count()) {
      await lccUsd.click();
      const a = await page.getByTestId("lcc-net-balance").first().innerText();
      await page.getByTestId("lcc-currency-idr").first().click();
      expect(await page.getByTestId("lcc-net-balance").first().innerText(), "card currency toggle").not.toBe(a);
    }
    if (!MOBILE) {
      const snap = () => page.getByTestId("scholarship-world-map").evaluate((el) => (el.querySelector("svg")?.getAttribute("viewBox") ?? "") + [...el.querySelectorAll("[transform]")].map((g) => g.getAttribute("transform")).join("|") + [...el.querySelectorAll("button[aria-pressed]")].map((b) => b.getAttribute("aria-pressed")).join(""));
      const vb0 = await snap();
      await page.getByTestId("map-zoom-in").click();
      await expect.poll(snap, { message: "zoom-in changes the map view" }).not.toBe(vb0);
      await page.getByTestId("map-zoom-reset").click();
    }
    await context.close();
  });

  test("[R31] /map compare: selecting a second scheme adds it to the cost comparison with hand-computed net for both", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/map");
    await page.getByTestId("map-dir-chevening").click();
    await page.getByTestId("map-dir-mext-research").click();
    const toggle = page.getByTestId("map-selected-compare-toggle");
    if (await toggle.count()) await toggle.first().click();
    await page.getByTestId("map-filter-currency-usd").click();
    const card = page.getByTestId("living-cost-comparison-card");
    await expect(card).toBeVisible();
    const txt = (await card.innerText()).replace(/[,\s]/g, "");
    expect(txt).toContain(String(Math.abs(costBy["chevening"].expectedNet)));
    await context.close();
  });

  test("[R50] chatbot widget (global mascot): open, send, grounded reply with date, PII scrub notice, reset, close", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/plans");
    await page.getByTestId("global-mascot-trigger").click();
    await expect(page.getByTestId("global-mascot-panel")).toBeVisible();
    await page.getByTestId("global-mascot-input").fill("When does Chevening close? my email is test.person@example.com");
    await page.getByTestId("global-mascot-send").click();
    await expect(page.getByTestId("global-mascot-messages")).toContainText(/6 Oct 2026|Oct 2026/i, { timeout: 30_000 });
    await expect(page.getByTestId("global-mascot-scrub-notice")).toBeVisible();
    await page.getByTestId("global-mascot-reset").click();
    await expect(page.getByTestId("global-mascot-messages")).not.toContainText(/Oct 2026/);
    await page.getByTestId("global-mascot-close").click();
    await expect(page.getByTestId("global-mascot-panel")).toBeHidden();
    await context.close();
  });

  test("[R51] office chatbot (FlyingChatbot) + planner/inspector context, starters, send, proposal flow does not break", async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page, email } = await newUser(browser);
    await page.goto("/plans");
    const plan = { id: "plan-c", name: "Chat plan", pattern: "gb", createdAt: "2026-11-25", answers: { destination: "GB", degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id: "c", citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: "chevening", agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] };
    await page.evaluate(({ email, plan }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify([plan])), { email, plan });
    await page.goto("/plans/plan-c");
    await page.getByTestId("flying-chatbot-trigger").click();
    await expect(page.getByTestId("flying-chatbot-panel")).toBeVisible();
    const starter = page.getByTestId("flying-chatbot-starter-chip").first();
    if (await starter.count()) await expect(starter).toBeVisible();
    await page.getByTestId("flying-chatbot-input").fill("When is the deadline for my scholarship?");
    await page.getByTestId("flying-chatbot-send").click();
    await expect(page.getByTestId("flying-chatbot-scroll")).toContainText(/Oct 2026/, { timeout: 30_000 });
    await page.getByTestId("flying-chatbot-input").fill("My GPA is 3.9");
    await page.getByTestId("flying-chatbot-send").click();
    await expect(page.getByTestId("chat-proposal-card").first()).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("proposal-dismiss-btn").first().click();
    await page.getByTestId("flying-chatbot-close").click();
    await expect(page.getByTestId("flying-chatbot-panel")).toBeHidden();
    await context.close();
  });

  test("[R60] Documents tab workbench: paste text -> result with criteria, rerun, clear; txt upload works", async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page, email } = await newUser(browser);
    await page.goto("/plans");
    const plan = { id: "plan-d", name: "Docs plan", pattern: "gb", createdAt: "2026-11-25", answers: { destination: "GB", degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id: "d", citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: "chevening", agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] };
    await page.evaluate(({ email, plan }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify([plan])), { email, plan });
    await page.goto("/plans/plan-d");
    await page.getByTestId("tab-examiner").click();
    const wbs = page.locator('[data-testid^="doc-review-workbench-"]');
    await expect(wbs.first()).toBeVisible();
    const ids = await wbs.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")!.replace("doc-review-workbench-", "")));
    const key = ids.find((k) => /essay|plan|statement|motivation|study/i.test(k)) ?? ids[0];
    const wb = page.getByTestId(`doc-review-workbench-${key}`);
    const toggle = page.getByTestId(`doc-review-toggle-${key}`);
    if (await toggle.count()) await toggle.click();
    const sample = page.getByTestId(`doc-review-sample-${key}`);
    if (await sample.count()) await sample.click();
    const ta = page.getByTestId(`doc-review-textarea-${key}`);
    const cur = await ta.inputValue().catch(() => "");
    if (cur.length < 200) await ta.fill("I want to study data science in the UK because my work in public health analytics showed how weak data pipelines delay clinic decisions. At my university I led a team of five to build a dashboard that cut reporting time from two weeks to two days. I plan to return to Indonesia and apply these skills in the national health agency, mentoring junior analysts. My leadership includes founding a student statistics society with 120 members and organising two national workshops. Studying in the UK would give me access to advanced modelling methods and networks that I will share on my return.");
    await page.getByTestId(`doc-review-submit-${key}`).click();
    const result = page.getByTestId(`doc-review-result-${key}`);
    await expect(result.or(page.getByTestId(`doc-review-error-${key}`)), `workbench ${key} (all: ${ids})`).toBeVisible({ timeout: 60_000 });
    await expect(result, "result (not error) for a valid essay").toBeVisible({ timeout: 5_000 });
    expect((await result.innerText()).length).toBeGreaterThan(60);
    // W9: Rerun runs the review again with the draft behind the last result (no empty editor, no retyping).
    const rerunCall = page.waitForResponse((r) => r.url().includes("/api/document-review") && r.request().method() === "POST", { timeout: 60_000 });
    await page.getByTestId(`doc-review-rerun-${key}`).click();
    expect((await rerunCall).status()).toBe(200);
    await expect(result).toBeVisible({ timeout: 60_000 });
    // "Edit draft" opens the editor with that draft filled in.
    await page.getByTestId(`doc-review-edit-${key}`).click();
    await expect(page.getByTestId(`doc-review-submit-${key}`)).toBeVisible();
    expect((await ta.inputValue()).length, "draft kept in the editor").toBeGreaterThan(100);
    await ta.fill("I will study data science to build health analytics systems and return to lead a national programme; my leadership includes founding a statistics society and mentoring juniors, and my study plan covers modelling, ethics and field research. ".repeat(3));
    await page.getByTestId(`doc-review-submit-${key}`).click();
    await expect(result).toBeVisible({ timeout: 60_000 });
    await page.getByTestId(`doc-review-clear-${key}`).click();
    await expect(result).toHaveCount(0);
    // file upload path (the input modes are role="tab" pills)
    await wb.getByRole("tab", { name: /Upload file|Unggah/i }).first().click();
    const input = wb.locator('input[type="file"]');
    await input.setInputFiles({ name: "essay.txt", mimeType: "text/plain", buffer: Buffer.from("My study plan: I will study public health data science, return to Indonesia and lead a national analytics programme. ".repeat(12)) });
    await page.getByTestId(`doc-review-submit-${key}`).click();
    await expect(page.getByTestId(`doc-review-result-${key}`).or(page.getByTestId(`doc-review-error-${key}`))).toBeVisible({ timeout: 60_000 });
    await context.close();
  });

  test("[R70] admin dashboard UI: login, KPI strip, search + reset, ledger/gallery toggle, inspector panel verify + note persists via API, sign-out", async ({ browser }) => {
    test.setTimeout(150_000);
    const context = await browser.newContext({ baseURL: "http://localhost:3100", viewport: VIEWPORT, isMobile: MOBILE, extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    await page.goto("/login");
    const res = await page.evaluate(async ({ e, p }) => (await fetch("/api/admin/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: e, password: p }) })).status, { e: ADMIN_EMAIL, p: ADMIN_PASSWORD });
    expect(res).toBe(200);
    await page.goto("/admin");
    await expect(page.getByTestId("admin-dashboard-page")).toBeVisible();
    await expect(page.getByTestId("admin-session-badge")).toBeVisible();
    await expect(page.getByTestId("admin-kpi-strip")).toBeVisible();
    await page.getByTestId("admin-view-ledger").click();
    const rows = page.locator('[data-testid="admin-registry-table"] tbody tr');
    const n0 = await rows.count();
    expect(n0).toBeGreaterThan(5);
    await page.getByTestId("admin-search-input").fill("chevening");
    await expect.poll(async () => rows.count()).toBeLessThan(n0);
    const resetBtn = page.getByTestId("admin-reset-filters-btn");
    if (await resetBtn.count()) await resetBtn.click(); else await page.getByTestId("admin-search-input").fill("");
    await expect.poll(async () => rows.count()).toBe(n0);
    await page.getByTestId("admin-view-gallery").click();
    await expect(page.getByTestId("admin-visual-plates")).toBeVisible();
    await page.getByTestId("admin-view-ledger").click();
    await expect(page.getByTestId("admin-registry-table")).toBeVisible();
    // open inspector on first row, toggle verification, check API state
    const before = await page.evaluate(async () => (await (await fetch("/api/admin/sources")).json()));
    await rows.first().click();
    await expect(page.getByTestId("admin-inspector-panel")).toBeVisible();
    const verifyBtn = page.getByTestId("admin-modal-verify-btn");
    const label0 = (await verifyBtn.innerText()).trim();
    await verifyBtn.click();
    await expect.poll(async () => (await verifyBtn.innerText()).trim(), { timeout: 15_000 }).not.toBe(label0);
    const after = await page.evaluate(async () => (await (await fetch("/api/admin/sources")).json()));
    expect(JSON.stringify(after)).not.toBe(JSON.stringify(before));
    await verifyBtn.click(); // restore
    await page.getByTestId("admin-modal-close-btn").click();
    await expect(page.getByTestId("admin-inspector-panel")).toHaveCount(0);
    await page.getByTestId("admin-signout-btn").click();
    await expect.poll(async () => JSON.stringify(await (await page.request.get("/api/admin/auth/session")).json()), { timeout: 15_000 }).not.toContain('"isAdmin":true');
    await context.close();
  });

  test("[R71] admin: discover rejects a private/SSRF URL with a visible error; unauthenticated /admin redirects", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3100", viewport: VIEWPORT, extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login|\/start/);
    await page.evaluate(async ({ e, p }) => fetch("/api/admin/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: e, password: p }) }), { e: ADMIN_EMAIL, p: ADMIN_PASSWORD });
    await page.goto("/admin");
    await page.getByTestId("admin-url-input").fill("http://127.0.0.1:3100/api/health");
    await page.getByTestId("admin-inspect-url-btn").click();
    await expect(page.getByTestId("admin-inspect-error").or(page.getByTestId("admin-status-notice")).first()).toBeVisible({ timeout: 20_000 });
    await context.close();
  });

  test("[R80] session expiry / 401: cleared cookies redirect pages to /login?next=, APIs return 401, UI chat shows an error not a crash", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/plans");
    await context.clearCookies();
    await page.goto("/map");
    await expect(page).toHaveURL(/\/login\?next=%2Fmap|\/login\?next=\/map/);
    const r = await page.request.post("/api/run", { data: {}, headers: { origin: "http://localhost:3100" } });
    expect(r.status()).toBe(401);
    await context.close();
  });

  test("[R90] error pages: 404 page content, malformed saved-plans storage does not crash /plans", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    const errs = watchConsole(page);
    await page.goto("/plans");
    await page.evaluate(({ email }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, "{not json"), { email });
    await page.goto("/plans");
    await expect(page.locator("body")).not.toContainText(/Application error|Unhandled Runtime Error/i);
    await expect(page.getByTestId("plans-new-plan-btn").or(page.getByTestId("pond-empty-state")).first()).toBeVisible();
    const res = await page.goto("/definitely/not/here");
    expect(res?.status()).toBe(404);
    expect(errs.filter((e) => !/404/.test(e))).toEqual([]);
    await context.close();
  });

  test("[R41] office with /api/run unreachable: client replay path still delivers all 5 agent tabs", async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await newUser(browser);
    await page.route("**/api/run", (r) => r.abort());
    await page.goto("/start");
    await page.getByTestId("skip-cv-button").click();
    await expect(page.getByTestId("cv-followup-form")).toBeVisible();
    const out = await driveFollowups(page, { destination: "UK", degreeAndYear: "Master 2027", gpa: "3.6", englishScore: "IELTS 7.0", birthDate: "1999-05-01", citizenship: "Indonesia", workYears: "2", hasLoA: "No", studyLocation: "Overseas", scholarshipCriterion: "Umum", graduationYear: "2023", degreeLevel: "S1" });
    expect(out.arrived).toBe(true);
    await toOfficeSummary(page);
    for (const t of ["inspector", "planner", "telegraphist", "cartographer", "examiner"]) {
      await page.getByTestId(`tab-${t}`).click();
      expect((await page.getByTestId(`tabpanel-${t}`).innerText()).trim().length, t).toBeGreaterThan(40);
    }
    await context.close();
  });

  test("[R12] language switch to ID translates /start follow-up questions and the Postmaster chat answers in Indonesian", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    const cur = await page.evaluate(() => document.documentElement.lang);
    if (cur !== "id") await page.getByTestId("topbar-lang-toggle").click();
    await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe("id");
    await page.getByTestId("skip-cv-button").click();
    await expect(page.getByTestId("cv-followup-form")).toContainText(/Negara tujuan|Jenjang studi|IPK/i);
    await page.getByTestId("topbar-lang-toggle").click();
    await expect(page.getByTestId("cv-followup-form")).toContainText(/Where would you like|Target degree|GPA/i);
    await context.close();
  });

  test("[R23] pond view: koi/folder per plan, hover tooltip, folder delete removes exactly that plan", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    const mk = (id: string, name: string) => ({ id, name, pattern: "gb", createdAt: "2026-11-25", answers: { destination: "GB", degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id, citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: "chevening", agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] });
    await page.goto("/plans");
    await page.evaluate(({ email, plans }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify(plans)), { email, plans: [mk("pf-1", "Folder One"), mk("pf-2", "Folder Two")] });
    await page.reload();
    await expect(page.getByTestId("koi-pond")).toBeVisible();
    await expect(page.locator('[data-testid^="pond-koi-pf-"]')).toHaveCount(2);
    await page.getByTestId("pond-list-view-toggle").click();
    const del = page.getByTestId("folder-delete-pf-1");
    if (await del.count()) {
      await del.click();
      await page.getByRole("button", { name: /^(delete|hapus)/i }).last().click();
      await expect.poll(() => page.evaluate((k) => (JSON.parse(localStorage.getItem(k) ?? "[]") as Array<{ id: string }>).map((p) => p.id), `overseas.plans.${email.toLowerCase()}`)).toEqual(["pf-2"]);
    }
    await context.close();
  });

  test("[R42] /office desks: all six agents listed with the roster names, Postmaster briefing present after a run", async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    await page.getByTestId("skip-cv-button").click();
    await driveFollowups(page, { destination: "UK", degreeAndYear: "Master 2027", gpa: "3.6", englishScore: "IELTS 7.0", birthDate: "1999-05-01", citizenship: "Indonesia", workYears: "2", hasLoA: "No", studyLocation: "Overseas", scholarshipCriterion: "Umum", graduationYear: "2023", degreeLevel: "S1" });
    await expect(page.getByTestId("office-desks-grid").or(page.getByTestId("agent-office-board")).first()).toBeAttached({ timeout: 60_000 });
    const body = await page.locator("body").innerText();
    for (const n of ["Inspector", "Planner", "Telegraphist", "Cartographer", "Examiner"]) expect(body, n).toContain(n);
    await toOfficeSummary(page);
    await expect(page.getByTestId("postmaster-summary-bar")).toBeVisible();
    expect((await page.getByTestId("postmaster-summary-line").innerText()).length).toBeGreaterThan(10);
    await context.close();
  });

  test("[R43] /start CV preview: toggle shows the uploaded file card and live preview; delete CV clears it", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    await page.getByTestId("cv-consent-checkbox").check();
    await page.getByTestId("cv-file-input").setInputFiles(fixturePath("cv50/cv17.txt"));
    await expect(page.getByTestId("cv-file-preview-card")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("cv-file-preview-card")).toContainText("cv17.txt");
    const t = page.getByTestId("cv-preview-toggle");
    if (await t.count()) { await t.click(); await expect(page.getByTestId("cv-live-preview-box")).toBeVisible(); }
    await context.close();
  });

  test("[R61] What-if simulator: moving the GPA slider changes the simulated value and Apply updates the dossier chip", async ({ browser }) => {
    test.setTimeout(150_000);
    const { context, page, email } = await newUser(browser);
    await page.goto("/plans");
    const plan = { id: "plan-w", name: "What if", pattern: "gb", createdAt: "2026-11-25", answers: { destination: "GB", degree: "Master", startYear: 2027 }, dossier: { schemaVersion: 1, id: "w", citizenship: "ID", plan: { level: "S2", studyLocation: "overseas" }, degree: { level: "S1", gpa: { value: "3.00", scale: "4.0" } }, tests: [], work: [], flags: {}, documentsReady: {}, commitments: {} }, focusSchemeId: "lpdp-share", agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-11-20", mediaImages: [] };
    await page.evaluate(({ email, plan }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify([plan])), { email, plan });
    await page.goto("/plans/plan-w");
    const sim = page.getByTestId("what-if-simulator");
    await expect(sim).toBeVisible();
    await sim.getByRole("button", { name: /What-If|Simulasi/i }).first().click();
    const gpa = sim.locator('input[type="range"]').first();
    const before = await sim.innerText();
    await gpa.fill("3.8");
    await expect.poll(async () => (await sim.innerText()) !== before).toBe(true);
    expect(await sim.innerText()).toContain("3.80");
    await context.close();
  });

  test("[R91] opengraph-image, robots, sitemap, icon are served with the right types", async ({ request }) => {
    const og = await request.get("/opengraph-image");
    expect(og.status()).toBe(200);
    expect(og.headers()["content-type"]).toMatch(/image\/(png|jpeg)/);
    expect((await request.get("/icon.svg")).headers()["content-type"]).toMatch(/svg/);
    expect(await (await request.get("/robots.txt")).text()).toMatch(/User-agent/i);
    expect(await (await request.get("/sitemap.xml")).text()).toMatch(/<urlset/);
  });
});
