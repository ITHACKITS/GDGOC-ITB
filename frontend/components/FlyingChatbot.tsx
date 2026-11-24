"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";
import { LucideIcon, type SortingCrewRun } from "./PostcardArt";
import { AsciiMascotCanvas } from "./AsciiMascotCanvas";
import { MascotSpeechBubble } from "./MascotSpeechBubble";
import {
  applyProposalToState,
  buildReplayChatTurn,
  computeSnapshotHash,
  guardAssistantText,
  runDeterministicPlanReview,
  scrubUserMessage,
  type AgentOutputsBundle,
  type ChatTurn,
  type Dossier,
  type PlanReviewResult,
  type PlanSnapshot,
  type ProposalCard,
  type TabAgentId,
} from "./workspace-runtime";

const LIVE_OUTPUTS_SESSION_KEY = "overseas.live_outputs";
const EXTRACTED_PROFILE_SESSION_KEY = "overseas.extracted_profile";

function getTabStarterPrompts(activeTab: TabAgentId, lang: AppLanguage): readonly string[] {
  const isId = lang === "id";
  switch (activeTab) {
    case "inspector":
      return isId
        ? [
            "Jelaskan ringkasan cek syarat tab ini",
            "Ubah IPK saya ke 3.75",
            "Catat skor IELTS 7.0",
          ]
        : [
            "Explain this tab's requirement check",
            "Update my GPA to 3.75",
            "Set IELTS score to 7.0",
          ];
    case "planner":
      return isId
        ? [
            "Dokumen apa yang perlu diprioritaskan?",
            "Tambahkan langkah ke linimasa",
            "Ubah IPK saya ke 3.70",
          ]
        : [
            "Which to-do items should I prioritize?",
            "Add a step to my timeline",
            "Update my GPA to 3.70",
          ];
    case "telegraphist":
      return isId
        ? [
            "Jelaskan urutan jadwal di tab ini",
            "Geser tahap linimasa 45 hari",
            "Tambahkan pengingat persiapan dokumen",
          ]
        : [
            "Explain this timeline sequence",
            "Move timeline stop to 45 days",
            "Add a document prep milestone",
          ];
    case "cartographer":
      return isId
        ? [
            "Bandingkan biaya hidup dan uang saku skema ini",
            "Apa komponen biaya terbesar?",
            "Ubah fokus skema ke LPDP",
          ]
        : [
            "Explain stipend vs. living cost here",
            "Which living expense is largest?",
            "Focus plan on LPDP",
          ];
    case "examiner":
      return isId
        ? [
            "Bagian CV mana yang sudah terbaca?",
            "Catat skor IELTS 7.5",
            "Ubah IPK saya ke 3.80",
          ]
        : [
            "Which CV sections were detected?",
            "Set IELTS score to 7.5",
            "Update my GPA to 3.80",
          ];
    case "community":
    default:
      return isId
        ? [
            "Mengapa tab Komunitas belum dibuka?",
            "Jelaskan temuan utama skema fokus",
            "Catat skor IELTS 7.0",
          ]
        : [
            "Why is Community not open yet?",
            "Summarize key findings for this scheme",
            "Set IELTS score to 7.0",
          ];
  }
}

