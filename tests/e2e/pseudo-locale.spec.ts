import { expect, test } from "@playwright/test";

// Layout test with the pseudo-locale (+35 %, accented). Served by scripts/serve-pseudo.ts on port 3101.
const PSEUDO = "http://localhost:3101";

test.describe("pseudo-locale layout", () => {
  test("strings are accented, lang is en-XA and nothing overflows at 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of ["/", "/start", "/about"]) {
      await page.goto(PSEUDO + path);
      await expect(page.locator("html")).toHaveAttribute("lang", "en-XA");
      const h1 = await page.locator("h1").innerText();
      expect(h1).toMatch(/[ÅËÎØÛÑŠŽÇÝáéíöüýçñšž]/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    // Plural forms 0/1/2 are covered by tests/unit/i18n.test.ts (the real landing never shows those counts).
  });
});
