import { describe, expect, it } from "vitest";
import {
  inspectCvText,
  splitStudentAnswers,
  STUDENT_ANSWERS_MARKER,
} from "@/lib/agents/cv-extract";
import { buildExaminerResult } from "@/components/workspace-runtime";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";

const CV_NO_TEST = [
  "Dewi Pratama",
  "Education",
  "Bachelor of Engineering, Universitas Contoh, GPA 3.61",
  "Work Experience",
  "Junior engineer at Contoh Corp, 2022-2024",
  "Objective",
  "Research on solar microgrids",
].join("\n");

const post = (body: unknown) =>
  cvAnalyzePost(
    new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );

const section = (out: ReturnType<typeof inspectCvText>, id: string) =>
  out.sections.find((s) => s.id === id)!;

describe("W9 Examiner reads only the uploaded CV", () => {
  it("answer lines after the marker are never quoted (language 'Not yet' stays unverified)", () => {
    const text = `${CV_NO_TEST}\n${STUDENT_ANSWERS_MARKER}\nLanguage Proficiency: Not yet.\nStudy Objective: Applying for Master in GB (2027 intake).`;
    const out = inspectCvText(text);
    expect(section(out, "sec-language").status).toBe("cannot verify");
    expect(section(out, "sec-language").exactQuote).toBeNull();
    expect(section(out, "sec-education").status).toBe("Checked");
  });

  it("a score the student only typed is not CV evidence", () => {
    const text = `${CV_NO_TEST}\n${STUDENT_ANSWERS_MARKER}\nLanguage Proficiency: IELTS 7.0.`;
    expect(section(inspectCvText(text), "sec-language").status).toBe("cannot verify");
  });

  it("a score printed in the CV is still found, quoted verbatim", () => {
    const text = `${CV_NO_TEST}\nLanguage: IELTS Academic 7.5 (2024)\n${STUDENT_ANSWERS_MARKER}\nCitizenship: ID.`;
    const lang = section(inspectCvText(text), "sec-language");
    expect(lang.status).toBe("Checked");
    expect(text.replace(/\s+/g, " ")).toContain(lang.exactQuote!);
  });

  it("every quote is a substring of the CV part of the text", () => {
    const text = `${CV_NO_TEST}\n${STUDENT_ANSWERS_MARKER}\nDate of Birth: 2000-01-01.\nCitizenship: ID.`;
    const { cv } = splitStudentAnswers(text);
    for (const s of inspectCvText(text).sections) {
      if (s.exactQuote) expect(cv.replace(/\s+/g, " ")).toContain(s.exactQuote);
    }
  });

  it("a manual-path text made only of answers has no CV to verify", () => {
    const out = inspectCvText(`${STUDENT_ANSWERS_MARKER}\nLanguage Proficiency: IELTS 7.0.`);
    expect(out.hasCvText).toBe(false);
    expect(out.sections.every((s) => s.status === "cannot verify")).toBe(true);
  });

  it("a bare test name without a score does not count", () => {
    const out = inspectCvText("Education\nUniversitas Contoh\nIELTS: not taken yet");
    expect(section(out, "sec-language").status).toBe("cannot verify");
  });

  it("loose words (work, project, Dr.) do not create experience or referee sections", () => {
    const out = inspectCvText(
      "Education\nUniversitas Contoh\nFinal project on bridges, supervised by Dr. Hadi\nSkills: teamwork",
    );
    expect(section(out, "sec-experience").status).toBe("cannot verify");
    expect(section(out, "sec-referees").status).toBe("cannot verify");
  });
});

describe("W9 client Examiner fallback matches the server rules", () => {
  it("no loose-keyword false positives and no answer-line quotes", () => {
    const text = `Education\nUniversitas Contoh\nFinal project on bridges, supervised by Dr. Hadi\n${STUDENT_ANSWERS_MARKER}\nLanguage Proficiency: Not yet.`;
    const res = buildExaminerResult(text, 1);
    const byId = new Map(res.sections.map((s) => [s.id, s.state]));
    expect(byId.get("sec-education")).toBe("Checked");
    expect(byId.get("sec-experience")).toBe("cannot verify");
    expect(byId.get("sec-language")).toBe("cannot verify");
    expect(byId.get("sec-referees")).toBe("cannot verify");
  });

  it("agrees with the server on a full CV", () => {
    const server = inspectCvText(CV_NO_TEST);
    const client = buildExaminerResult(CV_NO_TEST, 1);
    for (const c of client.sections) {
      expect(c.state === "Checked").toBe(section(server, c.id).status === "Checked");
    }
  });
});

describe("W9 cv-analyze keeps the CV and the answers apart", () => {
  it("puts answer lines after the marker and never repeats them across rounds", async () => {
    const first = await post({
      consent: true,
      lang: "en",
      rawText: CV_NO_TEST,
      round: 1,
      userAnswers: {},
    });
    const d1 = (await first.json()) as { extractedText: string };
    expect(splitStudentAnswers(d1.extractedText).cv).toBe(CV_NO_TEST);

    const second = await post({
      consent: true,
      lang: "en",
      rawText: `${d1.extractedText}\nStudy location: overseas.`,
      round: 2,
      previousProfile: {},
      userAnswers: { englishScore: "Not yet" },
    });
    const d2 = (await second.json()) as { extractedText: string };
    const parts = splitStudentAnswers(d2.extractedText);
    expect(parts.cv).toBe(CV_NO_TEST);
    expect(d2.extractedText.split(STUDENT_ANSWERS_MARKER).length).toBe(2);
    expect(parts.answers).not.toMatch(/Language Proficiency/i);
    const lines = parts.answers.split("\n");
    expect(new Set(lines).size).toBe(lines.length);
    expect(section(inspectCvText(d2.extractedText), "sec-language").status).toBe("cannot verify");
  });
});
