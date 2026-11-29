/**
 * CV extraction accuracy harness.
 *
 * Runs every fixture in tests/fixtures/cv50 (with truth.json) and the real CVs in ./CV
 * through the real POST /api/cv-analyze route handler (in-process, no dev server).
 * Deterministic and offline: GEMINI_API_KEY is blanked (and .env.local loading is short-circuited)
 * so the route never calls an LLM; the script aborts if live LLM is somehow enabled, because real CVs
 * are PII and must never leave the machine. VITEST is NOT set, so the MarkItDown tier (PDF/DOCX)
 * runs exactly as in production. Auth uses a locally signed session cookie.
 *
 * Real CVs are PII: only per-field coverage counts are reported, never content or file names.
 *
 * Usage: pnpm cv-accuracy [-- --label baseline|after] [--out <dir>] [--real <dir>] [--no-real] [--fixtures <dir>]
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";

delete process.env.VITEST;
process.env.GEMINI_API_KEY = "";
process.env.OVERSEAS_SESSION_SECRET = "cv-accuracy-local-secret-0123456789abcdef";
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused"; // with the secret above: skips .env.local loading

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const argVal = (k: string, d: string): string => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const LABEL = argVal("--label", "baseline");
const OUT_DIR = path.resolve(ROOT, argVal("--out", ".claude/handoff/release-readiness"));
const REAL_DIR = path.resolve(ROOT, argVal("--real", "CV"));
const FIX_DIR = path.resolve(ROOT, argVal("--fixtures", "tests/fixtures/cv50"));
const NO_REAL = args.includes("--no-real");

const FIELDS = [
  "gpa",
  "englishScore",
  "degreeLevel",
  "university",
  "major",
  "citizenship",
  "workYears",
  "destination",
  "degree",
  "startYear",
  "birthDate",
] as const;
type Field = (typeof FIELDS)[number];
const TARGET_FIELDS: Field[] = ["gpa", "englishScore", "degreeLevel", "university"];

type Val = string | number | null | undefined;
interface TruthEntry {
  file: string;
  expected: Record<Field, Val>;
  meta: {
    format: string;
    layout: string;
    lang: string;
    tags: string[];
    gpaAcceptable?: string[];
    universityAcceptable?: string[];
    majorAcceptable?: string[];
    workYearsFromDates?: number;
    requiresOcr?: boolean;
  };
}

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

let ipCounter = 1;
let SESSION_COOKIE = "";
async function analyze(
  post: (r: Request) => Promise<Response>,
  file: string,
  label: string,
): Promise<{ profile: Record<string, Val>; method: string; words: number; status: string; err?: string }> {
  const ext = path.extname(file).toLowerCase();
  const buf = readFileSync(file);
  const body: Record<string, unknown> = { consent: true, lang: "en", fileName: label + ext, mimeType: MIME[ext] ?? "", round: 1 };
  if (ext === ".txt" || ext === ".md") body.rawText = buf.toString("utf8");
  else body.fileBase64 = `data:${MIME[ext] ?? "application/octet-stream"};base64,${buf.toString("base64")}`;
  const req = new Request("http://localhost:3000/api/cv-analyze", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "http://localhost:3000",
      Cookie: SESSION_COOKIE,
      "x-real-ip": `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`,
    },
    body: JSON.stringify(body),
  });
  try {
    const res = await post(req);
    const j = (await res.json()) as {
      ok: boolean;
      status?: string;
      error?: string;
      extractedProfile?: Record<string, Val>;
      tokenSavings?: { extractionMethod?: string };
      wordCount?: number;
    };
    if (!j.ok) return { profile: {}, method: "error", words: 0, status: "error", err: j.error ?? String(res.status) };
    return {
      profile: j.extractedProfile ?? {},
      method: j.tokenSavings?.extractionMethod ?? "?",
      words: j.wordCount ?? 0,
      status: j.status ?? "?",
    };
  } catch (e) {
    return { profile: {}, method: "throw", words: 0, status: "error", err: (e as Error).message };
  }
}

// ------------------------------------------------------------------ normalisation
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const present = (v: Val) => v !== null && v !== undefined && v !== "";

function engKey(v: string): string {
  const s = v.toLowerCase();
  const num = (s.match(/(\d+(?:\.\d+)?)/) ?? [])[1] ?? "";
  let kind = "other";
  if (/ielts/.test(s)) kind = "ielts";
  else if (/itp/.test(s)) kind = "toefl_itp";
  else if (/toefl/.test(s)) kind = "toefl_ibt";
  else if (/pte/.test(s)) kind = "pte";
  else if (/duolingo/.test(s)) kind = "duolingo";
  return `${kind}:${Number(num)}`;
}

function matches(f: Field, exp: Val, got: Val, meta: TruthEntry["meta"], lenient: boolean): boolean {
  if (!present(exp) || !present(got)) return false;
  const e = String(exp);
  const g = String(got);
  switch (f) {
    case "gpa": {
      const ok = (x: string) => Number(x).toFixed(2) === Number(g).toFixed(2);
      return ok(e) || (lenient && (meta.gpaAcceptable ?? []).some(ok));
    }
    case "englishScore":
      return engKey(e) === engKey(g);
    case "university": {
      const cands = lenient ? (meta.universityAcceptable ?? [e]) : [e];
      const ng = norm(g);
      return cands.some((c) => {
        const nc = norm(c);
        return ng === nc || ng.includes(nc) || nc.includes(ng);
      });
    }
    case "major": {
      const cands = lenient ? (meta.majorAcceptable ?? [e]) : [e];
      const tg = new Set(norm(g).split(" ").filter(Boolean));
      return cands.some((c) => {
        const tc = norm(c).split(" ").filter(Boolean);
        const inter = tc.filter((t) => tg.has(t)).length;
        const union = new Set([...tc, ...tg]).size;
        return inter / Math.max(1, union) >= 0.5 || norm(g).includes(norm(c)) || norm(c).includes(norm(g));
      });
    }
    case "workYears":
      return Number(e) === Number(g);
    default:
      return e === g;
  }
}

interface Cell {
  id: string;
  field: Field;
  kind: "tp" | "tn" | "wrong" | "missed" | "halluc" | "derived_ok";
  exp: Val;
  got: Val;
  lenientOk: boolean;
  tags: string[];
}

function scoreEntry(id: string, t: TruthEntry, profile: Record<string, Val>): Cell[] {
  const cells: Cell[] = [];
  for (const f of FIELDS) {
    const exp = t.expected[f];
    const got = profile[f];
    const base = { id, field: f, exp, got, tags: t.meta.tags };
    if (present(exp)) {
      if (!present(got)) cells.push({ ...base, kind: "missed", lenientOk: false });
      else if (matches(f, exp, got, t.meta, false)) cells.push({ ...base, kind: "tp", lenientOk: true });
      else cells.push({ ...base, kind: "wrong", lenientOk: matches(f, exp, got, t.meta, true) });
    } else if (!present(got)) {
      cells.push({ ...base, kind: "tn", lenientOk: true });
    } else if (f === "workYears" && Math.abs(Number(got) - (t.meta.workYearsFromDates ?? 0)) <= 1) {
      cells.push({ ...base, kind: "derived_ok", lenientOk: true });
    } else {
      cells.push({ ...base, kind: "halluc", lenientOk: false });
    }
  }
  return cells;
}

interface FieldStat {
  n: number;
  truthPresent: number;
  tp: number;
  wrong: number;
  missed: number;
  halluc: number;
  truthNull: number;
  precision: number | null;
  recall: number | null;
  exactMatch: number;
  lenientMatch: number;
  hallucinationRate: number | null;
}

const r4 = (x: number) => Math.round(x * 10000) / 10000;

function aggregate(cells: Cell[]): Record<Field, FieldStat> {
  const out = {} as Record<Field, FieldStat>;
  for (const f of FIELDS) {
    const c = cells.filter((x) => x.field === f);
    const tp = c.filter((x) => x.kind === "tp").length;
    const wrong = c.filter((x) => x.kind === "wrong").length;
    const missed = c.filter((x) => x.kind === "missed").length;
    const halluc = c.filter((x) => x.kind === "halluc").length;
    const truthNull = c.filter((x) => x.kind === "tn" || x.kind === "halluc" || x.kind === "derived_ok").length;
    const truthPresent = tp + wrong + missed;
    const okStrict = c.filter((x) => x.kind === "tp" || x.kind === "tn" || x.kind === "derived_ok").length;
    const okLen = c.filter((x) => x.lenientOk).length;
    out[f] = {
      n: c.length,
      truthPresent,
      tp,
      wrong,
      missed,
      halluc,
      truthNull,
      precision: tp + wrong + halluc > 0 ? r4(tp / (tp + wrong + halluc)) : null,
      recall: truthPresent > 0 ? r4(tp / truthPresent) : null,
      exactMatch: c.length ? r4(okStrict / c.length) : 0,
      lenientMatch: c.length ? r4(okLen / c.length) : 0,
      hallucinationRate: truthNull > 0 ? r4(halluc / truthNull) : null,
    };
  }
  return out;
}

function overall(cells: Cell[]) {
  const tp = cells.filter((x) => x.kind === "tp").length;
  const wrong = cells.filter((x) => x.kind === "wrong").length;
  const missed = cells.filter((x) => x.kind === "missed").length;
  const halluc = cells.filter((x) => x.kind === "halluc").length;
  const tn = cells.filter((x) => x.kind === "tn" || x.kind === "derived_ok").length;
  const truthNull = tn + halluc;
  const tgt = cells.filter((c) => TARGET_FIELDS.includes(c.field));
  const tgtOk = tgt.filter((c) => c.kind === "tp" || c.kind === "tn" || c.kind === "derived_ok").length;
  return {
    cells: cells.length,
    microPrecision: tp + wrong + halluc ? r4(tp / (tp + wrong + halluc)) : null,
    microRecall: tp + wrong + missed ? r4(tp / (tp + wrong + missed)) : null,
    exactMatch: r4((tp + tn) / cells.length),
    hallucinationRate: truthNull ? r4(halluc / truthNull) : null,
    wrongValueRate: tp + wrong + missed ? r4(wrong / (tp + wrong + missed)) : null,
    targetFieldsExactMatch: tgt.length ? r4(tgtOk / tgt.length) : null,
  };
}

const pct = (x: number | null) => (x === null ? "n/a" : `${(x * 100).toFixed(1)}%`);

// ------------------------------------------------------------------ main
async function main() {
  const { POST } = (await import("../frontend/app/api/cv-analyze/route")) as {
    POST: (r: Request) => Promise<Response>;
  };
  const { isLiveLlmEnabled } = await import("../backend/src/agents/gemini-client");
  if (isLiveLlmEnabled()) throw new Error("Live LLM is enabled; refusing to run (PII safety).");
  const { signSessionToken, USER_SESSION_COOKIE } = await import("../frontend/lib/session-token");
  SESSION_COOKIE = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "cv-accuracy", email: "cv-accuracy@overseas.local", displayName: "CV Accuracy", role: "user", ttlSec: 3600 })}`;
  const truth = JSON.parse(readFileSync(path.join(FIX_DIR, "truth.json"), "utf8")) as TruthEntry[];

  const cellsAll: Cell[] = [];
  const cellsText: Cell[] = []; // excludes fixtures that need Vision OCR
  const cellsOcr: Cell[] = [];
  const rows: Array<{ id: string; file: string; method: string; words: number; status: string; err?: string; ocr: boolean }> = [];
  const byFormat: Record<string, Cell[]> = {};
  const byLang: Record<string, Cell[]> = {};

  for (const t of truth) {
    const id = t.file.replace(/\.[^.]+$/, "");
    const r = await analyze(POST, path.join(FIX_DIR, t.file), id);
    const cells = scoreEntry(id, t, r.profile);
    cellsAll.push(...cells);
    const ocr = Boolean(t.meta.requiresOcr);
    (ocr ? cellsOcr : cellsText).push(...cells);
    rows.push({ id, file: t.file, method: r.method, words: r.words, status: r.status, err: r.err, ocr });
    if (!ocr) {
      (byFormat[t.meta.format] ??= []).push(...cells);
      (byLang[t.meta.lang] ??= []).push(...cells);
    }
  }

  const perField = aggregate(cellsText);
  const total = overall(cellsText);

  // failure categories
  const fails = cellsText.filter((c) => c.kind === "wrong" || c.kind === "missed" || c.kind === "halluc");
  const catMap = new Map<string, Cell[]>();
  for (const c of fails) {
    const k = `${c.field}:${c.kind}`;
    (catMap.get(k) ?? catMap.set(k, []).get(k)!).push(c);
  }
  const categories = [...catMap.entries()]
    .map(([k, v]) => ({
      category: k,
      count: v.length,
      examples: v.slice(0, 5).map((c) => ({ id: c.id, expected: c.exp ?? null, got: c.got ?? null, tags: c.tags })),
    }))
    .sort((a, b) => b.count - a.count);

  // tag-driven failure rates
  const tagMap = new Map<string, { fail: number; total: number; ids: Set<string> }>();
  for (const c of cellsText) {
    for (const tg of c.tags) {
      const s = tagMap.get(tg) ?? { fail: 0, total: 0, ids: new Set() };
      s.total++;
      if (c.kind === "wrong" || c.kind === "missed" || c.kind === "halluc") {
        s.fail++;
        s.ids.add(c.id);
      }
      tagMap.set(tg, s);
    }
  }
  const tagStats = [...tagMap.entries()]
    .map(([tag, s]) => ({ tag, failedCells: s.fail, cells: s.total, failRate: r4(s.fail / s.total), ids: [...s.ids].slice(0, 6) }))
    .sort((a, b) => b.failRate - a.failRate);

  const groupAcc = (g: Record<string, Cell[]>) =>
    Object.fromEntries(Object.entries(g).map(([k, v]) => [k, { cells: v.length, exactMatch: overall(v).exactMatch, targetFieldsExactMatch: overall(v).targetFieldsExactMatch }]));

  // OCR fixtures (offline: expected to extract nothing without Gemini Vision)
  const ocrSummary = {
    fixtures: rows.filter((r) => r.ocr).length,
    fieldsExtractedNonNull: cellsOcr.filter((c) => present(c.got)).length,
    exactMatch: cellsOcr.length ? overall(cellsOcr).exactMatch : null,
    methods: [...new Set(rows.filter((r) => r.ocr).map((r) => r.method))],
  };

  // real CVs: aggregate coverage only
  let real: null | {
    files: number;
    perField: Record<string, { present: number; of: number }>;
    methods: string[];
    statuses: string[];
    wordCounts: number[];
  } = null;
  if (!NO_REAL && existsSync(REAL_DIR)) {
    const files = readdirSync(REAL_DIR).filter((f) => /\.(pdf|docx|txt|md|png|jpe?g)$/i.test(f));
    const cov: Record<string, { present: number; of: number }> = {};
    for (const f of FIELDS) cov[f] = { present: 0, of: files.length };
    cov.fieldTag = { present: 0, of: files.length };
    const methods: string[] = [];
    const statuses: string[] = [];
    const wcs: number[] = [];
    let i = 0;
    for (const f of files) {
      i++;
      const r = await analyze(POST, path.join(REAL_DIR, f), `real-${i}`);
      for (const k of [...FIELDS, "fieldTag"]) if (present(r.profile[k])) cov[k].present++;
      methods.push(r.method);
      statuses.push(r.status);
      wcs.push(r.words);
    }
    real = { files: files.length, perField: cov, methods, statuses, wordCounts: wcs };
  }

  const result = {
    label: LABEL,
    generatedAt: new Date().toISOString(),
    mode: "in-process route handler, MarkItDown tier enabled, LLM disabled (deterministic, 0 LLM tokens)",
    fixtures: { total: truth.length, scoredText: truth.filter((t) => !t.meta.requiresOcr).length, ocrOnly: ocrSummary.fixtures },
    overall: total,
    perField,
    byFormat: groupAcc(byFormat),
    byLang: groupAcc(byLang),
    failureCategories: categories,
    tagStats,
    ocrFixtures: ocrSummary,
    realCvs: real,
    perFixture: rows,
    cells: cellsText.filter((c) => c.kind === "wrong" || c.kind === "missed" || c.kind === "halluc").map((c) => ({
      id: c.id, field: c.field, kind: c.kind, expected: c.exp ?? null, got: c.got ?? null,
    })),
  };

  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(path.join(OUT_DIR, `accuracy-${LABEL}.json`), JSON.stringify(result, null, 2));

  const L: string[] = [];
  L.push(`# CV accuracy: ${LABEL}`, "");
  L.push(`Mode: ${result.mode}`);
  L.push(`Fixtures: ${truth.length} total, ${result.fixtures.scoredText} scored (text-extractable), ${ocrSummary.fixtures} image-only (need Gemini Vision, reported separately).`, "");
  L.push("## Overall (text-extractable fixtures)", "");
  L.push(`- Exact-match (all 11 fields, null==null counts as correct): ${pct(total.exactMatch)}`);
  L.push(`- Target fields (gpa, englishScore, degreeLevel, university) exact-match: ${pct(total.targetFieldsExactMatch)} (goal >= 90%)`);
  L.push(`- Micro precision ${pct(total.microPrecision)}, micro recall ${pct(total.microRecall)}`);
  L.push(`- Hallucination rate (value where truth null): ${pct(total.hallucinationRate)}; wrong-value rate: ${pct(total.wrongValueRate)}`, "");
  L.push("## Per field", "");
  L.push("| field | truth present | TP | wrong | missed | halluc | precision | recall | exact | lenient | halluc rate |");
  L.push("|---|---|---|---|---|---|---|---|---|---|---|");
  for (const f of FIELDS) {
    const s = perField[f];
    L.push(`| ${f} | ${s.truthPresent} | ${s.tp} | ${s.wrong} | ${s.missed} | ${s.halluc} | ${pct(s.precision)} | ${pct(s.recall)} | ${pct(s.exactMatch)} | ${pct(s.lenientMatch)} | ${pct(s.hallucinationRate)} |`);
  }
  L.push("", "## By format / language (exact-match, target fields)", "");
  for (const [k, v] of Object.entries(result.byFormat)) L.push(`- format ${k}: all ${pct(v.exactMatch)}, target ${pct(v.targetFieldsExactMatch)} (${v.cells} cells)`);
  for (const [k, v] of Object.entries(result.byLang)) L.push(`- lang ${k}: all ${pct(v.exactMatch)}, target ${pct(v.targetFieldsExactMatch)} (${v.cells} cells)`);
  L.push("", "## Top failure categories", "");
  for (const c of categories.slice(0, 12)) {
    L.push(`- **${c.category}** x${c.count}: ` + c.examples.map((e) => `${e.id} (exp ${JSON.stringify(e.expected)}, got ${JSON.stringify(e.got)})`).join("; "));
  }
  L.push("", "## Failure rate by scenario tag", "");
  for (const t of tagStats.slice(0, 12)) L.push(`- ${t.tag}: ${t.failedCells}/${t.cells} cells failed; e.g. ${t.ids.join(", ")}`);
  L.push("", "## Image-only fixtures (offline, no Vision OCR)", "");
  L.push(`- ${ocrSummary.fixtures} fixtures, methods ${JSON.stringify(ocrSummary.methods)}, non-null fields extracted: ${ocrSummary.fieldsExtractedNonNull}`);
  if (real) {
    L.push("", "## Real CVs (aggregate coverage only, no content)", "");
    L.push(`- files: ${real.files}; extraction methods: ${real.methods.join(", ")}; statuses: ${real.statuses.join(", ")}; word counts: ${real.wordCounts.join(", ")}`);
    for (const [k, v] of Object.entries(real.perField)) L.push(`- ${k}: ${v.present}/${v.of}`);
  }
  writeFileSync(path.join(OUT_DIR, `accuracy-${LABEL}.md`), L.join("\n") + "\n");

  console.log(L.join("\n"));
  console.log(`\nwrote ${path.join(OUT_DIR, `accuracy-${LABEL}.json`)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
