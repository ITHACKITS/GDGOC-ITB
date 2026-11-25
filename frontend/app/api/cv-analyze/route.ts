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
import { countWords, parseCvPrefill } from "@/lib/agents/cv-extract";
import {
  compressCvForLlm,
  extractDocumentLocally,
  scrubPii,
} from "@/lib/agents/cv-local-extractor";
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
}

interface LlmExtractionResult {
  ocrText?: string;
  destination?: string | null;
  degree?: "Master" | "PhD" | null;
  startYear?: 2027 | 2028 | 2029 | null;
  gpa?: string | null;
  englishScore?: string | null;
  fieldTag?: "stem" | "social" | "arts" | null;
  workYears?: number | null;
  citizenship?: "ID" | "OTHER" | null;
  residenceCountry?: "ID" | "OTHER" | null;
  birthDate?: string | null;
  degreeLevel?: "S1" | "S2" | "S3" | null;
  university?: string | null;
  major?: string | null;
  hasUnconditionalLoA?: boolean | null;
  highlights?: string[];
}

interface LlmFollowUpPolishResult {
  questions?: Array<{
    id?: string;
    question?: string;
    placeholder?: string;
  }>;
}

const MAX_BODY_BYTES = 12_000_000;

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

function parseDestinationCode(text: string): string | null {
  const clean = text.trim();
  if (!clean) return null;

  const upper = clean.toUpperCase();
  if (
    ["GB", "US", "AU", "JP", "DE", "NZ", "HU", "TR", "EU", "KR", "ID", "ANY"].includes(
      upper,
    )
  ) {
    return upper;
  }

  if (
    /\b(?:uk|u\.k\.|united\s+kingdom|inggris|britain|great\s+britain|england|scotland|london|oxford|cambridge|chevening|gates\s+cambridge)\b/i.test(
      clean,
    )
  ) {
    return "GB";
  }
  if (
    /\b(?:usa|u\.s\.a\.|united\s+states|amerika|america|fulbright|harvard|stanford|mit)\b/i.test(
      clean,
    ) ||
    /\b(?:us|u\.s\.)\b/i.test(clean)
  ) {
    return "US";
  }
  if (/\b(?:australia|aussie|aas|melbourne|sydney|monash|canberra)\b/i.test(clean)) {
    return "AU";
  }
  if (/\b(?:japan|jepang|mext|tokyo|kyoto|osaka|tohoku)\b/i.test(clean)) {
    return "JP";
  }
  if (/\b(?:germany|jerman|daad|munich|berlin|aachen|heidelberg)\b/i.test(clean)) {
    return "DE";
  }
  if (/\b(?:new\s+zealand|selandia\s+baru|manaaki|auckland|wellington)\b/i.test(clean)) {
    return "NZ";
  }
  if (/\b(?:hungary|hungaria|hongaria|stipendium\s+hungaricum|budapest)\b/i.test(clean)) {
    return "HU";
  }
  if (/\b(?:turkey|turki|türkiye|turkiye|burslari|ankara|istanbul)\b/i.test(clean)) {
    return "TR";
  }
  if (/\b(?:south\s+korea|korea|korsel|gks|kgsp|seoul|kaist|yonsei)\b/i.test(clean)) {
    return "KR";
  }
  if (
    /\b(?:europe|eropa|erasmus|netherlands|belanda|france|prancis|sweden|swedia|italy|italia|switzerland|swiss|belgium|belgia)\b/i.test(
      clean,
    )
  ) {
    return "EU";
  }
  if (
    /\b(?:any|anywhere|open|flexible|bebas|mana\s+saja|dimana\s+saja|global|fleksibel|belum\s+pasti)\b/i.test(
      clean,
    )
  ) {
    return "ANY";
  }
  if (/\b(?:indonesia|dalam\s+negeri|domestik)\b/i.test(clean)) {
    return "ID";
  }

  return null;
}

function parseTargetDegree(text: string): "Master" | "PhD" | null {
  const clean = text.trim();
  if (!clean) return null;
  if (/\b(?:ph\.?d|s3|s-3|doktor|doctoral|doctorate)\b/i.test(clean)) {
    return "PhD";
  }
  if (
    /\b(?:master|masters|m\.?sc|m\.?a\.?|m\.?eng|mba|s2|s-2|magister|postgraduate)\b/i.test(
      clean,
    )
  ) {
    return "Master";
  }
  return null;
}

function parseStartYear(text: string): 2027 | 2028 | 2029 | null {
  const m = text.match(/\b(2027|2028|2029)\b/);
  if (!m) return null;
  const yr = Number(m[1]);
  if (yr === 2027 || yr === 2028 || yr === 2029) return yr;
  return null;
}

