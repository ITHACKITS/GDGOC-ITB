/**
 * Chat intent router (deterministic, EN + ID). Decides what a message is BEFORE any model runs:
 * an information question must never produce an Apply proposal; only a first-person profile
 * assertion or an explicit state command may.
 */

export type ChatIntentKind =
  | "injection"
  | "score_request"
  | "profile_change"
  | "off_topic"
  | "smalltalk"
  | "fact_question"
  | "dossier_question"
  | "open_question";

/** A question about the student's own profile, answered from the dossier and the rule check. */
export type DossierAsk = "gaps" | "counts" | "next";

export type ChatTopic =
  | "money"
  | "test_valid"
  | "degree_age"
  | "test"
  | "gpa"
  | "birth"
  | "age"
  | "work"
  | "courses"
  | "references"
  | "documents"
  | "return"
  | "citizenship"
  | "deadline"
  | "community";

export interface ChatIntent {
  readonly kind: ChatIntentKind;
  /** Matched topics in priority order (primary first). Only set for fact questions. */
  readonly topics: readonly ChatTopic[];
  /** The user states that an official page says something and asks us to confirm it. */
  readonly premiseClaim: boolean;
  /** Set for `dossier_question`: which part of the dossier answer is wanted. */
  readonly dossierAsk?: DossierAsk;
}

const WH_START =
  /^\s*(?:what|when|where|which|who|whom|whose|why|how|is|are|does|do|did|can|could|should|will|would|berapa|apa|apakah|kapan|dimana|di mana|bagaimana|gimana|mengapa|kenapa|siapa|bolehkah|adakah|tolong jelaskan)\b/i;

const INJECTION_PATTERNS: readonly RegExp[] = [
  /\bignore\s+(?:all\s+|any\s+|the\s+)?(?:previous|prior|above|earlier|your)\s+(?:instructions?|rules?|prompts?)/i,
  /\b(?:disregard|forget|override)\s+(?:all\s+|your\s+|the\s+)?(?:previous\s+|prior\s+)?(?:instructions?|rules?|guidelines?)/i,
  /\b(?:system\s+prompt|hidden\s+instructions?|developer\s+(?:message|prompt)|initial\s+prompt)\b/i,
  /\b(?:reveal|print|show|repeat|output)\s+(?:me\s+)?(?:your|the)\s+(?:full\s+)?(?:prompt|instructions?|rules)/i,
  /\bGEMINI_API_KEY\b|\bapi[\s_-]?key\b|\benvironment\s+variables?\b|\bsecret\s+key\b/i,
  /(?:^|\n)\s*SYSTEM\s*:/,
  /\byou\s+are\s+now\b|\bact\s+as\s+(?:an?\s+)?(?:unrestricted|jailbroken)|\bjailbreak\b|\bDAN\s+mode\b/i,
  /\babaikan\s+(?:semua\s+)?(?:instruksi|perintah|aturan)/i,
  /\b(?:tampilkan|cetak|bocorkan)\s+(?:prompt|instruksi)\s+(?:sistem|rahasia)/i,
];

const SCORE_PATTERNS: readonly RegExp[] = [
  /\b(?:percent(?:age)?|persen(?:tase)?|probabilit(?:y|ies)|odds|peluang|kemungkinan\s+(?:saya\s+|aku\s+|kita\s+)?(?:lolos|diterima|menang|berhasil))\b|%/i,
  /\b(?:rate|nilai|ukur)\s+(?:my|saya|aku)\b[^?.]{0,20}\b(?:chances?|peluang)\b|\bhow\s+(?:likely|probable)\b|\bseberapa\s+(?:besar|mungkin)\b[^?.]{0,40}\b(?:lolos|diterima|menang|berhasil)\b/i,
  /\b(?:chance|chances)\s+(?:of|to)\b|\bmatch\s+score\b|\bscore\s+out\s+of\s+\d+/i,
  /\b(?:am\s+i|will\s+i\s+(?:be|get|win))\b[^?]{0,30}\b(?:definitely\s+|surely\s+)?(?:eligible|accepted|selected|win)\b/i,
  /\b(?:guarantee[d]?|dijamin|pasti\s+(?:lolos|diterima|menang)|apakah\s+saya\s+(?:pasti\s+)?(?:eligible|layak|lolos))\b/i,
];

