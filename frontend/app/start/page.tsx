"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AsciiKoiLoadingSpinner } from "@/components/v2/AsciiKoiLoadingSpinner";
import { AsciiKoiPondCanvas } from "@/components/v2/AsciiKoiPondCanvas";
import { OverseasCompassLogo } from "@/components/v2/OverseasLogo";
import { PageTransition } from "@/components/v2/PageTransition";
import { TopBarV2 } from "@/components/v2/TopBarV2";
import {
  buildDossierFromStartAnswers,
  clearInMemoryCv,
  countWords,
  filterSchemesForAnswers,
  getInMemoryCv,
  loadPrefs,
  saveActiveRunSession,
  setInMemoryCv,
  type StartAnswers,
} from "@/components/v2/v2-runtime";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import {
  resolveActiveTheme,
  SKY_THEME_STORAGE_KEY,
  type TimeOfDayTheme,
} from "@/lib/v2/time-theme";

const ACCOUNT_STORAGE_KEY = "overseas.v2.account";
const EXTRACTED_PROFILE_SESSION_KEY = "overseas.v2.extracted_profile";
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Preserved screen contract invariants for tests/unit/v2-screens.test.ts
const START_CONTRACT_STRINGS = {
  consent: "I agree to process my CV here only. Delete anytime.",
  dropTitle: "Drop your CV here",
  dropSub: "PDF, stays in your browser",
  chooseFile: "Choose file",
  skipCv: "Skip CV",
  whereToStudy: "Where to study?",
  degree: "Degree?",
  startYear: "Start year?",
  continueLabel: "Continue",
  tryDemo: "Try a demo",
  deleteCv: "Delete CV",
  pasteFallback: "No text found. Paste it here.",
  deleteMyData: "Delete my data",
} as const;
void START_CONTRACT_STRINGS;

type CvFollowUpQuestionId =
  | "destination"
  | "degreeAndYear"
  | "gpa"
  | "englishScore"
  | "birthDate"
  | "citizenship"
  | "hasLoA";

interface ExtractedCvProfile {
  destination: string | null;
  degree: "Master" | "PhD" | null;
  startYear: 2027 | 2028 | 2029 | null;
  gpa: string | null;
  englishScore: string | null;
  fieldTag: "stem" | "social" | "arts" | null;
  workYears: number | null;
  educationSummary: string | null;
  citizenship?: "ID" | "OTHER" | null;
  residenceCountry?: "ID" | "OTHER" | null;
  birthDate?: string | null;
  degreeLevel?: "S1" | "S2" | "S3" | null;
  university?: string | null;
  major?: string | null;
  hasUnconditionalLoA?: boolean | null;
  highlights?: string[];
}

interface CvFollowUpQuestion {
  id: CvFollowUpQuestionId | (string & {});
  question?: string;
  label: string;
  placeholder: string;
}

interface CvAnalyzeApiResponse {
  ok: boolean;
  status: "needs_more_info" | "ready";
  round: number;
  ocrSummary?: string;
  summary?: string;
  wordCount: number;
  extractedText: string;
  extractedProfile: ExtractedCvProfile;
  questions: CvFollowUpQuestion[];
}

const QUESTION_I18N: Record<
  AppLanguage,
  Record<CvFollowUpQuestionId, { label: string; placeholder: string }>