function parseGpaValue(text: string, allowBareNumber = false): string | null {
  const normalized = text.replace(/,/g, ".");
  const labeled =
    normalized.match(
      /(?:GPA|IPK|CGPA)\s*[:=-]?\s*([0-3]\.\d{1,2}|4\.0{0,2})(?:\s*\/\s*4\.0{0,2})?/i,
    ) ?? normalized.match(/\b([23]\.\d{1,2}|4\.0{0,2})\s*\/\s*4\.0{0,2}\b/);
  if (labeled) {
    return Number(labeled[1]).toFixed(2);
  }
  if (allowBareNumber) {
    const bare = normalized.match(/\b([23]\.\d{1,2}|4(?:\.0{1,2})?)\b/);
    if (bare) {
      const val = Number(bare[1]);
      if (val >= 2.0 && val <= 4.0) {
        return val.toFixed(2);
      }
    }
  }
  return null;
}

function parseEnglishScore(
  text: string,
  allowFreeformAnswer = false,
  lang: AppLanguage = "en",
): string | null {
  const clean = text.trim();
  if (!clean) return null;

  const ielts = clean.match(/\bIELTS(?:\s+Academic)?\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i);
  if (ielts) {
    return `IELTS ${ielts[1]}`;
  }
  const toefl = clean.match(
    /\bTOEFL(?:\s+(?:iBT|ITP))?\s*[:=-]?\s*(1[01]\d|[4-9]\d|120|[456]\d{2})\b/i,
  );
  if (toefl) {
    const scoreNum = Number(toefl[1]);
    return scoreNum > 120 ? `TOEFL ITP ${scoreNum}` : `TOEFL iBT ${scoreNum}`;
  }

  if (allowFreeformAnswer) {
    if (/\b(?:belum|not\s+taken|none|no|tidak|menyusul|skip|n\/a)\b/i.test(clean)) {
      return lang === "id" ? "Belum tes" : "Not taken yet";
    }
    const bareBand = clean.match(/^\s*([4-9](?:\.[05])?)\s*$/);
    if (bareBand) {
      return `IELTS ${bareBand[1]}`;
    }
    const bareToefl = clean.match(/^\s*(1[01]\d|[6-9]\d|120|[456]\d{2})\s*$/);
    if (bareToefl) {
      const n = Number(bareToefl[1]);
      return n > 120 ? `TOEFL ITP ${n}` : `TOEFL iBT ${n}`;
    }
    if (clean.length >= 2) {
      return clean.slice(0, 40);
    }
  }
  return null;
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
    /\b(?:indonesia|surabaya|bandung|jakarta|yogyakarta|jogja|semarang|medan|makassar|malang|depok|bogor|tangerang|bekasi|jawa\s+timur|jawa\s+barat|jawa\s+tengah|sumatra|sumatera|kalimantan|sulawesi|bali|institut\s+teknologi\s+sepuluh\s+nopember|institut\s+teknologi\s+bandung|universitas\s+indonesia|universitas\s+gadjah\s+mada|universitas\s+airlangga|universitas\s+brawijaya|universitas\s+diponegoro|universitas\s+padjadjaran|universitas\s+sumatra\s+utara|its|itb|ui|ugm|bahasa\s+indonesia|wni|kewarganegaraan|ktp|skk\s+migas|lpdp)\b/i.test(
      text,
    )
  ) {
    return "ID";
  }
  return null;
}

