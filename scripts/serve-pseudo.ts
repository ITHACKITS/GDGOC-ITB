/**
 * Builds and serves the app with the pseudo-locale (NEXT_PUBLIC_LOCALE=pseudo is inlined at build time) on port 3101,
 * in its own dist dir, for the Playwright layout test (spec step 0).
 */
import { spawnSync, spawn } from "node:child_process";
import { resolve } from "node:path";

const NEXT_BIN = resolve("node_modules/next/dist/bin/next");
const env = { ...process.env, NEXT_PUBLIC_LOCALE: "pseudo", NEXT_DIST_DIR: ".next-pseudo" };
const build = spawnSync(process.execPath, [NEXT_BIN, "build", "frontend"], { env, stdio: "inherit" });
if (build.status !== 0) process.exit(build.status ?? 1);
const server = spawn(process.execPath, [NEXT_BIN, "start", "frontend", "-p", "3101"], { env, stdio: "inherit" });
server.on("exit", (c) => process.exit(c ?? 0));
