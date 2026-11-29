import type { Dossier, DossierTest } from "@/lib/data/schemas";
import type { ExaminerOutput, ExaminerSectionMatch } from "./types";
import {
  detectCitizenship,
  extractEducation,
  extractEnglishScore,
  type EnglishTestReading,
} from "./cv-normalizers";

export interface CvPrefillResult {
  readonly patch: Partial<Dossier>;
  readonly summaryLines: readonly string[];
  readonly detected: {
    readonly gpa?: { value: string; scale: "4.0" };
    readonly degreeLevel?: "S1" | "S2" | "S3";
    readonly degreeCompletedOn?: string;
    readonly tests: readonly DossierTest[];
    readonly workYears?: number;
    readonly hasUnconditionalLoA?: boolean;
    readonly studyLocation?: "overseas" | "domestic";
  };
}

export type PdfExtractResult =
  | {
      readonly ok: true;
      readonly text: string;
      readonly wordCount: number;
      readonly pageCount: number;
      readonly prefill: CvPrefillResult;
    }
  | {
      readonly ok: false;
      readonly reason: "NO_TEXT";
      readonly message: "No text found. Paste it here.";
    };

function decodePdfLiteralString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[++i];
    if (next === undefined) break;
    if (next === "n") out += "\n";
    else if (next === "r") out += "\r";
    else if (next === "t") out += "\t";
    else if (next === "b" || next === "f") out += " ";
    else if (next >= "0" && next <= "7") {
      let oct = next;
      if (raw[i + 1] && raw[i + 1] >= "0" && raw[i + 1] <= "7") oct += raw[++i];
      if (raw[i + 1] && raw[i + 1] >= "0" && raw[i + 1] <= "7") oct += raw[++i];
      const code = parseInt(oct, 8);
      if (code >= 32 && code <= 126) out += String.fromCharCode(code);
      else out += " ";
    } else {
      out += next;
    }
  }
  return out;
}

function decodePdfHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length === 0) return "";
  // UTF-16BE BOM check
  if (clean.toUpperCase().startsWith("FEFF")) {
    let out = "";
    for (let i = 4; i + 3 < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (!Number.isNaN(code) && code >= 32) {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (!Number.isNaN(code) && code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    } else if (code === 10 || code === 13) {
      out += "\n";
    }
  }
  return out;
}

function extractTextTokensFromPdfChunk(chunk: string): string[] {
  const tokens: string[] = [];

  // Extract literal strings (...) inside text blocks or Tj/TJ operators
  const literalRe = /\((?:\\.|[^\\()])+\)/g;
  let match: RegExpExecArray | null;
  while ((match = literalRe.exec(chunk)) !== null) {
    const inner = match[0].slice(1, -1);
    const decoded = decodePdfLiteralString(inner).trim();
    // Filter out binary/font metadata noise
    if (decoded.length > 0 && /[A-Za-z0-9]/.test(decoded) && !/^(Identity-H|Adobe|WinAnsiEncoding)$/.test(decoded)) {
      tokens.push(decoded);
    }
  }

  // Extract hex strings <...> followed by Tj or inside TJ arrays
  const hexTjRe = /<([0-9A-Fa-f\s]{4,})>\s*(?:Tj|')/g;
  while ((match = hexTjRe.exec(chunk)) !== null) {
    const decoded = decodePdfHexString(match[1]).trim();
    if (decoded.length > 0 && /[A-Za-z0-9]/.test(decoded)) {
      tokens.push(decoded);
    }
  }

  return tokens;
}

async function tryInflateStream(bytes: Uint8Array): Promise<string | null> {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const ds = new DecompressionStream("deflate");
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy]).stream().pipeThrough(ds);
    const buf = await new Response(stream).arrayBuffer();
    return new TextDecoder("latin1").decode(buf);
  } catch {
    return null;
  }
}

async function toUint8Array(
  input: ArrayBuffer | Uint8Array | Blob | string,
): Promise<Uint8Array> {
  if (typeof input === "string") {
    return new TextEncoder().encode(input);
  }
  if (input instanceof Uint8Array) {
    return input;
  }
  if (input instanceof ArrayBuffer) {
    return new Uint8Array(input);
  }
  const ab = await input.arrayBuffer();
  return new Uint8Array(ab);
}

export function countWords(text: string): number {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w));
  return words.length;
}

