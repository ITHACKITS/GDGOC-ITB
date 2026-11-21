import type { Dossier, Rule, Scheme } from "@/lib/data/schemas";
import { fnv1a32 } from "@/lib/data/stamp";

export type QuestionKind =
  | "select"
  | "date"
  | "gpa"
  | "tests"
  | "work"
  | "yes_no_flag"
  | "documents"
  | "commitment";

export type QuestionSection =
  | "variant"
  | "identity"
  | "academic"
  | "tests"
  | "experience"
  | "exclusions"
  | "documents"
  | "commitments";

export interface QuestionDescriptor {
  readonly id: string;
  readonly field: string;
  readonly section: QuestionSection;
  readonly kind: QuestionKind;
  readonly label: string;
  readonly options?: readonly string[];
  readonly documentItems?: readonly { key: string; label: string }[];
  readonly ruleIds: readonly string[];
}

function addRuleField(
  map: Map<string, Set<string>>,
  field: string,
  ruleId: string,
): void {
  const set = map.get(field) ?? new Set<string>();
  set.add(ruleId);
  map.set(field, set);
}

/**
 * Derives the exact ordered question list needed by a scheme's rules per spec §0.2 item 2:
 *  (a) Variant questions (level, criterion, track, studyLocation, plannedSubmission)
 *  (b) Identity & date of birth (citizenship, residenceCountry, birthDate)
 *  (c) Academic standing (degree level, degree completion dates, GPA)
 *  (d) Language tests (and Unconditional LoA waiver flag if present)
 *  (e) Work experience (if hours_calculator present)
 *  (f) One yes/no flag per `must_not` rule
 *  (g) Document checklists
 *  (h) Commitment checkboxes (excluding noBond)
 *
 * Returns nothing outside what the scheme's rules actually read.
 */