function readFlyingLiveContext(activeTab: TabAgentId): {
  liveSummary: string;
  extractedProfile: Record<string, unknown> | null;
} {
  let extractedProfile: Record<string, unknown> | null = null;
  const parts: string[] = [];

  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const rawProfile = window.sessionStorage.getItem(EXTRACTED_PROFILE_SESSION_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as Record<string, unknown>;
        if (parsed && typeof parsed === "object") {
          const cleanProfile: Record<string, unknown> = {};
          for (const key of [
            "university",
            "major",
            "gpa",
            "englishScore",
            "degree",
            "startYear",
            "destination",
            "workYears",
            "educationSummary",
            "highlights",
          ]) {
            if (parsed[key] !== undefined && parsed[key] !== null) {
              cleanProfile[key] = parsed[key];
            }
          }
          if (Object.keys(cleanProfile).length > 0) {
            extractedProfile = cleanProfile;
            const profileLine = [
              typeof cleanProfile.university === "string" ? cleanProfile.university : null,
              typeof cleanProfile.major === "string" ? cleanProfile.major : null,
              typeof cleanProfile.gpa === "string" ? `GPA ${cleanProfile.gpa}` : null,
              typeof cleanProfile.englishScore === "string" ? cleanProfile.englishScore : null,
            ]
              .filter(Boolean)
              .join(", ");
            if (profileLine) parts.push(`Profile: ${profileLine}`);
          }
        }
      }

      const rawLive = window.sessionStorage.getItem(LIVE_OUTPUTS_SESSION_KEY);
      if (rawLive) {
        const parsed = JSON.parse(rawLive) as Record<string, Record<string, unknown>>;
        if (parsed && typeof parsed === "object") {
          const activeEntry = parsed[activeTab];
          const activeText =
            (typeof activeEntry?.aiSummary === "string" && activeEntry.aiSummary) ||
            (typeof activeEntry?.aiBriefing === "string" && activeEntry.aiBriefing) ||
            "";
          if (activeText) parts.push(`${activeTab}: ${activeText}`);

          const pmBriefing =
            typeof parsed.postmaster?.aiBriefing === "string"
              ? parsed.postmaster.aiBriefing
              : "";
          if (pmBriefing) parts.push(`Postmaster: ${pmBriefing}`);

          if (activeTab !== "inspector") {
            const inspSummary =
              (typeof parsed.inspector?.aiSummary === "string" && parsed.inspector.aiSummary) ||
              (typeof parsed.inspector?.summaryLine === "string" && parsed.inspector.summaryLine) ||
              "";
            if (inspSummary) parts.push(`Inspector: ${inspSummary}`);
          }
        }
      }
    }
  } catch {
    // Ignore malformed sessionStorage
  }

  return {
    liveSummary: parts.join(" | ").slice(0, 520),
    extractedProfile,
  };
}

interface UndoEntry {
  id: string;
  targetSwarmId: string;
  field?: string;
  beforeText: string;
  dossier: Dossier;
  focusSchemeId: string;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
}

export interface FlyingChatbotProps {
  activeTab: TabAgentId;
  dossier: Dossier;
  focusSchemeId: string;
  routeState: { chosenActionIds: string[]; doneStopIds: string[] };
  bundle: AgentOutputsBundle;
  planSnapshot?: PlanSnapshot | null;
  showPlanReviewer?: boolean;
  onApplyState: (next: {
    dossier: Dossier;
    focusSchemeId: string;
    routeState: { chosenActionIds: string[]; doneStopIds: string[] };
    targetSwarmId: string;
    kind: "apply" | "undo";
  }) => void;
  onTriggerCrew: (run: SortingCrewRun) => void;
}

