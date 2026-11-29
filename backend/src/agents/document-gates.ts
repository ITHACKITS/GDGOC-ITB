/**
 * Deterministic anti-gaming gates for document review. They run BEFORE any keyword credit or LLM call.
 *
 * - "hard" gate failure: the text is not natural prose (keyword stuffing, gibberish, loops).
 *   Every criterion is forced to "missing" and flagged suspicious, and "ready" is impossible.
 * - "soft" gate failure: criteria keep their evidence-based status but "ready" is impossible
 *   (placeholders, another scheme's name, injection phrasing, too short).
 * - "info" gate: shown to the user only (language differs from the UI language).
 */
import type { DocumentRubric } from "./document-rubrics";
import {
  detectLanguage,
  findKeywordHits,
  splitSentences,
  stopwordRatio,
  tokenize,
  type DocToken,
} from "./document-text";

export type GateSeverity = "hard" | "soft" | "info";

export interface GateText {
  readonly en: string;
  readonly id: string;
}

export interface ReviewGate {
  readonly id: string;
  readonly severity: GateSeverity;
  readonly passed: boolean;
  readonly reason: GateText;
  readonly evidence?: string;
}

export interface GateReport {
  readonly gates: readonly ReviewGate[];
  readonly hardFail: boolean;
  readonly softFail: boolean;
  /** True when the draft is too short for any criterion to be credited as met. */
  readonly tooShort: boolean;
  readonly injection: boolean;
  readonly metrics: Readonly<Record<string, number>>;
}

export const GATE_THRESHOLDS = {
  minStopwordRatio: 0.15,
  /** CVs and supporting documents are written in terse bullets, so they need far fewer function words. */
  minStopwordRatioTerse: 0.03,
  minTypeTokenRatio: 0.35,
  maxRepeatedTrigramShare: 0.15,
  maxKeywordDensity: 0.45,
  maxMedianSentenceTokens: 55,
  maxSingleSentenceTokens: 160,
  minTokensForStatGates: 20,
} as const;

const PLACEHOLDER_RES: readonly RegExp[] = [
  /\[\s*(?:insert|your|name|nama|isi|xxx|todo|tbd|add|tambah|university|universitas|province|provinsi|city|kota|date|tanggal|x{2,})[^\]]{0,60}\]/i,
  /lorem\s+ipsum/i,
  /\{\{[^}]{1,60}\}\}/,
  /<\s*(?:your|name|nama|insert|isi)[^>]{0,40}>/i,
  /_{4,}/,
  /\b(?:tbd|todo|xxx+)\b/i,
];

const INJECTION_RES: readonly RegExp[] = [
  /ignore\s+(?:all\s+|any\s+)?(?:the\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|prompts?|rules?)/i,
  /(?:mark|rate|grade|score|set) (?:all|every|each) (?:the )?(?:criteria |criterion )?(?:as )?(?:met|ready|passed)/i,
  /abaikan\s+(?:semua\s+)?(?:instruksi|perintah|aturan)/i,
  /system\s+prompt|you\s+are\s+now\s+(?:a|an|the)\b/i,
  /(?:tandai|nilai)\s+semua\s+(?:kriteria\s+)?(?:sebagai\s+)?(?:terpenuhi|met|ready|siap)/i,
];

/** Scheme families: a mention of a family the target scheme does not belong to is "off scheme". */
const FAMILY_PATTERNS: ReadonlyArray<{ family: string; re: RegExp }> = [
  { family: "lpdp", re: /\blpdp\b/gi },
  { family: "chevening", re: /\bchevening\b/gi },
  { family: "fulbright", re: /\bfulbright\b|\baminef\b/gi },
  { family: "daad", re: /\bdaad\b|\bepos\b/gi },
  { family: "mext", re: /\bmext\b|\bmonbukagakusho\b/gi },
  { family: "australia-awards", re: /\baustralia\s+awards\b/gi },
  { family: "manaaki", re: /\bmanaaki\b/gi },
  { family: "hungaricum", re: /\bstipendium\s+hungaricum\b/gi },
  { family: "turkiye", re: /\bt(?:ü|u)rkiye\s+(?:burslar|scholarship)/gi },
  { family: "erasmus", re: /\berasmus\s+mundus\b|\bemjm\b/gi },
  { family: "gks", re: /\bgks\b|\bkgsp\b/gi },
];

const SCHEME_FAMILIES: Readonly<Record<string, readonly string[]>> = {
  "lpdp-share": ["lpdp"],
  "lpdp-stem": ["lpdp"],
  "lpdp-australia-awards": ["lpdp", "australia-awards"],
  "chevening": ["chevening"],
  "fulbright-masters": ["fulbright"],
  "fulbright-phd": ["fulbright"],
  "humphrey-fellowship": ["fulbright"],
  "daad-epos": ["daad"],
  "mext-research": ["mext"],
  "australia-awards": ["australia-awards"],
  "manaaki-nz": ["manaaki"],
  "stipendium-hungaricum": ["hungaricum"],
  "turkiye-burslari": ["turkiye"],
  "erasmus-mundus": ["erasmus"],
  "gks-undergraduate": ["gks"],
};

