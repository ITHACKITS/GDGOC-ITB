/**
 * Palette check (spec 0.11, step 0). Fails on any colour outside the palette of scripts/palette.ts.
 * Covers: fill, stroke, stop-color, flood-color, lighting-color, color attributes (SVG and JSX camelCase),
 * inline style (HTML attribute and JSX style object), <style> blocks, and CSS files.
 * Allowed without a palette lookup: none, currentColor, transparent, inherit, initial, unset, url(#id), var(--x).
 * A hex with alpha is allowed when its RGB part is a palette colour or when alpha is 0 (fully transparent).
 *
 * Usage: tsx scripts/palette-check.ts [--self-test] [paths...]
 * Not covered yet (step 6): counting <use> expansion toward the 1,500-element hall SVG cap.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PALETTE } from "./palette";

export type Violation = { file: string; line: number; context: string; value: string; reason: string };

const COLOR_ATTRS = ["fill", "stroke", "stop-color", "flood-color", "lighting-color", "color", "stopColor", "floodColor", "lightingColor"];
const KEYWORDS_OK = new Set(["none", "currentcolor", "transparent", "inherit", "initial", "unset", "revert"]);
const NAMED = new Set(
  ("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen").split(" "),
);
const COLOR_PROPS = /^(color|background|background-color|background-image|border(-[a-z]+)*-color|border(-[a-z]+)?|outline(-color)?|fill|stroke|stop-color|flood-color|lighting-color|box-shadow|text-shadow|caret-color|accent-color|text-decoration(-color)?|column-rule(-color)?|filter|mask|mask-image)$/i;

function lineOf(text: string, index: number): number {
  let n = 1;
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
}

function expandHex(raw: string): string | null {
  let h = raw.slice(1).toLowerCase();
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join("");
  if (h.length !== 6 && h.length !== 8) return null;
  if (h.length === 8 && h.slice(6) === "00") return "transparent";
  return `#${h.slice(0, 6)}`;
}

function rgbToHex(fn: string): string | null {
  const m = /^(?:rgba?)\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(fn);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => Math.min(255, Number(x)));
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** Return a reason string if this single value (an attribute value or a CSS declaration value) breaks the palette, else null. */
function checkValue(value: string, mustBeColor: boolean): { value: string; reason: string }[] {
  const out: { value: string; reason: string }[] = [];
  const v = value.replace(/!important/i, "").trim();
  if (!v) return out;
  // Strip var() and url() before scanning, they are allowed.
  const scan = v.replace(/var\([^)]*\)/gi, " ").replace(/url\([^)]*\)/gi, " ");
  for (const m of scan.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const hex = expandHex(m[0]);
    if (hex === "transparent") continue;
    if (hex === null) out.push({ value: m[0], reason: "malformed hex colour" });
    else if (!PALETTE.has(hex)) out.push({ value: m[0], reason: "hex colour not in palette" });
  }
  for (const m of scan.matchAll(/\b(?:rgba?)\([^)]*\)/gi)) {
    const hex = rgbToHex(m[0]);
    if (hex === null || !PALETTE.has(hex)) out.push({ value: m[0], reason: "rgb() colour not in palette" });
  }
  for (const m of scan.matchAll(/\b(?:hsla?|hwb|lab|lch|oklab|oklch|color-mix|color)\([^)]*\)/gi)) {
    out.push({ value: m[0], reason: "functional colour is not allowed; use a palette token" });
  }
  if (mustBeColor) {
    const words = scan.replace(/[(),/]/g, " ").split(/\s+/).filter(Boolean);
    for (const w of words) {
      const lw = w.toLowerCase();
      if (NAMED.has(lw) && !KEYWORDS_OK.has(lw)) out.push({ value: w, reason: "named colour not in palette" });
    }
  }
  return out;
}

function checkDeclarations(css: string, baseOffset: number, text: string, file: string, ctx: string, acc: Violation[]) {
  for (const m of css.matchAll(/([a-zA-Z-]+)\s*:\s*([^;{}]+)/g)) {
    const prop = m[1];
    const isCustom = prop.startsWith("--");
    const colorish = COLOR_PROPS.test(prop) || isCustom;
    // Hex and rgb are checked in every declaration; named colours only in colour properties.
    for (const bad of checkValue(m[2], colorish && !isCustom)) {
      acc.push({ file, line: lineOf(text, baseOffset + (m.index ?? 0)), context: `${ctx} ${prop}`, ...bad });
    }
  }
}