export function FlyingChatbot({
  activeTab,
  dossier,
  focusSchemeId,
  routeState,
  bundle,
  planSnapshot,
  showPlanReviewer = false,
  onApplyState,
  onTriggerCrew,
}: FlyingChatbotProps) {
  const pathname = usePathname() || "/office/inspector";
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const activeTheme = useTimeTheme();
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [dismissedProposalIds, setDismissedProposalIds] = useState<string[]>([]);
  const [appliedProposalIds, setAppliedProposalIds] = useState<string[]>([]);
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [staleMessage, setStaleMessage] = useState<string | null>(null);
  const [scrubNotice, setScrubNotice] = useState(false);
  const [reviewResult, setReviewResult] = useState<PlanReviewResult | null>(null);
  const [simulatedMode, setSimulatedMode] = useState(false);
  const messagesBoxRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wasSendingRef = useRef(false);

  const starterPrompts = useMemo(
    () => getTabStarterPrompts(activeTab, lang),
    [activeTab, lang],
  );

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const box = messagesBoxRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [turns, isSending, reviewResult, open]);

  useEffect(() => {
    if (wasSendingRef.current && !isSending && open) {
      inputRef.current?.focus();
    }
    wasSendingRef.current = isSending;
  }, [isSending, open]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = 12;
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setOffset((p) => ({ ...p, y: p.y - step }));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setOffset((p) => ({ ...p, y: p.y + step }));
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setOffset((p) => ({ ...p, x: p.x - step }));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setOffset((p) => ({ ...p, x: p.x + step }));
    }
  };

  const sendMessage = async (rawText: string) => {
    const raw = rawText.trim();
    if (!raw || isSending) return;
    setStaleMessage(null);
    setIsSending(true);

    const { text: cleanText, scrubbed } = scrubUserMessage(raw);
    setScrubNotice(scrubbed);

    const userTurn: ChatTurn = {
      id: `user-${Date.now()}`,
      role: "user",
      text: cleanText,
      scrubbed,
    };

    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);

    const snapshotHash = computeSnapshotHash(dossier, focusSchemeId, routeState);
    const liveCtx = readFlyingLiveContext(activeTab);
    const combinedTabSummary = liveCtx.liveSummary
      ? `${bundle.summaryLine} | ${liveCtx.liveSummary}`.slice(0, 600)
      : bundle.summaryLine;
    let assistantTurn: ChatTurn | null = null;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "workspace",
          messages: nextTurns.map((t) => ({ role: t.role, content: t.text })),
          tabId: activeTab,
          tabSummary: combinedTabSummary,
          ...(liveCtx.liveSummary ? { liveSummary: liveCtx.liveSummary } : {}),
          ...(liveCtx.extractedProfile
            ? { extractedProfile: liveCtx.extractedProfile }
            : {}),
          snapshotHash,
          dossier,
          focusSchemeId,
          routeState,
          lang,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          text?: string;
          reply?: string;
          replyText?: string;
          guardReplaced?: boolean;
          guardTriggered?: boolean;
          simulated?: boolean;
          proposals?: ProposalCard[];
        };
        const rawReply = data.text ?? data.reply ?? data.replyText ?? "";
        if (rawReply) {
          const guarded = guardAssistantText(rawReply);
          const wasGuardReplaced =
            guarded.guardReplaced ||
            Boolean(data.guardReplaced) ||
            Boolean(data.guardTriggered);
          const isSim = data.simulated === true;
          setSimulatedMode(isSim);
          assistantTurn = {
            id: `asst-${Date.now()}`,
            role: "assistant",
            text:
              wasGuardReplaced && lang === "id"
                ? "Saya tidak dapat menentukan kelayakan tanpa menjalankan Inspector."
                : guarded.text,
            guardReplaced: wasGuardReplaced,
            simulated: isSim,
            proposals: Array.isArray(data.proposals)
              ? data.proposals.map((p) => ({
                  ...p,
                  baseHash: p.baseHash || snapshotHash,
                }))
              : [],
          };
        }
      }
    } catch {
      // Fallback to local deterministic replay turn
    }

    if (!assistantTurn) {
      setSimulatedMode(true);
      assistantTurn = buildReplayChatTurn({
        userText: cleanText,
        tabId: activeTab,
        dossier,
        focusSchemeId,
        routeState,
        bundle,
        lang,
      });
    }

    setIsSending(false);
    setTurns((prev) => [...prev, assistantTurn!]);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = input.trim();
    if (!raw || isSending) return;
    setInput("");
    await sendMessage(raw);
  };

  const handleRunReview = async () => {
    if (!planSnapshot) return;
    setStaleMessage(null);
    const liveCtx = readFlyingLiveContext(activeTab);
    const isIdLang = lang === "id";
    let result: PlanReviewResult | null = null;
    try {
      const res = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan: planSnapshot,
          ...(liveCtx.liveSummary ? { liveSummary: liveCtx.liveSummary } : {}),
          today: "2026-11-20",
          lang,
        }),
      });
      const ct = res.headers.get("content-type") ?? "";
      if (res.ok && ct.includes("text/event-stream")) {
        const rawStream = await res.text();
        const lines = rawStream.split("\n");
        let streamMode: "live" | "simulated" | null = null;
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const ev = JSON.parse(payload) as {
              type?: string;
              mode?: "live" | "simulated";
              result?: {
                changed?: Array<{ diffSummary?: string; sourceId?: string } | string>;
                missing?: Array<{ label?: string } | string>;
                next?: { label?: string; date?: string } | string | null;
                mode?: "live" | "simulated";
                simulated?: boolean;
                aiRecommendation?: string;
                proposals?: Array<{
                  proposalId?: string;
                  id?: string;
                  op?: ProposalCard["op"];
                  target?: string;
                  to?: string | number | boolean;
                  baseHash?: string;
                  label?: string;
                  beforeText?: string;
                  afterText?: string;
                }>;
              };
            };
            if (ev.type === "task" && (ev.mode === "live" || ev.mode === "simulated")) {
              streamMode = ev.mode;
            }
            if (ev.type === "done" && ev.result && Array.isArray(ev.result.changed)) {
              const r = ev.result;
              const rawChanged = r.changed ?? [];
              const changedStrings =
                rawChanged.length === 0
                  ? [isIdLang ? "Tidak ada yang berubah." : "Nothing changed."]
                  : rawChanged.map((item) =>
                      typeof item === "string"
                        ? item
                        : item.diffSummary ||
                          item.sourceId ||
                          (isIdLang ? "Sumber berubah." : "Source changed."),
                    );
              const missingStrings = (r.missing ?? []).map((item) =>
                typeof item === "string"
                  ? item
                  : item.label || (isIdLang ? "Syarat belum lengkap." : "Missing requirement."),
              );
              const nextStr =
                typeof r.next === "string"
                  ? r.next
                  : r.next && typeof r.next === "object" && r.next.label
                    ? `${r.next.label}${r.next.date ? ` (${r.next.date})` : ""}`
                    : isIdLang
                      ? "Belum ada tanggal tenggat resmi yang terkonfirmasi."
                      : "No confirmed upcoming deadline date.";
              const snapHash = computeSnapshotHash(dossier, focusSchemeId, routeState);
              const mappedProposals: ProposalCard[] = (r.proposals ?? []).map((p, idx) => {
                const stopTarget = p.target ?? "prepare-docs";
                return {
                  id: p.id ?? p.proposalId ?? `rev-prop-${idx}`,
                  op: p.op ?? "add_route_stop",
                  baseHash: snapHash,
                  beforeText: isIdLang
                    ? "Linimasa: Tanggal belum diatur"
                    : (p.beforeText ?? "Timeline: Date not set"),
                  afterText: isIdLang
                    ? p.label ?? "Linimasa: 30 hari sebelum tenggat (Perkiraanmu)"
                    : (p.afterText ??
                        p.label ??
                        "Timeline: 30 days before deadline (Your estimate)"),
                  targetSwarmId: `row-check-${focusSchemeId}`,
                  payload: {
                    stopId: stopTarget,
                    actionId: stopTarget,
                    to: p.to ?? 30,
                  },
                };
              });
              const isSimulated =
                typeof r.simulated === "boolean"
                  ? r.simulated
                  : r.mode
                    ? r.mode !== "live"
                    : streamMode !== "live";
              setSimulatedMode(isSimulated);
              const aiRec =
                typeof r.aiRecommendation === "string" && r.aiRecommendation.trim()
                  ? r.aiRecommendation.trim()
                  : undefined;
              result = {
                changed: changedStrings,
                missing: missingStrings,
                next: nextStr,
                proposals: mappedProposals,
                simulated: isSimulated,
                ...(aiRec ? { aiRecommendation: aiRec } : {}),
              };
            }
          } catch {
            // Ignore malformed SSE line
          }
        }
      } else if (res.ok && ct.includes("application/json")) {
        const json = (await res.json()) as PlanReviewResult;
        if (json && Array.isArray(json.changed)) {
          setSimulatedMode(Boolean(json.simulated));
          result = json;
        }
      }
    } catch {
      // Deterministic local reviewer fallback
    }
    if (!result) {
      result = runDeterministicPlanReview(
        {
          ...planSnapshot,
          dossier,
          focusSchemeId,
          routeState,
        },
        undefined,
        lang,
      );
    }
    setReviewResult(result);
  };

  const handleApplyProposal = (proposal: ProposalCard) => {
    setStaleMessage(null);
    const applied = applyProposalToState({
      proposal,
      dossier,
      focusSchemeId,
      routeState,
    });

    if (!applied.ok) {
      if (applied.reason === "STALE_HASH") {
        setStaleMessage(
          lang === "id"
            ? "Data berubah sejak Postmaster menyarankannya. Tanya lagi."
            : "This changed since the Postmaster suggested it. Ask again.",
        );
      } else {
        setStaleMessage(
          lang === "id"
            ? "Perubahan ini belum bisa diperiksa, sehingga tidak ditawarkan."
            : "This change could not be checked, so it was not offered.",
        );
      }
      return;
    }

    // Push current state onto in-memory Undo stack (max depth 10)
    const field = typeof proposal.payload.field === "string" ? proposal.payload.field : undefined;
    const undoEntry: UndoEntry = {
      id: proposal.id,
      targetSwarmId: proposal.targetSwarmId,
      field,
      beforeText: proposal.beforeText,
      dossier: structuredClone(dossier),
      focusSchemeId,
      routeState: {
        chosenActionIds: [...routeState.chosenActionIds],
        doneStopIds: [...routeState.doneStopIds],
      },
    };
    setUndoStack((prev) => [undoEntry, ...prev].slice(0, 10));
    setAppliedProposalIds((prev) => [...prev, proposal.id]);

    // State commits at t = 0
    onApplyState({
      dossier: applied.dossier,
      focusSchemeId: applied.focusSchemeId,
      routeState: applied.routeState,
      targetSwarmId: proposal.targetSwarmId,
      kind: "apply",
    });

    // Play the cursor swarm over the matching data-swarm-id row
    onTriggerCrew({
      id: `crew-apply-${Date.now()}`,
      kind: "apply",
      targetSwarmIds: [proposal.targetSwarmId],
      field,
      label: proposal.afterText,
    });
  };

  const handleUndo = () => {
    const top = undoStack[0];
    if (!top) return;
    setStaleMessage(null);
    setUndoStack((prev) => prev.slice(1));

    // Restore state at t = 0
    onApplyState({
      dossier: top.dossier,
      focusSchemeId: top.focusSchemeId,
      routeState: top.routeState,
      targetSwarmId: top.targetSwarmId,
      kind: "undo",
    });

    // Play the shorter undo swarm, putting the old value back
    onTriggerCrew({
      id: `crew-undo-${Date.now()}`,
      kind: "undo",
      targetSwarmIds: [top.targetSwarmId],
      field: top.field,
      label: top.beforeText,
    });
  };

  const isId = lang === "id";
  const panelTitle = isId ? "Tanya atau ubah tab ini" : "Ask or change this tab";
  const reviewLabel = isId ? "Tinjau rencana ini" : "Review this plan";
  const [portalReady, setPortalReady] = useState(false);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const chatbotNode = (
    <>
      {!open && (
        <div
          className="pc-chat-trigger-wrap"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px)`,
          }}
        >
          <MascotSpeechBubble
            pathname={pathname}
            tabId={activeTab}
            lang={lang}
            theme={activeTheme}
            onOpenChat={() => setOpen(true)}
          />
          <button
            type="button"
            className="pc-chat-koi-btn"
            onClick={() => setOpen(true)}
            onKeyDown={handleTriggerKeyDown}
            aria-label={panelTitle}
            data-testid="flying-chatbot-trigger"
          >
            <AsciiMascotCanvas size={88} isOpen={open} interactive={false} />
            <span className="pc-sr-only">
              {showPlanReviewer ? reviewLabel : panelTitle}
            </span>
          </button>
        </div>
      )}

      {open && (
        <aside
          className="pc-chat-panel"
          aria-label={panelTitle}
          data-testid="flying-chatbot-panel"
          data-time-theme={activeTheme}
          data-pond-ui="true"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              marginBottom: "12px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <AsciiMascotCanvas size={44} isOpen={true} interactive={false} />
              <h2 style={{ fontSize: "var(--type-20)" }}>{panelTitle}</h2>
            </div>
            <button
              type="button"
              className="btn btn--quiet btn--icon"
              onClick={() => setOpen(false)}
              aria-label={isId ? "Tutup obrolan" : "Close chat"}
              data-testid="flying-chatbot-close"
            >
              <LucideIcon name="close" size={18} />
            </button>
          </div>

          <div className="pc-chip-row" style={{ marginBottom: "12px" }}>
            <span className="pc-chip">{isId ? "Buatan AI" : "AI-made"}</span>
            {simulatedMode && (
              <span className="pc-chip">{isId ? "Simulasi" : "Simulated"}</span>
            )}
            {showPlanReviewer && (
              <button
                type="button"
                className="pc-chip pc-chip--choice"
                onClick={handleRunReview}
                data-testid="review-this-plan-chip"
              >
                {reviewLabel}
              </button>
            )}
          </div>

          <div
            ref={messagesBoxRef}
            style={{
              maxHeight: "300px",
              overflowY: "auto",
              paddingRight: "2px",
              marginBottom: "10px",
            }}
            data-testid="flying-chatbot-scroll"
          >
            {reviewResult && (
              <div
                className="pc-proposal"
                data-testid="plan-reviewer-output"
                style={{ marginBottom: "12px" }}
              >
                <div style={{ marginBottom: "8px" }}>
                  <strong>{isId ? "1. Berubah:" : "1. Changed:"}</strong>{" "}
                  <span>{reviewResult.changed.join(" ")}</span>
                </div>
                <div style={{ marginBottom: "8px" }}>
                  <strong>{isId ? "2. Kurang:" : "2. Missing:"}</strong>{" "}
                  <span>
                    {reviewResult.missing.length > 0
                      ? reviewResult.missing.join("; ")
                      : isId
                        ? "Tidak ada."
                        : "None."}
                  </span>
                </div>
                <div style={{ marginBottom: "8px" }}>
                  <strong>{isId ? "3. Berikutnya:" : "3. Next:"}</strong>{" "}
                  <span>{reviewResult.next}</span>
                </div>

                {reviewResult.aiRecommendation && (
                  <div
                    style={{ marginBottom: "8px" }}
                    data-testid="plan-reviewer-ai-rec"
                  >
                    <strong>{isId ? "Rekomendasi:" : "Recommendation:"}</strong>{" "}
                    <span>{reviewResult.aiRecommendation}</span>
                  </div>
                )}

                {reviewResult.proposals.map((prop) => {
                  if (dismissedProposalIds.includes(prop.id)) return null;
                  const isApplied = appliedProposalIds.includes(prop.id);
                  return (
                    <div
                      key={prop.id}
                      className="pc-proposal"
                      data-testid="chat-proposal-card"
                    >
                      <p style={{ margin: "0 0 4px", fontSize: "var(--type-14)" }}>
                        {isId ? "Sebelum:" : "Before:"} {prop.beforeText}
                      </p>
                      <p style={{ margin: "0 0 8px", fontSize: "var(--type-14)" }}>
                        {isId ? "Sesudah:" : "After:"} <strong>{prop.afterText}</strong>
                      </p>
                      <div className="pc-button-row">
                        {!isApplied && (
                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={() => handleApplyProposal(prop)}
                            data-testid="proposal-apply-btn"
                          >
                            {isId ? "Terapkan" : "Apply"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--quiet"
                          onClick={() =>
                            setDismissedProposalIds((p) => [...p, prop.id])
                          }
                          data-testid="proposal-dismiss-btn"
                        >
                          {isId ? "Tutup" : "Dismiss"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {turns.length === 0 && !isSending && (
              <div
                className="pc-chip-row"
                style={{ marginBottom: "10px" }}
                data-testid="flying-chatbot-starters"
              >
                {starterPrompts.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    className="pc-chip pc-chip--choice"
                    onClick={() => {
                      void sendMessage(promptText);
                    }}
                    data-testid="flying-chatbot-starter-chip"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            )}

            {turns.map((turn) => (
              <div
                key={turn.id}
                style={{
                  marginBottom: "12px",
                  paddingBottom: "8px",
                  borderBottom: "1px solid var(--pc-border)",
                }}
                data-testid={`chat-turn-${turn.role}`}
              >
                <p style={{ margin: "0 0 4px", fontSize: "var(--type-16)" }}>
                  {turn.text}
                </p>
                {turn.guardReplaced && (
                  <p
                    style={{ margin: "4px 0 0", fontSize: "var(--type-14)" }}
                    data-testid="chat-guard-flag"
                  >
                    {isId
                      ? "Diganti: klaim kelayakan tidak didukung"
                      : "Replaced: unsupported eligibility claim"}
                  </p>
                )}
                {turn.proposals?.map((prop) => {
                  if (dismissedProposalIds.includes(prop.id)) return null;
                  const isApplied = appliedProposalIds.includes(prop.id);
                  return (
                    <div
                      key={prop.id}
                      className="pc-proposal"
                      data-testid="chat-proposal-card"
                    >
                      <p style={{ margin: "0 0 4px", fontSize: "var(--type-14)" }}>
                        {isId ? "Sebelum:" : "Before:"} {prop.beforeText}
                      </p>
                      <p style={{ margin: "0 0 8px", fontSize: "var(--type-14)" }}>
                        {isId ? "Sesudah:" : "After:"} <strong>{prop.afterText}</strong>
                      </p>
                      <div className="pc-button-row">
                        {!isApplied && (
                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={() => handleApplyProposal(prop)}
                            data-testid="proposal-apply-btn"
                          >
                            {isId ? "Terapkan" : "Apply"}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--quiet"
                          onClick={() =>
                            setDismissedProposalIds((p) => [...p, prop.id])
                          }
                          data-testid="proposal-dismiss-btn"
                        >
                          {isId ? "Tutup" : "Dismiss"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}

            {isSending && (
              <div
                style={{
                  marginBottom: "12px",
                  paddingBottom: "8px",
                  borderBottom: "1px solid var(--pc-border)",
                }}
                aria-live="polite"
                data-testid="flying-chatbot-typing"
              >
                <p style={{ margin: 0, fontSize: "var(--type-16)" }}>...</p>
              </div>
            )}
          </div>

          {undoStack.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={handleUndo}
                data-testid="proposal-undo-btn"
              >
                {isId ? "Urungkan" : "Undo"}
              </button>
            </div>
          )}

          {staleMessage && (
            <p
              role="alert"
              style={{ margin: "0 0 10px", fontSize: "var(--type-14)" }}
              data-testid="chat-stale-alert"
            >
              {staleMessage}
            </p>
          )}

          {scrubNotice && (
            <p
              style={{ margin: "0 0 10px", fontSize: "var(--type-14)" }}
              data-testid="chat-scrub-notice"
            >
              {isId
                ? "Beberapa detail pribadi dihapus sebelum dikirim."
                : "Some details were removed before sending."}
            </p>
          )}

          <form onSubmit={handleSend} style={{ display: "flex", gap: "8px", marginBottom: "10px" }}>
            <input
              ref={inputRef}
              type="text"
              className="pc-input"
              style={{ flex: "1 1 auto" }}
              placeholder={isId ? "Tulis pesan..." : "Type here"}
              aria-label={panelTitle}
              value={input}
              disabled={isSending}
              onChange={(e) => setInput(e.target.value)}
              data-testid="flying-chatbot-input"
            />
            <button
              type="submit"
              className="btn btn--secondary"
              disabled={isSending}
              data-testid="flying-chatbot-send"
            >
              {isId ? "Kirim" : "Send"}
            </button>
          </form>

          <p style={{ margin: "0 0 6px", fontSize: "var(--type-14)" }}>
            {isId
              ? "Jangan sertakan nama, nomor identitas, atau kontak."
              : "No names, IDs or contacts."}
          </p>
          <p style={{ margin: "0 0 4px", fontSize: "var(--type-14)" }}>
            {isId
              ? "Penunjuk hanyalah dekorasi. Aplikasi menerapkan perubahan setelah kamu menekan Terapkan."
              : "Pointers are decoration. The app makes the change after you press Apply."}
          </p>
          <p style={{ margin: 0, fontSize: "var(--type-14)" }}>
            {isId ? "Bukan keputusan kelayakan." : "Not an eligibility decision."}
          </p>
        </aside>
      )}
    </>
  );

  if (!portalReady || typeof document === "undefined") {
    return null;
  }

  return createPortal(chatbotNode, document.body);
}
