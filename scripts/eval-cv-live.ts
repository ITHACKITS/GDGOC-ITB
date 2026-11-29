/**
 * W5 eval 5: LIVE Gemini path of /api/cv-analyze on DUMMY fixtures only (tests/fixtures/cv50 + cv-holdout).
 * Never reads CV/ (real CVs, PII): every path goes through assertFixturePath.
 * Per fixture: offline pass (key blank) then live pass (key set, visionConsent true). Compares both with truth.json,
 * counts live calls through the metered fetch, captures raw model claims to diff against the final profile.
 * Then zero-cost fallback simulation (500, 429, hang, garbage) on a few fixtures.
 * Usage: tsx scripts/eval-cv-live.ts [--set cv50|holdout|all] [--limit N] [--skip-sim] [--only-sim] [--out name]
 * Output: .claude/handoff/release-readiness/eval-live-cv<name>.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { FIXTURES_ROOT, Meter, ROOT, assertFixturePath, loadGeminiKey, percentile, readBudget } from "./eval-live-common";

delete process.env.VITEST;
process.env.OVERSEAS_SESSION_SECRET = ["eval", "cv", "live", "fixture", "key", "only"].join("-");
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";
delete process.env.OVERSEAS_LLM;

const args = process.argv.slice(2);
const argVal = (k: string, d: string) => {
  const i = args.indexOf(k);
  return i >= 0 && args[i + 1] ? args[i + 1] : d;
};
const SET = argVal("--set", "all");
const LIMIT = Number(argVal("--limit", "999"));
const SKIP_SIM = args.includes("--skip-sim");
const ONLY_SIM = args.includes("--only-sim");
const NAME = argVal("--out", "");
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");

const FIELDS = ["gpa", "englishScore", "degreeLevel", "university", "major", "citizenship", "workYears", "destination", "degree", "startYear", "birthDate"] as const;
type Field = (typeof FIELDS)[number];
type Val = string | number | null | undefined;
interface Truth { file: string; expected: Record<Field, Val>; meta: { tags: string[]; requiresOcr?: boolean; gpaAcceptable?: string[]; universityAcceptable?: string[]; majorAcceptable?: string[]; workYearsFromDates?: number } }
const MIME: Record<string, string> = { ".pdf": "application/pdf", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".png": "image/png", ".txt": "text/plain", ".md": "text/markdown" };
const present = (v: Val) => v !== null && v !== undefined && v !== "";
const norm = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
function engKey(v: string) {
  const s = v.toLowerCase();
  const num = (s.match(/(\d+(?:\.\d+)?)/) ?? [])[1] ?? "";
  const kind = /ielts/.test(s) ? "ielts" : /itp/.test(s) ? "itp" : /toefl/.test(s) ? "ibt" : /pte/.test(s) ? "pte" : /duolingo/.test(s) ? "duo" : "other";
  return `${kind}:${Number(num)}`;
}
function same(f: Field, exp: Val, got: Val, meta: Truth["meta"]): boolean {
  if (!present(exp) || !present(got)) return false;
  const e = String(exp), g = String(got);
  switch (f) {
    case "gpa": {
      const ok = (x: string) => Number(x).toFixed(2) === Number(g).toFixed(2);
      return ok(e) || (meta.gpaAcceptable ?? []).some(ok);
    }
    case "englishScore": return engKey(e) === engKey(g);
    case "university": return (meta.universityAcceptable ?? [e]).some((c) => { const a = norm(g), b = norm(c); return a === b || a.includes(b) || b.includes(a); });
    case "major": return (meta.majorAcceptable ?? [e]).some((c) => { const tg = new Set(norm(g).split(" ")); const tc = norm(c).split(" "); const inter = tc.filter((t) => tg.has(t)).length; return inter / Math.max(1, new Set([...tc, ...tg]).size) >= 0.5 || norm(g).includes(norm(c)) || norm(c).includes(norm(g)); });
    case "workYears": return Number(e) === Number(g);
    default: return e === g;
  }
}
type Kind = "tp" | "tn" | "wrong" | "missed" | "halluc" | "derived_ok";
function classify(f: Field, t: Truth, got: Val): Kind {
  const exp = t.expected[f];
  if (present(exp)) return !present(got) ? "missed" : same(f, exp, got, t.meta) ? "tp" : "wrong";
  if (!present(got)) return "tn";
  if (f === "workYears" && Math.abs(Number(got) - (t.meta.workYearsFromDates ?? 0)) <= 1) return "derived_ok";
  return "halluc";
}

const meter = new Meter();
let SESSION = "";
let ipc = 1;
type Prof = Record<string, Val>;
interface Analysis { ok: boolean; status?: string; profile: Prof; sources: Record<string, string>; rejected: string[]; notices: string[]; mode?: string; provider?: string; method?: string; ms: number; err?: string; llmUsed?: boolean; visionConsentRequired?: boolean }

async function analyze(post: (r: Request) => Promise<Response>, file: string, label: string): Promise<Analysis> {
  const abs = assertFixturePath(file);
  const ext = path.extname(abs).toLowerCase();
  const buf = readFileSync(abs);
  const body: Record<string, unknown> = { consent: true, visionConsent: true, lang: "en", fileName: label + ext, mimeType: MIME[ext] ?? "", round: 1 };
  if (ext === ".txt" || ext === ".md") body.rawText = buf.toString("utf8");
  else body.fileBase64 = `data:${MIME[ext] ?? "application/octet-stream"};base64,${buf.toString("base64")}`;
  const t0 = Date.now();
  try {
    const res = await post(new Request("http://localhost:3000/api/cv-analyze", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: SESSION, "x-real-ip": `10.3.${Math.floor(ipc / 250)}.${(ipc++ % 250) + 1}` }, body: JSON.stringify(body) }));
    const j = (await res.json()) as { ok: boolean; status?: string; error?: string; extractedProfile?: Prof; mode?: string; provider?: string; notices?: Array<{ code: string }>; extraction?: { fieldSources?: Record<string, string>; rejectedLlmFields?: string[]; visionConsentRequired?: boolean; method?: string }; tokenSavings?: { extractionMethod?: string } };
    const ms = Date.now() - t0;
    if (!j.ok) return { ok: false, profile: {}, sources: {}, rejected: [], notices: [], ms, err: j.error ?? String(res.status) };
    return { ok: true, status: j.status, profile: j.extractedProfile ?? {}, sources: j.extraction?.fieldSources ?? {}, rejected: j.extraction?.rejectedLlmFields ?? [], notices: (j.notices ?? []).map((n) => n.code), mode: j.mode, provider: j.provider, method: j.tokenSavings?.extractionMethod, ms, visionConsentRequired: j.extraction?.visionConsentRequired };
  } catch (e) {
    return { ok: false, profile: {}, sources: {}, rejected: [], notices: [], ms: Date.now() - t0, err: (e as Error).message.slice(0, 120) };
  }
}

async function main() {
  const keyLoaded = loadGeminiKey();
  if (!keyLoaded) throw new Error("no GEMINI_API_KEY in .env.local");
  const KEY = process.env.GEMINI_API_KEY as string;
  meter.install();
  const { POST } = (await import("../frontend/app/api/cv-analyze/route")) as { POST: (r: Request) => Promise<Response> };
  const { signSessionToken, USER_SESSION_COOKIE } = await import("../frontend/lib/session-token");
  SESSION = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-cv-live", email: "eval-cv-live@overseas.local", displayName: "Eval", role: "user", ttlSec: 7200 })}`;

  const sets: Array<{ name: string; dir: string; truth: Truth[] }> = [];
  for (const [name, dir] of [["cv50", "cv50"], ["holdout", "cv-holdout"], ["holdout2", "cv-holdout2"], ["holdout2img", "cv-holdout2-img"]] as const) {
    if (SET === "all" ? (name === "holdout2" || name === "holdout2img") : SET !== name) continue;
    const d = path.join(FIXTURES_ROOT, dir);
    sets.push({ name, dir: d, truth: JSON.parse(readFileSync(path.join(d, "truth.json"), "utf8")) as Truth[] });
  }
  let queue = sets.flatMap((s) => s.truth.map((t) => ({ set: s.name, dir: s.dir, t })));
  queue = queue.slice(0, LIMIT);

  const rows: Array<Record<string, unknown>> = [];
  const cellsOff: Array<{ id: string; f: Field; k: Kind }> = [];
  const cellsLive: Array<{ id: string; f: Field; k: Kind }> = [];
  const llmAdded: Array<{ id: string; f: string; offline: Val; live: Val; truth: Val; verdict: string }> = [];
  const perFileCalls: number[] = [];

  if (!ONLY_SIM) {
    for (const [i, q] of queue.entries()) {
      const id = `${q.set}/${q.t.file}`;
      const file = path.join(q.dir, q.t.file);
      process.env.GEMINI_API_KEY = "";
      meter.label = `cv-off:${id}`;
      const off = await analyze(POST, file, `x${i}`);
      process.env.GEMINI_API_KEY = KEY;
      meter.label = `cv-live:${id}`;
      const before = meter.calls.filter((c) => !c.simulated).length;
      const live = await analyze(POST, file, `x${i}`);
      const mine = meter.calls.slice(before).filter((c) => !c.simulated);
      perFileCalls.push(mine.length);
      for (const f of FIELDS) {
        cellsOff.push({ id, f, k: classify(f, q.t, off.profile[f]) });
        cellsLive.push({ id, f, k: classify(f, q.t, live.profile[f]) });
        const a = off.profile[f];
        const b = live.profile[f];
        if (String(a ?? "") !== String(b ?? "")) {
          const ko = classify(f, q.t, a);
          const kl = classify(f, q.t, b);
          const verdict = kl === "tp" || kl === "tn" || kl === "derived_ok" ? (ko === "tp" || ko === "tn" ? "neutral" : "improved") : ko === "tp" || ko === "tn" || ko === "derived_ok" ? "regressed" : "both_wrong_changed";
          llmAdded.push({ id, f, offline: a, live: b, truth: q.t.expected[f], verdict: kl === "halluc" ? "hallucination" : verdict });
        }
      }
      // claims the model made vs what survived verification
      const claimsRaw = mine.filter((c) => c.rawText && /"evidence"/.test(c.rawText)).map((c) => c.rawText as string);
      let claimCount = 0;
      for (const r of claimsRaw) {
        try {
          const j = JSON.parse(r) as Record<string, { value?: unknown } | null>;
          claimCount += FIELDS.filter((f) => j[f] && j[f]!.value !== null && j[f]!.value !== undefined && j[f]!.value !== "").length;
        } catch { /* ignore */ }
      }
      rows.push({ id, requiresOcr: Boolean(q.t.meta.requiresOcr), offlineMethod: off.method, liveMethod: live.method, liveMode: live.mode, provider: live.provider, ok: live.ok, err: live.err, offMs: off.ms, liveMs: live.ms, liveCalls: mine.length, callStatuses: mine.map((c) => c.status), models: mine.map((c) => c.model), llmFieldSources: Object.entries(live.sources).filter(([, s]) => s === "llm-verified").map(([k]) => k), rejected: live.rejected, claimCount, notices: live.notices, visionConsentRequired: live.visionConsentRequired });
      process.stdout.write(`${i + 1}/${queue.length} ${id} calls=${mine.length} ms=${live.ms} budget=${readBudget().used}\n`);
      await new Promise((r) => setTimeout(r, Number(process.env.EVAL_PACE_MS ?? 1200)));
    }
  }

  // ---- fallback simulation (no cost)
  const sim: Array<Record<string, unknown>> = [];
  if (!SKIP_SIM) {
    const picks = [sets.find((s) => s.name === "cv50"), sets.find((s) => s.name === "holdout")].filter(Boolean).flatMap((s) => (s ? s.truth.filter((t) => !t.meta.requiresOcr).slice(0, 2).map((t) => ({ dir: s.dir, t })) : []));
    const ocrPick = sets.find((s) => s.name === "cv50")?.truth.find((t) => t.meta.requiresOcr && t.file.endsWith(".png"));
    process.env.GEMINI_API_KEY = KEY;
    for (const mode of ["500", "429", "garbage", "empty", "hang", "slow"] as const) {
      meter.sim = mode;
      meter.slowMs = 4000;
      for (const p of picks.slice(0, mode === "hang" ? 1 : 2)) {
        meter.label = `sim-${mode}`;
        const file = path.join(p.dir, p.t.file);
        process.env.GEMINI_API_KEY = "";
        const off = await analyze(POST, file, "s");
        process.env.GEMINI_API_KEY = KEY;
        // models in cooldown from a previous 429 simulation would hide later modes: nothing to reset (module state); note it
        const callsBefore = meter.calls.length;
        const r = await analyze(POST, file, "s");
        const nCalls = meter.calls.length - callsBefore;
        const same = JSON.stringify(Object.fromEntries(FIELDS.map((f) => [f, off.profile[f] ?? null]))) === JSON.stringify(Object.fromEntries(FIELDS.map((f) => [f, r.profile[f] ?? null])));
        sim.push({ mode, file: p.t.file, ok: r.ok, status: r.status, ms: r.ms, simulatedCalls: nCalls, profileEqualsOffline: same, err: r.err, llmMode: r.mode, provider: r.provider });
      }
      if (mode === "hang" && ocrPick) {
        meter.label = "sim-hang-vision";
        const t0 = Date.now();
        const r = await analyze(POST, path.join(sets.find((s) => s.name === "cv50")!.dir, ocrPick.file), "s");
        sim.push({ mode: "hang+vision-image", file: ocrPick.file, ok: r.ok, ms: Date.now() - t0, notices: r.notices, visionConsentRequired: r.visionConsentRequired, provider: r.provider });
      }
      if (mode === "429" && ocrPick) {
        meter.label = "sim-429-vision";
        const r = await analyze(POST, path.join(sets.find((s) => s.name === "cv50")!.dir, ocrPick.file), "s");
        sim.push({ mode: "429+vision-image", file: ocrPick.file, ok: r.ok, ms: r.ms, notices: r.notices, provider: r.provider });
      }
      meter.sim = "pass";
    }
    process.env.GEMINI_API_KEY = KEY;
  }

  // ---- aggregate
  const agg = (cells: Array<{ f: Field; k: Kind }>, fields: readonly Field[]) => {
    const cs = cells.filter((c) => fields.includes(c.f));
    const n = cs.length;
    const ok = cs.filter((c) => c.k === "tp" || c.k === "tn" || c.k === "derived_ok").length;
    const tp = cs.filter((c) => c.k === "tp").length;
    const truthPresent = cs.filter((c) => c.k === "tp" || c.k === "wrong" || c.k === "missed").length;
    const nulls = cs.filter((c) => c.k === "tn" || c.k === "halluc").length;
    return { cells: n, exact: n ? Math.round((ok / n) * 1000) / 10 : null, recallPct: truthPresent ? Math.round((tp / truthPresent) * 1000) / 10 : null, wrong: cs.filter((c) => c.k === "wrong").length, missed: cs.filter((c) => c.k === "missed").length, halluc: cs.filter((c) => c.k === "halluc").length, hallucRatePct: nulls ? Math.round((cs.filter((c) => c.k === "halluc").length / nulls) * 1000) / 10 : null };
  };
  const TARGET = ["gpa", "englishScore", "degreeLevel", "university"] as const;
  const textRowsOnly = (cells: typeof cellsOff) => cells.filter((c) => !rows.find((r) => r.id === c.id)?.requiresOcr);
  const ocrOnly = (cells: typeof cellsOff) => cells.filter((c) => rows.find((r) => r.id === c.id)?.requiresOcr);
  const liveMs = rows.filter((r) => r.ok).map((r) => Number(r.liveMs));
  const callMs = meter.calls.filter((c) => !c.simulated && typeof c.status === "number" && c.status === 200).map((c) => c.ms);
  const statusCounts: Record<string, number> = {};
  for (const c of meter.calls.filter((x) => !x.simulated)) statusCounts[String(c.status)] = (statusCounts[String(c.status)] ?? 0) + 1;
  const modelCounts: Record<string, number> = {};
  for (const c of meter.calls.filter((x) => !x.simulated)) modelCounts[c.model] = (modelCounts[c.model] ?? 0) + 1;
  const totalClaims = rows.reduce((a, r) => a + Number(r.claimCount ?? 0), 0);
  const totalRejected = rows.reduce((a, r) => a + (r.rejected as string[]).length, 0);
  const llmVerifiedFills = rows.reduce((a, r) => a + (r.llmFieldSources as string[]).length, 0);
  const result = {
    generatedAt: new Date().toISOString(),
    inputs: "tests/fixtures only (cv50 + cv-holdout); CV/ never read",
    liveCallsTotalSoFar: readBudget(),
    files: rows.length,
    callsPerFile: { mean: perFileCalls.length ? Math.round((perFileCalls.reduce((a, b) => a + b, 0) / perFileCalls.length) * 100) / 100 : null, max: Math.max(0, ...perFileCalls) },
    liveCallStatusCounts: statusCounts,
    liveCallModelCounts: modelCounts,
    textFixtures: { offline: { all: agg(textRowsOnly(cellsOff), FIELDS), target: agg(textRowsOnly(cellsOff), TARGET) }, live: { all: agg(textRowsOnly(cellsLive), FIELDS), target: agg(textRowsOnly(cellsLive), TARGET) } },
    imageOnlyFixtures: { n: rows.filter((r) => r.requiresOcr).length, offline: agg(ocrOnly(cellsOff), FIELDS), live: agg(ocrOnly(cellsLive), FIELDS), liveVisionUsed: rows.filter((r) => r.requiresOcr && r.liveMethod === "gemini-vision-ocr").length },
    perField: Object.fromEntries(FIELDS.map((f) => [f, { offline: agg(cellsOff.filter((c) => c.f === f), [f]), live: agg(cellsLive.filter((c) => c.f === f), [f]) }])),
    llmContribution: {
      changedCells: llmAdded.length,
      improved: llmAdded.filter((x) => x.verdict === "improved").length,
      regressed: llmAdded.filter((x) => x.verdict === "regressed").length,
      hallucinations: llmAdded.filter((x) => x.verdict === "hallucination").length,
      bothWrongChanged: llmAdded.filter((x) => x.verdict === "both_wrong_changed").length,
      neutral: llmAdded.filter((x) => x.verdict === "neutral").length,
      details: llmAdded.slice(0, 80),
    },
    evidence: { modelClaims: totalClaims, rejectedByVerifier: totalRejected, rejectionRatePct: totalClaims ? Math.round((totalRejected / totalClaims) * 1000) / 10 : null, fieldsFilledByLlmVerified: llmVerifiedFills },
    latency: { routeLiveMs: { p50: percentile(liveMs, 50), p95: percentile(liveMs, 95), max: Math.max(0, ...liveMs) }, geminiCallMs200: { p50: percentile(callMs, 50), p95: percentile(callMs, 95), n: callMs.length } },
    fallbackSimulation: sim,
    rows,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, `eval-live-cv${NAME}.json`), JSON.stringify(result, null, 2));
  const rest = { ...result, rows: undefined };
  const llmc = { ...result.llmContribution, details: undefined };
  console.log(JSON.stringify({ ...rest, llmContribution: llmc, fallbackSimulation: sim }, null, 1));
}
main().catch((e) => {
  console.error(String(e).replace(/AIza[0-9A-Za-z_-]+/g, "[redacted]"));
  process.exit(1);
});
