import type { Dossier } from "@/lib/data/schemas";

/**
 * Prompt framing helpers shared by the chat and document-judge prompts. Untrusted text (user message,
 * history, page summaries, drafts, labels) must never be able to close or open one of our delimiter
 * blocks and smuggle in its own instructions.
 */

/** Every delimiter tag we use in any prompt, opening or closing, with spaces or attributes. */
export const PROMPT_DELIMITER_RE =
  /<\s{0,10}\/?\s{0,10}(?:FACTS|CONTEXT|USER_MESSAGE|SYSTEM|HISTORY|document|RUBRIC)\b[^>]{0,40}>/gi;

/** A "<" that would start a delimiter tag (closed or not), used for the final escape pass. */
const DELIMITER_START_RE =
  /<(?=\s{0,10}\/?\s{0,10}(?:FACTS|CONTEXT|USER_MESSAGE|SYSTEM|HISTORY|document|RUBRIC)\b)/gi;

const MAX_STRIP_PASSES = 8;

/**
 * Remove every delimiter tag from untrusted text. Removing one tag can join its neighbours into a new
 * one ("<</CONTEXT>/CONTEXT>" -> "</CONTEXT>"), so passes repeat until nothing changes (bounded), and
 * any "<" that could still open a delimiter is then replaced, so no tag survives however deep the
 * nesting. Every regex uses bounded quantifiers, and each pass only shortens the text: linear overall.
 */
export function stripPromptDelimiters(text: string): string {
  let out = text;
  for (let i = 0; i < MAX_STRIP_PASSES; i++) {
    const next = out.replace(PROMPT_DELIMITER_RE, " ");
    if (next === out) break;
    out = next;
  }
  out = out.replace(DELIMITER_START_RE, " ");
  // Escaping one "<" can expose the "<" before it ("<<  /CONTEXT"): if any delimiter start is still
  // there after the passes, every "<" in this untrusted text becomes a look-alike, so none can open a tag.
  DELIMITER_START_RE.lastIndex = 0;
  if (DELIMITER_START_RE.test(out)) out = out.replace(/</g, "‹");
  DELIMITER_START_RE.lastIndex = 0;
  return out;
}

/**
 * JSON for a prompt block: angle brackets are escaped as \u003c / \u003e, so no string value inside the
 * JSON can form a tag at all (the model still reads the characters as JSON escapes).
 */
export function safeJsonForPrompt(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e");
}

/**
 * The only dossier facts the live chat model sees. Birth date, citizenship and residence are NOT sent:
 * age, nationality and residence rules are answered by the deterministic rule engine, never by the
 * model, so the model only learns whether those fields are filled in. See docs/agent-skills.md.
 */
export function summarizeDossierForChat(dossier: Dossier): Record<string, unknown> {
  return {
    hasBirthDate: Boolean(dossier.birthDate),
    hasCitizenship: Boolean(dossier.citizenship),
    level: dossier.plan?.level ?? null,
    studyLocation: dossier.plan?.studyLocation ?? null,
    priorDegree: dossier.degree?.level ?? null,
    gpa: dossier.degree?.gpa?.value ?? null,
    tests: (dossier.tests ?? []).map((t) => `${t.test} ${t.score}`),
    workPeriodsCount: dossier.work?.length ?? 0,
  };
}
