import { describe, expect, it } from "vitest";
import ageSuite from "./age.golden.json";
import gpaSuite from "./gpa.golden.json";
import testSuite from "./test.golden.json";
import docYearsHoursSuite from "./doc-years-hours.golden.json";
import typesSuite from "./types.golden.json";
import demoExpected from "@/data/fixtures/profiles/demo-lpdp-umum-unverified.expected.json";
import {
  DEMO_DOSSIER_D2,
  createEmptyDossier,
  getCycleById,
  getReferenceCycle,
  getRulesForScheme,
  getSchemeById,
  stampFace,
  type Cycle,
  type Dossier,
  type Rule,
} from "@/lib/data";
import {
  ageOnDate,
  cycleStatus,
  evaluateScheme,
  formatExplainSummary,
  formatInstantForViewer,
  formatReasonLine,
  staleDays,
  staleLabel,
} from "@/lib/engine";
import { buildPackingList, buildPostalRoute } from "@/lib/plan";

const AS_OF = "2026-11-20";

type PartialDossier = Partial<Omit<Dossier, "schemaVersion" | "id" | "label" | "synthetic">>;

interface ExpectedVerdict {
  status: string;
  reasonCode: string;
  verified?: boolean;
  effectiveSeverity?: string;
  totalHours?: number;
  spanMonths?: number;
  shortfallHours?: number;
  excludedBeforeDegreeHours?: number;
}

interface GoldenCase {
  id: string;
  schemeId: string;
  ruleId?: string;
  verifiedFixture?: boolean;
  cycleOverride?: { referenceDates?: Partial<Cycle["referenceDates"]> };
  ruleParamsOverride?: Record<string, unknown>;
  dossier: PartialDossier;
  expect?: ExpectedVerdict;
  expectRules?: Record<string, ExpectedVerdict>;
}

function makeDossier(partial: PartialDossier): Dossier {
  const base = createEmptyDossier("golden-fixture");
  return {
    ...base,
    ...partial,
    plan: partial.plan ? { ...partial.plan } : undefined,
    degree: partial.degree ? { ...partial.degree } : undefined,
    tests: partial.tests ?? [],
    work: partial.work ?? [],
    flags: partial.flags ?? {},
    documentsReady: partial.documentsReady ?? {},
    commitments: partial.commitments ?? {},
  };
}

function makeVerifiedRule(rule: Rule): Rule {
  return {
    ...rule,
    confidence: "high",
    verifiedAt: AS_OF,
    verifiedBy: ["fixture-reviewer"],
  };
}

function makeUnverifiedRule(rule: Rule): Rule {
  const copy = { ...rule } as Record<string, unknown>;
  delete copy.verifiedAt;
  delete copy.verifiedBy;
  return { ...(copy as unknown as Rule), confidence: "medium" };
}

