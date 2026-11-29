"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ScholarshipCandidate } from "@/app/api/run/route";
import {
  getCurrentCycle,
  getProviderById,
  getRuleById,
  getSchemeById,
} from "@/lib/data";
import { AgentOffice3DFrame, type VoyagePhase } from "@/components/AgentOffice3DFrame";
import { PageTransition } from "@/components/PageTransition";
import { useIsReducedMotion } from "@/components/PostcardArt";
import { TopBar } from "@/components/TopBar";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import {
  loadSoundEnabled,
  playArrivalChime,
  saveSoundEnabled,
  startOceanAmbience,
  type OceanAmbience,
  type OceanMode,
} from "@/lib/voyage-audio";
import { getFallbackMediaForPlan, getSchemePortalScreenshot } from "@/lib/scheme-media";
import { useTimeTheme } from "@/lib/time-theme";
import "@/styles/workspace-overhaul.css";
import {
  buildLocalRunEvents,
  computeAgentOutputs,
  countVerdictsByStatus,
  createInitialOfficeState,
  getInMemoryCv,
  loadActiveRunSession,
  reduceOfficeEvent,
  saveActiveRunSession,
  type ActiveRunSession,
  type AgentId,
  type OfficeEvent,
  type OfficeState,
  type StartAnswers,
  type TabAgentId,
} from "@/components/workspace-runtime";

const LIVE_OUTPUTS_SESSION_KEY = "overseas.live_outputs";

type OfficePhase = "screening" | "selecting" | "delegating" | "complete";

// The voyage story around the agent run: the crew boards at the home island and sets
// sail, the picker opens at sea, the crew sails to the chosen destination and docks.
// These are minimum on-screen times, so a fast backend never cuts the story short;
// a slow one simply keeps the ship sailing. `depart` and `arrive` match DEPART_S and
// ARRIVE_S in public/agent-office/js/voyage.js.
/** Progress dots in the voyage pill: home port → under way → landfall → docked. */
const VOYAGE_TRACK_STEPS = [0, 1, 2, 3] as const;
const VOYAGE_STEP: Record<VoyagePhase, number> = {
  docked: 0,
  departing: 1,
  atSea: 1,
  crossing: 1,
  arriving: 2,
  arrived: 3,
};

/** Little bubbles that rise and pop around the arrival caption as it appears. */
const ARRIVAL_BUBBLES = [
  { x: "8%", size: 10, delay: 80 },
  { x: "22%", size: 6, delay: 220 },
  { x: "47%", size: 12, delay: 140 },
  { x: "68%", size: 7, delay: 300 },
  { x: "84%", size: 9, delay: 60 },
  { x: "94%", size: 5, delay: 260 },
] as const;

/** The voyage pill pops away first; the arrival caption bubbles up after it (matches CSS). */
const ARRIVAL_CAPTION_DELAY_MS = 650;

/** Length of the "film ending" played before opening the results; matches ws-film-end CSS. */
const FILM_END_MS = 2600;

const VOYAGE_TIMING_MS = {
  boardingMin: 6000, // from arrival on the page: crew walks aboard and is briefed
  depart: 4500, // gangway up, sails set, leaving the home island
  crossingMin: 14000, // from the user's pick: under way to the destination
  arrive: 4000, // the destination comes alongside and the sails furl
} as const;

const VOYAGE_STATUS: Record<AppLanguage, (phase: VoyagePhase, destination: string) => string> = {
  en: (phase, dest) =>
    ({
      docked: "Moored in Indonesia · crew boarding",
      departing: "Setting sail from Indonesia",
      atSea: "At sea · select your scholarship",
      crossing: `Sailing to ${dest}`,
      arriving: `Approaching ${dest}`,
      arrived: `Docked in ${dest}`,
    })[phase],
  id: (phase, dest) =>
    ({
      docked: "Berlabuh di Indonesia · awak naik dek",
      departing: "Bertolak dari Indonesia",
      atSea: "Di laut lepas · pilih beasiswa tujuan",
      crossing: `Berlayar ke ${dest}`,
      arriving: `Mendekati ${dest}`,
      arrived: `Berlabuh di ${dest}`,
    })[phase],
};

// Non-visual contract label registry preserving unit-test & accessible landmark invariants
const OFFICE_CONTRACT_LABELS = {
  heading: "Your team is checking.",
  skip: "Skip animation",
  openResults: "Open results",
  cancel: "Cancel",
  tryAgain: "Try again",
  simulated: "Simulated",
} as const;

function AnchorIcon({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="4.75" r="2.25" stroke="currentColor" strokeWidth="2.1" />
      <path
        d="M8.25 9.5h7.5M12 7v13.2"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M5.2 13.8C5.2 18.2 8.2 20.4 12 20.4C15.8 20.4 18.8 18.2 18.8 13.8"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
      />
      <polygon points="5.2,10.8 2.6,14.8 5.2,13.7 7.8,14.8" fill="currentColor" />
      <polygon points="18.8,10.8 16.2,14.8 18.8,13.7 21.4,14.8" fill="currentColor" />
    </svg>
  );
}

function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" />
      {on ? (
        <path
          d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      ) : (
        <path d="M16 9.5l5 5M21 9.5l-5 5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      )}
    </svg>
  );
}

const SCHEME_COVERAGE_HIGHLIGHTS: Readonly<
  Record<string, { en: readonly string[]; id: readonly string[] }>