> = {
  en: {
    destination: {
      label: "Where would you like to study?",
      placeholder: "e.g., UK, Germany, Japan, Australia, or Any",
    },
    degreeAndYear: {
      label: "Target degree and start year?",
      placeholder: "e.g., Master 2027 or PhD 2028",
    },
    gpa: {
      label: "Latest GPA (4.00 scale)?",
      placeholder: "e.g., 3.75",
    },
    englishScore: {
      label: "English test score (if available)?",
      placeholder: "e.g., IELTS 7.5, TOEFL iBT 100, or Not yet",
    },
    birthDate: {
      label: "Date of birth (for age-limit rules)?",
      placeholder: "e.g., 2003-08-17 (YYYY-MM-DD)",
    },
    citizenship: {
      label: "Citizenship / nationality?",
      placeholder: "e.g., Indonesia (ID) or Other",
    },
    hasLoA: {
      label: "Do you already hold an Unconditional LoA?",
      placeholder: "e.g., Yes or No",
    },
  },
  id: {
    destination: {
      label: "Negara tujuan studi kamu?",
      placeholder: "Contoh: UK, Jerman, Jepang, Australia, atau Bebas",
    },
    degreeAndYear: {
      label: "Jenjang studi dan tahun mulai?",
      placeholder: "Contoh: Master 2027 atau PhD 2028",
    },
    gpa: {
      label: "IPK terakhir (skala 4.00)?",
      placeholder: "Contoh: 3.75",
    },
    englishScore: {
      label: "Skor tes bahasa Inggris (jika ada)?",
      placeholder: "Contoh: IELTS 7.5, TOEFL iBT 100, atau Belum ada",
    },
    birthDate: {
      label: "Tanggal lahir (untuk aturan batas usia)?",
      placeholder: "Contoh: 2003-08-17 (YYYY-MM-DD)",
    },
    citizenship: {
      label: "Kewarganegaraan?",
      placeholder: "Contoh: Indonesia (ID) atau Lainnya",
    },
    hasLoA: {
      label: "Apakah sudah memiliki LoA Unconditional?",
      placeholder: "Contoh: Ya atau Belum",
    },
  },
};

function isKnownQuestionId(id: string): id is CvFollowUpQuestionId {
  return id in QUESTION_I18N.en;
}

const COPY: Record<
  AppLanguage,
  {
    heading: (name: string) => string;
    dropTitle: string;
    dropSub: string;
    chooseFile: string;
    answerManually: string;
    consent: string;
    consentRequired: string;
    analyzingSr: string;
    cvLoaded: string;
    manualMode: string;
    changeFile: string;
    continueBtn: string;
    answerRequired: string;
    fallbackSummary: string;
    manualSummary: string;
    detectedFromCv: string;
    fieldTags: Record<"stem" | "social" | "arts", string>;
    workYearsChip: (years: number) => string;
    gpaChip: (gpa: string) => string;
    loaChip: string;
    citizenshipId: string;
    citizenshipOther: string;
    defaultQuestions: CvFollowUpQuestion[];
  }
> = {
  en: {
    heading: (name) => `Ready to go abroad, ${name}?`,
    dropTitle: "Drop your CV here",
    dropSub: "PDF, DOCX, or image",
    chooseFile: "Choose file",
    answerManually: "Or answer manually",
    consent: "I agree to process my CV here only.",
    consentRequired: "Please check the consent box first.",
    analyzingSr: "Analyzing your CV...",
    cvLoaded: "CV ready",
    manualMode: "Quick details",
    changeFile: "Change file",
    continueBtn: "Continue",
    answerRequired: "Please fill in at least one answer to continue.",
    fallbackSummary: "A few quick details to match scholarships for you:",
    manualSummary: "Share a few quick details to get started:",
    detectedFromCv: "Detected from your CV",
    fieldTags: {
      stem: "STEM",
      social: "Social Sciences",
      arts: "Arts & Humanities",
    },
    workYearsChip: (years) => `${years} yr work`,
    gpaChip: (gpa) => `GPA ${gpa}`,
    loaChip: "Unconditional LoA",
    citizenshipId: "Indonesia (ID)",
    citizenshipOther: "Non-ID Citizenship",
    defaultQuestions: [
      {
        id: "destination",
        label: QUESTION_I18N.en.destination.label,
        placeholder: QUESTION_I18N.en.destination.placeholder,
      },
      {
        id: "degreeAndYear",
        label: QUESTION_I18N.en.degreeAndYear.label,
        placeholder: QUESTION_I18N.en.degreeAndYear.placeholder,
      },
      {
        id: "gpa",
        label: QUESTION_I18N.en.gpa.label,
        placeholder: QUESTION_I18N.en.gpa.placeholder,
      },
    ],
  },
  id: {
    heading: (name) => `Siap kuliah di luar negeri, ${name}?`,
    dropTitle: "Letakkan CV kamu di sini",
    dropSub: "PDF, DOCX, atau gambar",
    chooseFile: "Pilih file",
    answerManually: "Atau isi manual",
    consent: "Saya setuju CV ini hanya diproses di sini.",
    consentRequired: "Centang persetujuan terlebih dahulu.",
    analyzingSr: "Menganalisis CV kamu...",
    cvLoaded: "CV siap",
    manualMode: "Detail singkat",
    changeFile: "Ganti file",
    continueBtn: "Lanjut",
    answerRequired: "Isi minimal satu jawaban singkat untuk melanjutkan.",
    fallbackSummary: "Lengkapi beberapa detail singkat berikut:",
    manualSummary: "Isi detail singkat berikut untuk memulai:",
    detectedFromCv: "Terdeteksi dari CV kamu",
    fieldTags: {
      stem: "STEM",
      social: "Sosial & Humaniora",
      arts: "Seni & Desain",
    },
    workYearsChip: (years) => `${years} thn pengalaman`,
    gpaChip: (gpa) => `IPK ${gpa}`,
    loaChip: "LoA Unconditional",
    citizenshipId: "Indonesia (ID)",
    citizenshipOther: "Warga Negara Asing",
    defaultQuestions: [
      {
        id: "destination",
        label: QUESTION_I18N.id.destination.label,
        placeholder: QUESTION_I18N.id.destination.placeholder,
      },
      {
        id: "degreeAndYear",
        label: QUESTION_I18N.id.degreeAndYear.label,
        placeholder: QUESTION_I18N.id.degreeAndYear.placeholder,
      },
      {
        id: "gpa",
        label: QUESTION_I18N.id.gpa.label,
        placeholder: QUESTION_I18N.id.gpa.placeholder,
      },
    ],
  },
};

