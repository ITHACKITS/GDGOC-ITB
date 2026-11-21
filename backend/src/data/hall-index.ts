/**
 * Build-time index for the initial /hall bundle (perf budget, spec 11.7).
 * Derived from the full dataset and the simulated source-change report by the /hall server page,
 * so the client never imports rules.json, sources.json or changes.json to draw the Stamp Drawer.
 * Server-side use only: this module imports the full dataset.
 */
import { getCatalogue } from "./catalogue";
import { getSourceChanges } from "./changes";
import { isRuleHumanVerified } from "./stamp";

export interface HallRuleStats {
  /** Encoded rule count for the scheme. */
  readonly ruleCount: number;
  /** Rules with a human verification record (stamp.ts isRuleHumanVerified). */
  readonly verifiedCount: number;
  /** Distinct `rule.verifiedAt ?? source.readAt` dates; staleness is the maximum over these. */
  readonly readDates: readonly string[];
}

export interface HallIndex {
  readonly ruleStats: Readonly<Record<string, HallRuleStats>>;
  /** Scheme ids with at least one changed source (simulated check). */
  readonly changedSchemeIds: readonly string[];
  readonly sourceChangeSummary: { readonly changed: number; readonly unchecked: number };
}

export function buildHallIndex(): HallIndex {
  const { schemes, rules, sources } = getCatalogue();
  const readAtBySource = new Map(sources.map((s) => [s.id, s.readAt]));
  const ruleStats: Record<string, HallRuleStats> = {};
  for (const scheme of schemes) {
    const own = rules.filter((r) => r.schemeId === scheme.id);
    const dates = new Set<string>();
    for (const rule of own) {
      const date = rule.verifiedAt ?? readAtBySource.get(rule.sourceId);
      if (date) dates.add(date);
    }
    ruleStats[scheme.id] = {
      ruleCount: own.length,
      verifiedCount: own.filter((r) => isRuleHumanVerified(r)).length,
      readDates: [...dates].sort(),
    };
  }
  const changes = getSourceChanges();
  const changedSchemeIds = [
    ...new Set(
      changes.entries.filter((e) => e.status === "changed").flatMap((e) => e.schemeIds),
    ),
  ];
  return {
    ruleStats,
    changedSchemeIds,
    sourceChangeSummary: { changed: changes.summary.changed, unchecked: changes.summary.unchecked },
  };
}
