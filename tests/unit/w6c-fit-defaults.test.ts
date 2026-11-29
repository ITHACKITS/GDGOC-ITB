import { describe, expect, it } from "vitest";
import { buildFitNote, computeFitBand, overstatesFit, runCheck } from "@/lib/engine";
import { parseCvPrefill } from "@/lib/agents/cv-extract";
import { answersToDossier, runDeterministicAgents } from "@/lib/agents/reducer";
import { createEmptyDossier } from "@/lib/data/empty-dossier";
import type { Dossier } from "@/lib/data/schemas";

const TODAY = "2026-11-25";

function dossierWith(patch: Partial<Dossier>): Dossier {
  return { ...createEmptyDossier(), ...patch };
}

const status = (d: Dossier, scheme: string, rule: string) => {
  const v = runCheck(scheme, d, { asOfDate: TODAY }).verdicts.find((x) => x.ruleId === rule);
  return v ? { status: v.status, reasonCode: v.reasonCode } : undefined;
};

describe("W6c-1 fit summary is computed from counts", () => {
  it("never says fit when met is 0 or met < unknown", () => {
    for (const lang of ["en", "id"] as const) {
      for (const c of [
        { met: 0, notMet: 0, unknown: 9, verified: 0 },
        { met: 2, notMet: 0, unknown: 7, verified: 0 },
        { met: 3, notMet: 0, unknown: 4, verified: 5 },
      ]) {
        const note = buildFitNote({ ...c, destName: "UK", lang });
        expect(note).not.toMatch(/strong fit|sesuai jalur|looks promising|menjanjikan/i);
        expect(computeFitBand(c).band).toBe("too_early");
      }
    }
  });

  it("uses promising only when nothing is not met and met >= unknown, and all_met only with no unknown", () => {
    expect(computeFitBand({ met: 4, notMet: 0, unknown: 4, verified: 0 }).band).toBe("promising");
    expect(computeFitBand({ met: 5, notMet: 0, unknown: 0, verified: 0 }).band).toBe("all_met");
    expect(computeFitBand({ met: 0, notMet: 0, unknown: 0, verified: 0 }).band).toBe("too_early");
  });

  it("tags blocked_unverified when a rule is not met but no rule is verified", () => {
    expect(computeFitBand({ met: 5, notMet: 1, unknown: 2, verified: 0 }).band).toBe("blocked_unverified");
    expect(computeFitBand({ met: 5, notMet: 1, unknown: 2, verified: 3 }).band).toBe("blocked");
    const en = buildFitNote({ met: 5, notMet: 1, unknown: 2, verified: 0, destName: "UK", lang: "en" });
    const id = buildFitNote({ met: 5, notMet: 1, unknown: 2, verified: 0, destName: "Inggris", lang: "id" });
    expect(en).toMatch(/not yet verified/);
    expect(id).toMatch(/belum diverifikasi/);
    expect(en).not.toMatch(/\beligible\b|%/i);
  });

  it("appends the unverified caveat while no rule is verified", () => {
    const note = buildFitNote({ met: 4, notMet: 0, unknown: 1, verified: 0, destName: "UK", lang: "en" });
    expect(note).toMatch(/not yet verified/);
  });

  it("rejects live model notes that claim a stronger fit than the counts support", () => {
    const counts = { met: 0, notMet: 0, unknown: 9, verified: 0 };
    expect(overstatesFit("Strong fit for the UK based on your CV.", counts)).toBe(true);
    expect(overstatesFit("Sesuai jalur Inggris.", counts)).toBe(true);
    expect(overstatesFit("Too early to tell.", counts)).toBe(false);
  });
});

