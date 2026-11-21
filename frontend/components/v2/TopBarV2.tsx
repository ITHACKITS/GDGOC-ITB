"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTimeTheme } from "@/lib/v2/time-theme";
import { useLanguage } from "@/lib/i18n/use-language";
import { OverseasCompassLogo } from "./OverseasLogo";
import { LucideIcon } from "./PostcardArt";
import { loadPrefs, saveMotionMode } from "./v2-runtime";

export interface TopBarV2Props {
  contextLink?: {
    href: string;
    label: string;
  } | null;
  secondaryLink?: {
    href: string;
    label: string;
  } | null;
}

export function TopBarV2({ contextLink, secondaryLink }: TopBarV2Props) {
  const pathname = usePathname() || "/";
  const activeTheme = useTimeTheme();
  const { lang, toggleLang } = useLanguage();
  const [motionMode, setMotionMode] = useState<"full" | "reduced">("full");

  useEffect(() => {
    const prefs = loadPrefs();
    setMotionMode(prefs.motionMode);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", prefs.motionMode);
    }
  }, []);

  const toggleMotion = () => {
    const next = motionMode === "full" ? "reduced" : "full";
    setMotionMode(next);
    saveMotionMode(next);
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", next);
    }
  };

  const isStartActive = pathname === "/start";
  const isOfficeActive = pathname === "/office" || pathname.startsWith("/office/");
  const isPlansActive = pathname === "/plans" || pathname.startsWith("/plans/");

  return (
    <header
      className="pc-topbar"
      role="banner"
      data-pond-ui="true"
      data-time-theme={activeTheme}
    >
      {/* Standalone Overseas Compass Emblem anchored in the top-left corner */}
      <Link
        href="/"
        transitionTypes={["nav-back"]}
        className="pc-global-logo-link"
        aria-label="Overseas home"
        title="Overseas"
        data-testid="global-overseas-logo"
      >
        <OverseasCompassLogo className="pc-global-logo-svg" />
      </Link>

      {/* Semi-circular (border-radius: 999px) icon-only primary navigation capsule */}
      <nav
        className="pc-dark-pillbar pc-topbar__pill"
        aria-label="Primary navigation"
        data-testid="global-icon-navbar"
        data-time-theme={activeTheme}
      >
        <Link
          href="/"
          transitionTypes={["nav-back"]}
          className="pc-nav-icon-btn"
          aria-label="Home"
          title="Home"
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
          aria-label="Upload CV"
          title="Upload CV"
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
          href="/office"
          transitionTypes={["nav-forward"]}
          className="pc-nav-icon-btn"
          aria-label="Agent Office"
          title="Agent Office"
          aria-current={isOfficeActive ? "page" : undefined}
          data-active={isOfficeActive ? "true" : "false"}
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
          aria-label="Saved Plans"
          title="Saved Plans"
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

        <span className="pc-dark-pillbar__divider" aria-hidden="true" />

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
              ? "Switch language to Indonesian"
              : "Switch language to English"
          }
          title={
            lang === "en"
              ? "Language: English (click for Indonesia)"
              : "Bahasa: Indonesia (klik untuk English)"
          }
        >
          {lang === "id" ? "ID" : "EN"}
        </button>
      </nav>
    </header>
  );
}
