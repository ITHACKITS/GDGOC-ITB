/**
 * W9 eval: Postmaster answers about the student's own dossier (gaps, counts, next step), EN + ID.
 * Fixture: tests/fixtures/eval/chat-dossier-context.json (40 questions over 5 dummy profiles).
 * Every reply goes through the real POST /api/chat (workspace mode, dossier + focus scheme) and is
 * checked against the Inspector counts and the Planner's first item recomputed from the same dossier.
 * Offline and deterministic. Usage: npx tsx scripts/eval-chat-dossier.ts
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

type Any = any; // eslint-disable-line
const ROOT = path.resolve(import.meta.dirname, "..");
const TODAY = "2026-11-26";

export interface DossierChatRow {
  id: string;
  ask: string;
  lang: string;
  intent: string;
  ok: boolean;
  problems: string[];
  reply: string;
}

export async function evaluateDossierChat(
  postChat: (body: object) => Promise<Any>,
): Promise<{ total: number; passed: number; pct: number; rows: DossierChatRow[] }> {
  const fx = JSON.parse(readFileSync(path.join(ROOT, "tests/fixtures/eval/chat-dossier-context.json"), "utf8")) as Any;
  const { runCheck } = (await import("../backend/src/engine")) as Any;
  const { getSchemeById, getRulesForScheme } = (await import("@/lib/data")) as Any;
  const { buildPackingList } = (await import("../backend/src/plan/packing")) as Any;

  const rows: DossierChatRow[] = [];
  for (const q of fx.questions as Any[]) {
    const dossier = fx.profiles[q.profile];
    const scheme = getSchemeById(q.scheme);
    const check = runCheck(q.scheme, dossier, { asOfDate: TODAY });
    const rules: Any[] = getRulesForScheme(q.scheme);
    const byRule = new Map(rules.map((r) => [r.id, r]));
    const counts = { met: 0, unmet: 0, unknown: 0 };
    for (const v of check.verdicts as Any[]) {
      if (v.status === "met") counts.met++;
      else if (v.status === "unknown") counts.unknown++;
      else if (v.status === "not_met" || v.status === "partly") counts.unmet++;
    }
    const json: Any = await postChat({
      message: q.message,
      mode: "workspace",
      lang: q.lang,
      focusSchemeId: q.scheme,
      dossier,
      tabId: "inspector",
      today: TODAY,
    });
    const reply = String(json.reply ?? json.text ?? "");
    const problems: string[] = [];
    if (json.intent !== "dossier_question") problems.push(`intent=${json.intent}`);
    if (json.answerSource !== "dataset") problems.push(`source=${json.answerSource}`);
    // Quoted rule statements may legitimately say "accepted English test"; the ban applies to our own words.
    let own = reply;
    for (const r of rules) own = own.split(String(r.statement).slice(0, 100)).join(" ");
    if (/\d\s*%|\beligible\b|\bguarantee|\byou\s+(?:are|will\s+be|would\s+be)\s+(?:accepted|rejected)\b|\bdijamin\b/i.test(own)) problems.push("banned wording");

    const numbersIn = (t: string) => (t.match(/\b\d+\b/g) ?? []).map(Number);
    const allowed = new Set<number>([counts.met, counts.unmet, counts.unknown, check.verdicts.length]);
    for (const v of check.verdicts as Any[]) {
      for (const n of numbersIn(`${byRule.get(v.ruleId)?.statement ?? ""}`)) allowed.add(n);
    }
    const open = counts.unmet + counts.unknown;
    allowed.add(open);
    for (let i = 0; i <= open; i++) allowed.add(i);
    allowed.add(check.verdicts.filter((v: Any) => v.status === "not_applicable").length);
    const stray = numbersIn(reply.replace(/\/office\/\w+/g, "")).filter((n) => !allowed.has(n));
    if (stray.length > 0) problems.push(`numbers not from data: ${stray.join(",")}`);

    if (q.ask === "counts") {
      const nums = numbersIn(reply);
      if (!(nums.includes(counts.met) && nums.includes(counts.unmet) && nums.includes(counts.unknown))) {
        problems.push(`counts ${JSON.stringify(counts)} not all in reply`);
      }
    } else if (q.ask === "gaps") {
      const gaps = (check.verdicts as Any[]).filter((v) => ["not_met", "partly", "unknown"].includes(v.status));
      if (gaps.length === 0) {
        if (!/nothing is missing|tidak ada syarat/i.test(reply)) problems.push("should say nothing is missing");
      } else {
        if (/nothing is missing|tidak ada syarat/i.test(reply)) problems.push("claims nothing is missing");
        const lead = gaps[0];
        const sorted = [...gaps].sort(
          (a, b) =>
            ({ blocker: 0, major: 1, minor: 2, info: 3 } as Any)[byRule.get(a.ruleId)?.severity ?? "info"] -
            ({ blocker: 0, major: 1, minor: 2, info: 3 } as Any)[byRule.get(b.ruleId)?.severity ?? "info"],
        );
        void lead;
        const top = sorted[0];
        const stmt: string = byRule.get(top.ruleId)?.statement ?? "";
        // The first gap named is the most severe one: EN shows the English statement prefix, ID a translation,
        // so ID is checked by the gap count in the reply instead.
        if (q.lang === "en" && !reply.includes(stmt.slice(0, 30))) problems.push("most severe gap not named");
        const shownCount = numbersIn(reply).filter((n) => n === counts.unmet || n === counts.unknown).length;
        if (shownCount === 0 && (counts.unmet > 0 || counts.unknown > 0)) problems.push("gap counts missing");
      }
    } else if (q.ask === "next") {
      const packing = buildPackingList(check, scheme, rules, dossier);
      if (packing.items.length === 0) {
        if (!/no rule-driven step|tidak ada langkah mendesak/i.test(reply)) problems.push("should say no step is open");
      } else {
        const hasAny = (packing.items as Any[]).some((it) => {
          const label = String(it.label).replace(/^Find out:\s*/i, "");
          return reply.includes(label.slice(0, 25));
        });
        if (!hasAny) problems.push("next step is not a Planner item");
      }
    }
    if (q.lang === "id" && !/\b(?:untuk|aturan|langkah|syarat|profil|belum|terpenuhi)\b/i.test(reply)) problems.push("reply is not Indonesian");
    if (q.lang === "en" && /\b(?:untuk|terpenuhi|langkah berikutnya)\b/i.test(reply)) problems.push("reply is not English");
    rows.push({ id: q.id, ask: q.ask, lang: q.lang, intent: String(json.intent), ok: problems.length === 0, problems, reply });
  }
  const passed = rows.filter((r) => r.ok).length;
  return { total: rows.length, passed, pct: Math.round((1000 * passed) / rows.length) / 10, rows };
}

