// Static workspace constants: agent roster, destination options and storage keys.
// Kept free of the rules engine, dataset and zod so shell components (PostcardArt, page
// transition) do not pull them into every route's first-load JavaScript.
import type { IsoDate } from "@/lib/data";
import schemesJson from "@/data/dataset/schemes.json";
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

export type AgentStatusWord = "Waiting" | "Working" | "Done" | "Error";

export const ACCOUNT_STORAGE_KEY = "overseas.account";
export const PLANS_STORAGE_KEY = "overseas.plans";
export const ACTIVE_RUN_SESSION_KEY = "overseas.active_run";
export const LIVE_OUTPUTS_SESSION_KEY = "overseas.live_outputs";
export const EXTRACTED_PROFILE_SESSION_KEY = "overseas.extracted_profile";
export const DEMO_ACCOUNT_EMAIL = "arya@overseas.id";
export const MAX_SAVED_PLANS = 20;
/** @deprecated Fixed fallback kept for old imports; the app uses getToday() (real date). */
export const DEFAULT_TODAY: IsoDate = "2026-08-28";

let todayOverride: IsoDate | null = null;

/** Test hook: pin the date the office tabs use (null restores the real date). */
export function setTodayOverride(value: IsoDate | null): void {
  todayOverride = value;
}

/**
 * The date the office tabs compute with: the real current date (UTC calendar day), unless pinned by
 * `setTodayOverride` or by `window.__OVERSEAS_TODAY__` (set before load by an e2e init script).
 */
export function getToday(): IsoDate {
  if (todayOverride) return todayOverride;
  if (typeof window !== "undefined") {
    const injected = (window as unknown as { __OVERSEAS_TODAY__?: unknown }).__OVERSEAS_TODAY__;
    if (typeof injected === "string" && /^\d{4}-\d{2}-\d{2}$/.test(injected)) return injected;
  }
  return new Date().toISOString().slice(0, 10);
}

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

export const KNOWN_AGENT_IDS = new Set<string>(AGENT_ROSTER.map((a) => a.id));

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

const SCHEME_DESTINATIONS = new Map<string, readonly string[]>(
  (schemesJson as ReadonlyArray<{ id: string; destinations: string[] }>).map((s) => [
    s.id,
    s.destinations,
  ]),
);

export function resolveEffectiveDestination(
  answersDestination: string,
  focusSchemeId?: string,
): string {
  const upper = (answersDestination || "ANY").toUpperCase();
  const destinations = focusSchemeId ? SCHEME_DESTINATIONS.get(focusSchemeId) : undefined;
  if (destinations) {
    const specificDest = destinations.find((d) => d !== "GLOBAL");
    if (specificDest) {
      const isGlobalDual = destinations.includes("GLOBAL");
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