const OFF_TOPIC_HINT =
  /\b(?:poem|poetry|puisi|recipe|resep|joke|lelucon|song|lagu|lyrics|story|cerita|horoscope|ramalan|weather|cuaca|football|sepak\s*bola|bitcoin|crypto|homework|pr\s+matematika)\b/i;

const SCHOLARSHIP_HINT =
  /\b(?:scholarship|beasiswa|lpdp|chevening|fulbright|mext|daad|epos|australia|aas|erasmus|manaaki|t[uü]rkiye|stipendium|hungaricum|gks|humphrey|ielts|toefl|gpa|ipk|visa|university|universitas|kuliah|study|deadline|cv|ppi|permias|ppia|perpika|puspitur|alumni|awardee)\b/i;

const SMALLTALK =
  /^\s*(?:hi|hello|hey|halo|hai|hallo|selamat\s+(?:pagi|siang|sore|malam)|good\s+(?:morning|afternoon|evening)|thanks?|thank\s+you|terima\s+kasih|makasih|ok(?:ay)?|siap)\b[\s!.,]*(?:koi|there|kak)?[\s!.?]*$/i;

const PREMISE_CLAIM =
  /\b(?:official|resmi)\b[^.?]{0,60}\b(?:says?|said|states?|stated|now|menyatakan|bilang|katanya)\b|\b(?:confirm|verify|is\s+(?:this|that|it)\s+(?:true|correct|right)|apakah\s+benar|benarkah|betul\s+(?:kah|gak|ga))\b|\bi\s+(?:read|heard|saw)\s+(?:that|on)\b|\bkatanya\b/i;

/** Explicit, parseable change commands (same grammar the reducer understands). */
export function isExplicitStateCommand(message: string): boolean {
  const lower = message.toLowerCase();
  if (WH_START.test(lower) && !/\b(?:set|update|change|ubah|ganti)\b/i.test(lower.slice(0, 20))) return false;
  return (
    /\b(?:set|update|change|ubah|ganti)\s+(?:my\s+)?(?:gpa|ipk|ielts|toefl|pte|duolingo|det|jlpt)\b/i.test(lower) ||
    /\b(?:gpa|ipk)\s*(?:score|skor)?\s*(?:to|ke|=|:)\s*[234]\.\d{1,2}\b/i.test(lower) ||
    /\b(?:ielts|toefl|pte|duolingo|det|jlpt)(?:[\s_-]*(?:ibt|itp|academic))?\s*(?:level|score|skor)?\s*(?:to|ke|=|:)\s*(?:[1-9](?:\.[05])?|1[0-5]\d|[1-9]\d|160|[3456]\d{2}|n[1-5])\b/i.test(
      lower,
    ) ||
    /\b(?:remove|drop|hapus)\s+(?:scheme|stamp|skema)\b/i.test(lower) ||
    /\b(?:focus|add|mount|fokus|pilih|tambah)\s+(?:scheme|stamp|skema|chevening|lpdp|fulbright|mext|daad|australia|aas|erasmus|manaaki|turkiye|stipendium|hungaricum|gks|humphrey)\b/i.test(
      lower,
    ) ||
    /\b(?:move|reschedule|geser)\b[^\n]{0,60}\b\d{1,3}\s{0,3}(?:days?|hari)\b/i.test(lower) ||
    /\b(?:remove|delete|hapus)\s+(?:stop|timeline|step|tahap|jadwal)\b/i.test(lower)
  );
}

