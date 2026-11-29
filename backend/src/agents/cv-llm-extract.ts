/**
 * Evidence-grounded LLM extraction for CVs.
 *
 * The model must return, per field, `{ evidence, value, confidence }` where `evidence` is a verbatim
 * quote from the (PII-scrubbed) CV text. Code then verifies the quote is really in the text and that our
 * own deterministic normalizers re-derive the same value from it. Anything that fails is dropped
 * (abstain), so the LLM can only fill a gap with a fact the document demonstrably states.
 */
import {
  containsDate,
  degreeLevelOfLine,
  detectCitizenship,
  institutionOfLine,
  isGpaDistractorLine,
  majorOfLine,
  normalizeCvText,
  splitSections,
  parseDestinationCode,
  parseEnglishTests,
  parseGpaToken,
  parseStartYear,
  parseTargetDegree,
  parseUnlabeledGpaOver4,
} from "./cv-normalizers";

export interface LlmClaim {
  evidence?: string | null;
  value?: string | number | null;
  confidence?: "high" | "medium" | "low" | string;
}

export interface LlmEvidenceResult {
  gpa?: LlmClaim | null;
  englishScore?: LlmClaim | null;
  degreeLevel?: LlmClaim | null;
  university?: LlmClaim | null;
  major?: LlmClaim | null;
  citizenship?: LlmClaim | null;
  destination?: LlmClaim | null;
  degree?: LlmClaim | null;
  startYear?: LlmClaim | null;
  workYears?: LlmClaim | null;
  birthDate?: LlmClaim | null;
  fieldTag?: string | null;
  highlights?: string[] | null;
}

export interface VerifiedLlmFields {
  gpa?: string;
  englishScore?: string;
  degreeLevel?: "S1" | "S2" | "S3";
  university?: string;
  major?: string;
  citizenship?: "ID" | "OTHER";
  destination?: string;
  degree?: "Master" | "PhD";
  startYear?: 2027 | 2028 | 2029;
  workYears?: number;
  birthDate?: string;
  fieldTag?: "stem" | "social" | "arts";
  highlights?: string[];
  /** Field names whose claim failed verification (for diagnostics, never shown with content). */
  rejected: string[];
}

function claimSchema(valueType: "STRING" | "NUMBER", enumValues?: readonly string[]): Record<string, unknown> {
  return {
    type: "OBJECT",
    properties: {
      // Evidence first so the model quotes before it answers.
      evidence: { type: "STRING", nullable: true },
      value: {
        type: valueType,
        nullable: true,
        ...(enumValues ? { enum: [...enumValues] } : {}),
      },
      confidence: { type: "STRING", enum: ["high", "medium", "low"] },
    },
    propertyOrdering: ["evidence", "value", "confidence"],
    required: ["evidence", "value"],
  };
}

/** Gemini `responseSchema` (OpenAPI subset). */
export function buildEvidenceSchema(): Record<string, unknown> {
  const properties = {
    gpa: claimSchema("STRING"),
    englishScore: claimSchema("STRING"),
    degreeLevel: claimSchema("STRING", ["S1", "S2", "S3"]),
    university: claimSchema("STRING"),
    major: claimSchema("STRING"),
    citizenship: claimSchema("STRING", ["ID", "OTHER"]),
    destination: claimSchema("STRING"),
    degree: claimSchema("STRING", ["Master", "PhD"]),
    startYear: claimSchema("NUMBER"),
    workYears: claimSchema("NUMBER"),
    birthDate: claimSchema("STRING"),
    fieldTag: { type: "STRING", nullable: true, enum: ["stem", "social", "arts"] },
    highlights: { type: "ARRAY", items: { type: "STRING" } },
  };
  return {
    type: "OBJECT",
    properties,
    propertyOrdering: Object.keys(properties),
    required: Object.keys(properties).filter((k) => k !== "highlights" && k !== "fieldTag"),
  };
}

/**
 * The prompt carries only the scrubbed CV text: no file name (often the applicant's name) and no raw
 * follow-up answers (free text). Answers already live in the profile and win over the model anyway.
 */
export function buildEvidencePrompt(params: {
  scrubbedCv: string;
}): { systemPrompt: string; userPrompt: string } {
  const systemPrompt = [
    "You extract scholarship-eligibility facts from a CV for Overseas.",
    "For every field, copy a short verbatim quote from the CV into `evidence` first, then give `value`.",
    "If the CV does not explicitly state a field, set both evidence and value to null. Never guess or infer.",
    "Rules: gpa value is the number as written with its scale (for example 3.75/4.00 or 87/100); never convert scales.",
    "Use the GPA of the highest completed or ongoing degree, never a high-school grade, a required minimum, or a 'maintained GPA' claim.",
    "degreeLevel is the degree the applicant already holds or is enrolled in (S1, S2, S3), never the degree they plan to apply for.",
    "citizenship only when the CV states nationality or citizenship; never infer it from a city, university or language.",
    "destination, degree and startYear only when the CV states a study plan or objective.",
    "englishScore is a completed test result (IELTS, TOEFL iBT or ITP, PTE Academic, Duolingo), not a course, plan or target.",
  ].join(" ");

  const userPrompt = [
    "CV text:",
    params.scrubbedCv || "(empty)",
    "Also list up to 4 factual highlights (awards, roles, research) as verbatim quotes with no contact details.",
  ].join("\n");

  return { systemPrompt, userPrompt };
}

