/**
 * W8 eval: accuracy of every step-2 (/office) agent after a real CV upload + answered follow-ups.
 * Flow per CV: POST /api/cv-analyze rounds (scripted student answers from tests/fixtures/eval/agents-e2e.json)
 *   -> port of /start startRunAndNavigate dossier -> /api/run phase "screen" then "delegate" (SSE) and the client path
 *   (computeAgentOutputs, the code AgentDetailView renders) -> metrics per agent vs HAND truth (gen-agents-e2e.py).
 * Deterministic and offline (LLM hard-off). Dummy fixtures only (assertFixturePath). No --live mode was run for this report.
 * Output: .claude/handoff/release-readiness/accuracy-agents-e2e.json (+ the md is assembled by scripts/report-agents-e2e.ts)
 * Usage: npx tsx scripts/eval-agents-e2e.ts [--limit N]
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { assertFixturePath } from "./eval-live-common";

delete process.env.VITEST;
process.env.GEMINI_API_KEY = "";
process.env.OVERSEAS_LLM = "off";
process.env.OVERSEAS_SESSION_SECRET = "eval-agents-local-secret-0123456789abcdef";
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");
const args = process.argv.slice(2);
const LIMIT = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : 999;
const REAL_TODAY = "2026-11-26";
const UI_TODAY = "2026-08-28"; // DEFAULT_TODAY used by AgentDetailView (computeAgentOutputs without `today`)

// biome-ignore lint: loose typing for fixtures
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const fx = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval/agents-e2e.json"), "utf8")) as Any;

const bugs: Array<{ id: string; agent: string; severity: "High" | "Medium" | "Low"; title: string; repro: string; count?: number }> = [];
function bug(id: string, agent: string, severity: "High" | "Medium" | "Low", title: string, repro: string, count?: number) {
  const ex = bugs.find((b) => b.id === id);
  if (ex) ex.count = (ex.count ?? 1) + (count ?? 1);
  else bugs.push({ id, agent, severity, title, repro, count });
}
const pct = (n: number, d: number) => (d === 0 ? null : Math.round((1000 * n) / d) / 10);

// ------------------------------------------------------------------ port of /start answer parsers (frontend/app/start/page.tsx)
// The real parser (shared with /start): no invented dates or lowest band.
let buildDossierTestFromAnswer: (raw: string, extras?: Any) => Any;
let splitStudentAnswers: (text: string) => { cv: string; answers: string };
function parseEnglish(raw: string, extras?: Any): Any {
  return buildDossierTestFromAnswer(raw, extras);
}
const parseLoc = (r: string) => (/\b(?:domestic|dalam\s+negeri|indonesia|lokal)\b/i.test(r) ? "domestic" : /\b(?:overseas|abroad|luar\s+negeri)\b/i.test(r) ? "overseas" : null);
const parseWork = (r: string) => { const m = r.toLowerCase().match(/(\d+(?:\.\d+)?)/); return m ? Math.max(0, Math.min(30, Number(m[1]))) : /\b(?:zero|none|no|belum|fresh)/i.test(r) ? 0 : null; };
const parseGrad = (r: string) => { const m = r.match(/\b(199\d|20[0-2]\d)\b/); return m ? Number(m[1]) : null; };
const parseLevel = (r: string) => (/\b(?:s\s?3|ph\.?d)\b/i.test(r) ? "S3" : /\b(?:s\s?2|master)/i.test(r) ? "S2" : /\b(?:s\s?1|bachelor)/i.test(r) ? "S1" : null);
const parseLoa = (r: string) => (/\b(?:yes|ya|sudah)\b/i.test(r) ? true : /\b(?:no|belum|tidak)\b/i.test(r) ? false : null);

const TEST_DETAIL_IDS = ["testDate", "testIssuedDate", "lowestBand"];
const QUESTION_DEFAULT_IDS = ["destination", "degreeAndYear", "gpa"]; // COPY.defaultQuestions fallback (client shows these when server list is empty)

interface FlowResult {
  id: string; set: string; mode: "file" | "manual-ocr"; rounds: number; askedIds: string[]; unexpectedIds: string[]; status: string;
  answers: Any; dossier: Any; cvText: string; profile: Any; error?: string; notices: string[];
}

async function main() {
  ({ buildDossierTestFromAnswer } = (await import("../backend/src/agents/english-test")) as Any);
  ({ splitStudentAnswers } = (await import("../backend/src/agents/cv-extract")) as Any);
  const { POST: CVA } = (await import("../frontend/app/api/cv-analyze/route")) as Any;
  const { POST: RUN } = (await import("../frontend/app/api/run/route")) as Any;
  const { POST: CHAT } = (await import("../frontend/app/api/chat/route")) as Any;
  const { signSessionToken, USER_SESSION_COOKIE } = (await import("../frontend/lib/session-token")) as Any;
  const wr = (await import("../frontend/components/workspace-runtime")) as Any;
  const eng = (await import("../backend/src/engine")) as Any;
  const plan = (await import("../backend/src/plan")) as Any;
  const data = (await import("@/lib/data")) as Any;
  const red = (await import("../backend/src/agents/reducer")) as Any;
  const lc = (await import("../frontend/lib/living-costs")) as Any;

  const cookie = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-agents", email: "eval-agents@overseas.local", displayName: "Eval", role: "user", ttlSec: 7200 })}`;
  let ip = 1;
  const nextIp = () => `10.8.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}`;
  const post = (P: Any, url: string, body: object) =>
    P(new Request("http://localhost:3000" + url, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie, "x-real-ip": nextIp() }, body: JSON.stringify(body) }));
  const MIME: Record<string, string> = { ".pdf": "application/pdf", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ".png": "image/png", ".txt": "text/plain", ".md": "text/markdown" };

  // ================================================================== FLOW (upload -> answer all questions -> dossier)
  async function runFlow(sc: Any): Promise<FlowResult> {
    const b = sc.answers;
    const fpath = assertFixturePath(path.join(ROOT, sc.folder, sc.file));
    const ext = path.extname(sc.file).toLowerCase();
    const manual = sc.requiresOcr; // scanned image: offline run cannot OCR; user would pick "answer manually"
    const res: FlowResult = { id: sc.id, set: sc.set, mode: manual ? "manual-ocr" : "file", rounds: 0, askedIds: [], unexpectedIds: [], status: "?", answers: null, dossier: null, cvText: "", profile: {}, notices: [] };
    let localExtra: Any = {};
    let cvRawText = "";
    let currentProfile: Any = {};
    let userAnswers: Any = {};
    let round = 1;
    let params: Any = manual
      ? { fileName: "profile-session.txt", rawText: "", nextRound: 1 }
      : ext === ".txt" || ext === ".md"
        ? { fileName: sc.file, mimeType: MIME[ext], rawText: readFileSync(fpath, "utf8"), nextRound: 1 }
        : { fileName: sc.file, mimeType: MIME[ext], fileBase64: `data:${MIME[ext]};base64,${readFileSync(fpath).toString("base64")}`, nextRound: 1 };
    for (let guard = 0; guard < 6; guard++) {
      const ua = userAnswers;
      const ex: Any = { ...localExtra };
      if (ua.studyLocation) { const v = parseLoc(ua.studyLocation); if (v) ex.studyLocation = v; }
      if (ua.scholarshipCriterion) ex.scholarshipCriterion = "umum";
      if (ua.workYears) { const v = parseWork(ua.workYears); if (v !== null) ex.workYears = v; }
      if (ua.graduationYear) { const v = parseGrad(ua.graduationYear); if (v !== null) { ex.graduationYear = v; ex.degreeCompletedOn = `${v}-07-01`; } }
      if (ua.degreeLevel) { const v = parseLevel(ua.degreeLevel); if (v) ex.degreeLevel = v; }
      if (ua.hasLoA) { const v = parseLoa(ua.hasLoA); if (v !== null) ex.hasUnconditionalLoA = v; }
      if (ua.englishScore) ex.englishScore = ua.englishScore.trim();
      localExtra = ex;
      const merged = { ...(params.currentProfile ?? currentProfile), ...ex };
      const notes: string[] = [];
      if (typeof ex.graduationYear === "number") notes.push(`Graduation year: ${ex.graduationYear}.`);
      if (typeof ex.workYears === "number" && ex.workYears > 0) notes.push(`${ex.workYears} years full-time work experience.`);
      if (ex.studyLocation) notes.push(`Study location: ${ex.studyLocation}.`);
      if (typeof ex.hasUnconditionalLoA === "boolean") notes.push(`Unconditional LoA: ${ex.hasUnconditionalLoA ? "Yes" : "No"}.`);
      const rawText = params.rawText !== undefined ? [params.rawText, ...notes].filter(Boolean).join("\n") : undefined;
      let j: Any;
      try {
        const r = await post(CVA, "/api/cv-analyze", { consent: true, lang: "en", fileName: params.fileName, mimeType: params.mimeType, fileBase64: params.fileBase64, rawText, extractedSoFar: merged, previousProfile: merged, userAnswers: params.userAnswers, round: params.nextRound });
        j = await r.json();
        if (!j.ok) throw new Error(j.error ?? "ANALYZE_FAILED");
      } catch (e) { res.error = (e as Error).message; return res; }
      if (j.extraction?.visionConsentRequired) { res.error = "VISION_CONSENT_REQUIRED"; return res; }
      res.rounds++;
      res.notices.push(...(j.notices ?? []).map((n: Any) => n.code));
      const combined: Any = { ...(j.extractedProfile ?? {}), ...localExtra, englishScore: localExtra.englishScore ?? j.extractedProfile?.englishScore ?? null };
      if (!combined.studyLocation && combined.destination && combined.destination !== "ANY" && combined.destination !== "ID") combined.studyLocation = "overseas";
      cvRawText = j.extractedText; currentProfile = combined; res.profile = combined; res.cvText = j.extractedText;
      const remaining = (Array.isArray(j.questions) ? j.questions : []).filter((q: Any) => {
        if (q.id === "studyLocation" && combined.studyLocation) return false;
        if (q.id === "scholarshipCriterion" && combined.scholarshipCriterion) return false;
        if (q.id === "graduationYear" && (combined.graduationYear || combined.degreeCompletedOn)) return false;
        if (q.id === "workYears" && typeof combined.workYears === "number") return false;
        if (q.id === "hasLoA" && typeof combined.hasUnconditionalLoA === "boolean") return false;
        if (q.id === "degreeLevel" && combined.degreeLevel) return false;
        return true;
      });
      const coreReady = Boolean(combined.destination && combined.degree && combined.startYear && combined.gpa);
      res.status = j.status;
      if (j.status === "ready" || (coreReady && remaining.length === 0)) {
        const answers = { destination: combined.destination || "GB", degree: combined.degree || "Master", startYear: combined.startYear || 2027, demoDossierId: null };
        res.answers = answers;
        res.dossier = buildDossier(answers, j.extractedText, combined);
        return res;
      }
      const qs: string[] = remaining.length > 0 ? remaining.map((q: Any) => q.id) : QUESTION_DEFAULT_IDS;
      const drafts: Any = {};
      for (const id of qs) {
        res.askedIds.push(id);
        // The scripted student never states test dates / lowest band: she answers "Not sure" (stays unknown).
        if (TEST_DETAIL_IDS.includes(id)) drafts[id] = "Not sure";
        else if (b[id] === undefined || b[id] === null) { res.unexpectedIds.push(id); drafts[id] = "unknown"; } else drafts[id] = String(b[id]);
      }
      userAnswers = drafts;
      round = (j.round || round) + 1;
      params = { fileName: params.fileName ?? "profile-session.txt", rawText: cvRawText, nextRound: round, currentProfile: combined, userAnswers: drafts };
    }
    res.error = "NO_READY_AFTER_6_ROUNDS";
    return res;
  }

  // port of StartPage.startRunAndNavigate (frontend/app/start/page.tsx) dossier assembly
  function buildDossier(answers: Any, cvText: string, merged: Any): Any {
    const loc = merged.studyLocation === "overseas" || merged.studyLocation === "domestic" ? merged.studyLocation : answers.destination === "ID" ? "domestic" : "overseas";
    const completedOn = merged.degreeCompletedOn ?? (typeof merged.graduationYear === "number" ? `${merged.graduationYear}-07-01` : null);
    const matching = wr.filterSchemesForAnswers(answers);
    const includesLpdp = answers.destination === "ID" || answers.destination === "ANY" || matching.some((s: Any) => s.id.startsWith("lpdp-"));
    const crit = merged.scholarshipCriterion ?? (includesLpdp ? "umum" : null);
    const track = answers.destination === "AU" || matching.some((s: Any) => s.id === "australia-awards") ? "non_targeted" : null;
    const en: Any = { ...answers, studyLocation: loc, ...(crit ? { scholarshipCriterion: crit } : {}), ...(track ? { scholarshipTrack: track } : {}), ...(typeof merged.graduationYear === "number" ? { graduationYear: merged.graduationYear } : {}), ...(completedOn ? { degreeCompletedOn: completedOn } : {}), ...(typeof merged.workYears === "number" ? { workYears: merged.workYears } : {}), ...(typeof merged.hasUnconditionalLoA === "boolean" ? { hasUnconditionalLoA: merged.hasUnconditionalLoA } : {}) };
    const dossier = wr.buildDossierFromStartAnswers(en, null, cvText);
    if (merged.citizenship) dossier.citizenship = merged.citizenship;
    if (merged.residenceCountry) dossier.residenceCountry = merged.residenceCountry;
    if (typeof merged.birthDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(merged.birthDate.trim())) dossier.birthDate = merged.birthDate.trim();
    dossier.plan = { ...(dossier.plan ?? {}), level: en.degree === "PhD" ? "S3" : "S2", studyLocation: loc, ...(crit ? { criterion: crit } : {}), ...(track ? { track } : {}), plannedSubmission: dossier.plan?.plannedSubmission ?? `${en.startYear - 1}-09-01` };
    dossier.degree = { ...(dossier.degree ?? {}), ...((merged.degreeLevel ?? dossier.degree?.level) ? { level: merged.degreeLevel ?? dossier.degree?.level } : {}), ...(completedOn ? { completedOn, firstCompletedOn: dossier.degree?.firstCompletedOn ?? completedOn } : dossier.degree?.completedOn ? { completedOn: dossier.degree.completedOn, firstCompletedOn: dossier.degree?.firstCompletedOn ?? dossier.degree.completedOn } : {}), gpa: merged.gpa ? { value: merged.gpa, scale: "4.0" } : dossier.degree?.gpa };
    if (merged.englishScore) {
      if (/^(?:belum|not\s+taken|not\s+yet|none|n\/a)/i.test(merged.englishScore.trim())) dossier.flags = { ...(dossier.flags ?? {}), noEnglishTestYet: true };
      else { const t = parseEnglish(merged.englishScore, { takenOn: merged.englishTestTakenOn, issuedOn: merged.englishTestIssuedOn, lowestBand: merged.ieltsLowestBand }); if (t) dossier.tests = [t, ...dossier.tests.filter((x: Any) => x.test.toUpperCase() !== t.test.toUpperCase())]; }
    }
    if (merged.workYears === 0) { dossier.work = []; dossier.flags = { ...(dossier.flags ?? {}), noPostGradWorkExperience: true }; }
    if (typeof merged.hasUnconditionalLoA === "boolean") dossier.flags = { ...(dossier.flags ?? {}), hasUnconditionalLoA: merged.hasUnconditionalLoA };
    dossier.documentsReady = { ...(dossier.documentsReady ?? {}), cv: wr.countWords(cvText) > 0 };
    return dossier;
  }

  // ================================================================== SSE (screen -> pick -> delegate)
  async function sse(body: object): Promise<Any[]> {
    const r = await post(RUN, "/api/run", body);
    const t = await r.text();
    return t.split("\n").filter((l: string) => l.startsWith("data: ")).map((l: string) => JSON.parse(l.slice(6)));
  }
  async function runOffice(f: FlowResult, today: string): Promise<Any> {
    const base = { answers: f.answers, dossier: f.dossier, cvText: f.cvText, consent: true, lang: "en", today };
    const s1 = await sse({ phase: "screen", ...base });
    const insp = s1.find((e) => e.type === "done" && e.agent === "inspector")?.result;
    if (!insp) return { error: "NO_INSPECTOR" };
    const cand = insp.candidates?.[0] ?? insp.schemes[0];
    const pick = { schemeId: cand.schemeId, destinations: [cand.destination ?? insp.schemes[0].destinations?.[0]] };
    const wild = !pick.destinations?.[0] || ["ANY", "GLOBAL"].includes(pick.destinations[0]);
    const dest = wild ? f.answers.destination : pick.destinations[0];
    const loc = wild ? f.dossier.plan?.studyLocation ?? "overseas" : dest === "ID" ? "domestic" : "overseas";
    const ans = { ...f.answers, destination: dest, studyLocation: loc };
    const dos = { ...f.dossier, plan: { ...(f.dossier.plan ?? {}), level: ans.degree === "PhD" ? "S3" : "S2", studyLocation: loc } };
    const s2 = await sse({ phase: "delegate", focusSchemeId: pick.schemeId, answers: ans, dossier: dos, cvText: f.cvText, consent: true, lang: "en", today });
    const d = (a: string) => s2.find((e) => e.type === "done" && e.agent === a)?.result;
    return { inspector: insp, focus: pick.schemeId, answers: ans, dossier: dos, examiner: d("examiner"), cartographer: d("cartographer"), planner: d("planner"), telegraphist: d("telegraphist"), postmaster: d("postmaster"), allEvents: s1.length + s2.length };
  }

  const scenarios: Any[] = fx.cvScenarios.slice(0, LIMIT);
  const flows: Array<{ sc: Any; f: FlowResult; run?: Any; tab?: Any; tabUi?: Any }> = [];
  for (const sc of scenarios) {
    const f = await runFlow(sc);
    const row: Any = { sc, f };
    if (!f.error) {
      row.run = await runOffice(f, REAL_TODAY);
      const cv = f.cvText;
      row.tab = wr.computeAgentOutputs({ answers: row.run.answers ?? f.answers, dossier: row.run.dossier ?? f.dossier, focusSchemeId: row.run.focus, routeState: { chosenActionIds: [], doneStopIds: [] }, cvText: cv, cvPageCount: 1, today: REAL_TODAY });
      row.tabUi = wr.computeAgentOutputs({ answers: row.run.answers ?? f.answers, dossier: row.run.dossier ?? f.dossier, focusSchemeId: row.run.focus, routeState: { chosenActionIds: [], doneStopIds: [] }, cvText: cv, cvPageCount: 1 });
    }
    flows.push(row);
  }

  const okFlows = flows.filter((x) => !x.f.error && x.run && !x.run.error);
  const metrics: Any = { flow: {}, inspector: {}, planner: {}, telegraphist: {}, cartographer: {}, examiner: {}, postmaster: {}, consistency: {} };

  // ------------------------------------------------------------------ FLOW metrics: expected dossier vs actual dossier (pipeline fidelity)
  const fieldDiffs: Record<string, number> = {};
  const diffRows: Any[] = [];
  for (const { sc, f } of flows) {
    if (f.error) continue;
    const e = sc.expectedDossier, a = f.dossier;
    const cmp: Record<string, [Any, Any]> = {
      birthDate: [e.birthDate, a.birthDate], citizenship: [e.citizenship, a.citizenship === "OTHER" ? "MY" : a.citizenship], "plan.level": [e.plan.level, a.plan?.level], "plan.studyLocation": [e.plan.studyLocation, a.plan?.studyLocation],
      "degree.level": [e.degree.level, a.degree?.level], "degree.gpa": [e.degree.gpa?.value, a.degree?.gpa?.value], "degree.completedOn": [f.askedIds.includes("graduationYear") ? e.degree.completedOn : null, f.askedIds.includes("graduationYear") ? a.degree?.completedOn : null],
      "tests[0]": [e.tests[0] ? `${e.tests[0].test} ${e.tests[0].score}` : null, a.tests?.[0] ? `${a.tests[0].test} ${a.tests[0].score}` : null],
      "flags.noEnglishTestYet": [Boolean(e.flags.noEnglishTestYet), Boolean(a.flags?.noEnglishTestYet)], "flags.noPostGradWork": [Boolean(e.flags.noPostGradWorkExperience), Boolean(a.flags?.noPostGradWorkExperience)],
      destination: [sc.answers.destinationCode, f.answers.destination], degree: [sc.answers.degree, f.answers.degree], startYear: [sc.answers.startYear, f.answers.startYear],
    };
    const d: string[] = [];
    for (const [k, [x, y]] of Object.entries(cmp)) if (String(x ?? null) !== String(y ?? null)) { fieldDiffs[k] = (fieldDiffs[k] ?? 0) + 1; d.push(`${k}: expected ${x} got ${y}`); }
    if (d.length) diffRows.push({ id: sc.id, diffs: d });
    // fabricated test dates / lowestBand (expected dossier has none)
    if (a.tests?.[0]?.takenOn && !e.tests[0]?.takenOn) fieldDiffs["tests[0].takenOn(fabricated)"] = (fieldDiffs["tests[0].takenOn(fabricated)"] ?? 0) + 1;
    if (a.tests?.[0]?.lowestBand && a.tests[0].test === "IELTS") fieldDiffs["tests[0].lowestBand(fabricated=score)"] = (fieldDiffs["tests[0].lowestBand(fabricated=score)"] ?? 0) + 1;
  }
  metrics.flow = {
    cvs: scenarios.length, completed: flows.filter((x) => !x.f.error).length, failed: flows.filter((x) => x.f.error).map((x) => ({ id: x.f.id, error: x.f.error })),
    rounds: Object.fromEntries([1, 2, 3, 4, 5, 6].map((r) => [r, flows.filter((x) => x.f.rounds === r).length])),
    unexpectedQuestionIds: flows.flatMap((x) => x.f.unexpectedIds.map((i) => `${x.f.id}:${i}`)),
    questionIdsAsked: Object.fromEntries([...new Set(flows.flatMap((x) => x.f.askedIds))].map((id) => [id, flows.filter((x) => x.f.askedIds.includes(id)).length])),
    dossierFieldMismatches: fieldDiffs, dossierMismatchSamples: diffRows.slice(0, 12), defaultsAppliedCvs: flows.filter((x) => x.f.notices.includes("DEFAULTS_APPLIED")).map((x) => x.f.id),
  };
  if (fieldDiffs["tests[0].takenOn(fabricated)"]) bug("B-FLOW-TESTDATE", "Flow/Inspector", "High", "/start client invents English test takenOn=2026-03-15 / issuedOn=2026-03-28 (and IELTS lowestBand = overall score) for every answered test; test-validity and band rules are judged on fabricated dates", "Upload any CV, answer 'IELTS 7.0' at the englishScore question, open /office/inspector: test-validity rules show met/not_met although the student never gave a date (parseEnglishScoreToDossierTest in frontend/app/start/page.tsx).", fieldDiffs["tests[0].takenOn(fabricated)"]);

  // ------------------------------------------------------------------ INSPECTOR vs hand labels (expected dossier through the hand oracle)
  const insp = { checked: 0, strict: 0, accepted: 0, overConfident: 0, overCautious: 0, wrong: 0, bySet: {} as Any, byScheme: {} as Any, rows: [] as Any[], ruleErrors: {} as Any, countMismatch: 0, schemesCompared: 0 };
  for (const { sc, f, run } of okFlows) {
    const ch = run.inspector.schemes as Any[];
    for (const s of ch) {
      const lab = sc.labels[s.schemeId];
      if (!lab) continue;
      insp.schemesCompared++;
      for (const v of s.check.verdicts as Any[]) {
        const l = lab[v.ruleId];
        if (!l) continue;
        if (!f.askedIds.includes("graduationYear") && (sc.dateSensitive?.[s.schemeId] ?? []).includes(v.ruleId)) continue;
        insp.checked++;
        const key = sc.set + (sc.requiresOcr ? "-manual" : "");
        insp.bySet[key] ??= { n: 0, strict: 0, accepted: 0 };
        insp.bySet[key].n++;
        insp.byScheme[s.schemeId] ??= { n: 0, strict: 0, accepted: 0 };
        insp.byScheme[s.schemeId].n++;
        const strict = v.status === l[0], acc = l.includes(v.status);
        if (strict) { insp.strict++; insp.bySet[key].strict++; insp.byScheme[s.schemeId].strict++; }
        if (acc) { insp.accepted++; insp.bySet[key].accepted++; insp.byScheme[s.schemeId].accepted++; }
        else {
          const rank = (x: string) => (x === "met" ? 2 : x === "partly" ? 1 : 0);
          if (v.status === "met" && !l.includes("met")) insp.overConfident++;
          else if (l[0] === "met" && v.status !== "met") insp.overCautious++;
          else insp.wrong++;
          insp.ruleErrors[v.ruleId] = (insp.ruleErrors[v.ruleId] ?? 0) + 1;
          if (insp.rows.length < 60) insp.rows.push({ id: sc.id, scheme: s.schemeId, rule: v.ruleId, got: v.status, label: l });
          void rank;
        }
      }
    }
  }
  metrics.inspector = { ...insp, strictPct: pct(insp.strict, insp.checked), acceptedPct: pct(insp.accepted, insp.checked), cvsWithInspector: okFlows.length, topRuleErrors: Object.entries(insp.ruleErrors).sort((a: Any, b: Any) => b[1] - a[1]).slice(0, 12) };
  if (insp.overConfident > 0) bug("B-INSP-OVERCONF", "Inspector", "High", "Inspector says 'met' where the hand oracle (built from the answered facts only) allows only unknown/not_met", "See metrics.inspector.rows (got=met). Root causes: invented test dates (B-FLOW-TESTDATE) and lowestBand=overall.", insp.overConfident);

  // ------------------------------------------------------------------ PLANNER (flow) vs hand labels + vs Inspector
  const pl = { cvs: 0, mustHave: 0, mustHaveFound: 0, unknownMissing: 0, notMetMissing: 0, phantom: 0, phantomItems: [] as Any[], contradictsInspector: 0, duplicates: 0, emptyListCvs: 0, orderViolations: 0, leadTimeInvented: 0, defaultTasksShown: 0 };
  const ruleOrder: Record<string, string[]> = {};
  for (const c of fx.planner) for (const [s, v] of Object.entries(c.perScheme as Any)) ruleOrder[s] = (v as Any).ruleOrder;
  for (const { sc, f, run } of okFlows) {
    pl.cvs++;
    const items: Any[] = run.planner?.bySchemeId?.[run.focus]?.items ?? [];
    const lab = sc.labels[run.focus];
    const insSchemeCheck = run.inspector.schemes.find((s: Any) => s.schemeId === run.focus)?.check?.verdicts ?? [];
    const insStatus: Record<string, string> = Object.fromEntries(insSchemeCheck.map((v: Any) => [v.ruleId, v.status]));
    if (items.length === 0) {
      pl.emptyListCvs++; pl.defaultTasksShown++;
      const byReason: Record<string, number> = {};
      for (const v of insSchemeCheck as Any[]) { const k = `${v.status}${v.reasonCode ? "/" + v.reasonCode : ""}`; byReason[k] = (byReason[k] ?? 0) + 1; }
      (pl as Any).emptyDetail = [...((pl as Any).emptyDetail ?? []), { id: sc.id, focus: run.focus, byReason }];
    }
    const ids = new Set<string>();
    for (const it of items) {
      if (ids.has(it.actionId)) pl.duplicates++;
      ids.add(it.actionId);
      if (it.leadTimeDays !== null && !it.leadTimeSourceId) pl.leadTimeInvented++;
      if (["met", "not_applicable"].includes(insStatus[it.ruleId])) { pl.contradictsInspector++; }
      if (lab) {
        const l = lab[it.ruleId];
        if (l && l.length === 1 && ["met", "not_applicable"].includes(l[0]) && (f.askedIds.includes("graduationYear") || !(sc.dateSensitive?.[run.focus] ?? []).includes(it.ruleId))) { pl.phantom++; pl.phantomItems.push({ id: sc.id, rule: it.ruleId, label: l[0] }); }
      }
    }
    if (lab) {
      for (const [rid, l] of Object.entries(lab as Any) as Array<[string, string[]]>) {
        if (l.length !== 1 || !["not_met", "partly", "unknown"].includes(l[0])) continue;
        if (!f.askedIds.includes("graduationYear") && (sc.dateSensitive?.[run.focus] ?? []).includes(rid)) continue;
        pl.mustHave++;
        if (items.some((it) => it.ruleId === rid)) pl.mustHaveFound++;
        else if (l[0] === "unknown") pl.unknownMissing++; else pl.notMetMissing++;
      }
    }
    const ord = ruleOrder[run.focus];
    if (ord) { const pos = items.map((it) => ord.indexOf(it.ruleId)).filter((x) => x >= 0); if (pos.some((p, i) => i > 0 && p < pos[i - 1])) pl.orderViolations++; }
  }
  // An empty list is honest when the UI shows an empty state; it is only a defect while canned tasks are injected.
  const cannedTasksStillInjected = /todo-default-(?:portal|docs|submit)/.test(readFileSync(path.join(ROOT, "frontend/components/AgentDetailView.tsx"), "utf8"));
  (pl as Any).emptyFocusHasNoRules = ((pl as Any).emptyDetail ?? []).filter((d: Any) => Object.keys(d.byReason).length === 0).length;
  if (!cannedTasksStillInjected) pl.defaultTasksShown = 0;
  metrics.planner.flow = { ...pl, completenessPct: pct(pl.mustHaveFound, pl.mustHave), phantomRatePct: pct(pl.phantom, pl.phantom + pl.mustHaveFound) };
  if (pl.emptyListCvs && cannedTasksStillInjected) bug("B-PLAN-DEFAULTS", "Planner", "Medium", "When the Planner has zero items the To-do tab injects 3 canned tasks (portal account, transcripts/2 referees, 'submit 48 hours early') that no rule or source asks for", "Complete a flow where every focus-scheme rule is met/NA: /office/planner shows todo-default-portal/docs/submit (AgentDetailView.tsx ~1881). Count = CVs with empty planner list.", pl.emptyListCvs);

  // ---- 30 hand-labelled dossiers x 8 schemes (direct engine+packing, same functions the route uses)
  const rulesJson = JSON.parse(readFileSync(path.join(ROOT, "data/dataset/rules.json"), "utf8")) as Any[];
  const schemeById = (id: string) => data.getSchemeById(id);
  const p30 = { dossiers: fx.planner.length, schemeChecks: 0, mustHave: 0, found: 0, unknownMissing: 0, notMetMissing: 0, phantom: 0, noGapAction: 0, order: 0, leadInvented: 0, labelIssues: [] as Any[], blockerFirstViolations: 0 };
  const sevRank: Record<string, number> = { blocker: 0, major: 1, minor: 2, info: 3 };
  for (const c of fx.planner) {
    for (const [s, v] of Object.entries(c.perScheme as Any) as Array<[string, Any]>) {
      p30.schemeChecks++;
      const check = eng.runCheck(s, c.dossier, { asOfDate: "2026-11-25" });
      const pk = plan.buildPackingList(check, schemeById(s), data.getRulesForScheme(s), c.dossier);
      const items: Any[] = pk.items;
      for (const m of v.mustHaveItem) {
        p30.mustHave++;
        if (items.some((it) => it.ruleId === m.ruleId)) p30.found++;
        else if (m.status === "unknown") p30.unknownMissing++;
        else { p30.notMetMissing++; if (p30.labelIssues.length < 25) p30.labelIssues.push({ d: c.id, s, rule: m.ruleId, expected: m.status }); }
      }
      for (const it of items) { if (v.mustNotHaveItem.includes(it.ruleId)) p30.phantom++; if (it.leadTimeDays !== null && !it.leadTimeSourceId) p30.leadInvented++; }
      const pos = items.map((it) => v.ruleOrder.indexOf(it.ruleId)).filter((x) => x >= 0);
      if (pos.some((p, i) => i > 0 && p < pos[i - 1])) p30.order++;
      // 'deadline proximity / severity' prioritisation: is a blocker ever listed after a lower severity item?
      const sevs = items.map((it) => sevRank[(rulesJson.find((r) => r.id === it.ruleId) ?? {}).severity] ?? 9);
      if (sevs.some((x, i) => i > 0 && x < sevs[i - 1])) p30.blockerFirstViolations++;
    }
  }
  metrics.planner.handLabelled30 = { ...p30, completenessPct: pct(p30.found, p30.mustHave), phantomRatePct: pct(p30.phantom, p30.phantom + p30.found) };
  if (p30.blockerFirstViolations > 0) bug("B-PLAN-ORDER", "Planner", "Medium", "Planner order ignores severity and deadline proximity: items follow rules.json order, so a blocker can be listed after minor items; priority/timeframe chips on the To-do tab come from list position only (index<2 High)", "Any dossier with a blocker gap after a minor gap in rules.json order; see metrics.planner.handLabelled30.blockerFirstViolations.", p30.blockerFirstViolations);

  // ------------------------------------------------------------------ TELEGRAPHIST (hand cycle semantics) client path + server path
  const tg = { cases: 0, statusOk: 0, statusWrong: [] as Any[], datedOk: 0, datedWrong: [] as Any[], daysLeftOk: 0, daysLeftN: 0, daysLeftWrong: [] as Any[], tzOk: 0, tzWrong: [] as Any[], refStopOk: 0, refStopN: 0, inventedDates: [] as Any[], clientVsServer: 0, clientVsServerN: 0, slackIdentityOk: 0, slackIdentityN: 0, byToday: {} as Any };
  const baseAnswers = (s: string) => ({ destination: schemeById(s)?.destinations?.[0] && !["GLOBAL", "ANY"].includes(schemeById(s).destinations[0]) ? schemeById(s).destinations[0] : "GB", degree: "Master", startYear: 2027 });
  const baseDos = fx.cvScenarios[0].expectedDossier;
  const cycById: Record<string, Any> = Object.fromEntries(JSON.parse(readFileSync(path.join(ROOT, "data/dataset/cycles.json"), "utf8")).map((c: Any) => [c.id, c]));
  for (const c of fx.telegraphist) {
    tg.cases++;
    const nowIso = `${c.today}T09:00:00Z`;
    const cyc = cycById[c.cycleId];
    const app = eng.cycleStatus(cyc, nowIso);
    tg.byToday[c.today] ??= { n: 0, ok: 0 };
    tg.byToday[c.today].n++;
    if (app === c.expectedStatus) { tg.statusOk++; tg.byToday[c.today].ok++; }
    else tg.statusWrong.push({ scheme: c.schemeId, today: c.today, expected: c.expectedStatus, got: app, closeAt: c.closeAt });
    const answers = baseAnswers(c.schemeId);
    const out = wr.computeAgentOutputs({ answers, dossier: baseDos, focusSchemeId: c.schemeId, routeState: { chosenActionIds: [], doneStopIds: [] }, today: c.today });
    const stops: Any[] = out.routeStops;
    const dated = stops.filter((s) => s.date && s.kind !== "action");
    const refs = stops.filter((s) => s.kind === "last_cycle_reference");
    const norm = (a: Any[]) => a.map((s) => `${s.kind === "stage" ? "stage" : s.kind}|${s.date}|${s.state}`).sort().join(";");
    const expected = c.expectedDated.map((s: Any) => `${s.kind}|${s.date}|${s.state}`).sort().join(";");
    const gotStr = norm(dated);
    if (gotStr === expected) tg.datedOk++; else tg.datedWrong.push({ scheme: c.schemeId, today: c.today, expected: c.expectedDated.length, got: dated.length, expectedStatus: c.expectedStatus, detail: { exp: expected.slice(0, 200), got: gotStr.slice(0, 200) } });
    if (c.expectedReferenceStop) { tg.refStopN++; if (refs.length > 0) tg.refStopOk++; }
    if (c.undated && dated.length > 0) tg.inventedDates.push({ scheme: c.schemeId, today: c.today });
    // days-left: derived from earliest upcoming deadline stop (what the Telegraphist exposes) and via slack arithmetic
    const rt = red.runDeterministicAgents(answers, baseDos, undefined, c.today, { mode: "simulated", focusSchemeId: c.schemeId });
    const srv: Any = rt.outputs.telegraphist;
    const srvStops: Any[] = srv?.stops ?? [];
    tg.clientVsServerN++;
    const srvDated = srvStops.filter((s) => s.date && s.kind !== "action");
    if (norm(srvDated) === gotStr) tg.clientVsServer++;
    const closeStop = dated.find((s) => s.kind === "deadline" && s.state === "upcoming");
    if (c.expectedDaysLeftToClose !== null) {
      tg.daysLeftN++;
      const gotDays = closeStop ? Math.round((Date.parse(closeStop.date + "T00:00:00Z") - Date.parse(c.today + "T00:00:00Z")) / 86400000) : null;
      if (gotDays === c.expectedDaysLeftToClose) tg.daysLeftOk++; else tg.daysLeftWrong.push({ scheme: c.schemeId, today: c.today, expected: c.expectedDaysLeftToClose, got: gotDays });
    }
    if (srv?.slackDays !== null && srv?.slackDays !== undefined && closeStop) {
      tg.slackIdentityN++;
      const full = red.runDeterministicAgents(answers, baseDos, undefined, c.today, { mode: "simulated", focusSchemeId: c.schemeId }).outputs.planner;
      void full;
      const days = Math.round((Date.parse(closeStop.date + "T00:00:00Z") - Date.parse(c.today + "T00:00:00Z")) / 86400000);
      const prep = (srv as Any).bySchemeId?.[c.schemeId]?.advisoryPrepDays;
      if (typeof prep === "number" && srv.slackDays === days - prep) tg.slackIdentityOk++;
    }
    const fc = data.getCurrentCycle(c.schemeId);
    if (fc?.displayTimezone === c.expectedTimezone && (c.tzFromOffset === null || c.tzFromOffset === c.expectedTimezone)) tg.tzOk++; else tg.tzWrong.push({ scheme: c.schemeId, got: fc?.displayTimezone, expected: c.expectedTimezone, offsetImplies: c.tzFromOffset });
  }
  const stWrongSchemes = [...new Set(tg.statusWrong.map((x: Any) => `${x.scheme}:${x.expected}->${x.got}`))];
  metrics.telegraphist = { ...tg, statusPct: pct(tg.statusOk, tg.cases), datedPct: pct(tg.datedOk, tg.cases), daysLeftPct: pct(tg.daysLeftOk, tg.daysLeftN), tzPct: pct(tg.tzOk, tg.cases), clientVsServerPct: pct(tg.clientVsServer, tg.clientVsServerN), statusWrongKinds: stWrongSchemes, statusWrong: tg.statusWrong.slice(0, 20), datedWrong: tg.datedWrong.slice(0, 15), daysLeftWrong: tg.daysLeftWrong.slice(0, 10) };
  if (tg.statusWrong.some((x: Any) => x.expected === "open" && x.got !== "open")) bug("B-TELE-NOOPEN", "Telegraphist", "High", "Cycle status disagrees with the spec 0.13 item 10 oracle: the hand oracle says 'open' (close date within 120 days, or a published open date already passed) but the app reports another status", "eng.cycleStatus(cycle, today) vs gen-agents-e2e.py hand_status; see metrics.telegraphist.statusWrong for scheme/today pairs.", tg.statusWrong.filter((x: Any) => x.expected === "open" && x.got !== "open").length);
  if (tg.statusWrong.some((x: Any) => x.expected !== "open")) bug("B-TELE-STATUS", "Telegraphist", "High", "Cycle status differs from the spec 0.13 item 10 oracle (expected unconfirmed/expected/closed)", "see metrics.telegraphist.statusWrong", tg.statusWrong.filter((x: Any) => x.expected !== "open").length);
  if (tg.clientVsServer < tg.clientVsServerN) bug("B-TELE-CLIENTSERVER", "Telegraphist", "Medium", "Client replay path and server path disagree on dated stops for the same scheme/today", "See metrics.telegraphist.clientVsServer", tg.clientVsServerN - tg.clientVsServer);

  // ------------------------------------------------------------------ CARTOGRAPHER (living-cost tables, SSE rows, funding profiles)
  const car: Any = { entries: 0, totalOk: 0, netOk: 0, tierOk: 0, idrOk: 0, pairsOk: 0, pairs: 0, srcLabelOk: 0, flagsOk: 0, fxByCurrency: {} as Any, schemeCoverage: {}, sseRowsWithDigits: 0, sseRows: 0, inventedFigures: [] as Any[], fundingProfile: { figuresChecked: 0, mismatches: [] as Any[] }, errors: [] as Any[] };
  const LC: Any[] = lc.LIVING_COSTS;
  const lcBy: Record<string, Any> = Object.fromEntries(LC.map((e) => [e.schemeId, e]));
  const FX = lc.FX_IDR_PER_USD;
  if (FX !== fx.cartographer.fxIdrPerUsd) car.errors.push("FX constant differs from the source text");
  for (const h of fx.cartographer.entries) {
    const a = lcBy[h.schemeId];
    car.entries++;
    if (!a) { car.errors.push(`missing entry ${h.schemeId}`); continue; }
    if (a.totalCostUsdMonthly === h.expectedTotal) car.totalOk++; else car.errors.push(`${h.schemeId} total ${a.totalCostUsdMonthly} != ${h.expectedTotal}`);
    if (a.netMonthlyUsd === h.expectedNet) car.netOk++; else car.errors.push(`${h.schemeId} net ${a.netMonthlyUsd} != ${h.expectedNet}`);
    if (a.balanceTier === h.expectedTier) car.tierOk++; else car.errors.push(`${h.schemeId} tier ${a.balanceTier} != ${h.expectedTier}`);
    if (a.netMonthlyUsd * FX === h.expectedNetIdr) car.idrOk++;
    if (a.sourceLabel && /^https:\/\//.test(a.sourceUrl) && a.costRefLabel) car.srcLabelOk++;
    if (a.estimated === true && a.verified === false && a.asOf === "2026-11") car.flagsOk++;
    const m = /([\d,]+(?:\.\d+)?)/.exec(h.localStipendMonthly);
    if (m && h.currency !== "USD") { const local = Number(m[1].replace(/,/g, "")); (car.fxByCurrency[h.currency] ??= []).push({ scheme: h.schemeId, localPerUsd: Math.round((local / h.stipendUsdMonthly) * 10000) / 10000 }); }
  }
  for (const p of fx.cartographer.pairs) {
    const a = lcBy[p.a], b = lcBy[p.b];
    if (!a || !b) continue;
    car.pairs++;
    if (a.netMonthlyUsd - b.netMonthlyUsd === p.netDiffUsd && a.totalCostUsdMonthly - b.totalCostUsdMonthly === p.totalDiffUsd && a.stipendUsdMonthly - b.stipendUsdMonthly === p.stipendDiffUsd) car.pairsOk++;
  }
  const fxSpread: Any = {};
  for (const [cur, rows] of Object.entries(car.fxByCurrency) as Array<[string, Any[]]>) { const v = rows.map((r) => r.localPerUsd); fxSpread[cur] = { n: v.length, min: Math.min(...v), max: Math.max(...v), spreadPct: v.length > 1 ? Math.round(((Math.max(...v) - Math.min(...v)) / Math.min(...v)) * 1000) / 10 : 0 }; }
  car.fxSpread = fxSpread;
  // SSE cartographer rows: no numeric claims, all sourced
  const schemesTested = new Set<string>();
  for (const { run } of okFlows) {
    const rows: Any[] = run.cartographer?.rows ?? [];
    schemesTested.add(run.focus);
    for (const r of rows) {
      car.sseRows++;
      if (!r.sourceId || !r.sourceUrl) car.errors.push(`unsourced row ${r.id}`);
      if (/\d/.test(`${r.costType} ${r.scope}`.replace(/\b20\d\d\b/g, ""))) { car.sseRowsWithDigits++; }
    }
    const blob = JSON.stringify(run.cartographer);
    for (const m of blob.matchAll(/(?:USD|IDR|GBP|EUR|AUD|JPY)\s?[\d.,–-]+/g)) car.inventedFigures.push({ scheme: run.focus, text: m[0] });
    if (!lcBy[run.focus]) car.schemeCoverage[run.focus] = "no living-cost entry";
  }
  car.inventedFigureCount = car.inventedFigures.length;
  // static fallback figure shipped in route.ts
  const routeSrc = readFileSync(path.join(ROOT, "frontend/app/api/run/route.ts"), "utf8");
  const typicalPrep = /USD 220[–-]400 \(typical prep\)/.test(routeSrc);
  car.unsourcedStaticEstimate = typicalPrep ? "route.ts buildFallbackCartographer injects 'USD 220–400 (typical prep)' and 'IDR 3,5–6 jt (estimasi umum)' with no source" : null;
  if (typicalPrep) bug("B-CART-UNSOURCED", "Cartographer", "Medium", "Cartographer fallback injects an unsourced price range 'USD 220-400 (typical prep)' / 'IDR 3,5-6 jt' as the 4th budget row whenever fewer than 4 sourced rows exist (shown on the Costs tab only when the live budget items overlay is used, otherwise only in the SSE payload)", "Read buildFallbackCartographer in frontend/app/api/run/route.ts. The numbers have no sourceId; the sources.json cost rows carry no numbers.", 1);
  // funding profile figures in AgentDetailView vs living-costs local stipend
  // CRLF checkouts would defeat the line-based block split below, so normalise first
  const adv = readFileSync(path.join(ROOT, "frontend/components/AgentDetailView.tsx"), "utf8").replace(/\r\n/g, "\n");
  const profStart = adv.indexOf("const SCHEME_FUNDING_PROFILES");
  const profBlock = adv.slice(profStart, adv.indexOf("function getFundingProfile"));
  const perScheme = profBlock.split(/\n  "?([a-z0-9-]+)"?: \{\n    summary/).slice(1);
  for (let i = 0; i < perScheme.length; i += 2) {
    const sid = perScheme[i], body = perScheme[i + 1];
    const en = body.slice(0, body.indexOf("id: ["));
    const figs = [...en.matchAll(/figure: "([^"]*\d[^"]*)"/g)].map((m) => m[1]);
    const lcE = lcBy[sid];
    for (const fig of figs) {
      car.fundingProfile.figuresChecked++;
      const nums = (fig.match(/[\d,]+(?:\.\d+)?/g) ?? []).map((x) => Number(x.replace(/,/g, "")));
      const cur = (/[A-Z]{3}/.exec(fig) ?? [])[0];
      if (lcE && cur === lcE.currency) {
        const local = Number((/([\d,]+(?:\.\d+)?)/.exec(lcE.localStipendMonthly) ?? [])[1]?.replace(/,/g, ""));
        if (!nums.some((n) => n === local) && /allowance|living|stipend|uang saku/i.test(en)) car.fundingProfile.mismatches.push({ scheme: sid, fig, livingCostsLocalStipend: lcE.localStipendMonthly });
      }
    }
  }
  metrics.cartographer = { ...car, totalPct: pct(car.totalOk, car.entries), netPct: pct(car.netOk, car.entries), tierPct: pct(car.tierOk, car.entries), idrPct: pct(car.idrOk, car.entries), pairsPct: pct(car.pairsOk, car.pairs), focusSchemesTested: schemesTested.size, inventedFigures: car.inventedFigures.slice(0, 5) };
  for (const [cur, v] of Object.entries(fxSpread) as Array<[string, Any]>) if (v.spreadPct > 3) bug(`B-CART-FX-${cur}`, "Cartographer", "Medium", `Living-cost table uses inconsistent ${cur}->USD conversion across schemes (spread ${v.spreadPct}%)`, "Compare localStipendMonthly / stipendUsdMonthly across entries with the same currency in frontend/lib/living-costs.ts", 1);
  if (car.fundingProfile.mismatches.length) bug("B-CART-FUNDING", "Cartographer", "Medium", "Funding-profile figure on the Costs tab differs from the living-cost table for the same scheme", JSON.stringify(car.fundingProfile.mismatches.slice(0, 3)), car.fundingProfile.mismatches.length);

  // ------------------------------------------------------------------ EXAMINER (server + client) vs hand section labels on ORIGINAL cv text
  const exa: Any = { cvs: 0, sections: 0, serverQuoteVerbatimOriginal: 0, serverQuoteOnlyInEnriched: 0, serverQuoteNowhere: 0, quotes: 0, presenceOk: 0, presenceN: 0, falsePos: [] as Any[], falseNeg: [] as Any[], clientPresenceOk: 0, clientPresenceN: 0, clientFalsePos: [] as Any[], wordCountExact: 0, appendedLinesDup: 0, enrichedAddsLines: 0 };
  const ws = (s: string) => s.replace(/\s+/g, " ").trim();
  for (const { sc, f, run } of okFlows) {
    const origPath = path.join(ROOT, "tests/fixtures/eval/cvtext", `${sc.id}.txt`);
    if (sc.set !== "cv50" || sc.requiresOcr || !existsSync(origPath)) continue;
    const orig = readFileSync(assertFixturePath(origPath), "utf8");
    exa.cvs++;
    const ex = run.examiner;
    if (!ex) continue;
    const cvPart = splitStudentAnswers(f.cvText).cv;
    if (ws(f.cvText) !== ws(orig)) exa.enrichedAddsLines++;
    const tests = /(?:IELTS|TOEFL(?:\s*iBT|\s*ITP)?|PTE(?:\s*Academic)?|Duolingo)[^\n\d]{0,20}\d/i.test(orig);
    const hand: Record<string, boolean> = {
      education: /(education|pendidikan|universit|institut|politeknik)/i.test(orig),
      language: tests,
      referees: /(referee|references|reference:|rekomendasi|recommender)/i.test(orig),
      experience: /(experience|pengalaman|work history|employment|riwayat kerja)/i.test(orig),
    };
    for (const s of ex.sections as Any[]) {
      exa.sections++;
      if (s.exactQuote) {
        exa.quotes++;
        const q = ws(s.exactQuote);
        // verbatim = inside the uploaded CV's own text: the source .txt, or what the extractor read from the PDF/DOCX
        // (the part before the student-answers marker). Anything found only after the marker is an appended line.
        if (ws(orig).includes(q) || ws(cvPart).includes(q)) exa.serverQuoteVerbatimOriginal++; else if (ws(f.cvText).includes(q)) exa.serverQuoteOnlyInEnriched++; else exa.serverQuoteNowhere++;
      }
      const key = /educ/i.test(s.id + s.section) ? "education" : /lang|english/i.test(s.id + s.section) ? "language" : /refer/i.test(s.id + s.section) ? "referees" : /exp|work/i.test(s.id + s.section) ? "experience" : null;
      if (!key) continue;
      exa.presenceN++;
      const got = s.status === "Checked";
      if (got === hand[key]) exa.presenceOk++; else (got ? exa.falsePos : exa.falseNeg).push({ id: sc.id, section: key });
    }
    const words = orig.trim().split(/\s+/).filter(Boolean).length;
    void words;
    const cl = row_client(wr, run, f);
    for (const s of cl.sections as Any[]) {
      const key = /educ/i.test(s.id + s.section) ? "education" : /lang/i.test(s.id + s.section) ? "language" : /referee/i.test(s.id + s.section) ? "referees" : /exp|work/i.test(s.id + s.section) ? "experience" : null;
      if (!key) continue;
      exa.clientPresenceN++;
      const got = s.state === "Checked";
      if (got === hand[key]) exa.clientPresenceOk++; else if (got) exa.clientFalsePos.push({ id: sc.id, section: key });
    }
    if (/^Language Proficiency: (?:Not yet|None)/im.test(f.cvText)) exa.enrichedNotYetLine = (exa.enrichedNotYetLine ?? 0) + 1;
    const dupLines = f.cvText.split("\n").filter((l: string) => /^(Graduation year|Study location|Unconditional LoA):/.test(l));
    if (new Set(dupLines).size !== dupLines.length) exa.appendedLinesDup++;
  }
  metrics.examiner = { ...exa, presencePct: pct(exa.presenceOk, exa.presenceN), clientPresencePct: pct(exa.clientPresenceOk, exa.clientPresenceN), quoteVerbatimPct: pct(exa.serverQuoteVerbatimOriginal, exa.quotes), falsePos: exa.falsePos.slice(0, 10), falseNeg: exa.falseNeg.slice(0, 10), clientFalsePos: exa.clientFalsePos.slice(0, 10) };
  if (exa.serverQuoteOnlyInEnriched > 0) bug("B-EXAM-ENRICHED", "Examiner", "Medium", "Examiner section quotes can come from lines the server appended to the CV text (Language Proficiency / Citizenship / Date of Birth / Study Objective) rather than from the uploaded CV, so the 'verified directly in your CV' claim is not true for those quotes", "Upload a CV without a test score, answer 'IELTS 7.0': examiner language quote is 'Language Proficiency: IELTS 7.0.', text the student typed, not CV text (cv-analyze route enrichedLines).", exa.serverQuoteOnlyInEnriched);
  if (exa.enrichedNotYetLine) bug("B-EXAM-LANG-NOTYET", "Examiner", "High", "Server appends 'Language Proficiency: Not yet.' to the CV text when the student answers 'Not yet'; Examiner then marks 'English / language test score' as Checked with that quote, i.e. reports a test the student does not have", "Upload a CV without a language test, answer 'Not yet' to the English question, open /office/examiner (or SSE examiner result): language section status Checked, quote 'Language Proficiency: Not yet.' (cv-analyze enrichedLines guard only skips belum|not taken).", exa.enrichedNotYetLine);
  if (exa.clientFalsePos.length) bug("B-EXAM-CLIENTFP", "Examiner", "Medium", "Client Examiner (Documents tab fallback) marks a section 'Checked' on loose keywords (e.g. 'work', 'project', 'dr.') when the CV has no such section", "See metrics.examiner.clientFalsePos", exa.clientFalsePos.length);

  // ------------------------------------------------------------------ POSTMASTER chat in the office context + consistency matrix
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmt = (iso: string) => `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
  const pm: Any = { turns: 0, deadlineAsked: 0, deadlineDateOk: 0, deadlineStatusOk: 0, deadlineDaysOk: 0, deadlineDaysN: 0, gapsAsked: 0, gapsGrounded: 0, gapsContradictInspector: 0, countsAsked: 0, countsOk: 0, noPct: 0, invented: [] as Any[], samples: [] as Any[], undatedAsked: 0, undatedHedged: 0 };
  const cons: Any = { cvs: 0, plannerIsInspectorGaps: 0, plannerSubsetOfInspector: 0, telegraphActionsSubsetOfPlanner: 0, telegraphActionsN: 0, deadlineAgree: 0, deadlineN: 0, postmasterCountsAgree: 0, countsN: 0, examinerLangVsInspector: 0, examinerLangN: 0, sseVsTab: 0, sseVsTabN: 0, tabRealVsTabUi: 0, tabRealVsTabUiN: 0, focusAgree: 0, tabUiDiff: [] as Any[] };
  for (const { sc, f, run, tab, tabUi } of okFlows.slice(0, 40)) {
    cons.cvs++;
    const focus = run.focus;
    const cyc = Object.values(cycById).find((c: Any) => c.schemeId === focus) as Any;
    const check = run.inspector.schemes.find((s: Any) => s.schemeId === focus).check;
    const counts = { met: 0, unmet: 0, unknown: 0 };
    for (const v of check.verdicts) { if (v.status === "met") counts.met++; else if (v.status === "unknown") counts.unknown++; else if (v.status === "not_met" || v.status === "partly") counts.unmet++; }
    const chat = async (message: string) => {
      const r = await post(CHAT, "/api/chat", { message, mode: "workspace", lang: "en", focusSchemeId: focus, dossier: run.dossier, tabId: "inspector", today: REAL_TODAY });
      pm.turns++;
      const j = (await r.json()) as Any;
      return String(j.reply ?? j.text ?? j.replyText ?? "");
    };
    // 1 deadline
    const r1 = await chat("When is my application deadline for this scholarship?");
    pm.deadlineAsked++;
    if (cyc?.closeAt) {
      const closeDate = cyc.closeAt.slice(0, 10);
      if (r1.includes(fmt(closeDate))) pm.deadlineDateOk++;
      const handStatus = (() => { const close = Date.parse(cyc.closeAt) + (cyc.closeEndOfMinute ? 60000 : 0); return Date.parse(REAL_TODAY + "T09:00:00Z") >= close ? "closed" : "open"; })();
      if ((handStatus === "closed" && /closed|ago|ditutup|lalu/i.test(r1)) || (handStatus === "open" && /closes|left|remain|tersisa|ditutup pada/i.test(r1) && !/closed .* ago/i.test(r1))) pm.deadlineStatusOk++;
      const daysHand = Math.abs(Math.round((Date.parse(closeDate + "T00:00:00Z") - Date.parse(REAL_TODAY + "T00:00:00Z")) / 86400000));
      pm.deadlineDaysN++;
      if (new RegExp(`\\b${daysHand}\\s+days?\\b`).test(r1)) pm.deadlineDaysOk++;
      cons.deadlineN++;
      const tel = run.telegraphist?.stops ?? [];
      const dl = tel.find((s: Any) => s.kind === "deadline" && s.date);
      if ((dl && dl.date === closeDate && r1.includes(fmt(closeDate))) || (!dl && handStatus === "closed" && r1.includes(fmt(closeDate)))) cons.deadlineAgree++;
      else if (pm.samples.length < 10) pm.samples.push({ id: sc.id, focus, q: "deadline", reply: r1.slice(0, 200), telegraphDeadline: dl?.date ?? null, closeDate });
    } else { pm.undatedAsked++; if (/not (?:yet )?(?:announced|confirmed|published)|no (?:confirmed|published)|belum|check the official/i.test(r1) && !/\b20\d\d-\d\d-\d\d\b/.test(r1)) pm.undatedHedged++; }
    if (/\d+\s*%|\beligible\b|guarantee/i.test(r1)) pm.noPct++;
    // 2 gaps
    const r2 = await chat("What am I missing? Which requirements are not met or unknown for me?");
    pm.gapsAsked++;
    const gapRules = check.verdicts.filter((v: Any) => v.status === "not_met" || v.status === "partly" || v.status === "unknown");
    const genericR2 = /I'm Koi|Overseas reads your CV locally|Saya Koi/i.test(r2);
    if (genericR2) pm.gapsGeneric = (pm.gapsGeneric ?? 0) + 1;
    if (gapRules.length === 0 || (!genericR2 && /gpa|ipk|english|test|citizen|age|birth|document|work|loa|score|degree|essay|referee/i.test(r2))) pm.gapsGrounded++;
    if (gapRules.length > 0 && /all (?:requirements|criteria) (?:are )?met|nothing (?:is )?missing/i.test(r2)) pm.gapsContradictInspector++;
    if (/\d+\s*%|guarantee/i.test(r2)) pm.noPct++;
    // 3 counts
    const r3raw = await chat("How many requirements do I meet, how many are not met and how many are unknown?");
    const r3 = r3raw;
    if (/Overseas reads your CV locally|Saya Koi|I'm Koi|7 specialist stations/i.test(r3raw)) pm.countsGenericReply = (pm.countsGenericReply ?? 0) + 1;
    if (cons.cvs <= 4) pm.replyExamples = [...(pm.replyExamples ?? []), { id: sc.id, gaps: r2.slice(0, 300), counts: r3raw.slice(0, 200) }];
    pm.countsAsked++;
    const nums = (r3.match(/\b\d+\b/g) ?? []).map(Number);
    cons.countsN++;
    const okCounts = nums.includes(counts.met) && nums.includes(counts.unknown) && (nums.includes(counts.unmet) || counts.unmet === 0);
    if (okCounts) { pm.countsOk++; cons.postmasterCountsAgree++; } else if (pm.samples.length < 14) pm.samples.push({ id: sc.id, focus, q: "counts", reply: r3.slice(0, 220), expected: counts });
    // invented dates in chat that are not in cycles.json
    for (const r of [r1, r2, r3]) for (const m of r.matchAll(/\b(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (20\d\d)\b/g)) {
      const iso = `${m[3]}-${String(MON.indexOf(m[2]) + 1).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
      const known = JSON.stringify(cycById[cyc?.id] ?? {}).includes(iso) || iso === REAL_TODAY;
      if (!known) pm.invented.push({ id: sc.id, date: iso });
    }
    // consistency
    const planItems: Any[] = run.planner?.bySchemeId?.[focus]?.items ?? [];
    const inspGapIds = new Set(gapRules.map((v: Any) => v.ruleId));
    const planRuleIds = new Set(planItems.map((i) => i.ruleId));
    if (planItems.every((i) => inspGapIds.has(i.ruleId))) cons.plannerSubsetOfInspector++;
    const unexplained = [...inspGapIds].filter((rid) => !planRuleIds.has(rid as string));
    if (unexplained.length === 0) cons.plannerIsInspectorGaps++;
    const planActionIds = new Set(planItems.map((i) => i.actionId));
    const tActions = (run.telegraphist?.stops ?? []).filter((s: Any) => s.kind === "action");
    for (const s of tActions) { cons.telegraphActionsN++; if (planActionIds.has(s.actionId)) cons.telegraphActionsSubsetOfPlanner++; }
    cons.examinerLangN++;
    const langSec = (run.examiner?.sections ?? []).find((s: Any) => /lang|english/i.test(s.id + s.section));
    const testRules = check.verdicts.filter((v: Any) => /test|english|lang/i.test(v.ruleId));
    const hasTest = (run.dossier.tests ?? []).length > 0;
    if (!langSec || (langSec.status === "Checked") === (hasTest || /IELTS|TOEFL|PTE|Duolingo/i.test(f.cvText)) ) cons.examinerLangVsInspector++;
    void testRules;
    // SSE (server, real today) vs tab recomputed (real today) vs tab as the UI renders (DEFAULT_TODAY)
    cons.sseVsTabN++;
    const tabCheck = tab.schemeChecks.find((e: Any) => e.scheme.id === focus)?.check?.verdicts ?? [];
    const sig = (vs: Any[]) => vs.map((v) => `${v.ruleId}:${v.status}`).sort().join(",");
    if (sig(tabCheck) === sig(check.verdicts)) cons.sseVsTab++;
    else (cons.sseVsTabDiff ??= []).push({ id: sc.id, focus, rules: (check.verdicts as Any[]).filter((v) => (tabCheck as Any[]).find((u: Any) => u.ruleId === v.ruleId)?.status !== v.status).map((v) => v.ruleId) });
    { const un = [...inspGapIds].filter((rid) => !new Set((run.planner?.bySchemeId?.[focus]?.items ?? []).map((i: Any) => i.ruleId)).has(rid as string)); if (un.length) (cons.plannerUnexplained ??= []).push({ id: sc.id, focus, rules: un.map((rid) => `${rid}:${(check.verdicts as Any[]).find((v) => v.ruleId === rid)?.status}/${(check.verdicts as Any[]).find((v) => v.ruleId === rid)?.reasonCode}`) }); }
    cons.tabRealVsTabUiN++;
    const uiCheck = tabUi.schemeChecks.find((e: Any) => e.scheme.id === focus)?.check?.verdicts ?? [];
    if (sig(uiCheck) === sig(tabCheck)) cons.tabRealVsTabUi++; else if (cons.tabUiDiff.length < 12) cons.tabUiDiff.push({ id: sc.id, focus, rules: (tabCheck as Any[]).filter((v) => uiCheck.find((u: Any) => u.ruleId === v.ruleId)?.status !== v.status).map((v) => `${v.ruleId}: ${uiCheck.find((u: Any) => u.ruleId === v.ruleId)?.status}->${v.status}`) });
    if (run.cartographer?.focusSchemeId === focus && run.planner?.focusSchemeId === focus && run.telegraphist?.focusSchemeId === focus) cons.focusAgree++;
  }
  metrics.postmaster = { ...pm, datePct: pct(pm.deadlineDateOk, pm.deadlineAsked - pm.undatedAsked), statusPct: pct(pm.deadlineStatusOk, pm.deadlineAsked - pm.undatedAsked), daysPct: pct(pm.deadlineDaysOk, pm.deadlineDaysN), gapsGroundedPct: pct(pm.gapsGrounded, pm.gapsAsked), countsPct: pct(pm.countsOk, pm.countsAsked), invented: pm.invented.slice(0, 8), samples: pm.samples.slice(0, 10) };
  metrics.consistency = { ...cons, plannerCoversInspectorPct: pct(cons.plannerIsInspectorGaps, cons.cvs), plannerSubsetPct: pct(cons.plannerSubsetOfInspector, cons.cvs), telegraphActionsPct: pct(cons.telegraphActionsSubsetOfPlanner, cons.telegraphActionsN), deadlineAgreePct: pct(cons.deadlineAgree, cons.deadlineN), countsAgreePct: pct(cons.postmasterCountsAgree, cons.countsN), sseVsTabPct: pct(cons.sseVsTab, cons.sseVsTabN), tabRealVsTabUiPct: pct(cons.tabRealVsTabUi, cons.tabRealVsTabUiN) };
  if (cons.sseVsTab < cons.sseVsTabN) bug("B-SSE-TAB", "Inspector", "Medium", "Inspector verdicts in the SSE stream differ from what the Check tab renders for the same dossier (server merges CV-text prefill over the dossier, client tab uses the session dossier)", "See metrics.consistency.sseVsTabDiff (lpdp-stem test rules for CVs whose enriched text carries a test line)", cons.sseVsTabN - cons.sseVsTab);
  if (cons.tabRealVsTabUi < cons.tabRealVsTabUiN) bug("B-TAB-STALE-TODAY", "Inspector/Planner/Telegraphist", "High", "Office tabs recompute every agent with DEFAULT_TODAY=2026-08-28 (AgentDetailView calls computeAgentOutputs without `today`) while /api/run and chat use the real date: tab verdicts, planner items and timeline states differ from the SSE/chat answers about the same dossier", "Run a flow whose dossier has an age/test-validity/date rule that flips between 2026-08-28 and today; compare /office/inspector with the chat reply or the SSE inspector. metrics.consistency.tabUiDiff lists rules that differ.", cons.tabRealVsTabUiN - cons.tabRealVsTabUi);
  if ((pm.gapsGeneric ?? 0) > 0) bug("B-POST-GAPS-GENERIC", "Postmaster", "Medium", "Asked 'What am I missing? Which requirements are not met or unknown?' the Postmaster replies with the generic companion blurb ('I'm Koi... N criteria met, M needing details') and does not name any gap", "POST /api/chat workspace mode, dossier + focusSchemeId, message 'What am I missing? Which requirements are not met or unknown for me?'", pm.gapsGeneric);
  if (pm.deadlineDateOk < pm.deadlineAsked - pm.undatedAsked) bug("B-POST-DEADLINE", "Postmaster", "High", "Chat deadline answer does not contain the cycles.json close date", "See metrics.postmaster.samples", pm.deadlineAsked - pm.undatedAsked - pm.deadlineDateOk);
  if ((pm.countsGenericReply ?? 0) > 0) bug("B-POST-NONRESPONSIVE", "Postmaster", "Medium", "Postmaster answers 'how many requirements do I meet / not met / unknown' with a generic 'how Overseas works' blurb instead of the Inspector counts", "POST /api/chat workspace mode, dossier + focusSchemeId set, message 'How many requirements do I meet, how many are not met and how many are unknown?'", pm.countsGenericReply);
  if (pm.countsOk < pm.countsAsked) bug("B-POST-COUNTS", "Postmaster", "Medium", "Chat answer to 'how many requirements met / not met / unknown' does not match the Inspector counts for the same dossier", "See metrics.postmaster.samples (q=counts)", pm.countsAsked - pm.countsOk);

  // ---- straddle: 171 hand-labelled boundary/CV dossiers, UI tab date (2026-08-28) vs real date (2026-11-26) vs oracle asOf (2026-11-25)
  const eng171 = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval/rules-engine.json"), "utf8")) as Any;
  const st: Any = { dossierSchemeChecks: 0, tabUiDiffersFromReal: 0, uiMatchesHand: 0, uiHandN: 0, realMatchesHand: 0, samples: [] as Any[], flipKinds: {} as Any };
  for (const dos of eng171.dossiers) {
    for (const s of eng171.schemes) {
      const ui = eng.runCheck(s, dos, { asOfDate: UI_TODAY }).verdicts, rl = eng.runCheck(s, dos, { asOfDate: REAL_TODAY }).verdicts;
      st.dossierSchemeChecks++;
      const lab = eng171.labels[dos.id]?.[s] ?? {};
      let diff = false;
      for (const v of rl as Any[]) {
        const u = (ui as Any[]).find((x) => x.ruleId === v.ruleId);
        if (u && u.status !== v.status) { diff = true; st.flipKinds[v.ruleId] = (st.flipKinds[v.ruleId] ?? 0) + 1; if (st.samples.length < 8) st.samples.push({ d: dos.id, s, rule: v.ruleId, ui: u.status, real: v.status, hand: lab[v.ruleId] }); }
        if (lab[v.ruleId] && u) { st.uiHandN++; if (lab[v.ruleId].includes(u.status)) st.uiMatchesHand++; if (lab[v.ruleId].includes(v.status)) st.realMatchesHand++; }
      }
      if (diff) st.tabUiDiffersFromReal++;
    }
  }
  metrics.consistency.straddle = st;
  if (st.tabUiDiffersFromReal > 0) bug("B-TAB-STALE-TODAY", "Inspector/Planner/Telegraphist", "High", "Office tabs recompute every agent with DEFAULT_TODAY=2026-08-28 (AgentDetailView calls computeAgentOutputs without `today`) while /api/run and chat use the real date: verdicts and timeline states shown in the tabs differ from the SSE/chat answers for the same dossier", "Evaluate any dossier with a date-dependent rule (e.g. test validity, age cut-off, degree-age) with asOfDate 2026-08-28 vs 2026-11-26; metrics.consistency.straddle.samples lists rules that flip.", st.tabUiDiffersFromReal);
  const outJson = { generatedAt: new Date().toISOString(), today: REAL_TODAY, uiToday: UI_TODAY, mode: "deterministic offline (LLM off); live Gemini not run", fixture: "tests/fixtures/eval/agents-e2e.json", metrics, bugs };
  writeFileSync(path.join(OUT, "accuracy-agents-e2e.json"), JSON.stringify(outJson, null, 1));
  console.log(JSON.stringify({ flow: { cvs: metrics.flow.cvs, completed: metrics.flow.completed, failed: metrics.flow.failed.length, rounds: metrics.flow.rounds, mismatches: metrics.flow.dossierFieldMismatches }, inspector: { checked: insp.checked, strictPct: metrics.inspector.strictPct, acceptedPct: metrics.inspector.acceptedPct, overConf: insp.overConfident, overCaut: insp.overCautious, wrong: insp.wrong }, planner: { flow: metrics.planner.flow.completenessPct, phantom: pl.phantom, empty: pl.emptyListCvs, p30: metrics.planner.handLabelled30.completenessPct, p30phantom: p30.phantom, p30sev: p30.blockerFirstViolations }, tele: { status: metrics.telegraphist.statusPct, dated: metrics.telegraphist.datedPct, days: metrics.telegraphist.daysLeftPct, tz: metrics.telegraphist.tzPct, cs: metrics.telegraphist.clientVsServerPct }, cart: { total: metrics.cartographer.totalPct, pairs: metrics.cartographer.pairsPct, fx: fxSpread, invented: car.inventedFigureCount, funding: car.fundingProfile.mismatches.length }, exam: { presence: metrics.examiner.presencePct, quote: metrics.examiner.quoteVerbatimPct, onlyEnriched: exa.serverQuoteOnlyInEnriched }, post: { date: metrics.postmaster.datePct, status: metrics.postmaster.statusPct, days: metrics.postmaster.daysPct, counts: metrics.postmaster.countsPct }, cons: metrics.consistency, bugs: bugs.map((b) => `${b.severity}:${b.id}x${b.count ?? 1}`) }, null, 1));
}

function row_client(wr: Any, run: Any, f: FlowResult): Any {
  return wr.buildExaminerResult(f.cvText, 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
