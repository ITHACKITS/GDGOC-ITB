import { describe, expect, it } from "vitest";
import {
  detectCitizenship,
  extractEducation,
  extractEnglishScore,
  extractStudyObjective,
  institutionOfLine,
  parseEnglishScore,
  parseEnglishTests,
  parseGpaAnswer,
  parseGpaToken,
} from "@/lib/agents/cv-normalizers";
import {
  buildEvidenceSchema,
  containsEvidence,
  decideField,
  verifyLlmResult,
} from "@/lib/agents/cv-llm-extract";
import { CvAnalyzeBodySchema, inspectUpload, sniffUploadKind } from "@/lib/agents/cv-request-guard";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64");

describe("parseGpaToken", () => {
  it("keeps native scale and only normalizes /4", () => {
    expect(parseGpaToken("GPA: 3.75/4.00")?.normalized4).toBe("3.75");
    expect(parseGpaToken("IPK 3,68 / 4,00")?.normalized4).toBe("3.68");
    expect(parseGpaToken("CGPA: 3.86 out of 4.00")?.normalized4).toBe("3.86");
    const pct = parseGpaToken("GPA: 87.5/100");
    expect(pct?.scale).toBe(100);
    expect(pct?.normalized4).toBeNull();
    const ten = parseGpaToken("GPA 8.9/10");
    expect(ten?.scale).toBe(10);
    expect(ten?.normalized4).toBeNull();
    expect(parseGpaToken("GPA 3.5/5.0")?.normalized4).toBeNull();
  });
  it("refuses ambiguous or out-of-range values", () => {
    expect(parseGpaToken("GPA 4.5")?.normalized4).toBeNull();
    expect(parseGpaToken("GPA 5.2/4.0")).toBeNull();
  });
  it("parses free-form answers", () => {
    expect(parseGpaAnswer("3,75")).toBe("3.75");
    expect(parseGpaAnswer("IPK 3.8/4")).toBe("3.80");
    expect(parseGpaAnswer("85/100")).toBeNull();
  });
});

describe("extractEducation", () => {
  it("rejects maintained/high-school distractors and picks the highest degree", () => {
    const cv = [
      "PROFILE",
      "Scholarship holder, maintained GPA 3.50 each semester.",
      "EDUCATION",
      "Master of Science in Data Science, Universiti Malaya 2022 - 2024",
      "GPA: 3.81/4.00",
      "Bachelor of Engineering in Informatics, Institut Teknologi Contoh 2018 - 2022",
      "GPA: 3.40/4.00",
      "SMA Negeri 1 Contoh 2015 - 2018",
      "GPA: 3.99/4.00 (high school)",
    ].join("\n");
    const r = extractEducation(cv);
    expect(r.gpa).toBe("3.81");
    expect(r.degreeLevel).toBe("S2");
    expect(r.university).toBe("Universiti Malaya");
    expect(r.major).toBe("Data Science");
  });

  it("does not take the target degree as the held degree", () => {
    const cv = "EDUCATION\nUniversitas Contoh Nusantara 2019 - 2023\nS1 Akuntansi\nIPK 3.55\nSTUDY OBJECTIVE\nApplying for PhD in Japan 2028";
    const r = extractEducation(cv);
    expect(r.degreeLevel).toBe("S1");
    const o = extractStudyObjective(cv);
    expect(o).toMatchObject({ destination: "JP", degree: "PhD", startYear: 2028 });
  });

  it("returns null GPA for non-4.0 scales instead of converting", () => {
    const r = extractEducation("EDUCATION\nS1 Fisika, Universitas Contoh\nGPA 87/100");
    expect(r.gpa).toBeNull();
    expect(r.gpaReading?.scale).toBe(100);
  });

  it("flattens table-style converters output", () => {
    const cv =
      "| **EDUCATION**  **Seoul National University** (2020 - 2022)   * Master of Science in Physics - GPA: 3.7/4.0   **WORK EXPERIENCE**  **Analyst, Foo** (2022 - 2024) |";
    const r = extractEducation(cv);
    expect(r.degreeLevel).toBe("S2");
    expect(r.gpa).toBe("3.70");
    expect(r.university).toBe("Seoul National University");
  });

  it("deterministic parse sees text beyond 3000 chars", () => {
    const filler = "Delivered analytics dashboards and reports for stakeholders.\n".repeat(80);
    const cv = `${filler}\nEDUCATION\nBachelor of Science in Biology, University of Foo\nGPA: 3.45/4.00`;
    expect(cv.length).toBeGreaterThan(3000);
    expect(extractEducation(cv).gpa).toBe("3.45");
  });
});

