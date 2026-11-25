/**
 * Pure decision logic shared by the workspace tabs (Check, To do, Timeline,
 * Costs, Documents, Community). No React, no storage: AgentDetailView calls these.
 */

/** A document's state as the student chose it; "unset" means never answered. */
export type DocChoice = "ready" | "not_yet" | "unsure" | "unset";

/** dossier.documentsReady value -> choice. true/false/null are what the rules engine reads. */
export function docChoiceFromDossier(value: boolean | null | undefined): DocChoice {
  if (value === true) return "ready";
  if (value === false) return "not_yet";
  if (value === null) return "unsure";
  return "unset";
}

export function dossierValueFromDocChoice(choice: Exclude<DocChoice, "unset">): boolean | null {
  if (choice === "ready") return true;
  if (choice === "not_yet") return false;
  return null;
}

/** Generic document keys -> the rule item keys that already cover the same document. */
export const DOC_KEY_ALIASES: Readonly<Record<string, readonly string[]>> = {
  academic_transcripts: ["transcript", "transcripts", "diploma", "diploma_or_skl"],
  study_research_plan: ["research_plan", "commitment_essay"],
  recommendation_letters: ["recommendations"],
  english_test_score: ["language_certificate"],
  passport_id: ["ktp"],
  unconditional_loa: ["unconditional_uk_offer"],
};

/** Rule items first, then the generic essentials that no rule item already covers. */
export function mergeDocumentKit<T extends { key: string }>(
  ruleItems: readonly T[],
  essentials: readonly T[],
): T[] {
  const ruleKeys = new Set(ruleItems.map((item) => item.key.toLowerCase()));
  const extra = essentials.filter((essential) => {
    const key = essential.key.toLowerCase();
    if (ruleKeys.has(key)) return false;
    return !(DOC_KEY_ALIASES[key] ?? []).some((alias) => ruleKeys.has(alias));
  });
  return [...ruleItems, ...extra];
}

/** "Find out" items repeat the open questions of the Check tab; count them instead of listing them. */
export function splitTodoItems<T extends { kind: "gap_action" | "find_out" | "verify_official" }>(
  items: readonly T[],
): { actions: T[]; openQuestionCount: number } {
  const actions = items.filter((item) => item.kind !== "find_out");
  return { actions, openQuestionCount: items.length - actions.length };
}

/** The date a cycle stage is placed at on the timeline. */
export function stageAnchorDate(stage: { start?: string; end?: string; resultsOn?: string }): string | null {
  return stage.start ?? stage.end ?? stage.resultsOn ?? null;
}

/** Only preparation milestones are steps the applicant can tick off. */
export function isUserActionMilestone(basis: "reference_cycle" | "prep_milestone" | "confirmed"): boolean {
  return basis === "prep_milestone";
}

const INTERNAL_NOTE = /\[VERIFY\]|inference|not announced|as of \d{4}-\d{2}-\d{2}/i;

/** Dataset listing notes include research notes for the team; keep only advice for students. */
export function userFacingNotes(notes: readonly string[]): string[] {
  return notes.filter((note) => !INTERNAL_NOTE.test(note)).map((note) => note.trim());
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A work period that is exactly `years` long and ends on `today`; zero years is a zero-length period. */
export function workEntryFromYears(years: number, today: string): { start: string; end: string } | null {
  if (!Number.isFinite(years) || years < 0 || !ISO_DATE.test(today)) return null;
  const [y, m, d] = today.split("-").map(Number);
  const months = Math.round(years * 12);
  const startDate = new Date(Date.UTC(y, m - 1 - months, d));
  return { start: startDate.toISOString().slice(0, 10), end: today };
}

export interface TypedTestEntry {
  test: "IELTS" | "TOEFL_IBT";
  score: string;
  scale: "0-9" | "0-120";
  takenOn: string;
}

/**
 * Parse the typed language-test control value "TEST|score|date". Scores must sit on the test's own
 * scale (IELTS 0 to 9 in half bands, TOEFL iBT 0 to 120 whole points). No band is invented.
 */
export function testEntryFromAnswer(raw: string): TypedTestEntry | null {
  const [test, scoreRaw, takenOn] = raw.split("|");
  if (!takenOn || !ISO_DATE.test(takenOn)) return null;
  const score = scoreRaw?.trim() ?? "";
  if (test === "IELTS") {
    if (!/^\d(\.[05])?$/.test(score) || Number(score) > 9) return null;
    return { test, score, scale: "0-9", takenOn };
  }
  if (test === "TOEFL_IBT") {
    if (!/^\d{1,3}$/.test(score) || Number(score) > 120) return null;
    return { test, score, scale: "0-120", takenOn };
  }
  return null;
}

/** AI outputs were written for one scholarship; hide them when another one is in focus. */
export function scopeLiveOutputs<T>(
  outputs: T | null,
  ownerSchemeId: string | undefined,
  activeSchemeId: string,
): T | null {
  if (!outputs) return null;
  if (ownerSchemeId && ownerSchemeId !== activeSchemeId) return null;
  return outputs;
}

/**
 * How many timeline steps, counted from the first, are finished: a dated step whose end is before
 * `today`, or an undated step the student ticked. Stops at the first open step, so the timeline's
 * "completed" fill is always one unbroken run from the start.
 */
export function timelineActiveStep(
  items: readonly { endDate?: string; done?: boolean }[],
  today: string,
): number {
  let step = 0;
  for (const item of items) {
    const finished = item.done === true || (item.endDate !== undefined && item.endDate < today);
    if (!finished) break;
    step += 1;
  }
  return step;
}

/** Share (0 to 1) of a horizontal timeline axis to fill: from the first dot to the last completed one. */
export function timelineProgress(activeStep: number, count: number): number {
  if (count <= 1 || activeStep <= 1) return 0;
  return (Math.min(activeStep, count) - 1) / (count - 1);
}

const MONTHS: Record<"en" | "id", readonly string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
};

/** "2026-06-30" -> "30 Jun" (EN) / "30 Jun" (ID). Non-ISO input comes back unchanged. */
export function formatDayMonth(iso: string, lang: "en" | "id"): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const month = MONTHS[lang][Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month}` : iso;
}

/** Progress of the To do list, and which task to point the student at next. */
export function todoProgress(
  tasks: readonly { id: string }[],
  doneIds: readonly string[],
): { done: number; total: number; remaining: number; nextId: string | null } {
  const doneSet = new Set(doneIds);
  const done = tasks.filter((t) => doneSet.has(t.id)).length;
  const next = tasks.find((t) => !doneSet.has(t.id));
  return { done, total: tasks.length, remaining: tasks.length - done, nextId: next ? next.id : null };
}
