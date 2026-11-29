import { describe, expect, it } from "vitest";
import { parseCvPrefill, inspectCvText } from "@/lib/agents/cv-extract";
import { isReadableExtractedText, scrubPii } from "@/lib/agents/cv-local-extractor";
import {
  parseCookieHeader,
  revokeSessionJti,
  signSessionToken,
  verifySessionToken,
} from "@/frontend/lib/session-token";
import {
  handleChatTurn,
  runDeterministicAgents,
} from "@/lib/agents/reducer";
import { computeAgentRequiredGaps } from "@/lib/agents/agent-skills";
import { runCheck } from "@/lib/engine";
import { createEmptyDossier } from "@/lib/data/empty-dossier";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";
import { POST as docReviewPost } from "@/app/api/document-review/route";

const ARYA_CV_TEXT = `
SYNTHETIC ITS APPLICANT
Email: applicant.test@example.edu
PENDIDIKAN
Institut Teknologi Sepuluh Nopember, Surabaya, Indonesia Agustus 2024 - Sekarang
Teknologi Informasi - IPK 3.95/4.00
• Kepala Asisten Dosen pada mata kuliah: Struktur Data & Pemrograman Berorientasi Objek.
PENGALAMAN KERJA
Hamilku.ID
AI NLP Backend Specialist Jun 2026 – Sekarang
Institut Teknologi Sepuluh Nopember (DIRPAIP) Nov 2025 – Sekarang
• Sebagai Asisten Helpdesk/IT Technical Support Shortcourse S2 Petrokimia, ILITS, dan SMITS
Admin Lab KCKS Teknologi Informasi ITS Okt 2025 – Sekarang
AI Engineer - WFA
• Mengembangkan sistem klasifikasi dokumen skripsi berbasis kecerdasan buatan.
PENGHARGAAN DAN PRESTASI
Finalis Hackathon AI/ML Hulu Migas 2026
Juara 2 Cyberhack Hackathon 2025/2026
KEAHLIAN
Bahasa: Bahasa Indonesia, Bahasa Inggris
`;