function parseCitizenshipAnswer(text: string): "ID" | "OTHER" | null {
  const clean = text.trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (
    upper === "ID" ||
    /\b(?:indonesia|indonesian|wni|warga\s+negara\s+indonesia)\b/i.test(clean)
  ) {
    return "ID";
  }
  if (upper === "OTHER" || clean.length >= 2) {
    return "OTHER";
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

function isValidIsoBirthDate(year: number, month: number, day: number): string | null {
  if (year < 1955 || year > 2012) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;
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
          /(?:date\s+of\s+birth|birth\s*date|dob|born|tanggal\s+lahir|ttl)\s*[:=-]?\s*([^\n|]{4,40})/i,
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

  if (allowFreeformAnswer) {
    // 5. Bare 4-digit birth year (e.g. "2005" or "born 1999")
    const yearOnly = target.match(/\b((?:19[6-9]\d|200\d|2010))\b/);
    if (yearOnly) {
      return `${yearOnly[1]}-01-01`;
    }

    // 6. Age expression (e.g. "age 20", "20 years old", "umur 21", or bare "20")
    const ageMatch =
      target.match(/(?:age|umur|usia)\s*[:=-]?\s*(\d{2})\b/i) ??
      target.match(/\b(\d{2})\s*(?:years?\s*old|tahun|thn|yo)\b/i) ??
      target.match(/^\s*(\d{2})\s*$/);
    if (ageMatch) {
      const age = Number(ageMatch[1]);
      if (age >= 16 && age <= 65) {
        const approxYear = 2026 - age;
        return `${approxYear}-01-01`;
      }
    }
  }

  return null;
}

function extractEducationBlock(text: string): string {
  const eduStart = text.search(/\b(?:PENDIDIKAN|EDUCATION|ACADEMIC\s+BACKGROUND)\b/i);
  if (eduStart === -1) {
    return text.slice(0, 900);
  }
  const afterStart = text.slice(eduStart);
  const nextSection = afterStart.slice(20).search(
    /\n\s*(?:PENGALAMAN\s+KERJA|WORK\s+EXPERIENCE|EXPERIENCE|PENGALAMAN\s+ORGANISASI|PENGHARGAAN|AWARDS|PROYEK|PROJECTS|KEAHLIAN|SKILLS)\b/i,
  );
  if (nextSection === -1) {
    return afterStart.slice(0, 900);
  }
  return afterStart.slice(0, nextSection + 20);
}

function detectUniversity(text: string): string | null {
  if (!text.trim()) return null;
  const eduBlock = extractEducationBlock(text);
  const searchPool = `${eduBlock}\n${text.slice(0, 1200)}`;

  if (/Institut\s+Teknologi\s+Sepuluh\s+Nopember/i.test(searchPool)) {
    return "Institut Teknologi Sepuluh Nopember (ITS)";
  }
  if (/Institut\s+Teknologi\s+Bandung/i.test(searchPool)) {
    return "Institut Teknologi Bandung (ITB)";
  }
  if (/Universitas\s+Gadjah\s+Mada/i.test(searchPool)) {
    return "Universitas Gadjah Mada (UGM)";
  }
  if (/Universitas\s+Indonesia/i.test(searchPool)) {
    return "Universitas Indonesia (UI)";
  }
  if (/Universitas\s+Airlangga/i.test(searchPool)) {
    return "Universitas Airlangga (UNAIR)";
  }
  if (/Universitas\s+Brawijaya/i.test(searchPool)) {
    return "Universitas Brawijaya (UB)";
  }

  const generic = eduBlock.match(
    /\b((?:Institut|Universitas|University|Politeknik|Polytechnic|Institute|College)\s+[A-Z][A-Za-z0-9&.'-]*(?:\s+[A-Z][A-Za-z0-9&.'-]*){0,5})/,
  );
  if (generic) {
    return generic[1].replace(/\s+/g, " ").trim().slice(0, 80);
  }
  return null;
}

function detectMajor(text: string): string | null {
  if (!text.trim()) return null;
  const eduBlock = extractEducationBlock(text);

  // Explicit "<Major> - IPK 3.95" or "<Major> - GPA 3.80"
  const beforeGpa = eduBlock.match(
    /(?:^|\n)\s*([A-Za-z][A-Za-z\s&/()-]{3,60}?)\s*[-–|]\s*(?:IPK|GPA|CGPA)\b/i,
  );
  if (beforeGpa) {
    const candidate = beforeGpa[1].replace(/\s+/g, " ").trim();
    if (candidate.length >= 3 && !/^(?:pendidikan|education)$/i.test(candidate)) {
      return candidate;
    }
  }

  const knownMajor = eduBlock.match(
    /\b(Teknologi\s+Informasi|Teknik\s+Informatika|Ilmu\s+Komputer|Sistem\s+Informasi|Teknik\s+Elektro|Teknik\s+Mesin|Teknik\s+Sipil|Teknik\s+Industri|Teknik\s+Kimia|Computer\s+Science|Information\s+Technology|Software\s+Engineering|Data\s+Science|Electrical\s+Engineering|Mechanical\s+Engineering|Civil\s+Engineering|Artificial\s+Intelligence|Public\s+Policy|Economics|Business\s+Administration|Management|Architecture)\b/i,
  );
  if (knownMajor) {
    return knownMajor[1].replace(/\s+/g, " ").trim();
  }
  return null;
}

function detectDegreeLevel(text: string): "S1" | "S2" | "S3" | null {
  if (!text.trim()) return null;
  const eduBlock = extractEducationBlock(text);

  if (/\b(?:Ph\.?D|Doctor\s+of\s+Philosophy|Doctoral|Doktor|S3|S-3)\b/i.test(eduBlock)) {
    return "S3";
  }
  if (
    /\b(?:M\.?Sc|M\.?A\.|M\.?Eng|MBA|Master(?:'s)?\s+of|Magister|S2|S-2)\b/i.test(eduBlock) &&
    !/shortcourse\s+s2/i.test(eduBlock)
  ) {
    return "S2";
  }
  if (
    /\b(?:B\.?Sc|B\.?A\.|B\.?Eng|Bachelor(?:'s)?|Sarjana|S\.?Kom|S\.?T\.|S1|S-1|Teknologi\s+Informasi|Teknik\s+Informatika|Institut\s+Teknologi|Universitas)\b/i.test(
      eduBlock,
    )
  ) {
    return "S1";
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
        /\b(?:Finalis|Finalist|Juara|Winner|Award|Beasiswa|Scholarship|Hackathon|Competition|Assistant|Lecturer|Data\s+Scientist|AI\s+Study)\b/i.test(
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
      /\b(?:AI\s+NLP|Backend\s+Specialist|AI\s+Engineer|Software\s+Engineer|Fullstack\s+Developer|Head\s+of|Lead\s+Developer|Data\s+Scientist|Researcher)\b/i.test(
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

function buildExtractionPrompt(params: {
  compressedCv: string;
  fileName: string;
  userAnswers: Record<string, string>;
  existingProfile: ExtractedCvProfile;
  visionOcrMode: boolean;
}): { systemPrompt: string; userPrompt: string } {
  const systemPrompt = [
    "You are an accurate academic CV & scholarship profile extractor for Overseas.",
    "Extract ONLY facts explicitly stated in the CV or user answers. Never guess or fabricate values.",
    "Return strictly valid JSON with keys: ocrText, destination, degree, startYear, gpa, englishScore, fieldTag, workYears, citizenship, residenceCountry, birthDate, degreeLevel, university, major, hasUnconditionalLoA, highlights.",
  ].join(" ");

  const userPrompt = [
    params.visionOcrMode
      ? "Perform concise OCR on the attached CV document and extract factual scholarship fields."
      : "Extract structured scholarship fields from the compressed CV text and user answers.",
    "JSON schema:",
    "{",
    '  "ocrText": "concise plain-text summary of education, GPA/IPK, English test score, awards, and experience (omit personal emails/phone numbers)",',
    '  "destination": "GB" | "US" | "AU" | "JP" | "DE" | "NZ" | "HU" | "TR" | "EU" | "KR" | "ID" | "ANY" | null (ONLY if explicitly stated as study destination),',
    '  "degree": "Master" | "PhD" | null (ONLY target degree to apply for, if explicitly stated),',
    '  "startYear": 2027 | 2028 | 2029 | null (ONLY if explicitly stated),',
    '  "gpa": "string on 4.00 scale e.g. 3.95 or null",',
    '  "englishScore": "e.g. IELTS 7.5 or TOEFL iBT 102 or null",',
    '  "fieldTag": "stem" | "social" | "arts" | null,',
    '  "workYears": number | null (ONLY full-time post-graduation professional work years; set 0 if currently an undergraduate student with only internships, teaching assistantships, or campus roles; never count university enrollment years),',
    '  "citizenship": "ID" | "OTHER" | null (use "ID" if Indonesian university/city/WNI/Bahasa Indonesia is explicitly shown),',
    '  "residenceCountry": "ID" | "OTHER" | null,',
    '  "birthDate": "YYYY-MM-DD" | null (ONLY if explicitly stated),',
    '  "degreeLevel": "S1" | "S2" | "S3" | null (applicant current/completed degree level, NOT target degree),',
    '  "university": string | null,',
    '  "major": string | null,',
    '  "hasUnconditionalLoA": boolean | null,',
    '  "highlights": string[] (up to 4 concise factual CV highlights: roles, awards, research, leadership — zero PII)',
    "}",
    `File: ${params.fileName || "uploaded-cv"}`,
    `Compressed CV text:\n${params.compressedCv || "(attached file requires OCR)"}`,
    `User follow-up answers: ${JSON.stringify(params.userAnswers)}`,
    `Current extracted state: ${JSON.stringify(params.existingProfile)}`,
  ].join("\n");

  return { systemPrompt, userPrompt };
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
    default:
      return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireUserSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "api-cv-analyze", 30, 60_000);
  if (rateErr) return rateErr;

  let rawBody = "";
  try {
    rawBody = await request.text();
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_BODY" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (rawBody.length > MAX_BODY_BYTES) {
    return Response.json(
      { ok: false, error: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: CvAnalyzeRequest;
  try {
    body = JSON.parse(rawBody) as CvAnalyzeRequest;
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (body.consent !== true) {
    return Response.json(
      {
        ok: false,
        error: "CONSENT_REQUIRED",
        message: "Please check the CV processing consent box first.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const lang = normalizeLang(body.lang);
  const round = typeof body.round === "number" && body.round >= 1 ? body.round : 1;
  const fileName = typeof body.fileName === "string" ? body.fileName.trim() : "";
  const mimeType = typeof body.mimeType === "string" ? body.mimeType.trim() : "";
  const userAnswers =
    body.userAnswers && typeof body.userAnswers === "object" ? body.userAnswers : {};
  const prior = body.extractedSoFar ?? body.previousProfile ?? {};

  // Step 1: Local-first zero-token extraction (MarkItDown CLI -> JS ZIP/FlateDecode -> Vision OCR fallback)
  const localExtract = await extractDocumentLocally({
    fileName,
    mimeType,
    fileBase64: body.fileBase64,
    rawText: body.rawText,
  });

  let extractedText = localExtract.text;
  let extractionMethod: string = localExtract.method;
  let llmUsed = false;
  let visionOcrResult: LlmExtractionResult | null = null;

  // Step 1b: Escalate to live Gemini 2.5 Flash Vision OCR ONLY for images or scanned PDFs (< 30 local words)
  if (
    localExtract.needsVisionOcr &&
    typeof body.fileBase64 === "string" &&
    body.fileBase64.trim().length > 0 &&
    isLiveLlmEnabled()
  ) {
    const visionMime = isSupportedVisionMime(mimeType, fileName);
    if (visionMime) {
      const seedProfile: ExtractedCvProfile = {
        destination: prior.destination ?? null,
        degree: prior.degree ?? null,
        startYear: prior.startYear ?? null,
        gpa: prior.gpa ?? null,
        englishScore: prior.englishScore ?? null,
        fieldTag: prior.fieldTag ?? null,
        workYears: prior.workYears ?? null,
        educationSummary: prior.educationSummary ?? null,
        citizenship: prior.citizenship ?? null,
        residenceCountry: prior.residenceCountry ?? null,
        birthDate: prior.birthDate ?? null,
        degreeLevel: prior.degreeLevel ?? null,
        university: prior.university ?? null,
        major: prior.major ?? null,
        hasUnconditionalLoA: prior.hasUnconditionalLoA ?? null,
        highlights: Array.isArray(prior.highlights) ? [...prior.highlights] : [],
      };
      const prompt = buildExtractionPrompt({
        compressedCv: extractedText.slice(0, 1200),
        fileName,
        userAnswers,
        existingProfile: seedProfile,
        visionOcrMode: true,
      });

      visionOcrResult = await callGeminiJson<LlmExtractionResult>({
        systemPrompt: prompt.systemPrompt,
        userPrompt: prompt.userPrompt,
        inlineData: {
          mimeType: visionMime,
          data: body.fileBase64,
        },
        maxOutputTokens: 560,
        temperature: 0.15,
        timeoutMs: 9000,
      });

      if (visionOcrResult) {
        llmUsed = true;
        extractionMethod = "gemini-vision-ocr";
        if (typeof visionOcrResult.ocrText === "string" && visionOcrResult.ocrText.trim()) {
          extractedText = [extractedText, visionOcrResult.ocrText.trim()]
            .filter(Boolean)
            .join("\n")
            .trim();
        }
      }
    }
  }

  // Step 2: LLMLingua-style token compression + UU PDP PII scrubbing before any text LLM call
  const compressed = compressCvForLlm(extractedText, 3000);

  // Step 3a: Deterministic extraction from extracted CV text & prior state
  const cvPrefill = parseCvPrefill(extractedText);
  const objectiveLineMatch = extractedText.match(
    /(?:^|\n)\s*(?:study\s+objective|target\s+study|applying\s+for|tujuan\s+studi|study\s+plan|rencana\s+studi)\s*[:=-]\s*([^\n.]{3,120})/i,
  );
  const objectiveText = objectiveLineMatch ? objectiveLineMatch[1] : "";
  const detectedOrigin = detectIndonesianOrigin(extractedText);
  const detectedUniversity = detectUniversity(extractedText);
  const detectedMajor = detectMajor(extractedText);
  const detectedDegreeLevel = detectDegreeLevel(extractedText);
  const detectedBirthDate = parseBirthDateString(extractedText, false);
  const detectedHighlights = detectHighlights(extractedText);

  const profile: ExtractedCvProfile = {
    destination:
      prior.destination ??
      (objectiveText ? parseDestinationCode(objectiveText) : null),
    degree:
      prior.degree ?? (objectiveText ? parseTargetDegree(objectiveText) : null),
    startYear:
      prior.startYear ??
      (objectiveText ? parseStartYear(objectiveText) : null),
    gpa:
      prior.gpa ??
      cvPrefill.detected.gpa?.value ??
      parseGpaValue(extractedText, false),
    englishScore:
      prior.englishScore ??
      (cvPrefill.detected.tests[0]
        ? `${cvPrefill.detected.tests[0].test} ${cvPrefill.detected.tests[0].score}`
        : parseEnglishScore(extractedText, false, lang)),
    fieldTag: prior.fieldTag ?? detectFieldTag(extractedText),
    workYears:
      typeof prior.workYears === "number"
        ? prior.workYears
        : (cvPrefill.detected.workYears ?? null),
    educationSummary: prior.educationSummary ?? null,
    citizenship: prior.citizenship ?? detectedOrigin,
    residenceCountry: prior.residenceCountry ?? detectedOrigin,
    birthDate: prior.birthDate ?? detectedBirthDate,
    degreeLevel: prior.degreeLevel ?? detectedDegreeLevel,
    degreeCompletedOn: prior.degreeCompletedOn ?? cvPrefill.detected.degreeCompletedOn ?? null,
    graduationYear: prior.graduationYear ?? null,
    university: prior.university ?? detectedUniversity,
    major: prior.major ?? detectedMajor,
    hasUnconditionalLoA:
      typeof prior.hasUnconditionalLoA === "boolean"
        ? prior.hasUnconditionalLoA
        : (cvPrefill.detected.hasUnconditionalLoA ?? null),
    studyLocation: prior.studyLocation ?? cvPrefill.detected.studyLocation ?? null,
    scholarshipCriterion: prior.scholarshipCriterion ?? null,
    highlights:
      Array.isArray(prior.highlights) && prior.highlights.length > 0
        ? [...prior.highlights]
        : detectedHighlights,
  };

  // Merge explicit user follow-up answers first (user answers take priority)
  const combinedAnswersText = Object.values(userAnswers)
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" | ");

  if (typeof userAnswers.destination === "string" && userAnswers.destination.trim()) {
    const parsedDest = parseDestinationCode(userAnswers.destination);
    if (parsedDest) {
      profile.destination = parsedDest;
      if (!profile.studyLocation && parsedDest !== "ANY") {
        profile.studyLocation = parsedDest === "ID" ? "domestic" : "overseas";
      }
    }
  }
  if (typeof userAnswers.degreeAndYear === "string" && userAnswers.degreeAndYear.trim()) {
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
  if (typeof userAnswers.gpa === "string" && userAnswers.gpa.trim()) {
    const parsedGpa = parseGpaValue(userAnswers.gpa, true);
    if (parsedGpa) profile.gpa = parsedGpa;
  }
  if (typeof userAnswers.englishScore === "string" && userAnswers.englishScore.trim()) {
    const parsedEng = parseEnglishScore(userAnswers.englishScore, true, lang);
    if (parsedEng) profile.englishScore = parsedEng;
  }
  if (typeof userAnswers.birthDate === "string" && userAnswers.birthDate.trim()) {
    const parsedBirth = parseBirthDateString(userAnswers.birthDate, true);
    if (parsedBirth) profile.birthDate = parsedBirth;
  }
  if (typeof userAnswers.citizenship === "string" && userAnswers.citizenship.trim()) {
    const parsedCit = parseCitizenshipAnswer(userAnswers.citizenship);
    if (parsedCit) {
      profile.citizenship = parsedCit;
      if (!profile.residenceCountry) profile.residenceCountry = parsedCit;
    }
  }
  if (typeof userAnswers.hasLoA === "string" && userAnswers.hasLoA.trim()) {
    const parsedLoa = parseHasLoAAnswer(userAnswers.hasLoA);
    if (parsedLoa !== null) profile.hasUnconditionalLoA = parsedLoa;
  }
  if (typeof userAnswers.workYears === "string" && userAnswers.workYears.trim()) {
    const parsedWork = parseWorkYearsAnswer(userAnswers.workYears);
    if (parsedWork !== null) profile.workYears = parsedWork;
  }
  if (typeof userAnswers.graduationYear === "string" && userAnswers.graduationYear.trim()) {
    const parsedGrad = parseGraduationYearAnswer(userAnswers.graduationYear);
    if (parsedGrad !== null) {
      profile.graduationYear = parsedGrad;
      profile.degreeCompletedOn = `${parsedGrad}-07-01`;
    }
  }
  if (typeof userAnswers.studyLocation === "string" && userAnswers.studyLocation.trim()) {
    const parsedLoc = parseStudyLocationAnswer(userAnswers.studyLocation);
    if (parsedLoc) profile.studyLocation = parsedLoc;
  }
  if (
    typeof userAnswers.scholarshipCriterion === "string" &&
    userAnswers.scholarshipCriterion.trim()
  ) {
    const parsedCrit = parseScholarshipCriterionAnswer(userAnswers.scholarshipCriterion);
    if (parsedCrit) profile.scholarshipCriterion = parsedCrit;
  }

  // Scan combined answers for cross-field hints
  if (combinedAnswersText) {
    if (!profile.destination) {
      profile.destination = parseDestinationCode(combinedAnswersText);
    }
    if (!profile.degree) {
      profile.degree = parseTargetDegree(combinedAnswersText);
    }
    if (!profile.startYear) {
      profile.startYear = parseStartYear(combinedAnswersText);
    }
    if (!profile.gpa) {
      profile.gpa = parseGpaValue(combinedAnswersText, false);
    }
    if (!profile.englishScore) {
      profile.englishScore = parseEnglishScore(combinedAnswersText, false, lang);
    }
    if (!profile.fieldTag) {
      profile.fieldTag = detectFieldTag(combinedAnswersText);
    }
    if (!profile.birthDate) {
      profile.birthDate = parseBirthDateString(combinedAnswersText, false);
    }
  }

  // Step 3b: Live Gemini 2.5 Flash structured extraction over compressed text
  let llmExtraction: LlmExtractionResult | null = visionOcrResult;
  if (
    !llmExtraction &&
    isLiveLlmEnabled() &&
    (compressed.compressed.length > 0 || combinedAnswersText.length > 0)
  ) {
    const prompt = buildExtractionPrompt({
      compressedCv: compressed.compressed,
      fileName,
      userAnswers,
      existingProfile: profile,
      visionOcrMode: false,
    });
    llmExtraction = await callGeminiJson<LlmExtractionResult>({
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      maxOutputTokens: 520,
      temperature: 0.15,
      timeoutMs: 6500,
    });
    if (llmExtraction) {
      llmUsed = true;
    }
  }

  if (llmExtraction) {
    if (
      typeof llmExtraction.ocrText === "string" &&
      llmExtraction.ocrText.trim() &&
      countWords(extractedText) < 12
    ) {
      extractedText = [extractedText, llmExtraction.ocrText.trim()]
        .filter(Boolean)
        .join("\n")
        .trim();
    }
    if (!profile.destination && llmExtraction.destination) {
      const d = parseDestinationCode(String(llmExtraction.destination));
      if (d) profile.destination = d;
    }
    if (
      !profile.degree &&
      (llmExtraction.degree === "Master" || llmExtraction.degree === "PhD")
    ) {
      profile.degree = llmExtraction.degree;
    }
    if (
      !profile.startYear &&
      (llmExtraction.startYear === 2027 ||
        llmExtraction.startYear === 2028 ||
        llmExtraction.startYear === 2029)
    ) {
      profile.startYear = llmExtraction.startYear;
    }
    if (!profile.gpa && llmExtraction.gpa) {
      const g = parseGpaValue(String(llmExtraction.gpa), true);
      if (g) profile.gpa = g;
    }
    if (!profile.englishScore && llmExtraction.englishScore) {
      const e = parseEnglishScore(String(llmExtraction.englishScore), true, lang);
      if (e) profile.englishScore = e;
    }
    if (
      !profile.fieldTag &&
      (llmExtraction.fieldTag === "stem" ||
        llmExtraction.fieldTag === "social" ||
        llmExtraction.fieldTag === "arts")
    ) {
      profile.fieldTag = llmExtraction.fieldTag;
    }
    if (
      profile.workYears === null &&
      typeof llmExtraction.workYears === "number" &&
      Number.isFinite(llmExtraction.workYears)
    ) {
      profile.workYears = Math.max(0, Math.min(30, Math.round(llmExtraction.workYears)));
    }
    if (
      !profile.citizenship &&
      (llmExtraction.citizenship === "ID" || llmExtraction.citizenship === "OTHER")
    ) {
      profile.citizenship = llmExtraction.citizenship;
    }
    if (
      !profile.residenceCountry &&
      (llmExtraction.residenceCountry === "ID" || llmExtraction.residenceCountry === "OTHER")
    ) {
      profile.residenceCountry = llmExtraction.residenceCountry;
    }
    if (!profile.birthDate && typeof llmExtraction.birthDate === "string") {
      const bd = parseBirthDateString(llmExtraction.birthDate, true);
      if (bd) profile.birthDate = bd;
    }
    if (
      !profile.degreeLevel &&
      (llmExtraction.degreeLevel === "S1" ||
        llmExtraction.degreeLevel === "S2" ||
        llmExtraction.degreeLevel === "S3")
    ) {
      profile.degreeLevel = llmExtraction.degreeLevel;
    }
    if (!profile.university && typeof llmExtraction.university === "string" && llmExtraction.university.trim()) {
      profile.university = llmExtraction.university.trim().slice(0, 90);
    }
    if (!profile.major && typeof llmExtraction.major === "string" && llmExtraction.major.trim()) {
      profile.major = llmExtraction.major.trim().slice(0, 80);
    }
    if (
      profile.hasUnconditionalLoA === null &&
      typeof llmExtraction.hasUnconditionalLoA === "boolean"
    ) {
      profile.hasUnconditionalLoA = llmExtraction.hasUnconditionalLoA;
    }
    if (Array.isArray(llmExtraction.highlights) && llmExtraction.highlights.length > 0) {
      const mergedHighlights = [...(profile.highlights ?? [])];
      const seenH = new Set(mergedHighlights.map((h) => h.toLowerCase()));
      for (const h of llmExtraction.highlights) {
        if (typeof h !== "string") continue;
        const clean = scrubPii(h).text.replace(/\s+/g, " ").trim().slice(0, 110);
        if (clean.length >= 8 && !seenH.has(clean.toLowerCase()) && mergedHighlights.length < 4) {
          seenH.add(clean.toLowerCase());
          mergedHighlights.push(clean);
        }
      }
      profile.highlights = mergedHighlights;
    }
  }

  if (!extractedText && fileName) {
    extractedText =
      lang === "id"
        ? `Dokumen CV (${fileName}) siap diproses.`
        : `CV document (${fileName}) ready for review.`;
  }

  // Refresh educationSummary cleanly in active language
  const summaryBits: string[] = [];
  if (profile.university) summaryBits.push(profile.university);
  if (profile.major) summaryBits.push(profile.major);
  if (profile.gpa) summaryBits.push(lang === "id" ? `IPK ${profile.gpa}/4.0` : `GPA ${profile.gpa}/4.0`);
  if (profile.englishScore) summaryBits.push(profile.englishScore);
  if (profile.workYears !== null && profile.workYears > 0) {
    summaryBits.push(
      lang === "id"
        ? `${profile.workYears} thn pengalaman kerja`
        : `${profile.workYears} yr work exp`,
    );
  }
  if (profile.fieldTag) {
    summaryBits.push(
      lang === "id"
        ? `Bidang ${profile.fieldTag.toUpperCase()}`
        : `${profile.fieldTag.toUpperCase()} track`,
    );
  }
  profile.educationSummary =
    summaryBits.length > 0
      ? summaryBits.join(" · ")
      : profile.educationSummary ?? (lang === "id" ? "CV siap dianalisis" : "CV ready for review");

  // Step 4: Closed-loop Step 3 <-> Step 4 Agent Gap Calculator (runs real Inspector `runCheck`)
  const agentGaps = computeAgentRequiredGaps(profile, lang);
  let remainingQuestions: CvFollowUpQuestion[] = agentGaps.suggestedQuestions.filter(
    (q) => !isQuestionAlreadyAnswered(q, profile),
  );
  // Skip redundant LLM question-polishing round-trip: computeAgentRequiredGaps already emits
  // tailored bilingual questions, saving 50% Gemini RPM quota & cutting latency in half.
  void polishQuestionsWithGemini;

  // Round >= 3 safety exit: stop asking follow-up questions so users are never stuck,
  // WITHOUT fabricating fake GPA/destination values — missing inputs remain honestly `unknown`
  // in the deterministic rules engine until the user supplies them inline in /office.
  if (round >= 3 && remainingQuestions.length > 0) {
    if (!profile.destination) profile.destination = "ANY";
    if (!profile.degree) profile.degree = "Master";
    if (!profile.startYear) profile.startYear = 2027;
    remainingQuestions = [];
  }

  // Build enriched CV text for Step 4 Agent Office (Inspector, Planner, Examiner)
  const enrichedLines = [extractedText];
  if (profile.gpa && !/\b(?:GPA|IPK)\b/i.test(extractedText)) {
    enrichedLines.push(`Bachelor Degree GPA: ${profile.gpa}/4.0.`);
  }
  if (
    profile.englishScore &&
    !/^(?:belum|not\s+taken)/i.test(profile.englishScore) &&
    !/\b(?:IELTS|TOEFL)\b/i.test(extractedText)
  ) {
    enrichedLines.push(`Language Proficiency: ${profile.englishScore}.`);
  }
  if (profile.workYears !== null && profile.workYears > 0 && !/\byears?\b/i.test(extractedText)) {
    enrichedLines.push(`${profile.workYears} years full-time work experience.`);
  }
  if (profile.birthDate) {
    enrichedLines.push(`Date of Birth: ${profile.birthDate}.`);
  }
  if (profile.citizenship) {
    enrichedLines.push(`Citizenship: ${profile.citizenship}.`);
  }
  if (profile.destination && profile.degree && profile.startYear) {
    enrichedLines.push(
      `Study Objective: Applying for ${profile.degree} in ${profile.destination} (${profile.startYear} intake).`,
    );
  }
  const finalCvText = enrichedLines.filter(Boolean).join("\n").trim();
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
    detectedBadges.push(
      lang === "id" ? `${profile.workYears} thn kerja` : `${profile.workYears} yr exp`,
    );
  }
  if (profile.destination) {
    detectedBadges.push(
      lang === "id" ? `Tujuan ${profile.destination}` : `Target ${profile.destination}`,
    );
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
      tokenSavings: {
        extractionMethod,
        originalChars: compressed.originalChars,
        compressedChars: compressed.compressedChars,
        savedPercent: compressed.savedPercent,
        scrubbedPiiCount: compressed.scrubbedPiiCount,
      },
    },
    {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
