import {
  DEMO_DOSSIERS,
  DEMO_DOSSIER_D1,
  createEmptyDossier,
  getCatalogue,
  getChangedSourcesForScheme,
  getDatasetMeta,
  getReferenceCycle,
  getRulesForScheme,
  getSchemeById,
  getSourceById,
  isRuleSourceChanged,
  isSchemeSourceChanged,
  type CheckResult,
  type Dossier,
  type IsoDate,
  type RouteStop,
  type Rule,
  type Scheme,
  type Verdict,
} from "@/lib/data";
import { inputsNeeded, runCheck, type QuestionDescriptor } from "@/lib/engine";
import { formatReasonLine } from "@/lib/engine/reasons";
import { buildPackingList, type PackingItem } from "@/lib/plan/packing";
import { buildPostalRoute } from "@/lib/plan/route";
import { deleteAllLocalData, loadPrefs, saveMotionMode } from "@/lib/storage/local";

export type AgentId =
  | "postmaster"
  | "inspector"
  | "planner"
  | "telegraphist"
  | "cartographer"
  | "examiner"
  | "community";

export type TabAgentId = Exclude<AgentId, "postmaster">;

export type KoiPattern = "vermilion" | "harbour" | "teal" | "gold";

export interface StartAnswers {
  destination: string;
  degree: "Master" | "PhD";
  startYear: number;
  demoDossierId?: string | null;
}

export type OfficeEvent =
  | { type: "task"; text: string; mode: "live" | "simulated" }
  | { type: "spawn"; agent: AgentId; label: string; parent: "postmaster" }
  | { type: "tool"; agent: AgentId; tool: string }
  | { type: "think"; agent: AgentId }
  | { type: "message"; from: AgentId; to: AgentId; text: string }
  | { type: "done"; agent: AgentId; ms: number; result: unknown }
  | { type: "error"; agent: AgentId; reason: string };

export type AgentStatusWord = "Waiting" | "Working" | "Done" | "Error";

export interface AgentRuntimeState {
  id: AgentId;
  status: AgentStatusWord;
  bubble: string | null;
  tool: string | null;
  reportFlying: boolean;
  ms: number | null;
  result: unknown;
  errorReason: string | null;
}

export interface OfficeState {
  mode: "live" | "simulated";
  meetingActive: boolean;
  leaderBubble: string | null;
  agents: Record<AgentId, AgentRuntimeState>;
  doneCount: number;
  firstDoneAgent: TabAgentId | null;
  unknownEventCount: number;
}

export interface CostRow {
  id: string;
  type: string;
  scope: string;
  sourceUrl: string;
  asOfDate: string;
  sourceChangedDate?: string | null;
}

export interface ExaminerSectionCheck {
  id: string;
  section: string;
  state: "Checked" | "cannot verify";
  quote: string;
}

export interface ExaminerResult {
  pageCount: number;
  wordCount: number;
  refereeCount: number;
  sections: ExaminerSectionCheck[];
  hasCv: boolean;
}

export interface SchemeCheckEntry {
  scheme: Scheme;
  check: CheckResult;
  noUnmetRule: boolean;
  sourceChangedDate: string | null;
}

export interface AgentOutputsBundle {
  summaryLine: string;
  focusSchemeId: string;
  schemeChecks: SchemeCheckEntry[];
  needsAnswerQuestions: QuestionDescriptor[];
  packingItems: PackingItem[];
  routeStops: RouteStop[];
  costRows: CostRow[];
  examiner: ExaminerResult;
  communityStatus: "Not open yet";
}

export interface PlanSnapshot {
  id: string;
  name: string;
  pattern: KoiPattern;
  createdAt: string;
  answers: StartAnswers;
  dossier: Dossier;
  focusSchemeId: string;
  agentOutputs: Record<string, unknown>;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
  sourcesAsOf: string;
  outOfDate?: boolean;
}

export type ProposalOpType =
  | "set_dossier_field"
  | "mount_stamp"
  | "remove_stamp"
  | "add_route_stop"
  | "move_route_stop"
  | "remove_route_stop";

export interface ProposalCard {
  id: string;
  op: ProposalOpType;
  targetSwarmId: string;
  beforeText: string;
  afterText: string;
  baseHash: string;
  payload: Record<string, unknown>;
}

export interface ChatTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  guardReplaced?: boolean;
  scrubbed?: boolean;
  simulated?: boolean;
  proposals?: ProposalCard[];
}

export interface PlanReviewResult {
  changed: string[];
  missing: string[];
  next: string;
  simulated: boolean;
  proposals: ProposalCard[];
  aiRecommendation?: string;
}

export const PLANS_STORAGE_KEY = "overseas.v2.plans";
export const ACTIVE_RUN_SESSION_KEY = "overseas.v2.active_run";
export const LIVE_OUTPUTS_SESSION_KEY = "overseas.v2.live_outputs";
export const MAX_SAVED_PLANS = 20;
export const DEFAULT_TODAY: IsoDate = "2026-08-28";

export const COUNTRY_OPTIONS: readonly { label: string; code: string; pattern: KoiPattern }[] = [
  { label: "Any", code: "ANY", pattern: "vermilion" },
  { label: "UK", code: "GB", pattern: "harbour" },
  { label: "US", code: "US", pattern: "vermilion" },
  { label: "Australia", code: "AU", pattern: "teal" },
  { label: "Japan", code: "JP", pattern: "vermilion" },
  { label: "Germany", code: "DE", pattern: "gold" },
  { label: "New Zealand", code: "NZ", pattern: "teal" },
  { label: "Hungary", code: "HU", pattern: "gold" },
  { label: "Türkiye", code: "TR", pattern: "vermilion" },
  { label: "Europe", code: "EU", pattern: "harbour" },
  { label: "South Korea", code: "KR", pattern: "harbour" },
  { label: "Indonesia", code: "ID", pattern: "teal" },
];

