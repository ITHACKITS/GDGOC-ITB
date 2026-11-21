/**
 * Reproduces the desain.md section 8.1 contrast table with the WCAG 2.x relative-luminance formula
 * and asserts every published ratio (rounded to 2 decimals). Exit 1 on any mismatch.
 * Usage: tsx scripts/contrast.ts
 */
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { AGENT_TABS, DARK_PIXEL_TOKENS, POSTCARD_TOKENS, TOKENS, VERDICTS } from "./palette";

function lin(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
export function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
export function ratio(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}
const r2 = (n: number) => Math.round(n * 100) / 100;

const T = TOKENS;
const GOLD_LEAF = "#B08A2E"; // desain 8.1 row only; not a palette colour

type Row = { name: string; fg: string; bg: string; expected: number };
export const ROWS: Row[] = [
  { name: "verdict Met text on fill", fg: VERDICTS.met.ink, bg: VERDICTS.met.fill, expected: 7.16 },
  { name: "verdict Partly met text on fill", fg: VERDICTS.partly.ink, bg: VERDICTS.partly.fill, expected: 6.94 },
  { name: "verdict Missing text on fill", fg: VERDICTS.missing.ink, bg: VERDICTS.missing.fill, expected: 5.5 },
  { name: "verdict Unknown text on fill", fg: VERDICTS.unknown.ink, bg: VERDICTS.unknown.fill, expected: 7.21 },
  { name: "verdict N/A text on fill", fg: VERDICTS.na.ink, bg: VERDICTS.na.fill, expected: 5.75 },
  { name: "ink on paper", fg: T.ink, bg: T.paper, expected: 13.21 },
  { name: "ink on gum", fg: T.ink, bg: T.gum, expected: 14.52 },
  { name: "ink-soft on paper", fg: T["ink-soft"], bg: T.paper, expected: 7.23 },
  { name: "ink-soft on parch", fg: T["ink-soft"], bg: T.parch, expected: 5.69 },
  { name: "ink-soft on parch-2", fg: T["ink-soft"], bg: T["parch-2"], expected: 5.04 },
  { name: "ink-muted on gum", fg: T["ink-muted"], bg: T.gum, expected: 5.49 },
  { name: "ink-muted on paper", fg: T["ink-muted"], bg: T.paper, expected: 4.99 },
  { name: "ink-muted on parch (fails)", fg: T["ink-muted"], bg: T.parch, expected: 3.93 },
  { name: "gum on harbour", fg: T.gum, bg: T.harbour, expected: 10.62 },
  { name: "parch on harbour", fg: T.parch, bg: T.harbour, expected: 7.6 },
  { name: "mustard on harbour", fg: T.mustard, bg: T.harbour, expected: 5.81 },
  { name: "gum on airmail-red", fg: T.gum, bg: T["airmail-red"], expected: 5.87 },
  { name: "airmail-blue on gum", fg: T["airmail-blue"], bg: T.gum, expected: 8.12 },
  { name: "cancel-ink on gum", fg: T["cancel-ink"], bg: T.gum, expected: 8.71 },
  { name: "sage-fill on paper", fg: T["sage-fill"], bg: T.paper, expected: 4.59 },
  { name: "rose-fill on paper (fails)", fg: T["rose-fill"], bg: T.paper, expected: 2.4 },
  { name: "mustard on paper (fails)", fg: T.mustard, bg: T.paper, expected: 1.66 },
  { name: "gold leaf on harbour (fails)", fg: GOLD_LEAF, bg: T.harbour, expected: 3.55 },
  { name: "ink on harbour (fails)", fg: T.ink, bg: T.harbour, expected: 1.37 },
  { name: "parch-2 on paper", fg: T["parch-2"], bg: T.paper, expected: 1.43 },
  { name: "airmail-red on paper", fg: T["airmail-red"], bg: T.paper, expected: 5.34 },
  { name: "airmail-red on parch (fails)", fg: T["airmail-red"], bg: T.parch, expected: 4.2 },
  { name: "airmail-red on parch-2 (fails)", fg: T["airmail-red"], bg: T["parch-2"], expected: 3.73 },
  { name: "airmail-red on harbour (fails)", fg: T["airmail-red"], bg: T.harbour, expected: 1.81 },
  { name: "airmail-blue on paper", fg: T["airmail-blue"], bg: T.paper, expected: 7.39 },
  { name: "airmail-blue on harbour (fails)", fg: T["airmail-blue"], bg: T.harbour, expected: 1.31 },
  { name: "airmail-blue on parch", fg: T["airmail-blue"], bg: T.parch, expected: 5.81 },
  { name: "gum against paper", fg: T.gum, bg: T.paper, expected: 1.1 },
  { name: "verdict ink Missing on gum", fg: VERDICTS.missing.ink, bg: T.gum, expected: 7.22 },
  { name: "verdict ink N/A on gum", fg: VERDICTS.na.ink, bg: T.gum, expected: 7.26 },
  { name: "verdict ink Partly met on gum", fg: VERDICTS.partly.ink, bg: T.gum, expected: 8.7 },
  { name: "verdict ink Met on gum", fg: VERDICTS.met.ink, bg: T.gum, expected: 8.78 },
  { name: "verdict ink Unknown on gum", fg: VERDICTS.unknown.ink, bg: T.gum, expected: 8.98 },
  { name: "verdict ink Missing on parch", fg: VERDICTS.missing.ink, bg: T.parch, expected: 5.17 },
  { name: "verdict ink N/A on parch", fg: VERDICTS.na.ink, bg: T.parch, expected: 5.2 },
  { name: "verdict ink Partly met on parch", fg: VERDICTS.partly.ink, bg: T.parch, expected: 6.23 },
  { name: "verdict ink Met on parch", fg: VERDICTS.met.ink, bg: T.parch, expected: 6.28 },
  { name: "verdict ink Unknown on parch", fg: VERDICTS.unknown.ink, bg: T.parch, expected: 6.43 },
  { name: "unknown ink on plum-fill (same value)", fg: VERDICTS.unknown.ink, bg: T["plum-fill"], expected: 1 },
  { name: "postcard ink on paper", fg: POSTCARD_TOKENS.ink, bg: POSTCARD_TOKENS.paper, expected: 11.65 },
  { name: "postcard paper on primary hover", fg: POSTCARD_TOKENS.paper, bg: POSTCARD_TOKENS["primary-hover"], expected: 8.31 },
  { name: "postcard ink on secondary hover", fg: POSTCARD_TOKENS.ink, bg: POSTCARD_TOKENS["secondary-hover"], expected: 12.2 },
  { name: "postcard harbour blue on paper", fg: POSTCARD_TOKENS.harbour, bg: POSTCARD_TOKENS.paper, expected: 6.88 },
  { name: "postcard vermilion on paper (non-text)", fg: POSTCARD_TOKENS.vermilion, bg: POSTCARD_TOKENS.paper, expected: 3.01 },
  { name: "postcard teal on paper (lamp fill)", fg: POSTCARD_TOKENS.teal, bg: POSTCARD_TOKENS.paper, expected: 2.57 },
  { name: "postcard gold on paper (illustration)", fg: POSTCARD_TOKENS.gold, bg: POSTCARD_TOKENS.paper, expected: 2 },
  { name: "dark pixel cream on obsidian", fg: DARK_PIXEL_TOKENS.cream, bg: DARK_PIXEL_TOKENS.obsidian, expected: 16.89 },
  { name: "dark pixel muted on obsidian", fg: DARK_PIXEL_TOKENS.muted, bg: DARK_PIXEL_TOKENS.obsidian, expected: 10.34 },
  { name: "dark pixel cyan on obsidian", fg: DARK_PIXEL_TOKENS.cyan, bg: DARK_PIXEL_TOKENS.obsidian, expected: 8.6 },
  { name: "dark pixel vermilion on obsidian", fg: DARK_PIXEL_TOKENS.vermilion, bg: DARK_PIXEL_TOKENS.obsidian, expected: 5.12 },
  { name: "dark pixel gold on obsidian", fg: DARK_PIXEL_TOKENS.gold, bg: DARK_PIXEL_TOKENS.obsidian, expected: 10.74 },
  { name: "dark pixel teal on obsidian", fg: DARK_PIXEL_TOKENS.teal, bg: DARK_PIXEL_TOKENS.obsidian, expected: 5.99 },
  { name: "dark pixel cream on surface", fg: DARK_PIXEL_TOKENS.cream, bg: DARK_PIXEL_TOKENS.surface, expected: 16.1 },
  { name: "dark pixel muted on surface", fg: DARK_PIXEL_TOKENS.muted, bg: DARK_PIXEL_TOKENS.surface, expected: 9.86 },
  { name: "dark pixel cyan on surface", fg: DARK_PIXEL_TOKENS.cyan, bg: DARK_PIXEL_TOKENS.surface, expected: 8.2 },
  { name: "dark pixel vermilion on surface", fg: DARK_PIXEL_TOKENS.vermilion, bg: DARK_PIXEL_TOKENS.surface, expected: 4.88 },
  { name: "dark pixel gold on surface", fg: DARK_PIXEL_TOKENS.gold, bg: DARK_PIXEL_TOKENS.surface, expected: 10.23 },
  { name: "dark pixel teal on surface", fg: DARK_PIXEL_TOKENS.teal, bg: DARK_PIXEL_TOKENS.surface, expected: 5.71 },
];

export type Failure = { name: string; got: number; expected: string };

export function runAll(): { lines: string[]; failures: Failure[] } {
  const lines: string[] = [];
  const failures: Failure[] = [];
  for (const row of ROWS) {
    const got = r2(ratio(row.fg, row.bg));
    const ok = got === row.expected;
    if (!ok) failures.push({ name: row.name, got, expected: String(row.expected) });
    lines.push(`${ok ? "ok  " : "FAIL"} ${row.name.padEnd(42)} ${row.fg} on ${row.bg}  computed ${got.toFixed(2)}  published ${row.expected.toFixed(2)}`);
  }

  // Ranges and floors stated in desain 8.1.
  const inkVals = Object.values(VERDICTS).map((v) => v.ink);
  const vignette = [T["sage-fill"], T["rose-fill"], T.harbour];
  const vig = inkVals.flatMap((i) => vignette.map((bgc) => r2(ratio(i, bgc))));
  const vigRange = [Math.min(...vig), Math.max(...vig)];
  const vigOk = vigRange[0] === 1.18 && vigRange[1] === 3.41;
  if (!vigOk) failures.push({ name: "verdict ink on vignette fills range", got: vigRange[0], expected: "1.18 to 3.41" });
  lines.push(`${vigOk ? "ok  " : "FAIL"} verdict ink on vignette fills (sage, rose, harbour) range computed ${vigRange[0].toFixed(2)} to ${vigRange[1].toFixed(2)}  published 1.18 to 3.41`);

  const tabMin = Math.min(...Object.values(AGENT_TABS).map((c) => ratio(T.gum, c)));
  const tabOk = r2(tabMin) >= 6.15;
  if (!tabOk) failures.push({ name: "agent tab colours on gum minimum", got: r2(tabMin), expected: ">= 6.15" });
  lines.push(`${tabOk ? "ok  " : "FAIL"} agent tab colours, gum text, minimum computed ${r2(tabMin).toFixed(2)}  published at least 6.15`);

  const chipMin = Math.min(...Object.values(VERDICTS).map((v) => ratio(v.ink, v.fill)));
  const chipOk = r2(chipMin) >= 5.5;
  if (!chipOk) failures.push({ name: "chip border on fill minimum", got: r2(chipMin), expected: ">= 5.5" });
  lines.push(`${chipOk ? "ok  " : "FAIL"} chip borders (verdict ink on pale fill) minimum computed ${r2(chipMin).toFixed(2)}  published at least 5.5`);

  const focusMin = Math.min(ratio(T.ink, T.gum), ratio(T.ink, T.paper));
  const focusOk = r2(focusMin) >= 13.21;
  if (!focusOk) failures.push({ name: "focus ring ink on gum/paper", got: r2(focusMin), expected: ">= 13.21" });
  lines.push(`${focusOk ? "ok  " : "FAIL"} focus ring ink on gum and paper minimum computed ${r2(focusMin).toFixed(2)}  published 13.21 to 14.52`);
  return { lines, failures };
}

function main() {
  const { lines, failures } = runAll();
  console.log(lines.join("\n"));
  if (failures.length) {
    console.error(`\ncontrast: ${failures.length} mismatch(es) against desain.md section 8.1`);
    for (const f of failures) console.error(`  ${f.name}: computed ${f.got}, published ${f.expected}`);
    process.exit(1);
  }
  console.log(`\ncontrast: all ${lines.length} published ratios reproduced`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