function runGoldenCase(c: GoldenCase) {
  const scheme = getSchemeById(c.schemeId)!;
  expect(scheme, `${c.id}: scheme ${c.schemeId}`).toBeDefined();
  const baseCycle = getReferenceCycle(c.schemeId)!;
  const cycle: Cycle = c.cycleOverride
    ? {
        ...baseCycle,
        referenceDates: { ...baseCycle.referenceDates, ...c.cycleOverride.referenceDates },
      }
    : baseCycle;

  const rules: Rule[] = getRulesForScheme(c.schemeId).map((r) => {
    let next =
      c.verifiedFixture === false
        ? makeUnverifiedRule(r)
        : c.verifiedFixture && r.confidence === "high"
          ? makeVerifiedRule(r)
          : r;
    if (c.ruleParamsOverride && c.ruleId === r.id) {
      next = { ...next, params: { ...next.params, ...c.ruleParamsOverride } as Rule["params"] };
    }
    return next;
  });

  const dossier = makeDossier(c.dossier);
  const result = evaluateScheme(scheme, cycle, rules, dossier, { asOfDate: AS_OF });

  const checkOne = (ruleId: string, exp: ExpectedVerdict) => {
    const v = result.verdicts.find((x) => x.ruleId === ruleId);
    expect(v, `${c.id}: verdict for ${ruleId}`).toBeDefined();
    expect(v!.status, `${c.id} (${ruleId}) status`).toBe(exp.status);
    expect(v!.reasonCode, `${c.id} (${ruleId}) reasonCode`).toBe(exp.reasonCode);
    if (exp.verified !== undefined) {
      expect(v!.verified, `${c.id} (${ruleId}) verified`).toBe(exp.verified);
    }
    if (exp.effectiveSeverity !== undefined) {
      expect(v!.effectiveSeverity, `${c.id} (${ruleId}) effectiveSeverity`).toBe(
        exp.effectiveSeverity,
      );
    }
    if (exp.totalHours !== undefined) {
      expect(v!.inputsUsed.totalHours).toBe(exp.totalHours);
    }
    if (exp.spanMonths !== undefined) {
      expect(v!.inputsUsed.spanMonths).toBe(exp.spanMonths);
    }
    if (exp.shortfallHours !== undefined) {
      expect(v!.inputsUsed.shortfallHours).toBe(exp.shortfallHours);
    }
    if (exp.excludedBeforeDegreeHours !== undefined) {
      expect(v!.inputsUsed.excludedBeforeDegreeHours).toBe(exp.excludedBeforeDegreeHours);
    }
  };

  if (c.ruleId && c.expect) {
    checkOne(c.ruleId, c.expect);
  }
  if (c.expectRules) {
    for (const [ruleId, exp] of Object.entries(c.expectRules)) {
      checkOne(ruleId, exp);
    }
  }
}

const ALL_DATA_SUITES = [
  ageSuite,
  gpaSuite,
  testSuite,
  docYearsHoursSuite,
  typesSuite,
] as const;

for (const suite of ALL_DATA_SUITES) {
  describe(`Golden suite: ${suite.suite}`, () => {
    for (const c of suite.cases as GoldenCase[]) {
      it(c.id, () => {
        runGoldenCase(c);
      });
    }
  });
}

describe("Golden suite: AGE leap-day unit boundary (G-AGE-6)", () => {
  it("G-AGE-6: born 2000-02-29 is 26 on 2027-02-28 and 27 on 2027-03-01", () => {
    expect(ageOnDate("2000-02-29", "2027-02-28")).toBe(26);
    expect(ageOnDate("2000-02-29", "2027-03-01")).toBe(27);
  });
});

