"use client";

import React, { useCallback, useEffect, useRef } from "react";
import type { AppLanguage } from "@/lib/i18n/use-language";
import type { TimeOfDayTheme } from "@/lib/time-theme";
import {
  AGENT_ROSTER,
  TAB_AGENTS,
  type AgentId,
  type OfficeState,
} from "./workspace-runtime";

/** Where the ship is on its voyage (see public/agent-office/js/voyage.js). */
export type VoyagePhase = "docked" | "departing" | "atSea" | "crossing" | "arriving" | "arrived";

export interface AgentOffice3DFrameProps {
  officeState: OfficeState;
  theme: TimeOfDayTheme;
  lang?: AppLanguage;
  reducedMotion?: boolean;
  voyage?: VoyagePhase;
  /** Name shown on the destination island's pier sign. */
  destination?: string | null;
  /** ISO country code of the destination: picks the island's landmark. */
  destinationCode?: string | null;
  onDeskClick: (agentId: AgentId) => void;
}

const VALID_AGENT_IDS = new Set<string>(AGENT_ROSTER.map((a) => a.id));

const TAB_LABEL_ID: Record<string, string> = {
  inspector: "Cek",
  planner: "Tugas",
  telegraphist: "Linimasa",
  cartographer: "Biaya",
  examiner: "Dokumen",
  community: "Komunitas",
};

const STATUS_LABEL_ID: Record<string, string> = {
  Waiting: "Menunggu",
  Working: "Bekerja",
  Done: "Selesai",
  Error: "Gagal",
};

export function AgentOffice3DFrame({
  officeState,
  theme,
  lang = "en",
  reducedMotion = false,
  voyage = "docked",
  destination = null,
  destinationCode = null,
  onDeskClick,
}: AgentOffice3DFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stateRef = useRef({ officeState, theme, lang, reducedMotion, voyage, destination, destinationCode });
  useEffect(() => {
    stateRef.current = { officeState, theme, lang, reducedMotion, voyage, destination, destinationCode };
  }, [officeState, theme, lang, reducedMotion, voyage, destination, destinationCode]);

  const syncToIframe = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const {
      officeState: currentOffice,
      theme: currentTheme,
      lang: currentLang,
      reducedMotion: currentReduced,
      voyage: currentVoyage,
      destination: currentDestination,
      destinationCode: currentDestinationCode,
    } = stateRef.current;
    win.postMessage(
      {
        type: "overseas-office-sync",
        officeState: currentOffice,
        theme: currentTheme,
        lang: currentLang,
        reducedMotion: currentReduced,
        voyage: {
          phase: currentVoyage,
          destination: currentDestination ?? undefined,
          code: currentDestinationCode ?? undefined,
        },
      },
      window.location.origin,
    );
  }, []);

  useEffect(() => {
    syncToIframe();
  }, [officeState, theme, lang, reducedMotion, voyage, destination, destinationCode, syncToIframe]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== iframeRef.current?.contentWindow
      ) {
        return;
      }
      const data = event.data as { type?: string; agentId?: string } | null;
      if (!data || typeof data !== "object") return;

      if (data.type === "overseas-office-ready") {
        syncToIframe();
        return;
      }

      if (
        data.type === "overseas-open-agent" &&
        typeof data.agentId === "string" &&
        VALID_AGENT_IDS.has(data.agentId)
      ) {
        onDeskClick(data.agentId as AgentId);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onDeskClick, syncToIframe]);

  return (
    <div
      className="pc-office-3d-wrap pc-office-3d-frame"
      data-testid="agent-office-board"
      data-meeting-active={officeState.meetingActive ? "true" : "false"}
      style={{
        position: "relative",
        width: "100%",
        height: "100svh",
        minHeight: "520px",
        background: "transparent",
      }}
    >
      <iframe
        ref={iframeRef}
        src="/agent-office/overseas-office.html"
        title={lang === "id" ? "Kantor Agen 3D" : "3D Agent Office"}
        className="pc-office-3d-iframe"
        onLoad={syncToIframe}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          border: 0,
          background: "transparent",
        }}
      />

      {/* Screen-reader and keyboard-accessible desk triggers */}
      <div className="pc-sr-only" data-testid="office-desks-grid">
        {TAB_AGENTS.map((meta) => {
          const st = officeState.agents[meta.id];
          const tabText =
            lang === "id" ? (TAB_LABEL_ID[meta.id] ?? meta.tabLabel) : meta.tabLabel;
          const statusText =
            lang === "id" ? (STATUS_LABEL_ID[st.status] ?? st.status) : st.status;
          return (
            <button
              key={meta.id}
              type="button"
              onClick={() => onDeskClick(meta.id)}
              data-testid={`office-desk-${meta.id}`}
              data-desk-status={st.status}
            >
              {lang === "id"
                ? `Buka ${meta.displayName} (${tabText}) — ${statusText}`
                : `Open ${meta.displayName} (${tabText}) — ${statusText}`}
            </button>
          );
        })}
      </div>
    </div>
  );
}
