import { describe, expect, it } from "vitest";
import {
  detectCitizenship,
  extractEducation,
  extractEnglishScore,
  extractStudyObjective,
  institutionOfLine,
  normalizeCvText,
  parseGpaToken,
} from "@/lib/agents/cv-normalizers";
import { extractDocumentLocally, isReadableExtractedText } from "@/lib/agents/cv-local-extractor";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";

const post = (body: unknown) =>
  cvAnalyzePost(
    new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify(body),
    }),
  );

describe("stand-alone n/4 GPA line (real-CV regression, synthetic text)", () => {
  it("parses a bare 3.85/4.00 line next to an institution/period even under another heading", () => {
    const cv = [
      "EXPERIENCE",
      "Universitas Contoh Raya : Bandung, Jawa Barat",
      "",
      "2019 - Present",
      "3.85/4.00",
      "",
      "Teknik Informatika",
    ].join("\n");
    expect(extractEducation(cv).gpa).toBe("3.85");
  });
  it("accepts 'out of 4' and one-decimal forms, rejects /5 and loose fractions", () => {
    expect(extractEducation("EDUCATION\nUniversitas Contoh\n2018 - 2022\n3.6 out of 4").gpa).toBe("3.60");
    expect(extractEducation("EDUCATION\nUniversitas Contoh\n2018 - 2022\n3.6/5").gpa).toBeNull();
    expect(extractEducation("PROJECTS\nScored 3/4 on the quiz\nUniversitas Contoh").gpa).toBeNull();
  });
});

describe("short readable text is not a scan", () => {
  it("keeps a 12-word text file and a short readable string", async () => {
    const text = "Maya Kartika WNI Pendidikan S1 Biologi Universitas Negeri Wanagiri IPK 3.64";
    expect(isReadableExtractedText(text)).toBe(true);
    const r = await extractDocumentLocally({ fileName: "a.txt", mimeType: "text/plain", rawText: text });
    expect(r.needsVisionOcr).toBe(false);
  });
  it("still treats empty/garbled text as unreadable", () => {
    expect(isReadableExtractedText("")).toBe(false);
    expect(isReadableExtractedText("0 L F K D L N D J P D L O F")).toBe(false);
  });
});

describe("institution names", () => {
  it.each([
    ["Mentari Pusaka University, B.Econ, 2018-2022", "Mentari Pusaka University"],
    ["Candrakirana Polytechnic University      BEng Mechatronics     2016 - 2020", "Candrakirana Polytechnic University"],
    ["Wanagiri College of Engineering - MEng Electrical Engineering,", "Wanagiri College of Engineering"],
    ["S2 Magister Manajemen - Sekolah Tinggi Manajemen Sinar (IPK 3.58)", "Sekolah Tinggi Manajemen Sinar"],
    ["SARJANA (S1) ILMU KOMUNIKASI - UNIVERSITAS NEGERI WANAGIRI", "UNIVERSITAS NEGERI WANAGIRI"],
    ["Master of Public Policy, Lintang Pusaka University, GPA 3.67", "Lintang Pusaka University"],
    ["Universiti Sains Kinabalu Raya, 2018-2022. CGPA 3.55/4.00.", "Universiti Sains Kinabalu Raya"],
  ])("%s", (line, expected) => {
    expect(institutionOfLine(line)).toBe(expected);
  });
});

describe("English test traps and phrasings", () => {
  it("requirement sentences are not the candidate's score", () => {
    expect(extractEnglishScore("Profile\nSeeking scholarships that require a minimum GPA of 3.00 and IELTS 6.5 or equivalent.")).toBeNull();
    expect(extractEnglishScore("Applying to programmes needing IELTS 7.0 or above")).toBeNull();
  });
  it("reads 'overall band score of' and comma decimals", () => {
    expect(extractEnglishScore("Languages\nIELTS Academic overall band score of 7.0 (January 2025)")?.display).toBe("IELTS 7.0");
    expect(extractEnglishScore("Sertifikasi\nSkor IELTS: 7,5")?.display).toBe("IELTS 7.5");
    expect(extractEnglishScore("TOEFL iBT 104")?.display).toBe("TOEFL iBT 104");
  });
});

describe("GPA phrasings", () => {
  it.each([
    ["Cumulative GPA: 3.72 (scale of 4.0)", "3.72"],
    ["Indeks Prestasi Kumulatif 3,81 dari skala 4,00.", "3.81"],
    ["IPK sementara 3.64.", "3.64"],
    ["Master of Public Policy, GPA 3.67 on a 4-point scale", "3.67"],
    ["Grade point average 3.47 out of 4.00.", "3.47"],
  ])("%s", (line, expected) => {
    expect(parseGpaToken(line)?.normalized4).toBe(expected);
  });
  it("required minimums and 'or higher' conditions are not the applicant's GPA", () => {
    const r = extractEducation("Education\nLintang Pusaka University, Bachelor of Architecture, 2018-2022. GPA: 3.62\nA scholarship required a GPA of 3.5 or higher, which I maintained.");
    expect(r.gpa).toBe("3.62");
  });
});

