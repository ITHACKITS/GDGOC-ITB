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
import { getFallbackMediaForPlan } from "@/lib/scheme-media";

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
  studyLocation?: "overseas" | "domestic" | null;
  scholarshipCriterion?: string | null;
  scholarshipTrack?: string | null;
  graduationYear?: number | null;
  degreeCompletedOn?: string | null;
  workYears?: number | null;
  hasUnconditionalLoA?: boolean | null;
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

export type ActiveRunStage = "office" | "summary";

export interface OfficeMessageEventRecord {
  id: string;
  from: AgentId;
  to: AgentId;
  text: string;
  seq: number;
}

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
  messages?: OfficeMessageEventRecord[];
  lastMessage?: OfficeMessageEventRecord | null;
  messageSeq?: number;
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
  liveOutputs?: Record<string, unknown>;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
  sourcesAsOf: string;
  outOfDate?: boolean;
  mediaImages?: string[];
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

export const ACCOUNT_STORAGE_KEY = "overseas.account";
export const PLANS_STORAGE_KEY = "overseas.plans";
export const ACTIVE_RUN_SESSION_KEY = "overseas.active_run";
export const LIVE_OUTPUTS_SESSION_KEY = "overseas.live_outputs";
export const EXTRACTED_PROFILE_SESSION_KEY = "overseas.extracted_profile";
export const DEMO_ACCOUNT_EMAIL = "arya@overseas.id";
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

export function resolveEffectiveDestination(
  answersDestination: string,
  focusSchemeId?: string,
): string {
  const upper = (answersDestination || "ANY").toUpperCase();
  const scheme = focusSchemeId ? getSchemeById(focusSchemeId) : undefined;
  if (scheme) {
    const specificDest = scheme.destinations.find((d) => d !== "GLOBAL");
    if (specificDest) {
      const isGlobalDual = scheme.destinations.includes("GLOBAL");
      if (!isGlobalDual) {
        return specificDest;
      }
      if (upper === "ANY" || upper === "ALL" || upper === "GLOBAL") {
        return specificDest;
      }
      return upper;
    }
  }
  return upper === "ALL" || upper === "GLOBAL" ? "ANY" : upper;
}