export function inputsNeeded(
  scheme: Scheme,
  rules: readonly Rule[],
): QuestionDescriptor[] {
  const fieldsToRules = new Map<string, Set<string>>();
  const mustNotRules: Rule[] = [];
  const docRules: Rule[] = [];
  const commitmentRules: Rule[] = [];
  let needsWaiverLoA = false;
  let needsTests = false;
  let needsWork = false;
  let needsLowestBand = false;

  for (const rule of rules) {
    if (rule.schemeId !== scheme.id) continue;

    if (rule.appliesWhen) {
      addRuleField(fieldsToRules, rule.appliesWhen.field, rule.id);
      if (rule.appliesWhen.field === "flags.hasUnconditionalLoA") {
        needsWaiverLoA = true;
      }
    }

    const p = rule.params;
    switch (p.type) {
      case "enum_in":
        addRuleField(fieldsToRules, p.field, rule.id);
        for (const k of p.lookupBy ?? []) {
          addRuleField(fieldsToRules, `plan.${k}`, rule.id);
        }
        break;
      case "number_min":
        addRuleField(fieldsToRules, "degree.gpa", rule.id);
        for (const k of p.lookupBy ?? []) {
          addRuleField(fieldsToRules, `plan.${k}`, rule.id);
        }
        break;
      case "age_max_on_date":
        addRuleField(fieldsToRules, "birthDate", rule.id);
        for (const k of p.lookupBy) {
          addRuleField(fieldsToRules, `plan.${k}`, rule.id);
        }
        break;
      case "born_on_or_after":
        addRuleField(fieldsToRules, "birthDate", rule.id);
        break;
      case "test_requirement":
        needsTests = true;
        addRuleField(fieldsToRules, "tests", rule.id);
        if (p.minComponent) {
          needsLowestBand = true;
          addRuleField(fieldsToRules, "tests.lowestBand", rule.id);
        }
        for (const k of p.contextBy) {
          addRuleField(fieldsToRules, `plan.${k}`, rule.id);
        }
        break;
      case "date_valid_on":
        if (p.of === "test") {
          needsTests = true;
          addRuleField(fieldsToRules, "tests", rule.id);
        }
        if (p.anchorFrom === "plannedSubmission") {
          addRuleField(fieldsToRules, "plan.plannedSubmission", rule.id);
        }
        break;
      case "waiver_if":
        needsWaiverLoA = true;
        addRuleField(fieldsToRules, `flags.${p.when.flag}`, rule.id);
        break;
      case "must_not":
        mustNotRules.push(rule);
        addRuleField(fieldsToRules, `flags.${p.flag}`, rule.id);
        break;
      case "document_required":
        docRules.push(rule);
        for (const item of p.items) {
          addRuleField(fieldsToRules, `documentsReady.${item.key}`, rule.id);
        }
        break;
      case "commitment":
        if (!p.noBond) {
          commitmentRules.push(rule);
          addRuleField(fieldsToRules, `commitments.${p.key}`, rule.id);
        }
        break;
      case "years_since":
        addRuleField(
          fieldsToRules,
          p.field === "degreeCompletedOn" ? "degree.completedOn" : "degree.firstCompletedOn",
          rule.id,
        );
        if (p.anchorFrom === "plannedSubmission") {
          addRuleField(fieldsToRules, "plan.plannedSubmission", rule.id);
        }
        break;
      case "hours_calculator":
        needsWork = true;
        addRuleField(fieldsToRules, "work", rule.id);
        if (p.includeWindow === "afterDegree") {
          addRuleField(fieldsToRules, "degree.completedOn", rule.id);
        }
        break;
      case "manual_check":
        break;
    }
  }

  const questions: QuestionDescriptor[] = [];
  const ruleList = (field: string) => [...(fieldsToRules.get(field) ?? [])];

  // (a) Variant questions
  if (fieldsToRules.has("plan.level")) {
    questions.push({
      id: "q-plan-level",
      field: "plan.level",
      section: "variant",
      kind: "select",
      label: "Target degree level",
      options: ["S2", "S3"],
      ruleIds: ruleList("plan.level"),
    });
  }
  if (fieldsToRules.has("plan.criterion")) {
    questions.push({
      id: "q-plan-criterion",
      field: "plan.criterion",
      section: "variant",
      kind: "select",
      label: "Scholarship criterion",
      options: scheme.criteria ?? [],
      ruleIds: ruleList("plan.criterion"),
    });
  }
  if (fieldsToRules.has("plan.track")) {
    questions.push({
      id: "q-plan-track",
      field: "plan.track",
      section: "variant",
      kind: "select",
      label: "Application track",
      options: scheme.criteria ?? [],
      ruleIds: ruleList("plan.track"),
    });
  }
  if (fieldsToRules.has("plan.studyLocation")) {
    questions.push({
      id: "q-plan-study-location",
      field: "plan.studyLocation",
      section: "variant",
      kind: "select",
      label: "Study location",
      options: ["domestic", "overseas"],
      ruleIds: ruleList("plan.studyLocation"),
    });
  }
  if (fieldsToRules.has("plan.plannedSubmission")) {
    questions.push({
      id: "q-plan-planned-submission",
      field: "plan.plannedSubmission",
      section: "variant",
      kind: "date",
      label: "Planned application submission date",
      ruleIds: ruleList("plan.plannedSubmission"),
    });
  }

  // (b) Identity & date of birth
  if (fieldsToRules.has("citizenship")) {
    questions.push({
      id: "q-citizenship",
      field: "citizenship",
      section: "identity",
      kind: "select",
      label: "Citizenship",
      options: ["ID", "OTHER"],
      ruleIds: ruleList("citizenship"),
    });
  }
  if (fieldsToRules.has("residenceCountry")) {
    questions.push({
      id: "q-residence-country",
      field: "residenceCountry",
      section: "identity",
      kind: "select",
      label: "Country of residence",
      options: ["ID", "OTHER"],
      ruleIds: ruleList("residenceCountry"),
    });
  }
  if (fieldsToRules.has("birthDate")) {
    questions.push({
      id: "q-birth-date",
      field: "birthDate",
      section: "identity",
      kind: "date",
      label: "Date of birth",
      ruleIds: ruleList("birthDate"),
    });
  }

  // (c) Academic standing & GPA
  if (fieldsToRules.has("degree.level")) {
    questions.push({
      id: "q-degree-level",
      field: "degree.level",
      section: "academic",
      kind: "select",
      label: "Highest completed degree",
      options: ["D4", "S1", "S2", "S3", "OTHER"],
      ruleIds: ruleList("degree.level"),
    });
  }
  if (fieldsToRules.has("degree.completedOn")) {
    questions.push({
      id: "q-degree-completed-on",
      field: "degree.completedOn",
      section: "academic",
      kind: "date",
      label: "Degree completion date",
      ruleIds: ruleList("degree.completedOn"),
    });
  }
  if (fieldsToRules.has("degree.firstCompletedOn")) {
    questions.push({
      id: "q-first-degree-completed-on",
      field: "degree.firstCompletedOn",
      section: "academic",
      kind: "date",
      label: "First academic degree completion date",
      ruleIds: ruleList("degree.firstCompletedOn"),
    });
  }
  if (fieldsToRules.has("degree.gpa")) {
    questions.push({
      id: "q-degree-gpa",
      field: "degree.gpa",
      section: "academic",
      kind: "gpa",
      label: "Grade point average (GPA / IPK)",
      ruleIds: ruleList("degree.gpa"),
    });
  }

  // (d) Tests & waiver
  if (needsWaiverLoA) {
    questions.push({
      id: "q-flag-has-unconditional-loa",
      field: "flags.hasUnconditionalLoA",
      section: "tests",
      kind: "yes_no_flag",
      label: "Do you hold an Unconditional Letter of Acceptance?",
      ruleIds: ruleList("flags.hasUnconditionalLoA"),
    });
  }
  if (needsTests) {
    questions.push({
      id: "q-tests",
      field: "tests",
      section: "tests",
      kind: "tests",
      label: needsLowestBand
        ? "Language test results (including lowest individual band)"
        : "Language test results",
      ruleIds: ruleList("tests"),
    });
  }

  // (e) Work experience
  if (needsWork) {
    questions.push({
      id: "q-work",
      field: "work",
      section: "experience",
      kind: "work",
      label: "Work experience periods",
      ruleIds: ruleList("work"),
    });
  }

  // (f) One yes/no flag per must_not rule
  for (const r of mustNotRules) {
    if (r.params.type !== "must_not") continue;
    questions.push({
      id: `q-flag-${r.params.flag}`,
      field: `flags.${r.params.flag}`,
      section: "exclusions",
      kind: "yes_no_flag",
      label: r.params.question,
      ruleIds: [r.id],
    });
  }

  // (g) Document checklists
  for (const r of docRules) {
    if (r.params.type !== "document_required") continue;
    questions.push({
      id: `q-docs-${r.id}`,
      field: `documentsReady.${r.id}`,
      section: "documents",
      kind: "documents",
      label: r.statement,
      documentItems: r.params.items,
      ruleIds: [r.id],
    });
  }

  // (h) Commitment checkboxes
  for (const r of commitmentRules) {
    if (r.params.type !== "commitment") continue;
    questions.push({
      id: `q-commit-${r.params.key}`,
      field: `commitments.${r.params.key}`,
      section: "commitments",
      kind: "commitment",
      label: r.statement,
      ruleIds: [r.id],
    });
  }

  return questions;
}

