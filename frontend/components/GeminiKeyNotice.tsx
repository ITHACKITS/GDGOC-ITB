"use client";

import React, { useEffect, useState } from "react";
import { GEMINI_KEY_CHANGED_EVENT, OPEN_PROFILE_EVENT } from "./ProfileMenu";

// A one-line notice inside the chat panels: the AI is off until the signed-in user adds
// their Gemini API key, with a button that opens the profile popup. Hidden when a key is
// set, and for visitors who are not signed in (they cannot add one yet).

export function GeminiKeyNotice({ lang }: { lang: "en" | "id" }) {
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    const check = () => {
      fetch("/api/profile/gemini-key", { credentials: "same-origin" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { hasKey?: boolean } | null) => {
          if (active) setMissing(data !== null && !data.hasKey);
        })
        .catch(() => {});
    };
    check();
    window.addEventListener(GEMINI_KEY_CHANGED_EVENT, check);
    return () => {
      active = false;
      window.removeEventListener(GEMINI_KEY_CHANGED_EVENT, check);
    };
  }, []);

  if (!missing) return null;
  const isId = lang === "id";
  return (
    <div className="pc-gemini-notice" role="note" data-testid="gemini-key-notice">
      <span>
        {isId
          ? "AI belum aktif. Masukkan API key Gemini di Profil untuk menyalakannya."
          : "The AI is off. Add your Gemini API key in your profile to turn it on."}
      </span>
      <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_PROFILE_EVENT))} data-testid="gemini-key-notice-open">
        {isId ? "Buka Profil" : "Open profile"}
      </button>
    </div>
  );
}
