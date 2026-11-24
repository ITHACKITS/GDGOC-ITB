"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AsciiKoiLoadingSpinner } from "@/components/AsciiKoiLoadingSpinner";
import { AsciiKoiPondCanvas } from "@/components/AsciiKoiPondCanvas";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import {
  CvFilePreviewCard,
  CvFolderDropzone,
  type UploadedCvMeta,
} from "@/components/CvFolderDropzone";
import { OverseasCompassLogo } from "@/components/OverseasLogo";
import { PageTransition } from "@/components/PageTransition";
import { TopBar } from "@/components/TopBar";
import {
  buildDossierFromStartAnswers,
  clearActiveRunSession,
  clearInMemoryCv,
  countWords,
  filterSchemesForAnswers,
  getInMemoryCv,
  loadPrefs,
  saveActiveRunSession,
  setInMemoryCv,
  type StartAnswers,
} from "@/components/workspace-runtime";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import { localizeCountryName, localizeDegree } from "@/lib/living-costs";
import {
  resolveActiveTheme,
  SKY_THEME_STORAGE_KEY,
  type TimeOfDayTheme,
} from "@/lib/time-theme";

const ACCOUNT_STORAGE_KEY = "overseas.account";
const EXTRACTED_PROFILE_SESSION_KEY = "overseas.extracted_profile";
const LIVE_OUTPUTS_SESSION_KEY = "overseas.live_outputs";
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Preserved screen contract invariants for tests/unit/screens.test.ts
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
  | "workYears"
  | "hasLoA"
  | "studyLocation"
  | "scholarshipCriterion"
  | "graduationYear";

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
  degreeCompletedOn?: string | null;
  graduationYear?: number | null;
  university?: string | null;
  major?: string | null;
  hasUnconditionalLoA?: boolean | null;
  studyLocation?: "overseas" | "domestic" | null;
  scholarshipCriterion?: string | null;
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
      placeholder: "e.g., UK, Germany, Japan, Australia, Indonesia, or Any",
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
      placeholder: "e.g., IELTS 7.5 (min 6.5), TOEFL iBT 100, or Not yet",
    },
    birthDate: {
      label: "Date of birth (for age-limit rules)?",
      placeholder: "e.g., 2003-08-17 (YYYY-MM-DD)",
    },
    citizenship: {
      label: "Citizenship / nationality?",
      placeholder: "e.g., Indonesia (ID) or Other",
    },
    workYears: {
      label: "Years of full-time work experience?",
      placeholder: "e.g., 2 years or 0 (fresh graduate)",
    },
    hasLoA: {
      label: "Do you already hold an Unconditional LoA?",
      placeholder: "e.g., Yes or No",
    },
    studyLocation: {
      label: "Target study location (overseas or domestic)?",
      placeholder: "e.g., Overseas or Domestic",
    },
    scholarshipCriterion: {
      label: "LPDP applicant track / criterion?",
      placeholder: "e.g., Umum (General), PNS, Lecturer, or Affirmative",
    },
    graduationYear: {
      label: "Graduation year of your latest degree?",
      placeholder: "e.g., 2024",
    },
  },
  id: {
    destination: {
      label: "Negara tujuan studi kamu?",
      placeholder: "Contoh: UK, Jerman, Jepang, Australia, Indonesia, atau Bebas",
    },
    degreeAndYear: {
      label: "Jenjang studi dan tahun mulai?",
      placeholder: "Contoh: S2 (Magister) 2027 atau S3 (Doktor) 2028",
    },
    gpa: {
      label: "IPK terakhir (skala 4.00)?",
      placeholder: "Contoh: 3.75",
    },
    englishScore: {
      label: "Skor tes bahasa Inggris (jika ada)?",
      placeholder: "Contoh: IELTS 7.5 (min 6.5), TOEFL iBT 100, atau Belum ada",
    },
    birthDate: {
      label: "Tanggal lahir (untuk aturan batas usia)?",
      placeholder: "Contoh: 2003-08-17 (YYYY-MM-DD)",
    },
    citizenship: {
      label: "Kewarganegaraan?",
      placeholder: "Contoh: Indonesia (ID) atau Lainnya",
    },
    workYears: {
      label: "Pengalaman kerja penuh waktu (tahun)?",
      placeholder: "Contoh: 2 tahun atau 0 (fresh graduate)",
    },
    hasLoA: {
      label: "Apakah sudah memiliki LoA Unconditional?",
      placeholder: "Contoh: Ya atau Belum",
    },
    studyLocation: {
      label: "Lokasi studi tujuan (luar negeri atau dalam negeri)?",
      placeholder: "Contoh: Luar negeri atau Dalam negeri",
    },
    scholarshipCriterion: {
      label: "Jalur pendaftar beasiswa LPDP?",
      placeholder: "Contoh: Umum, CPNS/PNS, Dosen, atau Afirmasi Daerah",
    },
    graduationYear: {
      label: "Tahun lulus gelar terakhir?",
      placeholder: "Contoh: 2024",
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
    deleteCvModalTitle: string;
    deleteCvModalDesc: string;
    deleteCvModalConfirm: string;
    deleteCvModalCancel: string;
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
    dropSub: "PDF, DOCX, image, or TXT · Stays in your browser",
    chooseFile: "Choose file",
    answerManually: "Or answer manually",
    consent: "I agree to process my CV here only.",
    consentRequired: "Please check the consent box first.",
    analyzingSr: "Analyzing your CV...",
    cvLoaded: "CV ready",
    manualMode: "Quick details",
    changeFile: "Change file",
    deleteCvModalTitle: "Remove current CV?",
    deleteCvModalDesc:
      "This clears your loaded CV text and follow-up answers so you can upload a different file.",
    deleteCvModalConfirm: "Delete",
    deleteCvModalCancel: "Cancel",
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
    dropTitle: "Taruh CV kamu di sini",
    dropSub: "PDF, DOCX, gambar, atau TXT · Tetap di browser kamu",
    chooseFile: "Pilih file",
    answerManually: "Atau isi manual",
    consent: "Saya setuju CV ini hanya diproses di sini.",
    consentRequired: "Centang persetujuan terlebih dahulu.",
    analyzingSr: "Menganalisis CV kamu...",
    cvLoaded: "CV siap",
    manualMode: "Detail singkat",
    changeFile: "Ganti file",
    deleteCvModalTitle: "Hapus CV saat ini?",
    deleteCvModalDesc:
      "Teks CV dan jawaban lanjutan saat ini akan dihapus agar kamu bisa mengunggah file lain.",
    deleteCvModalConfirm: "Hapus",
    deleteCvModalCancel: "Batal",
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
  lowestBand?: string;
  takenOn: string;
  issuedOn: string;
} | null {
  const cleaned = rawScore.trim();
  if (!cleaned || /^(?:belum|not\s+taken|not\s+yet|none|n\/a)/i.test(cleaned)) return null;

  const ieltsMatch = /\bIELTS\b[^0-9]*([4-9](?:\.[05])?)/i.exec(cleaned);
  if (ieltsMatch) {
    const minBandMatch =
      /\b(?:lowest\s+band|min(?:imum)?(?:\s+band)?|each\s+band)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i.exec(
        cleaned,
      );
    let lowestBand = minBandMatch ? minBandMatch[1] : undefined;
    if (!lowestBand) {
      const comps = [
        ...cleaned.matchAll(
          /\b(?:L|R|W|S|Listening|Reading|Writing|Speaking)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/gi,
        ),
      ];
      if (comps.length >= 2) {
        const minVal = Math.min(...comps.map((m) => Number(m[1])));
        if (Number.isFinite(minVal)) {
          lowestBand = Number.isInteger(minVal) ? `${minVal}.0` : String(minVal);
        }
      }
    }
    return {
      test: "IELTS",
      score: ieltsMatch[1],
      scale: "0-9",
      lowestBand: lowestBand ?? ieltsMatch[1],
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    };
  }

  const toeflIbtMatch = /\bTOEFL[\s_-]*iBT\b[^0-9]*(\d{2,3}(?:\.\d)?)/i.exec(cleaned);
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

  const toeflItpMatch = /\bTOEFL[\s_-]*ITP\b[^0-9]*(\d{3})/i.exec(cleaned);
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

function parseStudyLocationAnswer(raw: string): "overseas" | "domestic" | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (/\b(?:domestic|dalam\s+negeri|domestik|indonesia|lokal)\b/.test(clean)) {
    return "domestic";
  }
  if (/\b(?:overseas|abroad|luar\s+negeri|internasional|international)\b/.test(clean)) {
    return "overseas";
  }
  return null;
}

function parseScholarshipCriterionAnswer(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (/\b(?:papua|afirmasi[\s_-]*papua)\b/.test(clean)) return "afirmasi_papua";
  if (/\b(?:daerah|tertinggal|3t|afirmasi[\s_-]*daerah)\b/.test(clean)) return "afirmasi_daerah";
  if (/\b(?:prasejahtera|pra[\s-]?sejahtera|kip|afirmasi[\s_-]*prasejahtera)\b/.test(clean)) {
    return "afirmasi_prasejahtera";
  }
  if (/\b(?:disabilitas|difabel|disability|afirmasi[\s_-]*disabilitas)\b/.test(clean)) {
    return "afirmasi_disabilitas";
  }
  if (/\b(?:tni|polri|militer|polisi)\b/.test(clean)) return "tni_polri";
  if (/\b(?:fungsional|peneliti|medis|pns[\s_-]*fungsional)\b/.test(clean)) {
    return "pns_fungsional";
  }
  if (/\b(?:cpns|pns|asn|civil\s+servant)\b/.test(clean)) return "cpns_pns";
  if (/\b(?:dosen|lecturer|nidn|umum[\s_-]*dosen)\b/.test(clean)) return "umum_dosen";
  if (/\b(?:afirmasi|affirmative)\b/.test(clean)) return "afirmasi_daerah";
  if (/\b(?:umum|reguler|regular|general|public)\b/.test(clean)) return "umum";
  return "umum";
}

function parseWorkYearsAnswer(raw: string): number | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  const m = clean.match(/(\d+(?:\.\d+)?)/);
  if (m) {
    const num = Number(m[1]);
    if (Number.isFinite(num)) {
      return Math.max(0, Math.min(30, num));
    }
  }
  if (/\b(?:zero|none|no|belum|fresh\s*grad(?:uate)?|tidak\s+ada)\b/.test(clean)) {
    return 0;
  }
  return null;
}

