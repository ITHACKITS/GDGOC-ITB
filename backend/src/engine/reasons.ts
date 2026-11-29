import type { Rule, Status, Verdict } from "@/lib/data/schemas";

export const ALL_REASON_CODES = [
  "AGE_WITHIN_MAX",
  "AGE_ABOVE_MAX",
  "BORN_ON_OR_AFTER_CUTOFF",
  "BORN_BEFORE_CUTOFF",
  "GPA_AT_OR_ABOVE_MIN",
  "GPA_BELOW_MIN",
  "SCALE_UNSUPPORTED",
  "SCALE_AMBIGUOUS",
  "TEST_SCORE_MET",
  "SCORE_BELOW_MIN",
  "COMPONENT_BELOW_MIN",
  "TEST_NOT_ACCEPTED",
  "TEST_DATE_VALID",
  "TEST_EXPIRED",
  "DEPENDS_ON_SCORE",
  "WAIVER_ACTIVE",
  "WAIVER_NOT_ACTIVE",
  "WAIVER_UNKNOWN",
  "WAIVED_BY_hasUnconditionalLoA",
  "VALUE_ALLOWED",
  "VALUE_NOT_ALLOWED",
  "EXCLUSION_CLEAR",
  "EXCLUSION_TRIGGERED",
  "DOCUMENTS_READY",
  "DOCUMENTS_PARTIAL",
  "DOCUMENTS_MISSING",
  "COMMITMENT_AFFIRMED",
  "COMMITMENT_DECLINED",
  "NO_SERVICE_BOND",
  "MANUAL_REVIEW",
  "DEGREE_BEFORE_CUTOFF",
  "DEGREE_AFTER_CUTOFF",
  "YEARS_WITHIN_RANGE",
  "YEARS_BELOW_MIN",
  "YEARS_ABOVE_MAX",
  "HOURS_AND_SPAN_MET",
  "HOURS_BELOW_MIN",
  "SPAN_BELOW_MIN",
  "INPUT_MISSING",
  "DONT_KNOW",
  "INPUT_INVALID",
  "RULE_NOT_APPLICABLE",
  "NOT_ENCODED_FOR_CRITERION",
] as const;

export type ReasonCode = (typeof ALL_REASON_CODES)[number];

export const VERDICT_STATUS_LABELS: Record<Status, string> = {
  met: "Met",
  partly: "Partly met",
  not_met: "Missing",
  unknown: "Unknown",
  not_applicable: "N/A",
};

const FIELD_DISPLAY_NAMES: Record<string, string> = {
  birthDate: "date of birth",
  citizenship: "citizenship",
  residenceCountry: "country of residence",
  "plan.level": "target degree level",
  "plan.studyLocation": "study location",
  "plan.criterion": "criterion",
  "plan.track": "track",
  "plan.plannedSubmission": "planned submission date",
  "degree.level": "prior degree level",
  "degree.completedOn": "degree completion date",
  "degree.firstCompletedOn": "first degree completion date",
  "degree.gpa": "GPA",
  gpa: "GPA",
  tests: "language test",
  "tests.takenOn": "language test date",
  "tests.issuedOn": "language certificate issue date",
  "tests.lowestBand": "lowest test band score",
  work: "work experience periods",
  "flags.hasUnconditionalLoA": "Unconditional Letter of Acceptance status",
  "documentsReady.cv": "CV",
  "documentsReady.transcript": "academic transcript",
  "documentsReady.transcripts": "academic transcripts",
  "documentsReady.diploma": "degree certificate",
  "documentsReady.diploma_or_skl": "degree certificate",
  "documentsReady.lor": "reference letters",
  "documentsReady.recommendations": "reference letters",
  "documentsReady.referee_1": "first referee details",
  "documentsReady.referee_2": "second referee details",
  "documentsReady.ref_letter_1": "first reference letter",
  "documentsReady.ref_letter_2": "second reference letter",
  "documentsReady.ref_letter_3": "third reference letter",
  "documentsReady.referee_report_1": "first referee report",
  "documentsReady.referee_report_2": "second referee report",
  "documentsReady.essay": "personal statement",
  "documentsReady.commitment_essay": "personal statement",
  "documentsReady.passport": "passport",
  "documentsReady.ktp": "national ID (KTP)",
  "documentsReady.loa": "Letter of Acceptance (LoA)",
  "documentsReady.unconditional_uk_offer": "unconditional UK university offer",
  "documentsReady.researchProposal": "research proposal",
  "documentsReady.research_plan": "research proposal",
  "documentsReady.application_form": "application form",
  "documentsReady.language_certificate": "language test certificate",
  "documentsReady.health_certificate": "health certificate",
  "documentsReady.course_choice_1": "first course choice",
  "documentsReady.course_choice_2": "second course choice",
  "documentsReady.course_choice_3": "third course choice",
};

