import { describe, expect, it } from "vitest";
import { classifyChatIntent, isSchemeSpecificQuestion } from "@/lib/agents/chat-intent";
import { extractEducation, extractEnglishScore, splitSections, normalizeCvText } from "@/lib/agents/cv-normalizers";
import { parseCvPrefill } from "@/lib/agents/cv-extract";
import { mergeStatus, type JudgeVerdict } from "@/lib/agents/document-judge";
import { runDocumentGates } from "@/lib/agents/document-gates";
import { getDocumentRubric } from "@/lib/agents/document-rubrics";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";

describe("B4 extractor generalisation", () => {
  it("reads markdown headings from document converters as section headings", () => {
    const text = [
      "## Pengalaman",
      "Total 8 tahun pengalaman profesional.",
      "## Pendidikan",
      "Magister Law, Sekolah Tinggi Teknologi Mandala, lulus 2020",
      "IPK akhir 3,79 (skala 4)",
      "Pendidikan sebelumnya: Sarjana Computer Science, Arunika University, IPK 3.27/4.00",
      "## Rencana",
      "Rencana studi: S3 di New Zealand, mulai 2028.",
    ].join("\n\n");
    const kinds = splitSections(normalizeCvText(text)).map((s) => s.kind);
    expect(kinds).toContain("education");
    expect(kinds).toContain("objective");
    const edu = extractEducation(text);
    expect(edu.degreeLevel).toBe("S2");
    expect(edu.university).toBe("Sekolah Tinggi Teknologi Mandala");
    expect(edu.major).toBe("Law");
    expect(edu.gpa).toBe("3.79");
  });

  it("does not take a study-plan sentence for a major", () => {
    const text = "## Plans\n\nI intend to apply for a Master's degree in Britain starting 2028.\n\n## Education\n\nMaster of Psychology, Universitas Brawijaya Timur, 2013-2017";
    expect(extractEducation(text).major).toBe("Psychology");
  });

  it("reads work years written label-first", () => {
    for (const [line, years] of [
      ["Pengalaman kerja: 3 tahun", 3],
      ["Professional experience totalling 6 years in the public and private sector.", 6],
      ["Total experience of 4 years", 4],
      ["2 years of full-time work experience.", 2],
    ] as const) {
      expect(parseCvPrefill(`Education\nBachelor of Science, Universitas Gadjah Mada, GPA 3.5/4.0\n\n${line}`).detected.workYears, line).toBe(years);
    }
  });

  it("accepts a comma between the test name and its score", () => {
    expect(extractEnglishScore("English proficiency: TOEFL ITP, score 573")?.display).toBe("TOEFL ITP 573");
  });
});

describe("B5 degraded extraction is not silent", () => {
  it("shows a notice when almost nothing readable came out of an uploaded file", async () => {
    const res = await cvAnalyzePost(
      new Request("http://localhost:3000/api/cv-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: JSON.stringify({ consent: true, lang: "en", fileName: "cv.pdf", rawText: "Name only", round: 1 }),
      }),
    );
    const data = (await res.json()) as { notices?: Array<{ code: string }> };
    expect(data.notices?.some((n) => n.code === "SCANNED_NOT_READABLE")).toBe(true);
  });
});

describe("B6 advice questions are not rule lookups", () => {
  it("routes essay advice to the open-question path", () => {
    const q = "How should I open my commitment essay so it does not sound generic?";
    expect(classifyChatIntent(q).kind).toBe("open_question");
    expect(isSchemeSpecificQuestion(q)).toBe(false);
    expect(classifyChatIntent("Bagaimana cara menulis esai komitmen LPDP yang tidak generik?").kind).toBe("open_question");
  });
  it("still answers factual document questions", () => {
    expect(classifyChatIntent("How many words should the LPDP commitment essay be?").kind).toBe("fact_question");
    expect(classifyChatIntent("Which documents are required for LPDP?").kind).toBe("fact_question");
  });
});

describe("B3 judge merge policy", () => {
  const verdict = (status: JudgeVerdict["status"], verified: boolean): JudgeVerdict => ({
    id: "c",
    status,
    note: "",
    evidenceQuote: verified ? "a verbatim quote here" : null,
    quoteVerified: verified,
    rejected: !verified && status !== "missing",
  });
  it("never raises by default", () => {
    expect(mergeStatus("missing", verdict("met", true))).toBe("missing");
    expect(mergeStatus("met", verdict("partly", true))).toBe("partly");
  });
  it("raises at most one level, only with a verified quote and the opt-in", () => {
    expect(mergeStatus("missing", verdict("met", true), true)).toBe("partly");
    expect(mergeStatus("partly", verdict("met", true), true)).toBe("met");
    expect(mergeStatus("missing", verdict("met", false), true)).toBe("missing");
    expect(mergeStatus("met", verdict("missing", true), true)).toBe("missing");
  });
});

describe("B7 off-scheme gate", () => {
  it("flags an essay that names another scholarship and never names the target", () => {
    const rubric = getDocumentRubric("lpdp-share", "commitment_essay");
    const text =
      "I will use the Chevening alumni network to build a regional coalition after my course in the United Kingdom. " +
      "My first choice is a water science degree at a British university because its modules match my goals and my work on flood mapping for three districts. ".repeat(3);
    const gates = runDocumentGates({ text, rubric, requestedLang: "en" });
    expect(gates.gates.find((g) => g.id === "off_scheme")?.passed).toBe(false);
  });
});