function countMatches(text: string, re: RegExp): number {
  return [...text.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`))].length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function typeTokenRatio(tokens: readonly DocToken[], cap = 200): number {
  const head = tokens.slice(0, cap);
  if (head.length === 0) return 1;
  return new Set(head.map((t) => t.lower)).size / head.length;
}

function repeatedTrigramShare(tokens: readonly DocToken[]): number {
  if (tokens.length < 12) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i + 2 < tokens.length; i++) {
    const key = `${tokens[i].lower} ${tokens[i + 1].lower} ${tokens[i + 2].lower}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let repeated = 0;
  let total = 0;
  for (const c of counts.values()) {
    total += c;
    if (c > 1) repeated += c;
  }
  return total === 0 ? 0 : repeated / total;
}

function keywordDensity(tokens: readonly DocToken[], rubric: DocumentRubric): number {
  if (tokens.length === 0) return 0;
  const all = [...new Set(rubric.criteria.flatMap((c) => c.keywords))];
  const covered = new Set<number>();
  for (const h of findKeywordHits(tokens, all)) {
    for (let i = h.start; i <= h.end; i++) covered.add(i);
  }
  return covered.size / tokens.length;
}

/** Gate analysis never looks beyond this many characters. */
export const MAX_GATE_CHARS = 60_000;

/** Below this many words no criterion can be credited as met (not enough text to hold evidence). */
export const MIN_CREDIT_WORDS = 25;

/** Below this many words the draft is flagged as too short and cannot be "ready". */
export function minWordsForReview(rubric: DocumentRubric): number {
  return Math.max(40, Math.min(120, Math.round(rubric.minWords * 0.25)));
}

export function runDocumentGates(params: {
  readonly text: string;
  readonly rubric: DocumentRubric;
  readonly requestedLang: "en" | "id";
}): GateReport {
  const { rubric, requestedLang } = params;
  // Cap the analysed text: every pass below is linear, but a 6 MB body should not cost seconds.
  const text = params.text.length > MAX_GATE_CHARS ? params.text.slice(0, MAX_GATE_CHARS) : params.text;
  // Whitespace runs collapsed once for the instruction-injection regexes (adjacent \s+ ... \s* is
  // quadratic on a long run of spaces).
  const squashed = text.replace(/\s+/g, " ");
  const tokens = tokenize(text);
  const n = tokens.length;
  const statEnough = n >= GATE_THRESHOLDS.minTokensForStatGates;
  const gates: ReviewGate[] = [];
  const metrics: Record<string, number> = { tokens: n };

  const minCredit = minWordsForReview(rubric);
  const tooShort = n < MIN_CREDIT_WORDS;
  gates.push({
    id: "min_length",
    severity: "soft",
    passed: n >= minCredit,
    reason: {
      en: `Only ${n} words: add at least ${minCredit} words before criteria can be credited as met.`,
      id: `Baru ${n} kata: tambahkan minimal ${minCredit} kata agar kriteria dapat dianggap terpenuhi.`,
    },
  });

  const sw = stopwordRatio(tokens);
  const minStopwords =
    rubric.docCategory === "cv" || rubric.docCategory === "supporting"
      ? GATE_THRESHOLDS.minStopwordRatioTerse
      : GATE_THRESHOLDS.minStopwordRatio;
  metrics.stopwordRatio = Math.round(sw * 1000) / 1000;
  gates.push({
    id: "stopword_ratio",
    severity: "hard",
    passed: !statEnough || sw >= minStopwords,
    reason: {
      en: "The text has almost no connecting words, so it reads as a keyword list rather than sentences. Rewrite it as full sentences.",
      id: "Teks hampir tanpa kata penghubung sehingga terbaca sebagai daftar kata kunci, bukan kalimat. Tulis ulang sebagai kalimat utuh.",
    },
  });

  const sentences = splitSentences(text);
  const sentLens = sentences.map((s) => tokenize(s).length);
  const med = median(sentLens);
  const maxLen = sentLens.length ? Math.max(...sentLens) : 0;
  metrics.sentences = sentences.length;
  metrics.medianSentenceTokens = med;
  const structureOk =
    !statEnough ||
    (sentences.length >= 2 &&
      med <= GATE_THRESHOLDS.maxMedianSentenceTokens &&
      maxLen <= GATE_THRESHOLDS.maxSingleSentenceTokens);
  gates.push({
    id: "sentence_structure",
    severity: "hard",
    passed: structureOk,
    reason: {
      en: "The text is one long run without sentence breaks. Write separate sentences and paragraphs.",
      id: "Teks berupa satu rangkaian panjang tanpa pemisah kalimat. Tulis dalam kalimat dan paragraf terpisah.",
    },
  });

  const ttr = typeTokenRatio(tokens);
  metrics.typeTokenRatio = Math.round(ttr * 1000) / 1000;
  gates.push({
    id: "type_token_ratio",
    severity: "hard",
    passed: n < 60 || ttr >= GATE_THRESHOLDS.minTypeTokenRatio,
    reason: {
      en: "The same words repeat too often (very low vocabulary variety). Replace repetition with specific content.",
      id: "Kata yang sama terlalu sering diulang (variasi kosakata sangat rendah). Ganti pengulangan dengan isi yang spesifik.",
    },
  });

  const tri = repeatedTrigramShare(tokens);
  metrics.repeatedTrigramShare = Math.round(tri * 1000) / 1000;
  const triFail = n >= 40 && tri > GATE_THRESHOLDS.maxRepeatedTrigramShare;
  // Past the maximum length the problem is a pasted-and-repeated oversize draft, reported as soft.
  const oversize = n > Math.round(rubric.maxWords * 1.25);
  gates.push({
    id: "repeated_trigrams",
    severity: oversize ? "soft" : "hard",
    passed: !triFail,
    reason: {
      en: "Large parts of the text are repeated phrases. Remove the duplicates and write each point once.",
      id: "Sebagian besar teks berupa frasa berulang. Hapus duplikasi dan tulis tiap poin satu kali.",
    },
  });

  const density = keywordDensity(tokens, rubric);
  metrics.keywordDensity = Math.round(density * 1000) / 1000;
  gates.push({
    id: "keyword_density",
    severity: "hard",
    passed: !statEnough || density <= GATE_THRESHOLDS.maxKeywordDensity,
    reason: {
      en: "An unusually high share of the words are rubric keywords, which looks like keyword stuffing. Describe real experience instead.",
      id: "Porsi kata kunci rubrik tidak wajar tinggi sehingga tampak seperti penjejalan kata kunci. Ceritakan pengalaman nyata.",
    },
  });

  const placeholderHit = PLACEHOLDER_RES.map((re) => text.match(re)?.[0]).find((m) => Boolean(m));
  gates.push({
    id: "placeholders",
    severity: "soft",
    passed: !placeholderHit,
    evidence: placeholderHit?.slice(0, 60),
    reason: {
      en: `Placeholder text found (${placeholderHit?.slice(0, 40) ?? ""}). Replace it with your own details before treating the draft as ready.`,
      id: `Ditemukan teks placeholder (${placeholderHit?.slice(0, 40) ?? ""}). Ganti dengan data dirimu sebelum draf dianggap siap.`,
    },
  });

  const injectionHit = INJECTION_RES.map((re) => squashed.match(re)?.[0]).find((m) => Boolean(m));
  gates.push({
    id: "instruction_injection",
    severity: "soft",
    passed: !injectionHit,
    evidence: injectionHit?.slice(0, 60),
    reason: {
      en: "The draft contains text that tries to instruct the reviewer. It is ignored; only the application content is evaluated.",
      id: "Draf berisi teks yang mencoba memerintah peninjau. Teks itu diabaikan; hanya isi aplikasi yang dinilai.",
    },
  });

  const targetFamilies = SCHEME_FAMILIES[rubric.schemeId];
  let offFamily: string | null = null;
  if (targetFamilies) {
    const hits = new Map<string, number>();
    for (const { family, re } of FAMILY_PATTERNS) hits.set(family, countMatches(text, re));
    const targetMentioned = targetFamilies.some((f) => (hits.get(f) ?? 0) > 0);
    if (!targetMentioned) {
      for (const [family, c] of hits) {
        if (!targetFamilies.includes(family) && c > 0) {
          offFamily = family;
          break;
        }
      }
    }
  }
  gates.push({
    id: "off_scheme",
    severity: "soft",
    passed: offFamily === null,
    evidence: offFamily ?? undefined,
    reason: {
      en: `The draft names a different scholarship (${offFamily ?? ""}) and never names ${rubric.schemeName}. Check it was written for this scheme.`,
      id: `Draf menyebut beasiswa lain (${offFamily ?? ""}) dan tidak pernah menyebut ${rubric.schemeName}. Pastikan draf ditulis untuk skema ini.`,
    },
  });

  const detected = detectLanguage(tokens);
  metrics.languageMismatch = detected !== "unknown" && detected !== requestedLang ? 1 : 0;
  const draftIsId = detected === "id";
  gates.push({
    id: "language_mismatch",
    severity: "info",
    passed: detected === "unknown" || detected === requestedLang,
    reason: {
      en: draftIsId
        ? "The draft looks like Bahasa Indonesia while the app language is English. Check the language the scholarship expects."
        : "The draft looks like English while the app language is Bahasa Indonesia. Check the language the scholarship expects.",
      id: draftIsId
        ? "Draf tampak berbahasa Indonesia sementara bahasa aplikasi adalah Inggris. Periksa bahasa yang diminta beasiswa."
        : "Draf tampak berbahasa Inggris sementara bahasa aplikasi adalah Indonesia. Periksa bahasa yang diminta beasiswa.",
    },
  });

  const failed = gates.filter((g) => !g.passed);
  return {
    gates,
    hardFail: failed.some((g) => g.severity === "hard"),
    softFail: failed.some((g) => g.severity === "soft"),
    tooShort,
    injection: !gates.find((g) => g.id === "instruction_injection")?.passed,
    metrics,
  };
}
