import type { Dossier, DossierTest, DossierWorkPeriod } from "@/lib/data/schemas";
import type { ExaminerOutput, ExaminerSectionMatch } from "./types";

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

/**
 * Deterministic CV prefill extractor (`my critic.md` §c Screen 3).
 * Detects GPA on 4.0 scale, IELTS/TOEFL scores, highest completed degree, and work years.
 * Every prefilled row is tagged `"From your CV. Check it."`.
 */
export function parseCvPrefill(cvText: string): CvPrefillResult {
  const clean = cvText.replace(/\s+/g, " ").trim();
  if (!clean) {
    return {
      patch: {},
      summaryLines: [],
      detected: { tests: [] },
    };
  }

  const summaryLines: string[] = [];
  let gpa: { value: string; scale: "4.0" } | undefined;
  let degreeLevel: "S1" | "S2" | "S3" | undefined;
  let degreeCompletedOn: string | undefined;
  const tests: DossierTest[] = [];
  let workYears: number | undefined;
  let hasUnconditionalLoA: boolean | undefined;
  let studyLocation: "overseas" | "domestic" | undefined;

  // 1. Detect GPA / IPK (e.g. "GPA: 3.75/4.0", "GPA 3.68", "IPK: 3.55 / 4.00")
  const gpaMatch =
    clean.match(/(?:GPA|IPK|CGPA)\s*[:=-]?\s*([0-3]\.\d{1,2}|4\.0{1,2})(?:\s*\/\s*4\.0{1,2})?/i) ??
    clean.match(/\b([23]\.\d{2})\s*\/\s*4\.0{1,2}\b/);
  if (gpaMatch) {
    gpa = { value: gpaMatch[1], scale: "4.0" };
    summaryLines.push(`GPA ${gpa.value}/4.0: From your CV. Check it.`);
  }

  // 2. Detect highest completed degree & graduation/completion year
  if (/\b(?:Ph\.?D|Doctor of Philosophy|Doctoral|S3)\b/i.test(clean)) {
    degreeLevel = "S3";
  } else if (/\b(?:M\.?Sc|M\.?A\.|M\.?Eng|Master(?:'s)? of|Magister|S2)\b/i.test(clean)) {
    degreeLevel = "S2";
  } else if (
    /\b(?:B\.?Sc|B\.?A\.|B\.?Eng|Bachelor(?:'s)?|Sarjana|S\.?Kom|S\.?T\.|S1)\b/i.test(clean)
  ) {
    degreeLevel = "S1";
  }
  if (degreeLevel) {
    summaryLines.push(`Completed degree ${degreeLevel}: From your CV. Check it.`);
  }

  const gradExplicitMatch =
    clean.match(
      /\b(?:graduated|graduation(?:\s+year)?|class\s+of|lulus(?:an)?(?:\s+tahun)?|completed(?:\s+in)?|degree\s+completed)\s*[:=-]?\s*(199\d|20[0-2]\d)\b/i,
    ) ??
    clean.match(
      /\b(?:Bachelor(?:'s)?|Sarjana|B\.?Sc|B\.?Eng|B\.?A\.|S1|S\.?Kom|S\.?T\.|Master(?:'s)?|Magister|M\.?Sc|S2)[^.;\n]{0,70}?\b(?:199\d|20[0-2]\d)\s*(?:-|–|to)\s*(199\d|20[0-2]\d)\b/i,
    );
  if (gradExplicitMatch) {
    const gradYear = Number(gradExplicitMatch[1]);
    if (gradYear >= 1995 && gradYear <= 2029) {
      degreeCompletedOn = `${gradYear}-07-01`;
      summaryLines.push(`Graduation year ${gradYear}: From your CV. Check it.`);
    }
  }

  // 3. Detect IELTS (including lowestBand or component sub-scores)
  const ieltsMatch = clean.match(/\bIELTS(?:\s+Academic)?\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i);
  if (ieltsMatch) {
    const explicitMinBand = clean.match(
      /\b(?:lowest\s+band|min(?:imum)?(?:\s+band)?|each\s+band)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i,
    );
    let lowestBand = explicitMinBand ? explicitMinBand[1] : undefined;
    if (!lowestBand) {
      const ieltsWindowIdx = ieltsMatch.index ?? 0;
      const nearby = clean.slice(ieltsWindowIdx, ieltsWindowIdx + 140);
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
    const finalLowestBand = lowestBand ?? ieltsMatch[1];
    tests.push({
      test: "IELTS",
      score: ieltsMatch[1],
      scale: "0-9",
      lowestBand: finalLowestBand,
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    });
    summaryLines.push(
      `IELTS ${ieltsMatch[1]}${lowestBand ? ` (min ${lowestBand})` : ""}: From your CV. Check it.`,
    );
  }

  // 4. Detect TOEFL_IBT or TOEFL_ITP (strict underscore codes matching data/dataset/rules.json)
  const toeflIbtMatch = clean.match(
    /\bTOEFL(?:[\s_-]+iBT)?\s*[:=-]?\s*(1[01]\d|[6-9]\d|120)\b/i,
  );
  if (toeflIbtMatch) {
    tests.push({
      test: "TOEFL_IBT",
      score: toeflIbtMatch[1],
      scale: "0-120",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    });
    summaryLines.push(`TOEFL iBT ${toeflIbtMatch[1]}: From your CV. Check it.`);
  }

  const toeflItpMatch = clean.match(/\bTOEFL[\s_-]+ITP\s*[:=-]?\s*([456]\d{2})\b/i);
  if (toeflItpMatch) {
    tests.push({
      test: "TOEFL_ITP",
      score: toeflItpMatch[1],
      scale: "310-677",
      takenOn: "2026-03-15",
      issuedOn: "2026-03-28",
    });
    summaryLines.push(`TOEFL ITP ${toeflItpMatch[1]}: From your CV. Check it.`);
  }

  // 5. Detect work experience years
  const workYearsMatch = clean.match(
    /\b(\d{1,2})\+?\s+(?:years?|yrs?|tahun)\s+(?:of\s+)?(?:full[- ]time\s+)?(?:work|professional|industry|research|pengalaman)\s*(?:experience|kerja)?\b/i,
  );
  if (workYearsMatch) {
    workYears = Math.min(20, Math.max(1, Number(workYearsMatch[1])));
  } else if (/\b(?:Software Engineer|Analyst|Researcher|Lecturer|Consultant|Developer)\b/i.test(clean)) {
    const yearRangeMatch = clean.match(/\b(201\d|202[0-5])\s*(?:-|–|to)\s*(202[1-6]|Present|Current)\b/i);
    if (yearRangeMatch) {
      const startYr = Number(yearRangeMatch[1]);
      const endYr =
        /present|current/i.test(yearRangeMatch[2]) ? 2026 : Number(yearRangeMatch[2]);
      if (endYr > startYr) {
        workYears = endYr - startYr;
      }
    }
  }

  const work: DossierWorkPeriod[] = [];
  if (workYears && workYears > 0) {
    const startYear = Math.max(2016, 2026 - workYears);
    work.push({
      start: `${startYear}-01`,
      end: "2026-01",
      hoursPerWeek: 40,
      type: "full_time",
    });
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
  if (gpa || degreeLevel || degreeCompletedOn) {
    patch.degree = {
      ...(degreeLevel ? { level: degreeLevel } : {}),
      ...(degreeCompletedOn ? { completedOn: degreeCompletedOn } : {}),
      ...(gpa ? { gpa } : {}),
    };
  }
  if (tests.length > 0) {
    patch.tests = tests;
  }
  if (work.length > 0) {
    patch.work = work;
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
  const raw = (cvText ?? "").trim();
  const hasCvText = raw.length > 0;
  const wordCount = hasCvText ? countWords(raw) : 0;
  const pageCount = hasCvText ? Math.max(1, Math.ceil(wordCount / 400)) : 0;

  const refereeMatches = hasCvText
    ? raw.match(/\b(?:Referee|Reference|Recommendation|Prof\.|Dr\.)\b/gi)
    : null;
  const refereeCount = refereeMatches ? Math.min(4, refereeMatches.length) : 0;

  const sectionSpecs: { id: string; section: string; pattern: RegExp; missingNote: string }[] = [
    {
      id: "sec-education",
      section: "Education & GPA record",
      pattern: /\b(?:Bachelor|Master|University|Institut|GPA|IPK|B\.?Sc|M\.?Sc|S1|S2)\b/i,
      missingNote: "No degree or GPA line found in CV text.",
    },
    {
      id: "sec-language",
      section: "English / language test score",
      pattern: /\b(?:IELTS|TOEFL|JLPT|TestDaF|PTE|English)\b/i,
      missingNote: "No language test score found in CV text.",
    },
    {
      id: "sec-experience",
      section: "Work & leadership experience",
      pattern: /\b(?:Experience|Engineer|Analyst|Researcher|Intern|Lecturer|Lead|Project)\b/i,
      missingNote: "No work experience section found in CV text.",
    },
    {
      id: "sec-referees",
      section: "Academic or professional referees",
      pattern: /\b(?:Referee|References|Recommendation|Supervisor|Advisor|Prof\.|Dr\.)\b/i,
      missingNote: "No referee contact or reference section found in CV text.",
    },
    {
      id: "sec-objective",
      section: "Study plan or research focus",
      pattern: /\b(?:Research|Thesis|Study Plan|Objective|Focus|Interest|Publication)\b/i,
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