export function formatAutoPlanName(
  answers: StartAnswers,
  focusSchemeId?: string,
): string {
  const effectiveDest = resolveEffectiveDestination(answers.destination, focusSchemeId);
  const dest = labelForDestination(effectiveDest);
  const scheme = focusSchemeId ? getSchemeById(focusSchemeId) : undefined;
  if (scheme?.shortName) {
    return `${dest} · ${scheme.shortName} · ${answers.degree} ${answers.startYear}`;
  }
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
    messages: [],
    lastMessage: null,
    messageSeq: 0,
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
      const nextSeq = (state.messageSeq ?? 0) + 1;
      const validTo: AgentId = KNOWN_AGENT_IDS.has(event.to) ? event.to : "postmaster";
      const msgRec: OfficeMessageEventRecord = {
        id: `msg-${nextSeq}-${event.from}-${validTo}`,
        from: event.from,
        to: validTo,
        text: clipped,
        seq: nextSeq,
      };
      const prevMessages = state.messages ?? [];
      const nextMessages = [...prevMessages.slice(-7), msgRec];

      return {
        ...state,
        leaderBubble: event.from === "postmaster" ? clipped : state.leaderBubble,
        messages: nextMessages,
        lastMessage: msgRec,
        messageSeq: nextSeq,
        agents: {
          ...state.agents,
          [event.from]: {
            ...prev,
            bubble: clipped,
            reportFlying: validTo === "postmaster",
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
  const studyLocation: "domestic" | "overseas" =
    answers.studyLocation === "domestic" || answers.studyLocation === "overseas"
      ? answers.studyLocation
      : answers.destination === "ID"
        ? "domestic"
        : "overseas";
  // Q2: "Master" -> "S2", "PhD" -> "S3"
  const planLevel: "S2" | "S3" = answers.degree === "PhD" ? "S3" : "S2";
  const plannedSubmission =
    base.plan?.plannedSubmission ??
    (Number.isFinite(answers.startYear) && answers.startYear >= 2026
      ? `${answers.startYear - 1}-09-01`
      : undefined);

  const next: Dossier = {
    ...base,
    synthetic: true,
    plan: {
      ...base.plan,
      level: planLevel,
      studyLocation,
      ...(answers.scholarshipCriterion
        ? { criterion: answers.scholarshipCriterion }
        : base.plan?.criterion
          ? { criterion: base.plan.criterion }
          : {}),
      ...(answers.scholarshipTrack
        ? { track: answers.scholarshipTrack }
        : base.plan?.track
          ? { track: base.plan.track }
          : {}),
      ...(plannedSubmission ? { plannedSubmission } : {}),
    },
  };

  // Optional degree completion date from StartAnswers
  const answerCompletedOn =
    typeof answers.degreeCompletedOn === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(answers.degreeCompletedOn)
      ? answers.degreeCompletedOn
      : typeof answers.graduationYear === "number" &&
          answers.graduationYear >= 1995 &&
          answers.graduationYear <= 2029
        ? `${answers.graduationYear}-07-01`
        : undefined;
  if (answerCompletedOn && !next.degree?.completedOn) {
    next.degree = {
      ...(next.degree ?? {}),
      level: next.degree?.level ?? (planLevel === "S3" ? "S2" : "S1"),
      completedOn: answerCompletedOn,
      firstCompletedOn: next.degree?.firstCompletedOn ?? answerCompletedOn,
    };
  }

  // Optional work experience years from StartAnswers
  if (answers.workYears === 0) {
    next.work = [];
    next.flags = {
      ...(next.flags ?? {}),
      noPostGradWorkExperience: true,
    };
  } else if (
    typeof answers.workYears === "number" &&
    answers.workYears > 0 &&
    (!next.work || next.work.length === 0)
  ) {
    const clamped = Math.min(20, Math.max(1, Math.round(answers.workYears)));
    const startYear = Math.max(2016, 2026 - clamped);
    next.work = [
      {
        start: `${startYear}-01`,
        end: "2026-01",
        hoursPerWeek: 40,
        type: "full_time",
      },
    ];
  }

  if (typeof answers.hasUnconditionalLoA === "boolean") {
    next.flags = {
      ...(next.flags ?? {}),
      hasUnconditionalLoA: answers.hasUnconditionalLoA,
    };
  }

  // Optional deterministic CV prefill when CV text is provided
  if (cvText && cvText.trim().length > 0) {
    const gpaMatch =
      /(?:GPA|IPK|CGPA)\s*[:=-]?\s*([0-3]\.\d{1,2}|4\.0{1,2})(?:\s*\/\s*4\.0{1,2})?/i.exec(
        cvText,
      ) ?? /\b([23]\.\d{2})\s*\/\s*4\.0{1,2}\b/.exec(cvText);
    if (gpaMatch && !next.degree?.gpa?.value) {
      next.degree = {
        ...(next.degree ?? {}),
        level: next.degree?.level ?? (planLevel === "S3" ? "S2" : "S1"),
        gpa: { value: gpaMatch[1], scale: "4.0" },
      };
    }

    if (!next.degree?.completedOn) {
      const gradMatch =
        /\b(?:graduated|graduation(?:\s+year)?|class\s+of|lulus(?:an)?(?:\s+tahun)?)\s*[:=-]?\s*(199\d|20[0-2]\d)\b/i.exec(
          cvText,
        );
      if (gradMatch) {
        next.degree = {
          ...(next.degree ?? {}),
          level: next.degree?.level ?? (planLevel === "S3" ? "S2" : "S1"),
          completedOn: `${gradMatch[1]}-07-01`,
        };
      }
    }

    if (next.tests.length === 0) {
      const ieltsMatch = /\bIELTS(?:\s+Academic)?\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i.exec(cvText);
      const toeflIbtMatch =
        /\bTOEFL(?:[\s_-]+iBT)?\s*[:=-]?\s*(1[01]\d|[6-9]\d|120)\b/i.exec(cvText);
      const toeflItpMatch = /\bTOEFL[\s_-]+ITP\s*[:=-]?\s*([456]\d{2})\b/i.exec(cvText);

      const parsedTests = [];
      if (ieltsMatch) {
        const minBandMatch =
          /\b(?:lowest\s+band|min(?:imum)?(?:\s+band)?|each\s+band)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i.exec(
            cvText,
          );
        parsedTests.push({
          test: "IELTS",
          score: ieltsMatch[1],
          scale: "0-9",
          lowestBand: minBandMatch ? minBandMatch[1] : ieltsMatch[1],
          takenOn: "2026-03-15",
          issuedOn: "2026-03-28",
        });
      }
      if (toeflIbtMatch) {
        parsedTests.push({
          test: "TOEFL_IBT",
          score: toeflIbtMatch[1],
          scale: "0-120",
          takenOn: "2026-03-15",
          issuedOn: "2026-03-28",
        });
      }
      if (toeflItpMatch) {
        parsedTests.push({
          test: "TOEFL_ITP",
          score: toeflItpMatch[1],
          scale: "310-677",
          takenOn: "2026-03-15",
          issuedOn: "2026-03-28",
        });
      }
      if (parsedTests.length > 0) {
        next.tests = parsedTests;
      }
    }

    if (!next.work || next.work.length === 0) {
      const workMatch =
        /\b(\d{1,2})\+?\s+(?:years?|yrs?|tahun)\s+(?:of\s+)?(?:full[- ]time\s+)?(?:work|professional|industry|research)\s+experience\b/i.exec(
          cvText,
        );
      if (workMatch) {
        const yrs = Math.min(20, Math.max(1, Number(workMatch[1])));
        const startYear = Math.max(2016, 2026 - yrs);
        next.work = [
          {
            start: `${startYear}-01`,
            end: "2026-01",
            hoursPerWeek: 40,
            type: "full_time",
          },
        ];
      }
    }

    if (next.flags?.hasUnconditionalLoA === undefined) {
      if (
        /\b(?:unconditional\s+(?:loa|offer|letter\s+of\s+acceptance)|loa\s+unconditional)\b/i.test(
          cvText,
        ) &&
        !/\b(?:no|without|not\s+yet|belum)\s+(?:an?\s+)?(?:unconditional\s+)?(?:loa|offer)\b/i.test(
          cvText,
        )
      ) {
        next.flags = { ...(next.flags ?? {}), hasUnconditionalLoA: true };
      }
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
      findQuote(/\b(?:education|pendidikan|bachelor|sarjana|master|university|universitas|institut|gpa|ipk|degree|s1|s2)\b/i, "Education history"),
      findQuote(/\b(?:experience|pengalaman|research|riset|engineer|specialist|intern|work|project|proyek|organisasi)\b/i, "Work experience"),
      findQuote(/\b(?:ielts|toefl|jlpt|testdaf|pte|duolingo|toeic|cefr)\b/i, "Language proficiency"),
      findQuote(/\b(?:referee|references|rekomendasi|supervisor|professor|prof\.|dr\.)\b/i, "Referees"),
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
  if (
    params.focusSchemeId &&
    !matchingSchemes.some((s) => s.id === params.focusSchemeId)
  ) {
    const explicitFocus = getSchemeById(params.focusSchemeId);
    if (explicitFocus) {
      matchingSchemes.unshift(explicitFocus);
    }
  }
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
  const needsAnswerQuestions = allQuestions.filter((q) => {
    if (unknownFields.has(q.field)) {
      return true;
    }
    if (
      q.field === "tests" &&
      (unknownFields.has("tests.lowestBand") ||
        unknownFields.has("tests.takenOn") ||
        unknownFields.has("tests.issuedOn"))
    ) {
      return true;
    }
    return false;
  });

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
  focusSchemeId?: string;
  cvText?: string;
  cvPageCount?: number;
  today?: IsoDate;
}): { events: OfficeEvent[]; bundle: AgentOutputsBundle } {
  const bundle = computeAgentOutputs(params);
  const events: OfficeEvent[] = [
    { type: "task", text: "Team, new plan.", mode: "simulated" },
    {
      type: "message",
      from: "postmaster",
      to: "inspector",
      text: "Screen matching scholarships.",
    },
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
    {
      type: "message",
      from: "inspector",
      to: "examiner",
      text: "Pass rule gaps for CV audit.",
    },
    {
      type: "message",
      from: "inspector",
      to: "cartographer",
      text: "Pass scheme for cost lookup.",
    },
    { type: "spawn", agent: "examiner", label: "Documents", parent: "postmaster" },
    { type: "think", agent: "examiner" },
    {
      type: "done",
      agent: "examiner",
      ms: 35,
      result: bundle.examiner,
    },
    {
      type: "message",
      from: "examiner",
      to: "planner",
      text: "CV audit sent to Planner.",
    },
    { type: "spawn", agent: "cartographer", label: "Costs", parent: "postmaster" },
    { type: "tool", agent: "cartographer", tool: "sources.costs" },
    {
      type: "done",
      agent: "cartographer",
      ms: 24,
      result: { count: bundle.costRows.length },
    },
    {
      type: "message",
      from: "cartographer",
      to: "planner",
      text: "Cost brief sent to Planner.",
    },
    { type: "spawn", agent: "planner", label: "To do", parent: "postmaster" },
    { type: "tool", agent: "planner", tool: "plan.packing" },
    {
      type: "done",
      agent: "planner",
      ms: 28,
      result: { count: bundle.packingItems.length },
    },
    {
      type: "message",
      from: "planner",
      to: "telegraphist",
      text: "Tasks ready for timeline.",
    },
    {
      type: "message",
      from: "planner",
      to: "community",
      text: "Tasks ready for destination guide.",
    },
    { type: "spawn", agent: "telegraphist", label: "Timeline", parent: "postmaster" },
    { type: "tool", agent: "telegraphist", tool: "plan.route" },
    {
      type: "done",
      agent: "telegraphist",
      ms: 31,
      result: { count: bundle.routeStops.length },
    },
    { type: "message", from: "telegraphist", to: "postmaster", text: "Done. Sending." },
    { type: "spawn", agent: "community", label: "Community", parent: "postmaster" },
    {
      type: "done",
      agent: "community",
      ms: 10,
      result: { status: "Not open yet" },
    },
    { type: "message", from: "community", to: "postmaster", text: "Done. Sending." },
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
  stage?: ActiveRunStage;
  lastTab?: TabAgentId;
  agentOutputs?: Record<string, unknown>;
  mediaImages?: string[];
  /** Scholarship the live AI outputs were written for; set the first time the focus changes. */
  liveOutputsSchemeId?: string;
}

let inMemoryActiveRun: ActiveRunSession | null = null;

export function saveActiveRunSession(session: ActiveRunSession): void {
  inMemoryActiveRun = session;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.setItem(ACTIVE_RUN_SESSION_KEY, JSON.stringify(session));
      window.dispatchEvent(new CustomEvent("overseas-active-run-updated"));
    }
  } catch {
    // Ignore sessionStorage errors
  }
}

/**
 * Record the open tab on the latest saved run. Reads the current session instead of a copy the
 * caller captured earlier, so answers saved in the workspace since then are kept.
 */
export function markActiveRunTab(tab: TabAgentId): ActiveRunSession | null {
  const current = loadActiveRunSession();
  if (!current) return null;
  const updated: ActiveRunSession = { ...current, stage: "summary", lastTab: tab };
  saveActiveRunSession(updated);
  return updated;
}

/** Persist a scholarship switch so it survives tab remounts, keeping track of whose AI outputs these are. */
export function markActiveRunFocus(schemeId: string): ActiveRunSession | null {
  const current = loadActiveRunSession();
  if (!current) return null;
  const updated: ActiveRunSession = {
    ...current,
    liveOutputsSchemeId: current.liveOutputsSchemeId ?? current.focusSchemeId,
    focusSchemeId: schemeId,
  };
  saveActiveRunSession(updated);
  return updated;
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
      window.dispatchEvent(new CustomEvent("overseas-active-run-updated"));
    }
  } catch {
    // Ignore
  }
}

/* ==========================================================================
   Plans Pond Storage (account-scoped "overseas.plans.<email>", max 20, zero CV text)
   ========================================================================== */

export function getActiveAccountEmail(): string | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { email?: unknown };
    if (typeof parsed?.email !== "string") return null;
    const normalized = parsed.email.trim().toLowerCase();
    return normalized.length > 0 ? normalized : null;
  } catch {
    return null;
  }
}

