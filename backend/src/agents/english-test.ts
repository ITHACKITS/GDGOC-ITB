import type { DossierTest } from "@/lib/data/schemas";

/**
 * Turns a free-text English test answer ("IELTS 7.0 (min 6.5)") into a dossier test entry.
 *
 * Nothing is invented: the test date, the certificate issue date and the IELTS lowest band are set
 * only when the student typed them (or gave them in a follow-up answer). Unknown stays undefined, so
 * the rules engine reports "unknown" and the office asks for the missing value.
 */

export interface EnglishTestExtras {
  /** ISO date the student gave, null = student does not know, undefined = not asked yet. */
  takenOn?: string | null;
  issuedOn?: string | null;
  /** Lowest band the student gave (IELTS only). null = does not know. */
  lowestBand?: string | null;
}

const NOT_TAKEN_RE = /^(?:belum|not\s+taken|not\s+yet|none|n\/a)/i;

export function isNoEnglishTestAnswer(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return NOT_TAKEN_RE.test(raw.trim());
}

const UNKNOWN_ANSWER_RE =
  /^(?:unknown|not\s+sure|no\s+idea|don'?t\s+know|dont\s+know|idk|n\/a|skip|-|tidak\s+tahu|nggak\s+tahu|ga\s+tahu|gak\s+tahu|lupa|entah|belum\s+tahu)(?:\s+(?:yet|sorry|ya|nih|deh))?\W{0,3}$/i;

/**
 * True when the WHOLE answer is "I do not know" (an explicit skip, not a missing answer). An answer that
 * merely starts with such a word ("skip the 6.5") carries a real value and is not unknown.
 */
export function isUnknownAnswer(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return UNKNOWN_ANSWER_RE.test(raw.trim().slice(0, 60));
}

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, januari: 1,
  feb: 2, february: 2, februari: 2,
  mar: 3, march: 3, maret: 3,
  apr: 4, april: 4,
  may: 5, mei: 5,
  jun: 6, june: 6, juni: 6,
  jul: 7, july: 7, juli: 7,
  aug: 8, august: 8, agu: 8, agt: 8, agustus: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, okt: 10, oktober: 10,
  nov: 11, november: 11, nop: 11, nopember: 11,
  dec: 12, december: 12, des: 12, desember: 12,
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function validYmd(y: number, m: number, d: number): boolean {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/**
 * Parses one calendar date from a free answer. Returns an ISO date (YYYY-MM-DD) or null.
 * A month plus year without a day ("March 2025", "2025-03") is read as the 1st of that month,
 * the conservative end for validity windows. A bare year is not a date (null).
 */
function parseDateCore(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase().slice(0, 80);
  if (!s) return null;

  let m = /\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/.exec(s);
  if (m && validYmd(+m[1], +m[2], +m[3])) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;

  m = /\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/.exec(s);
  if (m && validYmd(+m[3], +m[2], +m[1])) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;

  m = /\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(20\d{2})\b/.exec(s);
  if (m && MONTHS[m[2]] && validYmd(+m[3], MONTHS[m[2]], +m[1])) {
    return `${m[3]}-${pad(MONTHS[m[2]])}-${pad(+m[1])}`;
  }

  m = /\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d{2})\b/.exec(s);
  if (m && MONTHS[m[1]] && validYmd(+m[3], MONTHS[m[1]], +m[2])) {
    return `${m[3]}-${pad(MONTHS[m[1]])}-${pad(+m[2])}`;
  }

  m = /\b([a-z]{3,9})\.?\s+(20\d{2})\b/.exec(s);
  if (m && MONTHS[m[1]]) return `${m[2]}-${pad(MONTHS[m[1]])}-01`;

  m = /\b(20\d{2})[-/.](\d{1,2})\b(?![-/.]\d)/.exec(s);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${m[1]}-${pad(+m[2])}-01`;

  m = /(?<![-/.\d])(\d{1,2})[-/.](20\d{2})\b/.exec(s);
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${pad(+m[1])}-01`;

  return null;
}

/** A test or certificate date cannot lie in the future (one day of slack for time zones). */
export function parseTestDateAnswer(raw: string | null | undefined, now: Date = new Date()): string | null {
  const iso = parseDateCore(raw);
  if (!iso) return null;
  const limit = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  return iso > limit ? null : iso;
}

/**
 * Reads dates a student typed inside one combined answer, e.g.
 * "IELTS 7.0, taken 2025-03-15, issued 2025-03-28". A date near "issued"/"certificate" is the issue
 * date; any other date is the test date. Returns only what was found.
 */
export function extractLabeledTestDates(
  raw: string | null | undefined,
): { takenOn?: string; issuedOn?: string } {
  const out: { takenOn?: string; issuedOn?: string } = {};
  if (!raw) return out;
  const text = raw.slice(0, 300);
  // Each date belongs to the label right before it ("taken ...", "issued ..."), so one answer with
  // two labels and commas inside "Month D, YYYY" still maps correctly.
  const labelRe =
    /\b(issued(?:\s+on)?|issue\s+date|certificate(?:\s+date)?|sertifikat|diterbitkan|terbit|taken(?:\s+on)?|took(?:\s+it)?(?:\s+on)?|test\s+date|date\s+taken|tanggal\s+tes|ujian)\b/gi;
  const labels: Array<{ kind: "issuedOn" | "takenOn"; end: number; start: number }> = [];
  for (const m of text.matchAll(labelRe)) {
    const kind = /issue|certificate|sertifikat|terbit/i.test(m[1]) ? "issuedOn" : "takenOn";
    labels.push({ kind, start: m.index ?? 0, end: (m.index ?? 0) + m[0].length });
  }
  if (labels.length === 0) {
    const only = parseTestDateAnswer(text);
    if (only) out.takenOn = only;
    return out;
  }
  labels.forEach((label, i) => {
    const next = labels[i + 1]?.start ?? text.length;
    const date = parseTestDateAnswer(text.slice(label.end, Math.min(next, label.end + 40)));
    if (date && out[label.kind] === undefined) out[label.kind] = date;
  });
  return out;
}

/** Parses an IELTS band answer ("6.5", "min 6"). Returns "6.5" style text or null. */
/**
 * A band answer: up to three lead words, each followed by required whitespace (so a word can only be
 * consumed one way: no nested ambiguity, linear on any input), then the band.
 */
export const BAND_ANSWER_RE =
  /^(?:(?:the|lowest|minimum|min|band|about|around|sekitar|terendah|minimal):?\s{1,2}){0,3}([4-9](?:\.[05])?)(?:\s{0,2}band)?\s{0,2}\.?$/i;

export function parseBandAnswer(raw: string | null | undefined): string | null {
  if (!raw) return null;
  // The answer must be the band itself ("6.5", "min 6", "band 6.5"), not a sentence about one skill.
  const m = BAND_ANSWER_RE.exec(raw.trim().slice(0, 40));
  if (!m) return null;
  return m[1].includes(".") ? m[1] : `${m[1]}.0`;
}

/**
 * Lowest band only from the student's own words: an explicit "min/lowest/each band/no band below N" or
 * all four components (Listening, Reading, Writing, Speaking). Fewer components do not bound the lowest.
 */
function explicitLowestBand(cleaned: string): string | undefined {
  const phrase =
    /\b(?:lowest\s+band|min(?:imum)?(?:\s+band)?|each\s+band|no\s+band\s+(?:below|under|lower\s+than)|band\s+terendah)\s*[:=-]?\s*([4-9](?:\.[05])?)\b/i.exec(
      cleaned,
    );
  if (phrase) return phrase[1];
  const comps = new Map<string, number>();
  for (const m of cleaned.matchAll(/\b(Listening|Reading|Writing|Speaking)\b\s{0,3}[:=-]?\s{0,3}([4-9](?:\.[05])?)\b/gi)) {
    comps.set(m[1][0].toUpperCase(), Number(m[2]));
  }
  for (const m of cleaned.matchAll(/\b([LRWS])\s{0,2}[:=-]?\s{0,2}([4-9](?:\.[05])?)\b/g)) {
    if (!comps.has(m[1])) comps.set(m[1], Number(m[2]));
  }
  if (comps.size === 4) {
    const minVal = Math.min(...comps.values());
    return Number.isInteger(minVal) ? `${minVal}.0` : String(minVal);
  }
  return undefined;
}

function withExtras(base: DossierTest, extras: EnglishTestExtras | undefined): DossierTest {
  const out: DossierTest = { ...base };
  if (extras?.takenOn !== undefined) out.takenOn = extras.takenOn;
  if (extras?.issuedOn !== undefined) out.issuedOn = extras.issuedOn;
  if (base.test === "IELTS" && out.lowestBand === undefined && extras?.lowestBand !== undefined) {
    out.lowestBand = extras.lowestBand;
  }
  return out;
}

/** Test entry from the answer text. Returns null when no known test is named or the student has none. */
export function buildDossierTestFromAnswer(
  rawScore: string | null | undefined,
  extras?: EnglishTestExtras,
): DossierTest | null {
  const cleaned = (rawScore ?? "").trim().slice(0, 200);
  if (!cleaned || isNoEnglishTestAnswer(cleaned)) return null;

  const ielts = /\bIELTS\b[^0-9]{0,20}([4-9](?:\.[05])?)/i.exec(cleaned);
  if (ielts) {
    const band = explicitLowestBand(cleaned);
    return withExtras(
      { test: "IELTS", score: ielts[1], scale: "0-9", ...(band ? { lowestBand: band } : {}) },
      extras,
    );
  }

  const ibt = /\bTOEFL[\s_-]*iBT\b[^0-9]{0,20}(\d{1,3}(?:\.\d)?)/i.exec(cleaned);
  if (ibt) {
    const numeric = Number(ibt[1]);
    return withExtras(
      { test: "TOEFL_IBT", score: ibt[1], scale: numeric <= 6 ? "1.0-6.0" : "0-120" },
      extras,
    );
  }

  const itp = /\bTOEFL[\s_-]*ITP\b[^0-9]{0,20}(\d{3})/i.exec(cleaned);
  if (itp) return withExtras({ test: "TOEFL_ITP", score: itp[1], scale: "310-677" }, extras);

  const generic = /\bTOEFL\b[^0-9]{0,20}(\d{2,3})/i.exec(cleaned);
  if (generic) {
    const numeric = Number(generic[1]);
    return withExtras(
      numeric > 120
        ? { test: "TOEFL_ITP", score: generic[1], scale: "310-677" }
        : { test: "TOEFL_IBT", score: generic[1], scale: "0-120" },
      extras,
    );
  }

  const pte = /\bPTE(?:\s*Academic)?\b[^0-9]{0,20}(\d{2})/i.exec(cleaned);
  if (pte) return withExtras({ test: "PTE_ACADEMIC", score: pte[1], scale: "10-90" }, extras);

  const duo = /\b(?:Duolingo|DET)\b[^0-9]{0,20}(\d{2,3})/i.exec(cleaned);
  if (duo) return withExtras({ test: "DUOLINGO", score: duo[1], scale: "10-160" }, extras);

  const jlpt = /\bJLPT\b[^A-Z0-9]{0,20}(N[1-5])/i.exec(cleaned);
  if (jlpt) return withExtras({ test: "JLPT", score: jlpt[1].toUpperCase(), scale: "N5-N1" }, extras);

  return null;
}

/** True when the entered test is IELTS (the only test with a per-band rule). */
export function isIeltsAnswer(raw: string | null | undefined): boolean {
  return Boolean(raw && /\bIELTS\b/i.test(raw));
}
