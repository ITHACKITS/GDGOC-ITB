import { describe, expect, it } from "vitest";
import { validateDatasetFiles, FORBIDDEN_WORD_RE } from "@/scripts/validate-data";
import {
  DEMO_DOSSIERS,
  DEMO_DOSSIER_D1,
  DEMO_DOSSIER_D2,
  getDatasetMeta,
  getRulesForScheme,
  getSchemeById,
  getShippedSchemes,
} from "@/lib/data";
import {
  ALL_REASON_CODES,
  dossierInputFingerprint,
  formatExplainSummary,
  formatReasonLine,
  groupVerdictsByArea,
  inputsNeeded,
  isCheckOutOfDate,
  runCheck,
} from "@/lib/engine";

const AS_OF = "2026-11-20";

describe("DATA suite (D-1..D-14)", () => {
  it("passes scripts/validate-data.ts with 0 errors and 68 human-verified rules", () => {
    const report = validateDatasetFiles({ allowVerified: true });
    expect(report.errors).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.summary.shippedCount).toBe(15);
    expect(report.summary.heldCount).toBe(3);
    expect(report.summary.ruleCount).toBe(68);
    expect(report.summary.verifiedCount).toBe(68);
  });

  it("D-4: client catalogue never exposes any held scheme id", () => {
    const shippedIds = new Set(getShippedSchemes().map((s) => s.id));
    expect(shippedIds.size).toBe(15);
    for (const held of ["gks-graduate", "taiwan-icdf", "singapore-asean"]) {
      expect(shippedIds.has(held)).toBe(false);
      expect(getSchemeById(held)).toBeUndefined();
    }
  });

  it("D-7 & D-8: every engine output across all Tier A/B schemes and demo dossiers has valid template and zero forbidden words", () => {
    expect(ALL_REASON_CODES.length).toBeGreaterThanOrEqual(35);
    const meta = getDatasetMeta();
    expect(meta.dataVersion).toBe("2026.11.30-verified");
    expect(meta.shortHash).toMatch(/^[0-9a-f]{8}$/);

    const tierAB = getShippedSchemes().filter((s) => s.tier === "A" || s.tier === "B");
    for (const sc of tierAB) {
      const rules = getRulesForScheme(sc.id);
      const rulesById = new Map(rules.map((r) => [r.id, r]));
      for (const dossier of DEMO_DOSSIERS) {
        const res = runCheck(sc.id, dossier, { asOfDate: AS_OF });
        for (const v of res.verdicts) {
          const rule = rulesById.get(v.ruleId);
          const reason = formatReasonLine(v, rule);
          const summary = formatExplainSummary(v, rule);
          expect(reason.trim().length).toBeGreaterThan(0);
          expect(summary.trim().length).toBeGreaterThan(0);
          expect(FORBIDDEN_WORD_RE.test(reason), `${sc.id}/${v.ruleId}: ${reason}`).toBe(false);
          expect(FORBIDDEN_WORD_RE.test(summary), `${sc.id}/${v.ruleId}: ${summary}`).toBe(false);
        }
      }
    }
  });

  it("inputsNeeded derives ordered questions matching §0.2 item 2 with nothing extra", () => {
    // MEXT has no criterion/track/work; should ask citizenship, birthDate, degree.level, gpa, tests, exclusion, docs (no work, no criterion, no commitment since noBond)
    const mext = getSchemeById("mext-research")!;
    const mextQs = inputsNeeded(mext, getRulesForScheme("mext-research"));
    const mextFields = mextQs.map((q) => q.field);
    expect(mextFields).toContain("birthDate");
    expect(mextFields).toContain("degree.gpa");
    expect(mextFields).toContain("tests");
    expect(mextFields).not.toContain("work");
    expect(mextFields).not.toContain("plan.criterion");
    expect(mextFields).not.toContain("commitments.mext_service_bond");

    // LPDP SHARE starts with variant questions before identity/academic/tests/docs/commitments
    const lpdp = getSchemeById("lpdp-share")!;
    const lpdpQs = inputsNeeded(lpdp, getRulesForScheme("lpdp-share"));
    expect(lpdpQs[0].section).toBe("variant");
    expect(lpdpQs.map((q) => q.field)).not.toContain("work");

    // Chevening asks work experience and degree completion date, NOT tests or GPA
    const chev = getSchemeById("chevening")!;
    const chevFields = inputsNeeded(chev, getRulesForScheme("chevening")).map((q) => q.field);
    expect(chevFields).toContain("work");
    expect(chevFields).toContain("degree.completedOn");
    expect(chevFields).not.toContain("tests");
    expect(chevFields).not.toContain("degree.gpa");

    // Tier C listing-only asks zero questions
    const manaaki = getSchemeById("manaaki-nz")!;
    expect(inputsNeeded(manaaki, getRulesForScheme("manaaki-nz"))).toEqual([]);
  });

  it("isCheckOutOfDate detects relevant dossier edits and ignores irrelevant fields", () => {
    const lpdp = getSchemeById("lpdp-share")!;
    const rules = getRulesForScheme("lpdp-share");
    const check = runCheck("lpdp-share", DEMO_DOSSIER_D1, { asOfDate: AS_OF });

    expect(isCheckOutOfDate(check, lpdp, rules, DEMO_DOSSIER_D1)).toBe(false);

    // Changing an irrelevant field (work period on LPDP) keeps check up to date
    const withWork = {
      ...DEMO_DOSSIER_D1,
      work: [{ start: "2023-01-01", end: "2024-01-01", hoursPerWeek: 40, type: "full_time" as const }],
    };
    expect(dossierInputFingerprint(lpdp, rules, withWork)).toBe(check.inputFingerprint);
    expect(isCheckOutOfDate(check, lpdp, rules, withWork)).toBe(false);

    // Changing birthDate marks check out of date
    const changedDob = { ...DEMO_DOSSIER_D1, birthDate: "1990-12-31" };
    expect(isCheckOutOfDate(check, lpdp, rules, changedDob)).toBe(true);
  });

  it("groupVerdictsByArea sorts Missing, Unknown, Partly met, Met, N/A and computes n of m met", () => {
    const res = runCheck("lpdp-share", DEMO_DOSSIER_D1, { asOfDate: AS_OF });
    const groups = groupVerdictsByArea(res.verdicts);
    const testsGroup = groups.find((g) => g.area === "tests")!;
    // D1 has IELTS 6.0 taken 2024-03-02 -> score Met, validity Missing, waiver N/A
    expect(testsGroup.verdicts.map((v) => v.status)).toEqual(["not_met", "met", "not_applicable"]);
    expect(testsGroup.countSummary).toBe("1 of 2 met");
    expect(testsGroup.defaultOpen).toBe(true);

    // D2 has only age Missing in eligibility -> eligibility opens by default, tests stays collapsed
    const resD2 = runCheck("lpdp-share", DEMO_DOSSIER_D2, { asOfDate: AS_OF });
    const groupsD2 = groupVerdictsByArea(resD2.verdicts);
    expect(groupsD2.find((g) => g.area === "eligibility")!.defaultOpen).toBe(true);
    expect(groupsD2.find((g) => g.area === "tests")!.defaultOpen).toBe(false);
  });
});
