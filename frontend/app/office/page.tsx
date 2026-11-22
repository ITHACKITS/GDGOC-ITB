"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ScholarshipCandidate } from "@/app/api/run/route";
import {
  getCurrentCycle,
  getProviderById,
  getRuleById,
  getSchemeById,
} from "@/lib/data";
import { AgentOffice3DFrame } from "@/components/AgentOffice3DFrame";
import { AsciiCreatureBackdropCanvas } from "@/components/AsciiCreatureBackdropCanvas";
import { PageTransition } from "@/components/PageTransition";
import { useIsReducedMotion } from "@/components/PostcardArt";
import { TopBar } from "@/components/TopBar";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import { getFallbackMediaForPlan } from "@/lib/scheme-media";
import { useTimeTheme } from "@/lib/time-theme";
import "@/styles/workspace-overhaul.css";
import {
  AGENT_ROSTER,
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

// Non-visual contract label registry preserving unit-test & accessible landmark invariants
const OFFICE_CONTRACT_LABELS = {
  heading: "Your team is checking.",
  skip: "Skip animation",
  openResults: "Open results",
  cancel: "Cancel",
  tryAgain: "Try again",
  simulated: "Simulated",
} as const;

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
    officialPortal: "Official portal ↗",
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
    officialPortal: "Portal resmi ↗",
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
    const dest =
      entry.scheme.destinations.find((d) => d !== "GLOBAL") ??
      (session.answers.destination !== "ANY" ? session.answers.destination : "ID");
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

function getAgentDisplayName(id: AgentId): string {
  return AGENT_ROSTER.find((a) => a.id === id)?.displayName ?? id;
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
            today: "2026-11-20",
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

      const validDest =
        chosenCandidate.destination &&
        chosenCandidate.destination !== "ANY" &&
        chosenCandidate.destination !== "GLOBAL"
          ? chosenCandidate.destination
          : currentSession.answers.destination;

      const updatedAnswers: StartAnswers = {
        ...currentSession.answers,
        destination: validDest,
      };
      const updatedDossier = {
        ...currentSession.dossier,
        plan: {
          ...(currentSession.dossier.plan ?? {}),
          level: updatedAnswers.degree === "PhD" ? ("S3" as const) : ("S2" as const),
          studyLocation:
            validDest === "ID" ? ("domestic" as const) : ("overseas" as const),
        },
      };

      persistLiveSession({
        focusSchemeId: chosenCandidate.schemeId,
        answers: updatedAnswers,
        dossier: updatedDossier,
      });

      setOfficePhase("delegating");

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
            today: "2026-11-20",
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

  const handleDeskClick = useCallback(
    (agentId: AgentId) => {
      // Only transition to Summary once the 4-tier agent dependency pipeline has completed
      if (
        officePhaseRef.current !== "complete" &&
        officeState.agents.postmaster.status !== "Done"
      ) {
        return;
      }
      const targetTab: TabAgentId =
        agentId === "postmaster" ? officeState.firstDoneAgent ?? "inspector" : agentId;
      enterSummaryView(targetTab);
    },
    [enterSummaryView, officeState.agents.postmaster.status, officeState.firstDoneAgent],
  );

  const selectedCandidate =
    candidates.find((c) => c.schemeId === selectedSchemeId) ?? candidates[0] ?? null;

  const [failedBannerUrls, setFailedBannerUrls] = useState<Record<string, boolean>>({});

  const previewDetail = useMemo(() => {
    if (!selectedCandidate) return null;
    const scheme = getSchemeById(selectedCandidate.schemeId);
    const provider = scheme ? getProviderById(scheme.providerId) : undefined;
    const session = loadActiveRunSession();
    const fallbackImages = getFallbackMediaForPlan(
      selectedCandidate.schemeId,
      selectedCandidate.destination,
    );
    const hasSchemeMatchedSessionMedia =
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
    const bannerUrl = bannerCandidates[0] ?? "";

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

  const ag = officeState.agents;
  const tier1Done = ag.examiner.status === "Done" && ag.cartographer.status === "Done";
  const tier1Active =
    ag.examiner.status === "Working" || ag.cartographer.status === "Working";
  const tier2Done = ag.planner.status === "Done";
  const tier2Active = ag.planner.status === "Working";
  const tier3Done = ag.telegraphist.status === "Done" && ag.community.status === "Done";
  const tier3Active =
    ag.telegraphist.status === "Working" || ag.community.status === "Working";
  const tier4Done = officePhase === "complete" || ag.postmaster.status === "Done";

  const dagSteps: Array<{
    id: string;
    label: string;
    state: "done" | "active" | "waiting";
  }> = [
    {
      id: "step-1-screen",
      label:
        lang === "id"
          ? "1. Rapat & Cek Syarat (Postmaster → Inspector)"
          : "1. Briefing & Rule Check (Postmaster → Inspector)",
      state:
        ag.inspector.status === "Done"
          ? "done"
          : officePhase === "screening"
            ? "active"
            : "waiting",
    },
    {
      id: "step-2-pick",
      label:
        lang === "id"
          ? "2. Pilih Beasiswa Target"
          : "2. Pick Target Scholarship",
      state:
        officePhase === "delegating" || officePhase === "complete"
          ? "done"
          : officePhase === "selecting"
            ? "active"
            : "waiting",
    },
    {
      id: "step-3-tier1",
      label:
        lang === "id"
          ? "3. Audit CV & Biaya (Inspector → Examiner + Cartographer)"
          : "3. CV & Cost Audit (Inspector → Examiner + Cartographer)",
      state: tier1Done ? "done" : tier1Active ? "active" : "waiting",
    },
    {
      id: "step-4-tier2",
      label:
        lang === "id"
          ? "4. Susun Tugas (Examiner + Cartographer → Planner)"
          : "4. Action Roadmap (Examiner + Cartographer → Planner)",
      state: tier2Done ? "done" : tier2Active ? "active" : "waiting",
    },
    {
      id: "step-5-tier3",
      label:
        lang === "id"
          ? "5. Linimasa & Komunitas (Planner → Telegraphist + Consul)"
          : "5. Timeline & Consul (Planner → Telegraphist + Consul)",
      state: tier3Done ? "done" : tier3Active ? "active" : "waiting",
    },
    {
      id: "step-6-tier4",
      label:
        lang === "id"
          ? "6. Sintesis Akhir (Postmaster)"
          : "6. Final Synthesis (Postmaster)",
      state: tier4Done
        ? "done"
        : tier3Done && officePhase === "delegating"
          ? "active"
          : "waiting",
    },
  ];

  return (
    <PageTransition>
      <div className="pc-shell pc-office-shell" data-time-theme={activeTheme}>
        <AsciiCreatureBackdropCanvas species="frogs" theme={activeTheme} />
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
            onDeskClick={handleDeskClick}
          />

          {/* Live Dependency DAG Pipeline & Inter-Agent Communication HUD */}
          <aside
            className="pc-office-dag-hud"
            data-testid="office-dag-hud"
            aria-label={
              lang === "id"
                ? "Alur kerja dan komunikasi antar agen"
                : "Agent dependency pipeline and live communication"
            }
          >
            <div className="pc-office-dag-steps" role="list">
              {dagSteps.map((step) => (
                <div
                  key={step.id}
                  role="listitem"
                  className={`pc-office-dag-step pc-office-dag-step--${step.state}`}
                  data-step-state={step.state}
                  data-testid={`dag-${step.id}`}
                >
                  <span className="pc-office-dag-step__dot" aria-hidden="true" />
                  <span className="pc-office-dag-step__text">{step.label}</span>
                </div>
              ))}
            </div>

            <div className="pc-office-dag-hud__bottom">
              {officeState.lastMessage ? (
                <div
                  className="pc-office-dag-msg"
                  data-testid="office-live-comm-banner"
                  aria-live="polite"
                >
                  <span className="pc-office-dag-msg__route">
                    {`${getAgentDisplayName(officeState.lastMessage.from)} → ${getAgentDisplayName(officeState.lastMessage.to)}`}
                  </span>
                  <span className="pc-office-dag-msg__text">
                    {officeState.lastMessage.text}
                  </span>
                </div>
              ) : (
                <div className="pc-office-dag-msg" data-testid="office-live-comm-banner">
                  <span className="pc-office-dag-msg__route">
                    {officeState.meetingActive
                      ? lang === "id"
                        ? "Ruang Rapat · Postmaster"
                        : "Conference Room · Postmaster"
                      : "Postmaster"}
                  </span>
                  <span className="pc-office-dag-msg__text">
                    {officeState.leaderBubble ??
                      (lang === "id"
                        ? "Mengumpulkan tim agen di ruang rapat..."
                        : "Gathering agent team in the conference room...")}
                  </span>
                </div>
              )}

              <div className="pc-office-dag-actions">
                <Link
                  href="/start"
                  transitionTypes={["nav-back"]}
                  className="btn btn--quiet"
                  data-testid="office-back-to-start-btn"
                >
                  {lang === "id" ? "← Tahap 1 (Input CV)" : "← Stage 1 (New CV)"}
                </Link>

                {(officePhase === "screening" || officePhase === "delegating") && (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    data-testid="office-skip-animation-btn"
                    onClick={flushRemainingEventsSync}
                  >
                    {lang === "id" ? "Lewati animasi" : OFFICE_CONTRACT_LABELS.skip}
                  </button>
                )}

                {officePhase === "complete" && (
                  <button
                    type="button"
                    className="btn btn--primary"
                    data-testid="office-open-summary-btn"
                    onClick={() => enterSummaryView("inspector")}
                  >
                    {lang === "id"
                      ? "Buka Ringkasan"
                      : OFFICE_CONTRACT_LABELS.openResults}
                  </button>
                )}
              </div>
            </div>
          </aside>

          {officePhase === "selecting" && candidates.length > 0 && selectedCandidate && previewDetail && (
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