describe("W6c-2 defaults never fabricate", () => {
  it("answersToDossier no longer defaults citizenship or residence to ID", () => {
    const d = answersToDossier({ destination: "GB", degree: "Master", startYear: 2027 });
    expect(d.citizenship).toBeUndefined();
    expect(d.residenceCountry).toBeUndefined();
    const withCit = answersToDossier(
      { destination: "GB", degree: "Master", startYear: 2027 },
      dossierWith({ citizenship: "OTHER" }),
    );
    expect(withCit.citizenship).toBe("OTHER");
  });

  it("a CV without a citizenship line gives unknown citizenship rules and a question", () => {
    const cv = "Education\nUniversitas Indonesia, S1 Computer Science, GPA 3.60/4.00\nSkills: Python";
    const run = runDeterministicAgents({ destination: "GB", degree: "Master", startYear: 2027 }, undefined, cv, TODAY);
    expect(run.effectiveDossier.citizenship).toBeUndefined();
    const lpdp = run.outputs.inspector!.schemes.find((s) => s.schemeId === "lpdp-share")!;
    const cit = lpdp.check.verdicts.find((v) => v.ruleId === "lpdp-citizenship");
    expect(cit?.status).toBe("unknown");
    expect(lpdp.needsAnswerQuestions.some((q) => q.field === "citizenship")).toBe(true);
  });

  it("citizenship is read only from an explicit line", () => {
    const cv = "Nationality: Indonesian\nEducation\nUniversitas Indonesia, S1 Computer Science";
    expect(parseCvPrefill(cv).patch.citizenship).toBe("ID");
    const other = "Nationality: Malaysian\nEducation\nUniversity of Malaya, S1 Computer Science";
    expect(parseCvPrefill(other).patch.citizenship).toBe("OTHER");
  });

  it("test prefill invents no dates, no IELTS lowest band, no work period, no degree date", () => {
    const cv = [
      "Education",
      "Institut Teknologi Bandung, Bachelor of Engineering, GPA 3.50/4.00, graduated 2022",
      "Language",
      "IELTS Academic 7.0",
      "6 years of work experience",
    ].join("\n");
    const p = parseCvPrefill(cv);
    expect(p.patch.tests).toHaveLength(1);
    const t = p.patch.tests![0];
    expect(t.test).toBe("IELTS");
    expect(t.takenOn).toBeUndefined();
    expect(t.issuedOn).toBeUndefined();
    expect(t.lowestBand).toBeUndefined();
    expect(p.patch.work).toBeUndefined();
    expect(p.patch.degree?.completedOn).toBeUndefined();
    expect(p.patch.degree?.gpa?.value).toBe("3.50");
    expect(p.patch.degree?.level).toBe("S1");
  });

  it("keeps an explicit lowest band and unknown degree level when the CV gives no cue", () => {
    const explicit = parseCvPrefill("Language\nIELTS Academic 7.5 (lowest band 6.5)");
    expect(explicit.patch.tests![0].lowestBand).toBe("6.5");
    const none = parseCvPrefill("Skills: Python, SQL\nProjects: dashboard");
    expect(none.patch.degree).toBeUndefined();
  });

  it("an IELTS test with no lowest band keeps the component rule unknown, not met", () => {
    const d = dossierWith({
      citizenship: "ID",
      tests: [{ test: "IELTS", score: "7.5", scale: "0-9" }],
    });
    const comp = runCheck("lpdp-share", d, { asOfDate: TODAY }).verdicts.filter((v) =>
      /test/.test(v.ruleId),
    );
    expect(comp.every((v) => v.status !== "met" || v.reasonCode !== "TEST_DATE_VALID")).toBe(true);
  });

  it("infers the TOEFL iBT scale by magnitude (Fulbright 105 is not unknown), ambiguous values stay unknown", () => {
    const base = { citizenship: "ID" } as const;
    const hi = dossierWith({ ...base, tests: [{ test: "TOEFL_IBT", score: "105" }] });
    expect(status(hi, "fulbright-masters", "ful-test")).toEqual({ status: "met", reasonCode: "TEST_SCORE_MET" });
    const lo = dossierWith({ ...base, tests: [{ test: "TOEFL_IBT", score: "60" }] });
    expect(status(lo, "fulbright-masters", "ful-test")?.status).toBe("not_met");
    const amb = dossierWith({ ...base, tests: [{ test: "TOEFL_IBT", score: "5" }] });
    expect(status(amb, "fulbright-masters", "ful-test")).toEqual({ status: "unknown", reasonCode: "SCALE_AMBIGUOUS" });
  });
});

describe("W6c-3 exact year arithmetic for degree age", () => {
  const daad = (completedOn: string, plannedSubmission: string) =>
    status(
      dossierWith({
        degree: { level: "S1", completedOn },
        plan: { plannedSubmission },
      }),
      "daad-epos",
      "daad-degree-age",
    );

  it("a degree 6y11m old is not within 'no more than 6 years' (W5-6)", () => {
    expect(daad("2020-02-29", "2027-02-01")).toEqual({ status: "not_met", reasonCode: "YEARS_ABOVE_MAX" });
    expect(daad("2020-03-01", "2027-02-01")).toEqual({ status: "not_met", reasonCode: "YEARS_ABOVE_MAX" });
  });

  it("exactly 6 years passes, one day later fails", () => {
    expect(daad("2021-02-01", "2027-02-01")?.status).toBe("met");
    expect(daad("2021-02-01", "2027-02-02")?.status).toBe("not_met");
    expect(daad("2021-02-02", "2027-02-01")?.status).toBe("met");
  });

  it("29 Feb rolls to 28 Feb in a non-leap target year", () => {
    expect(daad("2020-02-29", "2026-02-28")?.status).toBe("met");
    expect(daad("2020-02-29", "2026-03-01")?.status).toBe("not_met");
  });
});
