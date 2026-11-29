import { scryptSync } from "node:crypto";
import { mkdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Hermetic test server: LLM kill switch on, throw-away data dir, known admin credentials,
// trusted proxy headers so each test can use its own rate-limit bucket via x-real-ip.
export const E2E_ADMIN_EMAIL = "e2e-admin@overseas.test";
export const E2E_ADMIN_PASSWORD = "E2e-Admin-Pass-2026";
const DATA_DIR = path.join(os.tmpdir(), "overseas-e2e-data");
mkdirSync(DATA_DIR, { recursive: true });
const ADMIN_SALT = "00112233445566778899aabbccddeeff";
const E2E_ENV = {
  OVERSEAS_LLM: "off",
  OVERSEAS_TRUST_PROXY: "1",
  OVERSEAS_DATA_DIR: DATA_DIR,
  OVERSEAS_SESSION_SECRET: "e2e-session-secret-0123456789abcdef0123456789",
  OVERSEAS_ADMIN_EMAIL: E2E_ADMIN_EMAIL,
  OVERSEAS_ADMIN_PASSWORD_HASH: `${ADMIN_SALT}:${scryptSync(E2E_ADMIN_PASSWORD, ADMIN_SALT, 64).toString("hex")}`,
  GEMINI_API_KEY: "",
  ANTHROPIC_API_KEY: "",
};


export default defineConfig({
  testDir: "tests",
  testMatch: ["e2e/**/*.spec.ts", "a11y/**/*.spec.ts"],
  fullyParallel: true,
  workers: 2, // 6 workers across 3 engines made Firefox time out on this Windows machine (see step 0 evidence)
  reporter: [["list"]],
  // E2E_NO_PSEUDO=1 skips the pseudo-locale server (needed only by the layout test), for fast feature runs.
  webServer: [
    {
      command: "pnpm build && pnpm exec next start frontend -p 3100",
      url: "http://localhost:3100/api/health",
      reuseExistingServer: true,
      timeout: 240_000,
      env: E2E_ENV,
    },
    {
      command: "pnpm exec tsx scripts/serve-pseudo.ts",
      url: "http://localhost:3101/api/health",
      reuseExistingServer: true,
      timeout: 240_000,
    },
  ].filter((_, i) => !(i === 1 && process.env.E2E_NO_PSEUDO === "1")),
  projects: [
    { name: "chromium", testIgnore: "**/features/**", use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3100" } },
    { name: "firefox", testIgnore: "**/features/**", use: { ...devices["Desktop Firefox"], baseURL: "http://localhost:3100" } },
    { name: "webkit", testIgnore: "**/features/**", use: { ...devices["Desktop Safari"], baseURL: "http://localhost:3100" } },
    // Feature/security e2e (tests/e2e/features): chromium only, one worker per file group, long timeout.
    { name: "features", testMatch: "e2e/features/**/*.spec.ts", timeout: 90_000, use: { ...devices["Desktop Chrome"], baseURL: "http://localhost:3100" } },
  ],
});