describe("CV extraction, rules accuracy, and multi-agent regression suite", () => {
  it("never misclassifies 'Shortcourse S2' or appended 'Applying for PhD' as prior S2/S3 degree", () => {
    const prefill = parseCvPrefill(
      `${ARYA_CV_TEXT}\nStudy Objective: Applying for PhD in ANY (2028 intake).`,
    );
    // Degree level is never defaulted: S1 (a real cue) or unknown are fine, S2/S3 are not.
    expect([undefined, "S1"]).toContain(prefill.detected.degreeLevel);
    expect(prefill.detected.gpa?.value).toBe("3.95");
    expect(prefill.detected.workYears).toBeUndefined();
  });

  it("cv-analyze never reports S2/S3 as the prior degree for the same CV", async () => {
    const res = await cvAnalyzePost(
      new Request("http://localhost:3000/api/cv-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
        body: JSON.stringify({
          consent: true,
          lang: "en",
          fileName: "arya.txt",
          rawText: `${ARYA_CV_TEXT}
Study Objective: Applying for PhD in ANY (2028 intake).`,
          round: 1,
        }),
      }),
    );
    const data = (await res.json()) as {
      extractedProfile: { degreeLevel: string | null };
      questions: Array<{ id: string }>;
    };
    expect([null, undefined, "S1"]).toContain(data.extractedProfile.degreeLevel);
  });

  it("rejects CID-shifted single-character PDF gibberish in isReadableExtractedText", () => {
    const garbled =
      "0 L F K D L N D J P D L O F R P ZZZ OLQNHGLQFRPLQLFD]LND KWWSVLFD]]VLWH 6800$5 Q Q I R U P D W L R Q";
    expect(isReadableExtractedText(garbled)).toBe(false);
    expect(isReadableExtractedText(ARYA_CV_TEXT)).toBe(true);
  });

  it("never overwrites explicit user dossier GPA or degree level with CV regex guesses in runDeterministicAgents", () => {
    const base = createEmptyDossier();
    base.citizenship = "ID";
    base.residenceCountry = "ID";
    base.birthDate = "1988-05-10"; // Age 38 (> 35 LPDP Umum S2 limit)
    base.plan = { level: "S2", studyLocation: "overseas", criterion: "umum" };
    base.degree = { level: "S1", gpa: { value: "2.75", scale: "4.0" } };
    base.tests = [
      { test: "IELTS", score: "6.0", scale: "0-9", lowestBand: "5.5", takenOn: "2026-03-15", issuedOn: "2026-03-28" },
    ];
    base.flags = { hasUnconditionalLoA: false, noPostGradWorkExperience: true };

    const run = runDeterministicAgents(
      { destination: "ANY", degree: "Master", startYear: 2027 },
      base,
      ARYA_CV_TEXT,
      "2026-11-20",
    );

    const lpdpStem = run.outputs.inspector!.schemes.find((s) => s.schemeId === "lpdp-stem")!;
    const byId = new Map(lpdpStem.check.verdicts.map((v) => [v.ruleId, v]));
    expect(byId.get("lpdp-stem-prior-degree")?.status).toBe("met");
    expect(byId.get("lpdp-stem-gpa-umum")?.status).toBe("not_met");
    expect(byId.get("lpdp-stem-gpa-umum")?.reasonCode).toBe("GPA_BELOW_MIN");
    expect(byId.get("lpdp-stem-age-umum")?.status).toBe("not_met");
    expect(byId.get("lpdp-stem-test-accepted-min-umum")?.status).toBe("not_met");

    const chevening = run.outputs.inspector!.schemes.find((s) => s.schemeId === "chevening")!;
    const chevWork = chevening.check.verdicts.find((v) => v.ruleId === "chev-work-hours");
    expect(chevWork?.status).toBe("not_met");
    expect(chevWork?.reasonCode).toBe("HOURS_BELOW_MIN");
  });

  it("ranks LPDP STEM #1 (0 gaps) ahead of Chevening (2 gaps) for a fresh-grad STEM student targeting UK Master", () => {
    const base = createEmptyDossier();
    base.citizenship = "ID";
    base.residenceCountry = "ID";
    base.birthDate = "2006-05-10";
    base.plan = { level: "S2", studyLocation: "overseas", criterion: "umum" };
    base.degree = {
      level: "S1",
      completedOn: "2028-07-01",
      firstCompletedOn: "2028-07-01",
      gpa: { value: "3.95", scale: "4.0" },
    };
    base.tests = [
      { test: "IELTS", score: "7.5", scale: "0-9", lowestBand: "7.0", takenOn: "2026-03-15", issuedOn: "2026-03-28" },
    ];
    base.flags = { hasUnconditionalLoA: false, noPostGradWorkExperience: true };

    const run = runDeterministicAgents(
      { destination: "GB", degree: "Master", startYear: 2027 },
      base,
      ARYA_CV_TEXT,
      "2026-11-20",
    );

    const ordered = run.outputs.inspector!.schemes.map((s) => s.schemeId);
    expect(ordered[0]).toBe("lpdp-stem");
    expect(run.outputs.inspector!.schemes[0].notMetCount).toBe(0);
    const chev = run.outputs.inspector!.schemes.find((s) => s.schemeId === "chevening")!;
    expect(chev.notMetCount).toBeGreaterThanOrEqual(2);
  });

  it("handles workYears, graduationYear, studyLocation, and scholarshipCriterion in /api/cv-analyze follow-ups", async () => {
    const req = new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({
        consent: true,
        lang: "en",
        fileName: "arya.txt",
        rawText: ARYA_CV_TEXT,
        round: 2,
        userAnswers: {
          destination: "UK",
          degreeAndYear: "Master 2027",
          englishScore: "IELTS 7.5",
          birthDate: "2006-05-10",
          workYears: "0",
          graduationYear: "2028",
          scholarshipCriterion: "umum",
          hasLoA: "No",
          citizenship: "WNI",
          degreeLevel: "S1",
          // Test details are never defaulted: the student states them (or says she does not know).
          testDate: "Not sure",
          testIssuedDate: "Not sure",
          lowestBand: "Not sure",
        },
      }),
    });
    const res = await cvAnalyzePost(req);
    const data = (await res.json()) as {
      ok: boolean;
      status: string;
      extractedProfile: Record<string, unknown>;
      questions: Array<{ id: string }>;
    };
    expect(data.ok).toBe(true);
    expect(data.status).toBe("ready");
    expect(data.questions).toHaveLength(0);
    expect(data.extractedProfile.workYears).toBe(0);
    expect(data.extractedProfile.graduationYear).toBe(2028);
    expect(data.extractedProfile.scholarshipCriterion).toBe("umum");
    expect(data.extractedProfile.studyLocation).toBe("overseas");
  });

  it("evaluates noEnglishTestYet honestly as not_met unless waived by Unconditional LoA", () => {
    const d = createEmptyDossier();
    d.citizenship = "ID";
    d.plan = { level: "S2", studyLocation: "overseas", criterion: "umum" };
    d.degree = { level: "S1", gpa: { value: "3.95", scale: "4.0" } };
    d.flags = { hasUnconditionalLoA: false, noEnglishTestYet: true };
    const c1 = runCheck("lpdp-stem", d, { asOfDate: "2026-11-20" });
    expect(
      c1.verdicts.find((v) => v.ruleId === "lpdp-stem-test-accepted-min-umum")?.status,
    ).toBe("not_met");

    d.flags.hasUnconditionalLoA = true;
    const c2 = runCheck("lpdp-stem", d, { asOfDate: "2026-11-20" });
    expect(
      c2.verdicts.find((v) => v.ruleId === "lpdp-stem-test-accepted-min-umum")?.status,
    ).toBe("not_applicable");

    // DAAD EPOS must also flag daad-work when applicant explicitly has 0 post-grad work experience
    // even if their graduation date was > 2 years ago.
    const dDaad = createEmptyDossier();
    dDaad.citizenship = "ID";
    dDaad.plan = { level: "S2", studyLocation: "overseas", plannedSubmission: "2026-09-01" };
    dDaad.degree = { level: "S1", completedOn: "2020-07-01", firstCompletedOn: "2020-07-01" };
    dDaad.work = [];
    dDaad.flags = { noPostGradWorkExperience: true };
    const cDaad = runCheck("daad-epos", dDaad, { asOfDate: "2026-11-20" });
    expect(cDaad.verdicts.find((v) => v.ruleId === "daad-work")?.status).toBe("not_met");
  });

  it("handles chat commands for LPDP STEM, Australia Awards, and TOEFL iBT accurately", () => {
    const d = createEmptyDossier();
    const tStem = handleChatTurn({
      message: "Focus LPDP STEM",
      tabId: "inspector",
      dossier: d,
      focusSchemeId: "chevening",
    });
    expect(tStem.proposals[0]?.target).toBe("lpdp-stem");

    const tAas = handleChatTurn({
      message: "Focus Australia Awards",
      tabId: "inspector",
      dossier: d,
      focusSchemeId: "chevening",
    });
    expect(tAas.proposals[0]?.target).toBe("australia-awards");

    const tToefl = handleChatTurn({
      message: "Update my TOEFL iBT score to 100",
      tabId: "inspector",
      dossier: d,
      focusSchemeId: "fulbright-masters",
    });
    const toPayload = tToefl.proposals[0]?.to as Array<{ test: string; score: string }>;
    expect(toPayload?.[0]?.test).toBe("TOEFL_IBT");
    expect(toPayload?.[0]?.score).toBe("100");

    const tStip = handleChatTurn({
      message: "Focus Stipendium Hungaricum",
      tabId: "inspector",
      dossier: d,
      focusSchemeId: "chevening",
    });
    expect(tStip.proposals[0]?.target).toBe("stipendium-hungaricum");
  });

  it("preserves explicit studyLocation on ANY destination and dismisses tests/work needs when zero/not-yet flags are set", async () => {
    const d = createEmptyDossier();
    d.citizenship = "ID";
    d.plan = { level: "S2", studyLocation: "domestic", criterion: "umum" };
    d.degree = { level: "S1", gpa: { value: "3.95", scale: "4.0" } };
    d.flags = { noEnglishTestYet: true, noPostGradWorkExperience: true };

    const run = runDeterministicAgents(
      { destination: "ANY", degree: "Master", startYear: 2027 },
      d,
      undefined,
      "2026-11-20",
    );
    expect(run.effectiveDossier.plan?.studyLocation).toBe("domestic");
    const chevRow = run.outputs.inspector?.schemes.find((s) => s.schemeId === "chevening");
    expect(chevRow?.needsAnswerQuestions.some((q) => q.field === "work")).toBe(false);
    const lpdpRow = run.outputs.inspector?.schemes.find((s) => s.schemeId === "lpdp-stem");
    expect(lpdpRow?.needsAnswerQuestions.some((q) => q.field === "tests")).toBe(false);

    // Fractional work years "0.5" must NOT be misparsed as 0
    const req = new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({
        consent: true,
        lang: "en",
        rawText: ARYA_CV_TEXT,
        userAnswers: { workYears: "0.5 years" },
        round: 2,
      }),
    });
    const res = await cvAnalyzePost(req);
    const data = (await res.json()) as { extractedProfile: { workYears?: number | null } };
    expect(data.extractedProfile.workYears).toBe(0.5);
  });

  it("does not falsely mark missing language score or referees as met on Arya CV in Examiner & Document Review", async () => {
    const ex = inspectCvText(ARYA_CV_TEXT, true);
    const byId = new Map(ex.sections.map((s) => [s.id, s.status]));
    expect(byId.get("sec-education")).toBe("Checked");
    expect(byId.get("sec-experience")).toBe("Checked");
    expect(byId.get("sec-objective")).toBe("Checked");
    expect(byId.get("sec-language")).toBe("cannot verify");
    expect(byId.get("sec-referees")).toBe("cannot verify");

    const req = new Request("http://localhost:3000/api/document-review", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({
        schemeId: "lpdp-stem",
        docKey: "cv",
        text: ARYA_CV_TEXT,
        lang: "en",
      }),
    });
    const res = await docReviewPost(req);
    const data = (await res.json()) as {
      ok: boolean;
      suggestedStatus: string;
      criteria: Array<{ id: string; status: string }>;
    };
    expect(data.ok).toBe(true);
    const critMap = new Map(data.criteria.map((c) => [c.id, c.status]));
    expect(critMap.get("cv_language_certs")).toBe("missing");
    expect(critMap.get("cv_honors_referees")).toBe("partly");
    expect(data.suggestedStatus).toBe("in_progress");

    const gaps = computeAgentRequiredGaps({
      destination: "GB",
      degree: "Master",
      startYear: 2027,
      gpa: "3.95",
      englishScore: "IELTS 7.5",
      citizenship: "ID",
      birthDate: "2006-05-10",
      workYears: 0,
      graduationYear: 2028,
      scholarshipCriterion: "umum",
      hasUnconditionalLoA: false,
      degreeLevel: "S1",
      englishTestTakenOn: null,
      englishTestIssuedOn: null,
      ieltsLowestBand: null,
    });
    expect(gaps.suggestedQuestions).toHaveLength(0);
  });

  it("never fabricates fake GPA 3.50 on round >= 3, hardens PII scrubbing, and enforces cookie/JTI safety", async () => {
    const req = new Request("http://localhost:3000/api/cv-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://localhost:3000" },
      body: JSON.stringify({
        consent: true,
        lang: "en",
        rawText: "SYNTHETIC APPLICANT\nComputer Science student at ITS Surabaya.",
        round: 3,
      }),
    });
    const res = await cvAnalyzePost(req);
    const data = (await res.json()) as {
      status: string;
      extractedProfile: { gpa: string | null; destination: string | null };
    };
    expect(data.status).toBe("ready");
    expect(data.extractedProfile.gpa).toBeNull();
    expect(data.extractedProfile.destination).toBe("ANY");

    const piiSample =
      "NPWP 12.345.678.9-012.345 Passport No: A1234567 https://linkedin.com/in/testuser\nJl. Sukolilo Raya No. 12 RT 01/RW 02\nPENDIDIKAN\nInstitut Teknologi Sepuluh Nopember";
    const scrubbed = scrubPii(piiSample);
    expect(scrubbed.text).not.toContain("12.345.678.9-012.345");
    expect(scrubbed.text).not.toContain("A1234567");
    expect(scrubbed.text).not.toContain("linkedin.com/in/testuser");
    expect(scrubbed.text).not.toContain("Jl. Sukolilo Raya");
    expect(scrubbed.text).toContain("PENDIDIKAN");
    expect(scrubbed.text).toContain("Institut Teknologi Sepuluh Nopember");
    expect(scrubbed.scrubbedPiiCount).toBeGreaterThanOrEqual(4);

    // Malformed percent-encoded cookie must never throw URIError
    const parsed = parseCookieHeader("overseas_session=%E0%A4%A; other=ok");
    expect(parsed.get("other")).toBe("ok");

    // Revoked JTI must fail verification immediately
    const token = await signSessionToken({
      sub: "usr-revoke-test",
      email: "revoke@example.edu",
      displayName: "Revoke Test",
      role: "user",
      ttlSec: 300,
    });
    const before = await verifySessionToken(token, "user");
    expect(before).not.toBeNull();
    revokeSessionJti(before!.jti, before!.exp);
    const after = await verifySessionToken(token, "user");
    expect(after).toBeNull();
  });
});
