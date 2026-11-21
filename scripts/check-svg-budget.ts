/**
 * Hall SVG Element-Count Static Check (spec §0.11, §0.15 step 6; desain.md §4.2).
 *
 * Scans SVG JSX tags across components/HallScene.tsx (or explicit CLI file arguments),
 * expands <use href="#id" /> and <SpriteUse id="..." /> references against <symbol>
 * definitions (including components/Sprite.tsx), and asserts rendered elements <= 1,500.
 *
 * Usage:
 *   pnpm check-svg                          (checks components/HallScene.tsx; graceful if pending)
 *   tsx scripts/check-svg-budget.ts --strict (fails if components/HallScene.tsx is missing)
 *   tsx scripts/check-svg-budget.ts <file>   (checks specific file)
 */
import { existsSync, readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SVG_ELEMENT_BUDGET = 1500;
export const DEFAULT_HALL_SCENE_PATH = "frontend/components/HallScene.tsx";
export const DEFAULT_SPRITE_PATH = "frontend/components/Sprite.tsx";

const RENDERED_SVG_TAGS = new Set([
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "image",
  "g",
  "foreignObject",
]);

const DEFINITION_CONTAINER_TAGS = ["defs", "symbol", "pattern", "clipPath", "mask", "marker"];

export interface SvgBudgetAnalysis {
  readonly file: string;
  readonly hasSvg: boolean;
  readonly directElementCount: number;
  readonly useCount: number;
  readonly useExpandedCount: number;
  readonly totalRenderedElements: number;
  readonly patternCount: number;
  readonly symbolCount: number;
  readonly budget: number;
  readonly withinBudget: boolean;
}

export interface SvgBudgetCheckResult {
  readonly status: "pass" | "fail" | "skipped_missing";
  readonly message: string;
  readonly analysis?: SvgBudgetAnalysis;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

/**
 * Extracts <symbol id="...">...</symbol> blocks and returns a map of symbol id -> inner markup.
 */
export function extractSymbols(source: string): Map<string, string> {
  const cleaned = stripComments(source);
  const symbols = new Map<string, string>();
  const symbolRe =
    /<symbol\b[^>]*\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["'`]([^"'`]+)["'`]\s*\})[^>]*>([\s\S]*?)<\/symbol>/gi;
  for (const m of cleaned.matchAll(symbolRe)) {
    const id = m[1] ?? m[2] ?? m[3];
    const body = m[4] ?? "";
    if (id) {
      symbols.set(id, body);
    }
  }
  return symbols;
}

function countRenderedTagsInFragment(
  fragment: string,
  symbolTable: Map<string, string>,
  visiting: Set<string> = new Set(),
): { direct: number; uses: number; useExpanded: number } {
  let direct = 0;
  let uses = 0;
  let useExpanded = 0;

  // Match opening SVG tags and <SpriteUse ... />
  const tagRe = /<(SpriteUse|[a-z][a-zA-Z0-9]*)\b([^>]*?)\/?>/g;
  for (const m of fragment.matchAll(tagRe)) {
    const tag = m[1];
    const attrs = m[2] ?? "";

    if (tag === "use") {
      uses += 1;
      const hrefMatch =
        /(?:xlink:)?href\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["'`]([^"'`]+)["'`]\s*\})/i.exec(
          attrs,
        ) ??
        /xlinkHref\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["'`]([^"'`]+)["'`]\s*\})/i.exec(attrs);
      const rawRef = hrefMatch ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? "") : "";
      const refId = rawRef.startsWith("#") ? rawRef.slice(1) : rawRef;
      useExpanded += resolveSymbolSize(refId, symbolTable, visiting);
      continue;
    }

    if (tag === "SpriteUse") {
      uses += 1;
      const idMatch = /\bid\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*["'`]([^"'`]+)["'`]\s*\})/.exec(
        attrs,
      );
      const refId = idMatch ? (idMatch[1] ?? idMatch[2] ?? idMatch[3] ?? "") : "";
      useExpanded += resolveSymbolSize(refId, symbolTable, visiting);
      continue;
    }

    if (RENDERED_SVG_TAGS.has(tag)) {
      direct += 1;
    }
  }

  return { direct, uses, useExpanded };
}

function resolveSymbolSize(
  id: string,
  symbolTable: Map<string, string>,
  visiting: Set<string>,
): number {
  if (!id || !symbolTable.has(id) || visiting.has(id)) {
    return 1;
  }
  const nextVisiting = new Set(visiting);
  nextVisiting.add(id);
  const body = symbolTable.get(id) ?? "";
  const counts = countRenderedTagsInFragment(body, symbolTable, nextVisiting);
  return Math.max(1, counts.direct + counts.useExpanded);
}

/**
 * Strips non-rendered definition containers (<defs>, <symbol>, <pattern>, etc.)
 * before counting live rendered elements inside <svg> blocks.
 */
function stripDefinitionContainers(svgContent: string): string {
  let out = svgContent;
  for (const tag of DEFINITION_CONTAINER_TAGS) {
    const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}>`, "gi");
    out = out.replace(re, " ");
  }
  return out;
}

/**
 * Analyzes SVG JSX/HTML markup for rendered element count (including <use> expansion).
 */
export function analyzeSvgSource(
  file: string,
  source: string,
  externalSymbols?: Map<string, string>,
  budget: number = SVG_ELEMENT_BUDGET,
): SvgBudgetAnalysis {
  const cleaned = stripComments(source);
  const localSymbols = extractSymbols(cleaned);
  const symbolTable = new Map<string, string>(externalSymbols ?? []);
  for (const [id, body] of localSymbols.entries()) {
    symbolTable.set(id, body);
  }

  const svgBlocks: string[] = [];
  const svgRe = /<svg\b[^>]*>([\s\S]*?)<\/svg>/gi;
  for (const m of cleaned.matchAll(svgRe)) {
    svgBlocks.push(m[1] ?? "");
  }

  const patternMatches = cleaned.match(/<pattern\b/gi);
  const patternCount = patternMatches ? patternMatches.length : 0;

  let directElementCount = 0;
  let useCount = 0;
  let useExpandedCount = 0;

  for (const block of svgBlocks) {
    const renderableBody = stripDefinitionContainers(block);
    const counts = countRenderedTagsInFragment(renderableBody, symbolTable);
    directElementCount += counts.direct;
    useCount += counts.uses;
    useExpandedCount += counts.useExpanded;
  }

  const totalRenderedElements = directElementCount + useExpandedCount;

  return {
    file,
    hasSvg: svgBlocks.length > 0,
    directElementCount,
    useCount,
    useExpandedCount,
    totalRenderedElements,
    patternCount,
    symbolCount: localSymbols.size,
    budget,
    withinBudget: totalRenderedElements <= budget,
  };
}

export function checkSvgBudget(options: {
  filePath?: string;
  spritePath?: string;
  budget?: number;
  strictMissing?: boolean;
} = {}): SvgBudgetCheckResult {
  const targetPath = resolve(options.filePath ?? DEFAULT_HALL_SCENE_PATH);
  const spritePath = resolve(options.spritePath ?? DEFAULT_SPRITE_PATH);
  const budget = options.budget ?? SVG_ELEMENT_BUDGET;
  const relPath = relative(process.cwd(), targetPath) || targetPath;

  if (!existsSync(targetPath)) {
    if (options.strictMissing) {
      return {
        status: "fail",
        message: `check-svg-budget: ${relPath} is missing (--strict enabled).`,
      };
    }
    return {
      status: "skipped_missing",
      message: `check-svg-budget: ${relPath} not present yet (pending Step 6); skipping static cap check (budget: <= ${budget}).`,
    };
  }

  const externalSymbols = existsSync(spritePath)
    ? extractSymbols(readFileSync(spritePath, "utf8"))
    : new Map<string, string>();

  const source = readFileSync(targetPath, "utf8");
  const analysis = analyzeSvgSource(relPath, source, externalSymbols, budget);

  if (!analysis.hasSvg) {
    return {
      status: "fail",
      message: `check-svg-budget: ${relPath} contains no <svg> element.`,
      analysis,
    };
  }

  if (!analysis.withinBudget) {
    return {
      status: "fail",
      message: `check-svg-budget: FAIL ${relPath} renders ${analysis.totalRenderedElements} elements (direct=${analysis.directElementCount}, useExpanded=${analysis.useExpandedCount} across ${analysis.useCount} <use>), exceeding cap of ${budget}.`,
      analysis,
    };
  }

  return {
    status: "pass",
    message: `check-svg-budget: PASS ${relPath} — ${analysis.totalRenderedElements}/${budget} rendered elements (direct=${analysis.directElementCount}, useExpanded=${analysis.useExpandedCount} across ${analysis.useCount} <use>, symbols=${analysis.symbolCount}, patterns=${analysis.patternCount}).`,
    analysis,
  };
}

function main() {
  const args = process.argv.slice(2);
  const strictMissing = args.includes("--strict");
  let budget = SVG_ELEMENT_BUDGET;
  let customFile: string | undefined;

  for (const arg of args) {
    if (arg.startsWith("--max=")) {
      const parsed = Number.parseInt(arg.slice("--max=".length), 10);
      if (!Number.isNaN(parsed) && parsed > 0) budget = parsed;
    } else if (!arg.startsWith("--")) {
      customFile = arg;
    }
  }

  const result = checkSvgBudget({
    filePath: customFile,
    budget,
    strictMissing: strictMissing || Boolean(customFile),
  });

  if (result.status === "fail") {
    console.error(result.message);
    process.exit(1);
  }

  console.log(result.message);
  process.exit(0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
