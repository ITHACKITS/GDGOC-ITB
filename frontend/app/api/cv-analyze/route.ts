import { withRequestGeminiKey } from "@/frontend/lib/gemini-key";
import {
  enforceRateLimit,
  requireUserSession,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import type { AppLanguage } from "@/lib/i18n/use-language";
import {
  computeAgentRequiredGaps,
  type CvFollowUpQuestion,
  type ExtractedCvProfile,
} from "@/lib/agents/agent-skills";
import {
  countWords,
  parseCvPrefill,
  splitStudentAnswers,
  STUDENT_ANSWERS_MARKER,
} from "@/lib/agents/cv-extract";
import {
  isNoEnglishTestAnswer,
  isUnknownAnswer,
  parseBandAnswer,
  parseTestDateAnswer,
} from "@/lib/agents/english-test";
import {
  compressCvForLlm,
  extractDocumentLocally,
  scrubPii,
  stripBase64Prefix,
} from "@/lib/agents/cv-local-extractor";
import {
  detectCitizenship,
  normalizeCvText,
  extractEducation,
  extractEnglishScore,
  extractStudyObjective,
  parseCitizenshipAnswer,
  parseDestinationCode,
  parseEnglishScore,
  parseGpaAnswer,
  parseStartYear,
  parseTargetDegree,
} from "@/lib/agents/cv-normalizers";
import {
  buildEvidencePrompt,
  buildEvidenceSchema,
  decideField,
  verifyLlmResult,
  type LlmEvidenceResult,
} from "@/lib/agents/cv-llm-extract";
import {
  CV_MAX_BODY_BYTES,
  CvAnalyzeBodySchema,
  cvErrorBody,
  inspectUpload,
  zodIssues,
} from "@/lib/agents/cv-request-guard";
import {
  GEMINI_MODEL,
  callGeminiJson,
  isLiveLlmEnabled,
} from "@/lib/agents/gemini-client";

export const maxDuration = 60;

export type { CvFollowUpQuestion, ExtractedCvProfile };

export interface CvAnalyzeRequest {
  consent: boolean;
  lang?: AppLanguage;
  fileName?: string;
  mimeType?: string;
  fileBase64?: string;
  rawText?: string;
  extractedSoFar?: Partial<ExtractedCvProfile>;
  previousProfile?: Partial<ExtractedCvProfile>;
  userAnswers?: Record<string, string>;
  round?: number;
  /** Explicit opt-in to send a scanned/image CV to Gemini vision. */
  visionConsent?: boolean;
}

interface LlmFollowUpPolishResult {
  questions?: Array<{
    id?: string;
    question?: string;
    placeholder?: string;
  }>;
}

const MONTH_NAME_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  januari: "01",
  feb: "02",
  february: "02",
  februari: "02",
  mar: "03",
  march: "03",
  maret: "03",
  apr: "04",
  april: "04",
  may: "05",
  mei: "05",
  jun: "06",
  june: "06",
  juni: "06",
  jul: "07",
  july: "07",
  juli: "07",
  aug: "08",
  august: "08",
  agu: "08",
  agustus: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  okt: "10",
  oktober: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
  des: "12",
  desember: "12",
};

function normalizeLang(raw: unknown): AppLanguage {
  return raw === "id" ? "id" : "en";
}

function detectFieldTag(text: string): "stem" | "social" | "arts" | null {
  if (!text.trim()) return null;
  if (
    /\b(?:computer|software|informatics|informatika|teknologi\s+informasi|information\s+technology|engineering|teknik|data\s+science|data\s+sains|big\s+data|mathematics|physics|chemistry|biology|medicine|ai|nlp|llm|machine\s+learning|kecerdasan\s+artifisial|cyber\s*security|keamanan\s+siber|cloud\s+computing|electrical|mechanical|civil|science|stem|sistem\s+informasi|backend|full[- ]?stack|python|pytorch)\b/i.test(
      text,
    )
  ) {
    return "stem";
  }
  if (
    /\b(?:design|desain|art|arts|architecture|arsitektur|music|film|media|fine\s+arts|creative)\b/i.test(
      text,
    )
  ) {
    return "arts";
  }
  if (
    /\b(?:economics|ekonomi|business|bisnis|management|manajemen|law|hukum|policy|public|international\s+relations|education|pendidikan|psychology|psikologi|sociology|finance|accounting)\b/i.test(
      text,
    )
  ) {
    return "social";
  }
  return null;
}

function detectIndonesianOrigin(text: string): "ID" | null {
  if (!text.trim()) return null;
  if (
    // Residence only, from the header lines. Case-sensitive proper nouns; no short acronyms
    // (UI, ITS, ITB, UGM) and no common words (medan = "field").
    /\b(?:Indonesia|Surabaya|Bandung|Jakarta|Yogyakarta|Jogja|Semarang|Makassar|Depok|Bogor|Tangerang|Bekasi|Denpasar|Palembang|Balikpapan|Pontianak|Manado|Jawa (?:Timur|Barat|Tengah)|Sumatera?|Kalimantan|Sulawesi)\b/.test(
      text,
    )
  ) {
    return "ID";
  }
  return null;
}

function parseHasLoAAnswer(text: string): boolean | null {
  const clean = text.trim().toLowerCase();
  if (!clean) return null;
  if (/\b(?:yes|ya|iya|sudah|ada|have|hold|unconditional|true)\b/i.test(clean)) {
    return true;
  }
  if (/\b(?:no|tidak|belum|not\s+yet|none|false)\b/i.test(clean)) {
    return false;
  }
  return null;
}

function parseWorkYearsAnswer(text: string): number | null {
  const clean = text.trim().toLowerCase();
  if (!clean) return null;
  const m = clean.match(/(\d+(?:\.\d+)?)/);
  if (m) {
    const num = Number(m[1]);
    if (Number.isFinite(num)) {
      return Math.max(0, Math.min(30, num));
    }
  }
  if (/\b(?:zero|none|no|belum|fresh\s*grad(?:uate)?|tidak\s+ada|mahasiswa|undergraduate)\b/.test(clean)) {
    return 0;
  }
  return null;
}

