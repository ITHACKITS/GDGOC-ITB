"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  getCurrentTimeOfDay,
  loadSavedThemePreference,
  nextThemePreference,
  saveThemePreference,
  useTimeTheme,
  type ThemePreference,
  type TimeOfDayTheme,
} from "@/lib/time-theme";
import { useLanguage } from "@/lib/i18n/use-language";
import { OverseasCompassLogo } from "./OverseasLogo";
import { LucideIcon } from "./PostcardArt";
import type { TabAgentId } from "./workspace-runtime";

const ProfileMenu = dynamic(() => import("./ProfileMenu").then((m) => m.ProfileMenu), { ssr: false });

// The workspace runtime pulls zod, the rules engine and the dataset (hundreds of KB). The top bar renders on
// every page, so it loads that code on demand instead of statically (audit F15).
const ACCOUNT_STORAGE_KEY = "overseas.account";
const loadRuntime = () => import("./workspace-runtime");
const loadLocalStorageApi = () => import("@/lib/storage/local");

export interface TopBarProps {
  contextLink?: {
    href: string;
    label: string;
  } | null;
  secondaryLink?: {
    href: string;
    label: string;
  } | null;
}

const THEME_NAMES: Record<"en" | "id", Record<TimeOfDayTheme, string>> = {
  en: { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" },
  id: { morning: "Pagi", afternoon: "Siang", evening: "Sore", night: "Malam" },
};

// Sunrise, sun, sunset and moon: which time-of-day theme is showing.
function ThemeIcon({ theme }: { theme: TimeOfDayTheme }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (theme === "night") {
    return (
      <svg {...common}>
        <path d="M20.5 14.5A8.5 8.5 0 1 1 9.5 3.5a7 7 0 0 0 11 11Z" />
      </svg>
    );
  }
  if (theme === "afternoon") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M17 18a5 5 0 0 0-10 0" />
      <path d="M2 18h20M4.2 10.2l1.4 1.4M1 18h1M22 18h1M18.4 11.6l1.4-1.4" />
      <path d={theme === "morning" ? "M12 9V2M9 5l3-3 3 3" : "M12 2v7M9 6l3 3 3-3"} />
    </svg>
  );
}