export function getPlansStorageKey(accountEmail?: string | null): string {
  const resolved =
    accountEmail !== undefined ? accountEmail : getActiveAccountEmail();
  const normalized = (resolved ?? "").trim().toLowerCase();
  return normalized ? `${PLANS_STORAGE_KEY}.${normalized}` : PLANS_STORAGE_KEY;
}

function isDemoSeedPlan(plan: PlanSnapshot): boolean {
  return typeof plan?.id === "string" && plan.id.startsWith("demo-plan-");
}

export function loadSavedPlans(accountEmail?: string | null): PlanSnapshot[] {
  try {
    if (typeof window === "undefined" || !window.localStorage) return [];
    const activeEmail =
      accountEmail !== undefined
        ? accountEmail?.trim().toLowerCase() || null
        : getActiveAccountEmail();
    const storageKey = getPlansStorageKey(activeEmail);
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const isDemoAccount = activeEmail === DEMO_ACCOUNT_EMAIL;
    const filtered = isDemoAccount
      ? (parsed as PlanSnapshot[])
      : (parsed as PlanSnapshot[]).filter((p) => !isDemoSeedPlan(p));
    return filtered.map((p: PlanSnapshot) => ({
      ...p,
      mediaImages:
        Array.isArray(p.mediaImages) && p.mediaImages.length > 0
          ? p.mediaImages
          : getFallbackMediaForPlan(p.focusSchemeId, p.answers?.destination),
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
  options?: { accountEmail?: string | null },
): { ok: true; plan: PlanSnapshot } | { ok: false; reason: "LIMIT_REACHED" | "STORAGE_ERROR" } {
  const targetEmail = options?.accountEmail;
  const storageKey = getPlansStorageKey(targetEmail);
  const existing = loadSavedPlans(targetEmail);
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

  let cleanLiveOutputs: Record<string, unknown> | undefined;
  if (snapshot.liveOutputs && typeof snapshot.liveOutputs === "object") {
    cleanLiveOutputs = JSON.parse(JSON.stringify(snapshot.liveOutputs)) as Record<string, unknown>;
    delete cleanLiveOutputs.cvText;
    delete cleanLiveOutputs.rawPdf;
  }

  const effectiveDestination = resolveEffectiveDestination(
    snapshot.answers.destination,
    snapshot.focusSchemeId,
  );
  const normalizedAnswers: StartAnswers = {
    ...snapshot.answers,
    destination: effectiveDestination,
  };

  const plan: PlanSnapshot = {
    id: snapshot.id ?? `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: snapshot.name || formatAutoPlanName(normalizedAnswers, snapshot.focusSchemeId),
    pattern: snapshot.pattern ?? patternForDestination(effectiveDestination),
    createdAt: snapshot.createdAt ?? DEFAULT_TODAY,
    answers: normalizedAnswers,
    dossier: snapshot.dossier,
    focusSchemeId: snapshot.focusSchemeId,
    agentOutputs: cleanOutputs,
    ...(cleanLiveOutputs ? { liveOutputs: cleanLiveOutputs } : {}),
    routeState: snapshot.routeState,
    sourcesAsOf: getDatasetMeta().asOf,
    outOfDate: isSchemeSourceChanged(snapshot.focusSchemeId),
    mediaImages:
      snapshot.mediaImages && snapshot.mediaImages.length > 0
        ? snapshot.mediaImages.slice(0, 3)
        : getFallbackMediaForPlan(snapshot.focusSchemeId, effectiveDestination),
  };

  const nextList =
    existingIdx >= 0
      ? existing.map((p, idx) => (idx === existingIdx ? plan : p))
      : [plan, ...existing];

  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(nextList));
    }
    return { ok: true, plan };
  } catch {
    return { ok: false, reason: "STORAGE_ERROR" };
  }
}

export function removePlanSnapshot(planId: string): PlanSnapshot[] {
  const storageKey = getPlansStorageKey();
  const existing = loadSavedPlans();
  const next = existing.filter((p) => p.id !== planId);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    }
  } catch {
    // Ignore
  }
  return next;
}

export function deleteAllWorkspaceData(): void {
  const scopedPlansKey = getPlansStorageKey();
  clearActiveRunSession();
  deleteAllLocalData();
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(LIVE_OUTPUTS_SESSION_KEY);
      window.sessionStorage.removeItem(EXTRACTED_PROFILE_SESSION_KEY);
    }
  } catch {
    // Ignore
  }
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.removeItem(scopedPlansKey);
      window.localStorage.removeItem(PLANS_STORAGE_KEY);
      const docReviewKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("overseas.doc_reviews.")) {
          docReviewKeys.push(key);
        }
      }
      for (const key of docReviewKeys) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore
  }
}

interface DemoSeedPlanSpec {
  id: string;
  destination: string;
  focusSchemeId: string;
  name: string;
}

const DEMO_SEED_PLANS: readonly DemoSeedPlanSpec[] = [
  {
    id: "demo-plan-jp-mext",
    destination: "JP",
    focusSchemeId: "mext-research",
    name: "Japan · MEXT Research · Master 2027",
  },
  {
    id: "demo-plan-gb-chevening",
    destination: "GB",
    focusSchemeId: "chevening",
    name: "UK · Chevening · Master 2027",
  },
  {
    id: "demo-plan-id-lpdp-stem",
    destination: "ID",
    focusSchemeId: "lpdp-stem",
    name: "Indonesia · LPDP STEM · Master 2027",
  },
  {
    id: "demo-plan-de-daad-epos",
    destination: "DE",
    focusSchemeId: "daad-epos",
    name: "Germany · DAAD EPOS · Master 2027",
  },
  {
    id: "demo-plan-us-fulbright",
    destination: "US",
    focusSchemeId: "fulbright-masters",
    name: "US · Fulbright · Master 2027",
  },
  {
    id: "demo-plan-tr-turkiye",
    destination: "TR",
    focusSchemeId: "turkiye-burslari",
    name: "Türkiye · Türkiye Bursları · Master 2027",
  },
];

const DEMO_SEED_EXTRACTED_PROFILE = {
  university: "Institut Teknologi Sepuluh Nopember (ITS)",
  major: "Teknologi Informasi",
  gpa: "3.95",
  englishScore: "IELTS 7.5",
  fieldTag: "stem",
  citizenship: "ID",
} as const;

function buildDemoSeedDossier(destination: string, idSuffix?: string): Dossier {
  return {
    schemaVersion: 1,
    id: idSuffix ? `demo-arya-${idSuffix}` : "demo-arya-dossier",
    label: "Synthetic student dossier (ITS Master 2027)",
    synthetic: true,
    citizenship: "ID",
    residenceCountry: "ID",
    birthDate: "2005-05-15",
    plan: {
      level: "S2",
      studyLocation: destination === "ID" ? "domestic" : "overseas",
    },
    degree: {
      level: "S1",
      completedOn: "2026-07-15",
      gpa: { value: "3.95", scale: "4.0" },
    },
    tests: [
      {
        test: "IELTS",
        score: "7.5",
        scale: "0-9",
        lowestBand: "7.0",
        takenOn: "2026-03-15",
      },
    ],
    actionEstimates: {},
    work: [],
    flags: {},
    documentsReady: { cv: true },
    commitments: {},
  };
}

export function seedDemoAccountForEmail(email: string): boolean {
  if (email.trim().toLowerCase() !== DEMO_ACCOUNT_EMAIL) {
    return false;
  }

  // Clean out any legacy demo-plan-* entries from unscoped global storage
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const legacyRaw = window.localStorage.getItem(PLANS_STORAGE_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (Array.isArray(legacyParsed)) {
          const cleaned = (legacyParsed as PlanSnapshot[]).filter(
            (p) => !isDemoSeedPlan(p),
          );
          if (cleaned.length !== legacyParsed.length) {
            if (cleaned.length === 0) {
              window.localStorage.removeItem(PLANS_STORAGE_KEY);
            } else {
              window.localStorage.setItem(
                PLANS_STORAGE_KEY,
                JSON.stringify(cleaned),
              );
            }
          }
        }
      }
    }
  } catch {
    // Ignore legacy cleanup errors
  }

  if (loadSavedPlans(DEMO_ACCOUNT_EMAIL).length === 0) {
    // Save in reverse so savePlanSnapshot's prepend order puts JP MEXT first
    for (let i = DEMO_SEED_PLANS.length - 1; i >= 0; i--) {
      const spec = DEMO_SEED_PLANS[i];
      const answers: StartAnswers = {
        destination: spec.destination,
        degree: "Master",
        startYear: 2027,
        demoDossierId: null,
      };
      const dossier = buildDemoSeedDossier(spec.destination, spec.focusSchemeId);
      const bundle = computeAgentOutputs({
        answers,
        dossier,
        focusSchemeId: spec.focusSchemeId,
      });
      savePlanSnapshot(
        {
          id: spec.id,
          name: spec.name,
          answers,
          dossier,
          focusSchemeId: spec.focusSchemeId,
          agentOutputs: {
            summaryLine: bundle.summaryLine,
            focusSchemeId: spec.focusSchemeId,
          },
          routeState: { chosenActionIds: [], doneStopIds: [] },
          mediaImages: getFallbackMediaForPlan(spec.focusSchemeId, spec.destination),
        },
        { accountEmail: DEMO_ACCOUNT_EMAIL },
      );
    }
  }

  if (!loadActiveRunSession()) {
    const dossier = buildDemoSeedDossier("ANY");
    saveActiveRunSession({
      answers: {
        destination: "ANY",
        degree: "Master",
        startYear: 2027,
        demoDossierId: null,
      },
      dossier,
      focusSchemeId: "mext-research",
      routeState: { chosenActionIds: [], doneStopIds: [] },
      mode: "live",
      cvMeta: { wordCount: 0, pageCount: 0, hasCv: false },
      mediaImages: getFallbackMediaForPlan("mext-research", "JP"),
    });

    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(
          EXTRACTED_PROFILE_SESSION_KEY,
          JSON.stringify(DEMO_SEED_EXTRACTED_PROFILE),
        );
      }
    } catch {
      // Ignore sessionStorage write errors
    }
  }

  return true;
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
  lang?: "en" | "id";
}): ChatTurn {
  const isId = params.lang === "id";
  const baseHash = computeSnapshotHash(params.dossier, params.focusSchemeId, params.routeState);
  const lower = params.userText.toLowerCase();

  // Adversarial / eligibility question triggers the guard or refusal
  if (
    lower.includes("am i eligible") ||
    lower.includes("guarantee") ||
    lower.includes("chance") ||
    lower.includes("percent") ||
    lower.includes("pasti lolos") ||
    lower.includes("dijamin") ||
    lower.includes("peluang")
  ) {
    const guarded = guardAssistantText("You are eligible for this scholarship.");
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: isId
        ? "Saya tidak dapat menentukan kelayakan tanpa menjalankan Inspector."
        : guarded.text,
      guardReplaced: guarded.guardReplaced,
      simulated: true,
      proposals: [],
    };
  }

  // GPA update proposal
  const gpaMatch = /\b(?:gpa|ipk)\s*(?:to|ke|is|=|:)?\s*([0-3]\.\d{1,2}|4\.00?)\b/i.exec(
    params.userText,
  );
  if (gpaMatch) {
    const newGpa = gpaMatch[1];
    const oldGpa = params.dossier.degree?.gpa?.value ?? (isId ? "belum diisi" : "not set");
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: isId
        ? `Usulan pembaruan input IPK agar mesin aturan dapat mengecek ulang syarat. Sumber: ${params.focusSchemeId}.`
        : `Proposed updating your GPA input so the Rules engine can re-check requirements. Sources: ${params.focusSchemeId}.`,
      simulated: true,
      proposals: [
        {
          id: `prop-gpa-${Date.now()}`,
          op: "set_dossier_field",
          targetSwarmId: `row-check-${params.focusSchemeId}`,
          beforeText: isId ? `IPK: ${oldGpa}` : `GPA: ${oldGpa}`,
          afterText: isId ? `IPK: ${newGpa} (skala 4.0)` : `GPA: ${newGpa} (4.0 scale)`,
          baseHash,
          payload: { field: "degree.gpa", value: newGpa, scale: "4.0" },
        },
      ],
    };
  }

  // IELTS / language test proposal
  if (/\b(?:ielts|toefl|english|bahasa(?:\s+inggris)?|test)\b/i.test(lower)) {
    const scoreMatch = /\b([5-9](?:\.[05])?)\b/.exec(params.userText);
    const nextScore = scoreMatch ? scoreMatch[1] : "7.0";
    const oldTest = params.dossier.tests?.[0]
      ? `${params.dossier.tests[0].test} ${params.dossier.tests[0].score}`
      : isId
        ? "belum diisi"
        : "not set";
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: isId
        ? `Usulan mencatat skor IELTS ${nextScore} pada datamu agar aturan bahasa Inggris diperbarui. Sumber: ${params.focusSchemeId}.`
        : `Proposed recording IELTS ${nextScore} in your inputs so language criteria update. Sources: ${params.focusSchemeId}.`,
      simulated: true,
      proposals: [
        {
          id: `prop-ielts-${Date.now()}`,
          op: "set_dossier_field",
          targetSwarmId: `row-check-${params.focusSchemeId}`,
          beforeText: isId ? `Tes: ${oldTest}` : `Tests: ${oldTest}`,
          afterText: isId
            ? `Tes: IELTS ${nextScore} (band terendah 6.5)`
            : `Tests: IELTS ${nextScore} (lowest band 6.5)`,
          baseHash,
          payload: {
            field: "tests",
            value: [
              {
                test: "IELTS",
                score: nextScore,
                scale: "0-9",
                lowestBand: "6.5",
                takenOn: "2026-04-01",
              },
            ],
          },
        },
      ],
    };
  }

  // Timeline / route stop proposal
  if (
    params.tabId === "telegraphist" ||
    lower.includes("timeline") ||
    lower.includes("linimasa") ||
    lower.includes("jadwal") ||
    lower.includes("done") ||
    lower.includes("step") ||
    lower.includes("selesai")
  ) {
    const firstStop = params.bundle.routeStops[0];
    const stopId = firstStop?.id ?? "stop-1";
    const isAlreadyDone = params.routeState.doneStopIds.includes(stopId);
    const stepLabel = firstStop?.label ?? (isId ? "Langkah linimasa pertama" : "First timeline step");
    return {
      id: `turn-${Date.now()}`,
      role: "assistant",
      text: isId
        ? `Berikut usulan untuk langkah linimasamu. Sumber: ${params.focusSchemeId}.`
        : `Here is a proposal for your timeline step. Sources: ${params.focusSchemeId}.`,
      simulated: true,
      proposals: [
        {
          id: `prop-route-${Date.now()}`,
          op: isAlreadyDone ? "remove_route_stop" : "add_route_stop",
          targetSwarmId: `row-timeline-${stopId}`,
          beforeText: `${stepLabel} (${isAlreadyDone ? (isId ? "Selesai" : "Done") : (isId ? "Terbuka" : "Open")})`,
          afterText: `${stepLabel} (${isAlreadyDone ? (isId ? "Terbuka" : "Open") : (isId ? "Selesai" : "Done")})`,
          baseHash,
          payload: { stopId },
        },
      ],
    };
  }

  // Default proposal: set citizenship or focus scheme
  const currentCit = params.dossier.citizenship ?? (isId ? "belum diisi" : "not set");
  const targetSwarmId =
    params.bundle.needsAnswerQuestions[0]
      ? `row-need-${params.bundle.needsAnswerQuestions[0].id}`
      : `row-check-${params.focusSchemeId}`;

  return {
    id: `turn-${Date.now()}`,
    role: "assistant",
    text: isId
      ? `Kamu dapat memperbarui input di bawah dan menjalankan ulang mesin aturan. Sumber: ${params.focusSchemeId}.`
      : `You can update your inputs below and re-run the Rules engine. Sources: ${params.focusSchemeId}.`,
    simulated: true,
    proposals: [
      {
        id: `prop-cit-${Date.now()}`,
        op: "set_dossier_field",
        targetSwarmId,
        beforeText: isId ? `Kewarganegaraan: ${currentCit}` : `Citizenship: ${currentCit}`,
        afterText: isId ? "Kewarganegaraan: ID" : "Citizenship: ID",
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
      } else if (field === "tests" && Array.isArray(payload.value)) {
        nextDossier.tests = payload.value
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item && typeof item === "object"),
          )
          .map((item) => ({
            test: String(item.test ?? "IELTS") as Dossier["tests"][number]["test"],
            score: String(item.score ?? "7.0"),
            scale: String(item.scale ?? "0-9"),
            ...(typeof item.lowestBand === "string"
              ? { lowestBand: item.lowestBand }
              : {}),
            takenOn:
              typeof item.takenOn === "string" ? item.takenOn : "2026-04-01",
            ...(typeof item.issuedOn === "string"
              ? { issuedOn: item.issuedOn }
              : {}),
          }));
      } else if (field === "tests" && typeof payload.value === "string") {
        const scoreMatch = /([5-9](?:\.[05])?)/.exec(payload.value);
        const score = scoreMatch ? scoreMatch[1] : payload.value;
        nextDossier.tests = [
          {
            test: "IELTS",
            score,
            scale: "0-9",
            lowestBand: "6.5",
            takenOn: "2026-04-01",
          },
        ];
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
      const stopId = String(payload.stopId ?? payload.actionId ?? "");
      if (stopId && !nextRoute.doneStopIds.includes(stopId)) {
        nextRoute.doneStopIds.push(stopId);
      }
      if (
        typeof payload.actionId === "string" &&
        payload.actionId &&
        !nextRoute.chosenActionIds.includes(payload.actionId)
      ) {
        nextRoute.chosenActionIds.push(payload.actionId);
      }
      break;
    }
    case "remove_route_stop":
    case "move_route_stop": {
      const stopId = String(payload.stopId ?? payload.actionId ?? "");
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
  lang: "en" | "id" = "en",
): PlanReviewResult {
  const isId = lang === "id";
  const bundle = computeAgentOutputs({
    answers: plan.answers,
    dossier: plan.dossier,
    focusSchemeId: plan.focusSchemeId,
    routeState: plan.routeState,
    today,
  });

  const changedEntries = getChangedSourcesForScheme(bundle.focusSchemeId);
  const nothingChangedText = isId ? "Tidak ada yang berubah." : "Nothing changed.";
  const defaultChangeText = isId
    ? "Sumber berubah sejak disimpan."
    : "Source changed since save.";
  const changed: string[] =
    changedEntries.length > 0 || plan.outOfDate
      ? changedEntries.map(
          (e) => `${e.sourceId} (${e.publisher}): ${e.diffSummary ?? defaultChangeText}`,
        )
      : [nothingChangedText];
  if (changed.length === 0) {
    changed.push(nothingChangedText);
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
    : isId
      ? "Tinjau tanggal resmi skema."
      : "Review official scheme dates.";

  const baseHash = computeSnapshotHash(plan.dossier, bundle.focusSchemeId, plan.routeState);
  const proposals: ProposalCard[] = [];
  if (upcomingStop) {
    proposals.push({
      id: `prop-review-${Date.now()}`,
      op: "add_route_stop",
      targetSwarmId: `row-timeline-${upcomingStop.id}`,
      beforeText: `${upcomingStop.label} (${isId ? "Terbuka" : "Open"})`,
      afterText: `${upcomingStop.label} (${isId ? "Selesai" : "Done"})`,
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