> = {
  "lpdp-share": {
    en: ["Full tuition & registration", "Monthly living allowance", "Return airfare & visa", "Health insurance & thesis grant"],
    id: ["SPP & pendaftaran penuh", "Biaya hidup bulanan", "Tiket pesawat PP & visa", "Asuransi kesehatan & dana tesis"],
  },
  "lpdp-stem": {
    en: ["Full tuition & book allowance", "Monthly living stipend", "Return airfare & arrival fund", "Research & seminar grant"],
    id: ["SPP & tunjangan buku penuh", "Tunjangan hidup bulanan", "Tiket PP & dana kedatangan", "Dana penelitian & seminar"],
  },
  chevening: {
    en: ["UK Master tuition (cap applies to MBA)", "Monthly living stipend", "Return economy flights", "UK visa & arrival allowance"],
    id: ["SPP S2 Inggris (batas khusus MBA)", "Biaya hidup bulanan", "Tiket pesawat pulang pergi", "Visa Inggris & tunjangan kedatangan"],
  },
  "fulbright-masters": {
    en: ["US tuition & academic fees", "Monthly living stipend", "Round-trip airfare", "J-1 visa & health coverage"],
    id: ["SPP & biaya akademik AS", "Biaya hidup bulanan", "Tiket pesawat pulang pergi", "Visa J-1 & asuransi kesehatan"],
  },
  "australia-awards": {
    en: ["Full Australian tuition", "Living allowance (CLE)", "Return airfare & OSHC health cover", "Pre-departure English training"],
    id: ["SPP penuh di Australia", "Tunjangan hidup (CLE)", "Tiket PP & asuransi OSHC", "Pelatihan bahasa pra-keberangkatan"],
  },
  "mext-research": {
    en: ["Full national university tuition exemption", "Monthly MEXT stipend (JPY 143k to 145k)", "Round-trip flight to Japan", "No post-study bond required"],
    id: ["Pembebasan SPP universitas negeri", "Uang saku MEXT bulanan (JPY 143rb hingga 145rb)", "Tiket pesawat PP ke Jepang", "Tanpa ikatan dinas wajib"],
  },
  "daad-epos": {
    en: ["Monthly stipend (EUR 934 Master / 1,300 PhD)", "Travel allowance", "Health, accident & liability insurance", "German language course support"],
    id: ["Uang saku bulanan (EUR 934 S2 / 1.300 S3)", "Tunjangan perjalanan", "Asuransi kesehatan & kecelakaan", "Dukungan kursus bahasa Jerman"],
  },
  "lpdp-australia-awards": {
    en: ["Full tuition in Australia", "Monthly living stipend", "Return flights & OSHC insurance", "Joint LPDP and DFAT support"],
    id: ["SPP penuh di Australia", "Tunjangan hidup bulanan", "Tiket PP & asuransi OSHC", "Dukungan bersama LPDP dan DFAT"],
  },
  "fulbright-phd": {
    en: ["US doctoral tuition support", "Monthly living stipend", "Round-trip airfare", "Health benefit coverage"],
    id: ["Dukungan SPP doktor AS", "Biaya hidup bulanan", "Tiket pesawat PP", "Asuransi kesehatan"],
  },
  "manaaki-nz": {
    en: ["Full New Zealand tuition", "Living & establishment allowance", "Return airfare", "Medical & travel insurance"],
    id: ["SPP penuh Selandia Baru", "Tunjangan hidup & awal kedatangan", "Tiket pesawat PP", "Asuransi medis & perjalanan"],
  },
  "stipendium-hungaricum": {
    en: ["Tuition-free Hungarian study", "Monthly living stipend", "Dormitory or housing contribution", "Hungarian medical insurance"],
    id: ["Bebas SPP di Hungaria", "Uang saku bulanan", "Asrama atau bantuan tempat tinggal", "Asuransi kesehatan Hungaria"],
  },
  "turkiye-burslari": {
    en: ["Full tuition placement", "Monthly stipend & accommodation", "One-year Turkish language course", "Health insurance & once-off flight"],
    id: ["Penempatan & bebas SPP", "Uang saku bulanan & asrama", "Kursus bahasa Turki 1 tahun", "Asuransi kesehatan & tiket pesawat"],
  },
  "erasmus-mundus": {
    en: ["Joint Master participation costs", "Monthly allowance (EUR 1,400)", "Multi-country EU mobility", "Insurance coverage"],
    id: ["Biaya kuliah Joint Master", "Tunjangan bulanan (EUR 1.400)", "Mobilitas lintas negara Eropa", "Perlindungan asuransi"],
  },
  "gks-undergraduate": {
    en: ["Full Korean university tuition", "Monthly living & settlement grant", "One-year Korean language year", "Airfare & medical insurance"],
    id: ["SPP penuh universitas Korea", "Tunjangan hidup & kedatangan", "Kursus bahasa Korea 1 tahun", "Tiket pesawat & asuransi medis"],
  },
  "humphrey-fellowship": {
    en: ["Non-degree US university tuition", "Monthly living & book allowance", "Round-trip international travel", "Health coverage & seminar funds"],
    id: ["Biaya program non-gelar AS", "Tunjangan hidup & buku bulanan", "Perjalanan internasional PP", "Asuransi & dana seminar"],
  },
};