describe("Golden suite: SUMMARY and CAP (G-SUM-1..G-SUM-7)", () => {
  const lpdpScheme = getSchemeById("lpdp-share")!;
  const lpdpCycle = getReferenceCycle("lpdp-share")!;
  const lpdpBaseRules = getRulesForScheme("lpdp-share");
  const lpdpVerifiedHighRules = lpdpBaseRules.map((r) =>
    r.confidence === "high" ? makeVerifiedRule(r) : r,
  );

  it("G-SUM-1: LPDP umum S2, born 1990-12-31, other verified blockers met -> blocked", () => {
    const res = evaluateScheme(lpdpScheme, lpdpCycle, lpdpVerifiedHighRules, DEMO_DOSSIER_D2, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).toBe("blocked");
  });

  it("G-SUM-2: one verified blocker not_met, another unknown -> blocked (not_met wins)", () => {
    const d: Dossier = { ...DEMO_DOSSIER_D2, citizenship: null };
    const res = evaluateScheme(lpdpScheme, lpdpCycle, lpdpVerifiedHighRules, d, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).toBe("blocked");
  });

  it("G-SUM-3: all verified blockers met except one unknown -> needs_info", () => {
    const d: Dossier = { ...DEMO_DOSSIER_D2, birthDate: "1995-01-01", citizenship: null };
    const res = evaluateScheme(lpdpScheme, lpdpCycle, lpdpVerifiedHighRules, d, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).toBe("needs_info");
    expect(res.summary.reason).toBeUndefined();
  });

  it("G-SUM-4: all verified blockers met -> no_blockers_found", () => {
    const d: Dossier = { ...DEMO_DOSSIER_D2, birthDate: "1995-01-01" };
    const res = evaluateScheme(lpdpScheme, lpdpCycle, lpdpVerifiedHighRules, d, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).toBe("no_blockers_found");
    expect(res.summary.unverifiedMissingOrUnknown).toBe(0);
  });

  it("G-SUM-5: Fulbright (every rule medium), any answers -> needs_info NO_VERIFIED_RULES", () => {
    const fulScheme = getSchemeById("fulbright-masters")!;
    const fulCycle = getReferenceCycle("fulbright-masters")!;
    const fulRules = getRulesForScheme("fulbright-masters").map(makeUnverifiedRule);
    const res = evaluateScheme(fulScheme, fulCycle, fulRules, DEMO_DOSSIER_D2, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).toBe("needs_info");
    expect(res.summary.reason).toBe("NO_VERIFIED_RULES");
  });

  it("G-SUM-6: lpdp-prior-degree (medium) not_met, all verified blockers met -> no_blockers_found, unverifiedMissingOrUnknown=1", () => {
    const d: Dossier = {
      ...DEMO_DOSSIER_D2,
      birthDate: "1995-01-01",
      degree: { ...DEMO_DOSSIER_D2.degree, level: "S2" },
    };
    const rulesWithUnverifiedPrior = lpdpVerifiedHighRules.map((r) =>
      r.id === "lpdp-prior-degree" ? makeUnverifiedRule(r) : r,
    );
    const res = evaluateScheme(lpdpScheme, lpdpCycle, rulesWithUnverifiedPrior, d, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).toBe("no_blockers_found");
    expect(res.summary.unverifiedMissingOrUnknown).toBe(1);
  });

  it("G-SUM-7: G-SUM-1 data but lpdp-age-umum without verifiedAt -> not blocked (cap to required)", () => {
    const rulesWithoutVerifiedAge = lpdpVerifiedHighRules.map((r) =>
      r.id === "lpdp-age-umum" ? makeUnverifiedRule(r) : r,
    );
    const res = evaluateScheme(lpdpScheme, lpdpCycle, rulesWithoutVerifiedAge, DEMO_DOSSIER_D2, {
      asOfDate: AS_OF,
    });
    expect(res.summary.tag).not.toBe("blocked");
    expect(res.summary.tag).toBe("no_blockers_found");
    expect(res.summary.unverifiedMissingOrUnknown).toBe(1);
  });
});

