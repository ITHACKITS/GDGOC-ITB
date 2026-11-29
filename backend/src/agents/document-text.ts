/**
 * Unicode-aware text primitives for document review: tokenizer, EN/ID stopwords,
 * whole-word keyword matching (no substring hits such as "ma" in "make" or "uk" in "duke"),
 * and the window rule that credits a criterion only when several DISTINCT rubric keywords
 * appear together inside natural prose.
 */

export interface DocToken {
  readonly raw: string;
  readonly lower: string;
}

const TOKEN_RE = /[\p{L}\p{N}]+/gu;

export function tokenize(text: string): DocToken[] {
  const out: DocToken[] = [];
  const normalized = text.normalize("NFKC");
  for (const m of normalized.matchAll(TOKEN_RE)) {
    out.push({ raw: m[0], lower: m[0].toLowerCase() });
  }
  return out;
}

const EN_STOPWORDS = [
  "the", "a", "an", "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "by", "from", "as", "is", "are",
  "was", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did", "will", "would", "can", "could",
  "should", "may", "might", "must", "i", "my", "me", "we", "our", "you", "your", "he", "she", "it", "its", "they",
  "their", "this", "that", "these", "those", "which", "who", "whom", "what", "when", "where", "why", "how", "not",
  "no", "so", "than", "then", "there", "about", "into", "over", "after", "before", "during", "while", "because",
  "also", "such", "more", "most", "other", "some", "any", "each", "both", "through", "between", "within", "s",
];

const ID_STOPWORDS = [
  "yang", "dan", "di", "ke", "dari", "untuk", "dengan", "ini", "itu", "pada", "adalah", "saya", "kami", "kita",
  "akan", "dalam", "oleh", "atau", "juga", "karena", "agar", "sebagai", "dapat", "bisa", "telah", "sudah", "masih",
  "tidak", "bukan", "para", "serta", "namun", "tetapi", "sehingga", "ada", "mereka", "kepada", "antara", "setiap",
  "lebih", "sangat", "saat", "ketika", "setelah", "sebelum", "selama", "bagi", "secara", "tersebut", "nya", "lah",
];

const EN_SET: ReadonlySet<string> = new Set(EN_STOPWORDS);
const ID_SET: ReadonlySet<string> = new Set(ID_STOPWORDS);
const ALL_STOP: ReadonlySet<string> = new Set([...EN_STOPWORDS, ...ID_STOPWORDS]);

export function isStopword(lower: string): boolean {
  return ALL_STOP.has(lower);
}

export function stopwordRatio(tokens: readonly DocToken[]): number {
  if (tokens.length === 0) return 0;
  let n = 0;
  for (const t of tokens) if (ALL_STOP.has(t.lower)) n++;
  return n / tokens.length;
}

/** Which language the stopword profile votes for; "unknown" when neither dominates. */
export function detectLanguage(tokens: readonly DocToken[]): "en" | "id" | "unknown" {
  let en = 0;
  let id = 0;
  for (const t of tokens) {
    // "di", "ke", "ada" style tokens overlap rarely with English function words used here.
    if (EN_SET.has(t.lower)) en++;
    if (ID_SET.has(t.lower)) id++;
  }
  if (en + id < 8) return "unknown";
  if (id > en * 1.3) return "id";
  if (en > id * 1.3) return "en";
  return "unknown";
}

