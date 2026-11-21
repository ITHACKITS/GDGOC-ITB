import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const VIEWPORT_MATRIX = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 667, height: 375 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1100, height: 800 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
] as const;

const MATRIX_ROUTES = ["/", "/hall", "/hall?view=list", "/hall?place=drawer", "/about"] as const;

test.describe("Step 9 Accessibility (WCAG 2.2 / Axe), Viewport Matrix, 200% Zoom, Live Regions & Skip Links", () => {
  test("axe-core WCAG 2.0/2.1/2.2 AA audit reports 0 violations across all 11 core routes and states", async ({
    page,
  }) => {
    // Seed + 11 routes x axe on 3 engines with 2 workers exceeds the 30 s default (measured: app is clean, only slow).
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });

    // Seed Demo D1 + run LPDP SHARE check + mount + add a route action so Verdicts, Explain, Planner, Route, Album are populated
    await page.goto("/hall");
    const dismissBtn = page.getByTestId("dismiss-hints-btn");
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
    }
    await page.getByTestId("load-demo-d1").click();
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=declare");
    await page.getByTestId("send-to-inspector-btn").click();
    await expect(page.getByTestId("verdicts-view")).toBeVisible();
    await page.getByTestId("mount-album-btn").click();

    const auditRoutes = [
      { label: "Landing /", url: "/" },
      { label: "Hall /hall", url: "/hall" },
      { label: "List view /hall?view=list", url: "/hall?view=list" },
      { label: "Stamp Drawer /hall?place=drawer", url: "/hall?place=drawer" },
      { label: "Stamp Album /hall?place=album", url: "/hall?place=album" },
      {
        label: "Declaration slip",
        url: "/hall?station=inspector&scheme=lpdp-share&step=declare",
      },
      {
        label: "Verdicts",
        url: "/hall?station=inspector&scheme=lpdp-share&step=verdicts",
      },
      {
        label: "Explain open",
        url: "/hall?station=inspector&scheme=lpdp-share&step=verdicts&why=lpdp-age-umum",
      },
      {
        label: "Packing list",
        url: "/hall?station=planner&scheme=lpdp-share",
      },
      { label: "Postal route", url: "/hall?station=telegraphist" },
      { label: "About /about", url: "/about" },
    ] as const;

    for (const target of auditRoutes) {
      await page.goto(target.url, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
      expect(
        results.violations,
        `axe violations on ${target.label} (${target.url}): ${results.violations
          .map((v) => `${v.id}: ${v.help} (${v.nodes.length} nodes)`)
          .join("; ")}`,
      ).toEqual([]);
    }

    // Also verify reduced-motion and forced-colors modes on Verdicts + Explain
    await page.goto("/hall?station=inspector&scheme=lpdp-share&step=verdicts&why=lpdp-age-umum", {
      waitUntil: "networkidle",
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedRes = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(reducedRes.violations, "axe violations under reducedMotion: reduce").toEqual([]);

    await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
    const forcedRes = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(forcedRes.violations, "axe violations under forcedColors: active").toEqual([]);
  });

  test("viewport matrix (desain.md §4.3): 0 horizontal page scroll across all 9 viewports on core routes", async ({
    page,
  }) => {
    for (const route of MATRIX_ROUTES) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(route, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      for (const vp of VIEWPORT_MATRIX) {
        await page.setViewportSize(vp);
        await page.evaluate(
          () => new Promise((resolveFrame) => requestAnimationFrame(() => resolveFrame(null))),
        );

        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));

        expect(
          metrics.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.width}x${vp.height}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
        ).toBeLessThanOrEqual(metrics.clientWidth + 1);
      }
    }
  });

  test("200% text-only zoom at 1280x800 causes 0 horizontal overflow on /, /hall?view=list, and /about", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const route of ["/", "/hall?view=list", "/about"] as const) {
      await page.goto(route, { waitUntil: "networkidle" });
      // CSSOM, not addStyleTag: CSP style-src 'self' blocks injected <style> elements.
      await page.evaluate(() => document.documentElement.style.setProperty("font-size", "200%", "important"));
      await page.evaluate(
        () => new Promise((resolveFrame) => requestAnimationFrame(() => resolveFrame(null))),
      );

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(
        metrics.scrollWidth,
        `200% text zoom overflow on ${route}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
      ).toBeLessThanOrEqual(metrics.clientWidth + 1);
    }
  });

  test("WCAG 4.1.3: persistent role=status live regions exist in DOM BEFORE filter/mount/toast updates", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/hall?place=drawer");

    // Verify persistent live regions are already mounted BEFORE any user action
    const drawerLive = page.getByTestId("drawer-result-count");
    const toastStatusRegion = page.locator('[data-testid="hall-toast-region"] [role="status"]');

    await expect(drawerLive).toBeAttached();
    await expect(drawerLive).toHaveAttribute("role", "status");
    await expect(toastStatusRegion).toBeAttached();

    // Capture DOM node identity check via data attribute markers before triggering updates
    await page.evaluate(() => {
      document
        .querySelector('[data-testid="drawer-result-count"]')
        ?.setAttribute("data-persistent-marker", "drawer-status-node");
      document
        .querySelector('[data-testid="hall-toast-region"] [role="status"]')
        ?.setAttribute("data-persistent-marker", "toast-status-node");
    });

    // Trigger filter update -> same live region updates in place
    const destGroup = page.locator("fieldset", { hasText: "Destination" });
    await destGroup.getByRole("button", { name: "Japan", exact: true }).click();
    await expect(drawerLive).toHaveText("1 stamp shown");
    await expect(drawerLive).toHaveAttribute("data-persistent-marker", "drawer-status-node");

    // Trigger Mount in album -> toast updates inside the same pre-mounted status live region
    await page
      .getByTestId("drawer-stamp-mext-research")
      .getByRole("button", { name: "Mount in album" })
      .click();
    await expect(toastStatusRegion).toContainText("Mounted in album.");
    await expect(toastStatusRegion).toHaveAttribute("data-persistent-marker", "toast-status-node");
  });

  test("skip links exist and bypass navigation to main content on /, /about, /hall, and /hall?view=list", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const route of ["/", "/about", "/hall", "/hall?view=list"] as const) {
      await page.goto(route, { waitUntil: "networkidle" });

      const skipLink = page
        .locator('a.skip-link, a[href="#main"], a[href="#main-content"]')
        .first();
      await expect(skipLink, `Skip link present on ${route}`).toBeAttached();

      const href = await skipLink.getAttribute("href");
      expect(href, `Skip link href on ${route}`).toMatch(/^#main(-content)?$/);

      const targetEl = page.locator(href!);
      await expect(targetEl, `Skip link target ${href} exists on ${route}`).toBeAttached();

      // Focus skip link, verify it becomes visible, and activate it
      await skipLink.focus();
      await expect(skipLink).toBeFocused();
      const box = await skipLink.boundingBox();
      expect(box, `Focused skip link visible box on ${route}`).not.toBeNull();
      expect(box!.width).toBeGreaterThan(20);
      expect(box!.height).toBeGreaterThan(16);

      await page.keyboard.press("Enter");

      // Focus should land on #main / #main-content or the next Tab press enters <main>
      const landedInsideMain = await page.evaluate((targetSelector) => {
        const active = document.activeElement;
        const main = document.querySelector("main");
        const target = document.querySelector(targetSelector);
        if (!active || !main) return false;
        return active === target || active === main || main.contains(active);
      }, href!);

      if (!landedInsideMain) {
        await page.keyboard.press("Tab");
        const tabInsideMain = await page.evaluate(() => {
          const active = document.activeElement;
          const main = document.querySelector("main");
          return Boolean(active && main && (active === main || main.contains(active)));
        });
        expect(
          tabInsideMain,
          `Activating skip link on ${route} must move keyboard focus into <main>`,
        ).toBe(true);
      }
    }
  });
});