describe("institutionOfLine", () => {
  it.each([
    ["Universiti Teknologi Seri Mutiara, Malaysia", "Universiti Teknologi Seri Mutiara"],
    ["Politeknik Negeri Bandung GPA: 3.5", "Politeknik Negeri Bandung"],
    ["Institut Teknologi Contoh 2018 - 2022", "Institut Teknologi Contoh"],
    ["Massachusetts Institute of Technology", null],
  ])("%s", (line, expected) => {
    const got = institutionOfLine(line);
    if (expected) expect(got).toBe(expected);
    else expect(got === null || got.includes("Institute")).toBe(true);
  });
});

describe("English tests", () => {
  it("parses IELTS, TOEFL (both scales), PTE and Duolingo with range validation", () => {
    expect(parseEnglishTests("IELTS Academic 7.5")[0]?.display).toBe("IELTS 7.5");
    expect(parseEnglishTests("TOEFL iBT: 105/120")[0]?.display).toBe("TOEFL iBT 105");
    expect(parseEnglishTests("Skor TOEFL ITP 543")[0]?.display).toBe("TOEFL ITP 543");
    expect(parseEnglishTests("TOEFL iBT 5.5")[0]?.display).toBe("TOEFL iBT 5.5");
    expect(parseEnglishTests("PTE Academic: 58")[0]?.display).toBe("PTE Academic 58");
    expect(parseEnglishTests("Duolingo English Test: 130")[0]?.display).toBe("Duolingo 130");
  });
  it("rejects traps and out-of-range values", () => {
    expect(parseEnglishTests("English course: IELTS 6 weeks intensive preparation")).toHaveLength(0);
    expect(parseEnglishTests("Target IELTS 7.5, test planned next month")).toHaveLength(0);
    expect(parseEnglishTests("IELTS 11")).toHaveLength(0);
    expect(parseEnglishTests("IELTS 7.3")).toHaveLength(0);
    expect(parseEnglishTests("PTE 120")).toHaveLength(0);
    expect(parseEnglishTests("Duolingo 200")).toHaveLength(0);
    expect(parseEnglishTests("TOEFL ITP 90")).toHaveLength(0);
    expect(extractEnglishScore("LANGUAGE\nEnglish: fluent (no formal test yet)")).toBeNull();
  });
  it("keeps the follow-up answer behaviour", () => {
    expect(parseEnglishScore("IELTS 7.5", true)).toBe("IELTS 7.5");
    expect(parseEnglishScore("belum", true, "id")).toBe("Belum tes");
    expect(parseEnglishScore("7.0", true)).toBe("IELTS 7.0");
  });
});

describe("citizenship", () => {
  it("is set only from an explicit cue", () => {
    expect(detectCitizenship("Citizenship: Indonesian")?.value).toBe("ID");
    expect(detectCitizenship("Kewarganegaraan: WNI")?.value).toBe("ID");
    expect(detectCitizenship("Nationality: Thai")?.value).toBe("OTHER");
    expect(detectCitizenship("Jakarta, Indonesia\nUniversitas Indonesia\nBahasa Indonesia: native")).toBeNull();
  });
});

describe("study objective", () => {
  it("handles bullets, indentation, labels and free-form goals in EN and ID", () => {
    expect(extractStudyObjective("  - Tujuan Studi: S2 di Jerman (2028)")).toMatchObject({ destination: "DE", degree: "Master", startYear: 2028 });
    expect(extractStudyObjective("* Study Objective: PhD in the UK, 2029 intake")).toMatchObject({ destination: "GB", degree: "PhD", startYear: 2029 });
    expect(extractStudyObjective("I aim to continue to Master's in South Korea in 2027.")).toMatchObject({ destination: "KR", degree: "Master", startYear: 2027 });
    expect(extractStudyObjective("Experience\nBuilt a Master data pipeline in Japan office")).toMatchObject({ destination: null });
  });
});

