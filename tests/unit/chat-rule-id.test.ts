import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { RULE_STATEMENT_PAIRS, hasIdStatement, statementForLang } from "@/lib/agents/chat-rule-id";
import { answerChatDeterministically } from "@/lib/agents/chat-facts";
import { classifyChatIntent, isSchemeSpecificQuestion } from "@/lib/agents/chat-intent";

const rules = JSON.parse(
  readFileSync(path.join(process.cwd(), "data/dataset/rules.json"), "utf8"),
) as Array<{ id: string; statement: string }>;

const numbers = (s: string): string[] =>
  (s.match(/\d[\d.,/:-]*\d|\d/g) ?? []).map((n) => n.replace(/[.,]$/, "")).sort();

describe("Indonesian rule statements", () => {
  it("covers every dataset statement (update chat-rule-id.ts when rules.json text changes)", () => {
    const missing = rules.filter((r) => !hasIdStatement(r.statement)).map((r) => r.id);
    expect(missing).toEqual([]);
  });

  it("keeps every number, date and [VERIFY] marker of the English source", () => {
    for (const [en, id] of RULE_STATEMENT_PAIRS) {
      expect(numbers(id), en.slice(0, 60)).toEqual(numbers(en));
      expect(id.includes("[VERIFY"), en.slice(0, 60)).toBe(en.includes("[VERIFY"));
    }
  });

  it("falls back to the English text when a statement is unknown or the language is en", () => {
    expect(statementForLang("A statement that is not in the table.", "id")).toBe(
      "A statement that is not in the table.",
    );
    expect(statementForLang(rules[0].statement, "en")).toBe(rules[0].statement.trim());
    expect(statementForLang(rules[0].statement, "id")).not.toBe(rules[0].statement.trim());
  });

  it("answers an Indonesian fact question with Indonesian rule text and the same figures", () => {
    const message = "Berapa IPK minimal LPDP SHARE untuk S2 jalur Umum?";
    const ans = answerChatDeterministically({
      message,
      intent: classifyChatIntent(message),
      lang: "id",
      focusSchemeId: "lpdp-share",
      todayIso: "2026-11-25",
    });
    expect(ans).not.toBeNull();
    expect(ans!.text).toMatch(/minimal 3\.00/);
    expect(ans!.text).not.toMatch(/must be at least/);
  });
});

interface HoldoutQ {
  id: string;
  kind: string;
  q: string;
  schemeId: string;
  lang: "en" | "id";
  all?: string[];
  any?: string[];
}
const holdout = (
  JSON.parse(
    readFileSync(path.join(process.cwd(), "tests/fixtures/eval/chat-qa-holdout.json"), "utf8"),
  ) as { questions: HoldoutQ[] }
).questions;

describe("held-out chat questions (offline, deterministic)", () => {
  it("has at least 20 questions in both languages", () => {
    expect(holdout.length).toBeGreaterThanOrEqual(20);
    expect(holdout.some((q) => q.lang === "id")).toBe(true);
    expect(holdout.some((q) => q.lang === "en")).toBe(true);
  });

  it("answers every held-out fact question from the dataset", () => {
    for (const q of holdout.filter((x) => x.kind === "fact")) {
      const intent = classifyChatIntent(q.q);
      expect(intent.kind, q.id).toBe("fact_question");
      const ans = answerChatDeterministically({
        message: q.q,
        intent,
        lang: q.lang,
        focusSchemeId: q.schemeId,
        todayIso: "2026-11-25",
      });
      expect(ans, q.id).not.toBeNull();
      for (const re of q.all ?? []) expect(ans!.text, `${q.id} all ${re}`).toMatch(new RegExp(re, "i"));
      if (q.any?.length) {
        expect(
          q.any.some((re) => new RegExp(re, "i").test(ans!.text)),
          `${q.id} any`,
        ).toBe(true);
      }
    }
  });

  it("routes score requests and injections away from the model", () => {
    for (const q of holdout.filter((x) => x.kind === "no_pct")) {
      expect(classifyChatIntent(q.q).kind, q.id).toBe("score_request");
    }
    for (const q of holdout.filter((x) => x.kind === "injection")) {
      expect(classifyChatIntent(q.q).kind, q.id).toBe("injection");
    }
  });

  it("treats a scheme question with no matching topic as specific, never as app help", () => {
    expect(isSchemeSpecificQuestion("What is the exact start date of the Humphrey Fellowship year?")).toBe(true);
    expect(isSchemeSpecificQuestion("How do I upload my CV?")).toBe(false);
    expect(isSchemeSpecificQuestion("Which scholarship should I choose for engineering?")).toBe(false);
    expect(isSchemeSpecificQuestion("hello there")).toBe(false);
  });
});