function parseGraduationYearAnswer(text: string): number | null {
  const m = text.match(/\b(199\d|20[0-2]\d)\b/);
  if (!m) return null;
  const yr = Number(m[1]);
  return yr >= 1995 && yr <= 2029 ? yr : null;
}

function parseDegreeLevelAnswer(text: string): "S1" | "S2" | "S3" | null {
  const clean = text.trim().toLowerCase();
  if (!clean) return null;
  if (/\b(?:s\s?3|ph\.?d|doctor(?:al|ate)?|doktor)\b/.test(clean)) return "S3";
  if (/\b(?:s\s?2|master(?:'?s)?|magister|m\.?sc)\b/.test(clean)) return "S2";
  if (/\b(?:s\s?1|bachelor(?:'?s)?|sarjana|undergrad(?:uate)?|b\.?sc|d\s?4)\b/.test(clean)) return "S1";
  return null;
}

function parseStudyLocationAnswer(text: string): "overseas" | "domestic" | null {
  const clean = text.trim().toLowerCase();
  if (!clean) return null;
  if (/\b(?:domestic|dalam\s+negeri|domestik|indonesia|lokal)\b/.test(clean)) {
    return "domestic";
  }
  if (/\b(?:overseas|abroad|luar\s+negeri|internasional|international)\b/.test(clean)) {
    return "overseas";
  }
  return null;
}

function parseScholarshipCriterionAnswer(text: string): string | null {
  const clean = text.trim().toLowerCase();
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

/** Real calendar date only (no 2005-02-31); never invents a month or day. */
function isValidIsoBirthDate(year: number, month: number, day: number): string | null {
  if (year < 1955 || year > 2012) return null;
  if (month < 1 || month > 12) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return null;
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function parseBirthDateString(text: string, allowFreeformAnswer = false): string | null {
  const clean = text.trim();
  if (!clean) return null;

  // If scanning a full CV (not freeform answer), only match near explicit birth-date labels
  const target = allowFreeformAnswer
    ? clean
    : (() => {
        const labeled = clean.match(
          /(?:date\s+of\s+birth|birth\s*date|dob|born(?:\s+on)?|tanggal\s+lahir|tgl\.?\s*lahir|lahir|ttl)\s*[:=-]?\s*([^\n|]{4,60})/i,
        );
        return labeled ? labeled[1].trim() : "";
      })();

  if (!target) return null;

  // 1. ISO YYYY-MM-DD or YYYY/MM/DD
  const iso = target.match(/\b((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) {
    return isValidIsoBirthDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY
  const dmy = target.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/);
  if (dmy) {
    return isValidIsoBirthDate(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]));
  }

  // 3. "15 May 2005" / "15 Mei 2005"
  const dayMonthYear = target.match(
    /\b(\d{1,2})\s+([A-Za-z]+)\s*,?\s*((?:19|20)\d{2})\b/,
  );
  if (dayMonthYear) {
    const mon = MONTH_NAME_MAP[dayMonthYear[2].toLowerCase()];
    if (mon) {
      return isValidIsoBirthDate(
        Number(dayMonthYear[3]),
        Number(mon),
        Number(dayMonthYear[1]),
      );
    }
  }

  // 4. "May 15, 2005"
  const monthDayYear = target.match(
    /\b([A-Za-z]+)\s+(\d{1,2})\s*,?\s*((?:19|20)\d{2})\b/,
  );
  if (monthDayYear) {
    const mon = MONTH_NAME_MAP[monthDayYear[1].toLowerCase()];
    if (mon) {
      return isValidIsoBirthDate(
        Number(monthDayYear[3]),
        Number(mon),
        Number(monthDayYear[2]),
      );
    }
  }

  return null;
}

/**
 * A birth YEAR from a free-form answer ("2002", "born 1999", "age 24"). Month and day are unknown,
 * so the caller keeps `birthDate` empty, reports the year and asks for the full date.
 */
function parseBirthYearHint(text: string): { year: number; approximate: boolean } | null {
  const clean = text.trim().slice(0, 200);
  const yearOnly = clean.match(/\b((?:19[6-9]\d|200\d|2010))\b/);
  if (yearOnly) return { year: Number(yearOnly[1]), approximate: false };
  const ageMatch =
    clean.match(/(?:age|umur|usia)\s*[:=-]?\s*(\d{2})\b/i) ??
    clean.match(/\b(\d{2})\s*(?:years?\s*old|tahun|thn|yo)\b/i) ??
    clean.match(/^\s*(\d{2})\s*$/);
  if (ageMatch) {
    const age = Number(ageMatch[1]);
    if (age >= 16 && age <= 65) return { year: new Date().getFullYear() - age, approximate: true };
  }
  return null;
}

function detectHighlights(text: string): string[] {
  if (!text.trim()) return [];
  const scrubbed = scrubPii(text).text;
  const rawLines = scrubbed.split(/\r?\n/);

  const picks: string[] = [];
  const seen = new Set<string>();

  const stripDateSuffix = (s: string): string =>
    s
      .replace(
        /\s+(?:Jan|Feb|Mar|Apr|Mei|May|Jun|Jul|Agu|Aug|Sep|Okt|Oct|Nov|Des|Dec)\s+\d{4}.*$/i,
        "",
      )
      .replace(/\s+20\d{2}(?:\/20\d{2})?\s*$/, "")
      .replace(/\s+/g, " ")
      .trim();

  const addPick = (item: string) => {
    const clean = stripDateSuffix(item).slice(0, 110);
    const key = clean.toLowerCase();
    if (clean.length < 10 || seen.has(key) || picks.length >= 4) return;
    seen.add(key);
    picks.push(clean);
  };

  // Pass 1: Prioritize standalone award, leadership, and role heading lines (non-bullet)
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i].trim();
    if (!raw || /^[•·*\-]/.test(raw)) continue;
    const clean = stripDateSuffix(raw);
    if (clean.length < 8 || clean.length > 95) continue;
    // Skip wrapped continuation fragments starting with lowercase
    if (!/^[A-Z0-9]/.test(clean)) continue;
    if (
      /^(?:PENDIDIKAN|PENGALAMAN|PENGHARGAAN|PROYEK|KEAHLIAN|EDUCATION|EXPERIENCE|AWARDS|SKILLS)\b/i.test(
        clean,
      )
    ) {
      continue;
    }

    if (
      /\b(?:Finalis|Finalist|Juara|Winner|Award|Beasiswa|Scholarship|Grant\s+Recipient|Hackathon|Competition)\b/i.test(
        clean,
      )
    ) {
      const next = (rawLines[i + 1] ?? "").trim();
      const isNextAnotherAward =
        /\b(?:Finalis|Finalist|Juara|Winner|Award|Beasiswa|Scholarship|Hackathon|Competition|Assistant|Lecturer|Engineer|Developer|Analyst|Scientist|Researcher)\b/i.test(
          next,
        );
      const org =
        next &&
        !isNextAnotherAward &&
        !/^[•·*\-]/.test(next) &&
        next.length >= 3 &&
        next.length <= 45 &&
        /^[A-Z]/.test(next) &&
        !/^20\d{2}/.test(next)
          ? stripDateSuffix(next)
          : "";
      addPick(org ? `${clean} (${org})` : clean);
      continue;
    }

    if (
      /\b(?:Engineer|Developer|Programmer|Analyst|Scientist|Researcher|Specialist|Consultant|Manager|Designer|Architect|Head\s+of|Lead)\b/i.test(
        clean,
      )
    ) {
      const prev = (rawLines[i - 1] ?? "").trim();
      const isPrevAnotherRoleOrAward =
        /\b(?:Finalis|Finalist|Juara|Winner|Assistant|Lecturer|Developer|Engineer|Specialist)\b/i.test(
          prev,
        );
      const org =
        prev &&
        !isPrevAnotherRoleOrAward &&
        !/^[•·*\-]/.test(prev) &&
        prev.length >= 3 &&
        prev.length <= 45 &&
        /^[A-Z]/.test(prev) &&
        !/^(?:PENDIDIKAN|PENGALAMAN|PENGHARGAAN|PROYEK|KEAHLIAN|EDUCATION|EXPERIENCE|AWARDS|SKILLS)\b/i.test(
          prev,
        ) &&
        !/\b(?:20\d{2}|sekarang|present)\b/i.test(prev)
          ? prev
          : "";
      addPick(org && !clean.toLowerCase().includes(org.toLowerCase()) ? `${clean} — ${org}` : clean);
    }
  }

  // Pass 2: High-signal academic/leadership bullet highlights if < 4
  if (picks.length < 4) {
    for (const raw of rawLines) {
      const clean = raw.replace(/^[•·*\-\s]+/, "").replace(/\s+/g, " ").trim();
      if (clean.length < 15 || clean.length > 110 || !/^[A-Z]/.test(clean)) continue;
      if (/\b(?:Kepala\s+Asisten|Asisten\s+Dosen|Teaching\s+Assistant|Publication|Thesis|Cum\s+Laude)\b/i.test(clean)) {
        addPick(clean);
      }
    }
  }

  return picks;
}

function isSupportedVisionMime(mimeType: string, fileName: string): string | null {
  const lowerMime = mimeType.toLowerCase();
  if (/^(?:application\/pdf|image\/(?:png|jpeg|jpg|webp|gif))$/.test(lowerMime)) {
    return lowerMime === "image/jpg" ? "image/jpeg" : lowerMime;
  }
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".pdf")) return "application/pdf";
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) return "image/jpeg";
  if (lowerName.endsWith(".webp")) return "image/webp";
  return null;
}

async function polishQuestionsWithGemini(params: {
  questions: readonly CvFollowUpQuestion[];
  profile: ExtractedCvProfile;
  matchedSchemeNames: readonly string[];
  lang: AppLanguage;
}): Promise<CvFollowUpQuestion[]> {
  if (params.questions.length === 0 || !isLiveLlmEnabled()) {
    return [...params.questions];
  }

  const langRule =
    params.lang === "id"
      ? "Write every question and placeholder in warm, concise Indonesian (Bahasa Indonesia)."
      : "Write every question and placeholder in warm, concise, natural English.";

  const systemPrompt = [
    "You refine scholarship intake follow-up questions for Overseas.",
    langRule,
    "Keep each question under 16 words, human-friendly, and free of AI jargon.",
    "Never mention 'eligible', 'guaranteed', 'accepted', 'rejected', or percent scores.",
    "Preserve the exact `id` for every item and NEVER ask about a field already in `alreadyDetected`.",
  ].join(" ");

  const userPrompt = JSON.stringify({
    alreadyDetected: {
      destination: params.profile.destination,
      degree: params.profile.degree,
      startYear: params.profile.startYear,
      gpa: params.profile.gpa,
      englishScore: params.profile.englishScore,
      citizenship: params.profile.citizenship,
      university: params.profile.university,
      major: params.profile.major,
      workYears: params.profile.workYears,
    },
    schemesCheckedByInspector: params.matchedSchemeNames.slice(0, 4),
    questionsToPolish: params.questions.map((q) => ({
      id: q.id,
      question: q.question,
      placeholder: q.placeholder,
    })),
    returnFormat: '{ "questions": [{ "id": "...", "question": "...", "placeholder": "..." }] }',
  });

  const polished = await callGeminiJson<LlmFollowUpPolishResult>({
    systemPrompt,
    userPrompt,
    maxOutputTokens: 220,
    temperature: 0.25,
    timeoutMs: 4500,
  });

  if (!polished || !Array.isArray(polished.questions)) {
    return [...params.questions];
  }

  const byId = new Map(
    polished.questions
      .filter((item) => typeof item?.id === "string" && typeof item?.question === "string")
      .map((item) => [item.id!, item]),
  );

  return params.questions.map((orig) => {
    const candidate = byId.get(orig.id);
    if (!candidate?.question) return orig;
    const cleanQ = candidate.question
      .replace(/%/g, " percent")
      .replace(/\b(?:eligible|guaranteed|accepted|rejected)\b/gi, "matching criteria")
      .trim();
    const cleanPlaceholder =
      typeof candidate.placeholder === "string" && candidate.placeholder.trim().length > 0
        ? candidate.placeholder.trim().slice(0, 80)
        : orig.placeholder;

    if (cleanQ.length < 6 || cleanQ.length > 140) {
      return orig;
    }

    return {
      ...orig,
      question: cleanQ,
      label: cleanQ,
      placeholder: cleanPlaceholder,
    };
  });
}

/** Client-supplied prior state is untrusted: every string field is capped (the parsers must never see 100k chars). */
function clampPriorStrings(prior: Partial<ExtractedCvProfile>): Partial<ExtractedCvProfile> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(prior ?? {})) {
    out[key] = typeof value === "string" ? value.slice(0, key === "educationSummary" ? 400 : 120) : value;
  }
  if (Array.isArray(out.highlights)) {
    out.highlights = (out.highlights as unknown[])
      .filter((h): h is string => typeof h === "string")
      .slice(0, 6)
      .map((h) => h.slice(0, 160));
  }
  return out as Partial<ExtractedCvProfile>;
}

/** Client-supplied prior state is untrusted: keep only an ISO date, a plausible band, or null. */
function cleanPriorTestDetails(
  prior: Partial<ExtractedCvProfile>,
): Pick<ExtractedCvProfile, "englishTestTakenOn" | "englishTestIssuedOn" | "ieltsLowestBand"> {
  const date = (v: unknown): string | null | undefined =>
    v === null ? null : typeof v === "string" && parseTestDateAnswer(v) === v ? v : undefined;
  const band = (v: unknown): string | null | undefined =>
    v === null ? null : typeof v === "string" && /^[4-9](?:\.[05])?$/.test(v) ? v : undefined;
  const out: Pick<
    ExtractedCvProfile,
    "englishTestTakenOn" | "englishTestIssuedOn" | "ieltsLowestBand"
  > = {};
  const taken = date(prior.englishTestTakenOn);
  const issued = date(prior.englishTestIssuedOn);
  const low = band(prior.ieltsLowestBand);
  if (taken !== undefined) out.englishTestTakenOn = taken;
  if (issued !== undefined) out.englishTestIssuedOn = issued;
  if (low !== undefined) out.ieltsLowestBand = low;
  return out;
}

function isQuestionAlreadyAnswered(
  q: CvFollowUpQuestion,
  profile: ExtractedCvProfile,
): boolean {
  switch (q.id) {
    case "destination":
      return Boolean(profile.destination);
    case "degreeAndYear":
      return Boolean(profile.degree) && Boolean(profile.startYear);
    case "gpa":
      return Boolean(profile.gpa);
    case "englishScore":
      return Boolean(profile.englishScore);
    case "citizenship":
      return Boolean(profile.citizenship);
    case "birthDate":
      return Boolean(profile.birthDate);
    case "workYears":
      return typeof profile.workYears === "number";
    case "hasLoA":
      return typeof profile.hasUnconditionalLoA === "boolean";
    case "studyLocation":
      return Boolean(profile.studyLocation);
    case "scholarshipCriterion":
      return Boolean(profile.scholarshipCriterion);
    case "graduationYear":
      return Boolean(profile.graduationYear || profile.degreeCompletedOn);
    case "degreeLevel":
      return Boolean(profile.degreeLevel);
    case "testDate":
      return profile.englishTestTakenOn !== undefined;
    case "testIssuedDate":
      return profile.englishTestIssuedOn !== undefined;
    case "lowestBand":
      return profile.ieltsLowestBand !== undefined;
    default:
      return false;
  }
}

const NO_STORE = { "Cache-Control": "no-store" } as const;

function jsonError(
  status: number,
  error: string,
  message: string,
  issues?: ReadonlyArray<{ path: string; message: string }>,
): Response {
  return Response.json(cvErrorBody(error, message, issues), { status, headers: NO_STORE });
}

interface VisionOcrResult {
  ocrText?: string;
}

const VISION_SCHEMA = {
  type: "OBJECT",
  properties: { ocrText: { type: "STRING" } },
  required: ["ocrText"],
} as const;

const REQUEST_BUDGET_MS = 45_000;

async function readBodyLimited(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

// AI runs on the caller's own Gemini key (set in their profile); without one it stays offline.
export async function POST(request: Request): Promise<Response> {
  return withRequestGeminiKey(request, () => handlePost(request));
}

async function handlePost(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireUserSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "api-cv-analyze", 30, 60_000);
  if (rateErr) return rateErr;

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > CV_MAX_BODY_BYTES) {
    return jsonError(413, "PAYLOAD_TOO_LARGE", "The request is too large (max 12 MB).");
  }

  // Hard byte cap while streaming, so chunked requests without Content-Length cannot buffer unbounded data.
  let rawBody: string | null = "";
  try {
    rawBody = await readBodyLimited(request, CV_MAX_BODY_BYTES);
  } catch {
    return jsonError(400, "INVALID_BODY", "The request body could not be read.");
  }
  if (rawBody === null) {
    return jsonError(413, "PAYLOAD_TOO_LARGE", "The request is too large (max 12 MB).");
  }

  // One time budget for every tier (local parse, OCR, vision, LLM), safely under maxDuration.
  const deadline = Date.now() + REQUEST_BUDGET_MS;

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return jsonError(400, "INVALID_JSON", "The request body is not valid JSON.");
  }

  if (json && typeof json === "object" && (json as { consent?: unknown }).consent !== true) {
    return jsonError(400, "CONSENT_REQUIRED", "Please check the CV processing consent box first.");
  }

  const validated = CvAnalyzeBodySchema.safeParse(json);
  if (!validated.success) {
    return jsonError(400, "INVALID_REQUEST", "The request body failed validation.", zodIssues(validated.error));
  }
  const body = validated.data;

  const lang = normalizeLang(body.lang);
  const round = body.round ?? 1;
  const fileName = (body.fileName ?? "").trim();
  const mimeType = (body.mimeType ?? "").trim();
  const userAnswers: Record<string, string> = body.userAnswers ?? {};
  const prior = clampPriorStrings(
    (body.extractedSoFar ?? body.previousProfile ?? {}) as Partial<ExtractedCvProfile>,
  );

  if (typeof body.fileBase64 === "string" && body.fileBase64.trim().length > 0) {
    const upload = inspectUpload({ fileName, mimeType, fileBase64: body.fileBase64 });
    if (!upload.ok) return jsonError(upload.status, upload.error, upload.message);
  }

  const notices: Array<{ code: string; message: string }> = [];

  // Step 1: local-first zero-token extraction (MarkItDown -> JS ZIP/Flate -> local OCR)
  const localExtract = await extractDocumentLocally({
    fileName,
    mimeType,
    fileBase64: body.fileBase64,
    rawText: body.rawText,
    deadline,
  });

  let extractedText = localExtract.text;
  let extractionMethod: string = localExtract.method;
  let llmUsed = false;
  let visionConsentRequired = false;
  // Model-transcribed text must not be "verified" by the same model family: skip the evidence LLM step.
  let visionText = false;

  // Step 1b: scanned PDF / image with no local text. Gemini vision sends the raw file to an external
  // service, so it only runs with an explicit `visionConsent` flag.
  if (
    localExtract.needsVisionOcr &&
    typeof body.fileBase64 === "string" &&
    body.fileBase64.trim().length > 0 &&
    isLiveLlmEnabled()
  ) {
    const visionMime = isSupportedVisionMime(mimeType, fileName);
    if (visionMime && body.visionConsent !== true) {
      visionConsentRequired = true;
      notices.push({
        code: "VISION_CONSENT_REQUIRED",
        message:
          "This looks like a scanned document. Reading it needs an external AI service; confirm to send the file, or paste the text instead.",
      });
    } else if (visionMime) {
      const ocr = await callGeminiJson<VisionOcrResult>({
        systemPrompt:
          "Transcribe the attached CV into plain text exactly as written. Do not summarise, translate or add anything.",
        userPrompt: "Return the transcription in `ocrText`.",
        inlineData: { mimeType: visionMime, data: stripBase64Prefix(body.fileBase64) },
        responseSchema: VISION_SCHEMA as unknown as Record<string, unknown>,
        maxOutputTokens: 4000,
        temperature: 0,
        timeoutMs: Math.max(1000, Math.min(15_000, deadline - Date.now() - 8000)),
      });
      if (ocr && typeof ocr.ocrText === "string" && ocr.ocrText.trim()) {
        llmUsed = true;
        visionText = true;
        extractionMethod = "gemini-vision-ocr";
        extractedText = ocr.ocrText.trim();
        notices.push({
          code: "VISION_OCR_USED",
          message: "The file was sent to Gemini for text recognition because it had no readable text.",
        });
      }
    }
  }

  // Step 2: scrub + compress ONLY for the LLM. Deterministic parsing below uses the full text.
  const compressed = compressCvForLlm(extractedText, 6000);

  // Step 3a: deterministic extraction over the full text
  const cvPrefill = parseCvPrefill(extractedText);
  const education = extractEducation(extractedText);
  const objective = extractStudyObjective(extractedText);
  const english = extractEnglishScore(extractedText);
  const citizenshipHit = detectCitizenship(extractedText);
  const headerOrigin = detectIndonesianOrigin(extractedText.split("\n").slice(0, 8).join("\n"));
  // normalizeCvText turns table rows ("Date of birth | 14/02/1997") into label/value lines first.
  const detectedBirthDate = parseBirthDateString(normalizeCvText(extractedText), false);
  let birthYearHint: { year: number; approximate: boolean } | null = null;
  const detectedHighlights = detectHighlights(extractedText);

  const profile: ExtractedCvProfile = {
    destination: prior.destination ?? objective.destination,
    degree: prior.degree ?? objective.degree,
    startYear: prior.startYear ?? objective.startYear,
    gpa: prior.gpa ?? education.gpa,
    englishScore: prior.englishScore ?? english?.display ?? null,
    fieldTag: prior.fieldTag ?? detectFieldTag(extractedText),
    workYears:
      typeof prior.workYears === "number" ? prior.workYears : (cvPrefill.detected.workYears ?? null),
    educationSummary: prior.educationSummary ?? null,
    citizenship: prior.citizenship ?? citizenshipHit?.value ?? null,
    residenceCountry: prior.residenceCountry ?? headerOrigin,
    birthDate: prior.birthDate ?? detectedBirthDate,
    degreeLevel: prior.degreeLevel ?? education.degreeLevel,
    degreeCompletedOn: prior.degreeCompletedOn ?? cvPrefill.detected.degreeCompletedOn ?? null,
    graduationYear: prior.graduationYear ?? null,
    university: prior.university ?? education.university,
    major: prior.major ?? education.major,
    hasUnconditionalLoA:
      typeof prior.hasUnconditionalLoA === "boolean"
        ? prior.hasUnconditionalLoA
        : (cvPrefill.detected.hasUnconditionalLoA ?? null),
    studyLocation: prior.studyLocation ?? cvPrefill.detected.studyLocation ?? null,
    scholarshipCriterion: prior.scholarshipCriterion ?? null,
    // English test details are never read from the CV or defaulted: only what the student answered.
    ...cleanPriorTestDetails(prior),
    highlights:
      Array.isArray(prior.highlights) && prior.highlights.length > 0
        ? [...prior.highlights]
        : detectedHighlights,
  };

  const fieldSources: Record<string, string> = {};
  const noteSource = (field: string, source: string) => {
    fieldSources[field] = source;
  };
  for (const f of [
    "destination",
    "degree",
    "startYear",
    "gpa",
    "englishScore",
    "citizenship",
    "birthDate",
    "degreeLevel",
    "university",
    "major",
  ] as const) {
    if (profile[f] !== null && profile[f] !== undefined) {
      noteSource(f, prior[f] !== null && prior[f] !== undefined ? "prior-state" : "deterministic");
    }
  }

  // Native GPA scale is reported separately; a non-4.0 GPA is never silently converted.
  const gpaNative = education.gpaReading
    ? { raw: education.gpaReading.raw, value: education.gpaReading.value, scale: education.gpaReading.scale }
    : null;
  if (gpaNative && !profile.gpa && gpaNative.scale !== 4) {
    notices.push({
      code: "GPA_NON_4_SCALE",
      message: `GPA found on a /${gpaNative.scale ?? "unknown"} scale; it was not converted. Please enter it on the 4.0 scale.`,
    });
  }

  // Merge explicit user follow-up answers (user answers take priority)
  if (userAnswers.destination?.trim()) {
    const parsedDest = parseDestinationCode(userAnswers.destination);
    if (parsedDest) {
      profile.destination = parsedDest;
      noteSource("destination", "user-answer");
      if (!profile.studyLocation && parsedDest !== "ANY") {
        profile.studyLocation = parsedDest === "ID" ? "domestic" : "overseas";
      }
    }
  }
  if (userAnswers.degreeAndYear?.trim()) {
    const ans = userAnswers.degreeAndYear;
    const deg = parseTargetDegree(ans);
    const yr = parseStartYear(ans);
    if (deg) profile.degree = deg;
    if (yr) profile.startYear = yr;
    if (!profile.destination) {
      const maybeDest = parseDestinationCode(ans);
      if (maybeDest) profile.destination = maybeDest;
    }
  }
  if (userAnswers.gpa?.trim()) {
    const parsedGpa = parseGpaAnswer(userAnswers.gpa);
    if (parsedGpa) {
      profile.gpa = parsedGpa;
      noteSource("gpa", "user-answer");
    }
  }
  if (userAnswers.englishScore?.trim()) {
    const parsedEng = parseEnglishScore(userAnswers.englishScore, true, lang);
    if (parsedEng) {
      profile.englishScore = parsedEng;
      noteSource("englishScore", "user-answer");
    }
  }
  if (userAnswers.birthDate?.trim()) {
    const parsedBirth = parseBirthDateString(userAnswers.birthDate, true);
    if (parsedBirth) {
      profile.birthDate = parsedBirth;
    } else {
      // Only a year or an age: do not invent a month/day. Keep birthDate empty and say so.
      const hint = parseBirthYearHint(userAnswers.birthDate);
      if (hint) {
        birthYearHint = hint;
        notices.push({
          code: "BIRTH_YEAR_ONLY",
          message:
            lang === "id"
              ? `Hanya tahun lahir (${hint.year}${hint.approximate ? ", perkiraan dari usia" : ""}) yang terbaca. Isi tanggal lahir lengkap agar syarat usia bisa dicek.`
              : `Only a birth year (${hint.year}${hint.approximate ? ", estimated from age" : ""}) was read. Enter the full date of birth so age rules can be checked.`,
        });
      }
    }
  }
  if (userAnswers.citizenship?.trim()) {
    const parsedCit = parseCitizenshipAnswer(userAnswers.citizenship);
    if (parsedCit) {
      profile.citizenship = parsedCit;
      noteSource("citizenship", "user-answer");
      if (!profile.residenceCountry) profile.residenceCountry = parsedCit;
    }
  }
  if (userAnswers.hasLoA?.trim()) {
    const parsedLoa = parseHasLoAAnswer(userAnswers.hasLoA);
    if (parsedLoa !== null) profile.hasUnconditionalLoA = parsedLoa;
  }
  if (userAnswers.workYears?.trim()) {
    const parsedWork = parseWorkYearsAnswer(userAnswers.workYears);
    if (parsedWork !== null) profile.workYears = parsedWork;
  }
  if (userAnswers.graduationYear?.trim()) {
    const parsedGrad = parseGraduationYearAnswer(userAnswers.graduationYear);
    if (parsedGrad !== null) {
      profile.graduationYear = parsedGrad;
      profile.degreeCompletedOn = `${parsedGrad}-07-01`;
    }
  }
  if (userAnswers.degreeLevel?.trim()) {
    const parsedLevel = parseDegreeLevelAnswer(userAnswers.degreeLevel);
    if (parsedLevel) {
      profile.degreeLevel = parsedLevel;
      noteSource("degreeLevel", "user-answer");
    }
  }
  if (userAnswers.testDate?.trim()) {
    const d = parseTestDateAnswer(userAnswers.testDate);
    if (d) profile.englishTestTakenOn = d;
    else if (isUnknownAnswer(userAnswers.testDate)) profile.englishTestTakenOn = null;
  }
  if (userAnswers.testIssuedDate?.trim()) {
    const d = parseTestDateAnswer(userAnswers.testIssuedDate);
    if (d) profile.englishTestIssuedOn = d;
    else if (isUnknownAnswer(userAnswers.testIssuedDate)) profile.englishTestIssuedOn = null;
  }
  if (userAnswers.lowestBand?.trim()) {
    const band = parseBandAnswer(userAnswers.lowestBand);
    if (band) profile.ieltsLowestBand = band;
    else if (isUnknownAnswer(userAnswers.lowestBand)) profile.ieltsLowestBand = null;
  }
  if (userAnswers.studyLocation?.trim()) {
    const parsedLoc = parseStudyLocationAnswer(userAnswers.studyLocation);
    if (parsedLoc) profile.studyLocation = parsedLoc;
  }
  if (userAnswers.scholarshipCriterion?.trim()) {
    const parsedCrit = parseScholarshipCriterionAnswer(userAnswers.scholarshipCriterion);
    if (parsedCrit) profile.scholarshipCriterion = parsedCrit;
  }

  // No cross-field hints from the joined answers: each answer feeds only its own field
  // (a citizenship answer "Indonesia" must never become destination ID).

  // Step 3b: evidence-grounded Gemini extraction (behind OVERSEAS_LLM kill switch via isLiveLlmEnabled).
  // The model must quote the CV; code verifies the quote and re-derives the value, else the claim is dropped.
  const rejectedLlmFields: string[] = [];
  if (
    isLiveLlmEnabled() &&
    !visionConsentRequired &&
    !visionText &&
    deadline - Date.now() > 4000 &&
    compressed.compressed.length > 0
  ) {
    const prompt = buildEvidencePrompt({ scrubbedCv: compressed.compressed });
    const llmRaw = await callGeminiJson<LlmEvidenceResult>({
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      responseSchema: buildEvidenceSchema(),
      maxOutputTokens: 900,
      temperature: 0,
      timeoutMs: Math.min(8000, deadline - Date.now() - 1000),
    });
    if (llmRaw) {
      llmUsed = true;
      const verified = verifyLlmResult(llmRaw, compressed.compressed);
      rejectedLlmFields.push(...verified.rejected);
      const fill = <K extends keyof ExtractedCvProfile>(key: K, value: ExtractedCvProfile[K] | undefined) => {
        if (value === undefined || value === null) return;
        const decision = decideField<ExtractedCvProfile[K]>(profile[key] ?? null, value);
        if (decision.source === "llm-verified") {
          profile[key] = decision.value as ExtractedCvProfile[K];
          noteSource(String(key), "llm-verified");
        } else if (decision.note) {
          notices.push({ code: "LLM_CONFLICT", message: `Field ${String(key)}: a second reading disagreed; kept the existing value.` });
        }
      };
      fill("destination", verified.destination);
      fill("degree", verified.degree);
      fill("startYear", verified.startYear);
      fill("gpa", verified.gpa);
      fill("englishScore", verified.englishScore);
      fill("fieldTag", verified.fieldTag);
      fill("workYears", verified.workYears);
      fill("citizenship", verified.citizenship);
      fill("birthDate", verified.birthDate);
      fill("degreeLevel", verified.degreeLevel);
      fill("university", verified.university);
      fill("major", verified.major);
      if (verified.highlights && verified.highlights.length > 0) {
        const merged = [...(profile.highlights ?? [])];
        const seen = new Set(merged.map((h) => h.toLowerCase()));
        for (const h of verified.highlights) {
          const clean = scrubPii(h).text.replace(/\s+/g, " ").trim().slice(0, 110);
          if (clean.length >= 8 && !seen.has(clean.toLowerCase()) && merged.length < 4) {
            seen.add(clean.toLowerCase());
            merged.push(clean);
          }
        }
        profile.highlights = merged;
      }
    }
  }

  // No readable text (scanned file, no OCR, LLM off or no consent): say so; never synthesize CV text
  // and never echo the file name (often the applicant's name) into it.
  // "Nothing readable" includes a stub of a few words from a degraded extractor, not only empty text.
  if (countWords(extractedText) < 8 && !visionConsentRequired && (body.fileBase64 || fileName)) {
    notices.push({
      code: "SCANNED_NOT_READABLE",
      message:
        lang === "id"
          ? "Dokumen ini tidak memiliki teks yang bisa dibaca. Tempel teks CV atau isi detailnya secara manual."
          : "This document has no readable text. Paste your CV text or enter the details manually.",
    });
  }

  // Refresh educationSummary cleanly in active language
  const summaryBits: string[] = [];
  if (profile.university) summaryBits.push(profile.university);
  if (profile.major) summaryBits.push(profile.major);
  if (profile.gpa) summaryBits.push(lang === "id" ? `IPK ${profile.gpa}/4.0` : `GPA ${profile.gpa}/4.0`);
  if (profile.englishScore) summaryBits.push(profile.englishScore);
  if (profile.workYears !== null && profile.workYears > 0) {
    summaryBits.push(
      lang === "id" ? `${profile.workYears} thn pengalaman kerja` : `${profile.workYears} yr work exp`,
    );
  }
  if (profile.fieldTag) {
    summaryBits.push(
      lang === "id" ? `Bidang ${profile.fieldTag.toUpperCase()}` : `${profile.fieldTag.toUpperCase()} track`,
    );
  }
  profile.educationSummary =
    summaryBits.length > 0
      ? summaryBits.join(" · ")
      : profile.educationSummary ?? (lang === "id" ? "CV siap dianalisis" : "CV ready for review");

  // Step 4: closed-loop Step 3 <-> Step 4 Agent Gap Calculator (runs real Inspector `runCheck`)
  const agentGaps = computeAgentRequiredGaps(profile, lang);
  let remainingQuestions: CvFollowUpQuestion[] = agentGaps.suggestedQuestions.filter(
    (q) => !isQuestionAlreadyAnswered(q, profile),
  );
  void polishQuestionsWithGemini;

  // Round >= 3 safety exit: stop asking so users are never stuck, WITHOUT fabricating GPA values.
  // Defaults are flagged in `extraction.defaultsApplied` + a notice, never silent.
  const defaultsApplied: string[] = [];
  if (round >= 3 && remainingQuestions.length > 0) {
    if (!profile.destination) {
      profile.destination = "ANY";
      defaultsApplied.push("destination");
    }
    if (!profile.degree) {
      profile.degree = "Master";
      defaultsApplied.push("degree");
    }
    if (!profile.startYear) {
      profile.startYear = 2027;
      defaultsApplied.push("startYear");
    }
    for (const f of defaultsApplied) noteSource(f, "default-assumed");
    if (defaultsApplied.length > 0) {
      notices.push({
        code: "DEFAULTS_APPLIED",
        message: `No answer after ${round - 1} rounds; assumed ${defaultsApplied.join(", ")} so you can continue. Please review them.`,
      });
    }
    remainingQuestions = [];
  }

  // Build the text for Step 4 (Inspector prefill, Planner, Examiner). The uploaded CV stays first and
  // untouched; every line built from the student's answers goes AFTER a marker, so the Examiner can
  // quote only real CV text. Answer lines from earlier rounds are kept once, never duplicated.
  const priorSplit = splitStudentAnswers(extractedText);
  const answerLines: string[] = priorSplit.answers
    ? priorSplit.answers.split("\n").map((l) => l.trim()).filter(Boolean)
    : [];
  const addAnswerLine = (line: string) => {
    if (!answerLines.includes(line)) answerLines.push(line);
  };
  if (profile.gpa && !/\b(?:GPA|IPK)\b/i.test(extractedText)) {
    addAnswerLine(`Bachelor Degree GPA: ${profile.gpa}/4.0.`);
  }
  if (
    profile.englishScore &&
    !isNoEnglishTestAnswer(profile.englishScore) &&
    !/\b(?:IELTS|TOEFL)\b/i.test(extractedText)
  ) {
    addAnswerLine(`Language Proficiency: ${profile.englishScore}.`);
  }
  if (profile.workYears !== null && profile.workYears > 0 && !/\byears?\b/i.test(extractedText)) {
    addAnswerLine(`${profile.workYears} years full-time work experience.`);
  }
  if (profile.birthDate) addAnswerLine(`Date of Birth: ${profile.birthDate}.`);
  if (profile.citizenship) addAnswerLine(`Citizenship: ${profile.citizenship}.`);
  if (profile.destination && profile.degree && profile.startYear) {
    addAnswerLine(
      `Study Objective: Applying for ${profile.degree} in ${profile.destination} (${profile.startYear} intake).`,
    );
  }
  const finalCvText = [
    priorSplit.cv,
    answerLines.length > 0 || priorSplit.cv.length > 0 ? STUDENT_ANSWERS_MARKER : "",
    ...answerLines,
  ]
    .filter(Boolean)
    .join("\n")
    .trim();
  const wordCount = Math.max(1, countWords(finalCvText));

  const isReady =
    remainingQuestions.length === 0 &&
    Boolean(profile.destination) &&
    Boolean(profile.degree) &&
    Boolean(profile.startYear) &&
    (Boolean(profile.gpa) || round >= 3);

  const status: "needs_more_info" | "ready" = isReady ? "ready" : "needs_more_info";

  const detectedBadges: string[] = [];
  if (profile.university) detectedBadges.push(profile.university);
  if (profile.major) detectedBadges.push(profile.major);
  if (profile.gpa) detectedBadges.push(lang === "id" ? `IPK ${profile.gpa}` : `GPA ${profile.gpa}`);
  if (profile.citizenship === "ID") {
    detectedBadges.push(lang === "id" ? "WNI (ID)" : "Indonesian (ID)");
  }
  if (profile.englishScore) detectedBadges.push(profile.englishScore);
  if (profile.workYears !== null && profile.workYears > 0) {
    detectedBadges.push(lang === "id" ? `${profile.workYears} thn kerja` : `${profile.workYears} yr exp`);
  }
  if (profile.destination) {
    detectedBadges.push(lang === "id" ? `Tujuan ${profile.destination}` : `Target ${profile.destination}`);
  }
  if (profile.degree) detectedBadges.push(profile.degree);
  if (profile.startYear) detectedBadges.push(String(profile.startYear));

  const ocrSummary =
    lang === "id"
      ? status === "ready"
        ? `Profil lengkap (${detectedBadges.join(" · ")}). Siap masuk ke Agent Office!`
        : detectedBadges.length > 0
          ? `Terdeteksi dari CV: ${detectedBadges.join(" · ")}. Lengkapi ${remainingQuestions.length} detail singkat berikut agar agen beasiswa bisa mengecek aturan secara akurat:`
          : "CV berhasil dibaca. Lengkapi beberapa detail singkat berikut agar tim agen bisa memetakan beasiswa yang cocok:"
      : status === "ready"
        ? `Profile ready (${detectedBadges.join(" · ")}). Entering the Agent Office.`
        : detectedBadges.length > 0
          ? `Found in your CV: ${detectedBadges.join(" · ")}. Answer ${remainingQuestions.length} quick detail${remainingQuestions.length === 1 ? "" : "s"} so our team can verify scholarship rules:`
          : "We read your CV. Answer a few quick details below so our team can match and verify scholarships:";

  return Response.json(
    {
      ok: true,
      status,
      round,
      lang,
      mode: llmUsed ? "live" : isLiveLlmEnabled() ? "live" : "simulated",
      provider: llmUsed ? GEMINI_MODEL : "local-deterministic",
      ocrSummary,
      wordCount,
      extractedText: finalCvText,
      extractedProfile: profile,
      questions: remainingQuestions,
      agentGaps: {
        missingFields: agentGaps.missingFields,
        matchedSchemeNames: agentGaps.matchedSchemeNames,
        matchedSchemeCount: agentGaps.matchedSchemeCount,
        inspectorUnknownRulesCount: agentGaps.inspectorUnknownRules.length,
      },
      extraction: {
        fieldSources,
        gpaNative,
        rejectedLlmFields,
        visionConsentRequired,
        defaultsApplied,
        birthYear: birthYearHint?.year ?? null,
      },
      notices,
      tokenSavings: {
        extractionMethod,
        originalChars: compressed.originalChars,
        compressedChars: compressed.compressedChars,
        savedPercent: compressed.savedPercent,
        scrubbedPiiCount: compressed.scrubbedPiiCount,
      },
    },
    { status: 200, headers: NO_STORE },
  );
}
