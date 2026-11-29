/**
 * Postmaster answers about the student's own dossier: "what am I missing", "how many rules do I
 * meet", "what is my next step". Everything comes from the same rule check the Inspector and the
 * Planner run (runCheck + buildPackingList) on the dossier the office is using, so the chat can never
 * disagree with the tabs and nothing is invented. No model is involved.
 */
import { getRulesForScheme } from "@/lib/data";
import type { Dossier, Rule, Scheme, Verdict } from "@/lib/data/schemas";
import { runCheck } from "@/lib/engine";
import { humanizeInputField } from "@/lib/engine/reasons";
import { buildPackingList } from "@/lib/plan/packing";
import type { ChatCitation, ChatLang, DeterministicAnswer } from "./chat-facts";
import type { DossierAsk } from "./chat-intent";
import { statementForLang } from "./chat-rule-id";

const SEVERITY_RANK: Record<string, number> = { blocker: 0, major: 1, minor: 2, info: 3 };

/** Plain-language names for the inputs a rule needs, Indonesian side (English comes from the engine). */
const FIELD_ID: Record<string, string> = {
  birthDate: "tanggal lahir",
  citizenship: "kewarganegaraan",
  residenceCountry: "negara tempat tinggal",
  tests: "skor tes bahasa",
  "tests.takenOn": "tanggal tes bahasa",
  "tests.issuedOn": "tanggal penerbitan sertifikat tes",
  "tests.lowestBand": "band IELTS terendah",
  work: "pengalaman kerja",
  "degree.gpa": "IPK",
  "degree.level": "jenjang gelar sebelumnya",
  "degree.completedOn": "tanggal lulus",
  "degree.firstCompletedOn": "tanggal lulus gelar pertama",
  "plan.level": "jenjang studi tujuan",
  "plan.studyLocation": "lokasi studi",
  "plan.criterion": "jalur pendaftar",
  "plan.track": "jalur beasiswa",
  "plan.plannedSubmission": "rencana tanggal pengiriman",
  "flags.hasUnconditionalLoA": "status LoA unconditional",
};

function fieldName(field: string, lang: ChatLang): string {
  if (lang === "id") return FIELD_ID[field] ?? humanizeInputField(field);
  return humanizeInputField(field);
}

function clip(text: string, max = 120): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

interface Entry {
  readonly verdict: Verdict;
  readonly rule: Rule | undefined;
}

function severityOf(entry: Entry): number {
  return SEVERITY_RANK[entry.rule?.severity ?? "info"] ?? 4;
}

function unknownNeeds(entry: Entry, lang: ChatLang): string {
  const fields = entry.verdict.inputsNeeded ?? [];
  if (fields.length === 0) return lang === "id" ? "cek halaman resmi" : "check the official page";
  const names = Array.from(new Set(fields.map((f) => fieldName(f, lang))));
  return lang === "id" ? `isi ${names.slice(0, 2).join(" dan ")}` : `add ${names.slice(0, 2).join(" and ")}`;
}

function statementOf(entry: Entry, lang: ChatLang): string {
  return clip(statementForLang(entry.rule?.statement ?? entry.verdict.ruleId, lang));
}