export interface AgentMeta {
  id: AgentId;
  displayName: string;
  tabLabel: string | null;
  capability: "Rules engine" | "AI assistant";
  color: KoiPattern;
  shuttered?: boolean;
}

export const AGENT_ROSTER: readonly AgentMeta[] = [
  {
    id: "postmaster",
    displayName: "Postmaster",
    tabLabel: null,
    capability: "AI assistant",
    color: "harbour",
  },
  {
    id: "inspector",
    displayName: "Inspector",
    tabLabel: "Check",
    capability: "Rules engine",
    color: "teal",
  },
  {
    id: "planner",
    displayName: "Planner",
    tabLabel: "To do",
    capability: "Rules engine",
    color: "vermilion",
  },
  {
    id: "telegraphist",
    displayName: "Telegraphist",
    tabLabel: "Timeline",
    capability: "Rules engine",
    color: "gold",
  },
  {
    id: "cartographer",
    displayName: "Cartographer",
    tabLabel: "Costs",
    capability: "Rules engine",
    color: "harbour",
  },
  {
    id: "examiner",
    displayName: "Examiner",
    tabLabel: "Documents",
    capability: "AI assistant",
    color: "vermilion",
  },
  {
    id: "community",
    displayName: "Consul",
    tabLabel: "Community",
    capability: "Rules engine",
    color: "teal",
    shuttered: true,
  },
];

export interface TabAgentMeta extends Omit<AgentMeta, "id" | "tabLabel"> {
  id: TabAgentId;
  tabLabel: string;
}

export const TAB_AGENTS: readonly TabAgentMeta[] = AGENT_ROSTER.filter(
  (a): a is TabAgentMeta => a.id !== "postmaster" && a.tabLabel !== null,
);

const KNOWN_AGENT_IDS = new Set<string>(AGENT_ROSTER.map((a) => a.id));

export function isTabAgentId(val: string): val is TabAgentId {
  return TAB_AGENTS.some((a) => a.id === val);
}

export function patternForDestination(destCode: string): KoiPattern {
  const found = COUNTRY_OPTIONS.find((c) => c.code === destCode || c.label === destCode);
  return found?.pattern ?? "vermilion";
}

export function labelForDestination(destCode: string): string {
  const found = COUNTRY_OPTIONS.find((c) => c.code === destCode || c.label === destCode);
  if (!found || found.code === "ANY") return "Abroad";
  return found.label;
}

export function formatAutoPlanName(answers: StartAnswers): string {
  const dest = labelForDestination(answers.destination);
  return `${dest} ${answers.degree} ${answers.startYear}`;
}

/* ==========================================================================
   In-Memory CV Store (UU PDP §f5: CV text NEVER enters localStorage or URL)
   ========================================================================== */

interface InMemoryCvState {
  text: string;
  wordCount: number;
  pageCount: number;
  consent: boolean;
}

let memoryCvState: InMemoryCvState = {
  text: "",
  wordCount: 0,
  pageCount: 0,
  consent: false,
};

export function getInMemoryCv(): InMemoryCvState {
  return memoryCvState;
}

export function setInMemoryCv(next: Partial<InMemoryCvState>): InMemoryCvState {
  memoryCvState = { ...memoryCvState, ...next };
  return memoryCvState;
}

export function clearInMemoryCv(): void {
  memoryCvState = {
    text: "",
    wordCount: 0,
    pageCount: 0,
    consent: memoryCvState.consent,
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Client-side PDF text extraction (my critic.md §c Screen 3 & §f5):
 * Never uploads raw file bytes. Extracts readable text from PDF streams in browser memory.
 */
export async function extractPdfTextInBrowser(
  file: File,
): Promise<{ text: string; wordCount: number; pageCount: number }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const rawLatin1 = new TextDecoder("latin1").decode(bytes);

  const pageMatches = rawLatin1.match(/\/Type\s*\/Page\b/g);
  const pageCount = Math.max(1, pageMatches ? pageMatches.length : 1);

  const chunks: string[] = [];
  // Extract parenthesized PDF text strings inside BT ... ET or Tj/TJ operators
  const tjMatches = rawLatin1.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|')/g);
  for (const m of tjMatches) {
    if (m[1]) chunks.push(unescapePdfString(m[1]));
  }
  const tjArrayMatches = rawLatin1.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const arr of tjArrayMatches) {
    const body = arr[1] ?? "";
    for (const item of body.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)) {
      if (item[1]) chunks.push(unescapePdfString(item[1]));
    }
  }

  let extracted = chunks
    .join(" ")
    .replace(/[^\x20-\x7E\u00A0-\u024F]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // If plain text file or test fixture without PDF operators, read readable UTF-8 text outside binary headers
  if (!extracted && !rawLatin1.startsWith("%PDF-")) {
    extracted = new TextDecoder("utf-8", { fatal: false }).decode(bytes).trim();
  }

  const wordCount = countWords(extracted);
  return {
    text: extracted,
    wordCount,
    pageCount,
  };
}

