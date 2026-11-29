"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AppLanguage = "en" | "id";

export const LANG_STORAGE_KEY = "overseas.lang";
export const LANG_CHANGE_EVENT = "overseas-lang-change";

export function normalizeLanguage(raw: unknown): AppLanguage {
  return raw === "id" ? "id" : "en";
}

/**
 * Loads the persisted UI/AI language preference.
 * Defaults strictly to English (`"en"`); returns `"id"` only when explicitly saved as `"id"`.
 */
export function loadSavedLanguage(): AppLanguage {
  if (typeof window === "undefined") {
    return "en";
  }
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) === "id" ? "id" : "en";
  } catch {
    return "en";
  }
}

/**
 * Persists the selected language, updates `<html lang="...">`, and notifies all mounted components.
 */
export function saveLanguage(lang: AppLanguage): void {
  const next = normalizeLanguage(lang);
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // Ignore storage quota or private browsing errors
  }
  try {
    // The pseudo-locale build (lang="en-XA") must keep its tag; only real locales are switched.
    if (typeof document !== "undefined" && document.documentElement && document.documentElement.lang !== "en-XA") {
      document.documentElement.lang = next;
    }
  } catch {
    // Ignore DOM access issues
  }
  try {
    window.dispatchEvent(
      new CustomEvent<AppLanguage>(LANG_CHANGE_EVENT, { detail: next }),
    );
  } catch {
    // Ignore CustomEvent dispatch issues
  }
}

/**
 * SSR-safe bilingual hook (`"en"` default, `"id"` second language).
 * Initializes to `"en"` during SSR/first paint and syncs with `localStorage` + cross-component events on mount.
 */
export function useLanguage(): {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  toggleLang: () => void;
} {
  const [lang, setLangState] = useState<AppLanguage>("en");
  const langRef = useRef<AppLanguage>("en");

  useEffect(() => {
    const sync = (candidate?: unknown) => {
      const resolved =
        candidate === "en" || candidate === "id"
          ? candidate
          : loadSavedLanguage();
      langRef.current = resolved;
      setLangState(resolved);
      if (typeof document !== "undefined" && document.documentElement && document.documentElement.lang !== "en-XA") {
        document.documentElement.lang = resolved;
      }
    };

    sync();

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === LANG_STORAGE_KEY) {
        sync(event.newValue);
      }
    };

    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      sync(detail);
    };

    window.addEventListener("storage", handleStorage);
    window.addEventListener(LANG_CHANGE_EVENT, handleCustom);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(LANG_CHANGE_EVENT, handleCustom);
    };
  }, []);

  const setLang = useCallback((next: AppLanguage) => {
    const normalized = normalizeLanguage(next);
    langRef.current = normalized;
    setLangState(normalized);
    saveLanguage(normalized);
  }, []);

  const toggleLang = useCallback(() => {
    let current: AppLanguage = langRef.current;
    if (typeof window !== "undefined") {
      try {
        const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
        if (stored === "en" || stored === "id") {
          current = stored;
        } else {
          current = loadSavedLanguage();
          if (current === "en" && langRef.current === "id") {
            current = "id";
          }
        }
      } catch {
        current = langRef.current;
      }
    }
    const next: AppLanguage = current === "en" ? "id" : "en";
    langRef.current = next;
    setLangState(next);
    saveLanguage(next);
  }, []);

  return { lang, setLang, toggleLang };
}