describe("Golden suite: CYCLE, STALE, TZ (G-CYC-1..G-CYC-8, G-STALE-1, G-TZ-1)", () => {
  const fulCyc = getCycleById("fulbright-masters-2027")!;
  const aasCyc = getCycleById("australia-awards-2028")!;
  const daadCyc = getCycleById("daad-epos-2026-27")!;

  it("G-CYC-1 & G-CYC-2: Fulbright closeEndOfMinute boundary", () => {
    expect(cycleStatus(fulCyc, "2027-02-15T16:59:30Z")).toBe("open");
    expect(cycleStatus(fulCyc, "2027-02-15T17:00:00Z")).toBe("closed");
  });

  it("G-CYC-3..G-CYC-5: AAS expected -> open -> closed exact instant", () => {
    expect(cycleStatus(aasCyc, "2026-11-20T00:00:00Z")).toBe("expected");
    expect(cycleStatus(aasCyc, "2027-01-31T16:59:00Z")).toBe("expected");
    expect(cycleStatus(aasCyc, "2027-01-31T17:00:00Z")).toBe("open");
    expect(cycleStatus(aasCyc, "2027-04-28T03:59:59Z")).toBe("open");
    expect(cycleStatus(aasCyc, "2027-04-28T04:00:00Z")).toBe("closed");
  });

  it("G-CYC-6..G-CYC-8: unconfirmed cycles", () => {
    expect(cycleStatus(daadCyc, "2026-11-20T00:00:00Z")).toBe("unconfirmed");
    const fulWithoutOverride: Cycle = { ...fulCyc };
    delete fulWithoutOverride.statusOverride;
    // G-CYC-7 (W10): a close date alone counts as open only within 120 days of the close; further out
    // the opening is unknown, so it stays unconfirmed (the route still shows the dated deadline).
    expect(cycleStatus(fulWithoutOverride, "2027-01-10T00:00:00Z")).toBe("open");
    expect(cycleStatus(fulWithoutOverride, "2026-08-01T00:00:00Z")).toBe("unconfirmed");
    expect(cycleStatus(fulWithoutOverride, "2027-02-16T00:00:00Z")).toBe("closed");
    // An explicit provider override still wins.
    expect(
      cycleStatus({ ...fulWithoutOverride, statusOverride: "unconfirmed" }, "2027-01-10T00:00:00Z"),
    ).toBe("unconfirmed");
    const pastOpenOnly: Cycle = {
      id: "past-open-only",
      schemeId: "lpdp-share",
      label: "Test",
      openAt: "2026-01-01T00:00:00Z",
      displayTimezone: "UTC",
      referenceDates: {},
      stages: [],
      sourceIds: [],
      confidence: "medium",
    };
    expect(cycleStatus(pastOpenOnly, "2026-11-20T00:00:00Z")).toBe("unconfirmed");
  });

  it("G-STALE-1: hidden at 180 days, shown at 181 days", () => {
    expect(staleDays("2026-05-24", "2026-11-20")).toBe(180);
    expect(staleLabel("2026-05-24", "2026-11-20")).toBeNull();
    expect(staleDays("2026-05-23", "2026-11-20")).toBe(181);
    expect(staleLabel("2026-05-23", "2026-11-20")).toBe("Not re-read for 181 days");
  });

  it("G-TZ-1: Fulbright close shown in provider WIB and viewer UTC-5", () => {
    const formatted = formatInstantForViewer(
      fulCyc.closeAt!,
      fulCyc.displayTimezone,
      -5 * 60,
    );
    expect(formatted.providerText).toBe("2027-02-15 23:59 WIB");
    expect(formatted.viewerText).toBe("2027-02-15 11:59 (UTC-5)");
  });
});

describe("Golden suite: STAMP (G-STAMP-1..G-STAMP-4)", () => {
  const lpdp = getSchemeById("lpdp-share")!;
  const lpdpRules = getRulesForScheme("lpdp-share").map(makeUnverifiedRule);
  const manaaki = getSchemeById("manaaki-nz")!;

  it("G-STAMP-1: lpdp-share with 0 verified", () => {
    const face = stampFace(lpdp, lpdpRules, "closed");
    expect(face.numeral).toBe(12);
    expect(face.caption).toBe("0 verified by a person");
    expect(face.isUnverifiedFrame).toBe(true);
  });

  it("G-STAMP-2: lpdp-share with 1 verified rule keeps numeral N and updates caption", () => {
    const withOneVerified = lpdpRules.map((r, i) => (i === 0 ? makeVerifiedRule(r) : r));
    const face = stampFace(lpdp, withOneVerified, "closed");
    expect(face.numeral).toBe(12);
    expect(face.caption).toBe("1 verified by a person");
    expect(face.isUnverifiedFrame).toBe(false);
  });

  it("G-STAMP-3 & G-STAMP-4: Tier C dash and accessible name without numbers", () => {
    const faceC = stampFace(manaaki, [], "closed");
    expect(faceC.numeral).toBeNull();
    expect(faceC.displayNumeral).toBe("—");
    expect(faceC.caption).toBe("Listing only, no rules encoded");
    expect(faceC.accessibleName).toBe("Manaaki NZ, listing only, condition Closed");
    expect(faceC.accessibleName).not.toMatch(/\d/);

    const faceA = stampFace(lpdp, lpdpRules, "closed");
    expect(faceA.accessibleName).toBe(
      "LPDP SHARE, Indonesia, 12 rules, 0 verified by a person, condition Closed",
    );
  });
});

