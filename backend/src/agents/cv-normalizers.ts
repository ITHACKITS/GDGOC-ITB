/**
 * Deterministic CV field normalizers (pure functions, no I/O, no LLM).
 *
 * Design rules (see .claude/handoff/release-readiness/scholarship-researcher.out.md):
 * - Keep the native GPA scale; only emit a 4.0-scale value when the scale is /4 (or clearly 4.0).
 * - Never convert /5, /10, /100 silently.
 * - English tests are validated per test range; "IELTS 6 weeks" style traps are rejected.
 * - Citizenship only from an explicit cue, never inferred from city or university.
 * - Held degree comes from education entries, never from "applying for PhD" objective lines.
 */

// ---------------------------------------------------------------------------
// Text normalisation and section segmentation
// ---------------------------------------------------------------------------

/** Flatten markdown tables and inline bullets so every fact sits on its own line. */
export function normalizeCvText(raw: string): string {
  if (!raw) return "";
  const out: string[] = [];
  const text = raw
    .replace(/\r\n?/g, "\n")
    .replace(/[   ]/g, " ")
    .replace(/[​-‍﻿]/g, "");

  for (const line of text.split("\n")) {
    if (line === "") {
      out.push("");
      continue;
    }
    // Cap line length and long whitespace runs so no regex below sees adversarial input.
    let working = line.slice(0, 4000).replace(/[ \t]{3,}/g, "  ").slice(0, 2000);
    const isTableRow = /^\s*\|/.test(working);
    if (isTableRow) {
      // Markdown table separator row such as `| --- | --- |`.
      if (/^[\s|:\-]+$/.test(working)) continue;
      working = working
        .split("|")
        .map((c) => c.trim())
        .filter(Boolean)
        .join("\n");
    }
    // A bold run after a wide gap starts a new logical line (table cells flattened by converters).
    working = working.replace(/\s{2,}(?=\*\*)/g, "\n");
    // All-caps bold headings embedded in a long line become their own line.
    working = working.replace(/\s*\*\*([A-Z][A-Z0-9 &/,'-]{2,40})\*\*\s*/g, "\n$1\n");
    // Inline bullets: "item * item" or "item • item".
    working = working.replace(/\s+[*•·▪]\s+/g, "\n");
    working = working.replace(/\*\*|__/g, "");
    for (const piece of working.split("\n")) out.push(piece);
  }
  return out.join("\n");
}

/** Remove list bullets, collapse whitespace. */
export function cleanLine(line: string): string {
  return line
    .replace(/^[\s*•·▪‣◦>\-–—]+(?=\S)/, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type SectionKind =
  | "header"
  | "education"
  | "objective"
  | "personal"
  | "language"
  | "work"
  | "awards"
  | "skills"
  | "references"
  | "summary"
  | "projects"
  | "other";

const HEADING_RULES: ReadonlyArray<readonly [SectionKind, RegExp]> = [
  [
    "education",
    /^(?:pendidikan(?:\s+(?:formal|terakhir|sebelumnya))?|highest\s+(?:degree|education|qualification)|riwayat\s+pendidikan|education(?:al)?(?:\s+(?:background|history|level|qualifications?))?|academic(?:\s+(?:background|qualifications?|records?))?|latar\s+belakang\s+pendidikan|qualifications?)$/i,
  ],
  [
    "objective",
    /^(?:study\s+(?:objective|plan|goals?)|target(?:\s+study)?|tujuan(?:\s+(?:studi|karier|karir|kuliah|belajar|beasiswa))?|rencana(?:\s+studi)?|career\s+(?:goals?|objectives?|plans?)|objectives?|goals?|motivation|motivasi|aspirasi|aspirations?|plans?|future\s+plans?|scholarship\s+(?:goal|target|plan))$/i,
  ],
  [
    "personal",
    /^(?:personal(?:\s+(?:details|data|information|info|particulars))?|data\s+pribadi|biodata|identitas(?:\s+diri)?|biografi|contact(?:\s+details)?)$/i,
  ],
  [
    "language",
    /^(?:languages?(?:\s+(?:proficiency|skills?|tests?|abilities))?|kemampuan\s+bahasa|kemahiran\s+bahasa|keterampilan\s+bahasa|bahasa(?:\s+inggris)?|english(?:\s+(?:proficiency|test|skills?|language))?|tes\s+bahasa|test\s+scores?|certifications?|certificates?|sertifikasi|sertifikat|lisensi\s+dan\s+sertifikasi|courses?(?:\s+and\s+certifications?)?)$/i,
  ],
  [
    "work",
    /^(?:work(?:\s+experiences?)?|pengalaman(?:\s+(?:kerja|profesional|organisasi|magang))?|professional\s+experience|experiences?|employment(?:\s+history)?|riwayat\s+(?:pekerjaan|kerja)|organi[sz]ational?\s+experience|organi[sz]ations?|leadership(?:\s+experience)?|volunteer(?:ing)?(?:\s+experience)?|internships?|magang)$/i,
  ],
  [
    "awards",
    /^(?:awards?(?:\s+and\s+(?:honou?rs|achievements?|recognition))?|honou?rs|achievements?|penghargaan(?:\s+dan\s+prestasi)?|prestasi|publications?|publikasi)$/i,
  ],
  ["skills", /^(?:skills?|technical\s+skills?|keahlian|kemampuan|keterampilan|kompetensi)$/i],
  ["references", /^(?:references?|referees?|referensi|rekomendasi|recommendations?)$/i],
  [
    "summary",
    /^(?:profile|profil|summary|professional\s+summary|ringkasan|about(?:\s+me)?|tentang\s+(?:saya|diri)|personal\s+statement|overview)$/i,
  ],
  ["projects", /^(?:projects?|proyek|portfolio|research|penelitian)$/i],
];

function headingKind(line: string): SectionKind | null {
  // Markdown heading markers (## Education) and bold wrappers from document converters are not part of the name.
  const t = cleanLine(line.replace(/^\s{0,3}#{1,6}[ \t]+/, "").replace(/^\*\*(.{1,60}?)\*\*$/, "$1"))
    .replace(/[:：]\s*$/, "")
    .trim();
  if (!t || t.length > 48) return null;
  for (const [kind, re] of HEADING_RULES) {
    if (re.test(t)) return kind;
  }
  // Generic ALL-CAPS heading that is not in the dictionary.
  if (/^[A-Z][A-Z &/,'-]{3,40}$/.test(t) && !/\d/.test(t)) return "other";
  return null;
}

export interface CvSection {
  readonly kind: SectionKind;
  readonly heading: string;
  readonly lines: string[];
}

/** Split normalised text into sections using an EN + ID heading dictionary. */
const INLINE_EDU_LABEL_RE =
  /^(?:pendidikan[ ](?:terakhir|sebelumnya|formal)|education(?:al)?[ ](?:background|history)|highest[ ](?:degree|education|qualification))[ ]?[:：][ ]?(.{3,})$/i;

export function splitSections(normalized: string): CvSection[] {
  const sections: CvSection[] = [{ kind: "header", heading: "", lines: [] }];
  for (const raw of normalized.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const kind = headingKind(line);
    if (kind) {
      sections.push({ kind, heading: cleanLine(line), lines: [] });
      continue;
    }
    // "Pendidikan Terakhir: S2 ... " style label with its content on the same line.
    const inline = line.slice(0, 600).match(INLINE_EDU_LABEL_RE);
    if (inline) {
      const last = sections[sections.length - 1];
      if (last.kind === "education" && last.heading === "inline") last.lines.push(cleanLine(inline[1]));
      else sections.push({ kind: "education", heading: "inline", lines: [cleanLine(inline[1])] });
      continue;
    }
    sections[sections.length - 1].lines.push(cleanLine(line));
  }
  return sections;
}

// ---------------------------------------------------------------------------
// GPA
// ---------------------------------------------------------------------------

export interface GpaReading {
  /** Raw matched fragment, for evidence display. */
  readonly raw: string;
  readonly value: number;
  /** Native scale denominator (4, 5, 10, 100) or null when it cannot be determined. */
  readonly scale: number | null;
  /** True when the scale was assumed (no denominator written). */
  readonly assumedScale: boolean;
  /** 4.0-scale value as `"3.75"`, only when scale is 4. Never converted from other scales. */
  readonly normalized4: string | null;
}

const GPA_LABEL =
  "(?:cumulative\\s+)?(?:c\\.?g\\.?p\\.?a\\.?|g\\.?p\\.?a\\.?|i\\.?p\\.?k\\.?|ip\\s+kumulatif|indeks\\s+prestasi(?:\\s+kumulatif)?|grade\\s+point\\s+average)";
const NUM = "(\\d{1,3}(?:[.,]\\d{1,3})?)";
const DEN =
  "(?:(?:\\s*(?:\\/|out\\s+of|dari|of)\\s*(?:skala\\s+|scale\\s+)?|\\s+\\(?(?:on\\s+a|scale\\s+of)\\s+)(\\d{1,3}(?:[.,]\\d{1,2})?))?";
const GPA_LABELED_RE = new RegExp(
  `\\b${GPA_LABEL}(?![a-z])\\s*(?:[:=,\\-–—]|is|adalah|of)?\\s*(?:(?:sementara|saat\\s+ini|current|interim|so\\s+far|overall|akhir|total)\\s*)?${NUM}${DEN}\\s*(%)?(?!\\/?\\d)`,
  "i",
);
const GPA_TRAILING_LABEL_RE = new RegExp(
  `${NUM}\\s*(?:\\/|out\\s+of|dari)\\s*(\\d{1,3}(?:[.,]\\d{1,2})?)\\s*\\(?\\s*${GPA_LABEL}`,
  "i",
);
// Unlabeled form needs a two-decimal GPA and a closing /4 that is not part of a date such as 3/4/2022.
const GPA_UNLABELED_SLASH4_RE = /(?<![\d.,/])([1-4][.,]\d{2})[ ]?(?:\/|out of)[ ]?(4(?:[.,]0{1,2})?)(?![\d.,/])/i;
const DATE_LIKE_RE =
  /(?<![\d.,/])\d{1,2}[/-]\d{1,2}[/-]\d{2,4}(?![\d.])|(?<![\d.,/])\d{1,2}\.\d{1,2}\.\d{2,4}(?![\d.])/;

const STANDALONE_OVER4_RE = /^([1-4](?:[.,]\d{1,2})?)[ ]?(?:\/|out of)[ ]?(4(?:[.,]0{1,2})?)$/i;

/** True when the text contains a dd/mm/yyyy style date (never a GPA such as 3.60/4.00). */
export function containsDate(text: string): boolean {
  return DATE_LIKE_RE.test(text);
}

/** Context words that mean the number is a requirement, summary claim or high-school grade. */
const GPA_DISTRACTOR_RE =
  /\b(?:maintain(?:ed|ing|s)?|minimum|min\.?|required?|requirements?|at\s+least|above|minimal|persyaratan|syarat|mempertahankan|keep|kept|target(?:ing)?|expected\s+(?:gpa|ipk)|aim(?:ing)?|equivalent|setara|konversi|conversion)\b|high\s*school|senior\s+high|secondary\s+school|sekolah\s+menengah|\brapor\b/i;
const GPA_SCHOOL_CASE_RE = /\b(?:SMA|SMK|SMU|SLTA|MAN)\b/;

function toNumber(s: string): number {
  return Number(s.replace(",", "."));
}

function resolveScale(den: number | null): number | null {
  if (den === null) return null;
  if (Math.abs(den - 4) <= 0.11) return 4;
  if (Math.abs(den - 5) <= 0.11) return 5;
  if (den === 10) return 10;
  if (den === 100) return 100;
  return null;
}

function buildGpaReading(
  raw: string,
  valueStr: string,
  denStr: string | null,
  percent: boolean,
): GpaReading | null {
  const value = toNumber(valueStr);
  if (!Number.isFinite(value) || value <= 0) return null;
  let scale: number | null;
  let assumed = false;
  if (denStr) {
    scale = resolveScale(toNumber(denStr));
    if (scale === null) return { raw, value, scale: null, assumedScale: false, normalized4: null };
  } else if (percent) {
    scale = 100;
  } else if (value <= 4.0) {
    scale = 4;
    assumed = true;
  } else if (value <= 5.0) {
    // 4.0 < value <= 5.0 with no denominator: could be /5; refuse to guess.
    return { raw, value, scale: null, assumedScale: false, normalized4: null };
  } else if (value <= 10) {
    scale = 10;
    assumed = true;
  } else if (value <= 100) {
    scale = 100;
    assumed = true;
  } else {
    return null;
  }
  if (value > scale + 1e-9) return null;
  let normalized4: string | null = null;
  if (scale === 4 && value >= 1.0) normalized4 = value.toFixed(2);
  return { raw, value, scale, assumedScale: assumed, normalized4 };
}

/** True when a line's context makes any GPA number on it untrustworthy. */
export function isGpaDistractorLine(line: string): boolean {
  return GPA_DISTRACTOR_RE.test(line) || GPA_SCHOOL_CASE_RE.test(line);
}

/**
 * Parse the first GPA expression in `text` (no distractor filtering; callers filter by line).
 * Accepts comma or dot decimals and denominators /4 /5 /10 /100, "out of", "dari", percent.
 */
export function parseGpaToken(input: string): GpaReading | null {
  const text = squash(input, 2000);
  const labeled = text.match(GPA_LABELED_RE);
  if (labeled) {
    return buildGpaReading(labeled[0].trim(), labeled[1], labeled[2] ?? null, Boolean(labeled[3]));
  }
  const trailing = text.match(GPA_TRAILING_LABEL_RE);
  if (trailing) return buildGpaReading(trailing[0].trim(), trailing[1], trailing[2], false);
  return null;
}

/** Unlabeled "3.63/4.00" form, used only inside education entries. */
export function parseUnlabeledGpaOver4(input: string): GpaReading | null {
  const text = squash(input, 2000);
  if (DATE_LIKE_RE.test(text)) return null;
  const m = text.match(GPA_UNLABELED_SLASH4_RE);
  if (!m) return null;
  return buildGpaReading(m[0].trim(), m[1], m[2], false);
}

/** Free-form user answer ("3,75", "IPK 3.8/4", "3.5"): bare numbers allowed, scale rules unchanged. */
export function parseGpaAnswer(text: string): string | null {
  const clean = squash(text, 400).trim();
  if (!clean) return null;
  const labeled = parseGpaToken(clean);
  if (labeled) return labeled.normalized4;
  const slash = clean.match(/(?<![\d.,])(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:\/|out\s+of|dari)\s*(\d{1,3}(?:[.,]\d{1,2})?)(?![\d.,])/i);
  if (slash) return buildGpaReading(slash[0], slash[1], slash[2], false)?.normalized4 ?? null;
  const bare = clean.match(/^\D{0,12}?(?<![\d.,])([1-4](?:[.,]\d{1,2})?)(?![\d.,])\D{0,12}$/);
  if (bare) return buildGpaReading(bare[0], bare[1], null, false)?.normalized4 ?? null;
  return null;
}

// ---------------------------------------------------------------------------
// Degree levels, institutions, majors
// ---------------------------------------------------------------------------

export type DegreeLevel = "S1" | "S2" | "S3";
const LEVEL_RANK: Record<DegreeLevel, number> = { S1: 1, S2: 2, S3: 3 };

const NOT_HELD_CONTEXT_RE =
  /\b(?:applying|apply|application|aims?|aiming|pursue|pursuing|intend(?:s|ed)?|want|wish|seek(?:ing)?|continue|continuing|prospective|objective|tujuan|rencana|melanjutkan|ingin|berencana|bercita|mendaftar|menempuh|short[ -]?course|bootcamp|workshop|kursus|pelatihan|certificate|sertifikat)\b/i;

const LEVEL_S3_RE = /\b(?:ph\.?\s?d\.?|doctor(?:ate|al)?(?:\s+of\s+philosophy)?|doktor|strata\s*3|s-?3)(?![\w])/i;
const LEVEL_S2_RE =
  /\b(?:master(?:'?s)?|masters|m\.?\s?sc\.?|m\.a\.|m\.?\s?eng\.?|m\.?\s?(?:econ|ed|phil|tech|pharm)\.?|mba|magister|strata\s*2|s-?2|m\.?\s?t\.|m\.?\s?kom\.?|m\.?\s?si\.?)(?![\w])/i;
const LEVEL_S1_RE =
  /\b(?:bachelor(?:'?s)?|b\.?\s?sc\.?|b\.a\.|b\.?\s?eng\.?|b\.?\s?s\.?|b\.?\s?(?:econ|ed|com|arch|tech|pharm|acc)\.?|sarjana|strata\s*1|s-?1|s\.\s?kom\.?|s\.\s?t\.|s\.\s?e\.|s\.\s?si\.|s\.\s?h\.|undergraduate)(?![\w])/i;

/** Held-degree cue on a single line. Returns null on objective/course/"applying for" lines. */
export function degreeLevelOfLine(line: string): DegreeLevel | null {
  if (NOT_HELD_CONTEXT_RE.test(line)) return null;
  if (LEVEL_S3_RE.test(line)) return "S3";
  if (LEVEL_S2_RE.test(line)) return "S2";
  if (LEVEL_S1_RE.test(line)) return "S1";
  return null;
}

const SCHOOL_RE =
  /\b(?:SMA|SMK|SMU|SLTA|MAN)\b|\b(?:high\s*school|senior\s+high|secondary\s+school|sekolah\s+menengah|madrasah|academy|akademi\s+sma)\b/i;
const SCHOOL_CASE_RE = /\b(?:SMA|SMK|SMU|SLTA|MAN)\b/;

const INSTITUTION_HEAD =
  "(?:Universitas|Universiti|Université|Universität|Universidad|University|Univ\\.?|Institut(?:e)?|Politeknik|Polytechnic|Sekolah\\s+Tinggi|College|Akademi)";
const INSTITUTION_HEAD_RE = new RegExp(`\\b${INSTITUTION_HEAD}\\b`);
const INSTITUTION_STOP_WORDS = new Set([
  "gpa", "ipk", "cgpa", "ip", "cum", "laude", "graduated", "lulus", "present", "sekarang", "expected",
  "major", "jurusan", "class", "honours", "honors", "with", "dengan", "in", "di", "at", "from", "since",
  "jan", "feb", "mar", "apr", "mei", "may", "jun", "jul", "agu", "aug", "sep", "okt", "oct", "nov", "des", "dec",
  "januari", "februari", "maret", "april", "juni", "juli", "agustus", "september", "oktober", "november", "desember",
  "january", "february", "march", "june", "july", "august", "october", "december",
]);
const NAME_TOKEN_RE = /^[A-Z][\p{L}\p{N}&.'’-]*$/u;
const LINK_WORDS = new Set(["of", "for", "the", "and", "dan", "de", "van", "der", "del"]);

const LOCAL_HEADS = new Set([
  "universitas", "universiti", "université", "universität", "universidad", "univ",
  "institut", "politeknik", "akademi", "sekolah_tinggi",
]);
const EN_HEADS = new Set(["university", "institute", "college", "polytechnic"]);
const LEFT_EXCLUDED = new Set([
  "bachelor", "master", "masters", "doctor", "diploma", "graduate", "undergraduate", "student", "mahasiswa",
  "sarjana", "magister", "doktor", "degree", "studied", "study", "graduated", "enrolled",
]);
const DEGREE_TOKEN_RE =
  /^(?:b\.?\s?(?:sc|eng|a|s|econ|ed|com|arch|tech)|m\.?\s?(?:sc|eng|a|ba|ed|phil|tech|econ)|mba|ph\.?d|llb|llm|s-?[123]|d-?[1-4])\.?$/i;

function bareToken(t: string): string {
  return t.replace(/[,;]+$/, "").replace(/(?<=[a-z])\.$/, "");
}
function endsPhrase(t: string): boolean {
  return /[,;]$/.test(t);
}
function isNameToken(t: string): boolean {
  const b = bareToken(t);
  if (!NAME_TOKEN_RE.test(b)) return false;
  const lower = b.toLowerCase();
  return !INSTITUTION_STOP_WORDS.has(lower) && !/\d/.test(b) && !DEGREE_TOKEN_RE.test(b);
}
function headKind(t: string): "local" | "en" | null {
  const b = bareToken(t);
  if (!/^[A-Z]/.test(b)) return null;
  const lower = b.toLowerCase().replace(/\.$/, "");
  if (LOCAL_HEADS.has(lower)) return "local";
  if (EN_HEADS.has(lower)) return "en";
  return null;
}

/** Extract an institution name from a line, or null. Handles Universitas/Universiti/Institut/
 *  Politeknik/Sekolah Tinggi prefixes, "X University" suffixes, "College of Y", and ALL CAPS names. */
export function institutionOfLine(input: string): string | null {
  const line = input.slice(0, 600).replace(/\bSekolah[ ]+Tinggi\b/gi, (m) => (m === m.toUpperCase() ? "SEKOLAH_TINGGI" : "Sekolah_Tinggi"));
  if (SCHOOL_CASE_RE.test(line) && !INSTITUTION_HEAD_RE.test(line)) return null;
  const tokens = line.replace(/[|]/g, ",").split(/\s+/).filter(Boolean);

  const pushRight = (name: string[], from: number, allowEnChain: boolean): void => {
    let prevEnded = endsPhrase(tokens[from - 1] ?? "");
    for (let j = from; j < tokens.length && name.length < 7 && !prevEnded; j++) {
      const raw = tokens[j];
      const word = bareToken(raw);
      if (LINK_WORDS.has(word.toLowerCase())) {
        const next = tokens[j + 1];
        if (next && isNameToken(next)) {
          name.push(word);
          continue;
        }
        return;
      }
      if (allowEnChain && headKind(raw) === "en") {
        name.push(word);
        prevEnded = endsPhrase(raw);
        continue;
      }
      if (!isNameToken(raw)) return;
      name.push(word);
      prevEnded = endsPhrase(raw);
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const kind = headKind(tokens[i]);
    if (!kind) continue;
    const head = bareToken(tokens[i]);
    if (kind === "local") {
      const name = [head];
      pushRight(name, i + 1, false);
      if (name.length >= 2) return name.join(" ").replace(/_/g, " ").trim().slice(0, 80);
      continue;
    }
    // English head: "Seoul National University", "Wanagiri College of Engineering", "University of X".
    const left: string[] = [];
    for (let j = i - 1; j >= 0 && left.length < 4; j--) {
      const t = tokens[j];
      if (endsPhrase(t) || !isNameToken(t) || LEFT_EXCLUDED.has(bareToken(t).toLowerCase())) break;
      left.unshift(bareToken(t));
    }
    const name = [...left, head];
    if (!endsPhrase(tokens[i])) pushRight(name, i + 1, true);
    if (name.length >= 2) return name.join(" ").replace(/_/g, " ").trim().slice(0, 80);
  }
  return null;
}

const CANONICAL_UNIVERSITIES: ReadonlyArray<readonly [RegExp, string]> = [
  [/Institut\s+Teknologi\s+Sepuluh\s+Nopember/i, "Institut Teknologi Sepuluh Nopember (ITS)"],
  [/Institut\s+Teknologi\s+Bandung/i, "Institut Teknologi Bandung (ITB)"],
  [/Universitas\s+Gadjah\s+Mada/i, "Universitas Gadjah Mada (UGM)"],
  [/Universitas\s+Indonesia/i, "Universitas Indonesia (UI)"],
  [/Universitas\s+Airlangga/i, "Universitas Airlangga (UNAIR)"],
  [/Universitas\s+Brawijaya/i, "Universitas Brawijaya (UB)"],
];

function canonicalUniversity(name: string): string {
  for (const [re, canon] of CANONICAL_UNIVERSITIES) if (re.test(name)) return canon;
  return name;
}

const MAJOR_STOP_RE =
  /\s*(?:[,;|(]|\s[-–—]\s|\b(?:GPA|IPK|CGPA|Universit\w*|Institut\w*|Politeknik|Polytechnic|College|Sekolah|Akademi|Cum\s+Laude|Graduated|Lulus|Expected)\b|\b(?:19|20)\d{2}\b).*$/i;

function trimMajor(candidate: string): string | null {
  const cut = candidate.replace(MAJOR_STOP_RE, "").replace(/^(?:program\s+studi|prodi|jurusan|major(?:ing)?\s+in|bidang)\s+/i, "").trim();
  const clean = cut.replace(/[.:]+$/, "").trim();
  if (clean.length < 3 || clean.length > 60) return null;
  if (!/^[A-Za-z]/.test(clean)) return null;
  if (/^(?:degree|program|programme|studi|study|of|in)$/i.test(clean)) return null;
  if (LEVEL_S1_RE.test(clean) && clean.split(/\s+/).length <= 1) return null;
  return clean;
}

/** Major from a degree line: "Bachelor of Science in X", "S1 X", "Magister (S2) X", "Major: X". */
export function majorOfLine(input: string): string | null {
  const line = squash(input, 600);
  const labeled = line.match(/\b(?:major|jurusan|program\s+studi|prodi|field\s+of\s+study|bidang\s+studi|concentration|konsentrasi)\s*[:=-]\s*(.+)$/i);
  if (labeled) {
    const m = trimMajor(labeled[1]);
    if (m) return m;
  }
  // "Bachelor of Arts (Hons) English Literature", "Master of Science (S2) Agronomi", "BSc Informatics, 2019"
  const direct = line.match(
    /\b(?:Bachelor|Master)(?:'s)?\s+of\s+(?:Arts|Science|Engineering|Business|Technology|Education)\s*(?:\([^)]{1,20}\)\s*)+([A-Z][\p{L}&/ ]{2,50}?)(?=[,;|(]|\s[-–—]\s|\s\d|$)/u,
  ) ??
    line.match(/\b(?:BSc|MSc|BEng|MEng|B\.Sc|M\.Sc|B\.Eng|M\.Eng|BA|MA|B\.Econ|M\.Econ)\.?\s+(?!in\b|of\b)([A-Z][\p{L}&/ ]{2,50}?)(?=[,;|(]|\s[-–—]\s|\s\d|$)/u);
  if (direct) {
    const m = trimMajor(direct[1]);
    if (m) return m;
  }
  const english = line.match(
    /\b(?:bachelor|master|doctor(?:ate)?|b\.?\s?sc|m\.?\s?sc|b\.?\s?eng|m\.?\s?eng)(?:'?s)?(?:\s+degree)?(?:\s+of\s+(?:science|arts|engineering|business(?:\s+administration)?|technology|education|laws?|philosophy|applied\s+science|computer\s+science))?(?:\s*\([^)]{1,20}\))?\s+(?:in|of|:)\s+(.+)$/i,
  );
  if (english) {
    const m = trimMajor(english[1]);
    if (m) return m;
  }
  const id = line.match(
    /\b(?:S-?[123]|sarjana|magister|doktor|strata\s*[123])(?:\s*\(\s*S-?[123]\s*\))?\s*(?:[-–:]\s*|\s+)(?:program\s+studi\s+|prodi\s+)?(.+)$/i,
  );
  if (id) {
    const m = trimMajor(id[1]);
    if (m && !INSTITUTION_HEAD_RE.test(m.split(/\s+/)[0] ?? "")) return m;
  }
  const lead = line.match(/^([A-Za-z][A-Za-z\s&/]{2,50}?)\s*[-–|]\s*(?:IPK|GPA|CGPA)\b/i);
  if (lead) {
    const m = trimMajor(lead[1]);
    if (m && !degreeLevelOfLine(m) && !institutionOfLine(m)) return m;
  }
  return null;
}

export interface EducationEntry {
  level: DegreeLevel | null;
  school: boolean;
  institution: string | null;
  major: string | null;
  gpa: GpaReading | null;
  ongoing: boolean;
  lines: string[];
}

function newEntry(school = false): EducationEntry {
  return { level: null, school, institution: null, major: null, gpa: null, ongoing: false, lines: [] };
}

/** Parse education lines (already cleaned) into entries. */
export function parseEducationEntries(lines: readonly string[]): EducationEntry[] {
  const entries: EducationEntry[] = [];
  let cur: EducationEntry | null = null;
  const ensure = (): EducationEntry => {
    if (!cur) {
      cur = newEntry();
      entries.push(cur);
    }
    return cur;
  };

  for (const line of lines) {
    if (!line) continue;
    const isSchool = SCHOOL_RE.test(line) && degreeLevelOfLine(line) === null && !INSTITUTION_HEAD_RE.test(line);
    const level = isSchool ? null : degreeLevelOfLine(line);
    const inst = isSchool ? null : institutionOfLine(line);

    if (isSchool) {
      if (!cur || !cur.school) {
        cur = newEntry(true);
        entries.push(cur);
      }
    } else if (level || inst) {
      const startsNew =
        !cur ||
        cur.school ||
        (level !== null && cur.level !== null && level !== cur.level) ||
        (level !== null && cur.level !== null && cur.institution !== null && inst !== null && inst !== cur.institution) ||
        (level === null && inst !== null && cur.institution !== null && inst !== cur.institution) ||
        (level !== null && cur.level === level && cur.gpa !== null);
      if (startsNew) {
        cur = newEntry();
        entries.push(cur);
      }
    }

    const entry = ensure();
    entry.lines.push(line);
    if (level && !entry.level) entry.level = level;
    if (inst && !entry.institution) entry.institution = inst;
    if (/\b(?:present|sekarang|saat\s+ini|expected|diharapkan|ongoing|in\s+progress|current(?:ly)?)\b/i.test(line)) {
      entry.ongoing = true;
    }

    if (!entry.major && !isSchool) {
      const major = majorOfLine(line);
      if (major) entry.major = major;
    }

    if (!entry.gpa && !isGpaDistractorLine(line)) {
      const reading = parseGpaToken(line) ?? parseUnlabeledGpaOver4(line);
      if (reading) entry.gpa = reading;
    }
  }
  return entries;
}

export interface EducationResult {
  readonly entries: readonly EducationEntry[];
  readonly best: EducationEntry | null;
  readonly degreeLevel: DegreeLevel | null;
  readonly university: string | null;
  readonly major: string | null;
  /** GPA of the highest degree that states one (native scale preserved). */
  readonly gpaReading: GpaReading | null;
  /** 4.0-scale GPA string, only when the native scale is /4. */
  readonly gpa: string | null;
}

const NON_EDU_SECTIONS: ReadonlySet<SectionKind> = new Set([
  "objective",
  "language",
  "work",
  "awards",
  "skills",
  "references",
  "summary",
  "projects",
  "personal",
]);

/** Highest degree first; ties keep document order. */
function rankedEntries(entries: readonly EducationEntry[]): EducationEntry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => !e.school)
    .sort((a, b) => {
      const ra = a.e.level ? LEVEL_RANK[a.e.level] : 0;
      const rb = b.e.level ? LEVEL_RANK[b.e.level] : 0;
      return rb - ra || a.i - b.i;
    })
    .map(({ e }) => e);
}

export function extractEducation(rawText: string): EducationResult {
  const sections = splitSections(normalizeCvText(rawText));
  let eduLines = sections.filter((s) => s.kind === "education").flatMap((s) => s.lines);
  const fromFallback = eduLines.length === 0;
  if (fromFallback) {
    // No recognised heading: use everything that is not clearly another section.
    eduLines = sections.filter((s) => !NON_EDU_SECTIONS.has(s.kind)).flatMap((s) => s.lines);
  }
  const entries = parseEducationEntries(eduLines);
  if (fromFallback) {
    // Without an Education heading a bare "Master"/"Doctor" word ("Scrum Master") is not a degree:
    // keep a level only when the same entry names an institution or a GPA.
    for (const e of entries) {
      if (!e.institution && !e.gpa) e.level = null;
    }
  }
  const ranked = rankedEntries(entries);
  const withLevel = ranked.filter((e) => e.level);
  const best = withLevel[0] ?? ranked.find((e) => e.institution) ?? null;

  // No level cue means unknown (the user is asked); never default to S1.
  const degreeLevel: DegreeLevel | null = best?.level ?? null;

  const instSource = best?.institution
    ? best
    : ranked.find((e) => e.institution) ?? null;
  const university = instSource?.institution ? canonicalUniversity(instSource.institution) : null;

  let major = best?.major ?? null;
  if (!major) major = ranked.find((e) => e.major)?.major ?? null;

  let gpaEntry: GpaReading | null = null;
  for (const e of ranked) {
    if (e.gpa) {
      gpaEntry = e.gpa;
      break;
    }
  }
  if (!gpaEntry) {
    // Fallback: labeled GPA anywhere outside summary/work/awards/references/objective.
    const pool = sections
      .filter((s) => s.kind === "header" || s.kind === "personal" || s.kind === "other" || s.kind === "education")
      .flatMap((s) => s.lines);
    for (const line of pool) {
      if (isGpaDistractorLine(line)) continue;
      const r = parseGpaToken(line);
      if (r) {
        gpaEntry = r;
        break;
      }
    }
  }
  if (!gpaEntry) {
    // Stand-alone "3.85/4.00" line (no label) that sits next to an institution or degree line,
    // wherever the converter put it (education entries are sometimes filed under another heading).
    for (const s of sections) {
      if (s.kind === "summary" || s.kind === "references" || s.kind === "objective" || s.kind === "skills" || s.kind === "awards") continue;
      for (let i = 0; i < s.lines.length; i++) {
        const standalone = STANDALONE_OVER4_RE.exec(s.lines[i]);
        if (!standalone) continue;
        const near = s.lines.slice(Math.max(0, i - 4), i + 5).filter((_, k, a) => a[k] !== s.lines[i]);
        const academic = near.some(
          (l) =>
            institutionOfLine(l) !== null ||
            degreeLevelOfLine(l) !== null ||
            // a "2020 - 2024" style period line directly around a bare n/4 value
            /^(?:\w+ )?(?:19|20)\d{2}[ ]?[-–—][ ]?(?:(?:19|20)\d{2}|\w+)\b/.test(l),
        );
        if (!academic || near.some((l) => isGpaDistractorLine(l))) continue;
        const r = buildGpaReading(s.lines[i], standalone[1], standalone[2], false);
        if (r) {
          gpaEntry = r;
          break;
        }
      }
      if (gpaEntry) break;
    }
  }

  return {
    entries,
    best,
    degreeLevel,
    university,
    major,
    gpaReading: gpaEntry,
    gpa: gpaEntry?.normalized4 ?? null,
  };
}

// ---------------------------------------------------------------------------
// English tests
// ---------------------------------------------------------------------------

export type EnglishTestName = "IELTS" | "TOEFL iBT" | "TOEFL ITP" | "PTE Academic" | "Duolingo";

export interface EnglishTestReading {
  readonly test: EnglishTestName;
  readonly score: number;
  /** Native scale, e.g. "0-9", "0-120", "1-6", "310-677", "10-90", "10-160". */
  readonly scale: string;
  readonly display: string;
  readonly index: number;
}

const UNIT_AFTER_RE =
  /^\s*(?:weeks?|wks?|minggu|days?|hari|months?|bulan|hours?|jam|sessions?|sesi|pertemuan|classes|class|kelas|times?|x\b|kali|courses?|kursus|years?|tahun)/i;
const PREP_BEFORE_RE =
  /\b(?:prep(?:aration)?|persiapan|course|kursus|class|kelas|training|pelatihan|bimbel|workshop|tutor(?:ing)?|target(?:ing)?|aim(?:ing)?|plan(?:ning|ned)?|will\s+take|akan|rencana|schedul\w*|book(?:ed|ing)?|register(?:ed)?|expected|hope|belum|requir\w*|seeking|minimum|min\.?|at\s+least|needed?|eligib\w+|syarat|persyaratan)\b/i;
const NOT_TAKEN_AFTER_RE =
  /\b(?:or\s+(?:equivalent|above|higher|better|more)|equivalent|and\s+above|no\s+test|not\s+(?:yet\s+)?taken|not\s+yet|belum|planned|scheduled|dijadwalkan|preparation|persiapan|prep\b|course|kursus)\b/i;

function windowAround(text: string, start: number, end: number): { before: string; after: string } {
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const before = text.slice(lineStart, start);
  const after = text.slice(end, end + 70).replace(/\n/g, " ");
  return { before, after };
}

function bandOk(s: string, min: number, max: number, step: number): number | null {
  const n = toNumber(s);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  if (Math.abs(n / step - Math.round(n / step)) > 1e-9) return null;
  return n;
}

// Bounded filler: no adjacent unbounded quantifiers (ReDoS-safe), at most 3 words and short gaps.
const FILLER =
  "[ \\t]{0,3}(?:(?:overall|band|score|skor|result|hasil|total|proficiency|test|academic|general|training|ukvi|of)\\b[ \\t]{0,3}){0,5}(?:[:=,\\-–—]|is|adalah)?[ \\t]{0,3}(?:(?:overall|band|score|skor)\\b[ \\t]{0,3})?";

const MAX_PARSE_CHARS = 60_000;

/** Collapse space runs and cap length so every regex below sees bounded input. */
function squash(text: string, max = MAX_PARSE_CHARS): string {
  return text.slice(0, max * 2).replace(/[ \t ]{2,}/g, " ").slice(0, max);
}

/** Parse every recognisable English test result in `text`, validated per-test. */
export function parseEnglishTests(input: string): EnglishTestReading[] {
  const text = squash(input);
  const found: EnglishTestReading[] = [];
  const push = (r: EnglishTestReading) => found.push(r);

  const check = (m: RegExpExecArray, numStart: number, numLen: number): boolean => {
    const { before, after } = windowAround(text, m.index, numStart + numLen);
    if (UNIT_AFTER_RE.test(text.slice(numStart + numLen, numStart + numLen + 20))) return false;
    if (PREP_BEFORE_RE.test(before)) return false;
    if (NOT_TAKEN_AFTER_RE.test(after.slice(0, 40)) && !/[()]/.test(after.slice(0, 3))) return false;
    return true;
  };

  // IELTS
  const ieltsRe = new RegExp(`\\bIELTS\\b${FILLER}(\\d(?:[.,][05])?)(?![\\d.,]*\\d)`, "gi");
  for (const m of text.matchAll(ieltsRe)) {
    const num = m[1];
    const numStart = (m.index ?? 0) + m[0].length - num.length;
    if (!check(m as RegExpExecArray, numStart, num.length)) continue;
    const band = bandOk(num, 1, 9, 0.5);
    if (band === null) continue;
    push({ test: "IELTS", score: band, scale: "0-9", display: `IELTS ${band.toFixed(1).replace(/\.0$/, ".0")}`, index: m.index ?? 0 });
  }

  // TOEFL
  const toeflRe = new RegExp(
    `\\bTOEFL(?:[ \\t]{0,2}[-_]?[ \\t]{0,2}(iBT|ITP|PBT|CBT|Essentials))?\\b${FILLER}(?:(iBT|ITP)[ \\t]{0,3})?(\\d{1,3}(?:[.,]\\d)?)(?:[ \\t]{0,3}\\/[ \\t]{0,3}(120|677|6))?(?![\\d])`,
    "gi",
  );
  for (const m of text.matchAll(toeflRe)) {
    const kind = (m[1] ?? m[2] ?? "").toLowerCase();
    const num = m[3];
    const numStart = (m.index ?? 0) + m[0].length - num.length - (m[4] ? m[4].length + 1 : 0);
    if (!check(m as RegExpExecArray, numStart, num.length)) continue;
    const n = toNumber(num);
    if (!Number.isFinite(n)) continue;
    const isItp = kind === "itp" || kind === "pbt";
    if (isItp || (kind === "" && n >= 310 && n <= 677)) {
      if (n < 310 || n > 677 || !Number.isInteger(n)) continue;
      push({ test: "TOEFL ITP", score: n, scale: "310-677", display: `TOEFL ITP ${n}`, index: m.index ?? 0 });
      continue;
    }
    if (kind === "cbt" || kind === "essentials") continue;
    // iBT: legacy 0-120 or new 1-6 scale (since 2026-01-21), written natively.
    if (Number.isInteger(n) && n >= 10 && n <= 120) {
      push({ test: "TOEFL iBT", score: n, scale: "0-120", display: `TOEFL iBT ${n}`, index: m.index ?? 0 });
    } else if (n >= 1 && n <= 6 && Math.abs(n * 2 - Math.round(n * 2)) < 1e-9 && (kind === "ibt" || m[4] === "6" || /\./.test(num))) {
      push({ test: "TOEFL iBT", score: n, scale: "1-6", display: `TOEFL iBT ${n.toFixed(1)}`, index: m.index ?? 0 });
    }
  }

  // PTE Academic (case-sensitive acronym to avoid prose matches)
  const pteRe = new RegExp(`\\bPTE(?:\\s+Academic)?\\b${FILLER}(\\d{2})(?![\\d.,]*\\d)`, "g");
  for (const m of text.matchAll(pteRe)) {
    const num = m[1];
    const numStart = (m.index ?? 0) + m[0].length - num.length;
    if (!check(m as RegExpExecArray, numStart, num.length)) continue;
    const n = Number(num);
    if (n < 10 || n > 90) continue;
    push({ test: "PTE Academic", score: n, scale: "10-90", display: `PTE Academic ${n}`, index: m.index ?? 0 });
  }

  // Duolingo English Test
  const duoRe = new RegExp(`\\b(?:Duolingo(?:\\s+English)?(?:\\s+Test)?|DET)\\b${FILLER}(\\d{2,3})(?![\\d.,]*\\d)`, "gi");
  for (const m of text.matchAll(duoRe)) {
    if (/^det$/i.test(m[0].slice(0, 3)) && !/^DET\b/.test(m[0])) continue;
    const num = m[1];
    const numStart = (m.index ?? 0) + m[0].length - num.length;
    if (!check(m as RegExpExecArray, numStart, num.length)) continue;
    const n = Number(num);
    if (n < 10 || n > 160) continue;
    push({ test: "Duolingo", score: n, scale: "10-160", display: `Duolingo ${n}`, index: m.index ?? 0 });
  }

  return found.sort((a, b) => a.index - b.index);
}

/** Pick the first English test result, preferring the language/certification section. */
export function extractEnglishScore(rawText: string): EnglishTestReading | null {
  const normalized = normalizeCvText(rawText);
  const sections = splitSections(normalized);
  const preferred = sections
    .filter((s) => s.kind === "language")
    .map((s) => s.lines.join("\n"))
    .join("\n");
  if (preferred) {
    const r = parseEnglishTests(preferred)[0];
    if (r) return r;
  }
  const rest = sections
    .filter((s) => s.kind !== "references" && s.kind !== "objective")
    .map((s) => s.lines.join("\n"))
    .join("\n");
  return parseEnglishTests(rest)[0] ?? null;
}

/**
 * English score from free text or a follow-up answer. With `allowFreeformAnswer` bare bands,
 * "not taken" phrases and short free text are accepted (user typed it on purpose).
 */
export function parseEnglishScore(
  text: string,
  allowFreeformAnswer = false,
  lang: "en" | "id" = "en",
): string | null {
  const clean = text.trim();
  if (!clean) return null;
  const detected = parseEnglishTests(clean)[0];
  if (detected) return detected.display;

  if (allowFreeformAnswer) {
    if (/\b(?:belum|not\s+taken|none|no|tidak|menyusul|skip|n\/a)\b/i.test(clean)) {
      return lang === "id" ? "Belum tes" : "Not taken yet";
    }
    const bareBand = clean.match(/^\s*([4-9](?:\.[05])?)\s*$/);
    if (bareBand) return `IELTS ${bareBand[1]}`;
    const bareToefl = clean.match(/^\s*(1[01]\d|[6-9]\d|120|[456]\d{2})\s*$/);
    if (bareToefl) {
      const n = Number(bareToefl[1]);
      return n > 120 ? `TOEFL ITP ${n}` : `TOEFL iBT ${n}`;
    }
    if (clean.length >= 2) return clean.slice(0, 40);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Citizenship
// ---------------------------------------------------------------------------

export interface CitizenshipReading {
  readonly value: "ID" | "OTHER";
  readonly evidence: string;
}

// Label must start the line and be followed by an explicit separator ("Citizenship: X"), so prose such
// as "strong sense of citizenship and teamwork" never matches.
const CITIZENSHIP_LABEL_RE =
  /^(?:nationality|citizenship|kewarganegaraan|warga[ ]negara|kebangsaan|status[ ]kewarganegaraan)[ \t]{0,3}[:=\-–—][ \t]{0,3}(.{1,40})$/i;
const CITIZENSHIP_LABEL_ONLY_RE = /^(?:nationality|citizenship|citizen[ ]of|kewarganegaraan|warga[ ]negara|kebangsaan)[ ]?[:=-]?$/i;
const CITIZEN_OF_RE = /^citizen[ ]of[ ]([A-Z][\p{L}'-]+(?: [A-Z][\p{L}'-]+)?)\b/u;

function classifyNationalityValue(value: string): "ID" | "OTHER" | null {
  const v = value.replace(/[.;,|]+$/, "").trim();
  if (!v) return null;
  if (/\b(?:indonesia(?:n)?|wni)\b/i.test(v) || /^ID$/.test(v)) return "ID";
  if (/^OTHER$/.test(v)) return "OTHER";
  if (/^\(?\s*(?:n\/a|none|-|tidak\s+ada)\s*\)?$/i.test(v)) return null;
  if (/\b(?:wna|foreign(?:er)?|asing)\b/i.test(v)) return "OTHER";
  // A nationality or country name: one or two capitalised words.
  if (/^[A-Z][\p{L}'-]{2,24}(?: [A-Z][\p{L}'-]{2,24})?$/u.test(v)) return "OTHER";
  return null;
}

/** Citizenship only from an explicit nationality/citizenship cue. Never inferred from city or university. */
export function detectCitizenship(rawText: string): CitizenshipReading | null {
  const lines = normalizeCvText(rawText).split("\n").map(cleanLine).filter(Boolean);
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    // Label alone on a line (table cell), value on the next line.
    if (CITIZENSHIP_LABEL_ONLY_RE.test(line) && lines[idx + 1]) {
      const value = classifyNationalityValue(lines[idx + 1]);
      if (value) return { value, evidence: `${line}: ${lines[idx + 1]}` };
    }
    const m = line.match(CITIZENSHIP_LABEL_RE);
    if (m) {
      const value = classifyNationalityValue(m[1]);
      if (value) return { value, evidence: line };
    }
    const co = line.match(CITIZEN_OF_RE);
    if (co) {
      const value = classifyNationalityValue(co[1]);
      if (value) return { value, evidence: line };
    }
    if (/\b(?:warga\s+negara\s+indonesia|indonesian\s+(?:citizen|national)|citizen\s+of\s+indonesia|status\s*:\s*wni)\b/i.test(line)) {
      return { value: "ID", evidence: line };
    }
    if (/^WNI$/i.test(line)) return { value: "ID", evidence: line };
    // "I hold Indonesian citizenship", "holder of an Indonesian passport"
    if (/\b(?:i\s+(?:hold|have|am)|holder\s+of|memegang|pemegang)\b[^.]{0,30}\bindonesian\s+(?:citizenship|nationality|passport)\b/i.test(line)) {
      return { value: "ID", evidence: line };
    }
  }
  return null;
}

export function parseCitizenshipAnswer(text: string): "ID" | "OTHER" | null {
  const clean = text.trim();
  if (!clean) return null;
  const upper = clean.toUpperCase();
  if (upper === "ID" || /\b(?:indonesia|indonesian|wni|warga\s+negara\s+indonesia)\b/i.test(clean)) return "ID";
  if (upper === "OTHER" || clean.length >= 2) return "OTHER";
  return null;
}

// ---------------------------------------------------------------------------
// Study objective (destination, target degree, start year)
// ---------------------------------------------------------------------------

export function parseDestinationCode(text: string): string | null {
  const clean = text.trim().slice(0, 400);
  if (!clean) return null;

  const upper = clean.toUpperCase();
  if (["GB", "US", "AU", "JP", "DE", "NZ", "HU", "TR", "EU", "KR", "ID", "ANY"].includes(upper)) {
    return upper;
  }
  if (
    /\b(?:uk|u\.k\.|united\s+kingdom|inggris|britain|great\s+britain|england|scotland|wales|london|oxford|cambridge|chevening|gates\s+cambridge)\b/i.test(clean)
  ) {
    return "GB";
  }
  if (
    /\b(?:usa|u\.s\.a\.|united\s+states|amerika|america|fulbright|harvard|stanford|mit)\b/i.test(clean) ||
    /\b(?:US|U\.S\.)(?![\w])/.test(clean)
  ) {
    return "US";
  }
  if (/\b(?:australia|aussie|aas|melbourne|sydney|monash|canberra)\b/i.test(clean)) return "AU";
  if (/\b(?:japan|jepang|mext|tokyo|kyoto|osaka|tohoku)\b/i.test(clean)) return "JP";
  if (/\b(?:germany|jerman|daad|munich|berlin|aachen|heidelberg)\b/i.test(clean)) return "DE";
  if (/\b(?:new\s+zealand|selandia\s+baru|manaaki|auckland|wellington)\b/i.test(clean)) return "NZ";
  if (/\b(?:hungary|hungaria|hongaria|stipendium\s+hungaricum|budapest)\b/i.test(clean)) return "HU";
  if (/\b(?:turkey|turki|türkiye|turkiye|burslari|ankara|istanbul)\b/i.test(clean)) return "TR";
  if (/\b(?:south\s+korea|korea|korsel|gks|kgsp|seoul|kaist|yonsei)\b/i.test(clean)) return "KR";
  if (
    /\b(?:europe|eropa|erasmus|netherlands|belanda|france|prancis|sweden|swedia|italy|italia|switzerland|swiss|belgium|belgia|denmark|denmark|finland|finlandia|norway|norwegia|spain|spanyol|austria|ireland|irlandia|poland|polandia|czech|portugal)\b/i.test(clean)
  ) {
    return "EU";
  }
  if (
    /\b(?:anywhere|any\s+country|flexible|bebas|mana\s+saja|dimana\s+saja|fleksibel|belum\s+pasti)\b/i.test(clean)
  ) {
    return "ANY";
  }
  if (/\b(?:indonesia|dalam\s+negeri|domestik)\b/i.test(clean)) return "ID";
  return null;
}

export function parseTargetDegree(text: string): "Master" | "PhD" | null {
  const clean = text.trim();
  if (!clean) return null;
  if (/\b(?:ph\.?\s?d|s-?3|doktor|doctoral|doctorate|strata\s*3)\b/i.test(clean)) return "PhD";
  if (
    /\b(?:master(?:'?s)?|masters|m\.?sc|m\.a\.|m\.?eng|mba|s-?2|magister|postgraduate|pascasarjana|strata\s*2)\b/i.test(clean)
  ) {
    return "Master";
  }
  return null;
}

export function parseStartYear(text: string): 2027 | 2028 | 2029 | null {
  const m = text.match(/\b(2027|2028|2029)\b/);
  if (!m) return null;
  const yr = Number(m[1]);
  return yr === 2027 || yr === 2028 || yr === 2029 ? yr : null;
}

const OBJECTIVE_LABEL_RE =
  /^(?:study\s+(?:objective|plan|goals?)|target(?:\s+study)?|applying\s+for|tujuan(?:\s+(?:studi|karier|karir|kuliah|belajar))?|rencana(?:\s+studi)?|career\s+(?:goals?|objectives?|plans?)|objectives?|goals?|motivation|motivasi|aspirasi|planned\s+study|future\s+plans?)\s*[:=\-–—]\s*/i;
const INTENT_RE =
  /\b(?:objective|target(?:ing)?|apply(?:ing)?|application|aim(?:s|ing)?|aspir(?:e|es|ing|ation|ations)|goal|plan(?:s|ning)?|pursu(?:e|ing)|intend(?:s)?|want|wish|seek(?:ing)?|continu(?:e|ing)|tujuan|rencana|melanjutkan|lanjut|ingin|berencana|bercita|menempuh|mendaftar|kuliah|studi\s+lanjut|study\s+(?:in|at|abroad)|intake|rencana)\b/i;

export interface StudyObjective {
  readonly destination: string | null;
  readonly degree: "Master" | "PhD" | null;
  readonly startYear: 2027 | 2028 | 2029 | null;
  readonly evidence: string | null;
}

/** Find the study objective anywhere in the CV (bullets, indentation, free-form goal sentences). */
export function extractStudyObjective(rawText: string): StudyObjective {
  const sections = splitSections(normalizeCvText(rawText));
  const candidates: string[] = [];
  for (const s of sections) {
    if (s.kind === "references" || s.kind === "work" || s.kind === "awards" || s.kind === "skills") continue;
    for (const line of s.lines) {
      if (s.kind === "objective") {
        candidates.push(line);
        continue;
      }
      if (!INTENT_RE.test(line)) continue;
      const hasDegree = parseTargetDegree(line) !== null;
      const hasPlace = parseDestinationCode(line) !== null;
      if (hasDegree || hasPlace) candidates.push(line);
    }
  }
  const parsed = candidates.map((line) => {
    const body = line.replace(OBJECTIVE_LABEL_RE, "");
    return {
      line,
      destination: parseDestinationCode(body),
      degree: parseTargetDegree(body),
      startYear: parseStartYear(body),
    };
  });
  const score = (p: (typeof parsed)[number]) =>
    (p.destination ? 1 : 0) + (p.degree ? 1 : 0) + (p.startYear ? 1 : 0);
  const best = [...parsed].sort((a, b) => score(b) - score(a))[0];
  if (!best || score(best) === 0) return { destination: null, degree: null, startYear: null, evidence: null };
  return {
    destination: best.destination ?? parsed.find((p) => p.destination)?.destination ?? null,
    degree: best.degree ?? parsed.find((p) => p.degree)?.degree ?? null,
    startYear: best.startYear ?? parsed.find((p) => p.startYear)?.startYear ?? null,
    evidence: best.line,
  };
}