describe("citizenship phrasings", () => {
  it("I hold Indonesian citizenship, bare WNI, and label/value on separate lines", () => {
    expect(detectCitizenship("Born 3 March 2001. I hold Indonesian citizenship.")?.value).toBe("ID");
    expect(detectCitizenship("Maya\nWNI\nPendidikan")?.value).toBe("ID");
    expect(detectCitizenship("| Citizen of\n| Indonesia\n| Highest degree")?.value).toBe("ID");
    expect(detectCitizenship("KEWARGANEGARAAN: INDONESIA")?.value).toBe("ID");
    expect(detectCitizenship("Nationality: Malaysian")?.value).toBe("OTHER");
  });
});

describe("education layouts", () => {
  it("inline 'Pendidikan Terakhir:' labels pick the highest degree", () => {
    const cv = [
      "SITI",
      "Pendidikan Terakhir: S2 Magister Manajemen - Sekolah Tinggi Manajemen Sinar (IPK 3.58)",
      "Pendidikan Sebelumnya: S1 Akuntansi - Universitas Garuda Sakti (IPK 3.30)",
    ].join("\n");
    const r = extractEducation(cv);
    expect(r.degreeLevel).toBe("S2");
    expect(r.gpa).toBe("3.58");
    expect(r.university).toBe("Sekolah Tinggi Manajemen Sinar");
  });
  it("'Highest education' heading and short one-line CV", () => {
    const r = extractEducation("Highest education\n\nS2 - Teknik Elektro, Universitas Tirta Bahari (IPK 3.61)");
    expect(r).toMatchObject({ degreeLevel: "S2", gpa: "3.61", university: "Universitas Tirta Bahari" });
  });
  it("major directly after '(Hons)' or '(S2)'", () => {
    expect(extractEducation("Education\nBachelor of Arts (Hons) English Literature, Tarumaya State University, 2017-2021.").major).toBe("English Literature");
    expect(extractEducation("Education\nMaster of Science (S2) Agronomi\nInstitut Pertanian Candrakirana, IPK 3.74").major).toBe("Agronomi");
  });
  it("B.Econ counts as a bachelor degree", () => {
    expect(extractEducation("EDUCATION\n- Mentari Pusaka University, B.Econ, 2018-2022\n- Overall GPA: 3.76").degreeLevel).toBe("S1");
  });
});

describe("objective phrasings", () => {
  it("'Aspirations' heading with doctoral research", () => {
    expect(extractStudyObjective("Aspirations\nAspiring to pursue doctoral research in Australia, 2029.")).toMatchObject({ destination: "AU", degree: "PhD", startYear: 2029 });
  });
});

describe("table text flattening", () => {
  it("turns label/value table rows into lines", () => {
    expect(normalizeCvText("| Date of birth | 14/02/1997 |\n| --- | --- |")).toContain("14/02/1997");
  });
});

describe("birth dates (W4-6): never fabricate month or day", () => {
  const ask = async (extra: Record<string, string>, rawText = "Budi\nEDUCATION\nS1 Hukum, Universitas Contoh") => {
    const res = await post({ consent: true, rawText, userAnswers: extra });
    return (await res.json()) as {
      extractedProfile: { birthDate: string | null };
      notices: Array<{ code: string }>;
      extraction: { birthYear: number | null };
    };
  };
  it("a bare year or an age gives no date, a notice and the year", async () => {
    const y = await ask({ birthDate: "2002" });
    expect(y.extractedProfile.birthDate).toBeNull();
    expect(y.notices.some((n) => n.code === "BIRTH_YEAR_ONLY")).toBe(true);
    expect(y.extraction.birthYear).toBe(2002);
    const a = await ask({ birthDate: "age 24" });
    expect(a.extractedProfile.birthDate).toBeNull();
    expect(a.extraction.birthYear).toBe(new Date().getFullYear() - 24);
  });
  it("rejects impossible dates, keeps real ones, reads 'Lahir di' and table rows", async () => {
    expect((await ask({ birthDate: "2005-02-31" })).extractedProfile.birthDate).toBeNull();
    expect((await ask({ birthDate: "29 Februari 2001" })).extractedProfile.birthDate).toBeNull();
    expect((await ask({ birthDate: "29 Februari 2000" })).extractedProfile.birthDate).toBe("2000-02-29");
    const cv = await ask({}, "Dewi\nLahir di Medan, 12 Agustus 2000.\nEDUCATION\nS1 Hukum, Universitas Contoh");
    expect(cv.extractedProfile.birthDate).toBe("2000-08-12");
    const table = await ask({}, "Nadia\n| Date of birth | 14/02/1997 |\n| Citizen of | Indonesia |");
    expect(table.extractedProfile.birthDate).toBe("1997-02-14");
  });
});

describe("W3 smaller fixes", () => {
  it("/api/chat rejects non-object JSON", async () => {
    const { POST } = await import("@/app/api/chat/route");
    for (const body of ["42", "\"hi\"", "null", "[1,2]"]) {
      const res = await POST(
        new Request("http://localhost:3000/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
          body,
        }),
      );
      expect(res.status, body).toBe(400);
    }
  });
  it("scanned/unreadable image with LLM off carries a visible notice", async () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
    const res = await post({ consent: true, fileName: "scan.png", mimeType: "image/png", fileBase64: png.toString("base64") });
    const j = (await res.json()) as { notices: Array<{ code: string }> };
    expect(j.notices.some((n) => n.code === "SCANNED_NOT_READABLE")).toBe(true);
  });
});
