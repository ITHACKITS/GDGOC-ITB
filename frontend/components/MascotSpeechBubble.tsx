"use client";

import React, { useEffect, useRef, useState } from "react";
import type { AppLanguage } from "@/lib/i18n/use-language";
import type { TimeOfDayTheme } from "@/lib/time-theme";
import {
  getMascotBubbleCopy,
  getMascotBubbleStorageKey,
} from "@/lib/mascot-bubbles";
import { bubbleCoversControl, collectPageControlBoxes } from "../lib/mascot-avoid";
import "../styles/mascot-bubble.css";

export interface MascotSpeechBubbleProps {
  pathname: string;
  tabId?: string | null;
  hasPlans?: boolean;
  lang: AppLanguage;
  theme: TimeOfDayTheme;
  onOpenChat: () => void;
}

export function MascotSpeechBubble({
  pathname,
  tabId,
  hasPlans = false,
  lang,
  theme,
  onOpenChat,
}: MascotSpeechBubbleProps) {
  const { routeKey, text } = getMascotBubbleCopy({
    pathname,
    tabId,
    hasPlans,
    lang,
  });
  const storageKey = getMascotBubbleStorageKey(routeKey);

  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(true);
  const [avoiding, setAvoiding] = useState(false);
  const bubbleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const stored =
        typeof window !== "undefined" && window.sessionStorage
          ? window.sessionStorage.getItem(storageKey)
          : null;
      setDismissed(stored === "1");
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  const visible = mounted && !dismissed;

  // Step aside whenever the bubble would sit on a page control (primary buttons included), so it
  // never covers a button or intercepts its clicks. Re-checked on layout changes.
  useEffect(() => {
    if (!visible) return;
    let frame = 0;
    let timer = 0;
    const check = () => {
      const el = bubbleRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const covers = bubbleCoversControl(
        { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        collectPageControlBoxes(document),
      );
      setAvoiding((prev) => (prev === covers ? prev : covers));
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        window.cancelAnimationFrame(frame);
        frame = window.requestAnimationFrame(check);
      }, 90);
    };
    schedule();
    const late = window.setTimeout(check, 900);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    const observer =
      typeof MutationObserver === "undefined" ? null : new MutationObserver(schedule);
    observer?.observe(document.body, { childList: true, subtree: true });
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(late);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      observer?.disconnect();
    };
  }, [visible, routeKey, text]);

  if (!visible) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(storageKey, "1");
      }
    } catch {
      // Ignore sessionStorage restrictions in private browsing
    }
  };

  const dismissLabel = lang === "id" ? "Tutup saran" : "Dismiss tip";

  return (
    <div
      key={routeKey}
      ref={bubbleRef}
      className="pc-mascot-bubble"
      data-avoiding={avoiding ? "true" : undefined}
      style={avoiding ? { visibility: "hidden", pointerEvents: "none" } : undefined}
      role="status"
      aria-live="off"
      data-time-theme={theme}
      data-route-key={routeKey}
      data-pond-ui="true"
      data-testid="mascot-speech-bubble"
    >
      <button
        type="button"
        className="pc-mascot-bubble__action"
        onClick={onOpenChat}
        data-testid="mascot-bubble-action"
      >
        {text}
      </button>
      <button
        type="button"
        className="pc-mascot-bubble__dismiss"
        onClick={handleDismiss}
        aria-label={dismissLabel}
        data-testid="mascot-bubble-dismiss"
      >
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </div>
  );
}
