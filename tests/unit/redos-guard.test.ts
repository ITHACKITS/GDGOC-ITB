import { describe, expect, it } from "vitest";
import { replaceEmails } from "@/lib/agents/pii-safe";
import { compressCvForLlm, isReadableExtractedText, scrubPii } from "@/lib/agents/cv-local-extractor";
import {
  handleChatTurn,
  sanitizeEligibilityClaims,
  scrubChatPii,
} from "@/lib/agents/reducer";
import { runDocumentGates } from "@/lib/agents/document-gates";
import { getDocumentRubric } from "@/lib/agents/document-rubrics";
import { splitSentences, tokenize } from "@/lib/agents/document-text";
import { verifyEvidenceQuote } from "@/lib/agents/document-judge";
import { classifyChatIntent, detectTopics, isSchemeSpecificQuestion } from "@/lib/agents/chat-intent";
import {
  answerChatDeterministically,
  buildFactsBlock,
  findUngroundedNumbers,
  resolveSchemeFromMessage,
  stripScaffolding,
} from "@/lib/agents/chat-facts";
import {
  detectCitizenship,
  extractEducation,
  extractEnglishScore,
  extractStudyObjective,
  normalizeCvText,
  parseDestinationCode,
  parseEnglishScore,
  parseEnglishTests,
  parseGpaAnswer,
  parseGpaToken,
  parseUnlabeledGpaOver4,
  splitSections,
} from "@/lib/agents/cv-normalizers";
import { inspectCvText, parseCvPrefill } from "@/lib/agents/cv-extract";
import { createEmptyDossier } from "@/lib/data/empty-dossier";

const N = 100_000;
const LIMIT_MS = 100;

/** Adversarial 100k-char inputs: single repeated characters plus attack phrases that start many matches. */
const INPUTS: Record<string, string> = {
  spaces: " ".repeat(N),
  dots: ".".repeat(N),
  x: "x".repeat(N),
  newlines: "\n".repeat(N),
  dashes: "-".repeat(N),
  digits: "7".repeat(N),
  at_signs: "@".repeat(N),
  email_class_then_at: `${"a.".repeat(N / 4)}@${"b.".repeat(N / 4)}`,
  mark_all: "mark all".padEnd(N, " "),
  move_repeat: "move ".repeat(N / 5),
  passport_spaces: `passport${" ".repeat(N)}`,
  words: "lorem ipsum dolor ".repeat(Math.floor(N / 18)),
  tabs_and_spaces: " \t".repeat(N / 2),
};

function ms(fn: () => unknown): number {
  const t = performance.now();
  fn();
  return performance.now() - t;
}

function expectFast(label: string, fn: (input: string) => unknown): void {
  for (const [name, input] of Object.entries(INPUTS)) {
    // Best of three: a quadratic regex costs seconds every time, load spikes only hit some runs.
    const took = Math.min(ms(() => fn(input)), ms(() => fn(input)), ms(() => fn(input)));
    expect(took, `${label} on ${name} took ${took.toFixed(0)} ms`).toBeLessThan(LIMIT_MS);
  }
}

describe("pii-safe email scan", () => {
  it("replaces addresses like the old regex did", () => {
    const cases: Array<[string, string]> = [
      ["mail me at andi.pratama@example.com now", "mail me at [E] now"],
      ["a@b.co and c_d+e@sub.domain.id.", "[E] and [E]."],
      ["no at sign here", "no at sign here"],
      ["bad@nodot and @lonely.com and x@y.z", "bad@nodot and @lonely.com and x@y.z"],
      ["x@@y.com", "x@@y.com"],
    ];
    for (const [input, out] of cases) expect(replaceEmails(input, "[E]").text).toBe(out);
    expect(replaceEmails("a@b.co c@d.org", "[E]").count).toBe(2);
  });
});

