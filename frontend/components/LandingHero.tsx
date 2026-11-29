"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/lib/i18n/use-language";
import { LazyMeadowLakeWorldCanvas as MeadowLakeWorldCanvas } from "./lazy";
import { OverseasCompassLogo } from "./OverseasLogo";
import { LandingWalkthrough } from "./LandingWalkthrough";
import { LandingFooter } from "./LandingFooter";
import { loadMotionModeFast } from "@/lib/storage/prefs-light";
import {
  TIME_THEME_META,
  getCurrentTimeOfDay,
  loadSavedThemePreference,
  nextThemePreference,
  parseThemeQueryParam,
  saveThemePreference,
  type ThemePreference,
  type TimeOfDayTheme,
} from "@/lib/time-theme";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface LandingHeroProps {
  startCta: React.ReactNode;
  subtitle?: string;
  honestyLabels?: readonly string[];
}

/**
 * Split-Surface True-Color World Skyline & Underwater Dive Parallax landing:
 * - Persistent fixed 100svh ocean viewport with a 112svh scroll driver transitioning from
 *   surface sky and ocean through a backlit wave meniscus into a living underwater world
 * - Floating top-right tactile 3D 4-state sky toggle (Morning, Afternoon, Evening, Night)
 * - Dead-center Overseas compass-book emblem, OVERSEAS wordmark, and pill Start CTA
 */
