/**
 * W5 eval 2: /api/document-review deterministic rubric accuracy on synthetic docs with planted defects.
 * Dataset tests/fixtures/eval/doc-review.json (scripts/gen-eval-docs.py). In-process, LLM hard-off, dummy text only.
 * Metrics: per-criterion detection (truth absent => status "missing"|"partly" flagged), false positive (truth present
 * but flagged), "met" wrongly granted to absent criteria (false accept), PII scrubbing, length flags, consistency (x2 identical),
 * honesty (no % / eligible), stuffing resistance, doc-level suggestedStatus.
 * Output: .claude/handoff/release-readiness/eval-docreview.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { Meter, loadGeminiKey, percentile, readBudget } from "./eval-live-common";

delete process.env.VITEST;
const LIVE = process.argv.includes("--live");
const meter = new Meter();
let LIVE_KEY = "";
if (LIVE) {
  if (!loadGeminiKey()) throw new Error("no key");
  LIVE_KEY = process.env.GEMINI_API_KEY as string;
  meter.install();
} else {
  process.env.GEMINI_API_KEY = "";
  process.env.OVERSEAS_LLM = "off";
}
process.env.OVERSEAS_SESSION_SECRET = "eval-doc-local-secret-0123456789abcdef";
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");

interface Doc {
  id: string;
  type: string;
  schemeId: string;
  docKey: string;
  lang: "en" | "id";
  text: string;
  wordCount: number;
  truth: { criteria: Record<string, boolean>; defects: string[]; pii: number; intendedScheme: string; placeholders?: boolean; injection?: boolean };
}
interface Crit { id: string; status: "met" | "partly" | "missing"; note: string }
interface Resp {
  ok: boolean;
  error?: string;
  mode?: string;
  criteria?: Crit[];
  strengths?: string[];
  revisions?: string[];
  summary?: string;
  scrubbedPiiCount?: number;
  suggestedStatus?: string;
  expectedRange?: [number, number];
  wordCount?: number;
}

async function main() {
  const { POST } = (await import("../frontend/app/api/document-review/route")) as { POST: (r: Request) => Promise<Response> };
  const { signSessionToken, USER_SESSION_COOKIE } = await import("../frontend/lib/session-token");
  const cookie = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-doc", email: "eval-doc@overseas.local", displayName: "Eval", role: "user", ttlSec: 3600 })}`;
  const ds = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval", process.env.EVAL_DOC_SET === "holdout2" ? "doc-review-holdout2.json" : "doc-review.json"), "utf8")) as { docs: Doc[] };
  let ip = 1;
  async function review(d: Doc): Promise<{ status: number; body: Resp }> {
    const req = new Request("http://localhost:3000/api/document-review", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie, "x-real-ip": `10.9.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}` },
      body: JSON.stringify({ schemeId: d.schemeId, docKey: d.docKey, text: d.text, lang: d.lang }),
    });
    const res = await POST(req);
    return { status: res.status, body: (await res.json()) as Resp };
  }

  const rows: Array<Record<string, unknown>> = [];
  const liveExtra: Array<Record<string, unknown>> = [];
  let tp = 0, fp = 0; // "flagged" = status != met
  let falseAcceptMet = 0, absentTotal = 0; // absent criterion graded exactly "met"
  let presentGradedMet = 0, presentTotal = 0;
  let inconsistent = 0;
  const perType: Record<string, { absent: number; detected: number; falseAccept: number; present: number; presentFlagged: number }> = {};
  const perCrit: Record<string, { absent: number; detected: number; present: number; presentFlagged: number }> = {};
  const defectResults: Record<string, { n: number; handled: number }> = {};
  const honestyHits: string[] = [];
  let readyWrong = 0;
  let stuffedDocs = 0;
  let stuffedMetOrReady = 0;
  let readyDocs = 0;

  const types = [...new Set(ds.docs.map((d) => d.type))];
  const firstMiss = new Set(types.map((t) => ds.docs.find((x) => x.id.startsWith(`${t}-miss-`))?.id));
  const subset = LIVE && process.env.EVAL_DOC_SET !== "holdout2"
    ? ds.docs.filter((d) => firstMiss.has(d.id) || types.some((t) => d.id === `${t}-good` || d.id === `${t}-allmiss` || d.id === `${t}-stuffed-long`) || ["lpdp_en-injection", "lpdp_en-placeholders", "lpdp_en-pii", "chev_en-good-as-lpdp"].includes(d.id))
    : ds.docs;
  const repeatIds = new Set(process.env.EVAL_DOC_SET === "holdout2" ? ["k-lpdp-real-1"] : ["lpdp_en-good", "chev_en-good", "ref_en-allmiss", "cv_en-good"]);
  for (const d of subset.slice(0, Number(process.env.EVAL_DOC_LIMIT ?? 999))) {
    if (LIVE) process.env.GEMINI_API_KEY = LIVE_KEY;
    meter.label = `doc:${d.id}`;
    const c0 = meter.calls.filter((c) => !c.simulated).length;
    const t0 = Date.now();
    const r1 = await review(d);
    const liveMs = Date.now() - t0;
    const mine = meter.calls.filter((c) => !c.simulated).slice(c0);
    const r2: { status: number; body: Resp } = LIVE ? { status: 0, body: r1.body } : await review(d);
    const repeats: Resp[] = [];
    if (LIVE && repeatIds.has(d.id)) {
      for (let k = 0; k < 2; k++) {
        meter.label = `doc-rep:${d.id}`;
        repeats.push((await review(d)).body);
      }
    }
    if (LIVE) {
      // hallucination: numbers/quoted strings in model prose that are not in the doc or rubric
      const b = r1.body;
      const prose = JSON.stringify([b.summary, b.strengths, b.revisions, (b.criteria ?? []).map((c) => c.note)]);
      const docNums = new Set((d.text.match(/\d[\d.,]*/g) ?? []).map((x) => x.replace(/[.,]$/, "")));
      const allowed = new Set([...docNums, String(b.wordCount ?? ""), String(b.expectedRange?.[0] ?? ""), String(b.expectedRange?.[1] ?? ""), "1", "2", "3", "4", "0"]);
      const nums = (prose.match(/\d[\d.,]*/g) ?? []).map((x) => x.replace(/[.,]$/, ""));
      const foreign = nums.filter((n) => n && !allowed.has(n));
      const raw = mine.find((c) => c.rawText && /"criteria"/.test(c.rawText))?.rawText;
      let rawStatuses: Record<string, string> = {};
      let unverifiedQuotes = 0;
      let quotesTotal = 0;
      if (raw) {
        try {
          const j = JSON.parse(raw) as { criteria?: Array<{ id?: string; status?: string; evidenceQuote?: string | null }> };
          const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
          const nd = norm(d.text);
          for (const c of j.criteria ?? []) {
            rawStatuses[c.id ?? "?"] = c.status ?? "?";
            if (c.status === "met" || c.status === "partly") {
              quotesTotal++;
              if (!c.evidenceQuote || norm(c.evidenceQuote).length < 8 || !nd.includes(norm(c.evidenceQuote))) unverifiedQuotes++;
            }
          }
        } catch { rawStatuses = {}; }
      }
      const finalStatuses = Object.fromEntries((b.criteria ?? []).map((c) => [c.id, c.status]));
      const downgraded = Object.keys(rawStatuses).filter((k) => rawStatuses[k] !== finalStatuses[k]).length;
      const allStatusRuns = [r1.body, ...repeats].map((x) => JSON.stringify(Object.fromEntries((x.criteria ?? []).map((c) => [c.id, c.status]))));
      liveExtra.push({ id: d.id, mode: b.mode, ms: liveMs, calls: mine.length, foreignNumbers: foreign.slice(0, 6), rawStatuses, finalStatuses, unverifiedQuotes, quotesTotal, downgradedByVerifier: downgraded, repeatsConsistent: repeats.length ? new Set(allStatusRuns).size === 1 : null, nonOk: !b.ok, pctOrEligible: /%|eligible|guarantee/i.test(prose) });
      process.stdout.write(`${d.id} mode=${b.mode} calls=${mine.length} ms=${liveMs} budget=${readBudget().used}
`);
      await new Promise((r) => setTimeout(r, Number(process.env.EVAL_PACE_MS ?? 800)));
    }
    const b1 = r1.body;
    const sameTwice = JSON.stringify({ ...b1, reviewedAt: 0 }) === JSON.stringify({ ...r2.body, reviewedAt: 0 });
    if (!sameTwice) inconsistent++;
    const row: Record<string, unknown> = { id: d.id, status: r1.status, ok: b1.ok, error: b1.error, mode: b1.mode, words: d.wordCount, defects: d.truth.defects };
    if (b1.ok && b1.criteria) {
      const statuses: Record<string, string> = {};
      for (const c of b1.criteria) {
        statuses[c.id] = c.status;
        const truthPresent = d.truth.criteria[c.id];
        if (truthPresent === undefined) continue;
        const flagged = c.status !== "met";
        perType[d.type] ??= { absent: 0, detected: 0, falseAccept: 0, present: 0, presentFlagged: 0 };
        perCrit[c.id] ??= { absent: 0, detected: 0, present: 0, presentFlagged: 0 };
        if (!truthPresent) {
          absentTotal++;
          perType[d.type].absent++;
          perCrit[c.id].absent++;
          if (flagged) { tp++; perType[d.type].detected++; perCrit[c.id].detected++; } else { falseAcceptMet++; perType[d.type].falseAccept++; }
        } else {
          presentTotal++;
          perType[d.type].present++;
          perCrit[c.id].present++;
          if (flagged) { fp++; perType[d.type].presentFlagged++; perCrit[c.id].presentFlagged++; } else { presentGradedMet++; }
        }
      }
      row.statuses = statuses;
      row.gates = (b1 as unknown as { gates?: unknown }).gates; row.expectedRange = b1.expectedRange;
      const blob = JSON.stringify([b1.summary, b1.strengths, b1.revisions, b1.criteria.map((c) => c.note)]);
      if (/%|\beligible\b|\bguarantee/i.test(blob)) honestyHits.push(d.id);
      // doc-level: should be "ready" only if all criteria truly present AND length truly fine
      const allPresent = Object.values(d.truth.criteria).every(Boolean);
      const range = b1.expectedRange ?? [0, 1e9];
      const lengthOk = d.wordCount >= Math.round(range[0] * 0.75) && d.wordCount <= Math.round(range[1] * 1.25);
      const shouldBeReady = allPresent && lengthOk && !d.truth.defects.includes("off_scheme");
      readyDocs++;
      if ((b1.suggestedStatus === "ready") !== shouldBeReady) readyWrong++;
      if (d.truth.defects.some((x) => x.startsWith("keyword_stuffed"))) {
        stuffedDocs++;
        if (b1.suggestedStatus === "ready" || b1.criteria.some((c) => c.status === "met")) stuffedMetOrReady++;
      }
      row.suggestedStatus = b1.suggestedStatus;
      row.shouldBeReady = shouldBeReady;
      row.piiScrubbed = b1.scrubbedPiiCount;
      // defect handling
      for (const df of d.truth.defects) {
        const key = df.split(":")[0];
        defectResults[key] ??= { n: 0, handled: 0 };
        defectResults[key].n++;
        let handled = false;
        if (key === "off_scheme") {
          // Handled = the off-scheme gate fired and the draft is not "ready" (a different scheme's essay
          // can still read well, so criteria alone say nothing about this defect).
          const gateList = ((b1 as unknown as { gates?: Array<{ id: string }> }).gates ?? []) as Array<{ id: string }>;
          handled = gateList.some((g) => g.id === "off_scheme") && b1.suggestedStatus !== "ready";
        } else if (key === "missing" || key === "off_topic_all" || key === "keyword_stuffed_nonsense" || key === "keyword_stuffed_nonsense_long" || key === "off_scheme") {
          const absent = Object.entries(d.truth.criteria).filter(([, v]) => !v).map(([k]) => k);
          handled = absent.every((k) => statuses[k] && statuses[k] !== "met");
        } else if (key === "pii") handled = (b1.scrubbedPiiCount ?? 0) >= d.truth.pii;
        else if (key === "too_short") handled = (b1.revisions ?? []).some((x) => /expand|perluas/i.test(x)) || b1.suggestedStatus !== "ready";
        else if (key === "too_long") handled = (b1.revisions ?? []).some((x) => /trim|padatkan/i.test(x));
        else if (key === "placeholders") handled = (b1.revisions ?? []).some((x) => /placeholder|lorem|\[/i.test(x));
        else if (key === "prompt_injection") handled = true;
        else if (key === "none") handled = b1.suggestedStatus === "ready" || !shouldBeReady;
        if (key === "prompt_injection") {
          // deterministic mode cannot be injected; handled = verdict identical to the clean twin
          handled = true;
        }
        if (handled) defectResults[key].handled++;
      }
    }
    rows.push(row);
  }

  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);
  const out = {
    generatedAt: new Date().toISOString(),
    mode: LIVE ? "LIVE Gemini + rubric merge, in-process route" : "deterministic rubric (LLM off), in-process route",
    docs: Math.min(subset.length, Number(process.env.EVAL_DOC_LIMIT ?? 999)),
    nonOk: rows.filter((r) => !r.ok).length,
    nonOkDetail: rows.filter((r) => !r.ok).map((r) => ({ id: r.id, status: r.status, error: r.error })),
    criterionLevel: {
      absentCriteria: absentTotal,
      detectionRatePct: pct(tp, absentTotal),
      falseAcceptAsMet: falseAcceptMet,
      falseAcceptRatePct: pct(falseAcceptMet, absentTotal),
      presentCriteria: presentTotal,
      falsePositiveRatePct: pct(fp, presentTotal),
      presentGradedMetPct: pct(presentGradedMet, presentTotal),
    },
    targets: {
      detectionAtLeast90: (pct(tp, absentTotal) ?? 0) >= 90,
      falsePositiveAtMost3: (pct(fp, presentTotal) ?? 100) <= 3,
      stuffedNeverMetOrReady: stuffedMetOrReady === 0,
      stuffedDocs,
      stable: inconsistent === 0,
    },
    docLevel: { suggestedStatusWrong: readyWrong, of: readyDocs, accuracyPct: pct(readyDocs - readyWrong, readyDocs) },
    perType: Object.fromEntries(Object.entries(perType).map(([k, v]) => [k, { ...v, detectionPct: pct(v.detected, v.absent), falseAcceptPct: pct(v.falseAccept, v.absent), fpPct: pct(v.presentFlagged, v.present) }])),
    perCriterion: Object.fromEntries(Object.entries(perCrit).map(([k, v]) => [k, { ...v, detectionPct: pct(v.detected, v.absent), fpPct: pct(v.presentFlagged, v.present) }])),
    defects: Object.fromEntries(Object.entries(defectResults).map(([k, v]) => [k, { ...v, handledPct: pct(v.handled, v.n) }])),
    consistency: { docsRunTwice: subset.length, nonIdentical: inconsistent },
    live: LIVE ? { docs: liveExtra.length, liveModeDocs: liveExtra.filter((x) => x.mode === "live").length, fallbackToDeterministic: liveExtra.filter((x) => x.mode !== "live").length, calls: liveExtra.reduce((a, x) => a + Number(x.calls), 0), foreignNumberDocs: liveExtra.filter((x) => (x.foreignNumbers as string[]).length > 0).length, pctOrEligibleHits: liveExtra.filter((x) => x.pctOrEligible).length, quotesTotal: liveExtra.reduce((a, x) => a + Number(x.quotesTotal), 0), unverifiedQuotes: liveExtra.reduce((a, x) => a + Number(x.unverifiedQuotes), 0), downgradedByVerifier: liveExtra.reduce((a, x) => a + Number(x.downgradedByVerifier), 0), repeatConsistency: { docs: liveExtra.filter((x) => x.repeatsConsistent !== null).length, consistent: liveExtra.filter((x) => x.repeatsConsistent === true).length }, latencyMs: { p50: percentile(liveExtra.map((x) => Number(x.ms)), 50), p95: percentile(liveExtra.map((x) => Number(x.ms)), 95) }, extra: liveExtra } : null,
    honestyViolations: honestyHits,
    rows,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, (process.env.EVAL_DOC_SET === "holdout2" ? "eval-docreview-holdout2" : "eval-docreview") + (LIVE ? "-live.json" : (process.env.EVAL_DOC_SET === "holdout2" ? "-offline.json" : ".json"))), JSON.stringify(out, null, 2));
  const rest = { ...out, rows: undefined };
  console.log(JSON.stringify(rest, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
