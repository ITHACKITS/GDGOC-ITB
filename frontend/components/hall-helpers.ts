import type {
  CheckResult,
  Cycle,
  CycleStatus,
  Dossier,
  Rule,
  Scheme,
  Status,
  Verdict,
} from "@/lib/data/schemas";
import type { SourceChangeStatus } from "@/lib/data/changes";
import { cycleStatus, isCycleClosingSoon } from "@/lib/engine/dates";
import { t } from "@/lib/i18n";
import type { StampCondition, VerdictStatus } from "./types";

export interface HallQueryState {
  readonly view: "hall" | "list";
  readonly place?: string;
  readonly station?: string;
  readonly scheme?: string;
  readonly step?: string;
  readonly why?: string;
}

export type RosterStationId =
  | "postmaster"
  | "inspector"
  | "planner"
  | "telegraphist"
  | "examiner"
  | "cartographer"
  | "community";

export interface RosterAgentDef {
  readonly id: RosterStationId;
  readonly name: string;
  readonly place: string;
  readonly capability: "Rules engine" | "AI assistant" | null;
  readonly shuttered: boolean;
  readonly description: string;
}

/**
 * Exact roster order from desain.md §4.4 & §9.5, with capability labels per spec §0.8:
 * - Inspector, Planner, Telegraphist -> Rules engine
 * - Postmaster, Examiner -> AI assistant (shuttered)
 * - Cartographer -> Rules engine (shuttered)
 * - Consul (community) -> shuttered, no capability line
 */
export const ROSTER_AGENTS: readonly RosterAgentDef[] = [
  {
    id: "postmaster",
    name: "Postmaster",
    place: "Postmaster's Counter",
    capability: "AI assistant",
    shuttered: true,
    description: "Telegram desk for asking questions and proposing dossier or route edits.",
  },
  {
    id: "inspector",
    name: "Inspector",
    place: "Verification Bench",
    capability: "Rules engine",
    shuttered: false,
    description: "Checks your Declaration slip against published requirements and explains each verdict.",
  },
  {
    id: "planner",
    name: "Planner",
    place: "Packing Table",
    capability: "Rules engine",
    shuttered: false,
    description: "Turns Missing, Partly met, and Unknown verdicts into a concrete Packing list.",
  },
  {
    id: "telegraphist",
    name: "Telegraphist",
    place: "Telegraph Booth",
    capability: "Rules engine",
    shuttered: false,
    description: "Places cycle dates and your chosen Packing list actions along one Postal route.",
  },
  {
    id: "examiner",
    name: "Examiner",
    place: "Document Desk",
    capability: "AI assistant",
    shuttered: true,
    description: "Document checklist review on synthetic text files.",
  },
  {
    id: "cartographer",
    name: "Cartographer",
    place: "Chart Table",
    capability: "Rules engine",
    shuttered: true,
    description: "Static destination map and checked city living-cost reference table.",
  },
  {
    id: "community",
    name: "Consul",
    place: "Consular Window",
    capability: null,
    shuttered: true,
    description: "Community notes and peer guidance.",
  },
];

export const KNOWN_PLACES = new Set(["drawer", "album"]);
export const KNOWN_STATIONS = new Set<string>(ROSTER_AGENTS.map((a) => a.id));

export const LEVEL_LABELS: Record<Scheme["level"], string> = {
  master: "Masters",
  doctoral: "PhD",
  master_doctoral: "Masters / PhD",
  bachelor: "Undergraduate",
  non_degree: "Non-degree",
  all: "All levels",
};

export const LEVEL_FILTER_OPTIONS = [
  { value: "all_filter", label: "All" },
  { value: "master", label: "Masters" },
  { value: "doctoral", label: "PhD" },
  { value: "bachelor", label: "Undergraduate" },
  { value: "non_degree", label: "Non-degree" },
] as const;

export const CONDITION_FILTER_OPTIONS = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "closing_soon", label: "Closing soon" },
  { value: "expected", label: "Expected" },
  { value: "closed", label: "Closed" },
  { value: "unconfirmed", label: "Unconfirmed" },
] as const;

