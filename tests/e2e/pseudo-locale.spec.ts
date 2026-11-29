import { expect, test } from "@playwright/test";

// Layout test with the pseudo-locale (+35 %, accented). Served by scripts/serve-pseudo.ts on port 3101.
const PSEUDO = "http://localhost:3101";

test.describe("pseudo-locale layout", () => {
  test("lang stays en-XA and nothing overflows at 320 px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of ["/", "/start", "/about"]) {
      await page.goto(PSEUDO + path);
      await expect(page.locator("html")).toHaveAttribute("lang", "en-XA");
      // NOTE: pages still render inline copy instead of the message catalogue (t()), so accented text is not asserted here;
      // the pseudo transform itself is covered by tests/unit/i18n.test.ts. This test guards the lang tag and 320 px overflow.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    // Plural forms 0/1/2 are covered by tests/unit/i18n.test.ts (the real landing never shows those counts).
  });
});
