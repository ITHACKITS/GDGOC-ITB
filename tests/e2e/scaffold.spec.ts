import { expect, test } from "@playwright/test";

test("health route reports build, dataset and llm state", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  const body = await res.json();
  expect(body).toMatchObject({ ok: true, llm: "off" });
  expect(typeof body.build).toBe("string");
  expect(typeof body.dataset).toBe("string");
  expect(body.dataset).not.toBe("unversioned");
  expect(body.dataset).not.toBe("unavailable");
});

test("security headers are set and the viewport meta allows zoom", async ({ page }) => {
  const res = await page.goto("/");
  const csp = res?.headers()["content-security-policy"] ?? "";
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-ancestors 'none'");
  const viewport = await page.locator('meta[name="viewport"]').getAttribute("content");
  expect(viewport).not.toMatch(/user-scalable|maximum-scale/i);
});

test("sprite symbol renders with a real box", async ({ page }) => {
  await page.goto("/");
  const box = await page.getByTestId("sprite-use").boundingBox();
  expect(box?.width).toBeGreaterThan(10);
  expect(box?.height).toBeGreaterThan(10);
  const painted = await page.evaluate(() => {
    const use = document.querySelector('[data-testid="sprite-use"] use') as SVGUseElement;
    const ref = document.querySelector(use.getAttribute("href") as string) as SVGSymbolElement | null;
    return ref !== null && ref.querySelectorAll("rect").length === 2;
  });
  expect(painted).toBe(true);
});

test("fonts are self-hosted: no request leaves the origin", async ({ page }) => {
  const foreign: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.origin !== new URL(page.url() === "about:blank" ? "http://localhost:3100" : page.url()).origin) foreign.push(r.url());
  });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  expect(foreign).toEqual([]);
});

for (const width of [320, 375]) {
  test(`no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const path of ["/", "/hall", "/about"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
}

test("landing preloads exactly one font file (spec 0.15 row 8a; LCP is the H1)", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const preloads = [...html.matchAll(/<link\b[^>]*>/g)]
    .map((m) => m[0])
    .filter((tag) => /rel="preload"/.test(tag) && /as="font"/.test(tag));
  expect(preloads, preloads.join("\n")).toHaveLength(1);
  expect(preloads[0]).toMatch(/\.woff2/);
});
