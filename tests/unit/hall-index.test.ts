import { describe, expect, it } from "vitest";
import {
  getRulesForScheme,
  getShippedSchemes,
  isRuleHumanVerified,
  isSchemeSourceChanged,
  getSourceChanges,
} from "@/lib/data";
import { buildHallIndex } from "@/lib/data/hall-index";
import { getSchemeMaxStaleDays } from "@/components/hall-helpers-data";
import { staleDays } from "@/lib/engine/dates";

const TODAYS = ["2026-11-20", "2027-06-01", "2025-01-01"];

describe("hall index (build-time slice that replaces the rule catalogue in the initial /hall bundle)", () => {
  const index = buildHallIndex();

  it("covers every shipped scheme with the counts the full rule catalogue gives", () => {
    for (const scheme of getShippedSchemes()) {
      const rules = getRulesForScheme(scheme.id);
      const stats = index.ruleStats[scheme.id];
      expect(stats, scheme.id).toBeDefined();
      expect(stats.ruleCount).toBe(rules.length);
      expect(stats.verifiedCount).toBe(rules.filter((r) => isRuleHumanVerified(r)).length);
    }
  });

  it("gives the same maximum staleness as the full rule catalogue", () => {
    for (const scheme of getShippedSchemes()) {
      for (const today of TODAYS) {
        let fromIndex: number | null = null;
        for (const date of index.ruleStats[scheme.id].readDates) {
          const days = staleDays(date, today);
          if (days !== null && (fromIndex === null || days > fromIndex)) fromIndex = days;
        }
        expect(fromIndex, `${scheme.id} @ ${today}`).toBe(getSchemeMaxStaleDays(getRulesForScheme(scheme.id), today));
      }
    }
  });

  it("lists exactly the schemes whose source changed and the report summary counts", () => {
    const changed = getShippedSchemes()
      .filter((s) => isSchemeSourceChanged(s.id))
      .map((s) => s.id)
      .sort();
    expect([...index.changedSchemeIds].sort()).toEqual(changed);
    const report = getSourceChanges();
    expect(index.sourceChangeSummary).toEqual({
      changed: report.summary.changed,
      unchecked: report.summary.unchecked,
    });
  });
});
