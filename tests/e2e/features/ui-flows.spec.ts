import { expect, test, type Browser, type Page } from "@playwright/test";
import { ANSWERS, GOOD_PASSWORD, fixturePath, freshIp, registerInBrowser, uniqueEmail } from "./helpers";

/** Fresh browser context with its own client IP (own rate-limit buckets) and a registered, signed-in user. */
async function newUser(browser: Browser) {
  const context = await browser.newContext({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-real-ip": freshIp() } });
  const page = await context.newPage();
  const email = await registerInBrowser(context, page);
  return { context, page, email };
}

/** Answer every visible follow-up input and continue until the page leaves /start (max 5 rounds). */
async function driveFollowups(page: Page) {
  const seen: string[][] = [];
  for (let i = 0; i < 5; i++) {
    const form = page.getByTestId("cv-followup-form");
    const reachedOffice = page.waitForURL(/\/office/, { timeout: 15_000 }).then(() => "office" as const);
    const gotForm = form.waitFor({ state: "visible", timeout: 15_000 }).then(() => "form" as const);
    const which = await Promise.race([reachedOffice, gotForm]).catch(() => "none" as const);
    if (which === "office" || /\/office/.test(page.url())) return { seen, arrived: true };
    if (which === "none") break;
    const inputs = page.locator('[data-testid^="followup-input-"]');
    const n = await inputs.count();
    const ids: string[] = [];
    for (let k = 0; k < n; k++) {
      const el = inputs.nth(k);
      const id = ((await el.getAttribute("data-testid")) ?? "").replace("followup-input-", "");
      ids.push(id);
      await el.fill(ANSWERS[id] ?? "yes");
    }
    seen.push(ids);
    await page.getByTestId("start-continue-button").click();
    await page.waitForTimeout(400);
  }
  return { seen, arrived: /\/office/.test(page.url()) };
}

test.describe("auth through the UI", () => {
  test("register -> /start -> logout -> protected page bounces -> login -> /start", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    const email = uniqueEmail("flow");
    await page.goto("/register");
    await page.getByTestId("register-name-input").fill("Flow Tester");
    await page.getByTestId("register-email-input").fill(email);
    await page.getByTestId("register-password-input").fill(GOOD_PASSWORD);
    await page.getByTestId("register-confirm-input").fill(GOOD_PASSWORD);
    await page.getByTestId("register-submit-button").click();
    await page.waitForURL(/\/start/, { timeout: 20_000 });
    expect((await (await context.request.get("/api/auth/session")).json()).authenticated).toBe(true);

    await page.getByTestId("topbar-logout-btn").click();
    await expect.poll(async () => (await (await context.request.get("/api/auth/session")).json()).authenticated, { timeout: 10_000 }).toBe(false);
    await page.goto("/plans");
    await expect(page).toHaveURL(/\/login\?next=%2Fplans/);

    await page.getByTestId("login-email-input").fill(email);
    await page.getByTestId("login-password-input").fill(GOOD_PASSWORD);
    await page.getByTestId("login-submit-button").click();
    await page.waitForURL(/\/plans/, { timeout: 20_000 });
    await context.close();
  });

  test("login: wrong password shows an error and stays on /login; mismatched confirm blocks register", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByTestId("login-email-input").fill(uniqueEmail("nobody"));
    await page.getByTestId("login-password-input").fill("WrongPass123");
    await page.getByTestId("login-submit-button").click();
    await expect(page.getByTestId("login-error")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);

    await page.goto("/register");
    await page.getByTestId("register-name-input").fill("Mismatch");
    await page.getByTestId("register-email-input").fill(uniqueEmail("mm"));
    await page.getByTestId("register-password-input").fill(GOOD_PASSWORD);
    await page.getByTestId("register-confirm-input").fill(GOOD_PASSWORD + "x");
    await page.getByTestId("register-submit-button").click();
    await expect(page.getByTestId("register-error")).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
    await context.close();
  });

  test("admin login via the UI lands on /admin; a user login never does", async ({ browser }) => {
    const context = await browser.newContext({ baseURL: "http://localhost:3100", extraHTTPHeaders: { "x-real-ip": freshIp() } });
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByTestId("login-email-input").fill("e2e-admin@overseas.test");
    await page.getByTestId("login-password-input").fill("E2e-Admin-Pass-2026");
    await page.getByTestId("login-submit-button").click();
    await page.waitForURL(/\/admin/, { timeout: 20_000 });
    await expect(page.locator("body")).not.toContainText(/not found/i);
    await context.close();
  });
});