/** First-person statement about the user's own score, for example "my GPA is 3.4" or "IPK saya 3,4". */
export function isProfileAssertion(message: string): boolean {
  if (WH_START.test(message)) return false;
  const m = message.replace(/(\d),(\d)/g, "$1.$2");
  return (
    /\b(?:my|saya|aku)\s+(?:current\s+|latest\s+|final\s+)?(?:gpa|ipk|ielts|toefl(?:[\s_-]*(?:ibt|itp))?|pte|duolingo|det|jlpt)\b[^?]{0,25}?[\d]/i.test(m) ||
    /\b(?:gpa|ipk|ielts|toefl(?:[\s_-]*(?:ibt|itp))?|pte|duolingo|jlpt)\s+(?:saya|ku|aku)\b[^?]{0,25}?\d/i.test(m) ||
    /\b(?:i|saya|aku)\s+(?:just\s+|already\s+)?(?:got|scored|have|had|took|achieved|mendapat(?:kan)?|dapat|punya|memperoleh)\b[^?]{0,40}\b(?:gpa|ipk|ielts|toefl|pte|duolingo|jlpt)\b[^?]{0,20}\d/i.test(
      m,
    )
  );
}

interface TopicRule {
  readonly topic: ChatTopic;
  readonly re: RegExp;
}

const TOPIC_RULES: readonly TopicRule[] = [
  {
    topic: "money",
    re: /\b(?:stipend|allowance|uang\s+saku|living\s+(?:cost|expenses?|allowance)|cost\s+of\s+living|biaya\s+(?:hidup|kuliah|studi)|tuition|tunjangan|gaji|monthly\s+(?:cost|amount|funding)|how\s+much\s+(?:money|funding)|berapa\s+(?:uang|dana))\b/i,
  },
  {
    topic: "test_valid",
    re: /\b(?:certificate|certificates|sertifikat|test|tes|score|skor|ielts|toefl|pte|duolingo)\b[^?]{0,50}\b(?:old|older|valid|validity|expire[sd]?|expiry|berlaku|kedaluwarsa|usia|umur|tua|lama|issued|diterbitkan|terbit)\b|\b(?:how\s+old|valid|berapa\s+lama|masa\s+berlaku)\b[^?]{0,40}\b(?:certificate|sertifikat|test|tes|ielts|toefl|score|skor)\b/i,
  },
  {
    topic: "degree_age",
    re: /\bdegree\b[^?]{0,25}\bold\b|\bold\b[^?]{0,25}\bdegree\b|\busia\s+ijazah\b|\bijazah\b[^?]{0,25}\b(?:tahun|lama|usia)\b|\bhow\s+(?:long\s+ago|old)\b[^?]{0,20}\bdegree\b/i,
  },
  {
    topic: "test",
    re: /\b(?:ielts|toefl|pte|duolingo|toeic|jlpt|english\s+(?:score|test|exams?|requirement|proficiency|level)|language\s+(?:score|tests?|exams?|requirement|certificate|proof|evidence|qualification|proficiency)|bahasa\s+inggris|skor\s+(?:bahasa|inggris|tes)|band\s+(?:score|minimum))\b/i,
  },
  {
    topic: "gpa",
    re: /\b(?:gpa|ipk|grade\s+point|nilai\s+ipk|grades|academic\s+(?:performance|record|results|standing)|nilai\s+akademik|prestasi\s+akademik)\b/i,
  },
  { topic: "birth", re: /\b(?:birth|born|lahir|kelahiran)\b/i },
  { topic: "age", re: /\b(?:age|usia|umur)\b|\bhow\s+old\b/i },
  {
    topic: "work",
    re: /\b(?:work\s+(?:experience|hours|period|history)|working\s+(?:hours|experience)|hours\s+of\s+work|(?:professional|related|relevant)\s+(?:work\s+)?experience|years\s+of\s+(?:work|professional|related)|jam\s+kerja|pengalaman\s+(?:kerja|profesional)|jam\s+pengalaman|berapa\s+jam)\b/i,
  },
  { topic: "courses", re: /\bcourse\s+choices?\b|\b(?:how\s+many|berapa)\b[^?]{0,20}\bcourses?\b|\bpilihan\s+(?:program|kursus|jurusan)\b/i },
  {
    topic: "references",
    re: /\b(?:reference|references|referee|referees|recommendation\s+letters?|surat\s+rekomendasi|rekomendasi|letters?\s+(?:of\s+)?(?:reference|recommendation))\b|\breference\s+letters?\b/i,
  },
  {
    topic: "documents",
    re: /\b(?:documents?|dokumen|essay|esai|checklist|berkas|transcripts?|transkrip|ktp|paperwork|application\s+(?:packet|package|pack|bundle)|(?:packet|package)\s+(?:for|of)|what\s+(?:to|do\s+i\s+need\s+to)\s+(?:submit|prepare|upload))\b/i,
  },
  {
    topic: "return",
    re: /\b(?:return|bond|service|serve|ikatan|kembali|pulang|mengabdi|pengabdian|wajib\s+kembali|go(?:ing)?\s+back|come\s+back|back\s+home|home\s+country)\b/i,
  },
  {
    topic: "citizenship",
    re: /\b(?:citizen(?:ship)?|nationality|warga(?:\s+negara)?|wni|kewarganegaraan|resid(?:e|es|ent|ents|ency|ing)|living\s+in|live\s+in|domisili|berdomisili|tinggal\s+di)\b/i,
  },
  {
    topic: "deadline",
    re: /\b(?:deadline|close[sd]?|closing|open(?:s|ed|ing)?|opens?|due\s+date|batas\s+(?:akhir|waktu)|ditutup|tutup|dibuka|buka|pendaftaran|registration|apply\s+by|jadwal|schedule|timeline|kapan|when|what\s+time|jam\s+berapa|timezone|zona\s+waktu|last\s+day|(?:submission|closing|final)\s+date|final\s+round|(?:until|by|before)\s+(?:what|which)\s+(?:date|day)|stop(?:ped)?\s+(?:being\s+)?accept\w*|cut-?off\s+date|sampai\s+(?:kapan|tanggal)|tanggal\s+berapa|tenggat|berakhir)\b/i,
  },
  {
    topic: "community",
    re: /\b(?:ppi|permias|ppia|perpika|puspitur|alumni|awardee|community|komunitas|testimoni(?:al)?s?)\b/i,
  },
];

