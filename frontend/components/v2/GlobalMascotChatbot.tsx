"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";
import { AsciiMascotCanvas } from "./AsciiMascotCanvas";
import { LucideIcon } from "./PostcardArt";
import {
  guardAssistantText,
  loadActiveRunSession,
  scrubUserMessage,
} from "./v2-runtime";

interface MascotMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  scrubbed?: boolean;
}

const LIVE_OUTPUTS_SESSION_KEY = "overseas.v2.live_outputs";
const EXTRACTED_PROFILE_SESSION_KEY = "overseas.v2.extracted_profile";

interface StoredExtractedProfile {
  university?: string | null;
  major?: string | null;
  gpa?: string | null;
  englishScore?: string | null;
  degree?: string | null;
  startYear?: number | null;
  destination?: string | null;
  workYears?: number | null;
  educationSummary?: string | null;
  highlights?: string[];
}

interface StoredLiveOutputs {
  postmaster?: { aiBriefing?: string };
  inspector?: { aiSummary?: string; summaryLine?: string };
  planner?: { aiSummary?: string };
  telegraphist?: { aiSummary?: string };
  cartographer?: { aiSummary?: string };
  examiner?: { aiSummary?: string };
  community?: { aiBriefing?: string };
}

function readMascotSessionContext(pathname: string): {
  extractedProfile: StoredExtractedProfile | null;
  liveSummary: string;
  tabSummary: string;
} {
  let extractedProfile: StoredExtractedProfile | null = null;
  let liveOutputs: StoredLiveOutputs | null = null;

  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const rawProfile = window.sessionStorage.getItem(EXTRACTED_PROFILE_SESSION_KEY);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile) as Record<string, unknown>;
        if (parsed && typeof parsed === "object") {
          extractedProfile = {
            university: typeof parsed.university === "string" ? parsed.university : null,
            major: typeof parsed.major === "string" ? parsed.major : null,
            gpa: typeof parsed.gpa === "string" ? parsed.gpa : null,
            englishScore: typeof parsed.englishScore === "string" ? parsed.englishScore : null,
            degree: typeof parsed.degree === "string" ? parsed.degree : null,
            startYear: typeof parsed.startYear === "number" ? parsed.startYear : null,
            destination: typeof parsed.destination === "string" ? parsed.destination : null,
            workYears: typeof parsed.workYears === "number" ? parsed.workYears : null,
            educationSummary:
              typeof parsed.educationSummary === "string"
                ? parsed.educationSummary.slice(0, 160)
                : null,
            highlights: Array.isArray(parsed.highlights)
              ? parsed.highlights
                  .filter((h): h is string => typeof h === "string" && h.trim().length > 0)
                  .slice(0, 4)
              : undefined,
          };
        }
      }

      const rawLive = window.sessionStorage.getItem(LIVE_OUTPUTS_SESSION_KEY);
      if (rawLive) {
        const parsed = JSON.parse(rawLive) as StoredLiveOutputs;
        if (parsed && typeof parsed === "object") {
          liveOutputs = parsed;
        }
      }
    }
  } catch {
    // Ignore malformed sessionStorage entries
  }

  const profileParts: string[] = [];
  if (extractedProfile) {
    if (extractedProfile.university) profileParts.push(`University: ${extractedProfile.university}`);
    if (extractedProfile.major) profileParts.push(`Major: ${extractedProfile.major}`);
    if (extractedProfile.gpa) profileParts.push(`GPA: ${extractedProfile.gpa}`);
    if (extractedProfile.englishScore) profileParts.push(`English: ${extractedProfile.englishScore}`);
    if (extractedProfile.workYears !== null && extractedProfile.workYears !== undefined) {
      profileParts.push(`Work: ${extractedProfile.workYears}y`);
    }
    if (extractedProfile.highlights && extractedProfile.highlights.length > 0) {
      profileParts.push(`Highlights: ${extractedProfile.highlights.slice(0, 2).join("; ")}`);
    }
  }

  const liveParts: string[] = [];
  if (liveOutputs?.postmaster?.aiBriefing) {
    liveParts.push(`Postmaster: ${liveOutputs.postmaster.aiBriefing}`);
  }
  if (liveOutputs?.inspector?.aiSummary) {
    liveParts.push(`Inspector: ${liveOutputs.inspector.aiSummary}`);
  } else if (liveOutputs?.inspector?.summaryLine) {
    liveParts.push(`Inspector: ${liveOutputs.inspector.summaryLine}`);
  }
  if (liveOutputs?.examiner?.aiSummary) {
    liveParts.push(`Examiner: ${liveOutputs.examiner.aiSummary}`);
  }

  const liveSummary = [...profileParts, ...liveParts].join(" | ").slice(0, 520);
  const tabSummary = liveSummary
    ? `Route ${pathname} | ${liveSummary}`.slice(0, 600)
    : `Route ${pathname}`;

  return { extractedProfile, liveSummary, tabSummary };
}

