import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  SVG_ELEMENT_BUDGET,
  analyzeSvgSource,
  checkSvgBudget,
} from "./check-svg-budget";

const TSX_CLI = resolve("node_modules/tsx/dist/cli.mjs");

describe("check-svg-budget", () => {
  it("counts direct rendered SVG elements and excludes definition containers", () => {
    const tsx = `
      export function HallScene() {
        return (
          <svg viewBox="0 0 1100 760" data-testid="hall-scene-svg">
            <defs>
              <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse">
                <path d="M0 0 L8 8" />
                <path d="M8 0 L0 8" />
              </pattern>
            </defs>
            <g>
              <rect x="0" y="0" width="1100" height="760" fill="url(#hatch)" />
              <path d="M10 10 L100 10" />
              <circle cx="50" cy="50" r="10" />
            </g>
          </svg>
        );
      }
    `;
    const res = analyzeSvgSource("HallScene.tsx", tsx);
    expect(res.hasSvg).toBe(true);
    expect(res.patternCount).toBe(1);
    expect(res.directElementCount).toBe(4); // g, rect, path, circle
    expect(res.useCount).toBe(0);
    expect(res.totalRenderedElements).toBe(4);
    expect(res.withinBudget).toBe(true);
  });

  it("expands <use> references against local <symbol> definitions toward the 1,500 cap", () => {
    const fortyPaths = Array.from({ length: 40 }, (_, i) => `<path d="M0 ${i} L10 ${i}" />`).join(
      "\n",
    );
    const tsx = `
      export function HallScene() {
        return (
          <svg viewBox="0 0 1100 760">
            <defs>
              <symbol id="desk-complex">${fortyPaths}</symbol>
            </defs>
            <use href="#desk-complex" x="10" y="10" />
            <use href="#desk-complex" x="200" y="10" />
          </svg>
        );
      }
    `;
    const res = analyzeSvgSource("HallScene.tsx", tsx);
    expect(res.symbolCount).toBe(1);
    expect(res.useCount).toBe(2);
    expect(res.useExpandedCount).toBe(80);
    expect(res.totalRenderedElements).toBe(80);
    expect(res.withinBudget).toBe(true);
  });

  it("fails when expanded SVG element count exceeds 1,500", () => {
    const fortyPaths = Array.from({ length: 40 }, (_, i) => `<path d="M0 ${i} L10 ${i}" />`).join(
      "\n",
    );
    const thirtyEightUses = Array.from(
      { length: 38 },
      (_, i) => `<use href="#heavy" x="${i * 10}" y="0" />`,
    ).join("\n");
    const tsx = `
      export function HeavyHall() {
        return (
          <svg viewBox="0 0 1100 760">
            <defs><symbol id="heavy">${fortyPaths}</symbol></defs>
            ${thirtyEightUses}
          </svg>
        );
      }
    `;
    const res = analyzeSvgSource("HeavyHall.tsx", tsx);
    expect(res.totalRenderedElements).toBe(1520);
    expect(res.budget).toBe(SVG_ELEMENT_BUDGET);
    expect(res.withinBudget).toBe(false);
  });

  it("gracefully skips missing default file unless strictMissing is set", () => {
    const missing = join(tmpdir(), `nonexistent-hall-${Date.now()}.tsx`);
    const soft = checkSvgBudget({ filePath: missing, strictMissing: false });
    expect(soft.status).toBe("skipped_missing");

    const strict = checkSvgBudget({ filePath: missing, strictMissing: true });
    expect(strict.status).toBe("fail");
  });

  it("CLI exits 0 on valid SVG within budget and 1 when exceeding budget", () => {
    const dir = mkdtempSync(join(tmpdir(), "svg-budget-"));
    try {
      const okFile = join(dir, "OkScene.tsx");
      writeFileSync(
        okFile,
        `export function Ok() { return <svg><rect width="10" height="10" /></svg>; }`,
      );
      const okRun = spawnSync(process.execPath, [TSX_CLI, "scripts/check-svg-budget.ts", okFile], {
        encoding: "utf8",
      });
      expect(okRun.status).toBe(0);
      expect(okRun.stdout).toContain("PASS");

      const bigFile = join(dir, "BigScene.tsx");
      const rects = Array.from({ length: 1505 }, () => `<rect width="1" height="1" />`).join("");
      writeFileSync(bigFile, `export function Big() { return <svg>${rects}</svg>; }`);
      const bigRun = spawnSync(
        process.execPath,
        [TSX_CLI, "scripts/check-svg-budget.ts", bigFile],
        { encoding: "utf8" },
      );
      expect(bigRun.status).toBe(1);
      expect(bigRun.stderr).toContain("FAIL");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
