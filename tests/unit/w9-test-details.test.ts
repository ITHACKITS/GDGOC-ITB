import { describe, expect, it } from "vitest";
import { computeAgentRequiredGaps } from "@/lib/agents/agent-skills";
import {
  buildDossierTestFromAnswer,
  extractLabeledTestDates,
  isUnknownAnswer,
  BAND_ANSWER_RE,
  parseBandAnswer,
  parseTestDateAnswer,
} from "@/lib/agents/english-test";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";
import { buildDossierFromStartAnswers } from "@/components/workspace-runtime";

const post = (body: unknown) =>
  cvAnalyzePost(
    new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );

const profile = {
  destination: "ID",
  degree: "Master" as const,
  startYear: 2027 as const,
  gpa: "3.60",
  englishScore: "IELTS 7.0",
  citizenship: "ID" as const,
  birthDate: "2001-04-02",
  workYears: 2,
  studyLocation: "domestic" as const,
  graduationYear: 2023,
  degreeCompletedOn: "2023-07-01",
  degreeLevel: "S1" as const,
  hasUnconditionalLoA: false,
  scholarshipCriterion: "umum",
};

describe("W9 test entry has no invented dates or sub-scores", () => {
  it("IELTS 7.0 carries no takenOn, issuedOn or lowestBand", () => {
    const t = buildDossierTestFromAnswer("IELTS 7.0");
    expect(t).toEqual({ test: "IELTS", score: "7.0", scale: "0-9" });
  });

  it("every supported test is built without dates", () => {
    for (const raw of ["TOEFL iBT 100", "TOEFL ITP 550", "PTE Academic 65", "Duolingo 120", "JLPT N2"]) {
      const t = buildDossierTestFromAnswer(raw);
      expect(t, raw).not.toBeNull();
      expect(t).not.toHaveProperty("takenOn");
      expect(t).not.toHaveProperty("issuedOn");
      expect(t).not.toHaveProperty("lowestBand");
    }
  });

  it("an explicit lowest band or sub-scores are kept; nothing else is", () => {
    expect(buildDossierTestFromAnswer("IELTS 7.0 (min 6.5)")?.lowestBand).toBe("6.5");
    expect(buildDossierTestFromAnswer("IELTS 7.0 L7 R7 W6.5 S7")?.lowestBand).toBe("6.5");
  });

  it("not-yet answers produce no test", () => {
    expect(buildDossierTestFromAnswer("Not yet")).toBeNull();
    expect(buildDossierTestFromAnswer("Belum ada")).toBeNull();
  });

  it("dates and band come only from what the student gave", () => {
    const t = buildDossierTestFromAnswer("IELTS 7.0", {
      takenOn: "2025-03-15",
      issuedOn: null,
      lowestBand: "6.5",
    });
    expect(t).toMatchObject({ takenOn: "2025-03-15", issuedOn: null, lowestBand: "6.5" });
  });

  it("the dossier built at /start from CV text never gets test dates", () => {
    const d = buildDossierFromStartAnswers(
      { destination: "ID", degree: "Master", startYear: 2027, demoDossierId: null },
      null,
      "Applicant. IELTS 7.0 overall. Bachelor GPA 3.6.",
    );
    for (const t of d.tests) {
      expect(t.takenOn).toBeUndefined();
      expect(t.issuedOn).toBeUndefined();
    }
  });
});

describe("W9 date and band answer parsing", () => {
  it("parses ISO, day-first, long and month-year dates", () => {
    expect(parseTestDateAnswer("2025-03-15")).toBe("2025-03-15");
    expect(parseTestDateAnswer("15/03/2025")).toBe("2025-03-15");
    expect(parseTestDateAnswer("15 March 2025")).toBe("2025-03-15");
    expect(parseTestDateAnswer("March 15, 2025")).toBe("2025-03-15");
    expect(parseTestDateAnswer("15 Maret 2025")).toBe("2025-03-15");
    expect(parseTestDateAnswer("March 2025")).toBe("2025-03-01");
    expect(parseTestDateAnswer("2025-03")).toBe("2025-03-01");
  });

  it("rejects non-dates and impossible dates", () => {
    expect(parseTestDateAnswer("2025")).toBeNull();
    expect(parseTestDateAnswer("not sure")).toBeNull();
    expect(parseTestDateAnswer("2025-02-31")).toBeNull();
    expect(parseTestDateAnswer("")).toBeNull();
  });

  it("separates taken and issued dates inside one answer", () => {
    expect(extractLabeledTestDates("IELTS 7.0, taken 2025-03-15, issued 2025-03-28")).toEqual({
      takenOn: "2025-03-15",
      issuedOn: "2025-03-28",
    });
    expect(extractLabeledTestDates("IELTS 7.0")).toEqual({});
  });

  it("bands and unknown answers", () => {
    expect(parseBandAnswer("6.5")).toBe("6.5");
    expect(parseBandAnswer("6")).toBe("6.0");
    expect(parseBandAnswer("not sure")).toBeNull();
    expect(isUnknownAnswer("Not sure")).toBe(true);
    expect(isUnknownAnswer("Tidak tahu")).toBe(true);
    expect(isUnknownAnswer("2025-03-15")).toBe(false);
  });
});