const CHAT_COPY: Record<
  AppLanguage,
  {
    subtitle: string;
    welcome: string;
    starters: readonly string[];
    placeholder: string;
    scrubNotice: string;
    openAria: string;
    panelAria: string;
    closeAria: string;
    inputAria: string;
    sendAria: string;
    historyAria: string;
    fallback: string;
  }
> = {
  en: {
    subtitle: "Study-abroad companion",
    welcome:
      "Hi! I'm Koi, your study-abroad companion. Ask me anything about scholarships, your profile, or how Overseas works.",
    starters: [
      "How Overseas works",
      "Scholarship tips",
      "Check my profile",
    ],
    placeholder: "Write a message...",
    scrubNotice: "Some details were removed before sending.",
    openAria: "Open Koi Scholar chat",
    panelAria: "Koi Scholar companion chat",
    closeAria: "Close chat",
    inputAria: "Message Koi",
    sendAria: "Send message",
    historyAria: "Conversation history",
    fallback:
      "I'm Koi, your study-abroad companion. Upload your CV on /start to check scholarships across our 7 specialist stations in /office.",
  },
  id: {
    subtitle: "Pendamping kuliah luar negeri",
    welcome:
      "Halo! Saya Koi, pendamping kuliah luar negerimu. Tanyakan soal beasiswa, profilmu, atau cara kerja Overseas.",
    starters: [
      "Cara kerja Overseas",
      "Tips beasiswa",
      "Cek profil saya",
    ],
    placeholder: "Tulis pesan...",
    scrubNotice: "Beberapa detail pribadi dihapus sebelum dikirim.",
    openAria: "Buka chat Koi Scholar",
    panelAria: "Chat pendamping Koi Scholar",
    closeAria: "Tutup chat",
    inputAria: "Kirim pesan ke Koi",
    sendAria: "Kirim pesan",
    historyAria: "Riwayat percakapan",
    fallback:
      "Saya Koi, pendamping studi luar negerimu. Unggah CV kamu di /start agar 7 agen spesialis di /office memetakan beasiswa yang cocok.",
  },
};

