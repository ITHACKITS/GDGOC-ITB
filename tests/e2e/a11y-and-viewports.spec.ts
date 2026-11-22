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

const MATRIX_ROUTES = ["/", "/start", "/plans", "/map", "/about"] as const;

test.describe("Accessibility (WCAG 2.2 / Axe), Viewport Matrix, 200% Zoom & Skip Links", () => {
  test("axe-core WCAG 2.0/2.1/2.2 AA audit reports 0 violations across core routes", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });

    const auditRoutes = [
      { label: "Landing /", url: "/" },
      { label: "Start /start", url: "/start" },
      { label: "Agent Office /office", url: "/office" },
      { label: "Plans /plans", url: "/plans" },
      { label: "Map /map", url: "/map" },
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

    await page.goto("/plans", { waitUntil: "networkidle" });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const reducedRes = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(reducedRes.violations, "axe violations under reducedMotion: reduce").toEqual([]);

    await page.emulateMedia({ reducedMotion: "no-preference", forcedColors: "active" });
    const forcedRes = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(forcedRes.violations, "axe violations under forcedColors: active").toEqual([]);
  });

  test("viewport matrix: 0 horizontal page scroll across all 9 viewports on core routes", async ({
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

  test("200% text-only zoom at 1280x800 causes 0 horizontal overflow on /, /start, and /about", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const route of ["/", "/start", "/about"] as const) {
      await page.goto(route, { waitUntil: "networkidle" });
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

  test("skip links exist and bypass navigation to main content on core routes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });

    for (const route of ["/", "/about", "/start", "/plans"] as const) {
      await page.goto(route, { waitUntil: "networkidle" });

      const skipLink = page
        .locator('a.skip-link, a[href="#main"], a[href="#main-content"]')
        .first();
      await expect(skipLink, `Skip link present on ${route}`).toBeAttached();

      const href = await skipLink.getAttribute("href");
      expect(href, `Skip link href on ${route}`).toMatch(/^#main(-content)?$/);

      const targetEl = page.locator(href!);
      await expect(targetEl, `Skip link target ${href} exists on ${route}`).toBeAttached();
    }
  });
});
