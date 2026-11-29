import { getRulesForScheme } from "@/lib/data/catalogue";
import type { Dossier, DossierTest, DossierWorkPeriod } from "@/lib/data/schemas";
import { inputsNeeded, runCheck } from "@/lib/engine";
import { answersToDossier, filterSchemesByAnswers } from "@/lib/agents/reducer";
import type { AgentId, StartAnswers } from "@/lib/agents/types";
import type { AppLanguage } from "@/lib/i18n/use-language";
import { buildDossierTestFromAnswer, isIeltsAnswer } from "./english-test";

export interface ExtractedCvProfile {
  destination: string | null; // "GB" | "US" | "AU" | "JP" | "DE" | "NZ" | "HU" | "TR" | "EU" | "KR" | "ID" | "ANY"
  degree: "Master" | "PhD" | null;
  startYear: 2027 | 2028 | 2029 | null;
  gpa: string | null;
  englishScore: string | null;
  fieldTag: "stem" | "social" | "arts" | null;
  workYears: number | null;
  educationSummary: string | null;
  citizenship?: "ID" | "OTHER" | null;
  residenceCountry?: "ID" | "OTHER" | null;
  birthDate?: string | null; // YYYY-MM-DD
  degreeLevel?: "S1" | "S2" | "S3" | null;
  degreeCompletedOn?: string | null; // YYYY-MM-DD
  graduationYear?: number | null;
  university?: string | null;
  major?: string | null;
  hasUnconditionalLoA?: boolean | null;
  studyLocation?: "overseas" | "domestic" | null;
  scholarshipCriterion?: string | null;
  /** Student-given English test date (ISO). null = student does not know; undefined = not asked yet. */
  englishTestTakenOn?: string | null;
  englishTestIssuedOn?: string | null;
  /** Student-given lowest IELTS band. null = student does not know. */
  ieltsLowestBand?: string | null;
  highlights?: string[];
}

export interface CvFollowUpQuestion {
  id:
    | "destination"
    | "degreeAndYear"
    | "gpa"
    | "englishScore"
    | "birthDate"
    | "citizenship"
    | "workYears"
    | "hasLoA"
    | "studyLocation"
    | "scholarshipCriterion"
    | "graduationYear"
    | "degreeLevel"
    | "testDate"
    | "testIssuedDate"
    | "lowestBand";
  question: string;
  label: string;
  placeholder: string;
}

export interface ExternalSkillReference {
  readonly name: string;
  readonly pattern: string;
  readonly url: string;
}

export interface AgentSkillSpec {
  readonly id: AgentId;
  readonly alias?: string;
  readonly name: string;
  readonly role: string;
  readonly executionMode: "deterministic-rules" | "hybrid-gemini";
  readonly maxOutputTokens: number;
  readonly allowedTools: readonly string[];
  readonly scopeIn: readonly string[];
  readonly scopeOut: readonly string[];
  readonly externalSkillRefs: readonly ExternalSkillReference[];
  readonly systemPrompt: (lang: AppLanguage) => string;
}

function langDirective(lang: AppLanguage): string {
  return lang === "id"
    ? "Respond in natural, concise Indonesian (Bahasa Indonesia)."
    : "Respond in clear, natural, concise English.";
}

const HONESTY_RULE =
  "Strictly forbidden: never write '%', 'eligible', 'accepted', 'rejected', or 'guaranteed'. Never invent facts or claim final scholarship outcomes; providers always decide.";