/**
 * In-browser PDF & plain-text extractor (`my critic.md` §c Screen 3 & §f5).
 * - Checks for `%PDF` header; extracts text from literal/hex strings and deflate streams.
 * - Returns `{ ok: false, reason: "NO_TEXT", message: "No text found. Paste it here." }`
 *   when a scanned PDF or empty document yields 0 words.
 * - Never writes to `localStorage`, `sessionStorage`, or URL.
 */
export async function extractCvText(
  input: ArrayBuffer | Uint8Array | Blob | string,
): Promise<PdfExtractResult> {
  const bytes = await toUint8Array(input);
  if (bytes.byteLength === 0) {
    return {
      ok: false,
      reason: "NO_TEXT",
      message: "No text found. Paste it here.",
    };
  }

  const latin1 = new TextDecoder("latin1").decode(bytes);
  const isPdf = latin1.startsWith("%PDF");

  if (!isPdf) {
    const utf8Text =
      typeof input === "string" ? input : new TextDecoder("utf-8").decode(bytes);
    const cleaned = utf8Text.replace(/\s+/g, " ").trim();
    const wordCount = countWords(cleaned);
    if (wordCount === 0) {
      return {
        ok: false,
        reason: "NO_TEXT",
        message: "No text found. Paste it here.",
      };
    }
    const pageCount = Math.max(1, Math.ceil(wordCount / 400));
    return {
      ok: true,
      text: utf8Text.trim(),
      wordCount,
      pageCount,
      prefill: parseCvPrefill(utf8Text),
    };
  }

  // Count PDF pages from `/Type /Page` (not `/Type /Pages`)
  const pageMatches = latin1.match(/\/Type\s*\/Page\b(?!s)/g);
  const pageCount = Math.max(1, pageMatches ? pageMatches.length : 1);

  const collectedTokens: string[] = [];

  // 1. Collect uncompressed text tokens inside BT ... ET blocks or whole body
  const btBlocks = latin1.match(/BT[\s\S]*?ET/g);
  if (btBlocks && btBlocks.length > 0) {
    for (const block of btBlocks) {
      collectedTokens.push(...extractTextTokensFromPdfChunk(block));
    }
  } else {
    collectedTokens.push(...extractTextTokensFromPdfChunk(latin1));
  }

  // 2. Also inspect compressed streams (`<< ... /FlateDecode ... >> stream ... endstream`)
  const streamRe = /\/FlateDecode[\s\S]{0,200}?stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let streamMatch: RegExpExecArray | null;
  let streamCount = 0;
  while ((streamMatch = streamRe.exec(latin1)) !== null && streamCount < 24) {
    streamCount++;
    const rawStream = streamMatch[1];
    const streamBytes = new Uint8Array(rawStream.length);
    for (let i = 0; i < rawStream.length; i++) {
      streamBytes[i] = rawStream.charCodeAt(i) & 0xff;
    }
    const inflated = await tryInflateStream(streamBytes);
    if (inflated) {
      const innerBt = inflated.match(/BT[\s\S]*?ET/g);
      if (innerBt && innerBt.length > 0) {
        for (const b of innerBt) {
          collectedTokens.push(...extractTextTokensFromPdfChunk(b));
        }
      } else {
        collectedTokens.push(...extractTextTokensFromPdfChunk(inflated));
      }
    }
  }

  const text = collectedTokens.join(" ").replace(/\s+/g, " ").trim();
  const wordCount = countWords(text);

  if (wordCount === 0) {
    return {
      ok: false,
      reason: "NO_TEXT",
      message: "No text found. Paste it here.",
    };
  }

  return {
    ok: true,
    text,
    wordCount,
    pageCount,
    prefill: parseCvPrefill(text),
  };
}

function stripAppendedEnrichmentLines(raw: string): string {
  return raw
    .split(/\r?\n/)
    .filter(
      (line) =>
        !/^\s*(?:Study\s+Objective\s*:\s*Applying\s+for|Citizenship\s*:|Date\s+of\s+Birth\s*:)/i.test(
          line,
        ),
    )
    .join("\n");
}

function extractSectionSlice(
  rawText: string,
  startHeadingRe: RegExp,
  stopHeadingRe: RegExp,
  fallbackChars = 900,
): string {
  const startIdx = rawText.search(startHeadingRe);
  if (startIdx === -1) {
    return rawText.slice(0, fallbackChars);
  }
  const tail = rawText.slice(startIdx);
  const nextIdx = tail.slice(24).search(stopHeadingRe);
  if (nextIdx === -1) {
    return tail.slice(0, 1400);
  }
  return tail.slice(0, nextIdx + 24);
}

