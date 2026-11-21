/**
 * Client-safe reader for data/changes.json (Step 5b simulated source-change output).
 * Zero node:fs calls — uses a static JSON import so static prerendering and browser bundles stay clean.
 */
import changesJson from "@/data/changes.json";

export type SourceChangeStatus = "changed" | "unchanged" | "unchecked";

export interface SourceChangeEntry {
  readonly sourceId: string;
  readonly url: string;
  readonly publisher: string;
  readonly checkMethod: "fetch" | "browser" | "manual";
  readonly schemeIds: readonly string[];
  readonly affectedRuleIds: readonly string[];
  readonly status: SourceChangeStatus;
  readonly baselineHash: string | null;
  readonly currentHash: string | null;
  readonly diffSummary: string | null;
  readonly simulated: boolean;
  readonly changeType: string | null;
  readonly latencyMs: number | null;
  readonly reason?: string;
}

export interface SourceChangesSummary {
  readonly total: number;
  readonly changed: number;
  readonly unchanged: number;
  readonly unchecked: number;
}

export interface SourceChangesReport {
  readonly simulated: true;
  readonly checkedAt: string;
  readonly dataVersion: string;
  readonly summary: SourceChangesSummary;
  readonly entries: readonly SourceChangeEntry[];
}

const CHANGES = changesJson as unknown as SourceChangesReport;

const ENTRY_BY_SOURCE = new Map<string, SourceChangeEntry>(
  CHANGES.entries.map((entry) => [entry.sourceId, entry]),
);

const CHANGED_BY_SCHEME = new Map<string, SourceChangeEntry[]>();
const CHANGED_RULE_IDS = new Set<string>();

for (const entry of CHANGES.entries) {
  if (entry.status !== "changed") continue;
  for (const schemeId of entry.schemeIds) {
    const list = CHANGED_BY_SCHEME.get(schemeId) ?? [];
    list.push(entry);
    CHANGED_BY_SCHEME.set(schemeId, list);
  }
  for (const ruleId of entry.affectedRuleIds) {
    CHANGED_RULE_IDS.add(ruleId);
  }
}

export function getSourceChanges(): SourceChangesReport {
  return CHANGES;
}

export function getSourceChangeEntry(sourceId: string): SourceChangeEntry | undefined {
  return ENTRY_BY_SOURCE.get(sourceId);
}

/**
 * Returns the source-change status for a sourceId.
 * Unknown or missing entries always return "unchecked" — never "unchanged".
 */
export function getSourceChangeStatus(sourceId: string): SourceChangeStatus {
  return ENTRY_BY_SOURCE.get(sourceId)?.status ?? "unchecked";
}

export function isSchemeSourceChanged(schemeId: string): boolean {
  const changed = CHANGED_BY_SCHEME.get(schemeId);
  return changed !== undefined && changed.length > 0;
}

export function getChangedSourcesForScheme(schemeId: string): readonly SourceChangeEntry[] {
  return CHANGED_BY_SCHEME.get(schemeId) ?? [];
}

export function isRuleSourceChanged(ruleId: string): boolean {
  return CHANGED_RULE_IDS.has(ruleId);
}
