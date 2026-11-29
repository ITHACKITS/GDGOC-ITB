import { describe, expect, it } from "vitest";
import { computeAgentRequiredGaps } from "@/lib/agents/agent-skills";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";

const post = (body: unknown) =>
  cvAnalyzePost(
    new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );

const baseProfile = {
  destination: "GB",
  degree: "Master" as const,
  startYear: 2027 as const,
  gpa: "3.60",
  englishScore: "IELTS 7.0",
  citizenship: "ID" as const,
  birthDate: "2001-04-02",
  workYears: 2,
  studyLocation: "overseas" as const,
  graduationYear: 2023,
  degreeCompletedOn: "2023-07-01",
  hasUnconditionalLoA: false,
  scholarshipCriterion: "umum",
};

describe("degreeLevel follow-up question", () => {
  it("asks for the prior degree when no degree cue is known (EN)", () => {
    const gaps = computeAgentRequiredGaps(baseProfile, "en");
    expect(gaps.missingFields).toContain("degreeLevel");
    const q = gaps.suggestedQuestions.find((x) => x.id === "degreeLevel");
    expect(q).toBeDefined();
    expect(q!.question).toMatch(/highest degree/i);
  });

  it("asks in Indonesian when lang is id", () => {
    const gaps = computeAgentRequiredGaps(baseProfile, "id");
    const q = gaps.suggestedQuestions.find((x) => x.id === "degreeLevel");
    expect(q).toBeDefined();
    expect(q!.question).toMatch(/gelar tertinggi/i);
  });

  it("does not ask when the CV already gave a degree level", () => {
    const gaps = computeAgentRequiredGaps({ ...baseProfile, degreeLevel: "S1" }, "en");
    expect(gaps.missingFields).not.toContain("degreeLevel");
    expect(gaps.suggestedQuestions.some((x) => x.id === "degreeLevel")).toBe(false);
  });

  it("keeps the cap of 4 questions per round", () => {
    const gaps = computeAgentRequiredGaps({}, "en");
    expect(gaps.suggestedQuestions.length).toBeLessThanOrEqual(4);
    const sparse = computeAgentRequiredGaps(
      { destination: "GB", degree: "Master", startYear: 2027 },
      "en",
    );
    expect(sparse.suggestedQuestions.length).toBeLessThanOrEqual(4);
  });
});

describe("degreeLevel through /api/cv-analyze", () => {
  const cv = "SYNTHETIC APPLICANT\nCompleted studies in 2023.\nIELTS 7.0";

  it("a user answer fills the field, marks the source and stops the question", async () => {
    const res = await post({
      consent: true,
      lang: "en",
      rawText: cv,
      round: 2,
      previousProfile: { ...baseProfile },
      userAnswers: { degreeLevel: "Sarjana (S1)" },
    });
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      extractedProfile: { degreeLevel: string | null };
      questions: Array<{ id: string }>;
    };
    expect(data.extractedProfile.degreeLevel).toBe("S1");
    expect(data.questions.some((q) => q.id === "degreeLevel")).toBe(false);
  });

  it("an unparseable answer is ignored and never defaulted to S1", async () => {
    const res = await post({
      consent: true,
      lang: "en",
      rawText: cv,
      round: 2,
      previousProfile: { ...baseProfile },
      userAnswers: { degreeLevel: "not sure" },
    });
    const data = (await res.json()) as { extractedProfile: { degreeLevel: string | null } };
    expect(data.extractedProfile.degreeLevel).toBeNull();
  });
});
