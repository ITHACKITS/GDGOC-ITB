/**
 * Serves the existing .next production build on port 3102 with OVERSEAS_DEV_PAGES=1
 * so Playwright can audit /dev/components without enabling it on the main :3100 server.
 * When PLAYWRIGHT_WAIT_BASE=1 is set, waits for http://localhost:3100/api/health first
 * so the concurrent `pnpm build` from webServer #1 finishes before `next start -p 3102` boots.
 */
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const NEXT_BIN = resolve("node_modules/next/dist/bin/next");
const BASE_HEALTH_URL = "http://localhost:3100/api/health";

async function waitForBaseServer(timeoutMs = 180_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE_HEALTH_URL);
      if (res.ok) return;
    } catch {
      // Base server not ready yet; retry shortly.
    }
    await new Promise((r) => setTimeout(r, 750));
  }
  throw new Error(`Timed out waiting for ${BASE_HEALTH_URL}`);
}

async function main() {
  if (process.env.PLAYWRIGHT_WAIT_BASE === "1") {
    await waitForBaseServer();
  }
  const env = { ...process.env, OVERSEAS_DEV_PAGES: "1" };
  const server = spawn(process.execPath, [NEXT_BIN, "start", "frontend", "-p", "3102"], {
    env,
    stdio: "inherit",
  });
  server.on("exit", (code) => process.exit(code ?? 0));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
