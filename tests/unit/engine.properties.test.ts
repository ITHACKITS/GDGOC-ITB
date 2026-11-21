import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  STATUSES,
  createEmptyDossier,
  getReferenceCycle,
  getRulesForScheme,
  getSchemeById,
  getShippedSchemes,
  type Dossier,
  type DossierTest,
  type DossierWorkPeriod,
  type Status,
} from "@/lib/data";
import { evaluateScheme, runCheck } from "@/lib/engine";

const AS_OF = "2026-11-20";
const TIER_AB_IDS = getShippedSchemes()
  .filter((s) => s.tier === "A" || s.tier === "B")
  .map((s) => s.id);

const VALID_STATUS_SET = new Set<string>(STATUSES);

const arbIsoDate = (minYear = 1975, maxYear = 2028) =>
  fc
    .tuple(
      fc.integer({ min: minYear, max: maxYear }),
      fc.integer({ min: 1, max: 12 }),
      fc.integer({ min: 1, max: 28 }),
    )
    .map(
      ([y, m, d]) =>
        `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    );

const arbTest: fc.Arbitrary<DossierTest> = fc.record({
  test: fc.constantFrom("IELTS", "TOEFL_IBT", "TOEFL_ITP", "PTE_ACADEMIC", "DUOLINGO", "JLPT", "OTHER"),
  score: fc.constantFrom("5.5", "6.0", "6.5", "7.0", "72", "80", "550", "N1", "N2", "N3", "3.0a"),
  scale: fc.option(fc.constantFrom("0-9", "0-120", "1.0-6.0", "310-677", "10-90", "10-160", "N5-N1"), {
    nil: undefined,
  }),
  lowestBand: fc.option(fc.constantFrom("5.5", "6.0", "6.5", null), { nil: undefined }),
  takenOn: fc.option(arbIsoDate(2020, 2027), { nil: null }),
  issuedOn: fc.option(arbIsoDate(2020, 2027), { nil: null }),
});

const arbWorkPeriod: fc.Arbitrary<DossierWorkPeriod> = fc
  .tuple(arbIsoDate(2018, 2025), arbIsoDate(2018, 2026), fc.integer({ min: 1, max: 60 }))
  .map(([d1, d2, h]) => ({
    start: d1 <= d2 ? d1 : d2,
    end: d1 <= d2 ? d2 : d1,
    hoursPerWeek: h,
    type: "full_time" as const,
  }));

const arbDossier: fc.Arbitrary<Dossier> = fc.record({
  schemaVersion: fc.constant(1 as const),
  id: fc.constant("fc-dossier"),
  label: fc.constant("Synthetic fast-check dossier"),
  synthetic: fc.constant(true as const),
  birthDate: fc.option(fc.oneof(arbIsoDate(1970, 2005), fc.constant(null)), { nil: undefined }),
  citizenship: fc.option(fc.constantFrom("ID", "US", "JP", null), { nil: undefined }),
  residenceCountry: fc.option(fc.constantFrom("ID", "GB", null), { nil: undefined }),
  plan: fc.option(
    fc.record({
      level: fc.option(fc.constantFrom("S2" as const, "S3" as const, null), { nil: undefined }),
      studyLocation: fc.option(fc.constantFrom("domestic" as const, "overseas" as const, null), {
        nil: undefined,
      }),
      criterion: fc.option(
        fc.constantFrom("umum", "cpns_pns", "afirmasi_papua", "tni_polri", null),
        { nil: undefined },
      ),
      track: fc.option(fc.constantFrom("goi", "etg", "non_targeted", null), { nil: undefined }),
      plannedSubmission: fc.option(fc.oneof(arbIsoDate(2025, 2028), fc.constant(null)), {
        nil: undefined,
      }),
    }),
    { nil: undefined },
  ),
  degree: fc.option(
    fc.record({
      level: fc.option(fc.constantFrom("D4", "S1", "S2", "S3", null), { nil: undefined }),
      completedOn: fc.option(fc.oneof(arbIsoDate(2015, 2026), fc.constant(null)), {
        nil: undefined,
      }),
      firstCompletedOn: fc.option(fc.oneof(arbIsoDate(2015, 2026), fc.constant(null)), {
        nil: undefined,
      }),
      gpa: fc.option(
        fc.oneof(
          fc.record({
            value: fc.constantFrom("2.50", "2.995", "3.00", "3,25", "3.80", "4.5", "3.0a"),
            scale: fc.constantFrom("4.0" as const, "5.0" as const, "100" as const),
          }),
          fc.constant(null),
        ),
        { nil: undefined },
      ),
    }),
    { nil: undefined },
  ),
  tests: fc.array(arbTest, { maxLength: 4 }),
  work: fc.array(arbWorkPeriod, { maxLength: 4 }),
  flags: fc.record({
    hasUnconditionalLoA: fc.constantFrom(true, false, null),
    isUkResident: fc.constantFrom(true, false, null),
    isOutsideIndonesia: fc.constantFrom(true, false, null),
    hasAasExclusion: fc.constantFrom(true, false, null),
    hasMextExclusion: fc.constantFrom(true, false, null),
  }),
  documentsReady: fc.record({
    ktp: fc.constantFrom(true, false, null),
    diploma_or_skl: fc.constantFrom(true, false, null),
    transcript: fc.constantFrom(true, false, null),
    commitment_essay: fc.constantFrom(true, false, null),
    ref_letter_1: fc.constantFrom(true, false, null),
    ref_letter_2: fc.constantFrom(true, false, null),
    ref_letter_3: fc.constantFrom(true, false, null),
  }),
  commitments: fc.record({
    lpdp_return_and_serve: fc.constantFrom(true, false, null),
    chevening_return_home_2y: fc.constantFrom(true, false, null),
    fulbright_return_indonesia: fc.constantFrom(true, false, null),
  }),
});

describe("Rules engine invariants (fast-check property tests, spec §0.14)", () => {
  it("determinism, purity (no input mutation), never throws, valid statuses, and blocked invariant", () => {
    fc.assert(
      fc.property(fc.constantFrom(...TIER_AB_IDS), arbDossier, (schemeId, dossier) => {
        const snapshotBefore = JSON.stringify(dossier);
        const r1 = runCheck(schemeId, dossier, { asOfDate: AS_OF });
        const r2 = runCheck(schemeId, dossier, { asOfDate: AS_OF });

        // Byte-identical JSON
        expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
        // Input never mutated
        expect(JSON.stringify(dossier)).toBe(snapshotBefore);
        // Every status is one of the five codes
        for (const v of r1.verdicts) {
          expect(VALID_STATUS_SET.has(v.status)).toBe(true);
        }
        // `blocked` implies at least one Verified blocker with `not_met`
        if (r1.summary.tag === "blocked") {
          expect(
            r1.verdicts.some(
              (v) => v.verified && v.effectiveSeverity === "blocker" && v.status === "not_met",
            ),
          ).toBe(true);
        }
      }),
      { numRuns: 150 },
    );
  });

  it("shuffling tests or work periods never changes verdicts", () => {
    fc.assert(
      fc.property(fc.constantFrom(...TIER_AB_IDS), arbDossier, (schemeId, dossier) => {
        const reversed: Dossier = {
          ...dossier,
          tests: [...dossier.tests].reverse(),
          work: [...dossier.work].reverse(),
        };
        const r1 = runCheck(schemeId, dossier, { asOfDate: AS_OF });
        const r2 = runCheck(schemeId, reversed, { asOfDate: AS_OF });
        expect(r1.verdicts.map((v) => [v.ruleId, v.status, v.reasonCode])).toEqual(
          r2.verdicts.map((v) => [v.ruleId, v.status, v.reasonCode]),
        );
      }),
      { numRuns: 100 },
    );
  });

  it("setting birthDate, citizenship, or gpa to null/absent never moves a verdict toward met", () => {
    const score = (s: Status) => (s === "met" ? 2 : s === "partly" ? 1 : 0);
    fc.assert(
      fc.property(fc.constantFrom(...TIER_AB_IDS), arbDossier, (schemeId, dossier) => {
        const base = runCheck(schemeId, dossier, { asOfDate: AS_OF });
        const nulled: Dossier = {
          ...dossier,
          birthDate: null,
          citizenship: null,
          degree: dossier.degree ? { ...dossier.degree, gpa: null } : undefined,
        };
        const after = runCheck(schemeId, nulled, { asOfDate: AS_OF });

        for (let i = 0; i < base.verdicts.length; i++) {
          const b = base.verdicts[i];
          const a = after.verdicts[i];
          // Removing an answer never turns unknown into met, and setting to null never moves toward met
          if (b.status === "unknown") {
            expect(a.status).not.toBe("met");
          }
          expect(score(a.status)).toBeLessThanOrEqual(score(b.status));
        }
      }),
      { numRuns: 100 },
    );
  });

  it("a later birth date never worsens an age_max_on_date verdict", () => {
    const rank = (s: Status) => (s === "met" ? 2 : s === "not_met" ? 0 : 1);
    const scheme = getSchemeById("lpdp-share")!;
    const cycle = getReferenceCycle("lpdp-share")!;
    const rules = getRulesForScheme("lpdp-share");

    fc.assert(
      fc.property(
        arbIsoDate(1975, 2005),
        arbIsoDate(1975, 2005),
        fc.constantFrom("S2" as const, "S3" as const),
        (d1, d2, level) => {
          const earlier = d1 <= d2 ? d1 : d2;
          const later = d1 <= d2 ? d2 : d1;
          const base = createEmptyDossier("age-prop");
          const rEarly = evaluateScheme(
            scheme,
            cycle,
            rules,
            { ...base, birthDate: earlier, plan: { level, criterion: "umum" } },
            { asOfDate: AS_OF },
          );
          const rLate = evaluateScheme(
            scheme,
            cycle,
            rules,
            { ...base, birthDate: later, plan: { level, criterion: "umum" } },
            { asOfDate: AS_OF },
          );
          const vEarly = rEarly.verdicts.find((v) => v.ruleId === "lpdp-age-umum")!;
          const vLate = rLate.verdicts.find((v) => v.ruleId === "lpdp-age-umum")!;
          expect(rank(vLate.status)).toBeGreaterThanOrEqual(rank(vEarly.status));
        },
      ),
      { numRuns: 100 },
    );
  });

  it("runCheck on an empty dossier (all keys removed) returns only unknown or not_applicable", () => {
    const empty = createEmptyDossier("empty-prop");
    for (const schemeId of TIER_AB_IDS) {
      const res = runCheck(schemeId, empty, { asOfDate: AS_OF });
      for (const v of res.verdicts) {
        expect(["unknown", "not_applicable"], `${schemeId}/${v.ruleId}`).toContain(v.status);
      }
    }
  });
});