export function humanizeInputField(field: string): string {
  if (field in FIELD_DISPLAY_NAMES) return FIELD_DISPLAY_NAMES[field];
  if (field.startsWith("flags.")) return "status declaration";
  if (field.startsWith("documentsReady.")) return "document readiness";
  if (field.startsWith("commitments.")) return "return commitment";
  return field.replace(/[._]/g, " ");
}

function str(val: unknown, fallback = "not provided"): string {
  if (val === undefined || val === null || val === "") return fallback;
  return String(val);
}

type ReasonFormatter = (v: Verdict, rule?: Rule) => string;

export const REASON_TEMPLATES: Record<ReasonCode, ReasonFormatter> = {
  AGE_WITHIN_MAX: (v) =>
    `You entered ${str(v.inputsUsed.birthDate)}, age ${str(v.inputsUsed.age)} on ${str(v.referenceDate)}. Limit: ${str(v.inputsUsed.maxAge)}.`,
  AGE_ABOVE_MAX: (v) =>
    `You entered ${str(v.inputsUsed.birthDate)}, age ${str(v.inputsUsed.age)} on ${str(v.referenceDate)}. Limit: ${str(v.inputsUsed.maxAge)}.`,
  BORN_ON_OR_AFTER_CUTOFF: (v) =>
    `You entered ${str(v.inputsUsed.birthDate)}. Cutoff: born on or after ${str(v.inputsUsed.cutoffDate ?? v.referenceDate)}.`,
  BORN_BEFORE_CUTOFF: (v) =>
    `You entered ${str(v.inputsUsed.birthDate)}, which is before the cutoff ${str(v.inputsUsed.cutoffDate ?? v.referenceDate)}.`,
  GPA_AT_OR_ABOVE_MIN: (v) =>
    `You entered GPA ${str(v.inputsUsed.gpaValue)} on the ${str(v.inputsUsed.gpaScale)} scale. Minimum: ${str(v.inputsUsed.minGpa)}.`,
  GPA_BELOW_MIN: (v) =>
    `You entered GPA ${str(v.inputsUsed.gpaValue)} on the ${str(v.inputsUsed.gpaScale)} scale. Minimum: ${str(v.inputsUsed.minGpa)}.`,
  SCALE_UNSUPPORTED: (v) =>
    `You entered GPA ${str(v.inputsUsed.gpaValue)} on the ${str(v.inputsUsed.gpaScale)} scale, which differs from the ${str(v.inputsUsed.requiredScale)} scale and has no provider conversion table.`,
  SCALE_AMBIGUOUS: (v) =>
    `The score ${str(v.inputsUsed.score)} for ${str(v.inputsUsed.test)} matches more than one scale; specify the score scale.`,
  TEST_SCORE_MET: (v) =>
    `You entered ${str(v.inputsUsed.test)} ${str(v.inputsUsed.score)}, meeting the minimum ${str(v.inputsUsed.minimum)}.`,
  SCORE_BELOW_MIN: (v) =>
    `You entered ${str(v.inputsUsed.test)} ${str(v.inputsUsed.score)}. Minimum required: ${str(v.inputsUsed.minimum)}.`,
  COMPONENT_BELOW_MIN: (v) =>
    `Your ${str(v.inputsUsed.test)} lowest band is ${str(v.inputsUsed.lowestBand)}. Minimum per band: ${str(v.inputsUsed.minComponent)}.`,
  TEST_NOT_ACCEPTED: (v) =>
    `Entered test (${str(v.inputsUsed.enteredTests)}) is not on this stamp's accepted test list.`,
  TEST_DATE_VALID: (v) => {
    const label = v.inputsUsed.dateField === "issuedOn" ? "issued" : "taken";
    return `Your ${str(v.inputsUsed.test)} (${label} ${str(v.inputsUsed.testDate)}) is within the validity window for ${str(v.referenceDate ?? v.inputsUsed.floor)}.`;
  },
  TEST_EXPIRED: (v) => {
    const label = v.inputsUsed.dateField === "issuedOn" ? "issued" : "taken";
    if (v.inputsUsed.floor) {
      return `Your ${str(v.inputsUsed.test)} (${label} ${str(v.inputsUsed.testDate)}) is earlier than the cutoff ${str(v.inputsUsed.floor)}.`;
    }
    const windowYears = v.inputsUsed.windowYears ?? 2;
    return `Your ${str(v.inputsUsed.test)} (${label} ${str(v.inputsUsed.testDate)}) is older than ${windowYears} years on ${str(v.referenceDate)}.`;
  },
  DEPENDS_ON_SCORE: () =>
    "Validity cannot be checked until an entered language test meets the minimum score.",
  WAIVER_ACTIVE: () =>
    "You declared an Unconditional Letter of Acceptance, which waives the language certificate checks.",
  WAIVER_NOT_ACTIVE: () =>
    "No Unconditional Letter of Acceptance waiver is active for this check.",
  WAIVER_UNKNOWN: () =>
    "You answered I do not know for the Unconditional Letter of Acceptance waiver, so this test check stays Unknown.",
  WAIVED_BY_hasUnconditionalLoA: () =>
    "Waived because you declared an Unconditional Letter of Acceptance.",
  VALUE_ALLOWED: (v) =>
    `You entered ${str(v.inputsUsed.value)}, which matches the requirement.`,
  VALUE_NOT_ALLOWED: (v) =>
    `You entered ${str(v.inputsUsed.value)}, which does not match the accepted values (${str(v.inputsUsed.allowed)}).`,
  EXCLUSION_CLEAR: () => "You answered No to this exclusion condition.",
  EXCLUSION_TRIGGERED: () => "You answered Yes to this exclusion condition.",
  DOCUMENTS_READY: (v) =>
    `All ${str(v.inputsUsed.readyCount)} of ${str(v.inputsUsed.totalCount)} listed documents are marked ready.`,
  DOCUMENTS_PARTIAL: (v) =>
    `Partly met: ${str(v.inputsUsed.readyCount)} of ${str(v.inputsUsed.totalCount)} documents ready.`,
  DOCUMENTS_MISSING: (v) =>
    `0 of ${str(v.inputsUsed.totalCount)} listed documents are marked ready.`,
  COMMITMENT_AFFIRMED: () => "You confirmed this post-study commitment.",
  COMMITMENT_DECLINED: () => "You indicated you cannot accept this post-study commitment.",
  NO_SERVICE_BOND: () => "No service bond applies to this programme.",
  MANUAL_REVIEW: (_v, rule) =>
    rule?.params.type === "manual_check"
      ? rule.params.prompt
      : "Requires a manual check against the official provider guidelines.",
  DEGREE_BEFORE_CUTOFF: (v) =>
    `Degree completed on ${str(v.inputsUsed.date)}, on or before cutoff ${str(v.referenceDate)}.`,
  DEGREE_AFTER_CUTOFF: (v) =>
    `Degree completed on ${str(v.inputsUsed.date)}, after cutoff ${str(v.referenceDate)}.`,
  YEARS_WITHIN_RANGE: (v) =>
    `${str(v.inputsUsed.years)} completed years between ${str(v.inputsUsed.date)} and ${str(v.referenceDate)}.`,
  YEARS_BELOW_MIN: (v) =>
    `${str(v.inputsUsed.years)} completed years between ${str(v.inputsUsed.date)} and ${str(v.referenceDate)}. Minimum: ${str(v.inputsUsed.minYears)} years.`,
  YEARS_ABOVE_MAX: (v) =>
    `More than ${str(v.inputsUsed.maxYears)} years between ${str(v.inputsUsed.date)} and ${str(v.referenceDate)} (${str(v.inputsUsed.years)} full years elapsed). Maximum: ${str(v.inputsUsed.maxYears)} years.`,
  HOURS_AND_SPAN_MET: (v) => {
    const excluded = Number(v.inputsUsed.excludedBeforeDegreeHours ?? 0);
    const exclNote =
      excluded > 0 ? ` (${excluded.toLocaleString("en-US")} hours before degree completion excluded)` : "";
    return `${Number(v.inputsUsed.totalHours).toLocaleString("en-US")} hours counted across ${str(v.inputsUsed.spanMonths)} months${exclNote}.`;
  },
  HOURS_BELOW_MIN: (v) =>
    `${Number(v.inputsUsed.totalHours).toLocaleString("en-US")} hours counted; shortfall of ${Number(v.inputsUsed.shortfallHours).toLocaleString("en-US")} hours toward the ${Number(v.inputsUsed.minHours).toLocaleString("en-US")}-hour minimum.`,
  SPAN_BELOW_MIN: (v) =>
    `${Number(v.inputsUsed.totalHours).toLocaleString("en-US")} hours counted, but the calendar span is ${str(v.inputsUsed.spanMonths)} months (minimum: ${str(v.inputsUsed.minSpanMonths)} months).`,
  INPUT_MISSING: (v) => {
    const needed = Array.from(new Set(v.inputsNeeded?.map(humanizeInputField) ?? []));
    if (needed.length === 0) return "Needs: more information from your dossier.";
    return `Needs: ${needed.join(", ")}.`;
  },
  DONT_KNOW: () => "You answered I do not know.",
  INPUT_INVALID: (v) =>
    typeof v.inputsUsed.errorDetail === "string"
      ? v.inputsUsed.errorDetail
      : "An entered value is outside the accepted format or scale.",
  RULE_NOT_APPLICABLE: () => "Does not apply to the selected option or criterion.",
  NOT_ENCODED_FOR_CRITERION: () =>
    "Not checked by Overseas for this criterion. See the official page.",
};

export function hasReasonTemplate(code: string): code is ReasonCode {
  return code in REASON_TEMPLATES;
}

/**
 * Deterministic single-line reason shown under each verdict row (spec §0.2 item 3).
 * Never calls a model; never uses forbidden words (D-7).
 */
export function formatReasonLine(verdict: Verdict, rule?: Rule): string {
  const formatter = hasReasonTemplate(verdict.reasonCode)
    ? REASON_TEMPLATES[verdict.reasonCode]
    : undefined;
  if (formatter) return formatter(verdict, rule);
  return `Status: ${VERDICT_STATUS_LABELS[verdict.status]}.`;
}

/**
 * Deterministic one-sentence Explain summary ("In short: ...") per spec §0.2 item 12.
 */
export function formatExplainSummary(verdict: Verdict, rule?: Rule): string {
  const label = VERDICT_STATUS_LABELS[verdict.status];
  const reason = formatReasonLine(verdict, rule);
  if (reason.startsWith(`${label}:`) || reason.startsWith(`${label}.`)) {
    return reason;
  }
  return `${label}: ${reason}`;
}
