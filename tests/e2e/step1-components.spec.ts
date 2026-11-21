import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const DEV_ORIGIN = "http://localhost:3102";
const EVIDENCE_DIR = resolve(".claude/handoff/overseas-build/evidence");

const POSTMARK_TEST_IDS = [
  "postmark-met",
  "postmark-partly",
  "postmark-not_met",
  "postmark-unknown",
  "postmark-not_applicable",
] as const;

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

test.describe("Step 1 /dev/components gate, postmark render gate, and axe audit", () => {
  test("production server (:3100) returns HTTP 404 for /dev/components when OVERSEAS_DEV_PAGES is unset", async ({
    request,
  }) => {
    const res = await request.get("/dev/components");
    expect(res.status()).toBe(404);
  });

  test("dev-pages server (:3102) serves /dev/components with noindex, zero CSP console errors, and clean cross-engine postmarks", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    const response = await page.goto(`${DEV_ORIGIN}/dev/components`, {
      waitUntil: "networkidle",
    });
    expect(response?.status()).toBe(200);

    const cspHeader = response?.headers()["content-security-policy"] ?? "";
    expect(cspHeader).toContain("default-src 'self'");
    expect(cspHeader).toContain("style-src 'self'");
    expect(cspHeader).toContain("frame-ancestors 'none'");

    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robotsMeta).toMatch(/noindex/i);
    expect(robotsMeta).toMatch(/nofollow/i);

    await page.evaluate(() => document.fonts.ready);

    // Zero CSP or runtime console errors on static-compatible Next.js hydration
    const cspErrors = consoleErrors.filter((line) =>
      /content security policy|csp|refused to execute|refused to apply/i.test(line),
    );
    expect(cspErrors, `CSP console errors: ${cspErrors.join("; ")}`).toEqual([]);
    expect(pageErrors, `Page errors: ${pageErrors.join("; ")}`).toEqual([]);

    // Verify all 5 postmark templates: field >= 56x56px, date 2026-08-28, and every <text>/<textPath> fits inside the SVG ring
    for (const testId of POSTMARK_TEST_IDS) {
      const field = page.getByTestId(testId);
      await expect(field).toBeVisible();
      await expect(field).toContainText("2026-08-28");

      const fieldBox = await field.boundingBox();
      expect(fieldBox, `${testId} boundingBox`).not.toBeNull();
      expect(fieldBox!.width, `${testId} field width >= 56`).toBeGreaterThanOrEqual(56);
      expect(fieldBox!.height, `${testId} field height >= 56`).toBeGreaterThanOrEqual(56);

      const geometry = await field.evaluate((el) => {
        const svg = el.querySelector("svg") as SVGSVGElement | null;
        const outerRing = svg?.querySelector('[data-postmark-ring="outer"]') as SVGGraphicsElement | null;
        if (!svg || !outerRing) {
          return { ok: false, issues: ["Missing svg or outer ring element"] };
        }

        const ringBox = outerRing.getBBox();
        const svgRect = svg.getBoundingClientRect();
        const issues: string[] = [];
        const tol = 2.0; // SVG unit tolerance for font ascent/descent stroke metrics

        const texts = Array.from(svg.querySelectorAll("text"));
        if (texts.length === 0) {
          issues.push("No <text> elements found inside postmark SVG");
        }

        for (const textEl of texts) {
          const label = textEl.getAttribute("data-postmark-text") ?? textEl.textContent?.trim() ?? "text";
          const tBox = textEl.getBBox();
          if (tBox.width <= 0 || tBox.height <= 0) {
            issues.push(`${label}: empty getBBox (${tBox.width}x${tBox.height})`);
            continue;
          }
          const insideSvgRing =
            tBox.x >= ringBox.x - tol &&
            tBox.y >= ringBox.y - tol &&
            tBox.x + tBox.width <= ringBox.x + ringBox.width + tol &&
            tBox.y + tBox.height <= ringBox.y + ringBox.height + tol;

          if (!insideSvgRing) {
            issues.push(
              `${label}: text bbox [${tBox.x.toFixed(1)}, ${tBox.y.toFixed(1)}, ${(tBox.x + tBox.width).toFixed(1)}, ${(tBox.y + tBox.height).toFixed(1)}] outside ring [${ringBox.x.toFixed(1)}, ${ringBox.y.toFixed(1)}, ${(ringBox.x + ringBox.width).toFixed(1)}, ${(ringBox.y + ringBox.height).toFixed(1)}]`,
            );
          }

          const tRect = textEl.getBoundingClientRect();
          const rectTol = 3;
          const insideClientSvg =
            tRect.left >= svgRect.left - rectTol &&
            tRect.top >= svgRect.top - rectTol &&
            tRect.right <= svgRect.right + rectTol &&
            tRect.bottom <= svgRect.bottom + rectTol;

          if (!insideClientSvg) {
            issues.push(
              `${label}: client rect outside postmark SVG box`,
            );
          }
        }

        return { ok: issues.length === 0, issues };
      });

      expect(geometry.issues, `${testId} geometry issues`).toEqual([]);
      expect(geometry.ok).toBe(true);
    }

    // Archive cross-engine screenshot for Chromium, Firefox, and WebKit
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    const postmarkSection = page.locator('[aria-labelledby="sec-postmarks"]');
    await postmarkSection.scrollIntoViewIfNeeded();
    await postmarkSection.screenshot({
      path: resolve(EVIDENCE_DIR, `postmarks-${testInfo.project.name}.png`),
    });
  });

  test("axe-core WCAG 2.0/2.1/2.2 AA audit passes in default, forced-colors, and reduced-motion modes", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`${DEV_ORIGIN}/dev/components`, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);

    // (a) Default desktop
    const defaultResults = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(defaultResults.violations, "axe default desktop violations").toEqual([]);

    // (b) forced-colors: active
    await page.emulateMedia({ forcedColors: "active" });
    const forcedColorsResults = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(forcedColorsResults.violations, "axe forced-colors violations").toEqual([]);

    // (c) reducedMotion: reduce
    await page.emulateMedia({ forcedColors: "none", reducedMotion: "reduce" });
    const reducedMotionResults = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    expect(reducedMotionResults.violations, "axe reduced-motion violations").toEqual([]);
  });
});