describe("regex hot spots stay linear on 100k-char adversarial input (< 100 ms each)", () => {
  it("scrubPii", () => expectFast("scrubPii", (s) => scrubPii(s)));
  it("scrubChatPii", () => expectFast("scrubChatPii", (s) => scrubChatPii(s)));
  it("compressCvForLlm / isReadableExtractedText", () => {
    expectFast("compressCvForLlm", (s) => compressCvForLlm(s));
    expectFast("isReadableExtractedText", (s) => isReadableExtractedText(s));
  });

  it("document gates (injection, placeholder, family regexes)", () => {
    const rubric = getDocumentRubric("lpdp-share", "study_research_plan");
    expectFast("runDocumentGates", (s) => runDocumentGates({ text: s, rubric, requestedLang: "en" }));
  });
  it("document tokenizer and sentence splitter", () => {
    expectFast("tokenize", (s) => tokenize(s));
    expectFast("splitSentences", (s) => splitSentences(s));
  });
  it("judge quote verification", () => {
    expectFast("verifyEvidenceQuote doc", (s) => verifyEvidenceQuote(s, "x ".repeat(20), ["x"]));
    for (const [name, quote] of Object.entries(INPUTS)) {
      const took = ms(() => verifyEvidenceQuote("some draft text about leadership in rural areas", quote));
      expect(took, `quote ${name}`).toBeLessThan(LIMIT_MS);
    }
  });

  it("chat intent, topics and deterministic answers", () => {
    expectFast("classifyChatIntent", (s) => classifyChatIntent(s));
    expectFast("detectTopics", (s) => detectTopics(s));
    expectFast("isSchemeSpecificQuestion", (s) => isSchemeSpecificQuestion(s));
    expectFast("resolveSchemeFromMessage", (s) => resolveSchemeFromMessage(s, "chevening"));
    expectFast("answerChatDeterministically", (s) =>
      answerChatDeterministically({
        message: s,
        intent: classifyChatIntent(s),
        lang: "en",
        focusSchemeId: "chevening",
        todayIso: "2026-11-25",
      }),
    );
  });
  it("chat guards and grounding helpers", () => {
    expectFast("sanitizeEligibilityClaims", (s) => sanitizeEligibilityClaims(s));
    expectFast("stripScaffolding", (s) => stripScaffolding(s, "You are Koi. Role: assistant"));
    expectFast("findUngroundedNumbers", (s) => findUngroundedNumbers(s, "FACTS 3.00 2 years", "user 5"));
    expectFast("buildFactsBlock", (s) =>
      buildFactsBlock({
        scheme: resolveSchemeFromMessage("chevening", "chevening"),
        lang: "en",
        todayIso: "2026-11-25",
        message: s,
      }),
    );
  });
  it("handleChatTurn on a 100k message", () => {
    expectFast("handleChatTurn", (s) =>
      handleChatTurn({
        message: s,
        tabId: "inspector",
        dossier: createEmptyDossier(),
        focusSchemeId: "chevening",
        planSchemeIds: ["chevening"],
        chosenActionIds: [],
        lang: "en",
      }),
    );
  });

  it("CV normalizers and extractors", () => {
    expectFast("normalizeCvText", (s) => normalizeCvText(s));
    expectFast("splitSections", (s) => splitSections(normalizeCvText(s)));
    expectFast("extractEducation", (s) => extractEducation(s));
    expectFast("extractEnglishScore", (s) => extractEnglishScore(s));
    expectFast("detectCitizenship", (s) => detectCitizenship(s));
    expectFast("extractStudyObjective", (s) => extractStudyObjective(s));
    expectFast("parseEnglishTests", (s) => parseEnglishTests(s));
    expectFast("parseEnglishScore", (s) => parseEnglishScore(s, true));
    expectFast("parseGpaToken", (s) => parseGpaToken(s));
    expectFast("parseGpaAnswer", (s) => parseGpaAnswer(s));
    expectFast("parseUnlabeledGpaOver4", (s) => parseUnlabeledGpaOver4(s));
    expectFast("parseDestinationCode", (s) => parseDestinationCode(s));
    expectFast("parseCvPrefill", (s) => parseCvPrefill(s));
    expectFast("inspectCvText", (s) => inspectCvText(s));
  });
});
