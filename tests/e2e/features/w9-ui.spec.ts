/**
 * W9 UI fixes: the mascot speech bubble never covers or intercepts a primary button (desktop and
 * mobile), and "Delete my data" erases the server-side account and ends the session.
 * Run: E2E_NO_PSEUDO=1 pnpm exec playwright test --project=features tests/e2e/features/w9-ui.spec.ts --workers=1
 */
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { ANSWERS, freshIp, registerInBrowser } from "./helpers";

const VIEWPORTS = [
  { name: "desktop 1280x900", viewport: { width: 1280, height: 900 }, mobile: false },
  { name: "mobile 390x844", viewport: { width: 390, height: 844 }, mobile: true },
] as const;

async function newUser(browser: Browser, vp: (typeof VIEWPORTS)[number]) {
  const context = await browser.newContext({
    baseURL: "http://localhost:3100",
    viewport: vp.viewport,
    isMobile: vp.mobile,
    hasTouch: vp.mobile,
    extraHTTPHeaders: { "x-real-ip": freshIp() },
  });
  const page = await context.newPage();
  const email = await registerInBrowser(context, page);
  return { context, page, email };
}

/** Every visible button/link: the topmost element at its centre and corners must not be the mascot bubble. */
async function bubbleOverButtons(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const hits: string[] = [];
    const bubble = document.querySelector<HTMLElement>(".pc-mascot-bubble");
    document.querySelectorAll<HTMLElement>('button, a[href], [role="button"]').forEach((el) => {
      if (el.closest(".pc-mascot-bubble")) return;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return;
      const pts = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + 3, r.top + 3],
        [r.right - 3, r.bottom - 3],
      ];
      for (const [x, y] of pts) {
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const top = document.elementFromPoint(x, y);
        if (top && bubble && bubble.contains(top)) hits.push(el.getAttribute("data-testid") ?? el.textContent?.trim().slice(0, 30) ?? el.tagName);
      }
    });
    return hits;
  });
}

for (const vp of VIEWPORTS) {
  test.describe(`[W9] mascot bubble vs primary buttons, ${vp.name}`, () => {
    test("/start and the office picker: the bubble never sits on a button and the delegate button takes a real click", async ({ browser }) => {
      test.setTimeout(180_000);
      const { context, page } = await newUser(browser, vp);
      await page.goto("/start");
      await expect(page.getByTestId("start-pond-page")).toBeVisible();
      await page.waitForTimeout(1500); // bubble enter animation (450ms delay + 200ms)
      expect(await bubbleOverButtons(page), "/start upload stage").toEqual([]);

      await page.getByTestId("skip-cv-button").click();
      await expect(page.getByTestId("cv-followup-form")).toBeVisible();
      await page.waitForTimeout(1200);
      expect(await bubbleOverButtons(page), "/start follow-up stage").toEqual([]);

      for (let round = 0; round < 6; round++) {
        const reachedOffice = page.waitForURL(/\/office/, { timeout: 20_000 }).then(() => "office" as const);
        const gotForm = page.getByTestId("cv-followup-form").waitFor({ state: "visible", timeout: 20_000 }).then(() => "form" as const);
        const which = await Promise.race([reachedOffice, gotForm]).catch(() => "none" as const);
        if (which === "office" || /\/office/.test(page.url()) || which === "none") break;
        const inputs = page.locator('[data-testid^="followup-input-"]');
        const n = await inputs.count();
        for (let k = 0; k < n; k++) {
          const el = inputs.nth(k);
          const id = ((await el.getAttribute("data-testid")) ?? "").replace("followup-input-", "");
          await el.fill(ANSWERS[id] ?? "yes");
        }
        await page.getByTestId("start-continue-button").click();
        await page.waitForTimeout(500);
      }
      await page.waitForURL(/\/office/, { timeout: 30_000 });
      const skip = page.getByTestId("office-skip-animation-btn");
      await expect(page.getByTestId("scholarship-picker").or(skip)).toBeVisible({ timeout: 60_000 });
      if (await skip.isVisible().catch(() => false)) await skip.click();
      await expect(page.getByTestId("scholarship-picker")).toBeVisible({ timeout: 60_000 });
      await page.locator('[data-testid^="scheme-option-"]').first().click();
      await page.waitForTimeout(1500);
      expect(await bubbleOverButtons(page), "/office picker").toEqual([]);

      // A real click (no dispatchEvent workaround): Playwright fails it if anything intercepts pointer events.
      await page.getByTestId(vp.mobile ? "delegate-team-btn-mobile" : "delegate-team-btn").click({ timeout: 15_000 });
      await expect(page.getByTestId("office-open-summary-btn")).toBeVisible({ timeout: 90_000 });
      await context.close();
    });
  });
}

test.describe("[W9] Delete my data erases the account", () => {
  test("users.json record is gone, the session ends, the cookie is invalid server-side, browser storage is cleared", async ({ browser }) => {
    const { context, page, email } = await newUser(browser, VIEWPORTS[0]);
    await page.goto("/about");
    await page.evaluate(() => {
      localStorage.setItem("overseas.account", "{}");
      sessionStorage.setItem("overseas.extracted_profile", "{}");
    });
    const cookie = (await context.cookies()).find((c) => c.name === "overseas_session");
    expect(cookie, "session cookie before delete").toBeTruthy();
    // The page is prerendered: retry the first click until hydration has attached the handler.
    await expect(async () => {
      await page.getByTestId("about-delete-my-data").click();
      await expect(page.getByTestId("confirm-delete-data-btn")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 20_000 });
    await page.getByTestId("confirm-delete-data-btn").click();
    await expect(page.getByTestId("about-delete-my-data")).toHaveAttribute("data-cleared", "true", { timeout: 15_000 });

    const usersFile = path.join(os.tmpdir(), "overseas-e2e-data", "users.json");
    const text = existsSync(usersFile) ? readFileSync(usersFile, "utf8").toLowerCase() : "";
    expect(text.includes(email.toLowerCase()), "user record removed from users.json").toBe(false);

    const session = (await (await page.request.get("/api/auth/session")).json()) as { authenticated: boolean };
    expect(session.authenticated, "session ended").toBe(false);

    // The old token replayed by hand is dead server-side, not just removed from the browser.
    const replay = await context.request.get("/api/auth/session", { headers: { cookie: `overseas_session=${cookie!.value}` } });
    expect(((await replay.json()) as { authenticated: boolean }).authenticated, "old token rejected").toBe(false);

    const keys = await page.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => k.startsWith("overseas.plans") || k === "overseas.account" || k === "overseas.extracted_profile"));
    expect(keys, "overseas.* storage cleared").toEqual([]);
    await context.close();
  });
});
