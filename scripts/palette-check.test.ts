import { mkdtempSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { SELF_TEST_CASES, checkPaths, checkSource, runSelfTest } from "./palette-check";
import { PALETTE } from "./palette";

const TSX_CLI = resolve("node_modules/tsx/dist/cli.mjs");

describe("palette-check", () => {
  it("self-test cases all behave as expected", () => {
    const r = runSelfTest();
    expect(r.ok, r.lines.filter((l) => l.startsWith("FAIL")).join("\n")).toBe(true);
    expect(SELF_TEST_CASES.filter((c) => c.expectViolations).length).toBeGreaterThanOrEqual(10);
  });

  it("fails an off-palette hex in each required context", () => {
    expect(checkSource("a.svg", '<rect fill="#123456"/>')).toHaveLength(1);
    expect(checkSource("a.svg", '<rect stroke="#123456"/>')).toHaveLength(1);
    expect(checkSource("a.svg", '<stop stop-color="#123456"/>')).toHaveLength(1);
    expect(checkSource("a.svg", '<feFlood flood-color="#123456"/>')).toHaveLength(1);
    expect(checkSource("a.html", '<p style="color:#123456">x</p>')).toHaveLength(1);
    expect(checkSource("a.svg", "<style>.a{fill:#123456}</style>")).toHaveLength(1);
  });

  it("the CLI exits non-zero on an off-palette fixture and zero on a clean one", () => {
    const dir = mkdtempSync(join(tmpdir(), "palette-"));
    try {
      const bad = join(dir, "bad.svg");
      writeFileSync(bad, '<svg><rect fill="#FF00FF"/></svg>');
      const run = (p: string) => spawnSync(process.execPath, [TSX_CLI, "scripts/palette-check.ts", p], { encoding: "utf8" });
      expect(run(bad).status).toBe(1);
      const good = join(dir, "good.svg");
      writeFileSync(good, '<svg><rect fill="#F5EAE3" stroke="currentColor"/></svg>');
      expect(run(good).status).toBe(0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("the project's own sources are clean", () => {
    const { files, violations } = checkPaths([
      "frontend/app",
      "frontend/components",
      "frontend/styles",
      "frontend/lib",
      "frontend/public",
      "backend/src",
      "shared/src",
    ]);
    expect(files).toBeGreaterThan(3);
    expect(violations).toEqual([]);
  });

  it("every hex in frontend/styles/tokens.css is in the independent palette", () => {
    const css = readFileSync("frontend/styles/tokens.css", "utf8");
    const hexes = [...css.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase());
    expect(hexes.length).toBeGreaterThan(20);
    for (const h of hexes) expect(PALETTE.has(h), h).toBe(true);
  });
});