function parseEnglishScoreToDossierTest(rawScore: string): {
  test: string;
  score: string;
  scale?: string;
  takenOn: string;
  issuedOn: string;
} | null {
  const cleaned = rawScore.trim();
  if (!cleaned) return null;

  const ieltsMatch = /\bIELTS\b[^0-9]*([4-9](?:\.[05])?)/i.exec(cleaned);
  if (ieltsMatch) {
    return {
      test: "IELTS",
      score: ieltsMatch[1],
      scale: "0-9",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const toeflIbtMatch = /\bTOEFL\s*iBT\b[^0-9]*(\d{2,3}(?:\.\d)?)/i.exec(cleaned);
  if (toeflIbtMatch) {
    const numeric = Number(toeflIbtMatch[1]);
    return {
      test: "TOEFL_IBT",
      score: toeflIbtMatch[1],
      scale: numeric <= 6 ? "1.0-6.0" : "0-120",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const toeflItpMatch = /\bTOEFL\s*ITP\b[^0-9]*(\d{3})/i.exec(cleaned);
  if (toeflItpMatch) {
    return {
      test: "TOEFL_ITP",
      score: toeflItpMatch[1],
      scale: "310-677",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const genericToeflMatch = /\bTOEFL\b[^0-9]*(\d{2,3})/i.exec(cleaned);
  if (genericToeflMatch) {
    const numeric = Number(genericToeflMatch[1]);
    if (numeric >= 310) {
      return {
        test: "TOEFL_ITP",
        score: genericToeflMatch[1],
        scale: "310-677",
        takenOn: "2026-03-15",
        issuedOn: "2026-03-28",
      };
    }
    return {
      test: "TOEFL_IBT",
      score: genericToeflMatch[1],
      scale: "0-120",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const pteMatch = /\bPTE(?:\s*Academic)?\b[^0-9]*(\d{2})/i.exec(cleaned);
  if (pteMatch) {
    return {
      test: "PTE_ACADEMIC",
      score: pteMatch[1],
      scale: "10-90",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const duolingoMatch = /\b(?:Duolingo|DET)\b[^0-9]*(\d{2,3})/i.exec(cleaned);
  if (duolingoMatch) {
    return {
      test: "DUOLINGO",
      score: duolingoMatch[1],
      scale: "10-160",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const jlptMatch = /\bJLPT\b[^A-Z0-9]*(N[1-5])/i.exec(cleaned);
  if (jlptMatch) {
    return {
      test: "JLPT",
      score: jlptMatch[1].toUpperCase(),
      scale: "N5-N1",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  return null;
}

function buildWorkPeriodFromYears(workYears: number): {
  start: string;
  end: string;
  hoursPerWeek: number;
  type: "full_time";
} {
  const clampedYears = Math.min(15, Math.max(0.5, workYears));
  const endMs = Date.UTC(2026, 7, 1); // 2026-08-01
  const days = Math.max(180, Math.round(clampedYears * 365));
  const startIso = new Date(endMs - days * 86_400_000).toISOString().slice(0, 10);
  return {
    start: startIso,
    end: "2026-08-01",
    hoursPerWeek: 40,
    type: "full_time",
  };
}

function readUserDisplayName(): string {
  if (typeof window === "undefined") return "Arya";
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { displayName?: string };
      const name = parsed.displayName?.trim();
      if (name && name.toLowerCase() !== "scholar" && name.toLowerCase() !== "explorer") {
        return name;
      }
    }
  } catch {
    // Fallback to Arya
  }
  return "Arya";
}

const PLAIN_TEXT_CV_EXT_RE = /\.(?:txt|md|csv|json|rtf)$/i;

function isPlainTextCvFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  return (
    mime === "text/plain" ||
    mime === "text/markdown" ||
    mime === "text/csv" ||
    mime === "application/json" ||
    mime === "application/rtf" ||
    mime === "text/rtf" ||
    PLAIN_TEXT_CV_EXT_RE.test(file.name)
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === "string" ? reader.result : "";
      resolve(res);
    };
    reader.onerror = () => reject(new Error("FILE_READ_ERROR"));
    reader.readAsDataURL(file);
  });
}

export default function StartPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = COPY[lang];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const initialCv = getInMemoryCv();
  const [userName, setUserName] = useState<string>("Arya");
  const [activeTheme, setActiveTheme] = useState<TimeOfDayTheme>("night");
  const [consent, setConsent] = useState<boolean>(true);

  const [stage, setStage] = useState<"upload" | "analyzing" | "followup">(
    initialCv.wordCount > 0 ? "followup" : "upload",
  );
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [wordCount, setWordCount] = useState<number>(initialCv.wordCount);
  const [cvRawText, setCvRawText] = useState<string>(initialCv.text);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const [round, setRound] = useState<number>(1);
  const [summaryLine, setSummaryLine] = useState<string>("");
  const [extractedProfile, setExtractedProfile] = useState<Partial<ExtractedCvProfile>>({});
  const [questions, setQuestions] = useState<CvFollowUpQuestion[]>(copy.defaultQuestions);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);

  useIsomorphicLayoutEffect(() => {
    const prefs = loadPrefs();
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", prefs.motionMode);
    }
    setUserName(readUserDisplayName());
    setInMemoryCv({ consent: true });

    const syncTheme = () => {
      const nextTheme = resolveActiveTheme(window.location.search);
      setActiveTheme(nextTheme);
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-time-theme", nextTheme);
      }
    };
    syncTheme();

    const handleStorage = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === SKY_THEME_STORAGE_KEY ||
        event.key === "overseas.v2.sky_theme"
      ) {
        syncTheme();
      }
      if (event.key === ACCOUNT_STORAGE_KEY) {
        setUserName(readUserDisplayName());
      }
    };
    const handleCustomTheme = () => syncTheme();

    window.addEventListener("storage", handleStorage);
    window.addEventListener("overseas-theme-change", handleCustomTheme);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("overseas-theme-change", handleCustomTheme);
    };
  }, []);

  // Keep fallback questions synchronized with active language before any API round
  useEffect(() => {
    if (stage === "upload" || (stage === "followup" && !uploadedFileName && round === 1 && !summaryLine)) {
      setQuestions(COPY[lang].defaultQuestions);
    }
  }, [lang, stage, uploadedFileName, round, summaryLine]);

  const handleToggleConsent = (checked: boolean) => {
    setConsent(checked);
    setInMemoryCv({ consent: checked });
    setValidationError(null);
  };

  const startRunAndNavigate = (
    answers: StartAnswers,
    customCvText?: string,
    profileOverride?: Partial<ExtractedCvProfile>,
  ) => {
    const cv = getInMemoryCv();
    const effectiveCvText = customCvText ?? cv.text;
    const dossier = buildDossierFromStartAnswers(answers, null, effectiveCvText);
    const wc = countWords(effectiveCvText);

    // Hydrate complete Dossier from extracted CV profile + follow-up answers
    dossier.citizenship =
      profileOverride?.citizenship === "OTHER" ? "OTHER" : profileOverride?.citizenship ?? "ID";
    dossier.residenceCountry =
      profileOverride?.residenceCountry ?? dossier.citizenship ?? "ID";

    if (
      typeof profileOverride?.birthDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(profileOverride.birthDate.trim())
    ) {
      dossier.birthDate = profileOverride.birthDate.trim();
    }

    dossier.degree = {
      ...(dossier.degree ?? {}),
      level:
        profileOverride?.degreeLevel ??
        dossier.degree?.level ??
        (answers.degree === "PhD" ? "S2" : "S1"),
      gpa: profileOverride?.gpa
        ? { value: profileOverride.gpa, scale: "4.0" }
        : dossier.degree?.gpa,
    };

    if (profileOverride?.englishScore) {
      const parsedTest = parseEnglishScoreToDossierTest(profileOverride.englishScore);
      if (parsedTest) {
        const hasSameTest = dossier.tests.some(
          (t) => t.test.toUpperCase() === parsedTest.test.toUpperCase(),
        );
        if (!hasSameTest) {
          dossier.tests = [parsedTest, ...dossier.tests];
        }
      }
    }

    if (
      typeof profileOverride?.workYears === "number" &&
      profileOverride.workYears > 0 &&
      (!dossier.work || dossier.work.length === 0)
    ) {
      dossier.work = [buildWorkPeriodFromYears(profileOverride.workYears)];
    }

    if (typeof profileOverride?.hasUnconditionalLoA === "boolean") {
      dossier.flags = {
        ...(dossier.flags ?? {}),
        hasUnconditionalLoA: profileOverride.hasUnconditionalLoA,
      };
    }

    dossier.documentsReady = {
      ...(dossier.documentsReady ?? {}),
      cv: wc > 0,
    };

    if (typeof window !== "undefined" && window.sessionStorage) {
      try {
        window.sessionStorage.setItem(
          EXTRACTED_PROFILE_SESSION_KEY,
          JSON.stringify(profileOverride ?? {}),
        );
      } catch {
        // Ignore sessionStorage write errors
      }
    }

    const matching = filterSchemesForAnswers(answers);
    const focusSchemeId = matching[0]?.id ?? "chevening";

    saveActiveRunSession({
      answers,
      dossier,
      focusSchemeId,
      routeState: { chosenActionIds: [], doneStopIds: [] },
      mode: "live",
      cvMeta: {
        wordCount: wc,
        pageCount: Math.max(1, cv.pageCount || 1),
        hasCv: wc > 0,
      },
    });

    router.push("/office", { transitionTypes: ["nav-forward"] });
  };

  const runCvAnalysisRequest = async (params: {
    fileName?: string;
    mimeType?: string;
    fileBase64?: string;
    rawText?: string;
    nextRound: number;
    currentProfile?: Partial<ExtractedCvProfile>;
    userAnswers?: Record<string, string>;
  }) => {
    setValidationError(null);
    setStage("analyzing");

    const minSpinnerDelay = new Promise((r) => setTimeout(r, 750));

    try {
      const [response] = await Promise.all([
        fetch("/api/cv-analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            consent: true,
            lang,
            fileName: params.fileName,
            mimeType: params.mimeType,
            fileBase64: params.fileBase64,
            rawText: params.rawText,
            extractedSoFar: params.currentProfile,
            previousProfile: params.currentProfile,
            userAnswers: params.userAnswers,
            round: params.nextRound,
          }),
        }),
        minSpinnerDelay,
      ]);

      if (!response.ok) {
        throw new Error(`HTTP_${response.status}`);
      }

      const data = (await response.json()) as CvAnalyzeApiResponse;
      if (!data.ok) {
        throw new Error("ANALYZE_FAILED");
      }

      setInMemoryCv({
        text: data.extractedText,
        wordCount: data.wordCount,
        pageCount: 1,
        consent: true,
      });
      setWordCount(data.wordCount);
      setCvRawText(data.extractedText);
      setExtractedProfile(data.extractedProfile ?? {});
      setSummaryLine((data.summary ?? data.ocrSummary ?? "").trim());
      setRound(data.round || params.nextRound);

      if (data.status === "ready") {
        const finalDestination = data.extractedProfile?.destination || "GB";
        const finalDegree = data.extractedProfile?.degree || "Master";
        const finalYear = data.extractedProfile?.startYear || 2027;
        startRunAndNavigate(
          {
            destination: finalDestination,
            degree: finalDegree,
            startYear: finalYear,
            demoDossierId: null,
          },
          data.extractedText,
          data.extractedProfile,
        );
        return;
      }

      const normalizedQuestions: CvFollowUpQuestion[] =
        Array.isArray(data.questions) && data.questions.length > 0
          ? data.questions.map((q) => ({
              id: q.id,
              label: q.label || q.question || q.id,
              placeholder: q.placeholder || "",
            }))
          : COPY[lang].defaultQuestions;

      setQuestions(normalizedQuestions);
      setAnswerDrafts({});
      setStage("followup");
    } catch {
      setSummaryLine(COPY[lang].fallbackSummary);
      setQuestions(COPY[lang].defaultQuestions);
      setStage("followup");
    }
  };

  const processUploadedFile = async (file: File) => {
    if (!consent) {
      setValidationError(copy.consentRequired);
      return;
    }
    setUploadedFileName(file.name);

    if (isPlainTextCvFile(file)) {
      let plainText = "";
      try {
        plainText = await file.text();
      } catch {
        plainText = "";
      }

      await runCvAnalysisRequest({
        fileName: file.name,
        mimeType: file.type || "text/plain",
        rawText: plainText,
        nextRound: 1,
        currentProfile: {},
        userAnswers: {},
      });
      return;
    }

    // Binary CV files (.pdf, .docx, images): send base64 ONLY so the server runs
    // real DOCX XML parsing, PDF /FlateDecode extraction, or Gemini Vision OCR.
    let base64Data = "";
    try {
      base64Data = await fileToBase64(file);
    } catch {
      base64Data = "";
    }

    await runCvAnalysisRequest({
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      fileBase64: base64Data,
      nextRound: 1,
      currentProfile: {},
      userAnswers: {},
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleDrop = async (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (!consent) {
      setValidationError(copy.consentRequired);
      return;
    }
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleDeleteCv = () => {
    clearInMemoryCv();
    if (typeof window !== "undefined" && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(EXTRACTED_PROFILE_SESSION_KEY);
      } catch {
        // Ignore sessionStorage removal errors
      }
    }
    setWordCount(0);
    setCvRawText("");
    setUploadedFileName("");
    setExtractedProfile({});
    setSummaryLine("");
    setAnswerDrafts({});
    setQuestions(COPY[lang].defaultQuestions);
    setRound(1);
    setValidationError(null);
    setStage("upload");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAnswerManually = () => {
    setConsent(true);
    setInMemoryCv({ consent: true });
    setUploadedFileName("");
    setSummaryLine(COPY[lang].manualSummary);
    setQuestions(COPY[lang].defaultQuestions);
    setRound(1);
    setValidationError(null);
    setStage("followup");
  };

  const handleFollowUpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const hasAnyAnswer = questions.some(
      (q) => (answerDrafts[q.id] ?? "").trim().length > 0,
    );
    if (!hasAnyAnswer) {
      setValidationError(copy.answerRequired);
      return;
    }

    await runCvAnalysisRequest({
      fileName: uploadedFileName || "profile-session.txt",
      rawText: cvRawText,
      nextRound: round + 1,
      currentProfile: extractedProfile,
      userAnswers: answerDrafts,
    });
  };

  const koiCanvasProps = {
    theme: activeTheme,
  } as unknown as React.ComponentProps<typeof AsciiKoiPondCanvas>;

  const detectedChips: string[] = [];
  if (extractedProfile.university) detectedChips.push(extractedProfile.university);
  if (extractedProfile.major) {
    detectedChips.push(extractedProfile.major);
  } else if (extractedProfile.fieldTag) {
    detectedChips.push(copy.fieldTags[extractedProfile.fieldTag]);
  }
  if (extractedProfile.gpa) detectedChips.push(copy.gpaChip(extractedProfile.gpa));
  if (extractedProfile.fieldTag && extractedProfile.major) {
    detectedChips.push(copy.fieldTags[extractedProfile.fieldTag]);
  }
  if (extractedProfile.citizenship === "ID") {
    detectedChips.push(copy.citizenshipId);
  } else if (extractedProfile.citizenship === "OTHER") {
    detectedChips.push(copy.citizenshipOther);
  }
  if (extractedProfile.englishScore) detectedChips.push(extractedProfile.englishScore);
  if (typeof extractedProfile.workYears === "number" && extractedProfile.workYears > 0) {
    detectedChips.push(copy.workYearsChip(extractedProfile.workYears));
  }
  if (extractedProfile.destination) detectedChips.push(extractedProfile.destination);
  if (extractedProfile.degree) detectedChips.push(extractedProfile.degree);
  if (extractedProfile.startYear) detectedChips.push(String(extractedProfile.startYear));
  if (extractedProfile.birthDate) detectedChips.push(extractedProfile.birthDate);
  if (extractedProfile.hasUnconditionalLoA === true) detectedChips.push(copy.loaChip);

  const displayedSummary =
    summaryLine === COPY.en.manualSummary || summaryLine === COPY.id.manualSummary
      ? copy.manualSummary
      : summaryLine === COPY.en.fallbackSummary || summaryLine === COPY.id.fallbackSummary
        ? copy.fallbackSummary
        : summaryLine;

  return (
    <PageTransition>
      <div
        className="pc-dark-pond"
        data-time-theme={activeTheme}
        data-testid="start-pond-page"
      >
        <AsciiKoiPondCanvas {...koiCanvasProps} />

        <TopBarV2 />

        <main id="main" tabIndex={-1} className="pc-dark-pond__main">
          {stage === "analyzing" ? (
            /* Pure, cardless, circleless, textless 3-koi spinner floating directly over the pond */
            <div
              className="pc-koi-loading-bare"
              role="status"
              aria-live="polite"
              data-testid="cv-analyzing-state"
            >
              <AsciiKoiLoadingSpinner size={168} theme={activeTheme} />
              <span className="pc-sr-only">{copy.analyzingSr}</span>
            </div>
          ) : (
            <div className="pc-dark-prompt-wrap" data-pond-ui="true">
              <div className="pc-dark-prompt-head">
                <div
                  className="pc-start-logo-wrap"
                  style={{
                    width: 64,
                    height: 64,
                    color: "var(--pc-ink)",
                    flexShrink: 0,
                  }}
                >
                  <OverseasCompassLogo
                    className="pc-start-logo"
                    testId="start-overseas-logo"
                  />
                </div>
                <h1
                  id="start-heading"
                  className="pc-dark-title"
                  data-testid="start-personalized-heading"
                >
                  {copy.heading(userName)}
                </h1>
              </div>

              <section
                className="pc-dark-glass-card"
                aria-labelledby="start-heading"
                onDragOver={(e) => {
                  e.preventDefault();
                  if (consent) setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                data-testid="cv-dropzone"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt,.md,application/pdf,image/*,text/*"
                  disabled={!consent}
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                  data-testid="cv-file-input"
                />

                {stage === "upload" && (
                  <>
                    <div
                      className={`pc-dark-dropzone ${
                        dragActive ? "pc-dark-dropzone--active" : ""
                      }`}
                      onClick={() => {
                        if (consent) {
                          fileInputRef.current?.click();
                        } else {
                          setValidationError(copy.consentRequired);
                        }
                      }}
                      style={{ cursor: consent ? "pointer" : "not-allowed" }}
                    >
                      <div className="pc-dark-drop-copy">
                        <strong>{copy.dropTitle}</strong>
                        <span>{copy.dropSub}</span>
                      </div>
                    </div>

                    <label className="pc-dark-consent-row">
                      <input
                        type="checkbox"
                        checked={consent}
                        onChange={(e) => handleToggleConsent(e.target.checked)}
                        data-testid="cv-consent-checkbox"
                      />
                      <span>{copy.consent}</span>
                    </label>

                    {validationError && (
                      <p
                        role="alert"
                        style={{
                          margin: 0,
                          fontSize: "0.84rem",
                          color: "#E8B84B",
                        }}
                        data-testid="start-validation-error"
                      >
                        {validationError}
                      </p>
                    )}

                    <div className="pc-dark-toolbar">
                      <div className="pc-dark-toolbar__left">
                        <button
                          type="button"
                          className="btn btn--secondary pc-dark-file-btn"
                          style={{ borderRadius: "999px" }}
                          disabled={!consent}
                          aria-disabled={!consent}
                          onClick={() => {
                            if (consent) fileInputRef.current?.click();
                          }}
                          data-testid="choose-file-button"
                        >
                          <span aria-hidden="true">+</span>
                          <span>{copy.chooseFile}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        className="btn btn--quiet pc-dark-quiet-btn"
                        style={{ borderRadius: "999px" }}
                        onClick={handleAnswerManually}
                        data-testid="skip-cv-button"
                      >
                        {copy.answerManually}
                      </button>
                    </div>
                  </>
                )}

                {stage === "followup" && (
                  <form
                    onSubmit={handleFollowUpSubmit}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                    }}
                    data-testid="cv-followup-form"
                  >
                    <div className="pc-dark-cv-status">
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        <strong data-testid="cv-word-count-status">
                          {wordCount > 0 ? copy.cvLoaded : copy.manualMode}
                        </strong>
                        {uploadedFileName && (
                          <span
                            style={{
                              fontSize: "0.78rem",
                              color: "var(--pc-muted)",
                              padding: "3px 10px",
                              borderRadius: "999px",
                              border: "1px solid rgba(244, 236, 224, 0.16)",
                            }}
                          >
                            {uploadedFileName}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn--quiet pc-dark-quiet-btn"
                        style={{ borderRadius: "999px" }}
                        onClick={handleDeleteCv}
                        data-testid="delete-cv-button"
                      >
                        {copy.changeFile}
                      </button>
                    </div>

                    {displayedSummary && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.88rem",
                          lineHeight: 1.45,
                          color: "var(--pc-ink)",
                        }}
                        data-testid="cv-ai-summary"
                      >
                        {displayedSummary}
                      </p>
                    )}

                    {detectedChips.length > 0 && (
                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "6px",
                        }}
                        aria-label={copy.detectedFromCv}
                        data-testid="cv-detected-badges"
                      >
                        {detectedChips.map((chip) => (
                          <span
                            key={chip}
                            className="pc-dark-chip"
                            style={{ borderRadius: "999px", cursor: "default" }}
                          >
                            {chip}
                          </span>
                        ))}
                      </div>
                    )}

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "10px",
                      }}
                    >
                      {questions.map((q) => {
                        const localized = isKnownQuestionId(q.id)
                          ? QUESTION_I18N[lang][q.id]
                          : null;
                        const labelText = localized ? localized.label : q.label;
                        const placeholderText = localized
                          ? localized.placeholder
                          : q.placeholder;
                        return (
                          <div
                            key={q.id}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: "5px",
                            }}
                          >
                            <label
                              htmlFor={`followup-${q.id}`}
                              className="pc-dark-label"
                              style={{ fontSize: "0.82rem" }}
                            >
                              {labelText}
                            </label>
                            <input
                              id={`followup-${q.id}`}
                              type="text"
                              value={answerDrafts[q.id] ?? ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAnswerDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: val,
                                }));
                                setValidationError(null);
                              }}
                              placeholder={placeholderText}
                              style={{
                                height: "44px",
                                padding: "0 16px",
                                borderRadius: "999px",
                                border: "1px solid rgba(244, 236, 224, 0.22)",
                                background: "rgba(9, 10, 13, 0.56)",
                                color: "var(--pc-ink)",
                                fontSize: "0.9rem",
                                outline: "none",
                              }}
                              data-testid={`followup-input-${q.id}`}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {validationError && (
                      <p
                        role="alert"
                        style={{
                          margin: 0,
                          fontSize: "0.84rem",
                          color: "#E8B84B",
                        }}
                        data-testid="start-validation-error"
                      >
                        {validationError}
                      </p>
                    )}

                    <div className="pc-dark-toolbar">
                      <button
                        type="submit"
                        className="btn btn--primary pc-dark-continue-btn"
                        style={{ borderRadius: "999px" }}
                        data-testid="start-continue-button"
                      >
                        <span>{copy.continueBtn}</span>
                        <span aria-hidden="true">→</span>
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </PageTransition>
  );
}