export function LandingHero({ startCta }: LandingHeroProps) {
  const { lang, toggleLang } = useLanguage();
  const [liveTheme, setLiveTheme] = useState<TimeOfDayTheme>("night");
  const [themePref, setThemePref] = useState<ThemePreference>("auto");
  const [hasUserCycledTheme, setHasUserCycledTheme] = useState(false);
  const [clockText, setClockText] = useState<string>("");

  const heroStageRef = useRef<HTMLDivElement | null>(null);
  const heroCtaRef = useRef<HTMLDivElement | null>(null);
  const scrollCueRef = useRef<HTMLDivElement | null>(null);
  const diveTrackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      setClockText(`${hh}:${mm}`);
    };
    updateClock();
    const clockTimer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  useIsomorphicLayoutEffect(() => {
    const motionMode = loadMotionModeFast();
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", motionMode);
    }

    const detected = getCurrentTimeOfDay();
    setLiveTheme(detected);

    if (typeof window !== "undefined") {
      const override = parseThemeQueryParam(window.location.search);
      if (override) {
        setThemePref(override);
        saveThemePreference(override);
      } else {
        setThemePref(loadSavedThemePreference());
      }
    }

    const timer = window.setInterval(() => {
      setLiveTheme(getCurrentTimeOfDay());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const activeTheme: TimeOfDayTheme = themePref === "auto" ? liveTheme : themePref;
  const activeMeta = TIME_THEME_META[activeTheme];
  const themeLabelId: Record<TimeOfDayTheme, string> = {
    morning: "Pagi",
    afternoon: "Siang",
    evening: "Sore",
    night: "Malam",
  };
  const themeButtonLabel =
    lang === "id"
      ? themePref === "auto"
        ? `Tema langit: ${themeLabelId[activeTheme]} (jam lokal, ${activeMeta.timeRange}). Klik untuk pratinjau.`
        : `Tema langit: pratinjau ${themeLabelId[activeTheme]} (${activeMeta.timeRange}). Klik untuk ganti.`
      : themePref === "auto"
        ? `Sky theme: ${activeMeta.label} (live clock, ${activeMeta.timeRange}). Click to preview.`
        : `Sky theme: ${activeMeta.label} preview (${activeMeta.timeRange}). Click to cycle.`;

  // WCAG 2.5.3 (label in name): the accessible name must start with the visible text "EN / ID".
  const langButtonLabel =
    lang === "id"
      ? "EN / ID. Bahasa: Indonesia. Klik untuk ganti ke English."
      : "EN / ID. Language: English. Click to switch to Indonesian.";

  const cycleTheme = () => {
    const next = nextThemePreference(themePref, liveTheme);
    setHasUserCycledTheme(true);
    setThemePref(next);
    saveThemePreference(next);
  };

  const selectTheme = (next: TimeOfDayTheme) => {
    setHasUserCycledTheme(true);
    setThemePref(next);
    saveThemePreference(next);
  };

  return (
    <div
      className="pc-meadow-landing"
      data-testid="landing-koi-frame"
      data-time-theme={activeTheme}
    >
      <main id="main" tabIndex={-1} className="pc-meadow-main">
        {/* Top-right About link + bare EN / ID toggle + real-time digital clock + 4-state sky toggle */}
        <div className="pc-sky-controls" data-pond-ui="true">
          <Link
            href="/about"
            transitionTypes={["nav-forward"]}
            className="pc-sky-about-link"
            data-pond-ui="true"
            data-testid="landing-about-link"
          >
            {lang === "id" ? "Tentang" : "About"}
          </Link>

          <button
            type="button"
            className="pc-sky-lang-btn"
            onClick={toggleLang}
            aria-label={langButtonLabel}
            title={langButtonLabel}
            data-lang={lang}
            data-pond-ui="true"
            data-testid="landing-lang-toggle"
          >
            <span
              className={
                lang === "en"
                  ? "pc-sky-lang-btn__active"
                  : "pc-sky-lang-btn__muted"
              }
            >
              EN
            </span>
            <span className="pc-sky-lang-btn__sep" aria-hidden="true">
              /
            </span>
            <span
              className={
                lang === "id"
                  ? "pc-sky-lang-btn__active"
                  : "pc-sky-lang-btn__muted"
              }
            >
              ID
            </span>
          </button>

          <span
            className="pc-sky-clock"
            data-testid="landing-live-clock"
            role="timer"
            aria-live="off"
            aria-label={lang === "id" ? "Waktu lokal saat ini" : "Current local time"}
          >
            {clockText}
          </span>

          <button
            type="button"
            className="pc-sky-toggle"
            data-theme-state={activeTheme}
            data-pond-ui="true"
            onClick={cycleTheme}
            aria-label={themeButtonLabel}
            title={themeButtonLabel}
            data-testid="landing-theme-toggle"
          >
          <span className="pc-sky-toggle__track" aria-hidden="true">
            <span className="pc-sky-toggle__rings" />

            {/* Layered puffy sky clouds (visible in Morning, Afternoon, Evening; tucked away in Night) */}
            <svg
              className="pc-sky-toggle__clouds"
              viewBox="0 0 144 48"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <g className="pc-sky-toggle__clouds-back">
                <circle cx="54" cy="45" r="14" />
                <circle cx="72" cy="43" r="15" />
                <circle cx="91" cy="39" r="17" />
                <circle cx="111" cy="33" r="18" />
                <circle cx="131" cy="24" r="20" />
                <circle cx="144" cy="14" r="17" />
              </g>
              <g className="pc-sky-toggle__clouds-front">
                <circle cx="48" cy="48" r="11" />
                <circle cx="67" cy="48" r="13" />
                <circle cx="88" cy="45" r="15" />
                <circle cx="109" cy="41" r="16" />
                <circle cx="129" cy="34" r="18" />
                <circle cx="143" cy="23" r="16" />
              </g>
            </svg>

            {/* 4-point sparkle starfield & pinpoint stars (emerging in Evening, shining in Night) */}
            <svg
              className="pc-sky-toggle__stars"
              viewBox="0 0 144 48"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M28 11 L29.4 14.6 L33 16 L29.4 17.4 L28 21 L26.6 17.4 L23 16 L26.6 14.6 Z" />
              <path d="M72 8 L73.2 11.2 L76.4 12.4 L73.2 13.6 L72 16.8 L70.8 13.6 L67.6 12.4 L70.8 11.2 Z" />
              <path d="M58 29 L59.1 31.6 L61.7 32.7 L59.1 33.8 L58 36.4 L56.9 33.8 L54.3 32.7 L56.9 31.6 Z" />
              <path d="M40 31 L40.8 33 L42.8 33.8 L40.8 34.6 L40 36.6 L39.2 34.6 L37.2 33.8 L39.2 33 Z" />
              <path d="M84 26 L84.8 27.9 L86.7 28.7 L84.8 29.5 L84 31.4 L83.2 29.5 L81.3 28.7 L83.2 27.9 Z" />
              <circle cx="20" cy="27" r="1.15" />
              <circle cx="47" cy="14" r="1.25" />
              <circle cx="52" cy="22" r="0.95" />
              <circle cx="33" cy="38" r="1.05" />
              <circle cx="67" cy="24" r="1.05" />
              <circle cx="78" cy="37" r="1.1" />
            </svg>

            {/* Raised 3D circular Sun / Moon knob */}
            <span className="pc-sky-toggle__knob">
              <span className="pc-sky-toggle__crater pc-sky-toggle__crater--lg" />
              <span className="pc-sky-toggle__crater pc-sky-toggle__crater--md" />
              <span className="pc-sky-toggle__crater pc-sky-toggle__crater--sm" />
            </span>
          </span>
          </button>
        </div>

        {/* Persistent fixed full-viewport living ocean backdrop (z-index: 0) */}
        <div className="pc-dive-viewport">
          {/* Layer 1 (z-index: 0) Surface sky/ocean + Layer 3 (z-index: 12) Foreground 3D ship/branches/petals + Layer 5 (z-index: 15) Procedural underwater world */}
          <MeadowLakeWorldCanvas
            theme={activeTheme}
            smoothThemeTransition={hasUserCycledTheme}
            heroStageRef={heroStageRef}
            heroCtaRef={heroCtaRef}
            scrollCueRef={scrollCueRef}
            diveTrackRef={diveTrackRef}
          />

          {/* Layer 2 (z-index: 10 for title/logo behind ship; z-index: 14 for Start CTA in front of ship) */}
          <section className="pc-meadow-hero" aria-labelledby="landing-heading">
            <div className="pc-meadow-hero__stage" ref={heroStageRef}>
              <OverseasCompassLogo
                className="pc-meadow-hero__logo"
                testId="landing-overseas-logo"
              />
              {/* Soap-bubble rim for the title. The glyph shape is made solid first (so overlapping
                  letter contours never draw lines inside the letters), then: a thin, softly blurred
                  white rim just outside, a faint glow just inside (the bubble's thickness), and a
                  pink / cyan fringe nudged to either side like the rainbow edge of a bubble. */}
              <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
                <defs>
                  <filter id="pc-bubble-outline" x="-8%" y="-20%" width="116%" height="140%">
                    <feComponentTransfer in="SourceAlpha" result="solid">
                      <feFuncA type="linear" slope="40" intercept="0" />
                    </feComponentTransfer>

                    <feMorphology in="solid" operator="dilate" radius="1.75" result="grown" />
                    <feComposite in="grown" in2="solid" operator="out" result="ring" />
                    <feGaussianBlur in="ring" stdDeviation="0.45" result="ringSoft" />
                    <feFlood floodColor="#FFFFFF" floodOpacity="0.98" />
                    <feComposite in2="ringSoft" operator="in" result="rim" />

                    <feOffset in="ringSoft" dx="1.15" dy="1.15" result="ringCyan" />
                    <feFlood floodColor="#7CE0FF" floodOpacity="0.68" />
                    <feComposite in2="ringCyan" operator="in" result="fringeCyan" />
                    <feOffset in="ringSoft" dx="-1.15" dy="-1.15" result="ringPink" />
                    <feFlood floodColor="#FF7BC2" floodOpacity="0.68" />
                    <feComposite in2="ringPink" operator="in" result="fringePink" />

                    <feMorphology in="solid" operator="erode" radius="2.2" result="core" />
                    <feComposite in="solid" in2="core" operator="out" result="inner" />
                    <feGaussianBlur in="inner" stdDeviation="1.05" result="innerSoft" />
                    <feFlood floodColor="#FFFFFF" floodOpacity="0.58" />
                    <feComposite in2="innerSoft" operator="in" result="innerGlow" />

                    <feMerge>
                      <feMergeNode in="SourceGraphic" />
                      <feMergeNode in="innerGlow" />
                      <feMergeNode in="fringePink" />
                      <feMergeNode in="fringeCyan" />
                      <feMergeNode in="rim" />
                    </feMerge>
                  </filter>
                </defs>
              </svg>
              <h1 id="landing-heading" className="pc-meadow-hero__title" data-testid="landing-hero-koi">
                OVERSEAS
              </h1>
              <p className="pc-sr-only">
                {lang === "id"
                  ? "Temukan jalan kuliah ke luar negeri."
                  : "Find your way abroad."}
              </p>
            </div>

            <div className="pc-meadow-hero__cta" ref={heroCtaRef} data-pond-ui="true">
              {lang === "id" ? (
                <Link
                  href="/login"
                  transitionTypes={["nav-forward"]}
                  className="btn btn--primary"
                  data-testid="landing-start-cta"
                >
                  Mulai
                </Link>
              ) : (
                startCta
              )}
            </div>
          </section>

          {/* Layer 4 (z-index: 13): Quiet surface scroll indicator above foreground 3D canvas */}
          <div
            className="pc-dive-scroll-cue"
            ref={scrollCueRef}
            data-testid="landing-scroll-cue"
            aria-hidden="true"
          >
            <span className="pc-dive-scroll-cue__label">
              {lang === "id" ? "Gulir ke bawah" : "Scroll to dive"}
            </span>
            <svg
              className="pc-dive-scroll-cue__chevron"
              viewBox="0 0 24 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 3 L12 11 L20 3" />
            </svg>
          </div>
        </div>

        {/* Scroll driver for surface-to-underwater diveProgress (0..1); pointer-events: none passes surface clicks through */}
        <div className="pc-dive-track" ref={diveTrackRef} aria-hidden="true" />

        {/* Transparent overlay floating over the persistent live underwater ocean */}
        <div className="pc-ocean-overlay">
          <LandingWalkthrough lang={lang} />
          <LandingFooter
            lang={lang}
            toggleLang={toggleLang}
            activeTheme={activeTheme}
            onSelectTheme={selectTheme}
          />
        </div>
      </main>
    </div>
  );
}
