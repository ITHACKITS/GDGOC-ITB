/**
 * Asserts data/status.json equals the table of docs/specs/overseas_enterprise_spec.md section 0.17 (row count, order, text).
 * Markdown emphasis (** and backticks) is stripped on the spec side; status.json stores plain text.
 * Usage: tsx scripts/check-status.ts [--print-json]   (--print-json prints the JSON derived from the spec, for regeneration)
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type StatusRow = { capability: string; status: string; note: string };
export type StatusFile = { source: string; asOf: string; rows: StatusRow[] };

const plain = (s: string) => s.replace(/\*\*/g, "").replace(/`/g, "").trim();

export function parseSpecStatus(spec: string): { asOf: string; rows: StatusRow[] } {
  const start = spec.indexOf("### 0.17 Honest status table");
  if (start < 0) throw new Error("spec section 0.17 not found");
  const end = spec.indexOf("### 0.18", start);
  const section = spec.slice(start, end < 0 ? undefined : end);
  const lines = section.split(/\r?\n/).filter((l) => l.startsWith("|"));
  const header = lines[0];
  const asOf = /(\d{4}-\d{2}-\d{2})/.exec(header)?.[1] ?? "";
  const rows = lines.slice(2).map((l) => {
    // Split on unescaped pipes; the table cells contain no pipes.
    const cells = l.split("|").slice(1, -1).map(plain);
    if (cells.length !== 3) throw new Error(`bad 0.17 row: ${l}`);
    return { capability: cells[0], status: cells[1], note: cells[2] };
  });
  return { asOf, rows };
}

export function compare(spec: { asOf: string; rows: StatusRow[] }, file: StatusFile): string[] {
  const errs: string[] = [];
  if (spec.asOf && spec.asOf !== file.asOf) {
    errs.push(`asOf: spec "${spec.asOf}" vs status.json "${file.asOf}"`);
  }
  if (spec.rows.length !== file.rows.length) errs.push(`row count: spec ${spec.rows.length}, status.json ${file.rows.length}`);
  spec.rows.forEach((r, i) => {
    const f = file.rows[i];
    if (!f) return errs.push(`missing row ${i + 1}: ${r.capability}`);
    for (const k of ["capability", "status", "note"] as const) {
      if (r[k] !== f[k]) errs.push(`row ${i + 1} ${k}: spec "${r[k]}" vs status.json "${f[k]}"`);
    }
  });
  return errs;
}

function main() {
  const spec = parseSpecStatus(readFileSync(resolve("docs/specs/overseas_enterprise_spec.md"), "utf8"));
  if (process.argv.includes("--print-json")) {
    const out: StatusFile = { source: "docs/specs/overseas_enterprise_spec.md section 0.17", asOf: spec.asOf, rows: spec.rows };
    console.log(JSON.stringify(out, null, 2));
    return;
  }
  const file = JSON.parse(readFileSync(resolve("data/status.json"), "utf8")) as StatusFile;
  const errs = compare(spec, file);
  if (errs.length) {
    console.error(errs.join("\n"));
    console.error(`check-status: ${errs.length} difference(s)`);
    process.exit(1);
  }
  console.log(`check-status: data/status.json equals spec 0.17 (${spec.rows.length} rows)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
