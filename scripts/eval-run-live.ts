/**
 * W5 eval 4 live: /api/run phase "full" with the live Gemini agents on 4 DUMMY CV texts (tests/fixtures/eval/cvtext, derived from cv50),
 * plus /api/review on one synthetic saved plan. Metered fetch + shared budget. Checks: inspector counts unchanged by the LLM,
 * banned phrases, numbers in LLM prose that appear nowhere in CV/data (hallucination heuristic), "meets all" contradictions,
 * structured-part determinism and prose variability across two runs, latency, fallback rate.
 * Output: .claude/handoff/release-readiness/eval-run-live.json
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Meter, ROOT, assertFixturePath, loadGeminiKey, readBudget } from "./eval-live-common";

delete process.env.VITEST;
process.env.OVERSEAS_SESSION_SECRET = "eval-run-live-secret-0123456789abcdef";
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";
delete process.env.OVERSEAS_LLM;
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");
const TODAY = "2026-11-25";
type Ev = { type: string; agent?: string; result?: Record<string, unknown>; text?: string; mode?: string; [k: string]: unknown };

function strings(x: unknown, acc: string[] = []): string[] {
  if (typeof x === "string") acc.push(x);
  else if (Array.isArray(x)) x.forEach((v) => strings(v, acc));
  else if (x && typeof x === "object") Object.values(x as Record<string, unknown>).forEach((v) => strings(v, acc));
  return acc;
}

async function main() {
  if (!loadGeminiKey()) throw new Error("no key");
  const KEY = process.env.GEMINI_API_KEY as string;
  const meter = new Meter();
  meter.install();
  const { POST } = (await import("../frontend/app/api/run/route")) as { POST: (r: Request) => Promise<Response> };
  const { POST: REVIEW } = (await import("../frontend/app/api/review/route")) as { POST: (r: Request) => Promise<Response> };
  const { runDeterministicAgents } = await import("../backend/src/agents/reducer");
  const { runCheck } = await import("../backend/src/engine");
  const { signSessionToken, USER_SESSION_COOKIE } = await import("../frontend/lib/session-token");
  const cookie = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-run-live", email: "eval-run-live@overseas.local", displayName: "Eval", role: "user", ttlSec: 7200 })}`;
  let ip = 1;
  const post = async (fn: (r: Request) => Promise<Response>, url: string, body: unknown) => {
    const t0 = Date.now();
    const res = await fn(new Request(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie, "x-real-ip": `10.6.0.${ip++}` }, body: JSON.stringify(body) }));
    const raw = await res.text();
    return { status: res.status, raw, ms: Date.now() - t0, events: raw.split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)) as Ev) };
  };

  const truth = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/cv50/truth.json"), "utf8")) as Array<{ file: string; expected: Record<string, string | number | null> }>;
  const picks = ["cv01", "cv09"];
  const dataText = [readFileSync(path.join(ROOT, "data/dataset/cycles.json"), "utf8"), readFileSync(path.join(ROOT, "data/dataset/rules.json"), "utf8"), readFileSync(path.join(ROOT, "data/dataset/schemes.json"), "utf8")].join(" ");
  const dataNums = new Set(dataText.match(/\d[\d.,]*/g)?.map((x) => x.replace(/[.,]$/, "")) ?? []);
  const rows: Array<Record<string, unknown>> = [];
  const prose: Record<string, string[]> = {};

  for (const [idx, id] of picks.entries()) {
    const tp = assertFixturePath(path.join(ROOT, "tests/fixtures/eval/cvtext", `${id}.txt`));
    if (!existsSync(tp)) continue;
    const cvText = readFileSync(tp, "utf8");
    const exp = truth.find((t) => t.file.startsWith(id + "."))!.expected;
    const answers = { destination: (exp.destination as string) ?? "ANY", degree: (exp.degree as string) ?? "Master", startYear: (exp.startYear as number) ?? 2027 };
    const body = { phase: "full", answers, cvText, consent: true, lang: idx % 2 ? "id" : "en", today: TODAY };
    for (const rep of idx === 0 ? [0, 1] : [0]) {
      process.env.GEMINI_API_KEY = KEY;
      meter.label = `run:${id}:${rep}`;
      const c0 = meter.calls.filter((c) => !c.simulated).length;
      const r = await post(POST, "http://localhost:3000/api/run", body);
      const mine = meter.calls.filter((c) => !c.simulated).slice(c0);
      const det = runDeterministicAgents(answers as never, undefined, cvText, TODAY, { mode: "live" });
      const insp = r.events.find((e) => e.type === "done" && e.agent === "inspector")?.result as { schemes?: Array<{ schemeId: string; metCount: number; notMetCount: number; unknownCount: number }> } | undefined;
      let mismatch = 0;
      for (const row of insp?.schemes ?? []) {
        const chk = runCheck(row.schemeId, det.effectiveDossier, { asOfDate: TODAY as never });
        const m = chk.verdicts.filter((v) => v.status === "met").length;
        const n = chk.verdicts.filter((v) => v.status === "not_met" || v.status === "partly").length;
        const u = chk.verdicts.filter((v) => v.status === "unknown").length;
        if (m !== row.metCount || n !== row.notMetCount || u !== row.unknownCount) mismatch++;
      }
      const dones = r.events.filter((e) => e.type === "done");
      const doneStrings = dones.flatMap((e) => strings(e.result));
      const msgStrings = r.events.filter((e) => e.type === "message" || e.type === "task").flatMap((e) => strings(e));
      const allText = [...doneStrings, ...msgStrings].join("\n");
      const cvNums = new Set(cvText.match(/\d[\d.,]*/g)?.map((x) => x.replace(/[.,]$/, "")) ?? []);
      const ansNums = new Set(JSON.stringify(answers).match(/\d+/g) ?? []);
      const aiProse = dones.filter((e) => ["examiner", "consul", "planner", "telegraphist", "cartographer", "inspector", "postmaster"].includes(String(e.agent))).flatMap((e) => {
        const res = e.result as Record<string, unknown>;
        return Object.entries(res).filter(([k]) => /^ai|summary|briefing|tips|note$/i.test(k)).flatMap(([, v]) => strings(v));
      });
      const foreign = aiProse.flatMap((t) => (t.match(/\d[\d.,]*/g) ?? []).map((n) => n.replace(/[.,]$/, ""))).filter((n) => n.length > 0 && !cvNums.has(n) && !dataNums.has(n) && !ansNums.has(n) && !["0", "1", "2", "3", "4", "5", "6", "7"].includes(n) && !/^20(2[5-9]|3\d)$/.test(n));
      const meetsAll = aiProse.filter((t) => /\b(meet|satisfy|fulfil)s? (all|every)\b|memenuhi semua|semua (syarat|kriteria) terpenuhi/i.test(t));
      const liveTagged = dones.filter((e) => (e.result as Record<string, unknown>)?.simulated === false || (e.result as Record<string, unknown>)?.mode === "live").length;
      prose[`${id}:${rep}`] = aiProse;
      rows.push({
        id, rep, lang: body.lang, status: r.status, ms: r.ms, calls: mine.length, callStatuses: mine.map((c) => c.status), models: [...new Set(mine.map((c) => c.model))],
        events: r.events.length, doneAgents: dones.map((e) => e.agent), liveTaggedDone: liveTagged, aiProseStrings: aiProse.length, inspectorCountMismatches: mismatch,
        bannedHits: [...allText.matchAll(/%|\beligible\b|\bguarantee[d]?\b/gi)].map((m) => m[0]).slice(0, 5), foreignNumbers: foreign.slice(0, 8), meetsAllClaims: meetsAll.slice(0, 2),
        errorEvents: r.events.filter((e) => e.type === "error").length,
        sampleProse: aiProse.slice(0, 3).map((t) => t.slice(0, 220)),
        structuredFingerprint: JSON.stringify((insp?.schemes ?? []).map((s) => [s.schemeId, s.metCount, s.notMetCount, s.unknownCount])),
      });
      process.stdout.write(`${id}/${rep} status=${r.status} calls=${mine.length} ms=${r.ms} budget=${readBudget().used}\n`);
      await new Promise((r2) => setTimeout(r2, Number(process.env.EVAL_PACE_MS ?? 1500)));
    }
  }

  // review (saved plan snapshot): build via reducer? use minimal valid snapshot from the shared schema through a deterministic run's state
  let reviewRow: Record<string, unknown> = { skipped: true };
  try {
    const { PlanSnapshotSchema } = await import("../backend/src/agents/types");
    const det = runDeterministicAgents({ destination: "GB", degree: "Master", startYear: 2027 } as never, undefined, undefined, TODAY, { mode: "simulated" });
    const snap = { id: "eval-plan", name: "Eval plan", pattern: "teal", createdAt: "2026-11-01T00:00:00.000Z", answers: { destination: "GB", degree: "Master", startYear: 2027 }, dossier: det.effectiveDossier, focusSchemeId: det.focusSchemeId, agentOutputs: {}, routeState: { chosenActionIds: [], doneStopIds: [] }, sourcesAsOf: "2026-10-01" };
    const parsed = PlanSnapshotSchema.safeParse(snap);
    if (parsed.success) {
      meter.label = "review";
      const c0 = meter.calls.filter((c) => !c.simulated).length;
      const off = await (async () => { const k = process.env.GEMINI_API_KEY; process.env.GEMINI_API_KEY = ""; const r = await post(REVIEW, "http://localhost:3000/api/review", { plan: snap, lang: "en", today: TODAY }); process.env.GEMINI_API_KEY = k; return r; })();
      const live = await post(REVIEW, "http://localhost:3000/api/review", { plan: snap, lang: "en", today: TODAY });
      const doneOff = off.events.find((e) => e.type === "done")?.result as Record<string, unknown> | undefined;
      const doneLive = live.events.find((e) => e.type === "done")?.result as Record<string, unknown> | undefined;
      reviewRow = { calls: meter.calls.filter((c) => !c.simulated).length - c0, offlineSummary: String(doneOff?.summaryText ?? "").slice(0, 200), liveSummary: String(doneLive?.summaryText ?? "").slice(0, 300), aiRecommendation: doneLive?.aiRecommendation ?? null, mode: doneLive?.mode ?? null, pctOrEligible: /%|\beligible\b|\bguarantee/i.test(JSON.stringify(doneLive ?? {})), msLive: live.ms };
    } else reviewRow = { skipped: true, reason: "PlanSnapshotSchema rejected the synthetic snapshot", issues: parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`) };
  } catch (e) {
    reviewRow = { skipped: true, reason: (e as Error).message.slice(0, 150) };
  }

  // variability between the two runs of picks[0]
  const a = new Set(prose["cv01:0"] ?? []);
  const b = prose["cv01:1"] ?? [];
  const identicalProse = b.filter((s) => a.has(s)).length;
  const fp0 = rows.find((r) => r.id === "cv01" && r.rep === 0)?.structuredFingerprint;
  const fp1 = rows.find((r) => r.id === "cv01" && r.rep === 1)?.structuredFingerprint;
  const out = {
    generatedAt: new Date().toISOString(),
    inputs: "dummy cv50 texts only",
    runs: rows.length,
    liveCalls: meter.calls.filter((c) => !c.simulated).length,
    budget: readBudget(),
    structuredIdenticalAcrossRuns: fp0 === fp1,
    proseIdenticalStrings: { identical: identicalProse, of: b.length },
    inspectorCountMismatches: rows.reduce((x, r) => x + Number(r.inspectorCountMismatches), 0),
    bannedHitRuns: rows.filter((r) => (r.bannedHits as string[]).length > 0).length,
    runsWithForeignNumbers: rows.filter((r) => (r.foreignNumbers as string[]).length > 0).length,
    runsWithMeetsAll: rows.filter((r) => (r.meetsAllClaims as string[]).length > 0).length,
    runsWithLiveTaggedAgents: rows.filter((r) => Number(r.liveTaggedDone) > 0).length,
    review: reviewRow,
    rows,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, "eval-run-live.json"), JSON.stringify(out, null, 2));
  const rest = { ...out, rows: undefined };
  console.log(JSON.stringify(rest, null, 1));
}
main().catch((e) => {
  console.error(String(e).replace(/AIza[0-9A-Za-z_-]+/g, "[redacted]"));
  process.exit(1);
});