function buildMascotFallbackReply(
  userText: string,
  pathname: string,
  lang: AppLanguage,
  extractedProfile: StoredExtractedProfile | null,
): string {
  const q = userText.toLowerCase();

  if (lang === "id") {
    if ((q.includes("profil") || q.includes("cv") || q.includes("ipk")) && extractedProfile) {
      const details = [
        extractedProfile.university,
        extractedProfile.major,
        extractedProfile.gpa ? `IPK ${extractedProfile.gpa}` : null,
        extractedProfile.englishScore,
      ].filter(Boolean);
      if (details.length > 0) {
        return `Profil CV kamu tercatat (${details.join(", ")}). Buka tab Check dan Documents di /office/inspector untuk melihat pemetaan beasiswa dan dokumennya.`;
      }
    }
    if (q.includes("cara kerja") || q.includes("agent") || q.includes("office")) {
      return "Unggah CV di /start, lengkapi detail singkat, lalu 7 agen spesialis di /office akan mengecek beasiswa, jadwal, biaya, dan dokumenmu.";
    }
    if (q.includes("tip") || q.includes("beasiswa") || q.includes("gpa") || q.includes("ipk")) {
      return "Tips cepat: siapkan CV terbaru dengan IPK dan skor bahasa Inggris yang jelas, siapkan 2 pemberi rekomendasi lebih awal, lalu cek tab Check dan Timeline di /office/inspector.";
    }
    if (pathname === "/start") {
      return "Letakkan file CV kamu di kotak upload atau pilih 'Atau isi manual' untuk mulai.";
    }
    return CHAT_COPY.id.fallback;
  }

  if ((q.includes("profile") || q.includes("cv") || q.includes("gpa")) && extractedProfile) {
    const details = [
      extractedProfile.university,
      extractedProfile.major,
      extractedProfile.gpa ? `GPA ${extractedProfile.gpa}` : null,
      extractedProfile.englishScore,
    ].filter(Boolean);
    if (details.length > 0) {
      return `Your CV profile is loaded (${details.join(", ")}). Open the Check and Documents tabs in /office/inspector to inspect your scholarship checks and document checklist.`;
    }
  }
  if (q.includes("how") || q.includes("work") || q.includes("agent") || q.includes("office")) {
    return "Upload your CV on /start, answer any quick follow-ups, and 7 specialist agents in /office check scholarships, timelines, costs, and documents for you.";
  }
  if (q.includes("tip") || q.includes("scholarship") || q.includes("gpa") || q.includes("ielts")) {
    return "Three quick tips: keep your GPA and English score clear on your CV, line up two referees early, and check the Check and Timeline tabs in /office/inspector.";
  }
  if (pathname === "/start") {
    return "Drop your CV in the upload box or choose 'Or answer manually' to begin.";
  }
  return CHAT_COPY.en.fallback;
}

