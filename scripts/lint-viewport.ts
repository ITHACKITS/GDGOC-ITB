/**
 * CI lint (spec 0.9 UI language, desain 12 Text): the viewport meta never contains user-scalable=no or maximum-scale.
 * Replaces the `rg` one-liner so it runs without ripgrep. Also catches the Next.js Viewport object keys.
 * Usage: tsx scripts/lint-viewport.ts [paths...]
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const FORBIDDEN = /user-scalable|maximum-scale|minimum-scale|userScalable|maximumScale|minimumScale/i;
const EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".html", ".css", ".json"]);
const SKIP = new Set(["node_modules", ".next", ".git", "test-results", "playwright-report"]);

export function lintText(text: string): { line: number; text: string }[] {
  return text
    .split(/\r?\n/)
    .map((l, i) => ({ line: i + 1, text: l }))
    .filter((l) => FORBIDDEN.test(l.text));
}

function walk(dir: string, out: string[]) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (!SKIP.has(name)) walk(p, out);
    } else if (EXT.has(extname(name))) out.push(p);
  }
}

function main() {
  const roots = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const files: string[] = [];
  for (const r of roots.length
    ? roots
    : ["frontend/app", "frontend/components", "frontend/lib", "frontend/public", "frontend/styles", "backend/src"]) {
    try {
      if (statSync(r).isDirectory()) walk(r, files);
      else files.push(r);
    } catch {
      /* missing root */
    }
  }
  let bad = 0;
  for (const f of files) {
    for (const hit of lintText(readFileSync(f, "utf8"))) {
      bad++;
      console.error(`${relative(process.cwd(), resolve(f))}:${hit.line}  ${hit.text.trim()}`);
    }
  }
  console.log(`lint-viewport: ${files.length} files scanned, ${bad} forbidden viewport setting(s)`);
  process.exit(bad ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