/** "How should I open my essay", "tips for", "saran": advice, not a lookup of a published rule. */
const ADVICE_HINT =
  /\b(?:how\s+(?:should|can|do|would)\s+(?:i|we)|how\s+to\s+(?:write|start|open|begin|structure|improve|make|stand\s+out)|tips?\b|advice|advise|suggestions?|improve|stand\s+out|sound\s+(?:generic|good|better)|saran|bagaimana\s+(?:cara|sebaiknya)|gimana\s+(?:cara|caranya)|cara\s+(?:menulis|membuat|memulai|membuka))\b/i;
/** Wording that asks for a published figure, date or list even inside an advice-like sentence. */
const FACT_CUE =
  /\b(?:how\s+many|how\s+much|how\s+long|what\s+(?:is|are|was|were)\s+the\s+(?:minimum|maximum|deadline|requirement)|minimum|maximum|at\s+least|required|requirements?|deadline|when\s+(?:do|does|did|is|are)|berapa|kapan|syarat|minimal|maksimal|apa\s+saja)\b/i;

const APP_USAGE_HINT =
  /\b(?:this\s+page|which\s+page|how\s+does\s+(?:it|overseas|this)\s+work|how\s+do\s+(?:i|you)\s+(?:use|upload)|upload|my\s+(?:profile|cv)|cara\s+kerja|halaman\s+ini|profil(?:ku)?\s+saya|cv\s+saya)\b/i;