export function TopBar({ contextLink, secondaryLink }: TopBarProps) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const activeTheme = useTimeTheme();
  const { lang, toggleLang } = useLanguage();
  const [motionMode, setMotionMode] = useState<"full" | "reduced">("full");
  const [runStage, setRunStage] = useState<"none" | "office" | "summary">("none");
  const [summaryTab, setSummaryTab] = useState<TabAgentId>("inspector");
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [themePref, setThemePref] = useState<ThemePreference>("auto");

  // The theme choice is shared by every page (saved and broadcast by time-theme).
  useEffect(() => {
    const syncPref = () => setThemePref(loadSavedThemePreference());
    syncPref();
    window.addEventListener("overseas-theme-change", syncPref);
    window.addEventListener("storage", syncPref);
    return () => {
      window.removeEventListener("overseas-theme-change", syncPref);
      window.removeEventListener("storage", syncPref);
    };
  }, []);

  const cycleTheme = () => {
    const next = nextThemePreference(themePref, getCurrentTimeOfDay());
    setThemePref(next);
    saveThemePreference(next);
  };

  const themeName = THEME_NAMES[lang][activeTheme];
  const themeTitle =
    lang === "id"
      ? `Tema: ${themeName}${themePref === "auto" ? " (otomatis sesuai jam)" : ""}. Klik untuk ganti`
      : `Theme: ${themeName}${themePref === "auto" ? " (auto, follows the clock)" : ""}. Click to change`;

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean } | null) => {
        if (active) setIsSignedIn(Boolean(data?.authenticated));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pathname]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // ignore
    }
    try {
      window.localStorage.removeItem(ACCOUNT_STORAGE_KEY);
      (await loadRuntime()).clearActiveRunSession();
    } catch {
      // ignore
    }
    setIsSignedIn(false);
    router.push("/login");
    router.refresh();
  };

  useEffect(() => {
    let cancelled = false;
    void loadLocalStorageApi().then((m) => {
      if (cancelled) return;
      const prefs = m.loadPrefs();
      setMotionMode(prefs.motionMode);
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-motion", prefs.motionMode);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const syncRunStage = async () => {
      const { loadActiveRunSession } = await loadRuntime();
      if (cancelled) return;
      const session = loadActiveRunSession();
      if (!session) {
        setRunStage("none");
        setSummaryTab("inspector");
        return;
      }
      if (session.stage === "summary" || pathname.startsWith("/office/")) {
        setRunStage("summary");
        setSummaryTab(session.lastTab ?? "inspector");
      } else {
        setRunStage("office");
        setSummaryTab(session.lastTab ?? "inspector");
      }
    };
    const onChange = () => {
      void syncRunStage();
    };
    onChange();
    window.addEventListener("storage", onChange);
    window.addEventListener("overseas-active-run-updated", onChange);
    return () => {
      cancelled = true;
      window.removeEventListener("storage", onChange);
      window.removeEventListener("overseas-active-run-updated", onChange);
    };
  }, [pathname]);

  const toggleMotion = () => {
    const next = motionMode === "full" ? "reduced" : "full";
    setMotionMode(next);
    void loadLocalStorageApi().then((m) => m.saveMotionMode(next));
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", next);
    }
  };

  const isStartActive = pathname === "/start";
  const isOfficeActive = pathname === "/office" || pathname.startsWith("/office/");
  const isPlansActive = pathname === "/plans" || pathname.startsWith("/plans/");
  const isMapActive = pathname === "/map" || pathname.startsWith("/map/");

  return (
    <header
      className="pc-topbar"
      role="banner"
      data-pond-ui="true"
      data-time-theme={activeTheme}
    >
      {/* Standalone Overseas Emblem anchored in the top-left corner */}
      <Link
        href="/"
        className="pc-global-logo-link"
        aria-label={lang === "id" ? "Beranda Overseas" : "Overseas home"}
        title="Overseas"
        data-testid="global-overseas-logo"
      >
        <OverseasCompassLogo
          className="pc-global-logo-svg"
          src="/logo-maskot/logo-outline.png"
        />
      </Link>

      {/* Semi-circular (border-radius: 999px) icon-only primary navigation capsule */}
      <nav
        className="pc-dark-pillbar pc-topbar__pill"
        aria-label={lang === "id" ? "Navigasi utama" : "Primary navigation"}
        data-testid="global-icon-navbar"
        data-time-theme={activeTheme}
      >
        <Link
          href="/"
          className="pc-nav-icon-btn"
          aria-label={lang === "id" ? "Beranda" : "Home"}
          title={lang === "id" ? "Beranda" : "Home"}
          data-active={pathname === "/" ? "true" : "false"}
          data-testid="nav-icon-home"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 10.5L12 3l9 7.5" />
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
            <path d="M9.5 21v-6a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6" />
          </svg>
        </Link>

        <Link
          href="/start"
          transitionTypes={["nav-forward"]}
          className="pc-nav-icon-btn"
          aria-label={lang === "id" ? "Unggah CV" : "Upload CV"}
          title={lang === "id" ? "Unggah CV" : "Upload CV"}
          aria-current={isStartActive ? "page" : undefined}
          data-active={isStartActive ? "true" : "false"}
          data-testid="nav-icon-start"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <path d="M12 17v-6" />
            <path d="m9.5 13.5 2.5-2.5 2.5 2.5" />
          </svg>
        </Link>

        <Link
          href={
            runStage === "none"
              ? "/start"
              : runStage === "summary"
                ? `/office/${summaryTab}`
                : "/office"
          }
          transitionTypes={["nav-forward"]}
          className="pc-nav-icon-btn"
          aria-label={
            runStage === "none"
              ? lang === "id"
                ? "Agent Office (Selesaikan Tahap 1 dulu)"
                : "Agent Office (Complete Stage 1 first)"
              : runStage === "summary"
                ? lang === "id"
                  ? "Ringkasan Hasil Agen"
                  : "Agent Summary"
                : lang === "id"
                  ? "Ruang Kerja Agen"
                  : "Agent Office"
          }
          title={
            runStage === "none"
              ? lang === "id"
                ? "Selesaikan Tahap 1 (Input CV) terlebih dahulu"
                : "Complete Stage 1 (Upload CV) first"
              : runStage === "summary"
                ? lang === "id"
                  ? "Ringkasan Hasil Agen (Proses Selesai)"
                  : "Agent Summary (Office Run Complete)"
                : lang === "id"
                  ? "Ruang Kerja Agen"
                  : "Agent Office"
          }
          aria-current={isOfficeActive ? "page" : undefined}
          aria-disabled={runStage === "none" ? "true" : undefined}
          onClick={(e) => {
            if (runStage === "none" && pathname === "/start") {
              e.preventDefault();
            }
          }}
          data-active={isOfficeActive ? "true" : "false"}
          data-locked={runStage === "none" ? "true" : "false"}
          data-stage={runStage}
          data-testid="nav-icon-office"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
          </svg>
        </Link>

        <Link
          href="/plans"
          transitionTypes={["nav-forward"]}
          className="pc-nav-icon-btn"
          aria-label={lang === "id" ? "Rencana Tersimpan" : "Saved Plans"}
          title={lang === "id" ? "Rencana Tersimpan" : "Saved Plans"}
          aria-current={isPlansActive ? "page" : undefined}
          data-active={isPlansActive ? "true" : "false"}
          data-testid="nav-icon-plans"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
          </svg>
          {contextLink && <span className="pc-sr-only">{contextLink.label}</span>}
          {secondaryLink && <span className="pc-sr-only">{secondaryLink.label}</span>}
        </Link>

        <Link
          href="/map"
          transitionTypes={["nav-forward"]}
          className="pc-nav-icon-btn"
          aria-label={lang === "id" ? "Peta & Biaya Hidup" : "Map & Living Costs"}
          title={lang === "id" ? "Peta & Biaya Hidup" : "Map & Living Costs"}
          aria-current={isMapActive ? "page" : undefined}
          data-active={isMapActive ? "true" : "false"}
          data-testid="nav-icon-map"
        >
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.5" />
            <path d="M2.5 12h19" />
            <path d="M12 2.5a14.5 14.5 0 0 1 3.6 9.5 14.5 14.5 0 0 1-3.6 9.5 14.5 14.5 0 0 1-3.6-9.5A14.5 14.5 0 0 1 12 2.5Z" />
          </svg>
        </Link>

        <span className="pc-dark-pillbar__divider" aria-hidden="true" />

        <button
          type="button"
          className="pc-nav-icon-btn pc-dark-icon-btn"
          onClick={cycleTheme}
          aria-label={themeTitle}
          title={themeTitle}
          data-theme-pref={themePref}
          data-testid="topbar-theme-toggle"
        >
          <ThemeIcon theme={activeTheme} />
        </button>

        <button
          type="button"
          className="pc-nav-icon-btn pc-dark-icon-btn"
          onClick={toggleMotion}
          aria-label={
            motionMode === "reduced"
              ? lang === "id"
                ? "Aktifkan gerak"
                : "Enable motion"
              : lang === "id"
                ? "Kurangi gerak"
                : "Reduce motion"
          }
          aria-pressed={motionMode === "reduced"}
          title={
            motionMode === "reduced"
              ? lang === "id"
                ? "Aktifkan gerak"
                : "Enable motion"
              : lang === "id"
                ? "Kurangi gerak"
                : "Reduce motion"
          }
          data-testid="topbar-motion-toggle"
        >
          <LucideIcon name={motionMode === "reduced" ? "play" : "pause"} size={18} />
        </button>

        <button
          type="button"
          className="pc-nav-icon-btn pc-nav-lang-btn"
          onClick={toggleLang}
          data-testid="topbar-lang-toggle"
          aria-label={
            lang === "en"
              ? "EN. Switch language to Indonesian"
              : "ID. Switch language to English"
          }
          title={
            lang === "en"
              ? "Language: English (click for Indonesia)"
              : "Bahasa: Indonesia (klik untuk English)"
          }
        >
          {lang === "id" ? "ID" : "EN"}
        </button>

        {isSignedIn && <ProfileMenu lang={lang} />}

        {isSignedIn && (
          <button
            type="button"
            className="pc-nav-icon-btn"
            onClick={handleLogout}
            data-testid="topbar-logout-btn"
            aria-label={lang === "id" ? "Keluar" : "Sign out"}
            title={lang === "id" ? "Keluar" : "Sign out"}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        )}
      </nav>
    </header>
  );
}