describe("Golden suite: Demo fixtures (G-DEMO-1 & G-DEMO-2)", () => {
  const lpdpScheme = getSchemeById("lpdp-share")!;
  const lpdpCycle = getReferenceCycle("lpdp-share")!;
  const lpdpRules = getRulesForScheme("lpdp-share");

  it("G-DEMO-1: unverified D2 matches demo-lpdp-umum-unverified.expected.json", () => {
    const unverifiedLpdpRules = lpdpRules.map(makeUnverifiedRule);
    const res = evaluateScheme(lpdpScheme, lpdpCycle, unverifiedLpdpRules, DEMO_DOSSIER_D2, {
      asOfDate: demoExpected.asOfDate,
    });
    expect(res.summary).toEqual(demoExpected.unverified.summary);
    for (const [ruleId, exp] of Object.entries(demoExpected.unverified.verdicts)) {
      const v = res.verdicts.find((x) => x.ruleId === ruleId)!;
      expect(v.status, ruleId).toBe(exp.status);
      expect(v.reasonCode, ruleId).toBe(exp.reasonCode);
    }
    const packing = buildPackingList(res, lpdpScheme, unverifiedLpdpRules, DEMO_DOSSIER_D2);
    expect(packing.items.map((i) => i.actionId)).toEqual(
      demoExpected.unverified.packingActionIds,
    );
    const route = buildPostalRoute({
      entries: [
        {
          scheme: lpdpScheme,
          cycle: lpdpCycle,
          packingItems: packing.items,
          chosenActionIds: packing.items.map((i) => i.actionId),
        },
      ],
      dossier: DEMO_DOSSIER_D2,
      nowIso: `${demoExpected.asOfDate}T00:00:00Z`,
    });
    expect(route.referenceStops.length > 0).toBe(demoExpected.unverified.routeHasReferenceStop);
  });

  it("G-DEMO-2: verified D2 produces blocked summary and exact age reason line", () => {
    const verifiedRules = lpdpRules.map((r) =>
      r.confidence === "high" ? makeVerifiedRule(r) : r,
    );
    const res = evaluateScheme(lpdpScheme, lpdpCycle, verifiedRules, DEMO_DOSSIER_D2, {
      asOfDate: demoExpected.asOfDate,
    });
    expect(res.summary).toEqual(demoExpected.verified.summary);
    const ageVerdict = res.verdicts.find((v) => v.ruleId === "lpdp-age-umum")!;
    expect(ageVerdict.status).toBe(demoExpected.verified.ageVerdict.status);
    expect(ageVerdict.effectiveSeverity).toBe(demoExpected.verified.ageVerdict.effectiveSeverity);
    expect(formatReasonLine(ageVerdict)).toBe(demoExpected.verified.ageVerdict.reasonLine);
    expect(formatExplainSummary(ageVerdict)).toBe(
      `Missing: ${demoExpected.verified.ageVerdict.reasonLine}`,
    );
  });
});

describe("Golden coverage target (§0.14): every §0.6 rule type has at least 3 golden cases", () => {
  it("counts >= 3 golden assertions per params.type across all 13 rule types", () => {
    const counts = new Map<string, number>();
    for (const suite of ALL_DATA_SUITES) {
      for (const c of suite.cases as GoldenCase[]) {
        const rules = getRulesForScheme(c.schemeId);
        const byId = new Map(rules.map((r) => [r.id, r]));
        if (c.ruleId) {
          const r = byId.get(c.ruleId);
          if (r) counts.set(r.params.type, (counts.get(r.params.type) ?? 0) + 1);
        }
        if (c.expectRules) {
          for (const rid of Object.keys(c.expectRules)) {
            const r = byId.get(rid);
            if (r) counts.set(r.params.type, (counts.get(r.params.type) ?? 0) + 1);
          }
        }
      }
    }

    const ALL_13_TYPES = [
      "number_min",
      "enum_in",
      "must_not",
      "age_max_on_date",
      "born_on_or_after",
      "date_valid_on",
      "test_requirement",
      "waiver_if",
      "document_required",
      "commitment",
      "manual_check",
      "years_since",
      "hours_calculator",
    ];
    for (const rt of ALL_13_TYPES) {
      expect(counts.get(rt) ?? 0, `Rule type "${rt}" needs >= 3 golden cases`).toBeGreaterThanOrEqual(
        3,
      );
    }
  });
});
