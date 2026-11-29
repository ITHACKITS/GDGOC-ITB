"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { OverseasCompassLogo } from "./OverseasLogo";
import { LazyAntarcticFooterCanvas as AntarcticFooterCanvas } from "./lazy";
import { ACCOUNT_STORAGE_KEY } from "./workspace-static";
import type { TimeOfDayTheme } from "@/lib/time-theme";
import "@/styles/antarctic-footer.css";

export interface LandingFooterProps {
  lang: "en" | "id";
  toggleLang?: () => void;
  activeTheme: TimeOfDayTheme;
  onSelectTheme?: (theme: TimeOfDayTheme) => void;
}

const WORKSPACE_LINKS = [
  { href: "/start", label: { en: "Upload CV", id: "Unggah CV" } },
  { href: "/office", label: { en: "Agent Office", id: "Agent Office" } },
  { href: "/plans", label: { en: "Saved Plans", id: "Rencana Tersimpan" } },
  { href: "/map", label: { en: "Map & Living Costs", id: "Peta & Biaya Hidup" } },
  { href: "/plans?demo=arya", label: { en: "Demo Archive", id: "Arsip Demo" } },
] as const;

const PUBLIC_PROJECT_LINKS = [
  { href: "/about", label: { en: "About", id: "Tentang" } },
  { href: "/login", label: { en: "Sign in", id: "Masuk" } },
  { href: "/register", label: { en: "Create account", id: "Buat akun" } },
] as const;

type SocialKey = "github" | "instagram";

