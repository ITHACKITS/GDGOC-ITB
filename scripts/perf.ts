/**
 * `pnpm perf`: reads budget.json and prints a table for the production build (run `pnpm build` first).
 * Measured here: script transfer size (gzip of the JS files each prerendered page references), font bytes, sprite gzip.
 * NOT measured here: CLS, LCP, INP. They need Lighthouse (mobile preset, simulated slow 4G), which is not installed;
 * spec 0.9 and 11.7 mark the flag names [VERIFY]. The table says "not measured" for them; it is not a claim.
 * Exit 1 when a measured value is over budget.
 *
 * Budget rows follow budget.json exactly:
 *   hall.scriptGzipKbIncludingReact      = /hall first-load scripts (gzip), React and Next runtime included
 *   landing.scriptGzipKbBeyondFramework  = gzip of the / scripts that are NOT in /about's script set
 *                                          (/about has no client island, so its script set is the framework baseline)
 *
 * Scripts tagged `noModule` (the legacy polyfill chunk) are not counted: browsers that run this app (ES modules)
 * never download them, and Next.js leaves them out of its own "First Load JS" figure. They are printed as
 * informational lines so nothing is hidden.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";

type Budget = {
  landing: { scriptGzipKbBeyondFramework: number; fontsKb: number };
  hall: { scriptGzipKbIncludingReact: number; fontsKb: number };
  spriteSheetGzipKb: number;
  cls: number;
};

const budget = JSON.parse(readFileSync(resolve("budget.json"), "utf8")) as Budget;
const kb = (n: number) => n / 1000;

type ScriptInfo = { src: string; gz: number; noModule: boolean };

function pageScripts(htmlPath: string): ScriptInfo[] {
  const html = readFileSync(htmlPath, "utf8");
  const seen = new Set<string>();
  const out: ScriptInfo[] = [];
  for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)) {
    const src = m[1];
    if (seen.has(src)) continue;
    seen.add(src);
    const rel = decodeURIComponent(src.split("?")[0].replace(/^\/_next\//, ""));
    const p = join("frontend", ".next", rel);
    if (!existsSync(p)) continue;
    out.push({ src, gz: gzipSync(readFileSync(p)).length, noModule: /\bnoModule\b/i.test(m[0]) });
  }
  return out;
}

const sum = (list: ScriptInfo[]) => list.reduce((n, x) => n + x.gz, 0);
const modern = (list: ScriptInfo[]) => list.filter((x) => !x.noModule);

function fontBytes(): number {
  const dir = resolve("frontend/app/fonts");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".woff2"))
    .reduce((n, f) => n + statSync(join(dir, f)).size, 0);
}

type Row = { metric: string; value: string; limit: string; status: "ok" | "OVER" | "not measured" };
const rows: Row[] = [];
const push = (metric: string, v: number | null, limit: number, unit: string) => {
  if (v === null) rows.push({ metric, value: "-", limit: `${limit} ${unit}`, status: "not measured" });
  else rows.push({ metric, value: `${v.toFixed(1)} ${unit}`, limit: `${limit} ${unit}`, status: v <= limit ? "ok" : "OVER" });
};

const builds: [string, string][] = [
  ["/", join("frontend", ".next", "server", "app", "index.html")],
  ["/hall", join("frontend", ".next", "server", "app", "hall.html")],
  ["/about", join("frontend", ".next", "server", "app", "about.html")],
];
if (!builds.every(([, p]) => existsSync(p))) {
  console.error("perf: production build output not found in frontend/.next/server/app. Run `pnpm build` first.");
  process.exit(2);
}
const land = pageScripts(builds[0][1]);
const hall = pageScripts(builds[1][1]);
const about = pageScripts(builds[2][1]);
const aboutSrcs = new Set(modern(about).map((x) => x.src));
const landingBeyond = modern(land).filter((x) => !aboutSrcs.has(x.src));
const hallBeyond = modern(hall).filter((x) => !aboutSrcs.has(x.src));

push("/hall first-load script (gzip, includes React and Next runtime)", kb(sum(modern(hall))), budget.hall.scriptGzipKbIncludingReact, "kB");
push("/ landing script beyond the framework (gzip, scripts not in /about)", kb(sum(landingBeyond)), budget.landing.scriptGzipKbBeyondFramework, "kB");
push("fonts, landing (woff2)", kb(fontBytes()), budget.landing.fontsKb, "kB");
push("fonts, /hall (woff2, latin only so far)", kb(fontBytes()), budget.hall.fontsKb, "kB");
const spriteMatch = /<svg class="sprite"[\s\S]*?<\/svg>/.exec(readFileSync(builds[0][1], "utf8"));
push("inline sprite sheet in / (gzip)", spriteMatch ? kb(gzipSync(Buffer.from(spriteMatch[0])).length) : null, budget.spriteSheetGzipKb, "kB");
push("CLS (Lighthouse)", null, budget.cls, "");

const w = Math.max(...rows.map((r) => r.metric.length));
console.log(`${"metric".padEnd(w)}  ${"value".padEnd(12)} ${"limit".padEnd(10)} status`);
for (const r of rows) console.log(`${r.metric.padEnd(w)}  ${r.value.padEnd(12)} ${r.limit.padEnd(10)} ${r.status}`);

const tail = (list: ScriptInfo[]) => list.map((x) => `${x.src.split("/").pop()} ${kb(x.gz).toFixed(1)}`).join(", ");
console.log("\ninfo (not budget rows):");
console.log(`  /about framework baseline ${kb(sum(modern(about))).toFixed(1)} kB gzip, ${modern(about).length} scripts, no client island: ${tail(modern(about))}`);
console.log(`  / first-load ${kb(sum(modern(land))).toFixed(1)} kB; scripts beyond /about: ${tail(landingBeyond) || "none"}`);
console.log(`  /hall scripts beyond /about ${kb(sum(hallBeyond)).toFixed(1)} kB: ${tail(hallBeyond)}`);
console.log(
  `  noModule legacy polyfill, not counted (not downloaded by ES-module browsers): / ${kb(sum(land.filter((x) => x.noModule))).toFixed(1)} kB, /hall ${kb(sum(hall.filter((x) => x.noModule))).toFixed(1)} kB, /about ${kb(sum(about.filter((x) => x.noModule))).toFixed(1)} kB; /hall counted the old way would be ${kb(sum(hall)).toFixed(1)} kB`,
);
console.log("\nNot a performance claim: sizes of this scaffold only; LCP, INP and CLS need Lighthouse (not installed).");
process.exit(rows.some((r) => r.status === "OVER") ? 1 : 0);