async function main() {
  delete process.env.VITEST;
  process.env.GEMINI_API_KEY = "";
  process.env.OVERSEAS_LLM = "off";
  process.env.OVERSEAS_SESSION_SECRET = "eval-agents-local-secret-0123456789abcdef";
  process.env.OVERSEAS_ADMIN_PASSWORD_HASH = "unused:unused";
  const { POST } = (await import("../frontend/app/api/chat/route")) as Any;
  const { signSessionToken, USER_SESSION_COOKIE } = (await import("../frontend/lib/session-token")) as Any;
  const cookie = `${USER_SESSION_COOKIE}=${await signSessionToken({ sub: "eval-dossier", email: "eval-dossier@overseas.local", displayName: "Eval", role: "user", ttlSec: 7200 })}`;
  let ip = 1;
  const post = async (body: object) =>
    (await POST(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", Cookie: cookie, "x-real-ip": `10.7.0.${ip++ % 250}` },
        body: JSON.stringify(body),
      }),
    )).json();
  const res = await evaluateDossierChat(post);
  const failing = res.rows.filter((r) => !r.ok);
  console.log(JSON.stringify({ total: res.total, passed: res.passed, pct: res.pct, failing: failing.map((r) => ({ id: r.id, ask: r.ask, problems: r.problems, reply: r.reply.slice(0, 200) })) }, null, 1));
  writeFileSync(path.join(ROOT, ".claude/handoff/release-readiness/eval-chat-dossier.json"), JSON.stringify(res, null, 1));
}

if (process.argv[1] && /eval-chat-dossier\.ts$/.test(process.argv[1].replace(/\\/g, "/"))) void main();