function regionName(code: string, lang: AppLanguage): string {
  try {
    return new Intl.DisplayNames([lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

// Where the voyage sails to. The ship leaves Indonesia, so the destination island is
// always somewhere else: the country the student is aiming for when the scheme allows
// it (LPDP goes anywhere), else the scheme's own country abroad, else a campus harbour
// for a scheme that only funds study at home. This is the picture only; the plan keeps
// the scheme's own destination.
function voyageDestinationFor(
  schemeId: string,
  candidateDestination: string,
  intendedDestination: string | undefined,
  lang: AppLanguage,
): { place: string; code: string | null } {
  const abroad = (c: string | null | undefined): c is string =>
    Boolean(c) && c !== "ID" && c !== "ANY" && c !== "GLOBAL";
  const destinations: readonly string[] = getSchemeById(schemeId)?.destinations ?? [];
  const anywhere = destinations.includes("GLOBAL");
  const code =
    (abroad(intendedDestination) && (anywhere || destinations.includes(intendedDestination))
      ? intendedDestination
      : null) ??
    destinations.find(abroad) ??
    (abroad(candidateDestination) ? candidateDestination : null);
  if (code) return { code, place: regionName(code, lang) };
  return { code: null, place: lang === "id" ? "Kampus Tujuan" : "Destination Campus" };
}

function getSchemeCoverageHighlights(schemeId: string, lang: AppLanguage): readonly string[] {
  const found = SCHEME_COVERAGE_HIGHLIGHTS[schemeId];
  if (found) return found[lang];
  return lang === "id"
    ? ["SPP & biaya studi sesuai panduan resmi", "Tunjangan hidup bulanan", "Tiket perjalanan & asuransi"]
    : ["Tuition & academic fees per official guide", "Monthly living stipend", "Travel & health coverage"];
}

function formatPickerCycleWindow(
  schemeId: string,
  lang: AppLanguage,
): string {
  const cycle = getCurrentCycle(schemeId);
  if (!cycle) {
    return lang === "id" ? "Jadwal siklus belum diumumkan" : "Cycle dates unannounced";
  }
  const closeDate = cycle.closeAt ? cycle.closeAt.slice(0, 10) : null;
  if (closeDate) {
    return lang === "id"
      ? `${cycle.label} (tutup ${closeDate})`
      : `${cycle.label} (closes ${closeDate})`;
  }
  return cycle.label;
}

const PICKER_COPY: Record<
  AppLanguage,
  {
    regionLabel: string;
    heading: string;
    subtitle: string;
    radioGroupLabel: string;
    cta: string;
    matchedCount: (n: number) => string;
    officialPortal: string;
    cycleLabel: string;
    degreeLabel: string;
    readinessLabel: string;
    coversTitle: string;
    fitsTitle: string;
    metGroupTitle: string;
    confirmGroupTitle: string;
    noMetYet: string;
    noGapsNote: string;
    footerHint: string;
    counts: (met: number, notMet: number, unknown: number) => string;
  }
> = {
  en: {
    regionLabel: "Choose scholarship for your team",
    heading: "Inspector found matching scholarships",
    subtitle:
      "Inspect full details on the right before assigning Planner, Telegraphist, Cartographer, Examiner and Consul.",
    radioGroupLabel: "Matching scholarships",
    cta: "Assign to team",
    matchedCount: (n) => `${n} matched`,
    officialPortal: "Official portal",
    cycleLabel: "Intake cycle",
    degreeLabel: "Degree level",
    readinessLabel: "Rule check",
    coversTitle: "What it covers",
    fitsTitle: "Why it fits your CV",
    metGroupTitle: "Requirements met",
    confirmGroupTitle: "Needs confirmation or attention",
    noMetYet: "Review official criteria after assigning.",
    noGapsNote: "No open gaps flagged yet.",
    footerHint: "Click any scheme on the left to inspect before assigning.",
    counts: (met, notMet, unknown) =>
      notMet > 0
        ? `${met} met · ${notMet} gap · ${unknown} to confirm`
        : `${met} met · ${unknown} to confirm`,
  },
  id: {
    regionLabel: "Pilih beasiswa untuk tim agen",
    heading: "Inspector menemukan beasiswa yang cocok",
    subtitle:
      "Periksa detail lengkap di sebelah kanan sebelum menugaskan Planner, Telegraphist, Cartographer, Examiner dan Consul.",
    radioGroupLabel: "Daftar beasiswa yang cocok",
    cta: "Tugaskan ke tim",
    matchedCount: (n) => `${n} cocok`,
    officialPortal: "Portal resmi",
    cycleLabel: "Siklus pendaftaran",
    degreeLabel: "Jenjang studi",
    readinessLabel: "Cek syarat",
    coversTitle: "Cakupan pendanaan",
    fitsTitle: "Kecocokan dengan CV kamu",
    metGroupTitle: "Syarat terpenuhi",
    confirmGroupTitle: "Perlu konfirmasi atau perhatian",
    noMetYet: "Periksa syarat resmi setelah ditugaskan.",
    noGapsNote: "Belum ada celah yang ditemukan.",
    footerHint: "Klik beasiswa di sebelah kiri untuk meninjau sebelum menugaskan.",
    counts: (met, notMet, unknown) =>
      notMet > 0
        ? `${met} terpenuhi · ${notMet} kurang · ${unknown} perlu konfirmasi`
        : `${met} terpenuhi · ${unknown} perlu konfirmasi`,
  },
};

function sanitizeLiveResult(result: unknown): unknown {
  if (!result || typeof result !== "object") return result;
  try {
    const cloned = JSON.parse(JSON.stringify(result)) as Record<string, unknown>;
    delete cloned.cvText;
    delete cloned.rawPdf;
    return cloned;
  } catch {
    return null;
  }
}

function extractMediaImagesFromResult(
  resultObj: Record<string, unknown> | null,
): string[] | undefined {
  if (!resultObj || !Array.isArray(resultObj.mediaImages)) return undefined;
  const valid = resultObj.mediaImages.filter(
    (item): item is string => typeof item === "string" && item.trim().length > 0,
  );
  return valid.length > 0 ? valid.slice(0, 3) : undefined;
}

function isScholarshipCandidateArray(value: unknown): value is ScholarshipCandidate[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  return value.every(
    (item) =>
      Boolean(item) &&
      typeof item === "object" &&
      typeof (item as ScholarshipCandidate).schemeId === "string" &&
      typeof (item as ScholarshipCandidate).name === "string" &&
      typeof (item as ScholarshipCandidate).destination === "string",
  );
}

function formatLocalLevel(level: string, lang: AppLanguage): string {
  switch (level) {
    case "master":
      return lang === "id" ? "Magister (S2)" : "Master";
    case "doctoral":
      return lang === "id" ? "Doktor (S3)" : "PhD";
    case "master_doctoral":
      return lang === "id" ? "Magister / Doktor" : "Master / PhD";
    default:
      return lang === "id" ? "Semua Jenjang" : "Master / PhD";
  }
}

function buildLocalCandidates(
  session: ActiveRunSession,
  cvText: string,
  cvPageCount: number,
  lang: AppLanguage,
): { candidates: ScholarshipCandidate[]; screenEvents: OfficeEvent[] } {
  const bundle = computeAgentOutputs({
    answers: session.answers,
    dossier: session.dossier,
    cvText,
    cvPageCount,
  });

  const candidates: ScholarshipCandidate[] = bundle.schemeChecks.slice(0, 6).map((entry) => {
    const counts = countVerdictsByStatus(entry.check.verdicts);
    const userDest = (session.answers.destination || "").toUpperCase();
    const hasUserSpecific =
      Boolean(userDest) && userDest !== "ANY" && userDest !== "ALL" && userDest !== "GLOBAL";
    const isGlobalDual = entry.scheme.destinations.includes("GLOBAL");
    const dest = isGlobalDual
      ? hasUserSpecific
        ? userDest
        : session.dossier.plan?.studyLocation === "domestic" &&
            entry.scheme.destinations.includes("ID")
          ? "ID"
          : "GLOBAL"
      : entry.scheme.destinations.find((d) => d !== "GLOBAL") ??
        (hasUserSpecific ? userDest : "ID");
    const notMetTotal = counts.not_met + counts.partly;
    const fitNote =
      lang === "id"
        ? `${counts.met} aturan terpenuhi, ${counts.unknown} rincian perlu dikonfirmasi untuk ${entry.scheme.shortName}.`
        : `${counts.met} published rules met and ${counts.unknown} details left to confirm for ${entry.scheme.shortName}.`;

    return {
      schemeId: entry.scheme.id,
      name: entry.scheme.name,
      shortName: entry.scheme.shortName,
      destination: dest,
      level: formatLocalLevel(entry.scheme.level, lang),
      metCount: counts.met,
      notMetCount: notMetTotal,
      unknownCount: counts.unknown,
      fitNote,
    };
  });

  const screenEvents: OfficeEvent[] = [
    {
      type: "task",
      mode: "simulated",
      text:
        lang === "id"
          ? "Rapat Pembukaan: Saring beasiswa yang cocok dari CV..."
          : "Kickoff Briefing: Screening matching scholarships...",
    },
    {
      type: "message",
      from: "postmaster",
      to: "inspector",
      text:
        lang === "id"
          ? "Inspector, saring beasiswa yang cocok dari CV & jawaban!"
          : "Inspector, screen matching scholarships against CV & rules!",
    },
    {
      type: "spawn",
      agent: "inspector",
      label: lang === "id" ? "Saring beasiswa yang cocok" : "Screen matching scholarships",
      parent: "postmaster",
    },
    { type: "think", agent: "inspector" },
    { type: "tool", agent: "inspector", tool: "rules.evaluate" },
    {
      type: "message",
      from: "inspector",
      to: "postmaster",
      text:
        lang === "id"
          ? `Ditemukan ${candidates.length} beasiswa cocok. Menunggu pilihanmu.`
          : `Found ${candidates.length} matching scholarships. Waiting for your pick.`,
    },
    {
      type: "done",
      agent: "inspector",
      ms: 42,
      result: {
        phase: "screen",
        summaryLine: bundle.summaryLine,
        focusSchemeId: bundle.focusSchemeId,
        schemeCount: bundle.schemeChecks.length,
        candidates,
      },
    },
  ];

  return { candidates, screenEvents };
}

function getEventChoreographyDelayMs(ev: OfficeEvent): number {
  switch (ev.type) {
    case "task":
      return 1800;
    case "spawn":
      return 700;
    case "message":
      return 950;
    default:
      return 450;
  }
}

export default function OfficePage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = PICKER_COPY[lang];
  const reducedMotion = useIsReducedMotion();
  const activeTheme = useTimeTheme();
  const [officeState, setOfficeState] = useState<OfficeState>(() =>
    createInitialOfficeState("simulated"),
  );
  const [officePhase, setOfficePhase] = useState<OfficePhase>("screening");
  const [candidates, setCandidates] = useState<ScholarshipCandidate[]>([]);
  const [selectedSchemeId, setSelectedSchemeId] = useState<string | null>(null);
  const [langHydrated, setLangHydrated] = useState(false);
  const [voyage, setVoyage] = useState<VoyagePhase>("docked");
  const [voyageTarget, setVoyageTarget] = useState<{
    place: string;
    code: string | null;
    scheme: string;
  } | null>(null);
  // Bumped by "Skip animation" so the voyage jumps to the end of its current leg.
  const [voyageSkipNonce, setVoyageSkipNonce] = useState(0);
  const voyageLegStartRef = useRef<number>(0);
  const voyageSkipRef = useRef(false);

  const pendingEventsRef = useRef<OfficeEvent[]>([]);
  const timersRef = useRef<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const nextDispatchAtRef = useRef<number>(0);
  const liveOutputsRef = useRef<Record<string, unknown>>({});
  const activeSessionRef = useRef<ActiveRunSession | null>(null);
  const officePhaseRef = useRef<OfficePhase>("screening");
  useEffect(() => {
    officePhaseRef.current = officePhase;
  }, [officePhase]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const persistLiveSession = useCallback(
    (patch: {
      mode?: "live" | "simulated";
      focusSchemeId?: string;
      answers?: StartAnswers;
      dossier?: ActiveRunSession["dossier"];
      agentId?: AgentId;
      result?: unknown;
      mediaImages?: string[];
    }) => {
      const base = activeSessionRef.current ?? loadActiveRunSession();
      if (!base) return;

      if (patch.agentId && patch.result !== undefined) {
        liveOutputsRef.current = {
          ...liveOutputsRef.current,
          [patch.agentId]: sanitizeLiveResult(patch.result),
        };
        try {
          if (typeof window !== "undefined" && window.sessionStorage) {
            window.sessionStorage.setItem(
              LIVE_OUTPUTS_SESSION_KEY,
              JSON.stringify(liveOutputsRef.current),
            );
          }
        } catch {
          // Ignore sessionStorage errors
        }
      }

      const nextSession = {
        ...base,
        mode: patch.mode ?? base.mode,
        answers: patch.answers ?? base.answers,
        dossier: patch.dossier ?? base.dossier,
        focusSchemeId: patch.focusSchemeId ?? base.focusSchemeId,
        agentOutputs: { ...liveOutputsRef.current },
        mediaImages:
          patch.mediaImages && patch.mediaImages.length > 0
            ? patch.mediaImages.slice(0, 3)
            : base.mediaImages,
      } as ActiveRunSession;

      activeSessionRef.current = nextSession;
      saveActiveRunSession(nextSession);
    },
    [],
  );

  const applyEventImmediate = useCallback(
    (ev: OfficeEvent) => {
      if (ev.type === "task") {
        persistLiveSession({ mode: ev.mode });
      } else if (ev.type === "done") {
        const resultObj =
          ev.result && typeof ev.result === "object"
            ? (ev.result as Record<string, unknown>)
            : null;
        const focusSchemeId =
          (ev.agent === "inspector" || ev.agent === "postmaster") &&
          typeof resultObj?.focusSchemeId === "string"
            ? resultObj.focusSchemeId
            : undefined;
        const mediaImages = extractMediaImagesFromResult(resultObj);
        persistLiveSession({
          focusSchemeId,
          agentId: ev.agent,
          result: ev.result,
          mediaImages,
        });

        if (
          ev.agent === "inspector" &&
          resultObj &&
          isScholarshipCandidateArray(resultObj.candidates)
        ) {
          const foundCandidates = resultObj.candidates;
          setCandidates(foundCandidates);
          setSelectedSchemeId((prev) =>
            prev && foundCandidates.some((c) => c.schemeId === prev)
              ? prev
              : foundCandidates[0].schemeId,
          );
          setOfficePhase("selecting");
        } else if (ev.agent === "postmaster") {
          setOfficePhase("complete");
        }
      }
      setOfficeState((prev) => reduceOfficeEvent(prev, ev));
    },
    [persistLiveSession],
  );

  const flushRemainingEventsSync = useCallback(() => {
    clearTimers();
    const remaining = pendingEventsRef.current;
    pendingEventsRef.current = [];
    if (remaining.length === 0) return;
    for (const ev of remaining) {
      applyEventImmediate(ev);
    }
  }, [applyEventImmediate, clearTimers]);

  const reducedMotionRef = useRef<boolean>(reducedMotion);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  const persistEventProgressively = useCallback(
    (ev: OfficeEvent) => {
      if (ev.type === "task") {
        persistLiveSession({ mode: ev.mode });
      } else if (ev.type === "done") {
        const resultObj =
          ev.result && typeof ev.result === "object"
            ? (ev.result as Record<string, unknown>)
            : null;
        const focusSchemeId =
          (ev.agent === "inspector" || ev.agent === "postmaster") &&
          typeof resultObj?.focusSchemeId === "string"
            ? resultObj.focusSchemeId
            : undefined;
        const mediaImages = extractMediaImagesFromResult(resultObj);
        persistLiveSession({
          focusSchemeId,
          agentId: ev.agent,
          result: ev.result,
          mediaImages,
        });
      }
    },
    [persistLiveSession],
  );

  const enqueueStreamEvent = useCallback(
    (ev: OfficeEvent, immediate: boolean) => {
      persistEventProgressively(ev);

      if (immediate) {
        applyEventImmediate(ev);
        return;
      }

      const now = performance.now();
      const delay = Math.max(0, nextDispatchAtRef.current - now);
      nextDispatchAtRef.current = now + delay + getEventChoreographyDelayMs(ev);

      if (delay <= 8) {
        applyEventImmediate(ev);
        return;
      }

      pendingEventsRef.current.push(ev);
      const timer = window.setTimeout(() => {
        const idx = pendingEventsRef.current.indexOf(ev);
        if (idx >= 0) pendingEventsRef.current.splice(idx, 1);
        applyEventImmediate(ev);
      }, delay);
      timersRef.current.push(timer);
    },
    [applyEventImmediate, persistEventProgressively],
  );

  const scheduleEvents = useCallback(
    (events: OfficeEvent[], immediate: boolean) => {
      clearTimers();
      pendingEventsRef.current = [];
      nextDispatchAtRef.current = performance.now();

      if (immediate) {
        for (const ev of events) {
          applyEventImmediate(ev);
        }
        return;
      }

      let cumulativeDelay = 0;
      events.forEach((ev) => {
        pendingEventsRef.current.push(ev);
        const fireAt = cumulativeDelay;
        cumulativeDelay += getEventChoreographyDelayMs(ev);
        const timer = window.setTimeout(() => {
          const pos = pendingEventsRef.current.indexOf(ev);
          if (pos >= 0) pendingEventsRef.current.splice(pos, 1);
          applyEventImmediate(ev);
        }, fireAt);
        timersRef.current.push(timer);
      });
    },
    [applyEventImmediate, clearTimers],
  );

  const consumeSseStream = useCallback(
    async (res: Response): Promise<number> => {
      if (!res.ok || !res.body) return 0;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let receivedCount = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const ev = JSON.parse(payload) as OfficeEvent;
            receivedCount++;
            enqueueStreamEvent(ev, reducedMotionRef.current);
          } catch {
            // Ignore malformed SSE frame
          }
        }
      }

      if (buffer.trim().startsWith("data:")) {
        const tail = buffer.trim().slice(5).trim();
        if (tail && tail !== "[DONE]") {
          try {
            const ev = JSON.parse(tail) as OfficeEvent;
            receivedCount++;
            enqueueStreamEvent(ev, reducedMotionRef.current);
          } catch {
            // Ignore malformed trailing frame
          }
        }
      }

      return receivedCount;
    },
    [enqueueStreamEvent],
  );

  // Stage 1: ONLY Postmaster + Inspector screen matching scholarships; remaining 5 desks stay Waiting
  const startScreeningRun = useCallback(
    async (runLang: AppLanguage) => {
      const existingSession = loadActiveRunSession();
      // Guard A: Must complete Stage 1 (/start) with CV or manual intake before entering Agent Office
      if (!existingSession || (!existingSession.cvMeta?.hasCv && !existingSession.answers?.destination)) {
        router.replace("/start");
        return;
      }
      // Guard B: Cannot return to /office once already transitioned to Summary (/office/[agent])
      if (existingSession.stage === "summary") {
        router.replace(`/office/${existingSession.lastTab ?? "inspector"}`);
        return;
      }

      clearTimers();
      pendingEventsRef.current = [];
      liveOutputsRef.current = {};
      try {
        if (typeof window !== "undefined" && window.sessionStorage) {
          window.sessionStorage.removeItem(LIVE_OUTPUTS_SESSION_KEY);
        }
      } catch {
        // Ignore sessionStorage errors
      }
      nextDispatchAtRef.current = performance.now();
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setOfficeState(createInitialOfficeState("simulated"));
      setOfficePhase("screening");
      setCandidates([]);
      setSelectedSchemeId(null);
      setVoyage("docked");
      setVoyageTarget(null);
      voyageLegStartRef.current = performance.now();
      voyageSkipRef.current = false;

      const session: ActiveRunSession = {
        ...existingSession,
        stage: "office",
      };
      saveActiveRunSession(session);
      activeSessionRef.current = session;
      const cv = getInMemoryCv();

      try {
        const res = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phase: "screen",
            answers: session.answers,
            dossier: session.dossier,
            ...(cv.text ? { cvText: cv.text } : {}),
            consent: true,
            lang: runLang,
            today: new Date().toISOString().slice(0, 10),
          }),
          signal: controller.signal,
        });

        const receivedCount = await consumeSseStream(res);
        if (receivedCount > 0) {
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
        // Offline or unreachable backend -> deterministic local Stage 1 screening replay
      }

      const localScreen = buildLocalCandidates(session, cv.text, cv.pageCount, runLang);
      scheduleEvents(localScreen.screenEvents, reducedMotionRef.current);
    },
    [clearTimers, consumeSseStream, router, scheduleEvents],
  );

  // Stage 2: User picked a scholarship -> preserve Inspector Done state and wake remaining 5 agents + Postmaster
  const startDelegationRun = useCallback(
    async (chosenCandidate: ScholarshipCandidate) => {
      if (officePhaseRef.current === "delegating") return;

      flushRemainingEventsSync();
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      nextDispatchAtRef.current = performance.now();

      const currentSession = activeSessionRef.current ?? loadActiveRunSession();
      if (!currentSession) return;
      const cv = getInMemoryCv();

      const isWildcardCandidate =
        !chosenCandidate.destination ||
        chosenCandidate.destination === "ANY" ||
        chosenCandidate.destination === "GLOBAL";
      const validDest = !isWildcardCandidate
        ? chosenCandidate.destination
        : currentSession.answers.destination;

      const resolvedStudyLocation: "domestic" | "overseas" = isWildcardCandidate
        ? currentSession.dossier.plan?.studyLocation ?? "overseas"
        : validDest === "ID"
          ? "domestic"
          : "overseas";
      const updatedAnswers: StartAnswers = {
        ...currentSession.answers,
        destination: validDest,
        studyLocation: resolvedStudyLocation,
      };
      const updatedDossier = {
        ...currentSession.dossier,
        plan: {
          ...(currentSession.dossier.plan ?? {}),
          level: updatedAnswers.degree === "PhD" ? ("S3" as const) : ("S2" as const),
          studyLocation: resolvedStudyLocation,
        },
      };

      persistLiveSession({
        focusSchemeId: chosenCandidate.schemeId,
        answers: updatedAnswers,
        dossier: updatedDossier,
      });

      setOfficePhase("delegating");
      setVoyage("crossing");
      setVoyageTarget({
        ...voyageDestinationFor(
          chosenCandidate.schemeId,
          chosenCandidate.destination,
          currentSession.answers.destination,
          lang,
        ),
        scheme: chosenCandidate.shortName ?? chosenCandidate.name,
      });
      voyageLegStartRef.current = performance.now();
      voyageSkipRef.current = false;

      try {
        const res = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phase: "delegate",
            focusSchemeId: chosenCandidate.schemeId,
            answers: updatedAnswers,
            dossier: updatedDossier,
            ...(cv.text ? { cvText: cv.text } : {}),
            consent: true,
            lang,
            today: new Date().toISOString().slice(0, 10),
          }),
          signal: controller.signal,
        });

        const receivedCount = await consumeSseStream(res);
        if (receivedCount > 0) {
          return;
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
        // Offline fallback -> replay ONLY remaining 5 agents + Postmaster for chosen scholarship
      }

      const localDelegate = buildLocalRunEvents({
        answers: updatedAnswers,
        dossier: updatedDossier,
        focusSchemeId: chosenCandidate.schemeId,
        cvText: cv.text,
        cvPageCount: cv.pageCount,
      });
      const stage2Events = localDelegate.events.filter((ev) => {
        if (ev.type === "task") return false;
        if ("agent" in ev && ev.agent === "inspector") return false;
        if (
          ev.type === "message" &&
          ((ev.from === "postmaster" && ev.to === "inspector") ||
            (ev.from === "inspector" && ev.to === "postmaster"))
        ) {
          return false;
        }
        return true;
      });
      scheduleEvents(stage2Events, reducedMotionRef.current);
    },
    [
      consumeSseStream,
      flushRemainingEventsSync,
      lang,
      persistLiveSession,
      scheduleEvents,
    ],
  );

  useEffect(() => {
    setLangHydrated(true);
  }, []);

  useEffect(() => {
    if (!langHydrated) return;
    void startScreeningRun(lang);
    return () => {
      clearTimers();
      abortRef.current?.abort();
    };
  }, [langHydrated, lang, startScreeningRun, clearTimers]);

  // Voyage legs. Each leg waits for both its minimum time and the run state it depends
  // on: casting off needs the screening results, docking needs the final synthesis.
  useEffect(() => {
    const fast = reducedMotion || voyageSkipRef.current;
    const after = (ms: number, next: VoyagePhase) => {
      const id = window.setTimeout(() => setVoyage(next), fast ? 0 : Math.max(0, ms));
      return () => window.clearTimeout(id);
    };
    const sinceLegStart = performance.now() - voyageLegStartRef.current;

    if (voyage === "docked" && officePhase === "selecting") {
      return after(VOYAGE_TIMING_MS.boardingMin - sinceLegStart, "departing");
    }
    if (voyage === "departing") return after(VOYAGE_TIMING_MS.depart, "atSea");
    if (voyage === "crossing" && officePhase === "complete") {
      return after(VOYAGE_TIMING_MS.crossingMin - sinceLegStart, "arriving");
    }
    if (voyage === "arriving") return after(VOYAGE_TIMING_MS.arrive, "arrived");
    return undefined;
  }, [voyage, officePhase, reducedMotion, voyageSkipNonce]);

  const skipAnimation = useCallback(() => {
    flushRemainingEventsSync();
    voyageSkipRef.current = true;
    setVoyageSkipNonce((n) => n + 1);
  }, [flushRemainingEventsSync]);

  const enterSummaryView = useCallback(
    (targetTab: TabAgentId = "inspector") => {
      flushRemainingEventsSync();
      const current = activeSessionRef.current ?? loadActiveRunSession();
      if (current) {
        const locked: ActiveRunSession = {
          ...current,
          stage: "summary",
          lastTab: targetTab,
          agentOutputs: { ...liveOutputsRef.current },
        };
        activeSessionRef.current = locked;
        saveActiveRunSession(locked);
      }
      router.replace(`/office/${targetTab}`, { transitionTypes: ["nav-forward"] });
    },
    [flushRemainingEventsSync, router],
  );

  // Voyage sound: the ocean bed follows the voyage (harbor water while boarding and
  // once docked, open sea in between), and a "ting" as the arrival caption bubbles up.
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  const ambienceRef = useRef<OceanAmbience | null>(null);
  const oceanMode: OceanMode =
    voyage === "docked" || voyage === "arrived" ? "harbor" : "sailing";
  const initialOceanModeRef = useRef(oceanMode);

  useEffect(() => {
    const enabled = loadSoundEnabled();
    soundEnabledRef.current = enabled;
    setSoundEnabled(enabled);
    ambienceRef.current = startOceanAmbience(initialOceanModeRef.current, enabled);
    return () => {
      ambienceRef.current?.stop();
      ambienceRef.current = null;
    };
  }, []);

  useEffect(() => {
    ambienceRef.current?.setMode(oceanMode);
  }, [oceanMode]);

  const toggleSound = useCallback(() => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    saveSoundEnabled(next);
    ambienceRef.current?.setEnabled(next);
  }, []);

  useEffect(() => {
    if (voyage !== "arrived") return;
    const id = window.setTimeout(
      () => {
        if (soundEnabledRef.current) playArrivalChime();
      },
      reducedMotion ? 0 : ARRIVAL_CAPTION_DELAY_MS,
    );
    return () => window.clearTimeout(id);
  }, [voyage, reducedMotion]);

  // "Film ending" before the results: letterbox bars close in, the scene fades to
  // black with an end title, then we navigate. Skipped under reduced motion.
  const [endingCredits, setEndingCredits] = useState(false);
  const endingTimerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (endingTimerRef.current !== null) window.clearTimeout(endingTimerRef.current);
    },
    [],
  );
  const playEndingThenOpenResults = useCallback(() => {
    if (reducedMotion) {
      enterSummaryView("inspector");
      return;
    }
    if (endingTimerRef.current !== null) return;
    setEndingCredits(true);
    ambienceRef.current?.stop(FILM_END_MS / 1000);
    endingTimerRef.current = window.setTimeout(() => {
      enterSummaryView("inspector");
    }, FILM_END_MS);
  }, [enterSummaryView, reducedMotion]);

  const handleDeskClick = useCallback(
    (agentId: AgentId) => {
      // Only transition to Summary once the 4-tier agent dependency pipeline has completed
      // and the ship has docked at the destination
      if (
        officePhaseRef.current !== "complete" &&
        officeState.agents.postmaster.status !== "Done"
      ) {
        return;
      }
      if (voyage !== "arrived") return;
      const targetTab: TabAgentId =
        agentId === "postmaster" ? officeState.firstDoneAgent ?? "inspector" : agentId;
      enterSummaryView(targetTab);
    },
    [enterSummaryView, officeState.agents.postmaster.status, officeState.firstDoneAgent, voyage],
  );

  const selectedCandidate =
    candidates.find((c) => c.schemeId === selectedSchemeId) ?? candidates[0] ?? null;

  const [failedBannerUrls, setFailedBannerUrls] = useState<Record<string, boolean>>({});

  const previewDetail = useMemo(() => {
    if (!selectedCandidate) return null;
    const scheme = getSchemeById(selectedCandidate.schemeId);
    const provider = scheme ? getProviderById(scheme.providerId) : undefined;
    const session = loadActiveRunSession();
    const portalShot = getSchemePortalScreenshot(selectedCandidate.schemeId);
    const fallbackImages = getFallbackMediaForPlan(
      selectedCandidate.schemeId,
      selectedCandidate.destination,
    );
    const hasSchemeMatchedSessionMedia =
      !portalShot &&
      session?.focusSchemeId === selectedCandidate.schemeId &&
      Array.isArray(session.mediaImages) &&
      session.mediaImages.length > 0 &&
      !(
        selectedCandidate.destination !== "JP" &&
        !selectedCandidate.schemeId.includes("mext") &&
        session.mediaImages[0].includes("Mount_Fuji")
      );
    const bannerCandidates = hasSchemeMatchedSessionMedia
      ? (session?.mediaImages ?? fallbackImages)
      : fallbackImages;
    const bannerUrl = portalShot ?? bannerCandidates[0] ?? "";

    const metRules: string[] = [];
    const confirmRules: string[] = [];
    if (session) {
      const checkBundle = computeAgentOutputs({
        answers: {
          ...session.answers,
          destination:
            selectedCandidate.destination &&
            selectedCandidate.destination !== "ANY" &&
            selectedCandidate.destination !== "GLOBAL"
              ? selectedCandidate.destination
              : session.answers.destination,
        },
        dossier: session.dossier,
        focusSchemeId: selectedCandidate.schemeId,
      });
      const entry = checkBundle.schemeChecks.find(
        (e) => e.scheme.id === selectedCandidate.schemeId,
      );
      if (entry) {
        for (const verdict of entry.check.verdicts) {
          const rule = getRuleById(verdict.ruleId);
          const plainText = rule?.statement?.trim();
          if (!plainText) continue;
          if (verdict.status === "met") {
            if (metRules.length < 4) metRules.push(plainText);
          } else if (verdict.status === "unknown" || verdict.status === "not_met" || verdict.status === "partly") {
            if (confirmRules.length < 4) confirmRules.push(plainText);
          }
        }
      }
    }

    return {
      scheme,
      providerName:
        provider?.name ??
        (lang === "id" ? "Penyelenggara Resmi Beasiswa" : "Official Scholarship Provider"),
      officialUrl: scheme?.officialUrl ?? "",
      countryText: scheme?.stamp?.countryText ?? selectedCandidate.destination,
      cycleWindow: formatPickerCycleWindow(selectedCandidate.schemeId, lang),
      coverageHighlights: getSchemeCoverageHighlights(selectedCandidate.schemeId, lang),
      bannerUrl,
      metRules,
      confirmRules,
    };
  }, [lang, selectedCandidate]);

  const handlePickerKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (candidates.length <= 1) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") {
        return;
      }
      e.preventDefault();
      let nextIdx = idx;
      if (e.key === "ArrowDown") nextIdx = (idx + 1) % candidates.length;
      else if (e.key === "ArrowUp") nextIdx = (idx - 1 + candidates.length) % candidates.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = candidates.length - 1;
      setSelectedSchemeId(candidates[nextIdx].schemeId);
    },
    [candidates],
  );

  return (
    <PageTransition>
      <div className="pc-shell pc-office-shell" data-time-theme={activeTheme}>
        <TopBar
          contextLink={{
            href: "/plans",
            label: lang === "id" ? "Rencana" : "Plans",
          }}
        />

        <main
          id="main"
          tabIndex={-1}
          className="pc-office-viewport"
          style={{
            maxWidth: "100%",
            padding: 0,
            gap: 0,
          }}
        >
          <h1 className="pc-sr-only">
            {lang === "id"
              ? "Tim kamu sedang memeriksa."
              : OFFICE_CONTRACT_LABELS.heading}
          </h1>
          <AgentOffice3DFrame
            officeState={officeState}
            theme={activeTheme}
            lang={lang}
            reducedMotion={reducedMotion}
            voyage={voyage}
            destination={voyageTarget?.place ?? null}
            destinationCode={voyageTarget?.code ?? null}
            onDeskClick={handleDeskClick}
          />
          <button
            type="button"
            className="pc-office-sound-toggle"
            data-testid="office-sound-toggle"
            aria-pressed={soundEnabled}
            aria-label={
              lang === "id"
                ? soundEnabled
                  ? "Matikan suara laut"
                  : "Nyalakan suara laut"
                : soundEnabled
                  ? "Mute ocean sound"
                  : "Unmute ocean sound"
            }
            onClick={toggleSound}
          >
            <SoundIcon on={soundEnabled} />
          </button>
          <div className="pc-office-voyage-bar" data-voyage={voyage}>
            <div className="pc-office-voyage-strip">
              <div className="pc-office-voyage-text">
                <p
                  className="pc-office-voyage-status"
                  data-testid="office-voyage-status"
                  data-voyage={voyage}
                  aria-live="polite"
                >
                  {VOYAGE_STATUS[lang](voyage, voyageTarget?.place ?? "")}
                </p>
              </div>
              <ol className="pc-office-voyage-track" aria-hidden="true">
                {VOYAGE_TRACK_STEPS.map((step) => (
                  <li
                    key={step}
                    className="pc-office-voyage-track__dot"
                    data-state={
                      step < VOYAGE_STEP[voyage]
                        ? "done"
                        : step === VOYAGE_STEP[voyage]
                          ? "current"
                          : "todo"
                    }
                  />
                ))}
              </ol>
              {voyage !== "atSea" && voyage !== "arrived" && (
                <>
                  <span className="pc-office-voyage-divider" aria-hidden="true" />
                  <button
                    type="button"
                    className="pc-office-voyage-skip"
                    data-testid="office-skip-animation-btn"
                    onClick={skipAnimation}
                  >
                    {lang === "id" ? "Lewati animasi" : OFFICE_CONTRACT_LABELS.skip}
                  </button>
                </>
              )}
            </div>
          </div>

          {voyage === "arrived" && !endingCredits && (
            <section
              className="ws-arrival"
              data-testid="office-arrival-card"
              aria-labelledby="office-arrival-title"
            >
              <span className="ws-arrival__bubbles" aria-hidden="true">
                {ARRIVAL_BUBBLES.map((b, i) => (
                  <span
                    key={i}
                    className="ws-arrival__bubble"
                    style={
                      {
                        "--x": b.x,
                        "--size": `${b.size}px`,
                        "--delay": `${b.delay}ms`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </span>
              <span className="ws-arrival__icon" aria-hidden="true">
                <AnchorIcon size={20} />
              </span>
              <div className="ws-arrival__text">
                <h2 className="ws-arrival__title" id="office-arrival-title">
                  {lang === "id"
                    ? "Sudah sampai di destinasi"
                    : "You've reached your destination"}
                </h2>
                <p className="ws-arrival__sub">
                  {voyageTarget
                    ? lang === "id"
                      ? `Rencana ${voyageTarget.scheme} kamu sudah siap diperiksa.`
                      : `Your ${voyageTarget.scheme} plan is ready to inspect.`
                    : lang === "id"
                      ? "Rencana beasiswa dari tim spesialis sudah siap diperiksa."
                      : "Your scholarship plan is ready to inspect."}
                </p>
              </div>
              <button
                type="button"
                className="btn btn--primary ws-arrival__cta"
                data-testid="office-open-summary-btn"
                onClick={playEndingThenOpenResults}
              >
                {lang === "id" ? "Lihat hasil" : OFFICE_CONTRACT_LABELS.openResults}
              </button>
            </section>
          )}

          {endingCredits && (
            <div className="ws-film-end" aria-hidden="true">
              <div className="ws-film-end__vignette" />
              <div className="ws-film-end__bar ws-film-end__bar--top" />
              <div className="ws-film-end__bar ws-film-end__bar--bottom" />
              <p className="ws-film-end__title">
                {lang === "id" ? "Hasil" : "Result"}
                <span className="ws-film-end__dot">.</span>
                <span className="ws-film-end__dot">.</span>
                <span className="ws-film-end__dot">.</span>
              </p>
            </div>
          )}

          {officePhase === "selecting" &&
            voyage === "atSea" &&
            candidates.length > 0 &&
            selectedCandidate &&
            previewDetail && (
            <>
            <div className="ws-picker-backdrop" aria-hidden="true" />
            <section
              className="ws-picker"
              data-testid="scholarship-picker"
              aria-label={copy.regionLabel}
            >
              <div className="ws-picker__head">
                <div>
                  <h2 className="ws-picker__title">{copy.heading}</h2>
                  <p className="ws-picker__sub">{copy.subtitle}</p>
                </div>
                <span className="ws-picker__count-pill">
                  {copy.matchedCount(candidates.length)}
                </span>
              </div>

              <div className="ws-picker__split">
                {/* Left Column (42%): Matched Scholarship Queue */}
                <div
                  className="ws-picker__queue"
                  role="radiogroup"
                  aria-label={copy.radioGroupLabel}
                >
                  {candidates.map((candidate, idx) => {
                    const isSelected = selectedCandidate.schemeId === candidate.schemeId;
                    return (
                      <React.Fragment key={candidate.schemeId}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          className={`ws-picker__item${isSelected ? " ws-picker__item--selected" : ""}`}
                          data-testid={`scheme-option-${candidate.schemeId}`}
                          onClick={() => setSelectedSchemeId(candidate.schemeId)}
                          onKeyDown={(e) => handlePickerKeyDown(e, idx)}
                        >
                          <div className="ws-picker__item-top">
                            <span className="ws-picker__code">{candidate.destination}</span>
                            <span className="ws-picker__tag">{candidate.level}</span>
                          </div>
                          <div className="ws-picker__item-name">{candidate.name}</div>
                          <div className="ws-picker__item-tally">
                            {copy.counts(
                              candidate.metCount,
                              candidate.notMetCount,
                              candidate.unknownCount,
                            )}
                          </div>
                        </button>

                        {/* Mobile <= 820px inline accordion detail drawer */}
                        {isSelected && (
                          <div className="ws-picker__mobile-accordion" aria-live="polite">
                            <div className="ws-picker__provider-row">
                              <span className="ws-picker__provider-name">
                                {previewDetail.providerName}
                              </span>
                              {previewDetail.officialUrl && (
                                <a
                                  href={previewDetail.officialUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ws-picker__portal-link"
                                >
                                  {copy.officialPortal}
                                </a>
                              )}
                            </div>
                            <p className="ws-picker__fit-note">{candidate.fitNote}</p>
                            <div className="ws-picker__section">
                              <h3 className="ws-picker__section-title">{copy.coversTitle}</h3>
                              <ul className="ws-picker__coverage-list">
                                {previewDetail.coverageHighlights.map((item) => (
                                  <li key={item} className="ws-picker__coverage-pill">
                                    {item}
                                  </li>
                                ))}
                              </ul>
                            </div>
                            <button
                              type="button"
                              className="btn btn--primary ws-pill-cta"
                              data-testid="delegate-team-btn-mobile"
                              onClick={() => void startDelegationRun(candidate)}
                            >
                              {copy.cta}
                            </button>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>

                {/* Right Column (58%): Complete Scholarship Detail Preview */}
                <div
                  className="ws-picker__detail"
                  aria-live="polite"
                  data-testid="scholarship-preview-panel"
                >
                  <div className="ws-picker__detail-scroll">
                    <div className="ws-picker__banner">
                      {previewDetail.bannerUrl && !failedBannerUrls[previewDetail.bannerUrl] ? (
                        <img
                          src={previewDetail.bannerUrl}
                          alt={`${selectedCandidate.name}, ${previewDetail.countryText}`}
                          className="ws-picker__banner-img"
                          width={640}
                          height={280}
                          onError={() =>
                            setFailedBannerUrls((prev) => ({
                              ...prev,
                              [previewDetail.bannerUrl]: true,
                            }))
                          }
                        />
                      ) : null}
                      <div className="ws-picker__banner-scrim">
                        <div className="ws-picker__banner-meta">
                          <span>{previewDetail.countryText}</span>
                          <span>·</span>
                          <span>{selectedCandidate.level}</span>
                        </div>
                        <h3 className="ws-picker__banner-title">{selectedCandidate.name}</h3>
                      </div>
                    </div>

                    <div className="ws-picker__provider-row">
                      <span className="ws-picker__provider-name">
                        {previewDetail.providerName}
                      </span>
                      {previewDetail.officialUrl && (
                        <a
                          href={previewDetail.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ws-picker__portal-link"
                          data-testid="picker-official-portal-link"
                        >
                          {copy.officialPortal}
                        </a>
                      )}
                    </div>

                    <div className="ws-picker__glance">
                      <div className="ws-picker__glance-cell">
                        <span className="ws-picker__glance-label">{copy.cycleLabel}</span>
                        <span className="ws-picker__glance-val">{previewDetail.cycleWindow}</span>
                      </div>
                      <div className="ws-picker__glance-cell">
                        <span className="ws-picker__glance-label">{copy.degreeLabel}</span>
                        <span className="ws-picker__glance-val">{selectedCandidate.level}</span>
                      </div>
                      <div className="ws-picker__glance-cell">
                        <span className="ws-picker__glance-label">{copy.readinessLabel}</span>
                        <span className="ws-picker__glance-val">
                          {copy.counts(
                            selectedCandidate.metCount,
                            selectedCandidate.notMetCount,
                            selectedCandidate.unknownCount,
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="ws-picker__section">
                      <h4 className="ws-picker__section-title">{copy.coversTitle}</h4>
                      <ul className="ws-picker__coverage-list">
                        {previewDetail.coverageHighlights.map((item) => (
                          <li key={item} className="ws-picker__coverage-pill">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="ws-picker__section">
                      <h4 className="ws-picker__section-title">{copy.fitsTitle}</h4>
                      <p className="ws-picker__fit-note">{selectedCandidate.fitNote}</p>

                      <div className="ws-picker__rules-grid">
                        <div className="ws-picker__rule-group">
                          <span className="ws-picker__rule-heading">{copy.metGroupTitle}</span>
                          {previewDetail.metRules.length > 0 ? (
                            <ul className="ws-picker__rule-ul">
                              {previewDetail.metRules.map((stmt) => (
                                <li key={stmt} className="ws-picker__rule-li">
                                  <span className="ws-mark ws-mark--met" aria-hidden="true">
                                    ●
                                  </span>
                                  <span>{stmt}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="ws-picker__footer-note">{copy.noMetYet}</span>
                          )}
                        </div>

                        <div className="ws-picker__rule-group">
                          <span className="ws-picker__rule-heading">{copy.confirmGroupTitle}</span>
                          {previewDetail.confirmRules.length > 0 ? (
                            <ul className="ws-picker__rule-ul">
                              {previewDetail.confirmRules.map((stmt) => (
                                <li key={stmt} className="ws-picker__rule-li">
                                  <span className="ws-mark ws-mark--confirm" aria-hidden="true">
                                    ◐
                                  </span>
                                  <span>{stmt}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="ws-picker__footer-note">{copy.noGapsNote}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="ws-picker__footer">
                    <span className="ws-picker__footer-note">{copy.footerHint}</span>
                    <button
                      type="button"
                      className="btn btn--primary ws-pill-cta"
                      data-testid="delegate-team-btn"
                      onClick={() => void startDelegationRun(selectedCandidate)}
                    >
                      {copy.cta}
                    </button>
                  </div>
                </div>
              </div>
            </section>
            </>
          )}
        </main>
      </div>
    </PageTransition>
  );
}