export function checkSource(file: string, text: string): Violation[] {
  const acc: Violation[] = [];
  const ext = extname(file).toLowerCase();

  if (ext === ".css") {
    const stripped = text.replace(/\/\*[\s\S]*?\*\//g, (c) => " ".repeat(c.length));
    checkDeclarations(stripped, 0, text, file, "css", acc);
    return acc;
  }

  // Attributes: fill="..." / fill='...' / fill={"..."} / fill={'...'}
  const attrNames = COLOR_ATTRS.join("|");
  const attrRe = new RegExp(`(?<![\\w-])(${attrNames})\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*["'\`]([^"'\`]*)["'\`]\\s*\\})`, "g");
  for (const m of text.matchAll(attrRe)) {
    const val = m[2] ?? m[3] ?? m[4] ?? "";
    for (const bad of checkValue(val, true)) acc.push({ file, line: lineOf(text, m.index ?? 0), context: `attribute ${m[1]}`, ...bad });
  }

  // Inline style attribute: style="..." or style='...'
  for (const m of text.matchAll(/(?<![\w-])style\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const body = m[1] ?? m[2] ?? "";
    const start = (m.index ?? 0) + m[0].indexOf(body);
    checkDeclarations(body, start, text, file, "inline style", acc);
  }

  // JSX style objects: style={{ color: "#fff", stopColor: '...' }}
  for (const m of text.matchAll(/style\s*=\s*\{\{([\s\S]*?)\}\}/g)) {
    const body = m[1];
    const start = (m.index ?? 0) + m[0].indexOf(body);
    for (const p of body.matchAll(/([A-Za-z-]+)\s*:\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)/g)) {
      const prop = p[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
      const val = p[2] ?? p[3] ?? p[4] ?? "";
      const colorish = COLOR_PROPS.test(prop) || prop.startsWith("--");
      for (const bad of checkValue(val, colorish && !prop.startsWith("--"))) {
        acc.push({ file, line: lineOf(text, start + (p.index ?? 0)), context: `JSX style ${p[1]}`, ...bad });
      }
    }
  }

  // <style> blocks (HTML, SVG, or inside JSX template strings)
  for (const m of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) {
    const body = m[1].replace(/\/\*[\s\S]*?\*\//g, (c) => " ".repeat(c.length));
    const start = (m.index ?? 0) + m[0].indexOf(m[1]);
    checkDeclarations(body, start, text, file, "style block", acc);
  }

  // Catch-all for TS/TSX/SVG/HTML: any 6- or 8-digit hex literal anywhere must be a palette value.
  for (const m of text.matchAll(/#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b/g)) {
    const hex = expandHex(m[0]);
    if (hex === "transparent" || (hex && PALETTE.has(hex))) continue;
    const line = lineOf(text, m.index ?? 0);
    if (!acc.some((v) => v.line === line && v.value.toLowerCase() === m[0].toLowerCase())) {
      acc.push({ file, line, context: "literal", value: m[0], reason: "hex colour not in palette" });
    }
  }
  return acc;
}

const SCAN_EXT = new Set([".css", ".svg", ".html", ".tsx", ".jsx", ".ts"]);
const DEFAULT_ROOTS = [
  "frontend/app",
  "frontend/components",
  "frontend/styles",
  "frontend/lib",
  "frontend/public",
  "backend/src",
  "shared/src",
];
const SKIP_DIR = new Set(["node_modules", ".next", "fonts"]);

function walk(dir: string, out: string[]) {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (!SKIP_DIR.has(name)) walk(p, out);
    } else if (SCAN_EXT.has(extname(name).toLowerCase())) out.push(p);
  }
}

export function checkPaths(paths: string[]): { files: number; violations: Violation[] } {
  const files: string[] = [];
  for (const p of paths) {
    try {
      if (statSync(p).isDirectory()) walk(p, files);
      else files.push(p);
    } catch {
      /* missing root is fine */
    }
  }
  const violations = files.flatMap((f) => checkSource(f, readFileSync(f, "utf8")));
  return { files: files.length, violations };
}

type Case = { name: string; file: string; text: string; expectViolations: boolean };
export const SELF_TEST_CASES: Case[] = [
  { name: "svg fill off-palette", file: "x.svg", text: '<rect fill="#FF00FF"/>', expectViolations: true },
  { name: "svg stroke off-palette", file: "x.svg", text: '<path stroke="#123456"/>', expectViolations: true },
  { name: "svg stop-color off-palette", file: "x.svg", text: '<stop stop-color="#ABCDEF"/>', expectViolations: true },
  { name: "svg flood-color off-palette", file: "x.svg", text: '<feFlood flood-color="#010203"/>', expectViolations: true },
  { name: "svg 3-digit hex off-palette", file: "x.svg", text: '<rect fill="#f0f"/>', expectViolations: true },
  { name: "svg named colour", file: "x.svg", text: '<rect fill="red"/>', expectViolations: true },
  { name: "html inline style", file: "x.html", text: '<div style="background: #00FF00; color: #2B2218">x</div>', expectViolations: true },
  { name: "html inline style rgb()", file: "x.html", text: '<div style="color: rgb(1, 2, 3)">x</div>', expectViolations: true },
  { name: "style block", file: "x.svg", text: "<svg><style>.a { fill: #BADA55; }</style></svg>", expectViolations: true },
  { name: "css file", file: "x.css", text: ".a { border: 1px solid #777777; }", expectViolations: true },
  { name: "css custom property", file: "x.css", text: ":root { --x: #FEDCBA; }", expectViolations: true },
  { name: "jsx attribute", file: "x.tsx", text: 'const a = <rect fill="#C0FFEE" />;', expectViolations: true },
  { name: "jsx expression attribute", file: "x.tsx", text: "const a = <rect stopColor={'#C0FFEE'} />;", expectViolations: true },
  { name: "jsx style object", file: "x.tsx", text: 'const a = <i style={{ backgroundColor: "#ABABAB" }} />;', expectViolations: true },
  { name: "ts literal", file: "x.ts", text: 'export const c = "#ABCABC";', expectViolations: true },
  { name: "palette hex passes", file: "x.svg", text: '<rect fill="#F5EAE3" stroke="#2b2218"/>', expectViolations: false },
  { name: "keywords and refs pass", file: "x.svg", text: '<rect fill="none" stroke="currentColor"/><rect fill="url(#killer)"/>', expectViolations: false },
  { name: "var() passes", file: "x.css", text: ".a { color: var(--ink); background: var(--gum); }", expectViolations: false },
  { name: "palette hex with alpha passes", file: "x.css", text: ".a { filter: drop-shadow(0 1px 0 #2B221859); }", expectViolations: false },
  { name: "transparent hex passes", file: "x.css", text: ".a { background: radial-gradient(50% 50%, #0000 64%, var(--gum) 66%); }", expectViolations: false },
  { name: "selector with pseudo is not a colour", file: "x.css", text: "a:hover { text-decoration: underline; }", expectViolations: false },
];

export function runSelfTest(): { ok: boolean; lines: string[] } {
  const lines: string[] = [];
  let ok = true;
  for (const c of SELF_TEST_CASES) {
    const found = checkSource(c.file, c.text).length > 0;
    const pass = found === c.expectViolations;
    if (!pass) ok = false;
    lines.push(`${pass ? "ok  " : "FAIL"} ${c.name} (expected ${c.expectViolations ? "violation" : "clean"}, got ${found ? "violation" : "clean"})`);
  }
  return { ok, lines };
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes("--self-test")) {
    const { ok, lines } = runSelfTest();
    console.log(lines.join("\n"));
    console.log(ok ? `palette-check self-test: ${lines.length}/${lines.length} cases behaved as expected` : "palette-check self-test: FAILED");
    process.exit(ok ? 0 : 1);
  }
  const roots = args.filter((a) => !a.startsWith("--"));
  const { files, violations } = checkPaths(roots.length ? roots : DEFAULT_ROOTS.map((r) => resolve(r)));
  for (const v of violations) {
    console.error(`${relative(process.cwd(), v.file)}:${v.line}  ${v.context}  ${v.value}  ${v.reason}`);
  }
  console.log(`palette-check: ${files} files scanned, ${violations.length} violation(s)`);
  process.exit(violations.length ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
