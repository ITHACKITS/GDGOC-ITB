"use client";

import React, { useEffect, useState } from "react";
import type { AppLanguage } from "@/lib/i18n/use-language";
import type { TimeOfDayTheme } from "@/lib/v2/time-theme";
import {
  getMascotBubbleCopy,
  getMascotBubbleStorageKey,
} from "../../lib/v2/mascot-bubbles";
import "../../styles/mascot-bubble.css";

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

  if (!mounted || dismissed) {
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
      className="pc-mascot-bubble"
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