export function GlobalMascotChatbot() {
  const pathname = usePathname() || "/";
  const { lang } = useLanguage();
  const copy = CHAT_COPY[lang];
  const [open, setOpen] = useState(false);
  const activeTheme = useTimeTheme();
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [input, setInput] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [scrubNotice, setScrubNotice] = useState(false);
  const [messages, setMessages] = useState<MascotMessage[]>([
    {
      id: "mascot-welcome",
      role: "assistant",
      text: CHAT_COPY.en.welcome,
    },
  ]);
  const messagesBoxRef = useRef<HTMLDivElement | null>(null);

  // Auto-hide ONLY on detail routes where AgentDetailView already mounts FlyingChatbot
  const hasLocalFlyingChatbot =
    (pathname.startsWith("/office/") && pathname !== "/office") ||
    (pathname.startsWith("/plans/") && pathname !== "/plans");

  // Keep initial welcome greeting synced with active language before conversation starts
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === "mascot-welcome") {
        return [{ ...prev[0], text: CHAT_COPY[lang].welcome }];
      }
      return prev;
    });
  }, [lang]);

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
  }, [messages, isThinking, open]);

  if (hasLocalFlyingChatbot) {
    return null;
  }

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

  const sendQuestion = async (rawQuestion: string) => {
    const raw = rawQuestion.trim();
    if (!raw || isThinking) return;

    const { text: cleanText, scrubbed } = scrubUserMessage(raw);
    setScrubNotice(scrubbed);

    const userMsg: MascotMessage = {
      id: `mascot-user-${Date.now()}`,
      role: "user",
      text: cleanText,
      scrubbed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsThinking(true);

    const sessionCtx = readMascotSessionContext(pathname);
    let replyText = buildMascotFallbackReply(
      cleanText,
      pathname,
      lang,
      sessionCtx.extractedProfile,
    );

    try {
      const activeSession = loadActiveRunSession();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({
            role: m.role,
            content: m.text,
          })),
          tabId: "inspector",
          tabSummary: sessionCtx.tabSummary,
          ...(sessionCtx.liveSummary ? { liveSummary: sessionCtx.liveSummary } : {}),
          ...(sessionCtx.extractedProfile
            ? { extractedProfile: sessionCtx.extractedProfile }
            : {}),
          dossier: activeSession?.dossier,
          focusSchemeId: activeSession?.focusSchemeId,
          lang,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          text?: string;
          reply?: string;
          replyText?: string;
        };
        const apiReply = (data.text ?? data.reply ?? data.replyText ?? "").trim();
        if (apiReply) {
          replyText = apiReply;
        }
      }
    } catch {
      // Fall back to context-aware reply on network failure
    }

    const guarded = guardAssistantText(replyText);
    const assistantMsg: MascotMessage = {
      id: `mascot-asst-${Date.now()}`,
      role: "assistant",
      text: guarded.text,
    };

    setIsThinking(false);
    setMessages((prev) => [...prev, assistantMsg]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isThinking) return;
    const current = input;
    setInput("");
    await sendQuestion(current);
  };

  return (
    <>
      <div
        className="pc-mascot-widget-wrap"
        data-pond-ui="true"
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px)`,
        }}
      >
        <button
          type="button"
          className="pc-mascot-trigger-btn"
          onClick={() => setOpen((prev) => !prev)}
          onKeyDown={handleTriggerKeyDown}
          aria-label={copy.openAria}
          aria-expanded={open}
          data-testid="global-mascot-trigger"
        >
          <AsciiMascotCanvas size={96} isOpen={open} interactive={false} />
        </button>
      </div>

      {open && (
        <aside
          className="pc-mascot-chat-panel"
          role="dialog"
          aria-modal="false"
          aria-label={copy.panelAria}
          data-testid="global-mascot-panel"
          data-time-theme={activeTheme}
          data-pond-ui="true"
        >
          <div className="pc-mascot-chat-panel__header">
            <div className="pc-mascot-chat-panel__brand">
              <AsciiMascotCanvas size={36} isOpen={true} interactive={false} />
              <div className="pc-mascot-chat-panel__titles">
                <h2 className="pc-mascot-chat-panel__title">Koi</h2>
                <span className="pc-mascot-chat-panel__subtitle">
                  {copy.subtitle}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="pc-mascot-chat-panel__close"
              onClick={() => setOpen(false)}
              aria-label={copy.closeAria}
              data-testid="global-mascot-close"
            >
              <LucideIcon name="close" size={16} />
            </button>
          </div>

          <div
            ref={messagesBoxRef}
            className="pc-mascot-chat-panel__messages"
            role="log"
            aria-label={copy.historyAria}
            tabIndex={0}
            data-testid="global-mascot-messages"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`pc-mascot-chat-turn pc-mascot-chat-turn--${msg.role}`}
                data-testid={`global-mascot-turn-${msg.role}`}
              >
                <p className="pc-mascot-chat-turn__text">{msg.text}</p>
              </div>
            ))}

            {isThinking && (
              <div
                className="pc-mascot-chat-turn pc-mascot-chat-turn--assistant pc-mascot-chat-turn--typing"
                aria-live="polite"
                data-testid="global-mascot-typing"
              >
                <p className="pc-mascot-chat-turn__text">...</p>
              </div>
            )}

            {messages.length === 1 && !isThinking && (
              <div className="pc-mascot-chat-panel__starters">
                {copy.starters.map((q) => (
                  <button
                    key={q}
                    type="button"
                    className="pc-mascot-starter-pill"
                    onClick={() => {
                      void sendQuestion(q);
                    }}
                    data-testid="global-mascot-chip"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          {scrubNotice && (
            <p
              className="pc-mascot-chat-panel__notice"
              data-testid="global-mascot-scrub-notice"
            >
              {copy.scrubNotice}
            </p>
          )}

          <form
            onSubmit={handleSubmit}
            className="pc-mascot-chat-panel__form"
          >
            <input
              type="text"
              className="pc-mascot-chat-panel__input"
              placeholder={copy.placeholder}
              aria-label={copy.inputAria}
              value={input}
              disabled={isThinking}
              onChange={(e) => setInput(e.target.value)}
              data-testid="global-mascot-input"
            />
            <button
              type="submit"
              className="pc-mascot-chat-panel__send"
              aria-label={copy.sendAria}
              disabled={isThinking}
              data-testid="global-mascot-send"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 19V5" />
                <path d="m5 12 7-7 7 7" />
              </svg>
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