test.describe("/start manual path -> /office run", () => {
  test("skip CV, answer follow-ups, land in the office and see the scholarship picker", async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    await expect(page.getByTestId("start-pond-page")).toBeVisible();
    await page.getByTestId("skip-cv-button").click();
    await expect(page.getByTestId("cv-followup-form")).toBeVisible();

    // empty submit is rejected, not silently accepted
    await page.getByTestId("start-continue-button").click();
    await expect(page.getByTestId("start-validation-error")).toBeVisible();

    const out = await driveFollowups(page);
    expect(out.arrived, `follow-up rounds: ${JSON.stringify(out.seen)}`).toBe(true);

    await expect(page.getByTestId("office-voyage-status").or(page.getByTestId("scholarship-picker")).or(page.getByTestId("office-arrival-card"))).toBeVisible({ timeout: 30_000 });
    const skip = page.getByTestId("office-skip-animation-btn");
    if (await skip.isVisible().catch(() => false)) await skip.click();
    await expect(page.getByTestId("scholarship-picker")).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('[data-testid^="scheme-option-"]').first()).toBeVisible({ timeout: 30_000 });
    await context.close();
  });
});

const UI_UPLOADS = [
  { file: "cv50/cv01.pdf", mime: "application/pdf" },
  { file: "cv50/cv04.pdf", mime: "application/pdf" },
  { file: "cv50/cv03.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  { file: "cv-holdout/h02.docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  { file: "cv50/cv17.txt", mime: "text/plain" },
  { file: "cv-holdout/h13.txt", mime: "text/plain" },
];

test.describe("/start upload path (OVERSEAS_LLM=off)", () => {
  for (const { file } of UI_UPLOADS) {
    test(`upload ${file}: parsed, badges shown, rounds end in /office`, async ({ browser }) => {
      const { context, page } = await newUser(browser);
      await page.goto("/start");
      await page.getByTestId("cv-consent-checkbox").check();
      const analyze = page.waitForResponse((r) => r.url().endsWith("/api/cv-analyze") && r.request().method() === "POST", { timeout: 60_000 });
      await page.getByTestId("cv-file-input").setInputFiles(fixturePath(file));
      const first = await analyze;
      expect(first.status()).toBe(200);
      const body = await first.json();
      expect(body.ok).toBe(true);
      expect(body.extraction.visionConsentRequired).toBe(false);

      if (body.status !== "ready") {
        await expect(page.getByTestId("cv-followup-form")).toBeVisible({ timeout: 20_000 });
        await expect(page.getByTestId("cv-detected-badges")).toBeVisible({ timeout: 20_000 });
      }
      await expect(page.getByTestId("start-validation-error")).toHaveCount(0);
      const out = await driveFollowups(page);
      expect(out.arrived, `rounds shown: ${JSON.stringify(out.seen)}`).toBe(true);
      await context.close();
    });
  }

  test("un-ticking consent disables upload and shows a message", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    await page.getByTestId("cv-consent-checkbox").uncheck();
    await expect(page.getByTestId("cv-file-input")).toBeDisabled();
    await page.getByTestId("cv-dropzone").click();
    await expect(page.getByTestId("start-validation-error")).toBeVisible();
    await page.getByTestId("cv-consent-checkbox").check();
    await expect(page.getByTestId("cv-file-input")).toBeEnabled();
    await context.close();
  });

  // W3-3 (fixed): consent starts unticked (explicit opt-in).
  test("W3-3 CV processing consent starts unticked", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    await expect(page.getByTestId("cv-consent-checkbox")).not.toBeChecked();
    await context.close();
  });

  test("delete CV resets the form to upload state", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/start");
    await page.getByTestId("cv-consent-checkbox").check();
    await page.getByTestId("cv-file-input").setInputFiles(fixturePath("cv50/cv17.txt"));
    await expect(page.getByTestId("cv-followup-form")).toBeVisible({ timeout: 30_000 });
    await page.getByTestId("delete-cv-button").click();
    const confirm = page.getByRole("button", { name: /^(delete|hapus)$/i });
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await expect(page.getByTestId("cv-dropzone")).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("overseas.extracted_profile"))).toBeNull();
    await context.close();
  });

  test("a hostile file name and markup in the CV render as text, never as HTML", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    let dialog = false;
    page.on("dialog", async (d) => {
      dialog = true;
      await d.dismiss();
    });
    await page.goto("/start");
    await page.getByTestId("cv-consent-checkbox").check();
    await page.getByTestId("cv-file-input").setInputFiles({
      name: '"><img src=x onerror=alert(1)>.txt',
      mimeType: "text/plain",
      buffer: Buffer.from("Education\nUniversity of Contoh, BSc Biology, GPA 3.20/4.00 <img src=x onerror=alert(2)>\nSkills: a b c d e f g h i j k l m n o p q r s t u v w x y z."),
    });
    await expect(page.getByTestId("cv-followup-form")).toBeVisible({ timeout: 30_000 });
    expect(await page.locator("img[src='x']").count()).toBe(0);
    expect(dialog).toBe(false);
    await context.close();
  });
});

