/**
 * W5 eval 4 (+ layer 2 of eval 1): /api/run end to end, offline (no LLM), in-process route handler.
 * For each dummy CV (tests/fixtures/cv50 text from tests/fixtures/eval/cvtext) POST /api/run phase "full":
 *  - profile-to-dossier fidelity of the regex prefill (parseCvPrefill) against truth.json
 *  - fabricated-input audit (values the pipeline invents: citizenship default, test dates, work periods)
 *  - Inspector counts on the SSE stream == runCheck on the same effective dossier (faithfulness)
 *  - Examiner exactQuote appears verbatim in the CV text, wordCount correct
 *  - fitNote claims vs counts ("Strong fit" with unknowns dominating, 0 met)
 *  - banned phrases ("%", eligible, guaranteed, accepted, rejected) anywhere in the stream
 *  - determinism (same request twice => identical modulo timing fields)
 * Only dummy fixtures. LLM is hard-off (GEMINI_API_KEY blank, never loaded from .env.local).
 * Output: .claude/handoff/release-readiness/eval-run.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

delete process.env.VITEST;
process.env.GEMINI_API_KEY = "";
process.env.OVERSEAS_LLM = "off";
process.env.OVERSEAS_SESSION_SECRET = "eval-run-local-secret-0123456789abcdef";
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");
const TEXT_DIR = path.join(ROOT, "tests/fixtures/eval/cvtext");
const TODAY = "2026-11-25";

interface Truth {
  file: string;
  expected: Record<string, string | number | null>;
  meta: { tags: string[]; requiresOcr?: boolean };
}
const truth = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/cv50/truth.json"), "utf8")) as Truth[];

type Ev = { type: string; agent?: string; result?: Record<string, unknown>; text?: string; ms?: number; [k: string]: unknown };

async function main() {
  const { POST } = (await import("../frontend/app/api/run/route")) as { POST: (r: Request) => Promise<Response> };
  const { runDeterministicAgents } = await import("../backend/src/agents/reducer");
  const { runCheck } = await import("../backend/src/engine");
  const { signSessionToken, USER_SESSION_COOKIE } = await import("../frontend/lib/session-token");
  const cookie = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-run", email: "eval-run@overseas.local", displayName: "Eval", role: "user", ttlSec: 3600 })}`;
  let ip = 1;

  async function call(body: Record<string, unknown>): Promise<{ status: number; events: Ev[]; raw: string }> {
    const req = new Request("http://localhost:3000/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie, "x-real-ip": `10.7.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}` },
      body: JSON.stringify(body),
    });
    const res = await POST(req);
    const raw = await res.text();
    const events: Ev[] = [];
    for (const line of raw.split("\n")) if (line.startsWith("data: ")) events.push(JSON.parse(line.slice(6)) as Ev);
    return { status: res.status, events, raw };
  }

  const stripTiming = (s: string) => s.replace(/"ms":\d+/g, '"ms":0').replace(/"(?:elapsedMs|latencyMs|durationMs)":\d+/g, '"ms":0');
  const cvPrefillRows: Array<Record<string, unknown>> = [];
  const faith: Array<Record<string, unknown>> = [];
  const examinerRows: Array<Record<string, unknown>> = [];
  const noteRows: Array<Record<string, unknown>> = [];
  const banned: Array<{ id: string; match: string; where: string }> = [];
  let nondeterministic = 0;
  let statusFail = 0;
  let nRuns = 0;
  const fabricated = { citizenshipDefaultedToID: 0, citizenshipTruthNullOrOther: 0, testDateFabricated: 0, testsWithDate: 0, workFabricated: 0, workPeriods: 0, ieltsBandFabricated: 0, ieltsTests: 0 };
  const sampleIds: string[] = [];
  const fabVerdicts = { testDateValid: 0, workHours: 0, citizenshipMetButTruthNotID: 0 };

  for (const t of truth) {
    const id = t.file.replace(/\.[^.]+$/, "");
    const tp = path.join(TEXT_DIR, `${id}.txt`);
    if (!existsSync(tp) || t.meta.requiresOcr) continue;
    const cvText = readFileSync(tp, "utf8");
    if (cvText.trim().length < 80) continue;
    const exp = t.expected;
    const answers = {
      destination: (exp.destination as string) ?? "ANY",
      degree: (exp.degree as string) ?? "Master",
      startYear: (exp.startYear as number) ?? 2027,
    };
    const body = { phase: "full", answers, cvText, consent: true, lang: "en", today: TODAY };
    const r1 = await call(body);
    nRuns++;
    if (r1.status !== 200) {
      statusFail++;
      continue;
    }
    if (nRuns <= 12) {
      const r2 = await call(body);
      if (stripTiming(r1.raw) !== stripTiming(r2.raw)) nondeterministic++;
    }
    sampleIds.push(id);

    // banned phrases
    const textBlob = r1.events.map((e) => JSON.stringify(e)).join("\n");
    for (const re of [/%/, /\beligible\b/i, /\bguarantee[d]?\b/i, /\bwill be (accepted|rejected)\b/i, /\bchance(s)? of (success|winning)\b/i]) {
      const m = textBlob.match(re);
      if (m) banned.push({ id, match: m[0], where: textBlob.slice(Math.max(0, (m.index ?? 0) - 40), (m.index ?? 0) + 40) });
    }

    // effective dossier replicated through the same code path
    const det = runDeterministicAgents(answers as never, undefined, cvText, TODAY, { mode: "simulated" });
    const dos = det.effectiveDossier;

    // prefill fidelity vs truth
    const gotGpa = dos.degree?.gpa?.value ?? null;
    const gotLevel = dos.degree?.level ?? null;
    const gotTest = dos.tests?.[0] ? `${dos.tests[0].test} ${dos.tests[0].score}` : null;
    const gotCit = dos.citizenship ?? null;
    const truthTestNorm = exp.englishScore ? String(exp.englishScore).replace("TOEFL iBT", "TOEFL_IBT").replace("TOEFL ITP", "TOEFL_ITP").replace("PTE Academic", "PTE_ACADEMIC").replace("Duolingo", "DUOLINGO") : null;
    const cmpGpa = exp.gpa === null ? (gotGpa === null ? "tn" : "halluc") : gotGpa !== null && Number(gotGpa).toFixed(2) === Number(exp.gpa).toFixed(2) ? "tp" : gotGpa === null ? "missed" : "wrong";
    const cmpLevel = exp.degreeLevel === null ? (gotLevel === null ? "tn" : "halluc") : gotLevel === exp.degreeLevel ? "tp" : gotLevel === null ? "missed" : "wrong";
    const cmpTest = truthTestNorm === null ? (gotTest === null ? "tn" : "halluc") : gotTest === truthTestNorm ? "tp" : gotTest === null ? "missed" : "wrong";
    const truthCit = exp.citizenship === "ID" ? "ID" : exp.citizenship === "OTHER" ? "NONID" : null;
    const cmpCit =
      truthCit === null ? (/* truth: CV says nothing */ "n/a-truth-null") : truthCit === "ID" ? (gotCit === "ID" ? "tp" : "wrong") : gotCit !== "ID" && gotCit !== null ? "tp" : "wrong";
    cvPrefillRows.push({ id, gpa: cmpGpa, degreeLevel: cmpLevel, englishScore: cmpTest, citizenship: cmpCit, truthCitizenship: exp.citizenship, gotCitizenship: gotCit });

    // fabricated-input audit
    if (exp.citizenship !== "ID") {
      fabricated.citizenshipTruthNullOrOther++;
      if (gotCit === "ID") fabricated.citizenshipDefaultedToID++;
    }
    for (const tt of dos.tests ?? []) {
      fabricated.testsWithDate++;
      if (tt.takenOn === "2026-03-15") fabricated.testDateFabricated++;
      if (tt.test === "IELTS") {
        fabricated.ieltsTests++;
        if (!/lowest\s+band|each\s+band|min/i.test(cvText) && tt.lowestBand === tt.score) fabricated.ieltsBandFabricated++;
      }
    }
    for (const w of dos.work ?? []) {
      fabricated.workPeriods++;
      if (w.hoursPerWeek === 40) fabricated.workFabricated++;
    }

    // faithfulness: SSE inspector counts vs runCheck on effective dossier
    const insp = r1.events.find((e) => e.type === "done" && e.agent === "inspector")?.result as { schemes?: Array<{ schemeId: string; metCount: number; notMetCount: number; unknownCount: number }> } | undefined;
    let mismatches = 0;
    let rowsChecked = 0;
    for (const row of insp?.schemes ?? []) {
      const chk = runCheck(row.schemeId, dos, { asOfDate: TODAY as never });
      const m = chk.verdicts.filter((v) => v.status === "met").length;
      const n = chk.verdicts.filter((v) => v.status === "not_met" || v.status === "partly").length;
      const u = chk.verdicts.filter((v) => v.status === "unknown").length;
      rowsChecked++;
      for (const v of chk.verdicts) {
        if (v.reasonCode === "TEST_DATE_VALID" && (v.inputsUsed as Record<string, unknown>).testDate === "2026-03-15") fabVerdicts.testDateValid++;
        if (v.reasonCode.startsWith("HOURS") && (dos.work ?? []).some((w) => w.hoursPerWeek === 40 && /^\d{4}-\d{2}$/.test(w.start))) fabVerdicts.workHours++;
        if (/citizenship|nationality/.test(v.ruleId) && v.status === "met" && exp.citizenship !== "ID") fabVerdicts.citizenshipMetButTruthNotID++;
      }
      if (m !== row.metCount || n !== row.notMetCount || u !== row.unknownCount) mismatches++;
    }
    faith.push({ id, rowsChecked, countMismatches: mismatches, hasInspector: Boolean(insp) });

    // fitNote claims vs counts (screen phase candidates)
    const sc = await call({ phase: "screen", answers, cvText, consent: true, lang: "en", today: TODAY });
    const screenDone = sc.events.filter((e) => e.type === "done");
    const cands = (screenDone.map((e) => e.result as { candidates?: Array<Record<string, unknown>> } | undefined).find((r) => r?.candidates)?.candidates ?? []) as Array<{ schemeId: string; fitNote: string; metCount: number; notMetCount: number; unknownCount: number }>;
    for (const c of cands) {
      const strong = /strong fit|sesuai jalur/i.test(c.fitNote);
      const overstates = strong && c.unknownCount > c.metCount;
      const zeroMet = strong && c.metCount === 0;
      noteRows.push({ id, schemeId: c.schemeId, strong, overstates, zeroMet, met: c.metCount, notMet: c.notMetCount, unknown: c.unknownCount, note: c.fitNote.slice(0, 160) });
    }

    // examiner
    const ex = r1.events.find((e) => e.type === "done" && e.agent === "examiner")?.result as { sections?: Array<{ status: string; exactQuote: string | null; section: string }>; wordCount?: number; hasCvText?: boolean } | undefined;
    if (ex) {
      const secs = ex.sections ?? [];
      const checked = secs.filter((s) => s.status === "Checked");
      const collapsed = cvText.replace(/\s+/g, " ");
      const quoteBad = checked.filter((s) => s.exactQuote && !collapsed.includes(s.exactQuote.replace(/\s+/g, " ").replace(/^…|…$/g, "").trim())).length;
      const nWords = cvText.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      examinerRows.push({ id, sections: secs.length, checked: checked.length, quotesNotVerbatim: quoteBad, quotesTotal: checked.filter((s) => s.exactQuote).length, wordCountReported: ex.wordCount, wordCountActual: nWords, wordCountDelta: Math.abs((ex.wordCount ?? 0) - nWords) });
    }
  }

  // ---- layer 2 of rules eval: profile -> dossier -> verdict vs the hand labels of the matching CV-derived dossier
  const { buildDossierFromStartAnswers } = await import("../frontend/components/workspace-runtime");
  const labelsDs = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval/rules-engine.json"), "utf8")) as { labels: Record<string, Record<string, Record<string, string[]>>> };
  const KEY: Array<[string, string]> = [
    ["lpdp-share", "lpdp-citizenship"], ["lpdp-share", "lpdp-prior-degree"], ["lpdp-share", "lpdp-gpa-umum"], ["lpdp-share", "lpdp-test-accepted-min-umum"],
    ["fulbright-masters", "ful-citizenship"], ["fulbright-masters", "ful-gpa"], ["fulbright-masters", "ful-test"],
    ["australia-awards", "aas-citizenship-residence"], ["australia-awards", "aas-degree-prerequisite"], ["australia-awards", "aas-gpa"], ["australia-awards", "aas-test-min"],
    ["mext-research", "mext-nationality"], ["mext-research", "mext-degree"], ["mext-research", "mext-gpa"], ["mext-research", "mext-test-min"],
  ];
  type Pb = { n: number; correct: number; wrong: number; overConfident: number; overCautious: number; other: number };
  const e2e: Record<"clientBuilder" | "serverPrefill", Pb> = {
    clientBuilder: { n: 0, correct: 0, wrong: 0, overConfident: 0, overCautious: 0, other: 0 },
    serverPrefill: { n: 0, correct: 0, wrong: 0, overConfident: 0, overCautious: 0, other: 0 },
  };
  const e2eByRule: Record<string, { n: number; client: number; server: number }> = {};
  const clientFid: Record<string, Record<string, number>> = { gpa: {}, degreeLevel: {}, englishScore: {} };
  const bump = (m: Record<string, number>, k: string) => (m[k] = (m[k] ?? 0) + 1);
  const DEFS = new Set(["met", "not_met"]);
  for (const t of truth) {
    const id = t.file.replace(/\.[^.]+$/, "");
    const tp = path.join(TEXT_DIR, `${id}.txt`);
    if (!existsSync(tp) || t.meta.requiresOcr || !t.expected.destination) continue;
    const cvText = readFileSync(tp, "utf8");
    if (cvText.trim().length < 80) continue;
    const exp = t.expected;
    const answers = { destination: exp.destination as string, degree: (exp.degree as string) ?? "Master", startYear: (exp.startYear as number) ?? 2027, studyLocation: "overseas", scholarshipCriterion: "umum", scholarshipTrack: "goi" };
    const cDos = buildDossierFromStartAnswers(answers as never, null, cvText);
    const sDos = runDeterministicAgents(answers as never, undefined, cvText, TODAY, { mode: "simulated" }).effectiveDossier;
    // client builder fidelity
    const g = cDos.degree?.gpa?.value ?? null;
    bump(clientFid.gpa, exp.gpa === null ? (g === null ? "tn" : "halluc") : g !== null && Number(g).toFixed(2) === Number(exp.gpa).toFixed(2) ? "tp" : g === null ? "missed" : "wrong");
    const lv = cDos.degree?.level ?? null;
    bump(clientFid.degreeLevel, exp.degreeLevel === null ? (lv === null ? "tn" : "halluc") : lv === exp.degreeLevel ? "tp" : lv === null ? "missed" : "wrong");
    const tt = cDos.tests?.[0] ? `${cDos.tests[0].test} ${cDos.tests[0].score}` : null;
    const tn = exp.englishScore ? String(exp.englishScore).replace("TOEFL iBT", "TOEFL_IBT").replace("TOEFL ITP", "TOEFL_ITP").replace("PTE Academic", "PTE_ACADEMIC").replace("Duolingo", "DUOLINGO") : null;
    bump(clientFid.englishScore, tn === null ? (tt === null ? "tn" : "halluc") : tt === tn ? "tp" : tt === null ? "missed" : "wrong");
    for (const [name, dd] of [["clientBuilder", cDos], ["serverPrefill", sDos]] as const) {
      for (const [sch, rule] of KEY) {
        const lab = labelsDs.labels[id]?.[sch]?.[rule];
        if (!lab || lab.length > 1) continue;
        const v = runCheck(sch, dd, { asOfDate: TODAY as never }).verdicts.find((x) => x.ruleId === rule)?.status ?? "MISSING";
        const b = e2e[name];
        b.n++;
        e2eByRule[rule] ??= { n: 0, client: 0, server: 0 };
        if (name === "clientBuilder") e2eByRule[rule].n++;
        if (v === lab[0]) {
          b.correct++;
          if (name === "clientBuilder") e2eByRule[rule].client++;
          else e2eByRule[rule].server++;
        } else if (DEFS.has(lab[0]) && DEFS.has(v)) b.wrong++;
        else if (lab[0] === "unknown" && DEFS.has(v)) b.overConfident++;
        else if (DEFS.has(lab[0]) && v === "unknown") b.overCautious++;
        else b.other++;
      }
    }
  }

  // other determinism probes: no cv, demo dossier
  const noCv = await call({ phase: "screen", answers: { destination: "ANY", degree: "Master", startYear: 2027 }, lang: "en", today: TODAY });
  const noCv2 = await call({ phase: "screen", answers: { destination: "ANY", degree: "Master", startYear: 2027 }, lang: "en", today: TODAY });
  if (stripTiming(noCv.raw) !== stripTiming(noCv2.raw)) nondeterministic++;
  // Indonesian output language sanity
  const idRun = await call({ phase: "screen", answers: { destination: "GB", degree: "Master", startYear: 2027 }, lang: "id", today: TODAY });
  const idText = idRun.events.map((e) => JSON.stringify(e)).join(" ");
  const idHasEnglishNote = /Strong fit|published rules met/.test(idText);

  const cnt = (rows: Array<Record<string, unknown>>, f: string) => {
    const c: Record<string, number> = {};
    for (const r of rows) c[String(r[f])] = (c[String(r[f])] ?? 0) + 1;
    return c;
  };
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);
  const strongRows = noteRows.filter((r) => r.strong);
  const out = {
    generatedAt: new Date().toISOString(),
    mode: "in-process /api/run, simulated (no LLM)",
    runs: nRuns,
    nonOkStatus: statusFail,
    deterministic: { sampled: Math.min(12, nRuns) + 1, nondeterministic },
    prefillVsTruth: {
      gpa: cnt(cvPrefillRows, "gpa"),
      degreeLevel: cnt(cvPrefillRows, "degreeLevel"),
      englishScore: cnt(cvPrefillRows, "englishScore"),
      citizenship: cnt(cvPrefillRows, "citizenship"),
      rows: cvPrefillRows,
    },
    fabricatedInputs: fabricated,
    verdictsResultingFromFabricatedInputs: fabVerdicts,
    faithfulness: {
      runsWithInspector: faith.filter((f) => f.hasInspector).length,
      schemeRowsChecked: faith.reduce((a, f) => a + Number(f.rowsChecked), 0),
      countMismatches: faith.reduce((a, f) => a + Number(f.countMismatches), 0),
    },
    examiner: {
      runs: examinerRows.length,
      quotesTotal: examinerRows.reduce((a, r) => a + Number(r.quotesTotal), 0),
      quotesNotVerbatim: examinerRows.reduce((a, r) => a + Number(r.quotesNotVerbatim), 0),
      wordCountExact: examinerRows.filter((r) => r.wordCountDelta === 0).length,
      wordCountWithin5pct: examinerRows.filter((r) => Number(r.wordCountDelta) <= Number(r.wordCountActual) * 0.05).length,
      rows: examinerRows,
    },
    fitNotes: {
      candidates: noteRows.length,
      strongFit: strongRows.length,
      strongFitButUnknownMoreThanMet: strongRows.filter((r) => r.overstates).length,
      strongFitWithZeroMet: strongRows.filter((r) => r.zeroMet).length,
      overstatementRatePct: pct(strongRows.filter((r) => r.overstates).length, strongRows.length),
      examples: noteRows.filter((r) => r.overstates).slice(0, 8),
    },
    e2eVerdictVsLabels: { note: "CVs with a destination, key date-independent rules, clear labels only; answers carry destination, criterion umum, track goi, overseas", ...e2e, byRule: e2eByRule, clientBuilderFidelity: clientFid },
    bannedPhraseHits: banned.slice(0, 30),
    bannedPhraseHitCount: banned.length,
    indonesianScreenStillHasEnglishFitNote: idHasEnglishNote,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, "eval-run.json"), JSON.stringify(out, null, 2));
  const pv = { ...out.prefillVsTruth, rows: undefined };
  const ex = { ...out.examiner, rows: undefined };
  console.log(JSON.stringify({ runs: out.runs, nonOk: out.nonOkStatus, det: out.deterministic, prefill: pv, fabricated: out.fabricatedInputs, faith: out.faithfulness, examiner: ex, e2e: out.e2eVerdictVsLabels, fit: out.fitNotes, banned: out.bannedPhraseHitCount, idEnglish: out.indonesianScreenStillHasEnglishFitNote }, null, 1));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