export const DESTINATION_LABELS: Record<string, string> = {
  AU: "Australia",
  DE: "Germany",
  EU: "European Union",
  GB: "United Kingdom",
  GLOBAL: "Global (Overseas)",
  HU: "Hungary",
  ID: "Indonesia",
  JP: "Japan",
  KR: "South Korea",
  NZ: "New Zealand",
  TR: "Türkiye",
  US: "United States",
};

export const CRITERION_LABELS: Record<string, string> = {
  umum: "Umum",
  umum_dosen: "Umum — Dosen Tetap",
  cpns_pns: "CPNS / PNS",
  pns_fungsional: "PNS Fungsional",
  tni_polri: "TNI / POLRI",
  afirmasi_papua: "Afirmasi — Putra/Putri Papua",
  afirmasi_daerah: "Afirmasi — Daerah Afirmasi",
  afirmasi_prasejahtera: "Afirmasi — Prasejahtera",
  afirmasi_disabilitas: "Afirmasi — Penyandang Disabilitas",
  goi: "Government of Indonesia (GoI)",
  etg: "Equity Target Groups (ETG)",
  non_targeted: "Non-Targeted",
};

export const SELECT_OPTION_LABELS: Record<string, string> = {
  S2: "S2 / Master's",
  S3: "S3 / Doctoral (PhD)",
  domestic: "Domestic (Indonesia)",
  overseas: "Overseas",
  ID: "Indonesia (WNI)",
  OTHER: "Other country",
  D4: "D4 (Applied Bachelor)",
  S1: "S1 (Bachelor)",
  ...CRITERION_LABELS,
};

export const TEST_DEFINITIONS: readonly {
  readonly code: string;
  readonly label: string;
  readonly scales: readonly string[];
  readonly ordinalValues?: readonly string[];
}[] = [
  { code: "IELTS", label: "IELTS", scales: ["0-9"] },
  { code: "TOEFL_IBT", label: "TOEFL iBT", scales: ["0-120", "1.0-6.0"] },
  { code: "TOEFL_ITP", label: "TOEFL ITP", scales: ["310-677"] },
  { code: "PTE_ACADEMIC", label: "PTE Academic", scales: ["10-90"] },
  { code: "DUOLINGO", label: "Duolingo English Test", scales: ["10-160"] },
  { code: "TOEP", label: "TOEP", scales: ["0-677"] },
  { code: "TOEIC_LR", label: "TOEIC L&R", scales: ["10-990"] },
  { code: "TOEIC_SW", label: "TOEIC S&W", scales: ["0-400"] },
  {
    code: "JLPT",
    label: "JLPT",
    scales: ["N5-N1"],
    ordinalValues: ["N5", "N4", "N3", "N2", "N1"],
  },
];

export const WORK_TYPE_LABELS: Record<
  "full_time" | "part_time" | "voluntary" | "internship",
  string
> = {
  full_time: "Full-time",
  part_time: "Part-time",
  voluntary: "Voluntary",
  internship: "Internship",
};

export function schemeMatchesLevelFilter(scheme: Scheme, filter: string): boolean {
  if (filter === "all_filter") return true;
  if (scheme.level === "all") return true;
  if (filter === "master") {
    return scheme.level === "master" || scheme.level === "master_doctoral";
  }
  if (filter === "doctoral") {
    return scheme.level === "doctoral" || scheme.level === "master_doctoral";
  }
  return scheme.level === filter;
}

export function getStampCondition(cycle: Cycle | undefined, nowIso: string): StampCondition {
  if (!cycle) return "unconfirmed";
  const status: CycleStatus = cycleStatus(cycle, nowIso);
  if (status === "open" && isCycleClosingSoon(cycle, nowIso)) {
    return "closing_soon";
  }
  return status;
}

export function getStampConditionLine(
  scheme: Scheme,
  cycle: Cycle | undefined,
  nowIso: string,
): string {
  if (!cycle) return "Dates not confirmed";
  const status = cycleStatus(cycle, nowIso);
  if (status === "open") {
    if (cycle.closeAt) {
      return `Open until ${cycle.closeAt.slice(0, 10)}`;
    }
    return t("cycle.deadlinesPerProgramme");
  }
  if (status === "closed") {
    if (cycle.closeAt) {
      return `Closed ${cycle.closeAt.slice(0, 10)}`;
    }
    return "Cycle closed";
  }
  if (status === "expected") {
    if (cycle.openAt) {
      return `Opens ${cycle.openAt.slice(0, 10)}`;
    }
    return "Expected cycle";
  }
  if (scheme.id === "daad-epos") {
    return t("cycle.deadlinesPerProgramme");
  }
  return "Dates not confirmed";
}