/** Lowercase, unify unicode, drop markdown and table glyphs, collapse whitespace. */
export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[*_|`•·▪]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function containsEvidence(source: string, evidence: string): boolean {
  const ev = normalizeForMatch(evidence);
  if (ev.length < 3 || ev.length > 400) return false;
  return normalizeForMatch(source).includes(ev);
}

const MONTHS_EN = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const MONTHS_ID = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"];

/** Every way the CV could write a full date, so month and day must appear in the quote, not just the year. */
export function dateRenderings(y: number, m: number, d: number): string[] {
  const mm = String(m).padStart(2, "0");
  const dd = String(d).padStart(2, "0");
  const out = [`${y}-${mm}-${dd}`, `${y}/${mm}/${dd}`, `${dd}/${mm}/${y}`, `${dd}-${mm}-${y}`, `${dd}.${mm}.${y}`, `${d}/${m}/${y}`];
  for (const names of [MONTHS_EN, MONTHS_ID]) {
    const full = names[m - 1];
    for (const name of new Set([full, full.slice(0, 3)])) {
      out.push(`${d} ${name} ${y}`, `${dd} ${name} ${y}`, `${name} ${d}, ${y}`, `${name} ${d} ${y}`);
    }
  }
  return out;
}

function asString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function verifyGpa(claim: LlmClaim, evidence: string): string | null {
  if (isGpaDistractorLine(evidence) || containsDate(evidence)) return null;
  const reading = parseGpaToken(evidence) ?? parseUnlabeledGpaOver4(evidence);
  if (!reading?.normalized4) return null;
  const claimed = asString(claim.value);
  if (claimed) {
    const claimedReading = parseGpaToken(`GPA ${claimed}`);
    if (claimedReading && claimedReading.value !== reading.value) return null;
  }
  return reading.normalized4;
}

/** Verify every LLM claim against the source text; unverifiable claims are rejected (abstain). */
export function verifyLlmResult(result: LlmEvidenceResult | null | undefined, sourceText: string): VerifiedLlmFields {
  const out: VerifiedLlmFields = { rejected: [] };
  if (!result || typeof result !== "object") return out;

  // Academic claims must be quoted from the Education section (when the CV has one).
  const eduText = splitSections(normalizeCvText(sourceText))
    .filter((s) => s.kind === "education")
    .flatMap((s) => s.lines)
    .join("\n");
  const eduPool = eduText.trim() ? eduText : sourceText;

  const grounded = (
    name: string,
    claim: LlmClaim | null | undefined,
    pool: string = sourceText,
  ): string | null => {
    if (!claim || typeof claim !== "object") return null;
    const evidence = asString(claim.evidence);
    const hasValue = claim.value !== null && claim.value !== undefined && claim.value !== "";
    if (!evidence || !hasValue) return null;
    if (!containsEvidence(pool, evidence)) {
      out.rejected.push(name);
      return null;
    }
    return evidence;
  };
  const reject = (name: string) => {
    out.rejected.push(name);
  };

  let ev = grounded("gpa", result.gpa, eduPool);
  if (ev) {
    const g = verifyGpa(result.gpa!, ev);
    if (g) out.gpa = g;
    else reject("gpa");
  }

  ev = grounded("englishScore", result.englishScore);
  if (ev) {
    const t = parseEnglishTests(ev)[0];
    if (t) out.englishScore = t.display;
    else reject("englishScore");
  }

  ev = grounded("degreeLevel", result.degreeLevel, eduPool);
  if (ev) {
    const lvl = degreeLevelOfLine(ev);
    if (lvl && lvl === result.degreeLevel!.value) out.degreeLevel = lvl;
    else reject("degreeLevel");
  }

  ev = grounded("university", result.university, eduPool);
  if (ev) {
    const inst = institutionOfLine(ev);
    const claimed = asString(result.university!.value);
    if (inst && claimed && normalizeForMatch(inst).includes(normalizeForMatch(claimed).slice(0, 12))) {
      out.university = inst;
    } else reject("university");
  }

  ev = grounded("major", result.major, eduPool);
  if (ev) {
    const claimed = asString(result.major!.value);
    const isDegreeLine = degreeLevelOfLine(ev) !== null || majorOfLine(ev) !== null;
    if (
      claimed &&
      isDegreeLine &&
      claimed.length >= 3 &&
      claimed.length <= 80 &&
      normalizeForMatch(ev).includes(normalizeForMatch(claimed))
    ) {
      out.major = claimed.slice(0, 80);
    } else reject("major");
  }

  ev = grounded("citizenship", result.citizenship);
  if (ev) {
    const c = detectCitizenship(ev);
    if (c && c.value === result.citizenship!.value) out.citizenship = c.value;
    else reject("citizenship");
  }

  ev = grounded("destination", result.destination);
  if (ev) {
    const code = parseDestinationCode(ev);
    const claimed = asString(result.destination!.value);
    if (code && (!claimed || parseDestinationCode(claimed) === code)) out.destination = code;
    else reject("destination");
  }

  ev = grounded("degree", result.degree);
  if (ev) {
    const d = parseTargetDegree(ev);
    if (d && d === result.degree!.value) out.degree = d;
    else reject("degree");
  }

  ev = grounded("startYear", result.startYear);
  if (ev) {
    const y = parseStartYear(ev);
    if (y && Number(result.startYear!.value) === y) out.startYear = y;
    else reject("startYear");
  }

  ev = grounded("workYears", result.workYears);
  if (ev) {
    const n = Number(result.workYears!.value);
    // The quote must state the number together with a years-of-experience unit.
    const withUnit = [
      ...ev.matchAll(/(\d{1,2}(?:\.\d)?)\+?[ ]?(?:years?|yrs?|tahun|thn)\b[^.]{0,30}?(?:experience|exp\b|pengalaman|kerja|work|professional)/gi),
    ].map((x) => Number(x[1]));
    const zeroOk = n === 0 && /\b(?:undergraduate|mahasiswa|fresh\s*grad|belum\s+bekerja|no\s+work)\b/i.test(ev);
    if (Number.isFinite(n) && n >= 0 && n <= 40 && (withUnit.includes(n) || zeroOk)) out.workYears = n;
    else reject("workYears");
  }

  ev = grounded("birthDate", result.birthDate);
  if (ev) {
    const iso = asString(result.birthDate!.value);
    const m = iso?.match(/^((?:19|20)\d{2})-(\d{2})-(\d{2})$/);
    if (
      m &&
      Number(m[1]) >= 1955 &&
      Number(m[1]) <= 2012 &&
      dateRenderings(Number(m[1]), Number(m[2]), Number(m[3])).some((r) => normalizeForMatch(ev!).includes(r))
    ) {
      out.birthDate = iso!;
    } else reject("birthDate");
  }

  if (result.fieldTag === "stem" || result.fieldTag === "social" || result.fieldTag === "arts") {
    out.fieldTag = result.fieldTag;
  }

  if (Array.isArray(result.highlights)) {
    const quotes = result.highlights
      .filter((h): h is string => typeof h === "string")
      .map((h) => h.replace(/\s+/g, " ").trim())
      .filter((h) => h.length >= 8 && h.length <= 110 && containsEvidence(sourceText, h));
    if (quotes.length > 0) out.highlights = quotes.slice(0, 4);
  }

  return out;
}

export type FieldSource = "deterministic" | "llm-verified" | "user-answer" | "prior-state" | "none";

export interface FieldDecision<T> {
  readonly value: T | null;
  readonly source: FieldSource;
  readonly confidence: "high" | "medium" | "low" | "none";
  readonly note?: string;
}

/**
 * Abstain policy. Agreement of independent signals is the confidence, not model self-reported confidence.
 * - both agree: high
 * - deterministic only (labeled pattern with distractor filters): medium
 * - verified LLM only: medium (evidence-quoted and re-derived by our normalizer)
 * - both present but different: keep the deterministic value, low confidence, conflict noted
 * - neither: null (the caller asks a follow-up question instead of guessing)
 */
export function decideField<T>(
  det: T | null | undefined,
  llm: T | null | undefined,
  equals: (a: T, b: T) => boolean = (a, b) => a === b,
): FieldDecision<T> {
  const hasDet = det !== null && det !== undefined;
  const hasLlm = llm !== null && llm !== undefined;
  if (hasDet && hasLlm) {
    return equals(det as T, llm as T)
      ? { value: det as T, source: "deterministic", confidence: "high" }
      : { value: det as T, source: "deterministic", confidence: "low", note: "conflict-with-llm" };
  }
  if (hasDet) return { value: det as T, source: "deterministic", confidence: "medium" };
  if (hasLlm) return { value: llm as T, source: "llm-verified", confidence: "medium" };
  return { value: null, source: "none", confidence: "none" };
}