/**
 * Deterministic CV prefill extractor (`my critic.md` §c Screen 3).
 * Detects GPA on 4.0 scale, IELTS/TOEFL scores, highest completed degree, and work years.
 * Every prefilled row is tagged `"From your CV. Check it."`.
 */
export function parseCvPrefill(cvText: string): CvPrefillResult {
  const rawBody = stripAppendedEnrichmentLines(cvText);
  const clean = rawBody.replace(/\s+/g, " ").trim();
  if (!clean) {
    return {
      patch: {},
      summaryLines: [],
      detected: { tests: [] },
    };
  }

  const summaryLines: string[] = [];
  let gpa: { value: string; scale: "4.0" } | undefined;
  let degreeCompletedOn: string | undefined;
  const tests: DossierTest[] = [];
  let workYears: number | undefined;
  let hasUnconditionalLoA: boolean | undefined;
  let studyLocation: "overseas" | "domestic" | undefined;

  // 1. GPA and degree level come from the section-aware normalizers (same path as cv-analyze).
  // Only a /4 GPA is used (other scales are never converted); no degree cue means unknown.
  const education = extractEducation(rawBody);
  const degreeLevel: "S1" | "S2" | "S3" | undefined = education.degreeLevel ?? undefined;
  if (education.gpa) {
    gpa = { value: education.gpa, scale: "4.0" };
    summaryLines.push(`GPA ${gpa.value}/4.0: From your CV. Check it.`);
  }

  // 2. Detect highest completed/current degree strictly from the Education block
  // (avoids matching "Shortcourse S2 Petrokimia" in work experience or "Applying for PhD" in objectives)
  const eduSectionRaw = extractSectionSlice(
    rawBody,
    /\b(?:PENDIDIKAN|EDUCATION(?:\s+LEVEL)?|ACADEMIC\s+BACKGROUND)\b/i,
    /\n\s*(?:PENGALAMAN\s+KERJA|WORK\s+EXPERIENCE|EXPERIENCE|PENGALAMAN\s+ORGANISASI|ORGANISATIONAL\s+EXPERIENCE|PENGHARGAAN|AWARDS|PROYEK|PROJECTS|KEAHLIAN|SKILLS)\b/i,
    900,
  );
  const eduClean = eduSectionRaw
    .replace(/shortcourse\s+s[23]/gi, "")
    .replace(/applying\s+for\s+(?:a\s+)?(?:master|phd|doctoral|s2|s3)/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (degreeLevel) {
    summaryLines.push(`Degree ${degreeLevel}: From your CV. Check it.`);
  }

  const gradExplicitMatch =
    eduClean.match(
      /\b(?:graduated|graduation(?:\s+year)?|class\s+of|lulus(?:an)?(?:\s+tahun)?|completed(?:\s+in)?|degree\s+completed)\s*[:=-]?\s*(199\d|20[0-2]\d)\b/i,
    ) ??
    eduClean.match(
      /\b(?:Bachelor(?:'s)?|Sarjana|B\.?Sc|B\.?Eng|B\.?A\.|S1|S\.?Kom|S\.?T\.|Master(?:'s)?|Magister|M\.?Sc|S2)[^.;\n]{0,70}?\b(?:199\d|20[0-2]\d)\s*(?:-|–|to)\s*(199\d|20[0-2]\d)\b/i,
    );
  if (gradExplicitMatch) {
    const gradYear = Number(gradExplicitMatch[1]);
    if (gradYear >= 1995 && gradYear <= 2029) {
      degreeCompletedOn = `${gradYear}-07-01`;
      summaryLines.push(`Graduation year ${gradYear}: From your CV. Check it.`);
    }
  }

  // 3. English test via the validated normalizers. Test dates are never invented (unknown stays
  // unknown), and the lowest IELTS band is only set from an explicit "lowest band" or listed sub-scores,
  // never copied from the overall score.
  const reading: EnglishTestReading | null = extractEnglishScore(rawBody);
  if (reading) {
    const scoreText =
      reading.scale === "0-9" || reading.scale === "1-6"
        ? reading.score.toFixed(1)
        : String(reading.score);
    if (reading.test === "IELTS") {
      const explicitMinBand = clean.match(
        /\b(?:lowest\s+band|min(?:imum)?(?:\s+band)?|each\s+band)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i,
      );
      let lowestBand = explicitMinBand ? explicitMinBand[1] : undefined;
      if (!lowestBand) {
        const ieltsIdx = clean.search(/\bIELTS\b/i);
        const nearby = ieltsIdx >= 0 ? clean.slice(ieltsIdx, ieltsIdx + 140) : "";
        const componentMatches = [
          ...nearby.matchAll(
            /\b(?:L|R|W|S|Listening|Reading|Writing|Speaking)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/gi,
          ),
        ];
        if (componentMatches.length >= 2) {
          const minNumeric = Math.min(...componentMatches.map((m) => Number(m[1])));
          if (Number.isFinite(minNumeric)) {
            lowestBand = Number.isInteger(minNumeric) ? `${minNumeric}.0` : String(minNumeric);
          }
        }
      }
      tests.push({
        test: "IELTS",
        score: scoreText,
        scale: "0-9",
        ...(lowestBand ? { lowestBand } : {}),
      });
      summaryLines.push(
        `IELTS ${scoreText}${lowestBand ? ` (min ${lowestBand})` : ""}: From your CV. Check it.`,
      );
    } else if (reading.test === "TOEFL iBT") {
      tests.push({
        test: "TOEFL_IBT",
        score: scoreText,
        scale: reading.scale === "1-6" ? "1.0-6.0" : "0-120",
      });
      summaryLines.push(`TOEFL iBT ${scoreText}: From your CV. Check it.`);
    } else if (reading.test === "TOEFL ITP") {
      tests.push({ test: "TOEFL_ITP", score: scoreText, scale: "310-677" });
      summaryLines.push(`TOEFL ITP ${scoreText}: From your CV. Check it.`);
    } else if (reading.test === "PTE Academic") {
      tests.push({ test: "PTE_ACADEMIC", score: scoreText, scale: "10-90" });
      summaryLines.push(`PTE Academic ${scoreText}: From your CV. Check it.`);
    } else if (reading.test === "Duolingo") {
      tests.push({ test: "DUOLINGO", score: scoreText, scale: "10-160" });
      summaryLines.push(`Duolingo ${scoreText}: From your CV. Check it.`);
    }
  }

  // 5. Detect explicit full-time work experience years (never count university enrollment dates or campus internships/TA roles as post-grad full-time work)
  const isOngoingUndergrad =
    /\b202[2-6]\s*(?:-|–|to)\s*(?:present|current|sekarang|now)\b/i.test(eduClean) ||
    /\b(?:undergraduate|mahasiswa)\b/i.test(eduClean);

  const workYearsMatch = clean.match(
    /\b(\d{1,2})\+?\s+(?:years?|yrs?|tahun)\s+(?:of\s+)?(?:full[- ]time\s+)?(?:work|professional|industry|research|pengalaman)\s*(?:experience|kerja)?\b/i,
  );
  // "Work experience: 3 years", "Pengalaman kerja: 3 tahun", "Total experience of 6 years",
  // "Professional experience totalling 6 years" (label first, number after).
  const workYearsLabelFirst = clean.match(
    /\b(?:pengalaman\s+(?:kerja|profesional)|(?:total|overall)\s+(?:work(?:ing)?\s+|professional\s+)?experience|work(?:ing)?\s+experience|professional\s+experience|experience)\b[^.\d]{0,40}?(\d{1,2})\+?\s*(?:years?|yrs?|tahun)\b/i,
  );
  if (workYearsMatch) {
    workYears = Math.min(20, Math.max(1, Number(workYearsMatch[1])));
  } else if (workYearsLabelFirst) {
    workYears = Math.min(20, Math.max(1, Number(workYearsLabelFirst[1])));
  } else if (!isOngoingUndergrad) {
    const workSection = extractSectionSlice(
      rawBody,
      /\b(?:PENGALAMAN\s+KERJA|WORK\s+EXPERIENCE(?:S)?|PROFESSIONAL\s+EXPERIENCE)\b/i,
      /\n\s*(?:PENDIDIKAN|EDUCATION|PENGALAMAN\s+ORGANISASI|ORGANISATIONAL\s+EXPERIENCE|PENGHARGAAN|AWARDS|PROYEK|PROJECTS|KEAHLIAN|SKILLS)\b/i,
      0,
    );
    const workClean = workSection.replace(/\s+/g, " ").trim();
    if (
      workClean.length > 0 &&
      /\b(?:Software Engineer|Data Engineer|Backend Engineer|Frontend Engineer|Full[- ]?Stack Engineer|Analyst|Researcher|Lecturer|Consultant|Manager|Architect|Specialist)\b/i.test(
        workClean,
      ) &&
      !/\b(?:intern|internship|magang|asisten|assistant|student|panitia)\b/i.test(workClean)
    ) {
      const yearRangeMatch = workClean.match(
        /\b(201\d|202[0-5])\s*(?:-|–|to)\s*(202[1-6]|Present|Current|Sekarang)\b/i,
      );
      if (yearRangeMatch) {
        const startYr = Number(yearRangeMatch[1]);
        const endYr = /present|current|sekarang/i.test(yearRangeMatch[2])
          ? 2026
          : Number(yearRangeMatch[2]);
        if (endYr > startYr) {
          workYears = endYr - startYr;
        }
      }
    }
  }

  // Work years are reported in `detected` only. No work period (start, end, hours per week) is
  // synthesized, so work rules stay unknown until the applicant gives real periods.
  if (workYears && workYears > 0) {
    summaryLines.push(`${workYears} yr work experience: From your CV. Check it.`);
  }

  // 6. Detect Unconditional LoA status
  if (
    /\b(?:no|without|not\s+yet|belum(?:\s+punya|\s+memiliki)?)\s+(?:an?\s+)?(?:unconditional\s+)?(?:loa|letter\s+of\s+acceptance|unconditional\s+offer)\b/i.test(
      clean,
    ) ||
    /\bunconditional\s+loa\s*[:=-]?\s*(?:no|false|belum|tidak)\b/i.test(clean)
  ) {
    hasUnconditionalLoA = false;
  } else if (
    /\b(?:unconditional\s+(?:loa|offer|letter\s+of\s+acceptance)|loa\s+unconditional)\b/i.test(
      clean,
    )
  ) {
    hasUnconditionalLoA = true;
    summaryLines.push("Unconditional LoA noted: From your CV. Check it.");
  }

  // 7. Detect studyLocation ("overseas" vs "domestic")
  if (/\b(?:study\s+location\s*[:=-]?\s*domestic|dalam\s+negeri|domestic\s+study)\b/i.test(clean)) {
    studyLocation = "domestic";
  } else if (
    /\b(?:study\s+location\s*[:=-]?\s*overseas|luar\s+negeri|study\s+abroad|overseas\s+(?:master|phd|study))\b/i.test(
      clean,
    )
  ) {
    studyLocation = "overseas";
  }

  const patch: Partial<Dossier> = {};
  // `degreeCompletedOn` stays in `detected` only: a bare graduation year is not a calendar date.
  if (gpa || degreeLevel) {
    patch.degree = {
      ...(degreeLevel ? { level: degreeLevel } : {}),
      ...(gpa ? { gpa } : {}),
    };
  }
  // Citizenship only from an explicit nationality/citizenship line; never inferred or defaulted.
  const citizenshipHit = detectCitizenship(rawBody);
  if (citizenshipHit) {
    patch.citizenship = citizenshipHit.value;
  }
  if (tests.length > 0) {
    patch.tests = tests;
  }
  if (typeof hasUnconditionalLoA === "boolean") {
    patch.flags = { hasUnconditionalLoA };
  }
  if (studyLocation) {
    patch.plan = { studyLocation };
  }

  return {
    patch,
    summaryLines,
    detected: {
      ...(gpa ? { gpa } : {}),
      ...(degreeLevel ? { degreeLevel } : {}),
      ...(degreeCompletedOn ? { degreeCompletedOn } : {}),
      tests,
      ...(workYears ? { workYears } : {}),
      ...(typeof hasUnconditionalLoA === "boolean" ? { hasUnconditionalLoA } : {}),
      ...(studyLocation ? { studyLocation } : {}),
    },
  };
}

/**
 * Boundary between the text of the uploaded CV and the lines added from the student's follow-up
 * answers (language score, date of birth, study objective, notes). Everything after the marker is
 * student input, never CV text: the Examiner searches only the part before it.
 */
export const STUDENT_ANSWERS_MARKER = "--- Answers you entered (not from your CV) ---";

export function splitStudentAnswers(text: string): { cv: string; answers: string } {
  const raw = text ?? "";
  const idx = raw.indexOf(STUDENT_ANSWERS_MARKER);
  if (idx < 0) return { cv: raw, answers: "" };
  return {
    cv: raw.slice(0, idx).trim(),
    answers: raw.slice(idx + STUDENT_ANSWERS_MARKER.length).trim(),
  };
}

function findExactQuote(text: string, pattern: RegExp): string | null {
  const match = pattern.exec(text);
  if (!match || match.index === undefined) return null;
  const start = Math.max(0, match.index - 20);
  const end = Math.min(text.length, match.index + match[0].length + 50);
  const snippet = text.slice(start, end).replace(/\s+/g, " ").trim();
  return snippet.length > 120 ? snippet.slice(0, 117) + "..." : snippet;
}

/**
 * Deterministic Examiner document check (`my critic.md` §d Examiner).
 * - Reports page, word, and referee counts in code.
 * - Marks sections `"Checked"` only when backed by an exact quote from `cvText`; otherwise `"cannot verify"`.
 * - Never outputs `"accepted"` or `"rejected"`.
 */
export function inspectCvText(
  cvText?: string,
  simulated = true,
): ExaminerOutput {
  // Only the uploaded CV is searched: answer lines the server appended are not evidence.
  const raw = splitStudentAnswers(cvText ?? "").cv.trim();
  const hasCvText = raw.length > 0;
  const wordCount = hasCvText ? countWords(raw) : 0;
  const pageCount = hasCvText ? Math.max(1, Math.ceil(wordCount / 400)) : 0;

  const refereeMatches = hasCvText
    ? raw.match(/\b(?:Referee|Reference|Recommendation)\b/gi)
    : null;
  const refereeCount = refereeMatches ? Math.min(4, refereeMatches.length) : 0;

  const sectionSpecs: { id: string; section: string; pattern: RegExp; missingNote: string }[] = [
    {
      id: "sec-education",
      section: "Education & GPA record",
      pattern: /\b(?:Pendidikan|Education|Bachelor|Master|University|Universitas|Institut|GPA|IPK|B\.?Sc|M\.?Sc|S1|S2)\b/i,
      missingNote: "No degree or GPA line found in CV text.",
    },
    {
      id: "sec-language",
      section: "English / language test score",
      // A test name followed by a score or level: a bare mention ("IELTS: not yet") is not a score.
      pattern:
        /\b(?:IELTS(?:\s+Academic)?|TOEFL(?:\s*(?:iBT|ITP))?|JLPT|TestDaF|PTE(?:\s+Academic)?|Duolingo|TOEIC|CEFR)\b[^\n\d]{0,16}(?:\d|N[1-5]\b|[ABC][12]\b)/i,
      missingNote: "No standardized language test score (IELTS/TOEFL/JLPT) found in CV text.",
    },
    {
      id: "sec-experience",
      section: "Work & leadership experience",
      pattern:
        /\b(?:Work\s+Experience|Professional\s+Experience|Experience|Pengalaman(?:\s+Kerja)?|Work\s+History|Employment|Riwayat\s+Kerja|Internship|Magang)\b/i,
      missingNote: "No work experience section found in CV text.",
    },
    {
      id: "sec-referees",
      section: "Academic or professional referees",
      pattern: /\b(?:Referees?|References?|Recommenders?|Recommendation\s+letters?|Rekomendasi)\b/i,
      missingNote: "No referee contact or reference section found in CV text.",
    },
    {
      id: "sec-objective",
      section: "Study plan or research focus",
      pattern: /\b(?:Research|Riset|Thesis|Skripsi|Study\s+Plan|Rencana\s+Studi|Objective|Publication|Publikasi|Proyek\s+Akademik)\b/i,
      missingNote: "No study objective or research topic quote found in CV text.",
    },
  ];

  const sections: ExaminerSectionMatch[] = sectionSpecs.map((spec) => {
    const quote = hasCvText ? findExactQuote(raw, spec.pattern) : null;
    if (quote) {
      return {
        id: spec.id,
        section: spec.section,
        status: "Checked",
        exactQuote: quote,
        note: `Found quote: "${quote}"`,
      };
    }
    return {
      id: spec.id,
      section: spec.section,
      status: "cannot verify",
      exactQuote: null,
      note: hasCvText ? spec.missingNote : "No CV text provided; cannot verify section.",
    };
  });

  const prefill = hasCvText ? parseCvPrefill(raw) : { summaryLines: [] };

  return {
    hasCvText,
    pageCount,
    wordCount,
    refereeCount,
    sections,
    prefillSummary: prefill.summaryLines,
    capabilityLabel: "AI assistant",
    simulated,
  };
}