describe("W9 follow-up questions for test date and lowest band", () => {
  it("asks for the test date when a matching rule needs it (EN and ID)", () => {
    const en = computeAgentRequiredGaps(profile, "en");
    expect(en.missingFields).toContain("testDate");
    const qEn = en.suggestedQuestions.find((q) => q.id === "testDate");
    expect(qEn?.question).toMatch(/date did you take/i);
    const id = computeAgentRequiredGaps(profile, "id");
    expect(id.suggestedQuestions.find((q) => q.id === "testDate")?.question).toMatch(/Tanggal berapa/i);
  });

  it("never asks about a test the student does not have", () => {
    const gaps = computeAgentRequiredGaps({ ...profile, englishScore: "Not yet" }, "en");
    expect(gaps.missingFields).not.toContain("testDate");
    expect(gaps.missingFields).not.toContain("lowestBand");
  });

  it("stops asking once the student answered, including 'I do not know' (null)", () => {
    const answered = computeAgentRequiredGaps({ ...profile, englishTestTakenOn: "2025-03-15" }, "en");
    expect(answered.missingFields).not.toContain("testDate");
    const unknown = computeAgentRequiredGaps(
      { ...profile, englishTestTakenOn: null, englishTestIssuedOn: null, ieltsLowestBand: null },
      "en",
    );
    expect(unknown.missingFields).not.toContain("testDate");
    expect(unknown.missingFields).not.toContain("testIssuedDate");
    expect(unknown.missingFields).not.toContain("lowestBand");
  });

  it("keeps the cap of 4 questions per round", () => {
    const gaps = computeAgentRequiredGaps({ destination: "ID", englishScore: "IELTS 7.0" }, "en");
    expect(gaps.suggestedQuestions.length).toBeLessThanOrEqual(4);
  });

  it("an answer through /api/cv-analyze is stored as an ISO date and ends the question", async () => {
    const res = await post({
      consent: true,
      lang: "en",
      rawText: "SYNTHETIC APPLICANT\nCompleted studies in 2023.\nIELTS 7.0",
      round: 2,
      previousProfile: { ...profile },
      userAnswers: { testDate: "15 March 2025" },
    });
    const data = (await res.json()) as {
      extractedProfile: { englishTestTakenOn?: string | null };
      questions: Array<{ id: string }>;
    };
    expect(data.extractedProfile.englishTestTakenOn).toBe("2025-03-15");
    expect(data.questions.some((q) => q.id === "testDate")).toBe(false);
  });

  it("'Not sure' is stored as unknown (null), never as a date", async () => {
    const res = await post({
      consent: true,
      lang: "en",
      rawText: "SYNTHETIC APPLICANT\nCompleted studies in 2023.\nIELTS 7.0",
      round: 2,
      previousProfile: { ...profile },
      userAnswers: { testDate: "Not sure" },
    });
    const data = (await res.json()) as {
      extractedProfile: { englishTestTakenOn?: string | null };
      questions: Array<{ id: string }>;
    };
    expect(data.extractedProfile.englishTestTakenOn).toBeNull();
    expect(data.questions.some((q) => q.id === "testDate")).toBe(false);
  });

  it("a forged prior date is ignored", async () => {
    const res = await post({
      consent: true,
      lang: "en",
      rawText: "SYNTHETIC APPLICANT\nCompleted studies in 2023.\nIELTS 7.0",
      round: 2,
      previousProfile: { ...profile, englishTestTakenOn: "yesterday <script>" },
      userAnswers: {},
    });
    const data = (await res.json()) as { extractedProfile: { englishTestTakenOn?: unknown } };
    expect(data.extractedProfile.englishTestTakenOn).toBeUndefined();
  });
});

