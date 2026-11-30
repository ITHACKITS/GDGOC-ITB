import type {
  CheckResult,
  Cycle,
  Dossier,
  Proposal,
  ProposalOp,
  RouteStop,
  Rule,
  Scheme,
  Verdict,
} from "@/lib/data/schemas";
import type { PackingItem, PackingListResult, PostalRouteResult } from "@/lib/plan";

export * from "../../../shared/src/index";
export type {
  CheckResult,
  Cycle,
  Dossier,
  PackingItem,
  PackingListResult,
  PostalRouteResult,
  Proposal,
  ProposalOp,
  RouteStop,
  Rule,
  Scheme,
  Verdict,
};

export interface NeedsAnswerQuestion {
  readonly id: string;
  readonly field: string;
  readonly label: string;
  readonly kind: string;
  readonly options?: readonly string[];
  readonly ruleId: string;
}

export interface InspectorSchemeRow {
  readonly schemeId: string;
  readonly schemeName: string;
  readonly shortName: string;
  readonly countryText: string;
  readonly destinations: readonly string[];
  readonly level: string;
  readonly officialUrl?: string;
  readonly check: CheckResult;
  readonly metCount: number;
  readonly notMetCount: number;
  readonly unknownCount: number;
  readonly needsAnswerQuestions: readonly NeedsAnswerQuestion[];
  readonly sourceChangedOn?: string | null;
}

export interface InspectorOutput {
  readonly focusSchemeId: string;
  readonly summaryLine: string;
  readonly schemes: readonly InspectorSchemeRow[];
  readonly checksBySchemeId: Readonly<Record<string, CheckResult>>;
  readonly evaluatedOn: string;
}

export interface PlannerOutput {
  readonly focusSchemeId: string;
  readonly bySchemeId: Readonly<Record<string, PackingListResult>>;
  readonly items: readonly PackingItem[];
}

export interface TelegraphistOutput {
  readonly focusSchemeId: string;
  readonly bySchemeId: Readonly<Record<string, PostalRouteResult>>;
  readonly stops: readonly RouteStop[];
  readonly asOfDate: string;
  readonly feasibilityStatus?: "feasible" | "tight" | "unrealistic_for_cycle" | "unscheduled";
  readonly slackDays?: number | null;
}

export interface CartographerCostRow {
  readonly id: string;
  readonly schemeId: string;
  readonly schemeShortName: string;
  readonly costType: string;
  readonly scope: string;
  readonly sourceId: string;
  readonly sourceUrl: string;
  readonly asOfDate: string;
  readonly verified: false;
}

export interface CartographerOutput {
  readonly focusSchemeId: string;
  readonly bySchemeId: Readonly<Record<string, readonly CartographerCostRow[]>>;
  readonly rows: readonly CartographerCostRow[];
}

export interface ExaminerSectionMatch {
  readonly id: string;
  readonly section: string;
  readonly status: "Checked" | "cannot verify";
  readonly exactQuote: string | null;
  readonly note: string;
}

export interface ExaminerOutput {
  readonly hasCvText: boolean;
  readonly pageCount: number;
  readonly wordCount: number;
  readonly refereeCount: number;
  readonly sections: readonly ExaminerSectionMatch[];
  readonly prefillSummary: readonly string[];
  readonly capabilityLabel: "AI assistant";
  readonly simulated: boolean;
}

import type { CommunityLinkItem } from "../data/community-links";

export interface CommunityOutput {
  readonly status: "Ready" | "Not open yet";
  readonly label: string;
  readonly items: readonly CommunityLinkItem[];
}

export interface PostmasterOutput {
  readonly summaryLine: string;
  readonly focusSchemeId: string;
  readonly mode: "live" | "simulated";
}

export interface AgentOutputsBundle {
  readonly postmaster?: PostmasterOutput;
  readonly inspector?: InspectorOutput;
  readonly planner?: PlannerOutput;
  readonly telegraphist?: TelegraphistOutput;
  readonly cartographer?: CartographerOutput;
  readonly examiner?: ExaminerOutput;
  readonly community?: CommunityOutput;
  readonly [key: string]: unknown;
}

export const HONESTY_STRINGS = {
  "chip.unverified": "Unverified",
  "chip.simulated": "Simulated",
  "chip.ai": "AI-made",
  "chip.rules": "Rules engine",
  "chip.zero": "0 Verified",
  "landing.chip3": "No percent scores",
  "elig.note": "Not an eligibility decision.",
  "elig.guard": "I cannot determine eligibility without running the Inspector.",
  "elig.guard.flag": "Replaced: unsupported eligibility claim",
  "ai.disclosure":
    "Verdicts come from a rules engine that applies published requirements. Each requirement shows its source and whether a person has re-read it. AI helps explain, plan and chat. It does not decide, and the scholarship provider always makes the final decision.",
  "cv.consent": "I agree to process my CV here only. Delete anytime.",
  "cv.delete": "Delete CV",
  "data.delete": "Delete my data",
  "chat.privacy": "No names, IDs or contacts.",
  "chat.scrub": "Some details were removed before sending.",
  "chat.stale": "This changed since the Postmaster suggested it. Ask again.",
  "chat.invalid": "This change could not be checked, so it was not offered.",
  "swarm.note": "Pointers are decoration. The app makes the change after you press Apply.",
  "slip.changed": "Changed",
  "slip.restored": "Restored",
  "tab.empty": "Not open yet",
  "srv.down": "Server not reachable. Try the demo.",
} as const;

export const DESTINATION_OPTIONS = [
  { code: "ANY", label: "Any" },
  { code: "GB", label: "UK" },
  { code: "US", label: "USA" },
  { code: "AU", label: "Australia" },
  { code: "JP", label: "Japan" },
  { code: "DE", label: "Germany" },
  { code: "EU", label: "Europe" },
  { code: "NZ", label: "New Zealand" },
  { code: "KR", label: "Korea" },
  { code: "HU", label: "Hungary" },
  { code: "TR", label: "Türkiye" },
  { code: "ID", label: "Indonesia" },
] as const;