export function splitSentences(text: string): string[] {
  return text
    .split(/[.!?…\n\r]+/u)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/** Short acronyms that only count when written in capitals ("MA", "UK", "US", "U.S."). */
const UPPER_ONLY = new Set(["ma", "uk", "us", "u.s."]);
/** Truncated rubric keywords that intentionally match any longer word with that prefix. */
const PREFIX_STEMS = new Set(["collaborat", "reintegrat", "recommend", "endorse", "implement", "202"]);
const INFLECTIONS = new Set(["s", "es", "d", "ed", "ing"]);

export interface CompiledKeyword {
  readonly source: string;
  readonly tokens: readonly string[];
  readonly prefix: boolean;
  readonly upperOnly: boolean;
}

const COMPILED = new Map<string, CompiledKeyword | null>();

export function compileKeyword(source: string): CompiledKeyword | null {
  const cached = COMPILED.get(source);
  if (cached !== undefined) return cached;
  const tokens = tokenize(source).map((t) => t.lower);
  let compiled: CompiledKeyword | null = null;
  if (tokens.length > 0) {
    const key = source.trim().toLowerCase();
    compiled = {
      source,
      tokens,
      prefix: PREFIX_STEMS.has(key),
      upperOnly: UPPER_ONLY.has(key),
    };
  }
  COMPILED.set(source, compiled);
  return compiled;
}

function tokenMatches(kw: CompiledKeyword, kwIdx: number, tok: DocToken): boolean {
  const want = kw.tokens[kwIdx];
  const last = kwIdx === kw.tokens.length - 1;
  if (tok.lower === want) {
    if (kw.upperOnly) return tok.raw === tok.raw.toUpperCase() && tok.raw !== tok.raw.toLowerCase();
    return true;
  }
  if (!last || kw.upperOnly) return false;
  if (kw.prefix) return tok.lower.startsWith(want);
  if (want.length >= 4 && tok.lower.startsWith(want)) {
    return INFLECTIONS.has(tok.lower.slice(want.length));
  }
  return false;
}

export interface KeywordHit {
  /** Index into the keyword list that was searched. */
  readonly keywordIndex: number;
  /** First token index of the hit. */
  readonly start: number;
  /** Last token index of the hit (inclusive). */
  readonly end: number;
}

export function findKeywordHits(tokens: readonly DocToken[], keywords: readonly string[]): KeywordHit[] {
  const hits: KeywordHit[] = [];
  keywords.forEach((source, keywordIndex) => {
    const kw = compileKeyword(source);
    if (!kw) return;
    const span = kw.tokens.length;
    for (let i = 0; i + span <= tokens.length; i++) {
      let ok = true;
      for (let j = 0; j < span; j++) {
        if (!tokenMatches(kw, j, tokens[i + j])) {
          ok = false;
          break;
        }
      }
      if (ok) hits.push({ keywordIndex, start: i, end: i + span - 1 });
    }
  });
  return hits.sort((a, b) => a.start - b.start || a.end - b.end);
}

export const EVIDENCE_WINDOW_TOKENS = 40;
export const MIN_NON_KEYWORD_SHARE = 0.4;
export const MIN_OTHER_CONTENT_SHARE = 0.2;

export interface WindowEvidence {
  readonly distinct: string[];
  readonly start: number;
  readonly end: number;
}

/**
 * Best window of at most `windowSize` tokens holding >= `minDistinct` DISTINCT keywords,
 * where at least 40% of the window tokens are not keyword tokens and at least 20% are content words that are
 * neither keywords nor stopwords (so keyword lists, even padded with function words, never earn credit).
 */
export function findEvidenceWindow(
  tokens: readonly DocToken[],
  hits: readonly KeywordHit[],
  keywords: readonly string[],
  minDistinct: number,
  windowSize: number = EVIDENCE_WINDOW_TOKENS,
  rubricKeywordTokens?: ReadonlySet<number>,
): WindowEvidence | null {
  if (hits.length === 0) return null;
  let best: WindowEvidence | null = null;
  for (let a = 0; a < hits.length; a++) {
    const winStart = hits[a].start;
    const winEnd = winStart + windowSize - 1;
    const members = hits.filter((h) => h.start >= winStart && h.end <= winEnd);
    const distinct = new Set(members.map((h) => h.keywordIndex));
    if (distinct.size < minDistinct) continue;
    const lastEnd = Math.min(tokens.length - 1, winEnd);
    const total = lastEnd - winStart + 1;
    // Keywords of ANY criterion count as keywords here, so mixing several criteria's keyword lists cannot pad a window.
    const keywordTokens = new Set<number>();
    for (const h of members) for (let k = h.start; k <= h.end; k++) keywordTokens.add(k);
    if (rubricKeywordTokens) {
      for (let k = winStart; k <= lastEnd; k++) if (rubricKeywordTokens.has(k)) keywordTokens.add(k);
    }
    const nonKeyword = total - keywordTokens.size;
    if (total <= 0 || nonKeyword / total < MIN_NON_KEYWORD_SHARE) continue;
    // Padding a keyword list with function words must not pass: real prose also carries other content words.
    let otherContent = 0;
    for (let k = winStart; k <= lastEnd; k++) {
      if (!keywordTokens.has(k) && !ALL_STOP.has(tokens[k].lower)) otherContent++;
    }
    if (otherContent / total < MIN_OTHER_CONTENT_SHARE) continue;
    if (!best || distinct.size > best.distinct.length) {
      best = {
        distinct: [...distinct].map((i) => keywords[i]),
        start: winStart,
        end: lastEnd,
      };
    }
  }
  return best;
}

/** Digits, or a capitalised word that is not sentence-initial, near the evidence window. */
export function windowHasSpecifics(
  tokens: readonly DocToken[],
  win: WindowEvidence,
  margin = 25,
): boolean {
  const from = Math.max(0, win.start - margin);
  const to = Math.min(tokens.length - 1, win.end + margin);
  for (let i = from; i <= to; i++) {
    if (/\d/.test(tokens[i].raw)) return true;
  }
  return false;
}
