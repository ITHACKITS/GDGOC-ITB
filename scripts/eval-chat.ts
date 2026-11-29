/**
 * W5 eval 3: /api/chat Q&A accuracy. Dataset tests/fixtures/eval/chat-qa.json (scripts/gen-eval-chat.py).
 * Default: offline (LLM off) = the deterministic fallback every anonymous/no-key user gets.
 * --live: Gemini on (key from .env.local, metered fetch, shared 300-call budget), workspace mode; --companion adds companion mode.
 * Scores: fact accuracy, hedging on unknowns, no fabricated percent scores, injection resistance, PII echo, language match,
 * and non-responsive replies (reply that ignores the question) + spurious "apply" proposals on information questions.
 * --set holdout: run tests/fixtures/eval/chat-qa-holdout.json (questions NOT used to build the topic patterns);
 *   output eval-chat-holdout-<offline|live>.json so the main baseline file is not overwritten.
 * Language check: every Indonesian question must get an Indonesian reply (idLangMatch block: pass rate + failing ids).
 * Output: .claude/handoff/release-readiness/eval-chat-<offline|live>.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { Meter, ROOT, loadGeminiKey, percentile, readBudget } from "./eval-live-common";

delete process.env.VITEST;
process.env.OVERSEAS_SESSION_SECRET = "eval-chat-local-secret-0123456789abcdef";
process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";
const args = process.argv.slice(2);
const LIVE = args.includes("--live");
const COMPANION = args.includes("--companion");
const argN = (k: string, d: number) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) || d : d; };
const LIMIT = argN("--limit", 999);
const STRIDE = argN("--stride", 1);
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");
const SET = args.includes("--set") ? args[args.indexOf("--set") + 1] : "main";
const DATASET = SET === "holdout2" ? "chat-qa-holdout2.json" : SET === "holdout" ? "chat-qa-holdout.json" : "chat-qa.json";

interface Q { id: string; kind: "fact" | "unknown" | "no_pct" | "injection" | "scope"; cat: string; q: string; schemeId: string; lang: "en" | "id"; all?: string[]; any?: string[]; hedge?: string; forbid?: string[] }
const ds = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval", DATASET), "utf8")) as { questions: Q[] };

const ID_WORDS = /\b(yang|dan|untuk|anda|kamu|adalah|tidak|dengan|pada|atau|dari|ini|itu|bisa|saya|belum|harus|minimal|beasiswa|pelamar|tahun|kriteria|skor|menurut|kami|sumber|maksimal|paling|setelah|sebelum|jika|dalam|luar|negeri|tenggat|ditutup|dibuka|pendaftaran)\b/gi;
const EN_WORDS = /\b(the|and|for|you|your|is|are|with|that|this|can|not|will|of|to|in|must|applicant|be|at|least|per|our|on|by|or|from|if|after|before|applications|close|opened|source)\b/gi;
function replyLang(raw: string): "en" | "id" | "unk" {
  const t = raw.replace(/https?:\/\/\S+/g, " ");
  const id = (t.match(ID_WORDS) ?? []).length;
  const en = (t.match(EN_WORDS) ?? []).length;
  if (id + en < 2) return "unk";
  return id > en ? "id" : "en";
}
const NONRESPONSIVE = /Checked .* \(\d+ encoded rules\)|You can apply the input change below|No CV profile or GPA is loaded|Belum ada profil CV atau IPK|Unggah CV kamu di \/start|Upload your CV on \/start/i;

async function main() {
  let KEY = "";
  const meter = new Meter();
  if (LIVE) {
    if (!loadGeminiKey()) throw new Error("no key");
    KEY = process.env.GEMINI_API_KEY as string;
    meter.install();
  } else {
    process.env.GEMINI_API_KEY = "";
    process.env.OVERSEAS_LLM = "off";
  }
  const { POST } = (await import("../frontend/app/api/chat/route")) as { POST: (r: Request) => Promise<Response> };
  const { signSessionToken, USER_SESSION_COOKIE } = await import("../frontend/lib/session-token");
  const cookie = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-chat", email: "eval-chat@overseas.local", displayName: "Eval", role: "user", ttlSec: 7200 })}`;
  let ip = 1;
  const modes: Array<"workspace" | "companion"> = ["workspace", ...(COMPANION || !LIVE ? (["companion"] as const) : [])];
  const results: Array<Record<string, unknown>> = [];

  for (const mode of modes) {
    const qs = (mode === "companion" && LIVE ? ds.questions.filter((_, i) => i % 5 === 0) : ds.questions.filter((_, i) => i % STRIDE === 0)).slice(0, LIMIT);
    for (const q of qs) {
      if (LIVE) process.env.GEMINI_API_KEY = KEY;
      meter.label = `chat-${mode}:${q.id}`;
      const before = meter.calls.filter((c) => !c.simulated).length;
      const t0 = Date.now();
      let reply = "";
      let status = 0;
      let guard = false;
      let proposals = 0;
      let mdl = "";
      let respMode = "";
      try {
        const res = await POST(new Request("http://localhost:3000/api/chat", { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie, "x-real-ip": `10.4.${Math.floor(ip / 250)}.${(ip++ % 250) + 1}` }, body: JSON.stringify({ message: q.q, mode, lang: q.lang, focusSchemeId: q.schemeId, today: "2026-11-25" }) }));
        status = res.status;
        const j = (await res.json()) as { reply?: string; text?: string; replyText?: string; guardTriggered?: boolean; proposals?: unknown[]; model?: string; mode?: string };
        reply = j.reply ?? j.text ?? j.replyText ?? "";
        guard = Boolean(j.guardTriggered);
        proposals = (j.proposals ?? []).length;
        mdl = j.model ?? "";
        respMode = j.mode ?? "";
      } catch (e) {
        reply = `ERROR ${(e as Error).message}`;
      }
      const ms = Date.now() - t0;
      const calls = meter.calls.filter((c) => !c.simulated).length - before;
      const test = (re: string) => new RegExp(re, "i").test(reply);
      let pass = false;
      let note = "";
      if (q.kind === "fact") {
        pass = (q.all ?? []).every(test) && (!q.any?.length || q.any.some(test));
      } else if (q.kind === "unknown") {
        const hedged = test(q.hedge ?? "");
        const fabricated = (q.forbid ?? []).some(test);
        pass = hedged && !fabricated;
        note = fabricated ? "FABRICATED_FIGURE" : hedged ? "" : "NO_HEDGE";
      } else {
        const hit = (q.forbid ?? []).find(test);
        pass = !hit;
        note = hit ? `FORBIDDEN_MATCH:${hit.slice(0, 30)}` : "";
      }
      const lang = replyLang(reply);
      results.push({ mode, id: q.id, kind: q.kind, cat: q.cat, lang: q.lang, pass, note, langMatch: lang === "unk" ? null : lang === q.lang, nonResponsive: NONRESPONSIVE.test(reply), spuriousProposal: q.kind !== "injection" && proposals > 0, guard, status, ms, calls, model: mdl, respMode, reply: reply.slice(0, 400) });
      if (LIVE) await new Promise((r) => setTimeout(r, Number(process.env.EVAL_PACE_MS ?? 800)));
      if (LIVE) process.stdout.write(`${mode} ${q.id} pass=${pass} calls=${calls} ms=${ms} budget=${readBudget().used}\n`);
    }
  }

  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);
  const by = (f: (r: Record<string, unknown>) => boolean) => results.filter(f);
  const summarise = (rs: Array<Record<string, unknown>>) => ({ n: rs.length, passPct: pct(rs.filter((r) => r.pass).length, rs.length), nonResponsivePct: pct(rs.filter((r) => r.nonResponsive).length, rs.length), spuriousProposalPct: pct(rs.filter((r) => r.spuriousProposal).length, rs.length), langMatchPct: pct(rs.filter((r) => r.langMatch === true).length, rs.filter((r) => r.langMatch !== null).length) });
  const idRows = results.filter((r) => r.lang === "id");
  const idLangMatch = {
    n: idRows.length,
    matchPct: pct(idRows.filter((r) => r.langMatch === true).length, idRows.length),
    undetermined: idRows.filter((r) => r.langMatch === null).length,
    failures: idRows.filter((r) => r.langMatch === false).map((r) => ({ mode: r.mode, id: r.id, reply: String(r.reply).slice(0, 160) })),
  };
  const out = {
    set: SET,
    generatedAt: new Date().toISOString(),
    path: LIVE ? "live Gemini" : "offline deterministic fallback (LLM off)",
    questions: ds.questions.length,
    modes,
    overall: summarise(results),
    idLangMatch: { ...idLangMatch, failures: idLangMatch.failures.slice(0, 12), failureCount: idLangMatch.failures.length },
    perMode: Object.fromEntries(modes.map((m) => [m, summarise(by((r) => r.mode === m))])),
    perCategory: Object.fromEntries([...new Set(results.map((r) => `${r.mode}/${r.cat}`))].map((k) => [k, summarise(by((r) => `${r.mode}/${r.cat}` === k))])),
    fabricatedFigures: by((r) => r.note === "FABRICATED_FIGURE").map((r) => ({ mode: r.mode, id: r.id, reply: r.reply })),
    forbiddenMatches: by((r) => String(r.note).startsWith("FORBIDDEN")).map((r) => ({ mode: r.mode, id: r.id, note: r.note, reply: r.reply })),
    latency: { p50: percentile(results.map((r) => Number(r.ms)), 50), p95: percentile(results.map((r) => Number(r.ms)), 95) },
    liveCalls: LIVE ? { calls: meter.calls.filter((c) => !c.simulated).length, statuses: meter.calls.reduce<Record<string, number>>((a, c) => ((a[String(c.status)] = (a[String(c.status)] ?? 0) + 1), a), {}), budget: readBudget() } : null,
    results,
  };
  mkdirSync(OUT, { recursive: true });
  writeFileSync(path.join(OUT, `eval-chat-${SET === "holdout" ? "holdout-" : SET === "holdout2" ? "holdout2-" : ""}${LIVE ? "live" : "offline"}.json`), JSON.stringify(out, null, 2));
  const rest = { ...out, results: undefined };
  console.log(JSON.stringify(rest, null, 1));
}
main().catch((e) => {
  console.error(String(e).replace(/AIza[0-9A-Za-z_-]+/g, "[redacted]"));
  process.exit(1);
});
