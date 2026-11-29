import { describe, expect, it } from "vitest";
import {
  DEMO_DOSSIER_D1,
  DEMO_DOSSIER_FULBRIGHT,
  getReferenceCycle,
  getRulesForScheme,
  getSchemeById,
  type Dossier,
} from "@/lib/data";
import { runCheck } from "@/lib/engine";
import { buildPackingList, buildPostalRoute } from "@/lib/plan";

const AS_OF = "2026-11-20";

describe("Deterministic Planner (Packing list)", () => {
  it("lists actions for not_met, partly, and fixable unknown; never for met or not_applicable; never invents lead times", () => {
    const lpdp = getSchemeById("lpdp-share")!;
    const rules = getRulesForScheme("lpdp-share");
    const check = runCheck("lpdp-share", DEMO_DOSSIER_D1, { asOfDate: AS_OF });
    const list = buildPackingList(check, lpdp, rules, DEMO_DOSSIER_D1);

    // D1 has: lpdp-test-valid (not_met), lpdp-documents-core (partly), lpdp-return-commitment (unknown DONT_KNOW)
    expect(list.items.map((i) => i.ruleId)).toEqual([
      "lpdp-test-valid",
      "lpdp-documents-core",
      "lpdp-return-commitment",
    ]);

    // Every item has leadTimeDays === null (none sourced in seed) and honest label
    for (const item of list.items) {
      expect(item.leadTimeDays).toBeNull();
      expect(item.leadTimeLabel).toBe("Lead time not verified");
      expect(item.changesVerdictTo).toBeTruthy();
      expect(item.verdictStatus).not.toBe("met");
      expect(item.verdictStatus).not.toBe("not_applicable");
    }

    // DONT_KNOW commitment produces "Find out: ..."
    const commitItem = list.items.find((i) => i.ruleId === "lpdp-return-commitment")!;
    expect(commitItem.kind).toBe("find_out");
    expect(commitItem.label).toBe("Find out: return commitment");
    expect(commitItem.linkTarget).toBe("declaration");
  });

  it("returns empty packing list when all applicable rules are met", () => {
    const lpdp = getSchemeById("lpdp-share")!;
    const rules = getRulesForScheme("lpdp-share");
    const allGood: Dossier = {
      ...DEMO_DOSSIER_D1,
      tests: [{ test: "IELTS", score: "6.5", scale: "0-9", takenOn: "2025-05-01" }],
      documentsReady: {
        ktp: true,
        diploma_or_skl: true,
        transcript: true,
        commitment_essay: true,
      },
      commitments: { lpdp_return_and_serve: true },
    };
    const check = runCheck("lpdp-share", allGood, { asOfDate: AS_OF });
    const list = buildPackingList(check, lpdp, rules, allGood);
    expect(list.items).toEqual([]);
  });

  it("derives contextual To-Do guidance for low test scores, no test taken yet, and missing documents while keeping DEPENDS_ON_SCORE honest", () => {
    const lpdp = getSchemeById("lpdp-share")!;
    const rules = getRulesForScheme("lpdp-share");

    // Case A: student took IELTS and scored 4.5 (below 6.0 minimum)
    const lowScoreDossier: Dossier = {
      ...DEMO_DOSSIER_D1,
      tests: [{ test: "IELTS", score: "4.5", scale: "0-9", takenOn: "2025-05-01" }],
      documentsReady: {
        ktp: true,
        diploma_or_skl: true,
        transcript: false,
        commitment_essay: false,
      },
      commitments: { lpdp_return_and_serve: true },
    };
    const lowCheck = runCheck("lpdp-share", lowScoreDossier, { asOfDate: AS_OF });
    // Convention 6: score rule is not_met; validity rule stays unknown (DEPENDS_ON_SCORE) until a score qualifies
    expect(lowCheck.verdicts.filter((v) => v.status === "unknown").map((v) => v.ruleId)).toEqual([
      "lpdp-test-valid",
    ]);

    const lowPacking = buildPackingList(lowCheck, lpdp, rules, lowScoreDossier);
    const testItem = lowPacking.items.find((i) => i.ruleId === "lpdp-test-accepted-min-umum")!;
    expect(testItem).toBeDefined();
    expect(testItem.suggestedHorizon).toBe("week");
    expect(testItem.contextTitle?.en).toContain("4.5");
    expect(testItem.contextTitle?.en).toContain("6.0");
    expect(testItem.contextTitle?.id).toContain("4.5");
    // Validity rule (DEPENDS_ON_SCORE) emits its own prepare/verify action id without duplicating the score rule's id
    const validityItem = lowPacking.items.find((i) => i.ruleId === "lpdp-test-valid");
    expect(validityItem).toBeDefined();
    expect(validityItem!.actionId).toBe("prepare-lpdp-test-valid");
    expect(validityItem!.actionId).not.toBe(testItem.actionId);

    const docItem = lowPacking.items.find((i) => i.ruleId === "lpdp-documents-core")!;
    expect(docItem).toBeDefined();
    expect(docItem.suggestedHorizon).toBe("month");
    expect(docItem.contextTitle?.en).toContain("Prepare missing required documents:");

    // Case B: student has not taken a language test yet (noEnglishTestYet: true)
    const noTestDossier: Dossier = {
      ...lowScoreDossier,
      tests: [],
      flags: { ...lowScoreDossier.flags, noEnglishTestYet: true },
    };
    const noTestCheck = runCheck("lpdp-share", noTestDossier, { asOfDate: AS_OF });
    expect(noTestCheck.verdicts.find((v) => v.ruleId === "lpdp-test-accepted-min-umum")?.status).toBe("not_met");
    const noTestPacking = buildPackingList(noTestCheck, lpdp, rules, noTestDossier);
    const prepItem = noTestPacking.items.find((i) => i.ruleId === "lpdp-test-accepted-min-umum")!;
    expect(prepItem.contextTitle?.en).toContain("Prepare for and take an accepted language test");
    expect(prepItem.contextTitle?.id).toContain("Pelajari materi dan ikuti tes bahasa resmi");
  });
});