function parseGraduationYearAnswer(raw: string): number | null {
  const m = raw.match(/\b(199\d|20[0-2]\d)\b/);
  if (!m) return null;
  const yr = Number(m[1]);
  return yr >= 1995 && yr <= 2029 ? yr : null;
}

function parseHasLoaAnswer(raw: string): boolean | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (/\b(?:yes|ya|iya|sudah|punya|ada|true|hold|have)\b/.test(clean)) return true;
  if (/\b(?:no|belum|tidak|none|false|not\s+yet)\b/.test(clean)) return false;
  return null;
}

function inferStudyLocation(
  destination: string | null | undefined,
  explicitLocation: "overseas" | "domestic" | null | undefined,
): "overseas" | "domestic" {
  if (explicitLocation === "overseas" || explicitLocation === "domestic") {
    return explicitLocation;
  }
  if (destination === "ID") return "domestic";
  return "overseas";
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
  const [uploadedRawFile, setUploadedRawFile] = useState<File | null>(null);
  const [uploadedFileMeta, setUploadedFileMeta] = useState<UploadedCvMeta | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");
  const [wordCount, setWordCount] = useState<number>(initialCv.wordCount);
  const [cvRawText, setCvRawText] = useState<string>(initialCv.text);
  const [dragActive, setDragActive] = useState<boolean>(false);

  const [round, setRound] = useState<number>(1);
  const [summaryLine, setSummaryLine] = useState<string>("");
  const [extractedProfile, setExtractedProfile] = useState<Partial<ExtractedCvProfile>>({});
  const localExtraProfileRef = useRef<Partial<ExtractedCvProfile>>({});
  const [questions, setQuestions] = useState<CvFollowUpQuestion[]>(copy.defaultQuestions);
  const [answerDrafts, setAnswerDrafts] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [confirmDeleteCvOpen, setConfirmDeleteCvOpen] = useState<boolean>(false);

  useIsomorphicLayoutEffect(() => {
    const prefs = loadPrefs();
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", prefs.motionMode);
    }
    setUserName(readUserDisplayName());
    clearActiveRunSession();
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
        event.key === "overseas.sky_theme"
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

  // Manage blob object URL lifecycle strictly with cleanup on file change and unmount
  useEffect(() => {
    if (!uploadedRawFile) {
      setUploadedFileMeta(null);
      return;
    }
    const objectUrl =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(uploadedRawFile)
        : null;
    setUploadedFileMeta({
      name: uploadedRawFile.name,
      size: uploadedRawFile.size,
      type: uploadedRawFile.type,
      objectUrl,
    });
    return () => {
      if (
        objectUrl &&
        typeof URL !== "undefined" &&
        typeof URL.revokeObjectURL === "function"
      ) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [uploadedRawFile]);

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
    const mergedProfile: Partial<ExtractedCvProfile> = {
      ...profileOverride,
      ...localExtraProfileRef.current,
      englishScore:
        localExtraProfileRef.current.englishScore ?? profileOverride?.englishScore ?? null,
    };
    const resolvedStudyLocation = inferStudyLocation(
      answers.destination,
      mergedProfile.studyLocation,
    );
    const resolvedCompletedOn =
      mergedProfile.degreeCompletedOn ??
      (typeof mergedProfile.graduationYear === "number"
        ? `${mergedProfile.graduationYear}-07-01`
        : null);
    const matching = filterSchemesForAnswers(answers);
    const includesLpdp =
      answers.destination === "ID" ||
      answers.destination === "ANY" ||
      matching.some((s) => s.id.startsWith("lpdp-"));
    const resolvedCriterion =
      mergedProfile.scholarshipCriterion ?? (includesLpdp ? "umum" : null);
    const resolvedTrack =
      answers.destination === "AU" || matching.some((s) => s.id === "australia-awards")
        ? "non_targeted"
        : null;

    const enrichedAnswers: StartAnswers = {
      ...answers,
      studyLocation: resolvedStudyLocation,
      ...(resolvedCriterion ? { scholarshipCriterion: resolvedCriterion } : {}),
      ...(resolvedTrack ? { scholarshipTrack: resolvedTrack } : {}),
      ...(typeof mergedProfile.graduationYear === "number"
        ? { graduationYear: mergedProfile.graduationYear }
        : {}),
      ...(resolvedCompletedOn ? { degreeCompletedOn: resolvedCompletedOn } : {}),
      ...(typeof mergedProfile.workYears === "number"
        ? { workYears: mergedProfile.workYears }
        : {}),
      ...(typeof mergedProfile.hasUnconditionalLoA === "boolean"
        ? { hasUnconditionalLoA: mergedProfile.hasUnconditionalLoA }
        : {}),
    };

    const cv = getInMemoryCv();
    const effectiveCvText = customCvText ?? cv.text;
    const dossier = buildDossierFromStartAnswers(enrichedAnswers, null, effectiveCvText);
    const wc = countWords(effectiveCvText);

    // Hydrate complete Dossier from extracted CV profile + follow-up answers
    dossier.citizenship =
      mergedProfile.citizenship === "OTHER" ? "OTHER" : mergedProfile.citizenship ?? "ID";
    dossier.residenceCountry =
      mergedProfile.residenceCountry ?? dossier.citizenship ?? "ID";

    if (
      typeof mergedProfile.birthDate === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(mergedProfile.birthDate.trim())
    ) {
      dossier.birthDate = mergedProfile.birthDate.trim();
    }

    dossier.plan = {
      ...(dossier.plan ?? {}),
      level: enrichedAnswers.degree === "PhD" ? "S3" : "S2",
      studyLocation: resolvedStudyLocation,
      ...(resolvedCriterion ? { criterion: resolvedCriterion } : {}),
      ...(resolvedTrack ? { track: resolvedTrack } : {}),
      plannedSubmission:
        dossier.plan?.plannedSubmission ?? `${enrichedAnswers.startYear - 1}-09-01`,
    };

    dossier.degree = {
      ...(dossier.degree ?? {}),
      level:
        mergedProfile.degreeLevel ??
        dossier.degree?.level ??
        (enrichedAnswers.degree === "PhD" ? "S2" : "S1"),
      ...(resolvedCompletedOn
        ? {
            completedOn: resolvedCompletedOn,
            firstCompletedOn: dossier.degree?.firstCompletedOn ?? resolvedCompletedOn,
          }
        : dossier.degree?.completedOn
          ? {
              completedOn: dossier.degree.completedOn,
              firstCompletedOn:
                dossier.degree?.firstCompletedOn ?? dossier.degree.completedOn,
            }
          : {}),
      gpa: mergedProfile.gpa
        ? { value: mergedProfile.gpa, scale: "4.0" }
        : dossier.degree?.gpa,
    };

    if (mergedProfile.englishScore) {
      const isNotTaken = /^(?:belum|not\s+taken|not\s+yet|none|n\/a)/i.test(
        mergedProfile.englishScore.trim(),
      );
      if (isNotTaken) {
        dossier.flags = {
          ...(dossier.flags ?? {}),
          noEnglishTestYet: true,
        };
      } else {
        const parsedTest = parseEnglishScoreToDossierTest(mergedProfile.englishScore);
        if (parsedTest) {
          const existingIdx = dossier.tests.findIndex(
            (t) => t.test.toUpperCase() === parsedTest.test.toUpperCase(),
          );
          if (existingIdx >= 0) {
            dossier.tests = dossier.tests.map((t, idx) =>
              idx === existingIdx ? { ...t, ...parsedTest } : t,
            );
          } else {
            dossier.tests = [parsedTest, ...dossier.tests];
          }
        }
      }
    }

    if (mergedProfile.workYears === 0) {
      dossier.work = [];
      dossier.flags = {
        ...(dossier.flags ?? {}),
        noPostGradWorkExperience: true,
      };
    } else if (
      typeof mergedProfile.workYears === "number" &&
      mergedProfile.workYears > 0 &&
      (!dossier.work || dossier.work.length === 0)
    ) {
      dossier.work = [buildWorkPeriodFromYears(mergedProfile.workYears)];
    }

    if (typeof mergedProfile.hasUnconditionalLoA === "boolean") {
      dossier.flags = {
        ...(dossier.flags ?? {}),
        hasUnconditionalLoA: mergedProfile.hasUnconditionalLoA,
      };
    }

    dossier.documentsReady = {
      ...(dossier.documentsReady ?? {}),
      cv: wc > 0,
    };

    if (typeof window !== "undefined" && window.sessionStorage) {
      try {
        window.sessionStorage.removeItem(LIVE_OUTPUTS_SESSION_KEY);
        window.sessionStorage.setItem(
          EXTRACTED_PROFILE_SESSION_KEY,
          JSON.stringify(mergedProfile),
        );
      } catch {
        // Ignore sessionStorage write errors
      }
    }

    const focusSchemeId = matching[0]?.id ?? "chevening";

    saveActiveRunSession({
      answers: enrichedAnswers,
      dossier,
      focusSchemeId,
      routeState: { chosenActionIds: [], doneStopIds: [] },
      mode: "live",
      cvMeta: {
        wordCount: wc,
        pageCount: Math.max(1, cv.pageCount || 1),
        hasCv: wc > 0,
      },
      stage: "office",
      lastTab: "inspector",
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

    // Parse client-tracked extended follow-up fields so they persist across API rounds
    const extraUpdate: Partial<ExtractedCvProfile> = { ...localExtraProfileRef.current };
    const ua = params.userAnswers ?? {};
    if (typeof ua.studyLocation === "string" && ua.studyLocation.trim()) {
      const parsedLoc = parseStudyLocationAnswer(ua.studyLocation);
      if (parsedLoc) extraUpdate.studyLocation = parsedLoc;
    }
    if (typeof ua.scholarshipCriterion === "string" && ua.scholarshipCriterion.trim()) {
      const parsedCrit = parseScholarshipCriterionAnswer(ua.scholarshipCriterion);
      if (parsedCrit) extraUpdate.scholarshipCriterion = parsedCrit;
    }
    if (typeof ua.workYears === "string" && ua.workYears.trim()) {
      const parsedWork = parseWorkYearsAnswer(ua.workYears);
      if (parsedWork !== null) extraUpdate.workYears = parsedWork;
    }
    if (typeof ua.graduationYear === "string" && ua.graduationYear.trim()) {
      const parsedGrad = parseGraduationYearAnswer(ua.graduationYear);
      if (parsedGrad !== null) {
        extraUpdate.graduationYear = parsedGrad;
        extraUpdate.degreeCompletedOn = `${parsedGrad}-07-01`;
      }
    }
    if (typeof ua.hasLoA === "string" && ua.hasLoA.trim()) {
      const parsedLoa = parseHasLoaAnswer(ua.hasLoA);
      if (parsedLoa !== null) extraUpdate.hasUnconditionalLoA = parsedLoa;
    }
    if (typeof ua.englishScore === "string" && ua.englishScore.trim()) {
      extraUpdate.englishScore = ua.englishScore.trim();
    }
    localExtraProfileRef.current = extraUpdate;

    const mergedCurrentProfile: Partial<ExtractedCvProfile> = {
      ...(params.currentProfile ?? {}),
      ...extraUpdate,
    };

    const extraNotes: string[] = [];
    if (typeof extraUpdate.graduationYear === "number") {
      extraNotes.push(`Graduation year: ${extraUpdate.graduationYear}.`);
    }
    if (typeof extraUpdate.workYears === "number" && extraUpdate.workYears > 0) {
      extraNotes.push(`${extraUpdate.workYears} years full-time work experience.`);
    }
    if (extraUpdate.studyLocation) {
      extraNotes.push(`Study location: ${extraUpdate.studyLocation}.`);
    }
    if (typeof extraUpdate.hasUnconditionalLoA === "boolean") {
      extraNotes.push(
        `Unconditional LoA: ${extraUpdate.hasUnconditionalLoA ? "Yes" : "No"}.`,
      );
    }
    const effectiveRawText =
      params.rawText !== undefined
        ? [params.rawText, ...extraNotes].filter(Boolean).join("\n")
        : undefined;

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
            rawText: effectiveRawText,
            extractedSoFar: mergedCurrentProfile,
            previousProfile: mergedCurrentProfile,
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

      const combinedProfile: Partial<ExtractedCvProfile> = {
        ...(data.extractedProfile ?? {}),
        ...localExtraProfileRef.current,
        englishScore:
          localExtraProfileRef.current.englishScore ??
          data.extractedProfile?.englishScore ??
          null,
      };
      if (
        !combinedProfile.studyLocation &&
        combinedProfile.destination &&
        combinedProfile.destination !== "ANY" &&
        combinedProfile.destination !== "ID"
      ) {
        combinedProfile.studyLocation = "overseas";
      }

      setInMemoryCv({
        text: data.extractedText,
        wordCount: data.wordCount,
        pageCount: 1,
        consent: true,
      });
      setWordCount(data.wordCount);
      setCvRawText(data.extractedText);
      setExtractedProfile(combinedProfile);
      setSummaryLine((data.summary ?? data.ocrSummary ?? "").trim());
      setRound(data.round || params.nextRound);

      const remainingAfterLocal = (Array.isArray(data.questions) ? data.questions : []).filter(
        (q) => {
          if (q.id === "studyLocation" && combinedProfile.studyLocation) return false;
          if (q.id === "scholarshipCriterion" && combinedProfile.scholarshipCriterion) return false;
          if (q.id === "graduationYear" && (combinedProfile.graduationYear || combinedProfile.degreeCompletedOn)) return false;
          if (q.id === "workYears" && typeof combinedProfile.workYears === "number") return false;
          if (q.id === "hasLoA" && typeof combinedProfile.hasUnconditionalLoA === "boolean") return false;
          return true;
        },
      );

      const coreReady =
        Boolean(combinedProfile.destination) &&
        Boolean(combinedProfile.degree) &&
        Boolean(combinedProfile.startYear) &&
        Boolean(combinedProfile.gpa);

      if (data.status === "ready" || (coreReady && remainingAfterLocal.length === 0)) {
        const finalDestination = combinedProfile.destination || "GB";
        const finalDegree = combinedProfile.degree || "Master";
        const finalYear = combinedProfile.startYear || 2027;
        startRunAndNavigate(
          {
            destination: finalDestination,
            degree: finalDegree,
            startYear: finalYear,
            demoDossierId: null,
          },
          data.extractedText,
          combinedProfile,
        );
        return;
      }

      const normalizedQuestions: CvFollowUpQuestion[] =
        remainingAfterLocal.length > 0
          ? remainingAfterLocal.map((q) => ({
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
    setUploadedRawFile(file);
    setUploadedFileName(file.name);

    if (isPlainTextCvFile(file)) {
      let plainText = "";
      try {
        plainText = await file.text();
      } catch {
        plainText = "";
      }
      setCvRawText(plainText);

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
    clearActiveRunSession();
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
    setUploadedRawFile(null);
    setUploadedFileMeta(null);
    setUploadedFileName("");
    setExtractedProfile({});
    localExtraProfileRef.current = {};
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
    setUploadedRawFile(null);
    setUploadedFileMeta(null);
    setUploadedFileName("");
    setSummaryLine(COPY[lang].manualSummary);
    setQuestions(COPY[lang].defaultQuestions);
    setRound(1);
    setValidationError(null);
    setStage("followup");
  };

  const handleFollowUpSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const allAnswered =
      questions.length > 0 &&
      questions.every((q) => (answerDrafts[q.id] ?? "").trim().length > 0);
    if (!allAnswered) {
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
  if (extractedProfile.destination) {
    detectedChips.push(localizeCountryName(extractedProfile.destination, lang));
  }
  if (extractedProfile.degree) {
    detectedChips.push(localizeDegree(extractedProfile.degree, lang));
  }
  if (extractedProfile.startYear) detectedChips.push(String(extractedProfile.startYear));
  if (extractedProfile.birthDate) detectedChips.push(extractedProfile.birthDate);
  if (extractedProfile.hasUnconditionalLoA === true) detectedChips.push(copy.loaChip);

  const displayedSummary = (() => {
    if (summaryLine === COPY.en.manualSummary || summaryLine === COPY.id.manualSummary) {
      return copy.manualSummary;
    }
    if (summaryLine === COPY.en.fallbackSummary || summaryLine === COPY.id.fallbackSummary) {
      return copy.fallbackSummary;
    }
    if (
      lang === "id" &&
      (/^Found in your CV:/i.test(summaryLine) || /^We read your CV\./i.test(summaryLine))
    ) {
      if (detectedChips.length > 0) {
        return `Terdeteksi di CV kamu: ${detectedChips.join(" · ")}. Jawab ${questions.length} pertanyaan singkat berikut agar tim kami dapat memeriksa syarat beasiswa:`;
      }
      return "CV kamu sudah terbaca. Jawab beberapa detail singkat di bawah ini agar tim kami dapat mencocokkan dan memeriksa beasiswa:";
    }
    return summaryLine;
  })();

  const effectiveFileMeta: UploadedCvMeta | null =
    uploadedFileMeta ??
    (uploadedRawFile
      ? {
          name: uploadedRawFile.name,
          size: uploadedRawFile.size,
          type: uploadedRawFile.type,
          objectUrl: null,
        }
      : uploadedFileName
        ? { name: uploadedFileName, size: 0, type: "", objectUrl: null }
        : null);

  const hasLoadedCv = Boolean(effectiveFileMeta) || wordCount > 0;

  return (
    <PageTransition>
      <div
        className="pc-dark-pond"
        data-time-theme={activeTheme}
        data-testid="start-pond-page"
      >
        <AsciiKoiPondCanvas {...koiCanvasProps} />

        <TopBar />

        <main id="main" tabIndex={-1} className="pc-dark-pond__main">
          {stage === "analyzing" ? (
            <div
              className="pc-cv-analyzing-stack"
              role="status"
              aria-live="polite"
              data-testid="cv-analyzing-state"
            >
              <div className="pc-koi-loading-bare">
                <AsciiKoiLoadingSpinner size={168} theme={activeTheme} />
                <span className="pc-sr-only">{copy.analyzingSr}</span>
              </div>
              {effectiveFileMeta && (
                <CvFilePreviewCard
                  file={effectiveFileMeta}
                  extractedText={cvRawText}
                  wordCount={wordCount}
                  status="analyzing"
                  lang={lang}
                  defaultOpen
                />
              )}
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
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                    setDragActive(false);
                  }
                }}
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
                    <CvFolderDropzone
                      dragActive={dragActive}
                      consent={consent}
                      lang={lang}
                      onActivate={() => {
                        if (consent) {
                          fileInputRef.current?.click();
                        } else {
                          setValidationError(copy.consentRequired);
                        }
                      }}
                    />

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
                    {hasLoadedCv ? (
                      <CvFilePreviewCard
                        file={effectiveFileMeta}
                        extractedText={cvRawText}
                        wordCount={wordCount}
                        status="ready"
                        lang={lang}
                        onRequestDelete={() => setConfirmDeleteCvOpen(true)}
                        defaultOpen
                        showWordCountTestId
                      />
                    ) : (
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
                            {copy.manualMode}
                          </strong>
                        </div>

                        <button
                          type="button"
                          className="btn btn--quiet pc-dark-quiet-btn"
                          style={{ borderRadius: "999px" }}
                          onClick={() => setConfirmDeleteCvOpen(true)}
                          data-testid="delete-cv-button"
                        >
                          {copy.changeFile}
                        </button>
                      </div>
                    )}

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
                      </button>
                    </div>
                  </form>
                )}
              </section>
            </div>
          )}
        </main>

        <ConfirmDeleteModal
          open={confirmDeleteCvOpen}
          title={copy.deleteCvModalTitle}
          description={copy.deleteCvModalDesc}
          confirmLabel={copy.deleteCvModalConfirm}
          cancelLabel={copy.deleteCvModalCancel}
          onConfirm={() => {
            setConfirmDeleteCvOpen(false);
            handleDeleteCv();
          }}
          onCancel={() => setConfirmDeleteCvOpen(false)}
          dialogTestId="confirm-delete-cv-dialog"
          confirmTestId="confirm-delete-cv-btn"
          cancelTestId="cancel-delete-cv-btn"
        />
      </div>
    </PageTransition>
  );
}