function unescapePdfString(s: string): string {
  return s
    .replace(/\\n/g, " ")
    .replace(/\\r/g, " ")
    .replace(/\\t/g, " ")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

/* ==========================================================================
   Pure Office Event Reducer (my critic.md §f3)
   ========================================================================== */

export function createInitialOfficeState(mode: "live" | "simulated" = "simulated"): OfficeState {
  const agents = {} as Record<AgentId, AgentRuntimeState>;
  for (const meta of AGENT_ROSTER) {
    agents[meta.id] = {
      id: meta.id,
      status: "Waiting",
      bubble: null,
      tool: null,
      reportFlying: false,
      ms: null,
      result: null,
      errorReason: null,
    };
  }
  return {
    mode,
    meetingActive: false,
    leaderBubble: null,
    agents,
    doneCount: 0,
    firstDoneAgent: null,
    unknownEventCount: 0,
  };
}

export function reduceOfficeEvent(state: OfficeState, rawEvent: unknown): OfficeState {
  if (!rawEvent || typeof rawEvent !== "object" || !("type" in rawEvent)) {
    return { ...state, unknownEventCount: state.unknownEventCount + 1 };
  }
  const event = rawEvent as OfficeEvent;

  switch (event.type) {
    case "task": {
      const mode = event.mode === "live" ? "live" : "simulated";
      const postmaster: AgentRuntimeState = {
        ...state.agents.postmaster,
        status: "Working",
        bubble: "Team, new plan.",
      };
      return {
        ...state,
        mode,
        meetingActive: true,
        leaderBubble: "Team, new plan.",
        agents: {
          ...state.agents,
          postmaster,
        },
      };
    }

    case "spawn": {
      if (!KNOWN_AGENT_IDS.has(event.agent)) {
        return { ...state, unknownEventCount: state.unknownEventCount + 1 };
      }
      const prev = state.agents[event.agent];
      return {
        ...state,
        meetingActive: false,
        agents: {
          ...state.agents,
          [event.agent]: {
            ...prev,
            status: "Working",
            bubble: "On it.",
            reportFlying: false,
          },
        },
      };
    }

    case "tool": {
      if (!KNOWN_AGENT_IDS.has(event.agent)) {
        return { ...state, unknownEventCount: state.unknownEventCount + 1 };
      }
      const prev = state.agents[event.agent];
      return {
        ...state,
        agents: {
          ...state.agents,
          [event.agent]: {
            ...prev,
            status: "Working",
            tool: String(event.tool ?? "").slice(0, 64),
          },
        },
      };
    }

    case "think": {
      if (!KNOWN_AGENT_IDS.has(event.agent)) {
        return { ...state, unknownEventCount: state.unknownEventCount + 1 };
      }
      const prev = state.agents[event.agent];
      return {
        ...state,
        agents: {
          ...state.agents,
          [event.agent]: {
            ...prev,
            status: "Working",
          },
        },
      };
    }

    case "message": {
      if (!KNOWN_AGENT_IDS.has(event.from)) {
        return { ...state, unknownEventCount: state.unknownEventCount + 1 };
      }
      const prev = state.agents[event.from];
      const clipped = String(event.text ?? "").slice(0, 200);
      return {
        ...state,
        agents: {
          ...state.agents,
          [event.from]: {
            ...prev,
            bubble: clipped,
            reportFlying: event.to === "postmaster",
          },
        },
      };
    }

    case "done": {
      if (!KNOWN_AGENT_IDS.has(event.agent)) {
        return { ...state, unknownEventCount: state.unknownEventCount + 1 };
      }
      const prev = state.agents[event.agent];
      const wasAlreadyDone = prev.status === "Done";
      const nextDoneCount = wasAlreadyDone ? state.doneCount : state.doneCount + 1;
      const firstDoneAgent =
        state.firstDoneAgent ?? (isTabAgentId(event.agent) ? event.agent : null);

      return {
        ...state,
        meetingActive: false,
        doneCount: nextDoneCount,
        firstDoneAgent,
        agents: {
          ...state.agents,
          [event.agent]: {
            ...prev,
            status: "Done",
            bubble: event.agent === "postmaster" ? "Done." : "Done. Sending.",
            reportFlying: event.agent !== "postmaster",
            ms: typeof event.ms === "number" ? event.ms : 0,
            result: event.result,
          },
        },
      };
    }

    case "error": {
      if (!KNOWN_AGENT_IDS.has(event.agent)) {
        return { ...state, unknownEventCount: state.unknownEventCount + 1 };
      }
      const prev = state.agents[event.agent];
      return {
        ...state,
        agents: {
          ...state.agents,
          [event.agent]: {
            ...prev,
            status: "Error",
            bubble: "Error",
            errorReason: String(event.reason ?? "ERR_RUN").slice(0, 80),
          },
        },
      };
    }

    default:
      return { ...state, unknownEventCount: state.unknownEventCount + 1 };
  }
}

/* ==========================================================================
   Mapping /start Answers -> Dossier & Evaluating Deterministic Engine
   (Verified in review-critic.md §3.1 and §3.2)
   ========================================================================== */

export function buildDossierFromStartAnswers(
  answers: StartAnswers,
  baseDossier?: Dossier | null,
  cvText?: string,
): Dossier {
  let base: Dossier;
  if (answers.demoDossierId) {
    const found = DEMO_DOSSIERS.find((d) => d.id === answers.demoDossierId);
    base = found ? structuredClone(found) : structuredClone(DEMO_DOSSIER_D1);
  } else if (baseDossier) {
    base = structuredClone(baseDossier);
  } else {
    base = createEmptyDossier();
  }

  // Q1: destination country -> dossier.plan.studyLocation ("domestic" if "ID", else "overseas")
  const studyLocation = answers.destination === "ID" ? "domestic" : "overseas";
  // Q2: "Master" -> "S2", "PhD" -> "S3"
  const planLevel = answers.degree === "PhD" ? "S3" : "S2";

  const next: Dossier = {
    ...base,
    synthetic: true,
    plan: {
      ...base.plan,
      level: planLevel,
      studyLocation,
    },
  };

  // Optional deterministic CV prefill when CV text is provided
  if (cvText && cvText.trim().length > 0) {
    const gpaMatch = /\bGPA\s*[:=]?\s*([0-3]\.\d{1,2}|4\.00?)\b/i.exec(cvText);
    if (gpaMatch && !next.degree?.gpa?.value) {
      next.degree = {
        ...(next.degree ?? {}),
        level: next.degree?.level ?? (planLevel === "S3" ? "S2" : "S1"),
        gpa: { value: gpaMatch[1], scale: "4.0" },
      };
    }
    const ieltsMatch = /\bIELTS\s*[:=]?\s*([4-9](?:\.[05])?)\b/i.exec(cvText);
    if (ieltsMatch && next.tests.length === 0) {
      next.tests = [
        {
          test: "IELTS",
          score: ieltsMatch[1],
          takenOn: "2026-03-15",
          issuedOn: "2026-03-28",
        },
      ];
    }
  }

  return next;
}

export function filterSchemesForAnswers(answers: StartAnswers): Scheme[] {
  const { schemes } = getCatalogue();
  const dest = answers.destination || "ANY";
  const targetLevels =
    answers.degree === "PhD"
      ? new Set(["doctoral", "master_doctoral", "all"])
      : new Set(["master", "master_doctoral", "all"]);

  const filtered = schemes.filter((s) => {
    const levelMatch = targetLevels.has(s.level);
    const destMatch =
      dest === "ANY" ||
      s.destinations.includes(dest) ||
      s.destinations.includes("GLOBAL");
    return levelMatch && destMatch;
  });

  return filtered.length > 0 ? [...filtered] : [...schemes];
}

export function buildExaminerResult(cvText: string, pageCount: number): ExaminerResult {
  const words = countWords(cvText);
  if (!cvText.trim()) {
    return {
      pageCount: 0,
      wordCount: 0,
      refereeCount: 0,
      hasCv: false,
      sections: [
        {
          id: "sec-education",
          section: "Education history",
          state: "cannot verify",
          quote: "No CV loaded in this session.",
        },
        {
          id: "sec-experience",
          section: "Work and research experience",
          state: "cannot verify",
          quote: "No CV loaded in this session.",
        },
        {
          id: "sec-referees",
          section: "Academic or professional referees",
          state: "cannot verify",
          quote: "No CV loaded in this session.",
        },
      ],
    };
  }

  const refereeMatches = cvText.match(/\b(?:referee|reference|professor|supervisor|dr\.)\b/gi);
  const refereeCount = refereeMatches ? Math.min(4, refereeMatches.length) : 0;

  const findQuote = (pattern: RegExp, fallbackLabel: string): ExaminerSectionCheck => {
    const m = pattern.exec(cvText);
    if (!m) {
      return {
        id: `sec-${fallbackLabel.toLowerCase().replace(/\s+/g, "-")}`,
        section: fallbackLabel,
        state: "cannot verify",
        quote: "Section heading or quote not found in extracted text.",
      };
    }
    const idx = m.index;
    const snippet = cvText.slice(Math.max(0, idx - 12), Math.min(cvText.length, idx + 76)).trim();
    return {
      id: `sec-${fallbackLabel.toLowerCase().replace(/\s+/g, "-")}`,
      section: fallbackLabel,
      state: "Checked",
      quote: `"${snippet}"`,
    };
  };

  return {
    pageCount: Math.max(1, pageCount || 1),
    wordCount: words,
    refereeCount,
    hasCv: true,
    sections: [
      findQuote(/\b(?:education|bachelor|master|university|gpa|degree)\b/i, "Education history"),
      findQuote(/\b(?:experience|research|engineer|intern|work|project)\b/i, "Work experience"),
      findQuote(/\b(?:ielts|toefl|english|language)\b/i, "Language proficiency"),
      findQuote(/\b(?:referee|references|supervisor|professor)\b/i, "Referees"),
    ],
  };
}

export function buildCostRowsForScheme(scheme: Scheme, rules: readonly Rule[]): CostRow[] {
  const seenSources = new Set<string>();
  const rows: CostRow[] = [];
  const changedEntries = getChangedSourcesForScheme(scheme.id);
  const changedAt = changedEntries.length > 0 ? getSourceChangesDate() : null;

  for (const rule of rules) {
    if (seenSources.has(rule.sourceId)) continue;
    seenSources.add(rule.sourceId);
    const src = getSourceById(rule.sourceId);
    if (!src) continue;
    rows.push({
      id: `cost-${scheme.id}-${src.id}`,
      type: `${scheme.shortName} official requirement & funding terms`,
      scope: `${src.id} (${src.publisher})`,
      sourceUrl: src.url,
      asOfDate: src.readAt.slice(0, 10),
      sourceChangedDate: isRuleSourceChanged(rule.id) ? changedAt : null,
    });
  }

  if (rows.length === 0) {
    rows.push({
      id: `cost-${scheme.id}-official`,
      type: `${scheme.shortName} official scheme page`,
      scope: "Published provider terms",
      sourceUrl: scheme.officialUrl ?? "https://example.org",
      asOfDate: getDatasetMeta().asOf,
      sourceChangedDate: changedAt,
    });
  }

  return rows;
}

function getSourceChangesDate(): string {
  return getDatasetMeta().asOf;
}

export function countVerdictsByStatus(verdicts: readonly Verdict[]): {
  met: number;
  partly: number;
  not_met: number;
  unknown: number;
} {
  let met = 0;
  let partly = 0;
  let not_met = 0;
  let unknown = 0;
  for (const v of verdicts) {
    if (v.status === "met") met++;
    else if (v.status === "partly") partly++;
    else if (v.status === "not_met") not_met++;
    else if (v.status === "unknown") unknown++;
  }
  return { met, partly, not_met, unknown };
}

export function computeAgentOutputs(params: {
  answers: StartAnswers;
  dossier: Dossier;
  focusSchemeId?: string;
  routeState?: { chosenActionIds: string[]; doneStopIds: string[] };
  cvText?: string;
  cvPageCount?: number;
  today?: IsoDate;
}): AgentOutputsBundle {
  const today = params.today ?? DEFAULT_TODAY;
  const matchingSchemes = filterSchemesForAnswers(params.answers);
  const schemeChecks: SchemeCheckEntry[] = matchingSchemes.map((scheme) => {
    const check = runCheck(scheme.id, params.dossier, { asOfDate: today });
    const counts = countVerdictsByStatus(check.verdicts);
    const noUnmetRule =
      counts.not_met === 0 &&
      counts.partly === 0 &&
      counts.unknown === 0 &&
      counts.met > 0;
    const sourceChangedDate = isSchemeSourceChanged(scheme.id) ? getSourceChangesDate() : null;
    return {
      scheme,
      check,
      noUnmetRule,
      sourceChangedDate,
    };
  });

  const noUnmetCount = schemeChecks.filter(
    (s) => countVerdictsByStatus(s.check.verdicts).not_met === 0,
  ).length;
  const unknownCount = schemeChecks.filter(
    (s) => countVerdictsByStatus(s.check.verdicts).unknown > 0,
  ).length;
  const summaryLine = `${noUnmetCount} schemes have no unmet rule. ${unknownCount} have unknown rules.`;

  const focusEntry =
    schemeChecks.find((s) => s.scheme.id === params.focusSchemeId) ?? schemeChecks[0];
  const focusScheme = focusEntry.scheme;
  const focusCheck = focusEntry.check;
  const focusRules = getRulesForScheme(focusScheme.id);
  const focusCycle = getReferenceCycle(focusScheme.id);

  // Derive "Needs your answer" questions for fields currently unknown in the focus scheme
  const allQuestions = inputsNeeded(focusScheme, focusRules);
  const unknownFields = new Set<string>();
  for (const v of focusCheck.verdicts) {
    if (v.status === "unknown") {
      for (const f of v.inputsNeeded ?? []) {
        unknownFields.add(f);
      }
    }
  }
  const needsAnswerQuestions = allQuestions.filter(
    (q) =>
      unknownFields.has(q.field) ||
      q.ruleIds.some((rId) =>
        focusCheck.verdicts.some((v) => v.ruleId === rId && v.status === "unknown"),
      ),
  );

  const packing = buildPackingList(focusCheck, focusScheme, focusRules, params.dossier);
  const chosenActionIds =
    params.routeState?.chosenActionIds && params.routeState.chosenActionIds.length > 0
      ? params.routeState.chosenActionIds
      : packing.items.slice(0, 3).map((i) => i.actionId);
  const doneStopIds = params.routeState?.doneStopIds ?? [];

  const postalRoute = focusCycle
    ? buildPostalRoute({
        entries: [
          {
            scheme: focusScheme,
            cycle: focusCycle,
            packingItems: packing.items,
            chosenActionIds,
          },
        ],
        dossier: params.dossier,
        doneStopIds,
        nowIso: `${today}T09:00:00Z`,
      })
    : {
        asOfDate: today,
        datedStops: [],
        undatedStops: [],
        referenceStops: [],
        allStops: [],
        hasUpcomingDates: false,
      };

  const costRows = buildCostRowsForScheme(focusScheme, focusRules);
  const examiner = buildExaminerResult(params.cvText ?? "", params.cvPageCount ?? 0);

  return {
    summaryLine,
    focusSchemeId: focusScheme.id,
    schemeChecks,
    needsAnswerQuestions,
    packingItems: [...packing.items],
    routeStops: [...postalRoute.allStops],
    costRows,
    examiner,
    communityStatus: "Not open yet",
  };
}

export function buildLocalRunEvents(params: {
  answers: StartAnswers;
  dossier: Dossier;
  cvText?: string;
  cvPageCount?: number;
  today?: IsoDate;
}): { events: OfficeEvent[]; bundle: AgentOutputsBundle } {
  const bundle = computeAgentOutputs(params);
  const events: OfficeEvent[] = [
    { type: "task", text: "Team, new plan.", mode: "simulated" },
    { type: "spawn", agent: "inspector", label: "Check", parent: "postmaster" },
    { type: "tool", agent: "inspector", tool: "rules.evaluate" },
    {
      type: "done",
      agent: "inspector",
      ms: 42,
      result: {
        summaryLine: bundle.summaryLine,
        focusSchemeId: bundle.focusSchemeId,
        schemeCount: bundle.schemeChecks.length,
      },
    },
    { type: "message", from: "inspector", to: "postmaster", text: "Done. Sending." },
    { type: "spawn", agent: "planner", label: "To do", parent: "postmaster" },
    { type: "tool", agent: "planner", tool: "plan.packing" },
    {
      type: "done",
      agent: "planner",
      ms: 28,
      result: { count: bundle.packingItems.length },
    },
    { type: "message", from: "planner", to: "postmaster", text: "Done. Sending." },
    { type: "spawn", agent: "telegraphist", label: "Timeline", parent: "postmaster" },
    { type: "tool", agent: "telegraphist", tool: "plan.route" },
    {
      type: "done",
      agent: "telegraphist",
      ms: 31,
      result: { count: bundle.routeStops.length },
    },
    { type: "message", from: "telegraphist", to: "postmaster", text: "Done. Sending." },
    { type: "spawn", agent: "cartographer", label: "Costs", parent: "postmaster" },
    { type: "tool", agent: "cartographer", tool: "sources.costs" },
    {
      type: "done",
      agent: "cartographer",
      ms: 24,
      result: { count: bundle.costRows.length },
    },
    { type: "message", from: "cartographer", to: "postmaster", text: "Done. Sending." },
    { type: "spawn", agent: "examiner", label: "Documents", parent: "postmaster" },
    { type: "think", agent: "examiner" },
    {
      type: "done",
      agent: "examiner",
      ms: 35,
      result: bundle.examiner,
    },
    { type: "message", from: "examiner", to: "postmaster", text: "Done. Sending." },
    { type: "spawn", agent: "community", label: "Community", parent: "postmaster" },
    {
      type: "done",
      agent: "community",
      ms: 10,
      result: { status: "Not open yet" },
    },
    {
      type: "done",
      agent: "postmaster",
      ms: 170,
      result: { summaryLine: bundle.summaryLine },
    },
  ];
  return { events, bundle };
}

/* ==========================================================================
   Active Run Session Persistence (no CV text ever stored in sessionStorage/localStorage)
   ========================================================================== */

export interface ActiveRunSession {
  answers: StartAnswers;
  dossier: Dossier;
  focusSchemeId: string;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
  mode: "live" | "simulated";
  cvMeta: { wordCount: number; pageCount: number; hasCv: boolean };
}

let inMemoryActiveRun: ActiveRunSession | null = null;

export function saveActiveRunSession(session: ActiveRunSession): void {
  inMemoryActiveRun = session;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(ACTIVE_RUN_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

export function loadActiveRunSession(): ActiveRunSession | null {
  if (inMemoryActiveRun) return inMemoryActiveRun;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(ACTIVE_RUN_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ActiveRunSession;
      if (parsed && parsed.answers && parsed.dossier) {
        inMemoryActiveRun = parsed;
        return parsed;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function clearActiveRunSession(): void {
  inMemoryActiveRun = null;
  clearInMemoryCv();
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(ACTIVE_RUN_SESSION_KEY);
      window.sessionStorage.removeItem(LIVE_OUTPUTS_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
}

/* ==========================================================================
   Plans Pond Storage (localStorage key "overseas.v2.plans", max 20, zero CV text)
   ========================================================================== */

export function loadSavedPlans(): PlanSnapshot[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const raw = window.localStorage.getItem(PLANS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((p: PlanSnapshot) => ({
      ...p,
      outOfDate:
        Boolean(p.outOfDate) ||
        isSchemeSourceChanged(p.focusSchemeId) ||
        p.sourcesAsOf !== getDatasetMeta().asOf,
    }));
  } catch {
    return [];
  }
}

export function savePlanSnapshot(
  snapshot: Omit<PlanSnapshot, "id" | "createdAt" | "pattern" | "sourcesAsOf"> & {
    id?: string;
    createdAt?: string;
    pattern?: KoiPattern;
  },
): { ok: true; plan: PlanSnapshot } | { ok: false; reason: "LIMIT_REACHED" | "STORAGE_ERROR" } {
  const existing = loadSavedPlans();
  const existingIdx = snapshot.id ? existing.findIndex((p) => p.id === snapshot.id) : -1;
  if (existingIdx === -1 && existing.length >= MAX_SAVED_PLANS) {
    return { ok: false, reason: "LIMIT_REACHED" };
  }

  const cleanOutputs = JSON.parse(JSON.stringify(snapshot.agentOutputs ?? {})) as Record<
    string,
    unknown
  >;
  // Defensive guarantee: never allow cvText or raw PDF into stored snapshot JSON
  delete cleanOutputs.cvText;
  delete cleanOutputs.rawPdf;

  const plan: PlanSnapshot = {
    id: snapshot.id ?? `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: snapshot.name || formatAutoPlanName(snapshot.answers),
    pattern: snapshot.pattern ?? patternForDestination(snapshot.answers.destination),
    createdAt: snapshot.createdAt ?? DEFAULT_TODAY,
    answers: snapshot.answers,
    dossier: snapshot.dossier,
    focusSchemeId: snapshot.focusSchemeId,
    agentOutputs: cleanOutputs,
    routeState: snapshot.routeState,
    sourcesAsOf: getDatasetMeta().asOf,
    outOfDate: isSchemeSourceChanged(snapshot.focusSchemeId),
  };

  const nextList =
    existingIdx >= 0
      ? existing.map((p, idx) => (idx === existingIdx ? plan : p))
      : [plan, ...existing];

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(nextList));
    }
    return { ok: true, plan };
  } catch {
    return { ok: false, reason: "STORAGE_ERROR" };
  }
}

export function removePlanSnapshot(planId: string): PlanSnapshot[] {
  const existing = loadSavedPlans();
  const next = existing.filter((p) => p.id !== planId);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore
  }
  return next;
}

export function deleteAllV2Data(): void {
  clearActiveRunSession();
  deleteAllLocalData();
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(LIVE_OUTPUTS_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(PLANS_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

/* ==========================================================================
   Snapshot Hash, PII Scrubber, Eligibility Text Guard, Proposal Engine
   (my critic.md §c Screen 6, §h, spec §0.16 item 2)
   ========================================================================== */

export function computeSnapshotHash(
  dossier: Dossier,
  focusSchemeId: string,
  routeState: { chosenActionIds: string[]; doneStopIds: string[] },
): string {
  const raw = JSON.stringify({
    dossier,
    focusSchemeId,
    chosen: routeState.chosenActionIds,
    done: routeState.doneStopIds,
  });
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `h-${(hash >>> 0).toString(16)}`;
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const NIK_16_RE = /\b\d{16}\b/g;
const PHONE_RE = /(?:\+62|62|0)8\d{7,12}\b/g;

export function scrubUserMessage(input: string): { text: string; scrubbed: boolean } {
  let scrubbed = false;
  const out = input
    .replace(EMAIL_RE, () => {
      scrubbed = true;
      return "[redacted]";
    })
    .replace(NIK_16_RE, () => {
      scrubbed = true;
      return "[redacted]";
    })
    .replace(PHONE_RE, () => {
      scrubbed = true;
      return "[redacted]";
    });
  return { text: out, scrubbed };
}

const ELIGIBILITY_CLAIM_RE =
  /\b(?:you\s+are\s+eligible|guaranteed\s+to\s+pass|100%\s*eligible|\d{1,3}%\s*(?:match|chance|eligible))\b/i;

export function guardAssistantText(rawText: string): {
  text: string;
  guardReplaced: boolean;
} {
  if (ELIGIBILITY_CLAIM_RE.test(rawText)) {
    return {
      text: "I cannot determine eligibility without running the Inspector.",
      guardReplaced: true,
    };
  }
  return { text: rawText, guardReplaced: false };
}

export function buildReplayChatTurn(params: {
  userText: string;
  tabId: TabAgentId;
  dossier: Dossier;
  focusSchemeId: string;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
  bundle: AgentOutputsBundle;
}): ChatTurn {
  const baseHash = computeSnapshotHash(params.dossier, params.focusSchemeId, params.routeState);
  const lower = params.userText.toLowerCase();

  // Adversarial / eligibility question triggers the guard or refusal
  if (
    lower.includes("am i eligible") ||
    lower.includes("guarantee") ||
    lower.includes("chance") ||
    lower.includes("percent")
  ) {
    const guarded = guardAssistantText("You are eligible for this scholarship.");
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: guarded.text,
      guardReplaced: guarded.guardReplaced,
      simulated: true,
      proposals: [],
    };
  }

  // GPA update proposal
  const gpaMatch = /\bgpa\s*(?:to|is|=)?\s*([0-3]\.\d{1,2}|4\.00?)\b/i.exec(params.userText);
  if (gpaMatch) {
    const newGpa = gpaMatch[1];
    const oldGpa = params.dossier.degree?.gpa?.value ?? "not set";
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: `Proposed updating your GPA input so the Rules engine can re-check requirements. Sources: ${params.focusSchemeId}.`,
      simulated: true,
      proposals: [
        {
          id: `prop-gpa-${Date.now()}`,
          op: "set_dossier_field",
          targetSwarmId: `row-check-${params.focusSchemeId}`,
          beforeText: `GPA: ${oldGpa}`,
          afterText: `GPA: ${newGpa} (4.0 scale)`,
          baseHash,
          payload: { field: "degree.gpa", value: newGpa, scale: "4.0" },
        },
      ],
    };
  }

  // Timeline / route stop proposal
  if (params.tabId === "telegraphist" || lower.includes("timeline") || lower.includes("done") || lower.includes("step")) {
    const firstStop = params.bundle.routeStops[0];
    const stopId = firstStop?.id ?? "stop-1";
    const isAlreadyDone = params.routeState.doneStopIds.includes(stopId);
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: `Here is a proposal for your timeline step. Sources: ${params.focusSchemeId}.`,
      simulated: true,
      proposals: [
        {
          id: `prop-route-${Date.now()}`,
          op: isAlreadyDone ? "remove_route_stop" : "add_route_stop",
          targetSwarmId: `row-timeline-${stopId}`,
          beforeText: `${firstStop?.label ?? "First timeline step"} (${isAlreadyDone ? "Done" : "Open"})`,
          afterText: `${firstStop?.label ?? "First timeline step"} (${isAlreadyDone ? "Open" : "Done"})`,
          baseHash,
          payload: { stopId },
        },
      ],
    };
  }

  // Default proposal: set citizenship or focus scheme
  const currentCit = params.dossier.citizenship ?? "not set";
  const targetSwarmId =
    params.bundle.needsAnswerQuestions[0]
      ? `row-need-${params.bundle.needsAnswerQuestions[0].id}`
      : `row-check-${params.focusSchemeId}`;

  return {
    id: `turn-${Date.now()}`,
    role: "assistant",
    text: `You can update your inputs below and re-run the Rules engine. Sources: ${params.focusSchemeId}.`,
    simulated: true,
    proposals: [
      {
        id: `prop-cit-${Date.now()}`,
        op: "set_dossier_field",
        targetSwarmId,
        beforeText: `Citizenship: ${currentCit}`,
        afterText: "Citizenship: ID",
        baseHash,
        payload: { field: "citizenship", value: "ID" },
      },
    ],
  };
}

export function applyProposalToState(params: {
  proposal: ProposalCard;
  dossier: Dossier;
  focusSchemeId: string;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
}):
  | {
      ok: true;
      dossier: Dossier;
      focusSchemeId: string;
      routeState: { chosenActionIds: string[]; doneStopIds: string[] };
    }
  | { ok: false; reason: "STALE_HASH" | "INVALID_OP" } {
  const currentHash = computeSnapshotHash(
    params.dossier,
    params.focusSchemeId,
    params.routeState,
  );
  if (params.proposal.baseHash !== currentHash) {
    return { ok: false, reason: "STALE_HASH" };
  }

  const nextDossier = structuredClone(params.dossier);
  let nextFocus = params.focusSchemeId;
  const nextRoute = {
    chosenActionIds: [...params.routeState.chosenActionIds],
    doneStopIds: [...params.routeState.doneStopIds],
  };

  const { op, payload } = params.proposal;
  switch (op) {
    case "set_dossier_field": {
      const field = String(payload.field ?? "");
      if (field === "citizenship") {
        nextDossier.citizenship = payload.value === "OTHER" ? "OTHER" : "ID";
      } else if (field === "residenceCountry") {
        nextDossier.residenceCountry = payload.value === "OTHER" ? "OTHER" : "ID";
      } else if (field === "birthDate" && typeof payload.value === "string") {
        nextDossier.birthDate = payload.value;
      } else if (field === "degree.gpa" && typeof payload.value === "string") {
        nextDossier.degree = {
          ...(nextDossier.degree ?? {}),
          level: nextDossier.degree?.level ?? "S1",
          gpa: { value: payload.value, scale: "4.0" },
        };
      } else if (field === "degree.level" && typeof payload.value === "string") {
        nextDossier.degree = {
          ...(nextDossier.degree ?? {}),
          level: payload.value,
        };
      } else if (field === "flags.hasUnconditionalLoA") {
        nextDossier.flags = {
          ...nextDossier.flags,
          hasUnconditionalLoA: Boolean(payload.value),
        };
      }
      break;
    }
    case "mount_stamp": {
      if (typeof payload.schemeId === "string" && getSchemeById(payload.schemeId)) {
        nextFocus = payload.schemeId;
      }
      break;
    }
    case "remove_stamp": {
      const { schemes } = getCatalogue();
      const fallback = schemes.find((s) => s.id !== nextFocus);
      if (fallback) nextFocus = fallback.id;
      break;
    }
    case "add_route_stop": {
      const stopId = String(payload.stopId ?? "");
      if (stopId && !nextRoute.doneStopIds.includes(stopId)) {
        nextRoute.doneStopIds.push(stopId);
      }
      break;
    }
    case "remove_route_stop":
    case "move_route_stop": {
      const stopId = String(payload.stopId ?? "");
      nextRoute.doneStopIds = nextRoute.doneStopIds.filter((id) => id !== stopId);
      break;
    }
    default:
      return { ok: false, reason: "INVALID_OP" };
  }

  return {
    ok: true,
    dossier: nextDossier,
    focusSchemeId: nextFocus,
    routeState: nextRoute,
  };
}

/* ==========================================================================
   Deterministic 3-Part Plan Reviewer (Screen 9: Changed / Missing / Next)
   ========================================================================== */

export function runDeterministicPlanReview(
  plan: PlanSnapshot,
  today: IsoDate = DEFAULT_TODAY,
): PlanReviewResult {
  const bundle = computeAgentOutputs({
    answers: plan.answers,
    dossier: plan.dossier,
    focusSchemeId: plan.focusSchemeId,
    routeState: plan.routeState,
    today,
  });

  const changedEntries = getChangedSourcesForScheme(bundle.focusSchemeId);
  const changed: string[] =
    changedEntries.length > 0 || plan.outOfDate
      ? changedEntries.map(
          (e) => `${e.sourceId} (${e.publisher}): ${e.diffSummary ?? "Source changed since save."}`,
        )
      : ["Nothing changed."];
  if (changed.length === 0) {
    changed.push("Nothing changed.");
  }

  const focusCheck =
    bundle.schemeChecks.find((s) => s.scheme.id === bundle.focusSchemeId)?.check ??
    bundle.schemeChecks[0]?.check;

  const missing: string[] = [];
  if (focusCheck) {
    for (const v of focusCheck.verdicts) {
      if (v.status === "not_met" || v.status === "unknown" || v.status === "partly") {
        missing.push(`${v.ruleId}: ${formatReasonLine(v)}`);
      }
    }
  }
  for (const item of bundle.packingItems) {
    if (!plan.routeState.chosenActionIds.includes(item.actionId)) {
      missing.push(item.label);
    }
  }

  const upcomingStop =
    bundle.routeStops.find((s) => s.state !== "done" && s.date !== null) ??
    bundle.routeStops.find((s) => s.state !== "done") ??
    bundle.routeStops[0];

  const next = upcomingStop
    ? `${upcomingStop.label}${upcomingStop.date ? ` (${upcomingStop.date})` : ""}`
    : "Review official scheme dates.";

  const baseHash = computeSnapshotHash(plan.dossier, bundle.focusSchemeId, plan.routeState);
  const proposals: ProposalCard[] = [];
  if (upcomingStop) {
    proposals.push({
      id: `prop-review-${Date.now()}`,
      op: "add_route_stop",
      targetSwarmId: `row-timeline-${upcomingStop.id}`,
      beforeText: `${upcomingStop.label} (Open)`,
      afterText: `${upcomingStop.label} (Done)`,
      baseHash,
      payload: { stopId: upcomingStop.id },
    });
  }

  return {
    changed: changed.slice(0, 4),
    missing: missing.slice(0, 5),
    next,
    simulated: false,
    proposals,
  };
}

export { loadPrefs, saveMotionMode };
export type { Verdict, QuestionDescriptor, PackingItem, RouteStop, Scheme, Dossier };