describe("Deterministic Telegraphist (Postal route)", () => {
  it("emits dashed Last cycle (reference) stop for Closed and Unconfirmed cycles", () => {
    const lpdp = getSchemeById("lpdp-share")!;
    const lpdpCycle = getReferenceCycle("lpdp-share")!;
    const daad = getSchemeById("daad-epos")!;
    const daadCycle = getReferenceCycle("daad-epos")!;

    const route = buildPostalRoute({
      entries: [
        { scheme: lpdp, cycle: lpdpCycle },
        { scheme: daad, cycle: daadCycle },
      ],
      dossier: DEMO_DOSSIER_D1,
      nowIso: "2026-11-20T00:00:00Z",
    });

    expect(route.datedStops).toEqual([]);
    expect(route.referenceStops).toHaveLength(2);
    expect(route.referenceStops[0].dashed).toBe(true);
    expect(route.referenceStops[0].state).toBe("reference");
    expect(route.referenceStops[0].label).toContain("Last cycle (reference):");
    expect(route.referenceStops[0].label).toContain("Not a deadline.");
  });

  it("places chosen actions at closeAt - userEstimateDays and leaves unestimated actions under Date not set", () => {
    const ful = getSchemeById("fulbright-masters")!;
    const fulCycle = getReferenceCycle("fulbright-masters")!;
    const fulRules = getRulesForScheme("fulbright-masters");
    const dossierWithEstimate: Dossier = {
      ...DEMO_DOSSIER_FULBRIGHT,
      actionEstimates: {
        "ful-collect-letters": 30, // 2027-02-15 minus 30 days = 2027-01-16
      },
    };
    const check = runCheck("fulbright-masters", dossierWithEstimate, { asOfDate: AS_OF });
    const packing = buildPackingList(check, ful, fulRules, dossierWithEstimate);

    // Choose both ful-collect-letters (estimated 30 days) and verify-ful-leadership (no estimate)
    const chosenIds = packing.items.map((i) => i.actionId);
    const route = buildPostalRoute({
      entries: [
        {
          scheme: ful,
          cycle: fulCycle,
          packingItems: packing.items,
          chosenActionIds: chosenIds,
        },
      ],
      dossier: dossierWithEstimate,
      nowIso: "2026-11-20T00:00:00Z",
    });

    const estimatedStop = route.datedStops.find((s) => s.actionId === "ful-collect-letters")!;
    expect(estimatedStop).toBeDefined();
    expect(estimatedStop.date).toBe("2027-01-16");
    expect(estimatedStop.isUserEstimate).toBe(true);
    expect(estimatedStop.estimateNote).toBe("Your estimate, not from a source");
    expect(estimatedStop.state).toBe("upcoming");

    const closeStop = route.datedStops.find((s) => s.kind === "deadline")!;
    expect(closeStop.date).toBe("2027-02-15");
    // Chronological order: action (2027-01-16) precedes close (2027-02-15)
    expect(route.datedStops.indexOf(estimatedStop)).toBeLessThan(
      route.datedStops.indexOf(closeStop),
    );

    // Unestimated action goes to undatedStops
    expect(route.undatedStops.length).toBe(1);
    expect(route.undatedStops[0].date).toBeNull();
    expect(route.undatedStops[0].state).toBe("undated");

    // Overdue and done states computed cleanly
    const routeLater = buildPostalRoute({
      entries: [
        {
          scheme: ful,
          cycle: fulCycle,
          packingItems: packing.items,
          chosenActionIds: ["ful-collect-letters"],
        },
      ],
      dossier: dossierWithEstimate,
      doneStopIds: [estimatedStop.id],
      nowIso: "2027-01-20T00:00:00Z",
    });
    expect(
      routeLater.datedStops.find((s) => s.actionId === "ful-collect-letters")!.state,
    ).toBe("done");

    const routeOverdue = buildPostalRoute({
      entries: [
        {
          scheme: ful,
          cycle: fulCycle,
          packingItems: packing.items,
          chosenActionIds: ["ful-collect-letters"],
        },
      ],
      dossier: dossierWithEstimate,
      nowIso: "2027-01-20T00:00:00Z",
    });
    expect(
      routeOverdue.datedStops.find((s) => s.actionId === "ful-collect-letters")!.state,
    ).toBe("overdue");
  });
});