function stableSerialize(value: unknown): string {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableSerialize).join(",") + "]";
  const obj = value as Record<string, unknown>;
  return (
    "{" +
    Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stableSerialize(obj[k])}`)
      .join(",") +
    "}"
  );
}

/**
 * Computes a deterministic fingerprint of ONLY the dossier fields read by `scheme`'s rules.
 * Used to detect when a saved check is out of date (§0.2 item 5).
 */
export function dossierInputFingerprint(
  scheme: Scheme,
  rules: readonly Rule[],
  dossier: Dossier,
): string {
  const qs = inputsNeeded(scheme, rules);
  const relevant: Record<string, unknown> = {};

  for (const q of qs) {
    if (q.kind === "documents" && q.documentItems) {
      for (const item of q.documentItems) {
        relevant[`documentsReady.${item.key}`] = dossier.documentsReady?.[item.key];
      }
      continue;
    }
    if (q.field === "tests") {
      relevant.tests = [...(dossier.tests ?? [])]
        .map((t) => ({
          test: t.test,
          score: t.score,
          scale: t.scale ?? null,
          lowestBand: t.lowestBand ?? null,
          takenOn: t.takenOn ?? null,
          issuedOn: t.issuedOn ?? null,
        }))
        .sort((a, b) => stableSerialize(a).localeCompare(stableSerialize(b)));
      continue;
    }
    if (q.field === "work") {
      relevant.work = [...(dossier.work ?? [])].sort((a, b) =>
        a.start !== b.start ? a.start.localeCompare(b.start) : a.end.localeCompare(b.end),
      );
      continue;
    }
    const parts = q.field.split(".");
    let cur: unknown = dossier;
    for (const part of parts) {
      cur =
        cur && typeof cur === "object"
          ? (cur as Record<string, unknown>)[part]
          : undefined;
    }
    relevant[q.field] = cur;
  }

  const serialized = stableSerialize(relevant);
  const h1 = fnv1a32(serialized).toString(16).padStart(8, "0");
  const h2 = fnv1a32(serialized + "::v1").toString(16).padStart(8, "0");
  return `${h1}${h2}`;
}

export function isCheckOutOfDate(
  check: { schemeId: string; inputFingerprint?: string },
  scheme: Scheme,
  rules: readonly Rule[],
  dossier: Dossier,
): boolean {
  if (check.schemeId !== scheme.id) return true;
  if (!check.inputFingerprint) return false;
  return check.inputFingerprint !== dossierInputFingerprint(scheme, rules, dossier);
}