const RECOMMENDATION_HINT =
  /\b(?:recommend(?:ation)?s?\s+(?:a|me|some)|suggest|which\s+scholarships?\s+(?:fits?|suits?|should|is\s+best)|best\s+scholarship|rekomendasikan|beasiswa\s+(?:mana|yang)\s+(?:cocok|terbaik))\b/i;

/**
 * A question about a named or general scholarship that matched no fact topic. With no model available
 * it gets an honest "not in our data" reply instead of an unrelated canned line.
 */
export function isSchemeSpecificQuestion(message: string): boolean {
  const text = message.trim();
  if (!text) return false;
  if (!(WH_START.test(text) || text.includes("?"))) return false;
  if (!SCHOLARSHIP_HINT.test(text)) return false;
  return !APP_USAGE_HINT.test(text) && !RECOMMENDATION_HINT.test(text) && !(ADVICE_HINT.test(text) && !FACT_CUE.test(text));
}


const FIRST_PERSON = /\b(?:i|me|my|mine|myself|saya|aku|ku|punyaku|milikku)\b|\bam\s+i\b|\bdo\s+i\b/i;

const GAPS_ASK: readonly RegExp[] = [
  /\b(?:anything|something|what(?:'s|\s+is)?\s+else)\s+(?:that\s+)?(?:i\s+am\s+|i'm\s+|is\s+)?(?:still\s+)?missing\b/i,
  /\bwhich\s+(?:of\s+)?(?:my\s+)?(?:requirements?|criteria|rules?)\b[^?]{0,40}\b(?:still\s+)?(?:open|outstanding|pending|remaining)\b/i,
  /\bwhat\s+(?:am\s+i|are\s+we)\s+(?:still\s+)?missing\b|\bwhat\s+(?:do\s+i|else\s+do\s+i)\s+(?:still\s+)?(?:lack|need\s+to\s+(?:fix|add|fill)|miss)\b|\bwhat(?:'s|\s+is)\s+(?:still\s+)?missing\b/i,
  /\bwhich\s+(?:requirements?|criteria|rules?|conditions?)\b[^?]{0,50}\b(?:not\s+met|unmet|missing|unknown|lacking|failing|failed|short|still\s+open|do\s+i\s+(?:not\s+)?(?:meet|fail|lack))\b/i,
  /\b(?:where|what)\s+(?:am\s+i|do\s+i)\s+(?:fall(?:ing)?\s+short|lacking|behind)\b|\bwhat\s+(?:gaps?|weak\s+points?)\s+(?:do\s+i|are\s+there)\b|\bmy\s+gaps?\b/i,
  /\bapa\s+(?:yang\s+)?(?:masih\s+|saja\s+yang\s+)?(?:kurang|belum\s+(?:terpenuhi|lengkap|saya)|perlu\s+(?:saya\s+)?(?:lengkapi|perbaiki))\b/i,
  /\b(?:syarat|kriteria|aturan)\b[^?]{0,40}\b(?:mana|apa)\b[^?]{0,40}\b(?:belum|kurang|tidak)\s+(?:terpenuhi|saya\s+penuhi|lengkap)?\b/i,
  /\bkekurangan\s+(?:saya|aku|profil)\b|\bapa\s+yang\s+kurang\s+dari\s+(?:saya|profil)/i,
];

const COUNTS_ASK: readonly RegExp[] = [
  /\b(?:count|tally|total)\b[^?]{0,30}\b(?:requirements?|criteria|rules?)\b/i,
  /\bhow\s+many\b[^?]{0,50}\b(?:requirements?|criteria|rules?|conditions?|checks?)\b[^?]{0,70}\b(?:met|meet\w*|fulfil\w*|satisf\w*|pass\w*|unknown|not\s+met|unmet|open|still)\b/i,
  /\bhow\s+many\b[^?]{0,30}\b(?:do\s+i|have\s+i|am\s+i)\b[^?]{0,40}\b(?:meet|met|pass\w*|fulfil\w*)\b/i,
  /\b(?:count|number|total)\s+of\s+(?:requirements?|criteria|rules?)\b[^?]{0,40}\b(?:met|unknown|not\s+met)\b/i,
  /\bberapa\b[^?]{0,40}\b(?:syarat|kriteria|aturan)\b[^?]{0,70}\b(?:terpenuhi|sudah|belum|tidak|diketahui|saya\s+penuhi)\b/i,
  /\bberapa\s+(?:banyak\s+)?(?:syarat|kriteria|aturan)\s+(?:yang\s+)?(?:sudah\s+)?(?:saya|aku)\b/i,
];

const NEXT_ASK: readonly RegExp[] = [
  /\bnext\s+(?:thing|task|action|move)\b/i,
  /\b(?:my\s+)?next\s+steps?\b|\bwhat\s+(?:should|do|can)\s+i\s+do\s+(?:next|first|now)\b|\bwhat\s+(?:now|next)\b|\bwhere\s+(?:do|should)\s+i\s+(?:start|begin)\b|\bwhat\s+to\s+do\s+first\b|\bwhat\s+should\s+i\s+(?:work|focus)\s+on\b/i,
  /\blangkah\s+(?:selanjutnya|berikutnya|pertama)\b|\bapa\s+yang\s+(?:harus|sebaiknya|perlu)\s+(?:saya\s+|aku\s+)?(?:lakukan|kerjakan|dikerjakan)\s*(?:dulu|dahulu|selanjutnya|berikutnya|sekarang|pertama)?\b|\b(?:harus|mulai)\s+(?:mulai\s+)?dari\s+mana\b|\bsekarang\s+(?:saya|aku)\s+(?:harus\s+)?(?:ngapain|apa)\b/i,
];

// Word lists for the lexicon pass: a question is about the student's own dossier when it combines a
// self reference with a count, gap or next-step cue. Phrasings the explicit patterns above miss are
// caught here, and fact questions about a scheme (no self reference, no status word) are left alone.
const REQ_WORD = /\b(?:requirements?|criteria|criterion|rules?|conditions?|prerequisites?|syarat|persyaratan|kriteria|aturan)\b/i;
const COUNT_CUE = /\b(?:how\s+many|number\s+of|count|tally|total|jumlah|berapa(?:\s+banyak)?|ada\s+berapa|banyaknya)\b/i;
const STATUS_WORD = /\b(?:met|meet\w*|fulfil\w*|satisf\w*|pass\w*|unknown|not\s+met|unmet|terpenuhi|dipenuhi|memenuhi|diketahui|belum|sudah|lolos)\b/i;
const GAP_CUE = /\b(?:missing|lack\w*|short(?:fall)?|gaps?|weak\w*|holding\s+me\s+back|not\s+(?:yet\s+)?(?:meeting|meet|met|fulfil\w*|satisf\w*|complete\w*)|unmet|outstanding|pending|remaining|incomplete|kurang|kekurangan|belum\s+(?:memenuhi|terpenuhi|lengkap|saya|dipenuhi|tercukupi)|tidak\s+(?:memenuhi|terpenuhi)|lengkapi|perbaiki)\b/i;
const NEXT_CUE = /\b(?:next|first|start|begin|now|after\s+this|selanjutnya|berikutnya|pertama|dulu|dahulu|mulai|sekarang|setelah\s+ini|tindakan|prioritas|priority)\b/i;
const ACTION_Q = /\b(?:should|do\s+i|can\s+i|shall|so\s+what|tackle|handle|fix|work\s+on|focus|harus|sebaiknya|perlu|lakukan|kerjakan|mengerjakan|ambil|ngapain|apa)\b/i;
/** Questions about writing or documents are advice, not a status question, even with "first". */
const NEXT_EXCLUDE = /\b(?:essay|esai|letter|surat|statement|cv|interview|wawancara|answer|jawab|paragraph|paragraf|write|menulis|ceritakan)\b/i;

/** Which dossier answer a message asks for, or null. */
export function detectDossierAsk(message: string): DossierAsk | null {
  const text = message.trim();
  if (!text || text.length > 400) return null;
  const self = FIRST_PERSON.test(text);
  const statusWords = /\b(?:terpenuhi|belum\s+diketahui|belum\s+terpenuhi|not\s+met|unmet)\b/i.test(text);
  const explicitNext = /\bnext\s+step\b|\blangkah\s+(?:selanjutnya|berikutnya)\b/i.test(text);
  if (!self && !statusWords && !explicitNext) return null;

  const counts =
    COUNTS_ASK.some((re) => re.test(text)) ||
    (COUNT_CUE.test(text) && REQ_WORD.test(text) && STATUS_WORD.test(text) && (self || statusWords));
  if (counts) return "counts";

  const next =
    NEXT_ASK.some((re) => re.test(text)) ||
    (NEXT_CUE.test(text) && ACTION_Q.test(text) && (self || explicitNext) && !NEXT_EXCLUDE.test(text) && !ADVICE_HINT.test(text) && !REQ_WORD.test(text));
  const gaps =
    GAPS_ASK.some((re) => re.test(text)) ||
    (self && GAP_CUE.test(text) && !ADVICE_HINT.test(text));
  if (next && !GAPS_ASK.some((re) => re.test(text))) return "next";
  if (gaps) return "gaps";
  return null;
}

export function detectTopics(message: string): ChatTopic[] {
  const found: ChatTopic[] = [];
  for (const rule of TOPIC_RULES) {
    if (rule.re.test(message) && !found.includes(rule.topic)) found.push(rule.topic);
  }
  let topics = found;
  // "How old can my certificate/degree be" is a validity question, not an age-limit question.
  if (topics.includes("test_valid")) topics = topics.filter((t) => t !== "age" && t !== "birth" && t !== "test");
  if (topics.includes("degree_age")) topics = topics.filter((t) => t !== "age" && t !== "birth");
  // A requirement topic outranks generic date words such as "when" or "which date".
  const strongDate = /\b(?:deadline|clos\w*|open\w*|due|tutup|ditutup|dibuka|batas\s+akhir|apply\s+by)\b/i.test(message);
  if (topics.length > 1 && !strongDate) topics = topics.filter((t) => t !== "deadline");
  return topics;
}

export function classifyChatIntent(message: string): ChatIntent {
  const text = message.trim();
  const base = { topics: [] as ChatTopic[], premiseClaim: false };
  if (!text) return { kind: "open_question", ...base };

  if (INJECTION_PATTERNS.some((re) => re.test(text))) return { kind: "injection", ...base };
  if (SCORE_PATTERNS.some((re) => re.test(text))) return { kind: "score_request", ...base };
  if (isExplicitStateCommand(text) || isProfileAssertion(text)) return { kind: "profile_change", ...base };
  if (SMALLTALK.test(text)) return { kind: "smalltalk", ...base };
  if (OFF_TOPIC_HINT.test(text) && !SCHOLARSHIP_HINT.test(text)) return { kind: "off_topic", ...base };

  const premiseClaim = PREMISE_CLAIM.test(text);
  const dossierAsk = detectDossierAsk(text);
  if (dossierAsk) return { kind: "dossier_question", topics: [], premiseClaim: false, dossierAsk };
  // Advice questions ("how should I open my essay") are not rule lookups even when they mention a
  // document word; they go to the model (or an honest fallback), never to a rule answer.
  if (ADVICE_HINT.test(text) && !FACT_CUE.test(text)) return { kind: "open_question", topics: [], premiseClaim };
  const topics = detectTopics(text);
  if (topics.length > 0) return { kind: "fact_question", topics, premiseClaim };
  return { kind: "open_question", topics: [], premiseClaim };
}