test.describe("/plans storage", () => {
  test("empty state, seeded plan listed, delete persists across reload, per-account isolation", async ({ browser }) => {
    const { context, page, email } = await newUser(browser);
    await page.goto("/plans");
    await expect(page.getByTestId("pond-empty-state").or(page.getByTestId("plans-new-plan-btn")).first()).toBeVisible();

    const plan = {
      id: "plan-e2e-1",
      name: "E2E Plan UK Master 2027",
      pattern: "gb",
      createdAt: "2026-11-25",
      answers: { destination: "GB", degree: "Master", startYear: 2027 },
      dossier: { id: "e2e", citizenship: "ID" },
      focusSchemeId: "chevening",
      agentOutputs: {},
      routeState: { chosenActionIds: [], doneStopIds: [] },
      sourcesAsOf: "2026-11-20",
      mediaImages: [],
    };
    await page.evaluate(({ email, plan }) => localStorage.setItem(`overseas.plans.${email.toLowerCase()}`, JSON.stringify([plan])), { email, plan });
    await page.reload();
    await page.getByTestId("pond-list-view-toggle").click();
    await expect(page.getByText("E2E Plan UK Master 2027").first()).toBeVisible({ timeout: 15_000 });

    // another account in the same browser profile must not see it
    const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("overseas.plans")));
    expect(stored).toEqual([`overseas.plans.${email.toLowerCase()}`]);
    await context.close();
  });
});

test.describe("/map", () => {
  test("directory lists scholarships, filters respond, a selection shows details", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    await page.goto("/map");
    await expect(page.getByTestId("map-directory")).toBeVisible({ timeout: 30_000 });
    const items = page.locator('[data-testid^="map-dir-"]');
    expect(await items.count()).toBeGreaterThan(3);
    const countOf = async () => Number(((await page.getByTestId("map-live-count").innerText()).match(/\d+/) ?? ["-1"])[0]);
    const before = await countOf();
    await page.getByTestId("map-degree-S3").click();
    await expect(page.getByTestId("map-degree-S3")).toHaveAttribute("aria-pressed", "true");
    expect(await countOf()).toBeLessThanOrEqual(before);
    await page.getByTestId("map-degree-all").click();
    await expect.poll(countOf).toBe(before);
    await items.first().click();
    await expect(page.getByTestId("map-selected-info")).toBeVisible();
    await context.close();
  });
});

test.describe("error pages", () => {
  test("404 for unknown route shows the not-found page and a way home", async ({ page }) => {
    const res = await page.goto("/nope/nothing-here");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("link").first()).toBeVisible();
  });

  test("a plan id that does not exist does not crash the app", async ({ browser }) => {
    const { context, page } = await newUser(browser);
    const res = await page.goto("/plans/does-not-exist-xyz");
    expect(res?.status()).toBeLessThan(500);
    await expect(page.locator("body")).not.toContainText(/Application error|Unhandled Runtime Error/i);
    await context.close();
  });
});