export function getCycleBannerCopy(
  cycle: Cycle | undefined,
  nowIso: string,
): { text: string; note?: string; dashed: boolean } {
  if (!cycle) {
    return {
      text: t("cycle.unconfirmedBanner"),
      dashed: true,
    };
  }
  const status = cycleStatus(cycle, nowIso);
  const verifiedNote = cycle.verifiedAt
    ? t("cycle.datesVerifiedOn", { date: cycle.verifiedAt })
    : t("cycle.datesNotVerified");

  if (status === "open") {
    const closeDate = cycle.closeAt ? cycle.closeAt.slice(0, 10) : t("cycle.deadlinesPerProgramme");
    return {
      text: cycle.closeAt
        ? t("cycle.openUntil", { date: closeDate, verifiedNote })
        : `${t("cycle.deadlinesPerProgramme")} (${verifiedNote})`,
      note: cycle.note,
      dashed: !cycle.verifiedAt,
    };
  }
  if (status === "closed") {
    const closeDate = cycle.closeAt ? cycle.closeAt.slice(0, 10) : cycle.label;
    return {
      text: t("cycle.closedBanner", { date: closeDate, name: cycle.label }),
      note: cycle.note,
      dashed: true,
    };
  }
  if (status === "expected") {
    const openDate = cycle.openAt ? cycle.openAt.slice(0, 10) : cycle.label;
    return {
      text: t("cycle.expectedBanner", { date: openDate }),
      note: `${verifiedNote}.${cycle.note ? ` ${cycle.note}` : ""}`,
      dashed: true,
    };
  }
  return {
    text: t("cycle.unconfirmedBanner"),
    note: `${verifiedNote}.${cycle.note ? ` ${cycle.note}` : ""}`,
    dashed: true,
  };
}

export function summaryToPostmarkStatus(check: CheckResult): VerdictStatus {
  if (check.summary.tag === "blocked") return "not_met";
  if (check.summary.tag === "needs_info") return "unknown";
  return "met";
}

export function summaryTagHeading(check: CheckResult): string {
  if (check.summary.tag === "blocked") return t("summary.blocked");
  if (check.summary.tag === "needs_info") return t("summary.needs_info");
  return t("summary.no_blockers_found");
}

export function formatUserAnswerForExplain(
  verdict: Verdict,
  rule: Rule | undefined,
  dossier: Dossier,
): string | null {
  const used = verdict.inputsUsed;
  if (verdict.reasonCode === "DONT_KNOW" || verdict.reasonCode === "WAIVER_UNKNOWN") {
    return t("declare.answeredDontKnow");
  }
  if (verdict.reasonCode === "INPUT_MISSING") {
    return null;
  }
  if (used.birthDate) {
    return String(used.birthDate);
  }
  if (used.gpaValue !== undefined && used.gpaScale !== undefined) {
    return `GPA ${String(used.gpaValue)} (scale ${String(used.gpaScale)})`;
  }
  if (used.test && used.score) {
    const band = used.lowestBand ? `, lowest band ${String(used.lowestBand)}` : "";
    return `${String(used.test)} ${String(used.score)}${band}`;
  }
  if (used.test && used.testDate) {
    const fieldLabel = used.dateField === "issuedOn" ? "issued" : "taken";
    return `${String(used.test)} (${fieldLabel} ${String(used.testDate)})`;
  }
  if (used.enteredTests) {
    return String(used.enteredTests);
  }
  if (used.totalHours !== undefined) {
    return `${Number(used.totalHours).toLocaleString("en-US")} hours across ${String(used.spanMonths ?? 0)} months`;
  }
  if (used.readyCount !== undefined && used.totalCount !== undefined) {
    return `${String(used.readyCount)} of ${String(used.totalCount)} documents marked ready`;
  }
  if (used.value !== undefined && used.value !== null) {
    const raw = String(used.value);
    return SELECT_OPTION_LABELS[raw] ?? raw;
  }
  if (used.date !== undefined && used.date !== null) {
    return String(used.date);
  }
  if (used.hasUnconditionalLoA === true) {
    return "Yes — Unconditional Letter of Acceptance";
  }
  if (rule?.params.type === "must_not") {
    const v = dossier.flags?.[rule.params.flag];
    if (v === true) return "Yes";
    if (v === false) return "No";
    if (v === null) return t("declare.answeredDontKnow");
  }
  if (rule?.params.type === "commitment") {
    if (rule.params.noBond) return "Not required (no service bond)";
    const v = dossier.commitments?.[rule.params.key];
    if (v === true) return "Yes, confirmed";
    if (v === false) return "No";
    if (v === null) return t("declare.answeredDontKnow");
  }
  return null;
}