describe("W10 english-test hardening (review-w9 H2, M2, M3, L6)", () => {
  const big = (unit: string) => unit.repeat(Math.ceil(100_000 / unit.length)).slice(0, 100_000);
  const adversarial = [
    "DET ", "PTE ", "TOEFL ", "TOEFL iBT ", "TOEFL ITP ", "IELTS ", "IELTS: ", "Duolingo ", "JLPT ", "TOEFL      ",
    "taken ", "issued ", "March ", "2025-", "L ", "Listening ",
  ];

  it("every parser stays under 100 ms on 100k characters of keywords without digits", () => {
    for (const unit of adversarial) {
      const text = big(unit);
      for (const fn of [
        () => buildDossierTestFromAnswer(text),
        () => extractLabeledTestDates(text),
        () => parseTestDateAnswer(text),
        () => parseBandAnswer(text),
        () => isUnknownAnswer(text),
      ]) {
        let best = Infinity;
        for (let i = 0; i < 3; i++) {
          const t0 = performance.now();
          fn();
          best = Math.min(best, performance.now() - t0);
        }
        expect(best, `unit ${JSON.stringify(unit)}`).toBeLessThan(100);
      }
    }
  });

  it("an oversized prior englishScore is rejected by the request schema (max 60) before any parser runs", async () => {
    const res = await post({
      consent: true,
      lang: "en",
      rawText: "SYNTHETIC APPLICANT\nCompleted studies in 2023.",
      round: 2,
      previousProfile: { ...profile, englishScore: "TOEFL ".repeat(4_000) },
      userAnswers: {},
    });
    expect(res.status).toBe(400);
  });

  it("taken and issued dates in one sentence map to the right fields", () => {
    expect(extractLabeledTestDates("IELTS 7.0 taken 15 March 2025 issued 2 April 2025")).toEqual({
      takenOn: "2025-03-15",
      issuedOn: "2025-04-02",
    });
    expect(extractLabeledTestDates("taken March 15, 2025, issued April 2, 2025")).toEqual({
      takenOn: "2025-03-15",
      issuedOn: "2025-04-02",
    });
    expect(extractLabeledTestDates("certificate issued 2025-04-02")).toEqual({ issuedOn: "2025-04-02" });
    expect(parseTestDateAnswer("March 15, 2025")).toBe("2025-03-15");
  });

  it("future dates are refused", () => {
    expect(parseTestDateAnswer("2099-01-01")).toBeNull();
    expect(parseTestDateAnswer("March 2099")).toBeNull();
    expect(parseTestDateAnswer("2025-03-15", new Date("2026-11-26"))).toBe("2025-03-15");
  });

  it("only a whole answer that says 'unknown' is unknown", () => {
    expect(isUnknownAnswer("skip the 6.5")).toBe(false);
    expect(isUnknownAnswer("don't know, maybe 6.5")).toBe(false);
    expect(isUnknownAnswer("Not sure")).toBe(true);
    expect(isUnknownAnswer("Tidak tahu.")).toBe(true);
    expect(isUnknownAnswer("skip")).toBe(true);
  });

  it("the band regex is linear even without the 40-char slice (W11 N2)", () => {
    for (const unit of ["min ", "the lowest ", "band: ", "minimum  ", "min "]) {
      const text = unit.repeat(Math.ceil(100_000 / unit.length)).slice(0, 100_000) + "x";
      let best = Infinity;
      for (let i = 0; i < 3; i++) {
        const t0 = performance.now();
        BAND_ANSWER_RE.exec(text);
        best = Math.min(best, performance.now() - t0);
      }
      expect(best, unit).toBeLessThan(100);
    }
    expect(BAND_ANSWER_RE.exec("min ".repeat(22) + "x")).toBeNull();
    expect(parseBandAnswer("min: 6.5")).toBe("6.5");
    expect(parseBandAnswer("the lowest band 6.5")).toBe("6.5");
    expect(parseBandAnswer("6.5 band")).toBe("6.5");
  });

  it("a band answer must be the band itself", () => {
    expect(parseBandAnswer("I scored 4 in writing")).toBeNull();
    expect(parseBandAnswer("min 6")).toBe("6.0");
    expect(parseBandAnswer("lowest band 6.5")).toBe("6.5");
    expect(parseBandAnswer("6.5")).toBe("6.5");
  });

  it("lowest band needs all four components or an explicit phrase", () => {
    expect(buildDossierTestFromAnswer("IELTS 7.0 (listening 7, reading 8)")).toEqual({ test: "IELTS", score: "7.0", scale: "0-9" });
    expect(buildDossierTestFromAnswer("IELTS 7.0 L7 R7 W6.5 S7")?.lowestBand).toBe("6.5");
    expect(buildDossierTestFromAnswer("IELTS 7.0 Listening 8 Reading 7.5 Writing 6.5 Speaking 7")?.lowestBand).toBe("6.5");
    expect(buildDossierTestFromAnswer("IELTS 7.0 no band below 6.5")?.lowestBand).toBe("6.5");
    expect(buildDossierTestFromAnswer("IELTS 7.0 and my s 8")).not.toHaveProperty("lowestBand");
  });
});
