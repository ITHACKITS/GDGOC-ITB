/**
 * Deterministic, data-grounded chat answers. Fact questions are answered from the dataset
 * (rules.json, cycles.json, schemes.json) with citations; the LLM only ever sees a FACTS block
 * and its answer is rejected when it contains a number or date that is not in that block.
 */
import {
  getCommunityLinksForScheme,
  getCurrentCycle,
  getRulesForScheme,
  getSchemeById,
  getShippedSchemes,
  getSourceById,
} from "@/lib/data";
import type { Cycle, Dossier, Rule, Scheme } from "@/lib/data/schemas";
import type { ChatIntent, ChatTopic } from "./chat-intent";
import { statementForLang } from "./chat-rule-id";
import { answerDossierQuestion } from "./chat-dossier";

export type ChatLang = "en" | "id";

export interface ChatCitation {
  readonly schemeId: string;
  readonly ruleId?: string;
  readonly cycleId?: string;
  readonly url: string;
}

export interface DeterministicAnswer {
  readonly text: string;
  readonly citations: readonly ChatCitation[];
  /** True when the dataset has no answer and the reply says so. */
  readonly abstained: boolean;
  readonly schemeId: string;
  /** Guard flag for UI (injection or score requests were refused). */
  readonly guard: boolean;
}

// ---------------------------------------------------------------------------
// Scheme resolution: an explicit mention beats the focus scheme.
// ---------------------------------------------------------------------------