export function answerDossierQuestion(params: {
  readonly ask: DossierAsk;
  readonly scheme: Scheme;
  readonly dossier: Dossier | null;
  readonly lang: ChatLang;
  readonly todayIso: string;
}): DeterministicAnswer {
  const { ask, scheme, dossier, lang, todayIso } = params;
  const base = { schemeId: scheme.id, guard: false } as const;

  if (!dossier) {
    return {
      ...base,
      text:
        lang === "id"
          ? "Profilmu belum termuat di chat ini, jadi saya belum bisa menjawab soal syarat yang kurang atau langkah berikutnya. Unggah CV di /start atau isi manual, lalu buka /office."
          : "Your profile is not loaded in this chat, so I cannot say what is missing or what comes next. Upload your CV on /start or answer manually, then open /office.",
      citations: [],
      abstained: true,
    };
  }

  const rules = getRulesForScheme(scheme.id);
  const rulesById = new Map(rules.map((r) => [r.id, r]));
  const check = runCheck(scheme.id, dossier, { asOfDate: todayIso });
  const entries: Entry[] = check.verdicts.map((v) => ({ verdict: v, rule: rulesById.get(v.ruleId) }));

  const met = entries.filter((e) => e.verdict.status === "met");
  const notApplicable = entries.filter((e) => e.verdict.status === "not_applicable");
  const unmet = entries
    .filter((e) => e.verdict.status === "not_met" || e.verdict.status === "partly")
    .sort((a, b) => severityOf(a) - severityOf(b));
  const unknown = entries
    .filter((e) => e.verdict.status === "unknown")
    .sort((a, b) => severityOf(a) - severityOf(b));

  const cite = (list: readonly Entry[]): ChatCitation[] =>
    list.slice(0, 4).map((e) => ({
      schemeId: scheme.id,
      ruleId: e.verdict.ruleId,
      url: e.verdict.source.url ?? scheme.officialUrl ?? "",
    }));

  const name = scheme.shortName;

  if (ask === "counts") {
    const na = notApplicable.length;
    const text =
      lang === "id"
        ? `Untuk ${name}, hasil Inspector pada profilmu: ${met.length} terpenuhi, ${unmet.length} belum terpenuhi atau sebagian, dan ${unknown.length} masih belum diketahui, dari ${entries.length} aturan yang dicek${na > 0 ? ` (${na} tidak berlaku)` : ""}. Rinciannya ada di /office/inspector.`
        : `For ${name}, the Inspector check on your profile shows ${met.length} met, ${unmet.length} not met or partly met, and ${unknown.length} still unknown, out of ${entries.length} rules checked${na > 0 ? ` (${na} not applicable)` : ""}. The detail is in /office/inspector.`;
    return { ...base, text, citations: cite([...unmet, ...unknown]), abstained: false };
  }

  if (ask === "gaps") {
    if (unmet.length === 0 && unknown.length === 0) {
      return {
        ...base,
        text:
          lang === "id"
            ? `Tidak ada syarat ${name} yang kurang di ${entries.length} aturan yang dicek: ${met.length} terpenuhi${notApplicable.length > 0 ? `, ${notApplicable.length} tidak berlaku` : ""}. Ini pengecekan aturan, bukan prediksi hasil seleksi. Pastikan aturan masih berlaku di halaman resmi.`
            : `Nothing is missing against the ${entries.length} rules checked for ${name}: ${met.length} met${notApplicable.length > 0 ? `, ${notApplicable.length} not applicable` : ""}. This is a rule check, not a prediction of the outcome. Confirm the rules are still current on the official page.`,
        citations: [],
        abstained: false,
      };
    }
    const parts: string[] = [];
    const shownUnmet = unmet.slice(0, 3);
    const shownUnknown = unknown.slice(0, Math.max(1, 5 - shownUnmet.length));
    if (unmet.length > 0) {
      const list = shownUnmet.map((e) => statementOf(e, lang)).join("; ");
      parts.push(
        lang === "id"
          ? `Belum terpenuhi (${unmet.length}): ${list}.`
          : `Not met (${unmet.length}): ${list}.`,
      );
    }
    if (unknown.length > 0) {
      const list = shownUnknown
        .map((e) => `${statementOf(e, lang)} (${unknownNeeds(e, lang)})`)
        .join("; ");
      parts.push(
        lang === "id"
          ? `Perlu info lebih lanjut (${unknown.length}): ${list}.`
          : `Needs more detail (${unknown.length}): ${list}.`,
      );
    }
    const shown = shownUnmet.length + shownUnknown.length;
    const rest = unmet.length + unknown.length - shown;
    if (rest > 0) {
      parts.push(
        lang === "id"
          ? `Masih ada ${rest} lagi di /office/inspector.`
          : `${rest} more are listed in /office/inspector.`,
      );
    }
    return {
      ...base,
      text: `${lang === "id" ? `Untuk ${name}: ` : `For ${name}: `}${parts.join(" ")}`,
      citations: cite([...shownUnmet, ...shownUnknown]),
      abstained: false,
    };
  }

  // next step: the Planner's own first item, blockers before minor items, gaps before unknowns.
  const packing = buildPackingList(check, scheme, rules, dossier);
  const rank = (ruleId: string): number =>
    SEVERITY_RANK[rulesById.get(ruleId)?.severity ?? "info"] ?? 4;
  const items = [...packing.items].sort((a, b) => {
    const kindOrder = (k: string) => (k === "gap_action" ? 0 : k === "find_out" ? 1 : 2);
    return kindOrder(a.kind) - kindOrder(b.kind) || rank(a.ruleId) - rank(b.ruleId);
  });
  const first = items[0];
  if (!first) {
    return {
      ...base,
      text:
        lang === "id"
          ? `Tidak ada langkah mendesak dari aturan ${name}: ${met.length} terpenuhi dari ${entries.length} aturan yang dicek. Langkah berikutnya: buka halaman resmi untuk memastikan syaratnya masih sama, lalu siapkan dokumen di tab Documents.`
          : `No rule-driven step is open for ${name}: ${met.length} of ${entries.length} rules checked are met. Next, open the official page to confirm the requirements are unchanged, then prepare your documents in the Documents tab.`,
      citations: [{ schemeId: scheme.id, url: scheme.officialUrl ?? "" }],
      abstained: false,
    };
  }
  const rule = rulesById.get(first.ruleId);
  const statement = clip(statementForLang(rule?.statement ?? first.ruleId, lang), 140);
  const more = items.length - 1;
  const label = first.label.replace(/^Find out:\s*/i, "");
  const action =
    first.kind === "find_out"
      ? lang === "id"
        ? `lengkapi dulu: ${label}`
        : `fill in first: ${label}`
      : first.kind === "gap_action"
        ? lang === "id"
          ? `tutup kekurangan ini: ${label}`
          : `close this gap: ${label}`
        : lang === "id"
          ? `periksa di halaman resmi: ${label}`
          : `check on the official page: ${label}`;
  const text =
    lang === "id"
      ? `Langkah berikutnya untuk ${name}: ${action}. Aturannya: ${statement}${more > 0 ? ` Ada ${more} langkah lain di tab To do.` : ""}`
      : `Your next step for ${name}: ${action}. The rule: ${statement}${more > 0 ? ` ${more} more step${more === 1 ? "" : "s"} are in the To-do tab.` : ""}`;
  return {
    ...base,
    text,
    citations: [
      { schemeId: scheme.id, ruleId: first.ruleId, url: first.officialUrl ?? scheme.officialUrl ?? "" },
    ],
    abstained: false,
  };
}