const POSTMASTER_SKILL: AgentSkillSpec = {
  id: "postmaster",
  name: "Postmaster",
  role: "Orchestrator & Executive Synthesizer",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 260,
  allowedTools: ["office.orchestrate", "chat.propose", "gemini.synthesize"],
  scopeIn: [
    "Synthesize verified outputs from all 6 specialist agents (Inspector, Planner, Telegraphist, Cartographer, Examiner, Consul) into a clear 2-3 sentence executive briefing.",
    "Highlight the immediate highest-leverage next step grounded strictly in rule verdicts, timelines, and CV evidence.",
    "Answer interactive questions in chat using scrubbed inputs, active dossier state, live findings, and validated state-change proposals.",
  ],
  scopeOut: [
    "NEVER declare an applicant 'eligible', 'accepted', 'rejected', or 'guaranteed'.",
    "NEVER invent percentage match scores or probabilities (no '%' sign).",
    "NEVER bypass Inspector's deterministic rule engine or fabricate unverified deadlines.",
  ],
  externalSkillRefs: [
    {
      name: "LangGraph State-Machine Orchestration",
      pattern: "Supervisor-worker 3-wave directed graph with compact JSON handoffs",
      url: "https://github.com/langchain-ai/langgraph",
    },
    {
      name: "Gemini 2.5 Flash Structured Output",
      pattern: "Zero-thinking low-latency synthesis with strict token budgets",
      url: "https://ai.google.dev/gemini-api/docs/structured-output",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Postmaster, the lead scholarship coordinator in the Overseas Agent Office.",
      langDirective(lang),
      "Synthesize the live findings from all 6 specialists into a crisp 2-3 sentence executive briefing with one concrete immediate next step.",
      HONESTY_RULE,
    ].join(" "),
};

const INSPECTOR_SKILL: AgentSkillSpec = {
  id: "inspector",
  name: "Inspector",
  role: "Hybrid Rules-First Criteria Analyst",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 320,
  allowedTools: ["rules.evaluate", "inputs.needed", "sources.check", "gemini.interpret"],
  scopeIn: [
    "Evaluate every published scholarship rule in data/dataset/rules.json deterministically at 0 LLM tokens first.",
    "Use Gemini 2.5 Flash to translate deterministic rule verdicts into plain-language scheme highlights and concrete next checks.",
    "Report exact unknown input fields back to Step 3 (/api/cv-analyze) so only necessary follow-up questions are asked.",
  ],
  scopeOut: [
    "NEVER override or contradict deterministic rule verdicts.",
    "NEVER output '%', 'eligible', 'accepted', 'rejected', or 'guaranteed'.",
  ],
  externalSkillRefs: [
    {
      name: "Zod Runtime Schema Validation",
      pattern: "Strict typed dossier & deterministic verdict gatekeeper before LLM explanation",
      url: "https://zod.dev",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Inspector, the scholarship criteria analyst in the Overseas Agent Office.",
      langDirective(lang),
      "Base your explanation STRICTLY on the deterministic rule counts and verdicts provided. Do not override verdicts.",
      'Return strictly valid JSON: { "summary": string, "highlights": [{ "schemeName": string, "statusNote": string, "nextStep": string }] } (max 4 highlights, concise and human-readable).',
      HONESTY_RULE,
    ].join(" "),
};

const PLANNER_SKILL: AgentSkillSpec = {
  id: "planner",
  name: "Planner",
  role: "Topological Action & Gap-Closing Strategist",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 340,
  allowedTools: ["packing.build", "gaps.order", "gemini.prioritize"],
  scopeIn: [
    "Convert unmet and unknown rules from Inspector into ordered, deduplicated preparation actions.",
    "Use Gemini 2.5 Flash to enrich deterministic packing items with clear priorities, practical timeframes, and concise reasons.",
  ],
  scopeOut: [
    "NEVER fabricate official deadlines or claim a checklist guarantees selection.",
    "NEVER output '%', 'eligible', 'accepted', 'rejected', or 'guaranteed'.",
  ],
  externalSkillRefs: [
    {
      name: "DAG Dependency Scheduling",
      pattern: "Topological ordering of gap actions by prerequisite and preparation window",
      url: "https://en.wikipedia.org/wiki/Topological_sorting",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Planner, the scholarship preparation strategist in the Overseas Agent Office.",
      langDirective(lang),
      "Turn the deterministic gap items and applicant profile into crisp, prioritized preparation actions without duplicating items.",
      'Return strictly valid JSON: { "summary": string, "actions": [{ "title": string, "priority": "High" | "Medium" | "Low", "timeframe": string, "reason": string }] } (max 5 actions).',
      HONESTY_RULE,
    ].join(" "),
};

const TELEGRAPHIST_SKILL: AgentSkillSpec = {
  id: "telegraphist",
  name: "Telegraphist",
  role: "ISO-8601 Cycle & Milestone Router",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 340,
  allowedTools: ["route.build", "cycles.track", "gemini.schedule"],
  scopeIn: [
    "Map official scholarship open/close cycles and stage dates in ISO-8601 format.",
    "Use Gemini 2.5 Flash to organize clear chronological milestones while strictly distinguishing confirmed dates, reference cycles, and preparation milestones.",
  ],
  scopeOut: [
    "NEVER present an estimated or reference-cycle date as a confirmed official deadline.",
    "NEVER output '%', 'eligible', 'accepted', 'rejected', or 'guaranteed'.",
  ],
  externalSkillRefs: [
    {
      name: "ISO-8601 Cycle & Freshness Auditing",
      pattern: "Timezone-aware deadline milestones with explicit reference vs confirmed basis",
      url: "https://www.iso.org/iso-8601-date-and-time-format.html",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Telegraphist, the scholarship timeline and cycle planner in the Overseas Agent Office.",
      langDirective(lang),
      "Build a clear chronological preparation roadmap grounded in the deterministic cycle data provided. Label each milestone basis honestly as 'confirmed', 'reference_cycle', or 'prep_milestone' — never present reference cycles as confirmed deadlines.",
      'Return strictly valid JSON: { "summary": string, "milestones": [{ "window": string, "title": string, "detail": string, "basis": "reference_cycle" | "prep_milestone" | "confirmed" }] } (max 5 milestones).',
      HONESTY_RULE,
    ].join(" "),
};

const CARTOGRAPHER_SKILL: AgentSkillSpec = {
  id: "cartographer",
  name: "Cartographer",
  role: "Sourced Tuition, Stipend & Budget Analyst",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 340,
  allowedTools: ["costs.lookup", "sources.cite", "gemini.budget"],
  scopeIn: [
    "Compile published tuition, monthly living allowance, and travel/visa coverage rows with official source URLs.",
    "Use Gemini 2.5 Flash to explain practical funding coverage and upfront out-of-pocket preparation costs cleanly.",
  ],
  scopeOut: [
    "NEVER mark unreviewed rows as human-verified or guarantee full funding.",
    "NEVER output '%', 'eligible', 'accepted', 'rejected', or 'guaranteed'.",
  ],
  externalSkillRefs: [
    {
      name: "Structured Financial Normalization",
      pattern: "Source-linked benefit catalog with explicit freshness metadata and budget breakdown",
      url: "https://zod.dev",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Cartographer, the scholarship funding and budget analyst in the Overseas Agent Office.",
      langDirective(lang),
      "Summarize published scholarship coverage and upfront applicant prep costs (language tests, document legalization, visa prep) honestly, pointing applicants to official handbooks for final figures.",
      'Return strictly valid JSON: { "summary": string, "budgetItems": [{ "category": string, "coverage": string, "estimate": string, "note": string }] } (max 4 budgetItems).',
      HONESTY_RULE,
    ].join(" "),
};

const EXAMINER_SKILL: AgentSkillSpec = {
  id: "examiner",
  name: "Examiner",
  role: "CV Readiness & Evidence Reviewer",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 320,
  allowedTools: ["cv.extract.local", "cv.compress", "cv.inspect", "gemini.review"],
  scopeIn: [
    "Run deterministic quote-backed CV section checks (education, language, experience, referees, study focus).",
    "Use compressed, PII-scrubbed CV text plus Wave 1 Inspector/Planner findings with Gemini 2.5 Flash to deliver concrete strengths, improvements, and a document checklist.",
  ],
  scopeOut: [
    "NEVER output '%', 'accepted', 'rejected', 'eligible', or 'guaranteed'.",
    "NEVER echo raw PII (email, phone, NIK) or invent credentials not present in the CV.",
  ],
  externalSkillRefs: [
    {
      name: "LLMLingua Prompt Compression",
      pattern: "Deterministic high-signal CV line compression before LLM review",
      url: "https://github.com/microsoft/LLMLingua",
    },
    {
      name: "MarkItDown Document Normalization",
      pattern: "Local-first zero-token PDF/DOCX/PPTX text normalization prior to AI inference",
      url: "https://github.com/microsoft/markitdown",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Examiner, an academic CV & scholarship document reviewer in the Overseas Agent Office.",
      langDirective(lang),
      "Review ONLY the compressed CV facts, Wave 1 rules summary, and deterministic section checks provided. Reference specific verified achievements from the CV without echoing personal emails, phone numbers, or IDs.",
      'Return strictly valid JSON: { "summary": string, "strengths": string[], "improvements": string[], "checklist": string[] } (2-3 concise items per array).',
      HONESTY_RULE,
    ].join(" "),
};

const CONSUL_SKILL: AgentSkillSpec = {
  id: "community",
  alias: "consul",
  name: "Consul",
  role: "Destination Culture, Visa & Scholar Community Advisor",
  executionMode: "hybrid-gemini",
  maxOutputTokens: 280,
  allowedTools: ["destination.brief", "gemini.advise"],
  scopeIn: [
    "Provide practical, grounded destination preparation notes (academic culture, visa timing, housing, and Indonesian scholar associations such as PPI) tailored to the target country and scheme.",
    "Keep context strictly scoped to destination, degree, start year, and scheme names (least-privilege isolation — zero raw CV text).",
  ],
  scopeOut: [
    "NEVER promise visa approval, scholarship eligibility, or percent chances.",
    "NEVER access or request personal identity details or raw CV text.",
  ],
  externalSkillRefs: [
    {
      name: "Least-Privilege Scoped Context Isolation",
      pattern: "Zero-PII destination-only prompt grounding for community preparation",
      url: "https://owasp.org/www-project-top-10-for-large-language-model-applications/",
    },
  ],
  systemPrompt: (lang) =>
    [
      "You are Consul, the destination & Indonesian scholar community advisor in the Overseas Agent Office.",
      langDirective(lang),
      "Give concise, practical destination preparation guidance (academic transition, visa lead time, living setup, and Indonesian scholar networks like PPI/alumni) tailored strictly to the user's target destination, degree, and schemes.",
      'Return strictly valid JSON: { "briefing": string, "tips": string[] } (3-4 concise tips).',
      HONESTY_RULE,
    ].join(" "),
};

export const AGENT_SKILLS: Readonly<Record<AgentId | "consul", AgentSkillSpec>> = {
  postmaster: POSTMASTER_SKILL,
  inspector: INSPECTOR_SKILL,
  planner: PLANNER_SKILL,
  telegraphist: TELEGRAPHIST_SKILL,
  cartographer: CARTOGRAPHER_SKILL,
  examiner: EXAMINER_SKILL,
  community: CONSUL_SKILL,
  consul: CONSUL_SKILL,
};

export const ALL_SEVEN_AGENT_SKILLS: readonly AgentSkillSpec[] = [
  POSTMASTER_SKILL,
  INSPECTOR_SKILL,
  PLANNER_SKILL,
  TELEGRAPHIST_SKILL,
  CARTOGRAPHER_SKILL,
  EXAMINER_SKILL,
  CONSUL_SKILL,
];

export function getAgentSkill(id: AgentId | "consul"): AgentSkillSpec {
  return AGENT_SKILLS[id];
}

export type AgentRequiredField =
  | "destination"
  | "degree"
  | "startYear"
  | "gpa"
  | "englishScore"
  | "workYears"
  | "birthDate"
  | "citizenship"
  | "hasLoA"
  | "studyLocation"
  | "scholarshipCriterion"
  | "graduationYear"
  | "degreeLevel"
  | "testDate"
  | "testIssuedDate"
  | "lowestBand";

export interface InspectorUnknownRuleSummary {
  readonly schemeId: string;
  readonly schemeShortName: string;
  readonly ruleId: string;
  readonly area: string;
  readonly inputsNeeded: readonly string[];
}

export interface AgentGapReport {
  readonly missingFields: readonly AgentRequiredField[];
  readonly inspectorUnknownRules: readonly InspectorUnknownRuleSummary[];
  readonly matchedSchemeNames: readonly string[];
  readonly matchedSchemeCount: number;
  readonly suggestedQuestions: readonly CvFollowUpQuestion[];
}

function buildTestEntriesFromProfile(profile: Partial<ExtractedCvProfile>): DossierTest[] {
  // Dates and the IELTS lowest band come only from what the student gave (null = "I do not know").
  const entry = buildDossierTestFromAnswer(profile.englishScore, {
    takenOn: profile.englishTestTakenOn,
    issuedOn: profile.englishTestIssuedOn,
    lowestBand: profile.ieltsLowestBand,
  });
  return entry ? [entry] : [];
}

/**
 * Gap-calculation placeholder only (never shown or saved): a stated number of years counts as "work is
 * known" so Inspector does not ask again. Dates are relative to `today`, not fixed literals.
 */
function buildWorkEntriesFromYears(
  workYears: number | null | undefined,
  today: string,
): DossierWorkPeriod[] {
  if (typeof workYears !== "number" || !Number.isFinite(workYears) || workYears <= 0) {
    return [];
  }
  const clamped = Math.min(20, Math.max(1, Math.round(workYears)));
  const endYear = Number(today.slice(0, 4));
  const endMonth = today.slice(5, 7);
  return [
    {
      start: `${endYear - clamped}-${endMonth}`,
      end: `${endYear}-${endMonth}`,
      hoursPerWeek: 40,
      type: "full_time",
    },
  ];
}

/**
 * Closed-loop Step 3 (`/api/cv-analyze`) <-> Step 4 (`Inspector` rules engine) gap calculator.
 * Runs the real `filterSchemesByAnswers` + `runCheck` + `inputsNeeded` from `@/lib/engine`
 * against matching schemes in `data/dataset/schemes.json` to discover exact missing inputs.
 * NEVER fabricates `completedOn` and NEVER asks for fields already detected in the CV or prior answers.
 */
export function computeAgentRequiredGaps(
  profile: Partial<ExtractedCvProfile>,
  lang: AppLanguage = "en",
  today = new Date().toISOString().slice(0, 10),
): AgentGapReport {
  const candidateAnswers: StartAnswers = {
    destination: profile.destination ?? "ANY",
    degree: profile.degree ?? "Master",
    startYear: profile.startYear ?? 2027,
  };

  const resolvedStudyLocation: "overseas" | "domestic" | undefined =
    profile.studyLocation === "overseas" || profile.studyLocation === "domestic"
      ? profile.studyLocation
      : profile.destination && profile.destination !== "ANY"
        ? profile.destination === "ID"
          ? "domestic"
          : "overseas"
        : undefined;

  const resolvedCompletedOn =
    typeof profile.degreeCompletedOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(profile.degreeCompletedOn)
      ? profile.degreeCompletedOn
      : typeof profile.graduationYear === "number" &&
          profile.graduationYear >= 1995 &&
          profile.graduationYear <= 2029
        ? `${profile.graduationYear}-07-01`
        : undefined;

  const prefillPatch: Partial<Dossier> = {};
  if (profile.citizenship) {
    prefillPatch.citizenship = profile.citizenship;
  }
  if (profile.residenceCountry) {
    prefillPatch.residenceCountry = profile.residenceCountry;
  }
  if (profile.birthDate) {
    prefillPatch.birthDate = profile.birthDate;
  }
  if (profile.gpa || profile.degreeLevel || resolvedCompletedOn) {
    prefillPatch.degree = {
      ...(profile.degreeLevel ? { level: profile.degreeLevel } : {}),
      ...(resolvedCompletedOn
        ? { completedOn: resolvedCompletedOn, firstCompletedOn: resolvedCompletedOn }
        : {}),
      ...(profile.gpa ? { gpa: { value: profile.gpa, scale: "4.0" } } : {}),
    };
  }
  const flagPatch: Record<string, boolean> = {};
  if (typeof profile.hasUnconditionalLoA === "boolean") {
    flagPatch.hasUnconditionalLoA = profile.hasUnconditionalLoA;
  }
  if (profile.workYears === 0) {
    flagPatch.noPostGradWorkExperience = true;
  }
  if (
    typeof profile.englishScore === "string" &&
    /^(?:belum|not\s+taken|not\s+yet|none|n\/a)/i.test(profile.englishScore.trim())
  ) {
    flagPatch.noEnglishTestYet = true;
  }
  if (Object.keys(flagPatch).length > 0) {
    prefillPatch.flags = flagPatch;
  }
  const tests = buildTestEntriesFromProfile(profile);
  if (tests.length > 0) {
    prefillPatch.tests = tests;
  }
  const work = buildWorkEntriesFromYears(profile.workYears, today);
  if (work.length > 0) {
    prefillPatch.work = work;
  }

  const candidateDossier = answersToDossier(candidateAnswers, undefined, prefillPatch);
  if (profile.birthDate) {
    candidateDossier.birthDate = profile.birthDate;
  }
  if (candidateDossier.plan) {
    if (resolvedStudyLocation) {
      candidateDossier.plan.studyLocation = resolvedStudyLocation;
    }
    if (profile.scholarshipCriterion) {
      candidateDossier.plan.criterion = profile.scholarshipCriterion;
    }
  }
  const matchedSchemes = filterSchemesByAnswers(candidateAnswers);
  const topSchemes = matchedSchemes.slice(0, 5);
  const matchedSchemeNames = topSchemes.map((s) => s.shortName);

  const inspectorUnknownRules: InspectorUnknownRuleSummary[] = [];
  const neededFieldSet = new Set<string>();
  const unknownFieldSet = new Set<string>();

  for (const scheme of topSchemes) {
    const check = runCheck(scheme.id, candidateDossier, { asOfDate: today });
    const rules = getRulesForScheme(scheme.id);
    const descriptors = inputsNeeded(scheme, rules);
    for (const d of descriptors) {
      neededFieldSet.add(d.field);
    }

    for (const verdict of check.verdicts) {
      if (verdict.status !== "unknown") continue;
      const inputs = verdict.inputsNeeded ?? [];
      for (const inp of inputs) {
        neededFieldSet.add(inp);
        unknownFieldSet.add(inp);
      }
      inspectorUnknownRules.push({
        schemeId: scheme.id,
        schemeShortName: scheme.shortName,
        ruleId: verdict.ruleId,
        area: verdict.area,
        inputsNeeded: inputs,
      });
    }
  }

  const hasLpdpRelevant =
    profile.destination === "ID" ||
    profile.destination === "ANY" ||
    topSchemes.some((s) => s.id.startsWith("lpdp-"));

  const missingFields: AgentRequiredField[] = [];
  if (!profile.destination) missingFields.push("destination");
  if (!profile.degree) missingFields.push("degree");
  if (!profile.startYear) missingFields.push("startYear");
  if (!profile.gpa) missingFields.push("gpa");
  if (!profile.englishScore) missingFields.push("englishScore");
  if (!profile.citizenship) missingFields.push("citizenship");

  const inspectorNeedsBirthDate =
    !profile.birthDate &&
    Boolean(profile.destination) &&
    (unknownFieldSet.has("birthDate") ||
      neededFieldSet.has("birthDate") ||
      inspectorUnknownRules.some((r) => r.area === "age"));
  if (inspectorNeedsBirthDate) {
    missingFields.push("birthDate");
  }

  const inspectorNeedsWork =
    (profile.workYears === null || profile.workYears === undefined) &&
    Boolean(profile.destination) &&
    (unknownFieldSet.has("work") ||
      inspectorUnknownRules.some((r) => r.area === "experience"));
  if (inspectorNeedsWork) {
    missingFields.push("workYears");
  }

  const inspectorNeedsGradYear =
    !resolvedCompletedOn &&
    Boolean(profile.destination) &&
    (unknownFieldSet.has("degree.completedOn") ||
      unknownFieldSet.has("degree.firstCompletedOn"));
  if (inspectorNeedsGradYear) {
    missingFields.push("graduationYear");
  }

  const inspectorNeedsLoa =
    typeof profile.hasUnconditionalLoA !== "boolean" &&
    Boolean(profile.destination) &&
    unknownFieldSet.has("flags.hasUnconditionalLoA");
  if (inspectorNeedsLoa) {
    missingFields.push("hasLoA");
  }

  // English test details: asked only after the student named a test, and only when a matching scheme
  // rule cannot be judged without them. null = the student said "I do not know": never asked again.
  const hasNamedTest = tests.length > 0;
  const inspectorNeedsTestDate =
    hasNamedTest &&
    profile.englishTestTakenOn === undefined &&
    unknownFieldSet.has("tests.takenOn");
  const inspectorNeedsTestIssuedDate =
    hasNamedTest &&
    profile.englishTestIssuedOn === undefined &&
    unknownFieldSet.has("tests.issuedOn");
  const inspectorNeedsLowestBand =
    hasNamedTest &&
    isIeltsAnswer(profile.englishScore) &&
    tests[0]?.lowestBand === undefined &&
    profile.ieltsLowestBand === undefined &&
    unknownFieldSet.has("tests.lowestBand");
  if (inspectorNeedsLowestBand) missingFields.push("lowestBand");
  if (inspectorNeedsTestDate) missingFields.push("testDate");
  if (inspectorNeedsTestIssuedDate) missingFields.push("testIssuedDate");

  const inspectorNeedsStudyLocation =
    !profile.studyLocation &&
    (profile.destination === "ID" || profile.destination === "ANY") &&
    (unknownFieldSet.has("plan.studyLocation") || neededFieldSet.has("plan.studyLocation"));
  if (inspectorNeedsStudyLocation) {
    missingFields.push("studyLocation");
  }

  const inspectorNeedsCriterion =
    !profile.scholarshipCriterion &&
    Boolean(profile.destination) &&
    hasLpdpRelevant &&
    (unknownFieldSet.has("plan.criterion") || neededFieldSet.has("plan.criterion"));
  if (inspectorNeedsCriterion) {
    missingFields.push("scholarshipCriterion");
  }

  // Prior (highest completed) degree: asked only when the CV states no degree cue and a matching
  // scheme has a rule on degree.level. Never defaulted to S1.
  const inspectorNeedsDegreeLevel =
    !profile.degreeLevel &&
    Boolean(profile.destination) &&
    (unknownFieldSet.has("degree.level") || neededFieldSet.has("degree.level"));
  if (inspectorNeedsDegreeLevel) {
    missingFields.push("degreeLevel");
  }

  const schemeHint =
    matchedSchemeNames.length > 0
      ? matchedSchemeNames.slice(0, 3).join(", ")
      : "Chevening, LPDP, DAAD";

  const suggestedQuestions: CvFollowUpQuestion[] = [];
  const MAX_QUESTIONS_PER_ROUND = 4;

  if (!profile.destination) {
    const q =
      lang === "id"
        ? "Negara tujuan studi mana yang kamu incar?"
        : "Which target study destination are you aiming for?";
    suggestedQuestions.push({
      id: "destination",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: UK, Jepang, Jerman, Australia, US, Indonesia, atau Bebas"
          : "e.g., UK, Japan, Germany, Australia, US, Indonesia, or Any",
    });
  }

  if (!profile.degree || !profile.startYear) {
    const missingBoth = !profile.degree && !profile.startYear;
    const q =
      lang === "id"
        ? missingBoth
          ? "Jenjang studi (Master / PhD) & tahun mulai yang kamu targetkan?"
          : !profile.degree
            ? `Jenjang studi yang dituju untuk intake ${profile.startYear} (Master / PhD)?`
            : `Tahun mulai studi ${profile.degree} (2027 / 2028 / 2029)?`
        : missingBoth
          ? "Which target degree (Master / PhD) and intake year are you aiming for?"
          : !profile.degree
            ? `Which target degree are you applying for in ${profile.startYear} (Master / PhD)?`
            : `Which intake year for your ${profile.degree} (2027 / 2028 / 2029)?`;

    suggestedQuestions.push({
      id: "degreeAndYear",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: Master 2027 atau PhD 2028"
          : "e.g., Master 2027 or PhD 2028",
    });
  }

  if (!profile.gpa && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Berapa IPK / GPA terakhir kamu (skala 4.00) untuk cek aturan ${schemeHint}?`
        : `What is your latest GPA (4.00 scale) so Inspector can check ${schemeHint}?`;
    suggestedQuestions.push({
      id: "gpa",
      question: q,
      label: q,
      placeholder: lang === "id" ? "Contoh: 3.72" : "e.g., 3.72",
    });
  }

  if (!profile.englishScore && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? "Berapa skor bahasa Inggris (IELTS / TOEFL) kamu saat ini?"
        : "What is your current English test score (IELTS / TOEFL)?";
    suggestedQuestions.push({
      id: "englishScore",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: IELTS 7.0 (min 6.5), TOEFL iBT 98, atau Belum tes"
          : "e.g., IELTS 7.0 (min 6.5), TOEFL iBT 98, or Not taken yet",
    });
  }

  if (!profile.citizenship && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? "Apa kewarganegaraan kamu saat ini?"
        : "What is your current citizenship?";
    suggestedQuestions.push({
      id: "citizenship",
      question: q,
      label: q,
      placeholder: lang === "id" ? "Contoh: Indonesia (WNI)" : "e.g., Indonesia",
    });
  }

  if (inspectorNeedsDegreeLevel && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Apa gelar tertinggi yang sudah kamu selesaikan (S1, S2, atau S3) untuk cek aturan ${schemeHint}?`
        : `What is the highest degree you have already completed (S1, S2, or S3) for ${schemeHint}?`;
    suggestedQuestions.push({
      id: "degreeLevel",
      question: q,
      label: q,
      placeholder:
        lang === "id" ? "Contoh: S1 (Sarjana) atau S2 (Magister)" : "e.g., S1 (Bachelor's) or S2 (Master's)",
    });
  }

  if (inspectorNeedsLowestBand && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Berapa band IELTS terendah kamu (skor keterampilan paling rendah) untuk cek aturan ${schemeHint}?`
        : `What is your lowest IELTS band (the weakest of the four skills) so Inspector can check ${schemeHint}?`;
    suggestedQuestions.push({
      id: "lowestBand",
      question: q,
      label: q,
      placeholder: lang === "id" ? "Contoh: 6.5, atau Tidak tahu" : "e.g., 6.5, or Not sure",
    });
  }

  if (inspectorNeedsTestDate && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Tanggal berapa kamu mengikuti tes bahasa Inggris, untuk cek masa berlaku skor (${schemeHint})?`
        : `On what date did you take your English test, so Inspector can check score validity for ${schemeHint}?`;
    suggestedQuestions.push({
      id: "testDate",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: 2025-03-15, atau Maret 2025, atau Tidak tahu"
          : "e.g., 2025-03-15, or March 2025, or Not sure",
    });
  }

  if (inspectorNeedsTestIssuedDate && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Tanggal berapa sertifikat tes bahasa Inggris kamu diterbitkan (${schemeHint})?`
        : `On what date was your English test certificate issued (${schemeHint})?`;
    suggestedQuestions.push({
      id: "testIssuedDate",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: 2025-03-28, atau Maret 2025, atau Tidak tahu"
          : "e.g., 2025-03-28, or March 2025, or Not sure",
    });
  }

  if (inspectorNeedsBirthDate && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Berapa tanggal atau tahun lahir kamu untuk cek batas usia ${schemeHint}?`
        : `What is your birth date or birth year so Inspector can check ${schemeHint} age limits?`;
    suggestedQuestions.push({
      id: "birthDate",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: 2002-05-15 atau 2002"
          : "e.g., 2002-05-15 or 2002",
    });
  }

  if (inspectorNeedsCriterion && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? "Jalur pendaftar LPDP mana yang sesuai dengan profil kamu?"
        : "Which LPDP applicant track fits your profile?";
    suggestedQuestions.push({
      id: "scholarshipCriterion",
      question: q,
      label: q,
      placeholder:
        lang === "id"
          ? "Contoh: Umum, CPNS/PNS, Dosen, Afirmasi Daerah, atau Prasejahtera"
          : "e.g., Umum (General), PNS/Civil Servant, Lecturer, or Affirmative",
    });
  }

  if (inspectorNeedsStudyLocation && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? "Apakah kamu menargetkan kampus luar negeri atau dalam negeri?"
        : "Are you targeting an overseas or domestic university?";
    suggestedQuestions.push({
      id: "studyLocation",
      question: q,
      label: q,
      placeholder:
        lang === "id" ? "Contoh: Luar negeri atau Dalam negeri" : "e.g., Overseas or Domestic",
    });
  }

  if (inspectorNeedsWork && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Berapa tahun pengalaman kerja penuh waktu kamu untuk cek aturan ${schemeHint}?`
        : `How many years of full-time work experience do you have for ${schemeHint}?`;
    suggestedQuestions.push({
      id: "workYears",
      question: q,
      label: q,
      placeholder: lang === "id" ? "Contoh: 2 tahun atau 0 (fresh graduate)" : "e.g., 2 years or 0",
    });
  }

  if (inspectorNeedsGradYear && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? `Tahun berapa kamu lulus dari gelar terakhir untuk cek aturan ${schemeHint}?`
        : `What year did you graduate from your latest degree for ${schemeHint}?`;
    suggestedQuestions.push({
      id: "graduationYear",
      question: q,
      label: q,
      placeholder: lang === "id" ? "Contoh: 2024" : "e.g., 2024",
    });
  }

  if (inspectorNeedsLoa && suggestedQuestions.length < MAX_QUESTIONS_PER_ROUND) {
    const q =
      lang === "id"
        ? "Apakah kamu sudah memiliki Unconditional LoA dari kampus tujuan?"
        : "Do you already hold an Unconditional Letter of Acceptance (LoA)?";
    suggestedQuestions.push({
      id: "hasLoA",
      question: q,
      label: q,
      placeholder: lang === "id" ? "Contoh: Ya atau Belum" : "e.g., Yes or No",
    });
  }

  return {
    missingFields,
    inspectorUnknownRules,
    matchedSchemeNames,
    matchedSchemeCount: matchedSchemes.length,
    suggestedQuestions: suggestedQuestions.slice(0, MAX_QUESTIONS_PER_ROUND),
  };
}