function GitHubIcon() {
  return (
    <svg
      className="pc-polar-footer__social-svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2C6.48 2 2 6.58 2 12.24c0 4.52 2.87 8.35 6.84 9.7.5.09.68-.22.68-.49 0-.24-.01-1.04-.01-1.89-2.78.62-3.37-1.21-3.37-1.21-.46-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.37-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.38 9.38 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.22 10.22 0 0 0 22 12.24C22 6.58 17.52 2 12 2Z" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg
      className="pc-polar-footer__social-svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.4" cy="6.6" r="1.05" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function LandingFooter({
  lang,
  activeTheme,
}: LandingFooterProps) {
  const [socialNote, setSocialNote] = useState<SocialKey | null>(null);
  const [signedInUser, setSignedInUser] = useState<{ displayName: string; email: string } | null>(null);
  const noteTimerRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; user?: { displayName: string; email: string } | null } | null) => {
        if (!active) return;
        if (data?.authenticated && data.user) {
          setSignedInUser(data.user);
        } else {
          setSignedInUser(null);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      if (noteTimerRef.current !== null) {
        window.clearTimeout(noteTimerRef.current);
      }
    };
  }, []);

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
    } catch {
      // ignore network error
    }
    try {
      window.localStorage.removeItem(ACCOUNT_STORAGE_KEY);
      void import("./workspace-runtime").then((m) => m.clearActiveRunSession());
    } catch {
      // ignore storage error
    }
    setSignedInUser(null);
  };

  const handleSocialClick = (key: SocialKey) => {
    if (noteTimerRef.current !== null) {
      window.clearTimeout(noteTimerRef.current);
      noteTimerRef.current = null;
    }
    if (socialNote === key) {
      setSocialNote(null);
      return;
    }
    setSocialNote(key);
    noteTimerRef.current = window.setTimeout(() => {
      setSocialNote(null);
      noteTimerRef.current = null;
    }, 3200);
  };

  const socialNoteLabel =
    socialNote === null
      ? ""
      : lang === "id"
        ? "Tautan segera hadir"
        : "Link coming soon";

  return (
    <footer
      className="pc-polar-footer"
      data-testid="landing-footer"
      data-pond-ui="true"
      data-time-theme={activeTheme}
    >
      {/* Full-bleed animated photo-to-ASCII Antarctic panorama */}
      <AntarcticFooterCanvas theme={activeTheme} />

      {/* Seamless top ocean-to-polar-sky portal veil & lower foreground contrast vignette */}
      <div className="pc-polar-footer__portal-veil" aria-hidden="true" />
      <div className="pc-polar-footer__bottom-veil" aria-hidden="true" />

      {/* Upper Polar Sky: Brand, Social Icons, and 2-Column Verified Routes */}
      <div className="pc-polar-footer__sky-shell">
        <div className="pc-polar-footer__upper-grid">
          <div className="pc-polar-footer__brand">
            <Link
              href="/"
              className="pc-polar-footer__lockup"
              aria-label={lang === "id" ? "Beranda Overseas" : "Overseas Home"}
            >
              <OverseasCompassLogo className="pc-polar-footer__logo" />
              <span className="pc-polar-footer__wordmark">OVERSEAS</span>
            </Link>

            <p className="pc-polar-footer__mission">
              {lang === "id"
                ? "Pemeriksaan beasiswa lokal berbasis CV. Tanpa skor persen, rencana tetap di browser."
                : "Local scholarship checks grounded in your CV. No percent scores, plans stay in your browser."}
            </p>

            <div className="pc-polar-footer__socials">
              <button
                type="button"
                className="pc-polar-footer__social-btn"
                data-social="github"
                aria-label={
                  lang === "id"
                    ? "GitHub (tautan segera hadir)"
                    : "GitHub (link coming soon)"
                }
                aria-expanded={socialNote === "github"}
                onClick={() => handleSocialClick("github")}
              >
                <GitHubIcon />
              </button>

              <button
                type="button"
                className="pc-polar-footer__social-btn"
                data-social="instagram"
                aria-label={
                  lang === "id"
                    ? "Instagram (tautan segera hadir)"
                    : "Instagram (link coming soon)"
                }
                aria-expanded={socialNote === "instagram"}
                onClick={() => handleSocialClick("instagram")}
              >
                <InstagramIcon />
              </button>

              {socialNote !== null && (
                <span
                  className="pc-polar-footer__social-note"
                  role="status"
                  aria-live="polite"
                  data-testid="footer-social-status"
                >
                  {socialNoteLabel}
                </span>
              )}
            </div>
          </div>

          <div className="pc-polar-footer__right">
            <nav
              className="pc-polar-footer__nav"
              aria-label={lang === "id" ? "Navigasi footer Overseas" : "Overseas footer navigation"}
            >
              <div className="pc-polar-footer__columns">
                <div className="pc-polar-footer__col">
                  <h2 className="pc-polar-footer__col-heading">
                    {lang === "id" ? "Ruang Kerja" : "Workspace"}
                  </h2>
                  <ul className="pc-polar-footer__col-list">
                    {WORKSPACE_LINKS.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} className="pc-polar-footer__link">
                          {item.label[lang]}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pc-polar-footer__col">
                  <h2 className="pc-polar-footer__col-heading">
                    {lang === "id" ? "Proyek" : "Project"}
                  </h2>
                  <ul className="pc-polar-footer__col-list">
                    {signedInUser ? (
                      <>
                        <li>
                          <Link href="/about" className="pc-polar-footer__link">
                            {lang === "id" ? "Tentang" : "About"}
                          </Link>
                        </li>
                        <li>
                          <button
                            type="button"
                            className="pc-polar-footer__link pc-polar-footer__link-btn"
                            onClick={handleSignOut}
                            data-testid="footer-signout-btn"
                          >
                            {lang === "id" ? "Keluar" : "Sign out"}
                          </button>
                        </li>
                      </>
                    ) : (
                      PUBLIC_PROJECT_LINKS.map((item) => (
                        <li key={item.href}>
                          <Link href={item.href} className="pc-polar-footer__link">
                            {item.label[lang]}
                          </Link>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            </nav>
          </div>
        </div>
      </div>

      {/* Generous unobstructed sky buffer revealing glaciers, polar sea, and Emperor Penguins */}
      <div className="pc-polar-footer__horizon-buffer" aria-hidden="true" />

      {/* Lower Polar Foreground: Quiet High-Contrast Imprint Bar */}
      <div className="pc-polar-footer__floor">
        <div className="pc-polar-footer__imprint">
          <p className="pc-polar-footer__copy">
            {lang === "id"
              ? "© 2026 Overseas, GDGoC ITB. Panduan buatan AI, belum diverifikasi terhadap portal resmi."
              : "© 2026 Overseas, GDGoC ITB. AI-made guidance, unverified against official portals."}
          </p>

          <div className="pc-polar-footer__imprint-actions">
            <Link href="/start" className="pc-polar-footer__cta" data-testid="footer-cta-start">
              {lang === "id" ? "Mulai dengan CV" : "Start with your CV"}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