export function getPartlyDetail(verdict: Verdict): string | undefined {
  if (verdict.status !== "partly") return undefined;
  const ready = verdict.inputsUsed.readyCount;
  const total = verdict.inputsUsed.totalCount;
  if (ready !== undefined && total !== undefined) {
    return `${String(ready)} of ${String(total)}`;
  }
  return undefined;
}

export function getDocketLine(query: HallQueryState, scheme: Scheme | undefined): string {
  const schemeName = scheme?.shortName;
  if (query.place === "drawer") {
    return "Step 1 of 5: Choose a stamp — Stamp Drawer";
  }
  if (query.place === "album") {
    return schemeName
      ? t("docket.checkingStep", { scheme: schemeName, step: 5, stepName: t("docket.step.5") })
      : "Step 5 of 5: Mount — Stamp album";
  }
  if (query.station === "inspector" && schemeName) {
    if (query.step === "verdicts") {
      return t("docket.checkingStep", { scheme: schemeName, step: 3, stepName: t("docket.step.3") });
    }
    return t("docket.checkingStep", { scheme: schemeName, step: 2, stepName: t("docket.step.2") });
  }
  if (query.station === "planner") {
    return schemeName
      ? t("docket.checkingStep", { scheme: schemeName, step: 4, stepName: t("docket.step.4") })
      : "Packing Table — Step 4 of 5: Plan";
  }
  if (query.station === "telegraphist") {
    return "Telegraph Booth — Step 4 of 5: Plan (Postal route)";
  }
  if (query.station) {
    const agent = ROSTER_AGENTS.find((a) => a.id === query.station);
    if (agent) return `${agent.place} — ${agent.name}`;
  }
  return query.view === "list"
    ? "Harbour Sorting Hall — List view"
    : "Harbour Sorting Hall";
}

export function getHallPageTitle(query: HallQueryState, scheme: Scheme | undefined): string {
  if (query.place === "drawer") return "Stamp Drawer - Overseas";
  if (query.place === "album") return "Stamp Album - Overseas";
  if (query.station === "inspector") {
    if (scheme && query.step === "verdicts") {
      return query.why
        ? `Inspector's notes - ${scheme.shortName} - Overseas`
        : `Verdicts for ${scheme.shortName} - Overseas`;
    }
    if (scheme) {
      return `Declaration slip - ${scheme.shortName} - Overseas`;
    }
    return "Verification Bench - Overseas";
  }
  if (query.station === "planner") {
    return scheme
      ? `Packing list - ${scheme.shortName} - Overseas`
      : "Packing list - Overseas";
  }
  if (query.station === "telegraphist") {
    return "Postal route - Overseas";
  }
  if (query.station) {
    const agent = ROSTER_AGENTS.find((a) => a.id === query.station);
    if (agent) return `${agent.place} - Overseas`;
  }
  if (query.view === "list") {
    return "List view - Harbour Sorting Hall - Overseas";
  }
  return "Harbour Sorting Hall - Overseas";
}

export function statusWord(status: Status): string {
  return t(`verdict.${status}`);
}

export function getTitleLang(scheme: Scheme): string | undefined {
  return scheme.id === "turkiye-burslari" ? "tr" : undefined;
}

export function formatSourceCheckLabel(status: SourceChangeStatus): string {
  if (status === "changed") return "Source check: changed (simulated)";
  if (status === "unchanged") return "Source check: unchanged (fixture control)";
  return "Source check: unchecked";
}
