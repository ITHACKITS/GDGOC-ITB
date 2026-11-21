import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: ["e2e/**/*.spec.ts", "a11y/**/*.spec.ts"],
  fullyParallel: true,
  workers: 2, // 6 workers across 3 engines made Firefox time out on this Windows machine (see step 0 evidence)
  reporter: [["list"]],
  webServer: [
    {
      command: "pnpm build && pnpm exec next start frontend -p 3100",
      url: "http://localhost:3100/api/health",
      reuseExistingServer: true,
      timeout: 240_000,
    },
    {
      command: "pnpm exec tsx scripts/serve-pseudo.ts",
      url: "http://localhost:3101/api/health",
      reuseExistingServer: true,
      timeout: 240_000,
    },
    {
      command: "pnpm exec tsx scripts/serve-dev-pages.ts",
      url: "http://localhost:3102/api/health",
      reuseExistingServer: true,
      timeout: 240_000,
      env: { OVERSEAS_DEV_PAGES: "1", PLAYWRIGHT_WAIT_BASE: "1" },
    },
  ],
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3100" } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], baseURL: "http://localhost:3100" } },
    { name: "webkit", use: { ...devices["Desktop Safari"], baseURL: "http://localhost:3100" } },
  ],
});
