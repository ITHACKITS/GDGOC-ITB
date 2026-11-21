import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOTS_DIR = resolve("docs/trial/screenshots");

const HALL_HOTSPOT_IDS = [
  "hall-hotspot-postmaster",
  "hall-hotspot-inspector",
  "hall-hotspot-planner",
  "hall-hotspot-telegraphist",
  "hall-hotspot-examiner",
  "hall-hotspot-cartographer",
  "hall-hotspot-community",
  "hall-hotspot-drawer",
  "hall-hotspot-album",
] as const;

const EXPECTED_ROSTER_ORDER = [
  { id: "postmaster", name: "Postmaster", capability: "AI assistant" },
  { id: "inspector", name: "Inspector", capability: "Rules engine" },
  { id: "planner", name: "Planner", capability: "Rules engine" },
  { id: "telegraphist", name: "Telegraphist", capability: "Rules engine" },
  { id: "examiner", name: "Examiner", capability: "AI assistant" },
  { id: "cartographer", name: "Cartographer", capability: "Rules engine" },
  { id: "community", name: "Consul", capability: null },
] as const;

test.describe("Step 6 Hall Scene, List View Parity & Step 8a Landing Hero", () => {
  test("Hall SVG <= 1500 rendered DOM elements and all 9 hotspots >= 44x44 CSS px at 1100, 1280, and 1440px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall");

    // Dismiss first-visit hints so the Hall scene is cleanly unobstructed
    const dismissBtn = page.getByTestId("dismiss-hints-btn");
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
    }

    const hallSvg = page.getByTestId("hall-scene-svg");
    await expect(hallSvg).toBeVisible();

    // Live DOM rendered element cap (desain.md §4.2, spec §0.15 Step 6)
    const renderedElementCount = await hallSvg.evaluate((svg) => svg.querySelectorAll("*").length);
    expect(renderedElementCount, "Hall SVG should contain elements").toBeGreaterThan(0);
    expect(
      renderedElementCount,
      `Hall SVG rendered DOM elements (${renderedElementCount}) must be <= 1500`,
    ).toBeLessThanOrEqual(1500);

    // All 9 hotspot buttons >= 44x44 CSS px at 1100, 1280, and 1440px viewports
    for (const width of [1100, 1280, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.waitForTimeout(100);

      for (const testId of HALL_HOTSPOT_IDS) {
        const btn = page.getByTestId(testId);
        await expect(btn, `${testId} visible at ${width}px`).toBeVisible();

        const metrics = await btn.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return {
            tagName: el.tagName,
            width: rect.width,
            height: rect.height,
          };
        });

        expect(metrics.tagName, `${testId} must be a real <button>`).toBe("BUTTON");
        expect(
          metrics.width,
          `${testId} width (${metrics.width.toFixed(1)}px) >= 44px at ${width}px`,
        ).toBeGreaterThanOrEqual(44);
        expect(
          metrics.height,
          `${testId} height (${metrics.height.toFixed(1)}px) >= 44px at ${width}px`,
        ).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test("Hall hotspots support roving tabindex keyboard navigation (ArrowRight/Left/Home/End)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall");

    const dismissBtn = page.getByTestId("dismiss-hints-btn");
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
    }

    const hotspots = page.locator('[data-testid^="hall-hotspot-"]');
    await expect(hotspots).toHaveCount(9);

    // Roving tabindex: exactly one button has tabindex="0" and the remaining 8 have tabindex="-1"
    const initialTabIndices = await hotspots.evaluateAll((els) =>
      els.map((el) => ({
        testId: el.getAttribute("data-testid") ?? "",
        tabIndex: (el as HTMLButtonElement).tabIndex,
      })),
    );
    const activeEntries = initialTabIndices.filter((item) => item.tabIndex === 0);
    expect(activeEntries).toHaveLength(1);
    expect(initialTabIndices.filter((item) => item.tabIndex === -1)).toHaveLength(8);

    const firstId = initialTabIndices[0].testId;
    const secondId = initialTabIndices[1].testId;
    const lastId = initialTabIndices[initialTabIndices.length - 1].testId;

    // Focus first hotspot and test ArrowRight -> ArrowLeft -> End -> Home
    await page.getByTestId(firstId).focus();
    await expect(page.getByTestId(firstId)).toBeFocused();

    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId(secondId)).toBeFocused();
    await expect(page.getByTestId(secondId)).toHaveAttribute("tabindex", "0");

    await page.keyboard.press("ArrowLeft");
    await expect(page.getByTestId(firstId)).toBeFocused();

    await page.keyboard.press("End");
    await expect(page.getByTestId(lastId)).toBeFocused();
    await expect(page.getByTestId(lastId)).toHaveAttribute("tabindex", "0");

    await page.keyboard.press("Home");
    await expect(page.getByTestId(firstId)).toBeFocused();
    await expect(page.getByTestId(firstId)).toHaveAttribute("tabindex", "0");
  });

  test("Staff roster matches desain.md §4.4 exact order, prints Rules engine / AI assistant, and announces shuttered Consul", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall");

    const rosterCards = page.locator('[data-testid^="roster-card-"]');
    await expect(rosterCards).toHaveCount(7);

    const renderedOrder = await rosterCards.evaluateAll((els) =>
      els.map((el) => ({
        testId: el.getAttribute("data-testid") ?? "",
        text: el.textContent ?? "",
      })),
    );

    for (let i = 0; i < EXPECTED_ROSTER_ORDER.length; i++) {
      const expected = EXPECTED_ROSTER_ORDER[i];
      const actual = renderedOrder[i];
      expect(actual.testId).toBe(`roster-card-${expected.id}`);
      expect(actual.text).toContain(expected.name);
      if (expected.capability) {
        expect(actual.text).toContain(expected.capability);
      } else {
        expect(actual.text).not.toContain("Rules engine");
        expect(actual.text).not.toContain("AI assistant");
      }
    }

    // Shuttered Consul is focusable, announces "Not open yet", and opens shuttered panel
    const consulBtn = page.getByTestId("roster-card-community");
    await consulBtn.focus();
    await expect(consulBtn).toBeFocused();
    await expect(consulBtn).toContainText("Not open yet");
    await consulBtn.click();

    await expect(page).toHaveURL(/station=community/);
    await expect(page.getByTestId("shuttered-station-community")).toContainText("Not open yet");
  });

  test("List view parity: every §0.7 station/place action works identically in /hall and /hall?view=list", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall");

    const dismissBtn = page.getByTestId("dismiss-hints-btn");
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
    }

    // Verify List view displays Docket line, roster text states, and data-freshness line
    await page.goto("/hall?view=list");
    await expect(page.getByTestId("docket-line")).toBeVisible();
    await expect(page.getByTestId("data-freshness")).toContainText(
      "0 of 68 rules verified by a person",
    );
    await expect(page.getByTestId("staff-roster")).toContainText("Inspector");
    await expect(page.getByTestId("staff-roster")).toContainText("Not open yet");

    // Seed a saved check for lpdp-share so Inspector navigates to verdicts in both views
    await page.getByTestId("load-demo-d1").click();
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=declare");
    await page.getByTestId("send-to-inspector-btn").click();
    await expect(page.getByTestId("verdicts-view")).toBeVisible();

    const parityCases: Array<{
      name: string;
      hotspotId: string;
      listTrigger: () => ReturnType<typeof page.locator>;
      expectedParam: RegExp;
    }> = [
      {
        name: "Stamp Drawer",
        hotspotId: "hall-hotspot-drawer",
        listTrigger: () => page.getByTestId("hall-open-drawer-btn"),
        expectedParam: /place=drawer/,
      },
      {
        name: "Stamp Album",
        hotspotId: "hall-hotspot-album",
        listTrigger: () =>
          page.getByTestId("hall-directory").getByRole("button", { name: /Stamp album/i }),
        expectedParam: /place=album/,
      },
      {
        name: "Inspector",
        hotspotId: "hall-hotspot-inspector",
        listTrigger: () =>
          page.getByTestId("desk-card-inspector").getByRole("button"),
        expectedParam: /station=inspector/,
      },
      {
        name: "Planner",
        hotspotId: "hall-hotspot-planner",
        listTrigger: () =>
          page.getByTestId("desk-card-planner").getByRole("button"),
        expectedParam: /station=planner/,
      },
      {
        name: "Telegraphist",
        hotspotId: "hall-hotspot-telegraphist",
        listTrigger: () =>
          page.getByTestId("desk-card-telegraphist").getByRole("button"),
        expectedParam: /station=telegraphist/,
      },
      {
        name: "Shuttered Consul",
        hotspotId: "hall-hotspot-community",
        listTrigger: () =>
          page.getByTestId("desk-card-community").getByRole("button"),
        expectedParam: /station=community/,
      },
    ];

    for (const c of parityCases) {
      // 1) Action from Hall view
      await page.goto("/hall");
      await page.getByTestId(c.hotspotId).click();
      await expect(page, `Hall ${c.name} URL`).toHaveURL(c.expectedParam);
      const hallHeading = (await page.locator("h1").first().innerText()).trim();
      const hallParams = new URL(page.url()).searchParams;
      hallParams.delete("view");

      // 2) Same action from List view
      await page.goto("/hall?view=list");
      await c.listTrigger().click();
      await expect(page, `List view ${c.name} URL`).toHaveURL(c.expectedParam);
      const listHeading = (await page.locator("h1").first().innerText()).trim();
      const listParams = new URL(page.url()).searchParams;
      expect(listParams.get("view")).toBe("list");
      listParams.delete("view");

      expect(listHeading, `Heading parity for ${c.name}`).toBe(hallHeading);
      expect(listParams.toString(), `Query param parity for ${c.name}`).toBe(
        hallParams.toString(),
      );
    }
  });

  test("Landing (/): layered hero, H1 visible immediately, Motion switch persists, skip link, 0 scroll at 320px, and CTAs", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");

    await expect(page.getByTestId("landing-hero")).toBeVisible();
    await expect(page.getByTestId("landing-hero-layers")).toBeVisible();
    await expect(page.locator("h1").first()).toBeVisible();

    // Motion Full / Reduced switch toggles data-motion="reduced" and persists across reload
    const motionSwitch = page
      .locator('[data-testid="motion-switch"], button:has-text("Motion:")')
      .first();
    await expect(motionSwitch).toBeVisible();
    await motionSwitch.click();

    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.motion))
      .toBe("reduced");

    await page.reload();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.dataset.motion))
      .toBe("reduced");

    // Skip link exists and targets main content
    const skipLink = page.locator('a.skip-link, a[href="#main"], a[href="#main-content"]').first();
    await expect(skipLink).toHaveCount(1);
    const skipHref = await skipLink.getAttribute("href");
    expect(skipHref).toMatch(/^#main(-content)?$/);
    await expect(page.locator(skipHref!)).toHaveCount(1);

    // 0 horizontal scroll at 320px
    await page.setViewportSize({ width: 320, height: 568 });
    await page.waitForTimeout(100);
    const overflow320 = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow320, "Landing 320px horizontal overflow").toBeLessThanOrEqual(1);

    // CTAs navigate cleanly to /hall and /hall?view=list
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.getByRole("link", { name: /Enter the post office/i }).first().click();
    await expect(page).toHaveURL(/\/hall$/);

    await page.goto("/");
    await page.getByRole("link", { name: /Open List view/i }).first().click();
    await expect(page).toHaveURL(/\/hall\?view=list/);
  });

  test("captures the 5 visual-identity screenshots in docs/trial/screenshots/ (Chromium)", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "Visual-identity screenshot pack is captured once on Chromium",
    );

    mkdirSync(SCREENSHOTS_DIR, { recursive: true });
    await page.setViewportSize({ width: 1280, height: 800 });

    // 01: Landing B0
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.getByTestId("landing-hero")).toBeVisible();
    await page.screenshot({
      path: resolve(SCREENSHOTS_DIR, "01-landing-b0.png"),
    });

    // 05: Hall (dismiss hints so the isometric Hall scene is visible)
    await page.goto("/hall");
    await page.evaluate(() => document.fonts.ready);
    const dismissBtn = page.getByTestId("dismiss-hints-btn");
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
    }
    await expect(page.getByTestId("hall-scene-svg")).toBeVisible();
    await page.screenshot({
      path: resolve(SCREENSHOTS_DIR, "05-hall.png"),
    });

    // Load Demo D1 for Drawer / Verdicts / Album screenshots
    await page.getByTestId("load-demo-d1").click();

    // 02: Stamp Drawer
    await page.goto("/hall?place=drawer");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('[data-testid^="drawer-stamp-"]')).toHaveCount(15);
    await page.screenshot({
      path: resolve(SCREENSHOTS_DIR, "02-stamp-drawer.png"),
    });

    // 03: Verdicts (LPDP SHARE with Demo D1)
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=declare");
    await page.getByTestId("send-to-inspector-btn").click();
    await expect(page.getByTestId("verdicts-view")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: resolve(SCREENSHOTS_DIR, "03-verdicts.png"),
    });

    // 04: Stamp Album (mount LPDP SHARE first)
    await page.getByTestId("mount-album-btn").click();
    await page.goto("/hall?place=album");
    await expect(page.getByTestId("album-entry-lpdp-share")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: resolve(SCREENSHOTS_DIR, "04-stamp-album.png"),
    });
  });
});