describe("evidence verification", () => {
  const source = "EDUCATION\nS2 Teknik Informatika, Universitas Contoh\nIPK 3.60/4.00\nProfil: maintained GPA 3.50 each semester";
  it("accepts grounded claims and rejects phantom, distractor and mismatched ones", () => {
    const v = verifyLlmResult(
      {
        gpa: { evidence: "IPK 3.60/4.00", value: "3.60/4.00" },
        degreeLevel: { evidence: "S2 Teknik Informatika", value: "S2" },
        englishScore: { evidence: "IELTS 8.0", value: "IELTS 8.0" },
        university: { evidence: "Universitas Contoh", value: "Universitas Contoh" },
        citizenship: { evidence: "Universitas Contoh", value: "ID" },
      },
      source,
    );
    expect(v.gpa).toBe("3.60");
    expect(v.degreeLevel).toBe("S2");
    expect(v.university).toBe("Universitas Contoh");
    expect(v.englishScore).toBeUndefined();
    expect(v.citizenship).toBeUndefined();
    expect(v.rejected).toEqual(expect.arrayContaining(["englishScore", "citizenship"]));
    const d = verifyLlmResult({ gpa: { evidence: "maintained GPA 3.50", value: "3.50" } }, source);
    expect(d.gpa).toBeUndefined();
  });
  it("decideField abstains and keeps deterministic on conflict", () => {
    expect(decideField("3.6", "3.6")).toMatchObject({ confidence: "high" });
    expect(decideField(null, "3.6")).toMatchObject({ source: "llm-verified" });
    expect(decideField("3.6", "3.4")).toMatchObject({ value: "3.6", confidence: "low" });
    expect(decideField(null, null).value).toBeNull();
    expect(containsEvidence(source, "ipk 3.60/4.00")).toBe(true);
    expect(buildEvidenceSchema()).toHaveProperty("properties.gpa");
  });
});

describe("request guard", () => {
  it("sniffs magic bytes and enforces extension/content agreement", () => {
    expect(sniffUploadKind(Buffer.from("%PDF-1.7"))).toBe("pdf");
    expect(inspectUpload({ fileName: "cv.pdf", mimeType: "application/pdf", fileBase64: b64("%PDF-1.7 hello") }).ok).toBe(true);
    expect(inspectUpload({ fileName: "cv.pdf", mimeType: "application/pdf", fileBase64: b64("hello not a pdf") })).toMatchObject({ ok: false, error: "FILE_TYPE_MISMATCH" });
    expect(inspectUpload({ fileName: "evil.exe", mimeType: "", fileBase64: b64("MZ") })).toMatchObject({ ok: false, status: 415 });
    expect(inspectUpload({ fileName: "cv.txt", mimeType: "text/plain", fileBase64: b64(Buffer.from([65, 0, 66])) })).toMatchObject({ ok: false });
    expect(inspectUpload({ fileName: "cv.docx", mimeType: "", fileBase64: b64(Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), Buffer.from("[Content_Types].xml word/document.xml")])) }).ok).toBe(true);
  });
  it("validates the body shape", () => {
    expect(CvAnalyzeBodySchema.safeParse({ consent: true, round: 2, userAnswers: { gpa: "3.5" } }).success).toBe(true);
    expect(CvAnalyzeBodySchema.safeParse({ consent: true, round: 999 }).success).toBe(false);
    expect(CvAnalyzeBodySchema.safeParse({ consent: true, userAnswers: { gpa: 3.5 } }).success).toBe(false);
    expect(CvAnalyzeBodySchema.safeParse({ consent: true, extractedSoFar: { degree: "Bachelor" } }).success).toBe(false);
  });
});

describe("POST /api/cv-analyze error shape", () => {
  const post = (body: unknown) =>
    cvAnalyzePost(
      new Request("http://localhost:3000/api/cv-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  it("returns {ok,error,message} consistently", async () => {
    for (const [body, status, code] of [
      ["{nope", 400, "INVALID_JSON"],
      [{ consent: false }, 400, "CONSENT_REQUIRED"],
      [{ consent: true, round: "x" }, 400, "INVALID_REQUEST"],
      [{ consent: true, fileName: "a.pdf", mimeType: "application/pdf", fileBase64: b64("not pdf") }, 415, "FILE_TYPE_MISMATCH"],
    ] as const) {
      const res = await post(body);
      const j = (await res.json()) as { ok: boolean; error: string; message: string };
      expect(res.status).toBe(status);
      expect(j).toMatchObject({ ok: false, error: code });
      expect(typeof j.message).toBe("string");
    }
  });
  it("never sets citizenship from city or university alone", async () => {
    const res = await post({ consent: true, rawText: "Budi\nJakarta, Indonesia\nEDUCATION\nUniversitas Indonesia\nS1 Hukum IPK 3.4" });
    const j = (await res.json()) as { extractedProfile: { citizenship: string | null; gpa: string | null } };
    expect(j.extractedProfile.citizenship).toBeNull();
    expect(j.extractedProfile.gpa).toBe("3.40");
  });
});
