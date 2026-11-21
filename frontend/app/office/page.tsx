"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AgentOffice3DFrame } from "@/components/v2/AgentOffice3DFrame";
import { AsciiCreatureBackdropCanvas } from "@/components/v2/AsciiCreatureBackdropCanvas";
import { PageTransition } from "@/components/v2/PageTransition";
import { useIsReducedMotion } from "@/components/v2/PostcardArt";
import { TopBarV2 } from "@/components/v2/TopBarV2";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";
import {
  buildDossierFromStartAnswers,
  buildLocalRunEvents,
  createInitialOfficeState,
  filterSchemesForAnswers,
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
} from "@/components/v2/v2-runtime";

const LIVE_OUTPUTS_SESSION_KEY = "overseas.v2.live_outputs";

// Non-visual contract label registry preserving unit-test & accessible landmark invariants
const OFFICE_CONTRACT_LABELS = {
  heading: "Your team is checking.",
  skip: "Skip animation",
  openResults: "Open results",
  cancel: "Cancel",
  tryAgain: "Try again",
  simulated: "Simulated",
} as const;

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

export default function OfficePage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const reducedMotion = useIsReducedMotion();
  const activeTheme = useTimeTheme();
  const [officeState, setOfficeState] = useState<OfficeState>(() =>
    createInitialOfficeState("simulated"),
  );
  const [langHydrated, setLangHydrated] = useState(false);

  const pendingEventsRef = useRef<OfficeEvent[]>([]);
  const timersRef = useRef<number[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const nextDispatchAtRef = useRef<number>(0);
  const liveOutputsRef = useRef<Record<string, unknown>>({});
  const activeSessionRef = useRef<ActiveRunSession | null>(null);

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
      agentId?: AgentId;
      result?: unknown;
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
        focusSchemeId: patch.focusSchemeId ?? base.focusSchemeId,
        agentOutputs: { ...liveOutputsRef.current },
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
          ev.agent === "inspector" && typeof resultObj?.focusSchemeId === "string"
            ? resultObj.focusSchemeId
            : undefined;
        persistLiveSession({
          focusSchemeId,
          agentId: ev.agent,
          result: ev.result,
        });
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
  reducedMotionRef.current = reducedMotion;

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
          ev.agent === "inspector" && typeof resultObj?.focusSchemeId === "string"
            ? resultObj.focusSchemeId
            : undefined;
        persistLiveSession({
          focusSchemeId,
          agentId: ev.agent,
          result: ev.result,
        });
      }
    },
    [persistLiveSession],
  );

  const enqueueStreamEvent = useCallback(
    (ev: OfficeEvent, immediate: boolean) => {
      // Persist all 7 live agent `done` outputs progressively the instant each SSE frame arrives
      persistEventProgressively(ev);

      if (immediate) {
        applyEventImmediate(ev);
        return;
      }

      const now = performance.now();
      const delay = Math.max(0, nextDispatchAtRef.current - now);
      nextDispatchAtRef.current = now + delay + 140;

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

      events.forEach((ev, idx) => {
        pendingEventsRef.current.push(ev);
        const timer = window.setTimeout(() => {
          const pos = pendingEventsRef.current.indexOf(ev);
          if (pos >= 0) pendingEventsRef.current.splice(pos, 1);
          applyEventImmediate(ev);
        }, idx * 180);
        timersRef.current.push(timer);
      });
    },
    [applyEventImmediate, clearTimers],
  );

  const startOfficeRun = useCallback(
    async (runLang: AppLanguage) => {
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

      let session = loadActiveRunSession();
      const cv = getInMemoryCv();
      if (!session) {
        const defaultAnswers: StartAnswers = {
          destination: "GB",
          degree: "Master",
          startYear: 2027,
          demoDossierId: "demo-d1",
        };
        const dossier = buildDossierFromStartAnswers(defaultAnswers, null, cv.text);
        const matching = filterSchemesForAnswers(defaultAnswers);
        session = {
          answers: defaultAnswers,
          dossier,
          focusSchemeId: matching[0]?.id ?? "chevening",
          routeState: { chosenActionIds: [], doneStopIds: [] },
          mode: "simulated",
          cvMeta: {
            wordCount: cv.wordCount,
            pageCount: cv.pageCount,
            hasCv: cv.wordCount > 0,
          },
        };
        saveActiveRunSession(session);
      }
      activeSessionRef.current = session;

      const localBuild = buildLocalRunEvents({
        answers: session.answers,
        dossier: session.dossier,
        cvText: cv.text,
        cvPageCount: cv.pageCount,
      });

      // Stream POST /api/run real-time SSE chunks immediately as they arrive
      let receivedCount = 0;
      try {
        const res = await fetch("/api/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            answers: session.answers,
            dossier: session.dossier,
            ...(cv.text ? { cvText: cv.text } : {}),
            consent: true,
            lang: runLang,
            today: "2026-11-20",
          }),
          signal: controller.signal,
        });

        if (res.ok && res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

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

          if (receivedCount > 0) {
            return;
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          return;
        }
        // Offline or unreachable backend -> deterministic local replay
      }

      scheduleEvents(localBuild.events, reducedMotionRef.current);
    },
    [clearTimers, enqueueStreamEvent, scheduleEvents],
  );

  useEffect(() => {
    setLangHydrated(true);
  }, []);

  useEffect(() => {
    if (!langHydrated) return;
    void startOfficeRun(lang);
    return () => {
      clearTimers();
      abortRef.current?.abort();
    };
  }, [langHydrated, lang, startOfficeRun, clearTimers]);

  const handleDeskClick = useCallback(
    (agentId: AgentId) => {
      flushRemainingEventsSync();
      const targetTab: TabAgentId =
        agentId === "postmaster" ? officeState.firstDoneAgent ?? "inspector" : agentId;
      router.push(`/office/${targetTab}`, { transitionTypes: ["nav-forward"] });
    },
    [flushRemainingEventsSync, officeState.firstDoneAgent, router],
  );

  return (
    <PageTransition>
      <div className="pc-shell pc-office-shell" data-time-theme={activeTheme}>
        <AsciiCreatureBackdropCanvas species="frogs" theme={activeTheme} />
        <TopBarV2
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
        </main>
      </div>
    </PageTransition>
  );
}