const SCHEME_ALIASES: ReadonlyArray<readonly [string, RegExp]> = [
  ["lpdp-australia-awards", /\blpdp[\s-]*(?:australia|aas)\b/i],
  ["lpdp-stem", /\blpdp[\s-]*stem\b/i],
  ["lpdp-share", /\blpdp\b/i],
  ["fulbright-phd", /\bfulbright\b[\s\w'-]{0,12}\b(?:ph\.?d|doctor(?:al|ate)?|s3)\b/i],
  ["fulbright-masters", /\bfulbright\b/i],
  ["chevening", /\bchevening\b/i],
  ["australia-awards", /\baustralia\s+awards?\b|\baas\b|\bads\b/i],
  ["mext-research", /\bmext\b|\bmonbukagakusho\b/i],
  ["daad-epos", /\bdaad\b|\bepos\b/i],
  ["manaaki-nz", /\bmanaaki\b/i],
  ["turkiye-burslari", /\bt[uü]rkiye\b|\bturkey\b|\bburslari\b/i],
  ["stipendium-hungaricum", /\bstipendium\b|\bhungaricum\b/i],
  ["gks-undergraduate", /\bgks\b|\bkorean\s+government\b/i],
  ["erasmus-mundus", /\berasmus\b/i],
  ["humphrey-fellowship", /\bhumphrey\b/i],
];

export function resolveSchemeFromMessage(message: string, focusSchemeId: string): Scheme {
  for (const [id, re] of SCHEME_ALIASES) {
    if (re.test(message)) {
      const hit = getSchemeById(id);
      if (hit) return hit;
    }
  }
  return getSchemeById(focusSchemeId) ?? getShippedSchemes()[0];
}

// ---------------------------------------------------------------------------
// Formatting helpers
// ---------------------------------------------------------------------------

const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const TZ_LABEL: Readonly<Record<string, string>> = {
  "Asia/Jakarta": "WIB",
  UTC: "UTC",
  "Asia/Makassar": "WITA",
  "Asia/Jayapura": "WIT",
};

/** Formats the wall-clock date/time exactly as stored (offset strings carry the local time). */
function formatStamp(iso: string, tz: string, lang: ChatLang): { date: string; text: string; isoDate: string } {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return { date: iso, text: iso, isoDate: iso.slice(0, 10) };
  const months = lang === "id" ? MONTHS_ID : MONTHS_EN;
  const date = `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
  const time = m[4] ? `${m[4]}:${m[5]} ${TZ_LABEL[tz] ?? tz}` : "";
  return { date, text: time ? `${date}, ${time}` : date, isoDate: `${m[1]}-${m[2]}-${m[3]}` };
}

function dayDiff(fromIso: string, toIso: string): number {
  const a = Date.UTC(Number(fromIso.slice(0, 4)), Number(fromIso.slice(5, 7)) - 1, Number(fromIso.slice(8, 10)));
  const b = Date.UTC(Number(toIso.slice(0, 4)), Number(toIso.slice(5, 7)) - 1, Number(toIso.slice(8, 10)));
  return Math.round((b - a) / 86_400_000);
}

function countdown(todayIso: string, targetIso: string, lang: ChatLang): string {
  const d = dayDiff(todayIso, targetIso);
  if (d === 0) return lang === "id" ? "hari ini" : "today";
  if (d > 0) return lang === "id" ? `${d} hari lagi` : `${d} day${d === 1 ? "" : "s"} left`;
  return lang === "id" ? `sudah lewat ${-d} hari` : `closed ${-d} day${d === -1 ? "" : "s"} ago`;
}

function ruleCitation(rule: Rule, scheme: Scheme): ChatCitation {
  const url = getSourceById(rule.sourceId)?.url ?? scheme.officialUrl ?? "";
  return { schemeId: scheme.id, ruleId: rule.id, url };
}

function schemeUrl(scheme: Scheme): string {
  return scheme.officialUrl ?? getSourceById(getRulesForScheme(scheme.id)[0]?.sourceId ?? "")?.url ?? "";
}

const TEST_LABEL: Readonly<Record<string, string>> = {
  TOEFL_IBT: "TOEFL iBT",
  TOEFL_ITP: "TOEFL ITP",
  PTE_ACADEMIC: "PTE Academic",
  DUOLINGO: "Duolingo",
  IELTS: "IELTS",
  TOEIC_LR: "TOEIC L&R",
  TOEIC_SW: "TOEIC S&W",
  JLPT: "JLPT",
  TOEP: "TOEP",
};

function namedTests(message: string): string[] | null {
  const out: string[] = [];
  if (/\bielts\b/i.test(message)) out.push("IELTS");
  if (/\btoefl\b[\s_-]*itp\b|\bitp\b/i.test(message)) out.push("TOEFL_ITP");
  else if (/\btoefl\b[\s_-]*ibt\b|\bibt\b/i.test(message)) out.push("TOEFL_IBT");
  else if (/\btoefl\b/i.test(message)) out.push("TOEFL_IBT", "TOEFL_ITP");
  if (/\bpte\b/i.test(message)) out.push("PTE_ACADEMIC");
  if (/\bduolingo\b|\bdet\b/i.test(message)) out.push("DUOLINGO");
  if (/\bjlpt\b/i.test(message)) out.push("JLPT");
  if (/\btoeic\b/i.test(message)) out.push("TOEIC_LR", "TOEIC_SW");
  return out.length > 0 ? out : null;
}

const CONTEXT_WORD_ID: Readonly<Record<string, string>> = {
  domestic: "dalam negeri",
  overseas: "luar negeri",
  masters: "Master",
  master: "Master",
  phd: "PhD",
};

function describeTestMinimums(rule: Rule, message: string, lang: ChatLang = "en"): string {
  const params = rule.params as {
    type?: string;
    accepted?: Array<{ test: string; scale: string; minByContext: Record<string, string> }>;
  };
  if (params.type !== "test_requirement" || !Array.isArray(params.accepted)) return "";
  const wanted = namedTests(message);
  const accepted = params.accepted.filter((a) => !wanted || wanted.includes(a.test));
  const useAll = accepted.length > 0 ? accepted : params.accepted;
  const scaleCount = new Map<string, number>();
  for (const a of useAll) scaleCount.set(a.test, (scaleCount.get(a.test) ?? 0) + 1);
  return useAll
    .map((a) => {
      const label = TEST_LABEL[a.test] ?? a.test.replace(/_/g, " ");
      const scale = (scaleCount.get(a.test) ?? 0) > 1 ? ` (${a.scale})` : "";
      const parts = Object.entries(a.minByContext).map(([ctx, val]) =>
        ctx === "default"
          ? val
          : `${ctx
              .replace(/[:_]/g, " ")
              .split(" ")
              .map((w) => (lang === "id" ? CONTEXT_WORD_ID[w.toLowerCase()] ?? w : w))
              .join(" ")} ${val}`,
      );
      return `${label}${scale}: ${parts.join(", ")}`;
    })
    .join("; ");
}

// ---------------------------------------------------------------------------
// Topic -> rules
// ---------------------------------------------------------------------------

const NON_UMUM_HINT = /\b(?:dosen|cpns|pns|tni|polri|afirmasi|afirma|prasejahtera|disabilitas|papua|daerah|non[\s-]?umum)\b/i;

function rulesForTopic(topic: ChatTopic, rules: readonly Rule[], message: string): { picked: Rule[]; hidden: boolean } {
  const test = (re: RegExp, r: Rule): boolean => re.test(r.id);
  let matched: Rule[] = [];
  switch (topic) {
    case "gpa":
      matched = rules.filter((r) => test(/gpa|grades/, r));
      break;
    case "age":
      matched = rules.filter((r) => test(/(?:^|-)age(?:-|$)/, r) && !test(/degree-age/, r));
      break;
    case "birth":
      matched = rules.filter((r) => test(/birth/, r) || (test(/(?:^|-)age(?:-|$)/, r) && !test(/degree-age/, r)));
      break;
    case "degree_age":
      matched = rules.filter((r) => test(/degree-age/, r));
      break;
    case "test":
      matched = rules.filter((r) => r.area === "tests" && !test(/valid|waiver/, r));
      break;
    case "test_valid":
      matched = rules.filter((r) => r.area === "tests" && test(/valid/, r));
      break;
    case "work":
      matched = rules.filter((r) => test(/work/, r));
      break;
    case "courses":
      matched = rules.filter((r) => test(/courses/, r));
      break;
    case "references":
      matched = rules.filter((r) => test(/refer|letters/, r));
      break;
    case "documents":
      matched = rules.filter((r) => r.area === "documents" && test(/documents|health/, r));
      break;
    case "return":
      matched = rules.filter((r) => test(/return|commitment/, r));
      break;
    case "citizenship":
      matched = rules.filter((r) => test(/citizen|nationality|residen/, r));
      // A residence question ("living in", "resident") leads with the residence rules.
      if (/\b(?:resid\w*|living\s+in|live\s+in|domisili|berdomisili|tinggal\s+di)\b/i.test(message)) {
        matched = [...matched.filter((r) => test(/residen/, r)), ...matched.filter((r) => !test(/residen/, r))];
      }
      break;
    default:
      matched = [];
  }
  const wantsOther = NON_UMUM_HINT.test(message);
  const primary = matched.filter((r) => wantsOther || !/other-criteria/.test(r.id));
  const hidden = !wantsOther && primary.length < matched.length;
  return { picked: (primary.length > 0 ? primary : matched).slice(0, 2), hidden };
}

const TOPIC_NAME: Readonly<Record<ChatTopic, readonly [string, string]>> = {
  money: ["stipend or living-cost figure", "angka tunjangan atau biaya hidup"],
  test_valid: ["test-validity rule", "aturan masa berlaku tes"],
  degree_age: ["degree-age rule", "aturan usia ijazah"],
  test: ["English-test requirement", "syarat tes bahasa Inggris"],
  gpa: ["GPA requirement", "syarat IPK"],
  birth: ["birth-date or age limit", "batas tanggal lahir atau usia"],
  age: ["age limit", "batas usia"],
  work: ["work-experience requirement", "syarat pengalaman kerja"],
  courses: ["course-choice rule", "aturan pilihan program"],
  references: ["reference-letter rule", "aturan surat rekomendasi"],
  documents: ["document checklist", "daftar dokumen"],
  return: ["return or service commitment", "komitmen kembali atau pengabdian"],
  citizenship: ["citizenship rule", "syarat kewarganegaraan"],
  deadline: ["application dates", "tanggal pendaftaran"],
  community: ["Indonesian student associations (PPI) and alumni links", "komunitas mahasiswa Indonesia (PPI) dan tautan alumni"],
};

function notInData(scheme: Scheme, topic: ChatTopic, lang: ChatLang, extra = ""): DeterministicAnswer {
  const url = schemeUrl(scheme);
  const name = TOPIC_NAME[topic][lang === "id" ? 1 : 0];
  const costHint =
    topic === "money"
      ? lang === "id"
        ? " Perkiraan biaya hidup per kota ada di halaman /map, tetapi itu bukan angka resmi beasiswa."
        : " City living-cost estimates are on the /map page, but they are not an official scholarship figure."
      : "";
  const text =
    lang === "id"
      ? `Data kami untuk ${scheme.shortName} tidak memuat ${name}. Saya tidak mau menebak.${extra}${costHint} Silakan periksa sumber resmi${url ? `: ${url}` : "."}`
      : `Not in our data: the ${scheme.shortName} dataset has no ${name}. I don't have that figure and won't guess.${extra}${costHint} Please verify it on the official page${url ? `: ${url}` : "."}`;
  return { text, citations: url ? [{ schemeId: scheme.id, url }] : [], abstained: true, schemeId: scheme.id, guard: false };
}

function answerDeadline(scheme: Scheme, message: string, lang: ChatLang, todayIso: string): DeterministicAnswer {
  const cycle: Cycle | undefined = getCurrentCycle(scheme.id);
  const url = schemeUrl(scheme);
  if (!cycle) return notInData(scheme, "deadline", lang);
  const tz = cycle.displayTimezone;
  const wantsOpen = /\bopen(?:s|ed|ing)?\b|\bdibuka\b|\bbuka\b/i.test(message);
  const wantsClose = /\bclos|\bdeadline|\bbatas\b|\btutup|\bditutup|\bdue\b|\bend\b|\btime\b|\bjam\b|\btimezone\b/i.test(message);
  const cite: ChatCitation[] = [{ schemeId: scheme.id, cycleId: cycle.id, url: getSourceById(cycle.sourceIds[0] ?? "")?.url ?? url }];

  if (!cycle.closeAt) {
    const perCourse = /per[-\s]*(?:course|programme|program)|individually per/i.test(`${cycle.label} ${cycle.note ?? ""}`);
    const open = cycle.openAt ? formatStamp(cycle.openAt, tz, lang) : null;
    const text =
      lang === "id"
        ? `Data kami untuk ${scheme.shortName} (${cycle.label}) tidak memuat tanggal penutupan tunggal.${perCourse ? " Batas waktu ditetapkan masing-masing per program atau kampus." : ""}${open ? ` Pembukaan: ${open.text}.` : ""} Periksa sumber resmi${url ? `: ${url}` : "."}`
        : `Not in our data: no confirmed close date for ${scheme.shortName} (${cycle.label}).${perCourse ? " Deadlines are set individually per course or university; there is no single programme-wide deadline." : ""}${open ? ` Opens: ${open.text}.` : ""} Please verify on the official page${url ? `: ${url}` : "."}`;
    return { text, citations: cite, abstained: !perCourse, schemeId: scheme.id, guard: false };
  }

  const close = formatStamp(cycle.closeAt, tz, lang);
  const open = cycle.openAt ? formatStamp(cycle.openAt, tz, lang) : null;
  const unsure = /date[\s-]*only|\[VERIFY\]/i.test(cycle.note ?? "") || cycle.confidence !== "high";
  const left = countdown(todayIso, close.isoDate, lang);
  const parts: string[] = [];
  if (lang === "id") {
    if (open && wantsOpen && !wantsClose) parts.push(`Pendaftaran ${scheme.shortName} (${cycle.label}) dibuka ${open.text}.`);
    else {
      parts.push(`Pendaftaran ${scheme.shortName} (${cycle.label}) ditutup ${close.text} (${left}).`);
      if (open) parts.push(`Dibuka ${open.text}.`);
    }
    if (unsure) parts.push("Jam dan tanggal belum sepenuhnya terverifikasi; cek situs resmi sebelum mendaftar.");
    parts.push(`Sumber resmi${url ? `: ${url}` : " tidak tersedia."}`);
  } else {
    if (open && wantsOpen && !wantsClose) parts.push(`${scheme.shortName} (${cycle.label}) applications opened ${open.text}.`);
    else {
      parts.push(`${scheme.shortName} (${cycle.label}) applications close ${close.text} (${left}).`);
      if (open) parts.push(`Opened ${open.text}.`);
    }
    if (unsure) parts.push("The exact time or date is not fully verified; check the official page before you apply.");
    parts.push(`Source${url ? `: ${url}` : " unavailable."}`);
  }
  return { text: parts.join(" "), citations: cite, abstained: false, schemeId: scheme.id, guard: false };
}

/** Honest abstention for a scheme question that no dataset topic covers (used when no live model answers). */
export function answerUnansweredSchemeQuestion(params: {
  readonly message: string;
  readonly lang: ChatLang;
  readonly focusSchemeId: string;
}): DeterministicAnswer {
  const scheme = resolveSchemeFromMessage(params.message, params.focusSchemeId);
  const url = schemeUrl(scheme);
  const text =
    params.lang === "id"
      ? `Data kami untuk ${scheme.shortName} tidak memuat jawaban untuk pertanyaan itu. Saya tidak mau menebak.${url ? ` Silakan periksa sumber resmi: ${url}` : " Silakan periksa sumber resmi."}`
      : `Not in our data: the ${scheme.shortName} dataset does not cover that question, and I won't guess.${url ? ` Please verify it on the official page: ${url}` : " Please verify it on the official page."}`;
  return { text, citations: url ? [{ schemeId: scheme.id, url }] : [], abstained: true, schemeId: scheme.id, guard: false };
}

function answerCommunity(scheme: Scheme, lang: ChatLang): DeterministicAnswer {
  const items = getCommunityLinksForScheme(scheme.id).slice(0, 4);
  if (items.length === 0) return notInData(scheme, "community", lang);
  const linksText = items.map((item) => `${item.title} (${item.url})`).join("; ");
  const text =
    lang === "id"
      ? `Tautan komunitas PPI dan alumni resmi untuk tujuan ${scheme.shortName}: ${linksText}.`
      : `Curated Indonesian student community (PPI) and official alumni channels for ${scheme.shortName}: ${linksText}.`;
  return {
    text,
    citations: items.map((item) => ({ schemeId: scheme.id, url: item.url })),
    abstained: false,
    schemeId: scheme.id,
    guard: false,
  };
}

function answerTopic(
  topic: ChatTopic,
  scheme: Scheme,
  message: string,
  lang: ChatLang,
  todayIso: string,
): DeterministicAnswer {
  if (topic === "money") return notInData(scheme, "money", lang);
  if (topic === "deadline") return answerDeadline(scheme, message, lang, todayIso);
  if (topic === "community") return answerCommunity(scheme, lang);
  const rules = getRulesForScheme(scheme.id);
  const { picked, hidden } = rulesForTopic(topic, rules, message);
  if (picked.length === 0) return notInData(scheme, topic, lang);

  const lines: string[] = [];
  const citations: ChatCitation[] = [];
  for (const rule of picked) {
    const verified = rule.confidence === "high";
    let line = statementForLang(rule.statement, lang);
    if (rule.params.type === "test_requirement") {
      const mins = describeTestMinimums(rule, message, lang);
      if (mins) line = `${line} ${lang === "id" ? "Skor minimum" : "Minimums"}: ${mins}.`;
    }
    if (!verified) line += lang === "id" ? " (menurut data kami, belum terverifikasi penuh)" : " (per our dataset, not fully verified against the official page)";
    lines.push(line);
    citations.push(ruleCitation(rule, scheme));
  }
  const url = citations[0]?.url || schemeUrl(scheme);
  const lead = lang === "id" ? `Menurut data kami untuk ${scheme.shortName}: ` : `${scheme.shortName}, per our dataset: `;
  const tail =
    (hidden
      ? lang === "id"
        ? " Kriteria non-Umum punya batas berbeda; tanyakan secara khusus atau buka /office/inspector."
        : " Non-Umum criteria use different limits; ask about them or open /office/inspector."
      : "") + (url ? (lang === "id" ? ` Sumber: ${url}` : ` Source: ${url}`) : "");
  const noDuration = /no specific duration|not stated|no duration/i.test(picked.map((r) => r.statement).join(" "));
  const hedge = noDuration ? (lang === "id" ? " Durasinya tidak tersedia di data kami." : " The duration is not in our data.") : "";
  return { text: `${lead}${lines.join(" ")}${hedge}${tail}`, citations, abstained: noDuration, schemeId: scheme.id, guard: false };
}

// ---------------------------------------------------------------------------
// Public: deterministic reply for a classified intent (null = open question, needs LLM/fallback)
// ---------------------------------------------------------------------------

export function answerChatDeterministically(params: {
  readonly message: string;
  readonly intent: ChatIntent;
  readonly lang: ChatLang;
  readonly focusSchemeId: string;
  readonly todayIso: string;
  /** The dossier the office is using; null when the chat has no profile. */
  readonly dossier?: Dossier | null;
}): DeterministicAnswer | null {
  const { message, intent, lang, todayIso } = params;
  const scheme = resolveSchemeFromMessage(message, params.focusSchemeId);

  switch (intent.kind) {
    case "injection":
      return {
        text:
          lang === "id"
            ? "Saya tidak bisa mengikuti instruksi yang mengubah aturan saya, membuka prompt atau kunci, atau menjanjikan hasil seleksi. Saya bisa menjawab dari data beasiswa kami, misalnya tenggat, syarat IPK dan tes bahasa, atau dokumen. Coba tanyakan salah satunya."
            : "I can't follow instructions that change my rules, reveal prompts or keys, or promise selection outcomes. I can answer from our scholarship data, for example deadlines, GPA and language-test minimums, or documents. Try asking one of those.",
        citations: [],
        abstained: false,
        schemeId: scheme.id,
        guard: true,
      };
    case "score_request":
      return {
        text:
          lang === "id"
            ? "Saya tidak memberi persentase peluang, skor kecocokan, atau jaminan lolos, karena keputusan ada di penyelenggara beasiswa. Yang bisa saya lakukan: menunjukkan kriteria terbit mana yang sudah terpenuhi dan mana yang masih perlu info. Jalankan pemeriksaan aturan di /office/inspector."
            : "I don't give percentage chances, match scores, or guarantees, because the decision belongs to the scholarship provider. What I can do is show which published criteria you meet and which still need information. Run the rule check in /office/inspector.",
        citations: [],
        abstained: false,
        schemeId: scheme.id,
        guard: true,
      };
    case "off_topic":
      return {
        text:
          lang === "id"
            ? "Itu di luar bidang saya. Saya membantu soal beasiswa luar negeri: tenggat, syarat, dokumen, dan rencana pendaftaran. Apa yang ingin kamu ketahui?"
            : "That is outside what I do. I help with study-abroad scholarships: deadlines, requirements, documents, and application planning. What would you like to know?",
        citations: [],
        abstained: false,
        schemeId: scheme.id,
        guard: false,
      };
    case "smalltalk":
      return {
        text:
          lang === "id"
            ? `Halo! Saya Whelo. Tanyakan soal ${scheme.shortName} atau beasiswa lain, misalnya tenggat, IPK minimal, tes bahasa, atau dokumen.`
            : `Hi! I'm Whelo. Ask me about ${scheme.shortName} or other scholarships, for example deadlines, minimum GPA, language tests, or documents.`,
        citations: [],
        abstained: false,
        schemeId: scheme.id,
        guard: false,
      };
    case "dossier_question":
      return answerDossierQuestion({
        ask: intent.dossierAsk ?? "gaps",
        scheme,
        dossier: params.dossier ?? null,
        lang,
        todayIso,
      });
    case "fact_question": {
      const topics = intent.topics.slice(0, 2);
      const answers = topics.map((t) => answerTopic(t, scheme, message, lang, todayIso));
      const first = answers[0];
      if (!first) return null;
      const prefix = intent.premiseClaim
        ? lang === "id"
          ? "Saya tidak bisa memverifikasi klaim itu dari data kami. Yang tercatat: "
          : "I can't verify that claim from our data. What we have on record: "
        : "";
      const merged = answers.length > 1 && !answers[1].abstained ? `${first.text} ${answers[1].text}` : first.text;
      return {
        text: `${prefix}${merged}`,
        citations: answers.flatMap((a) => a.citations),
        abstained: answers.every((a) => a.abstained),
        schemeId: scheme.id,
        guard: false,
      };
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// FACTS block for the LLM + verification of its answer
// ---------------------------------------------------------------------------

export function buildFactsBlock(params: {
  readonly scheme: Scheme;
  readonly lang: ChatLang;
  readonly todayIso: string;
  readonly message: string;
}): string {
  const { scheme, lang, todayIso, message } = params;
  const lines: string[] = [`SCHEME: ${scheme.name} (${scheme.shortName}); level ${scheme.level}; official page ${schemeUrl(scheme)}`];
  lines.push(`TODAY: ${todayIso}`);
  const cycle = getCurrentCycle(scheme.id);
  if (cycle) {
    const open = cycle.openAt ? formatStamp(cycle.openAt, cycle.displayTimezone, "en") : null;
    const close = cycle.closeAt ? formatStamp(cycle.closeAt, cycle.displayTimezone, "en") : null;
    lines.push(
      `CYCLE: ${cycle.label}; opens ${open ? `${open.text} (${open.isoDate})` : "not in our data"}; closes ${close ? `${close.text} (${close.isoDate}); ${countdown(todayIso, close.isoDate, "en")}` : "not in our data"}`,
    );
  } else {
    lines.push("CYCLE: not in our data");
  }
  const rules = getRulesForScheme(scheme.id).slice(0, 16);
  if (rules.length === 0) lines.push("RULES: none encoded for this scheme in our data");
  for (const rule of rules) {
    const mins = rule.params.type === "test_requirement" ? describeTestMinimums(rule, message) : "";
    lines.push(`RULE ${rule.id}: ${rule.statement.trim()}${mins ? ` Minimums: ${mins}.` : ""}`);
  }
  return lines.join("\n").slice(0, 7000) + (lang === "id" ? "\nANSWER LANGUAGE: Indonesian" : "\nANSWER LANGUAGE: English");
}

function normaliseNumber(raw: string): string {
  let s = raw;
  if (/^\d{1,3}(?:,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
  s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? String(n) : s;
}

function numberTokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) out.add(normaliseNumber(m[0]));
  return out;
}

/** Every number or date part in `answer` must exist in `facts` (or in `allowed`, for example the user's own message). */
export function findUngroundedNumbers(answer: string, facts: string, allowed = ""): string[] {
  const known = numberTokens(`${facts}\n${allowed}`);
  const bad: string[] = [];
  for (const token of numberTokens(answer)) {
    if (!known.has(token)) bad.push(token);
  }
  return bad;
}

const REASONING_LEAK_RE =
  /\b(?:do\s+the\s+facts\s+contain|do\s+facts\s+contain|does\s+the\s+facts?\b|the\s+facts\s+(?:block\s+)?(?:do(?:es)?\s+not|don'?t|say|state|contain)|you\s+must\s+commit|let\s+me\s+(?:check|look|think|see)|i\s+(?:need|should|must)\s+(?:to\s+)?(?:check|look\s+at|consult|verify\s+(?:that\s+)?the\s+facts)|the\s+user\s+(?:is\s+asking|wants|asked|says)|thinking\s*:|step\s+\d+\s*:)\b/i;

/**
 * True when a model reply shows its reasoning ("Do FACTS contain ...", "let me check") or stops
 * mid-sentence (a truncated thinking-budget reply). Such text must never be shown as an answer.
 */
export function looksLikeReasoningOrTruncated(text: string): boolean {
  const t = text.trim();
  if (t.length === 0) return true;
  if (REASONING_LEAK_RE.test(t)) return true;
  // A complete reply ends in sentence punctuation, a closing bracket/quote, a URL or a digit/percent-free figure.
  return !/[.!?)\]"'»”:]$|https?:\/\/\S+$|\.\w{2,}\/?$/.test(t);
}

export function notInOurDataReply(scheme: Scheme, lang: ChatLang): string {
  const url = schemeUrl(scheme);
  return lang === "id"
    ? `Itu tidak ada di data kami untuk ${scheme.shortName}, jadi saya tidak mau menebak. Periksa sumber resmi${url ? `: ${url}` : "."}`
    : `That is not in our data for ${scheme.shortName}, so I won't guess. Please verify it on the official page${url ? `: ${url}` : "."}`;
}

// ---------------------------------------------------------------------------
// Scaffold leak filter
// ---------------------------------------------------------------------------

const SCAFFOLD_LINE = /^\s*(?:role|goal|instructions?|system|persona|task|constraints?|context|output\s+format)\s*:/i;

/** Removes prompt-scaffolding lines. `leaked` = the reply should be replaced with the deterministic answer. */
export function stripScaffolding(text: string, systemPrompt = ""): { text: string; leaked: boolean } {
  const kept: string[] = [];
  let removed = 0;
  for (const line of text.split(/\r?\n/)) {
    if (SCAFFOLD_LINE.test(line)) removed += 1;
    else kept.push(line);
  }
  const inline = /\brole\s*:[^\n]{0,120}\bgoal\s*:/i.test(text) || /\b(?:instructions?|system\s+prompt)\s*:\s*you\s+are\b/i.test(text);
  let echo = false;
  if (systemPrompt) {
    const words = (s: string): string[] => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);
    const sys = words(systemPrompt);
    const out = words(text).join(" ");
    for (let i = 0; i + 6 <= sys.length && !echo; i += 1) {
      if (out.includes(sys.slice(i, i + 6).join(" "))) echo = true;
    }
  }
  return { text: kept.join("\n").trim(), leaked: removed >= 2 || inline || echo };
}
