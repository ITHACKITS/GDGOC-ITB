import { describe, expect, it } from "vitest";
import { StartAnswersSchema, PlanSnapshotSchema } from "../../shared/src/plans";
import { POST as runPost } from "@/app/api/run/route";
import { createEmptyDossier } from "@/lib/data/empty-dossier";

const answers = {
  destination: "GB",
  degree: "Master",
  startYear: 2027,
  demoDossierId: null,
  studyLocation: "overseas",
  scholarshipCriterion: "umum",
  scholarshipTrack: "non_targeted",
  graduationYear: 2024,
  degreeCompletedOn: "2024-07-01",
  workYears: 2,
  hasUnconditionalLoA: false,
};

describe("W3-1 /api/run answers", () => {
  it("schema accepts everything /start sends and still rejects junk keys and values", () => {
    expect(StartAnswersSchema.safeParse(answers).success).toBe(true);
    expect(StartAnswersSchema.safeParse({ ...answers, extra: 1 }).success).toBe(false);
    expect(StartAnswersSchema.safeParse({ ...answers, studyLocation: "moon" }).success).toBe(false);
    expect(StartAnswersSchema.safeParse({ ...answers, scholarshipCriterion: "Umum; DROP" }).success).toBe(false);
    expect(PlanSnapshotSchema.shape.answers.safeParse(answers).success).toBe(true);
  });

  it("POST /api/run runs the SSE stream for the real UI payload (answers + dossier + today)", async () => {
    const res = await runPost(
      new Request("http://localhost:3000/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: JSON.stringify({
          phase: "screen",
          answers,
          dossier: createEmptyDossier(),
          consent: true,
          lang: "en",
          today: "2026-11-20",
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const text = await res.text();
    expect(text).toContain("\"type\":\"task\"");
  });
});
