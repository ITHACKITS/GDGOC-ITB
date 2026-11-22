"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

export interface LandingWalkthroughProps {
  lang: "en" | "id";
}

type PlansStageView = "pond" | "folders";

interface CinemaStage {
  readonly id: string;
  readonly number: string;
  readonly route: string;
  readonly shortLabel: { readonly en: string; readonly id: string };
  readonly title: { readonly en: string; readonly id: string };
  readonly body: { readonly en: string; readonly id: string };
  readonly actionLabel: { readonly en: string; readonly id: string };
  readonly videoSrc: string;
  readonly posterSrc: string;
  readonly alt: { readonly en: string; readonly id: string };
  readonly foldersVideo?: {
    readonly videoSrc: string;
    readonly posterSrc: string;
    readonly alt: { readonly en: string; readonly id: string };
  };
}

const CINEMA_STAGES: readonly CinemaStage[] = [
  {
    id: "step-01",
    number: "01",
    route: "/start",
    shortLabel: { en: "Start", id: "Mulai" },
    title: {
      en: "Drop your CV into the Overseas Folder",
      id: "Seret CV ke Folder Overseas",
    },
    body: {
      en: "Use the Overseas Folder CV Dropzone with instant live PDF or image preview. Silent local parsing runs in your browser after explicit UU PDP consent, followed by quick missing-detail checks you can delete anytime.",
      id: "Gunakan Dropzone Folder Overseas dengan pratinjau langsung PDF atau gambar. Pembacaan lokal berjalan senyap di browser setelah persetujuan UU PDP, diikuti cek singkat data yang belum lengkap dan bisa dihapus kapan saja.",
    },
    actionLabel: { en: "Open /start", id: "Buka /start" },
    videoSrc: "/videos/walkthrough/step-1-start-cv.mp4",
    posterSrc: "/images/walkthrough/step-1-start-cv.png",
    alt: {
      en: "Overseas /start screen featuring the Overseas Folder CV Dropzone, instant PDF/image preview, UU PDP consent, and quick missing-detail checks",
      id: "Tampilan /start Overseas dengan Dropzone Folder CV, pratinjau langsung PDF/gambar, persetujuan UU PDP, dan cek data singkat",
    },
  },
  {
    id: "step-02",
    number: "02",
    route: "/office",
    shortLabel: { en: "Office", id: "Kantor" },
    title: {
      en: "Screen your CV in the 3D Agent Office",
      id: "Saring CV di 3D Agent Office",
    },
    body: {
      en: "Watch the 3D Agent Office conference room as the Inspector screens your CV against curated and admin-added scholarships first. Compare options inside the 42/58 master-detail Scholarship Scheme Picker before launching the six agents.",
      id: "Pantau ruang rapat 3D Agent Office saat Inspector menyaring CV terhadap daftar beasiswa terkurasi dan skema tambahan admin lebih dulu. Bandingkan pilihan pada Pemilih Skema Beasiswa 42/58 sebelum menjalankan enam agen.",
    },
    actionLabel: { en: "Open /office", id: "Buka /office" },
    videoSrc: "/videos/walkthrough/step-2-agent-office.mp4",
    posterSrc: "/images/walkthrough/step-2-agent-office.png",
    alt: {
      en: "Overseas /office screen showing the 3D Agent Office conference room and 42/58 master-detail Scholarship Scheme Picker",
      id: "Tampilan /office Overseas dengan ruang rapat 3D Agent Office dan Pemilih Skema Beasiswa master-detail 42/58",
    },
  },
  {
    id: "step-03",
    number: "03",
    route: "/office/inspector",
    shortLabel: { en: "Inspect", id: "Analisis" },
    title: {
      en: "Inspect six focused tabs and Apply-gated chat",
      id: "Tinjau enam tab fokus dan chat dengan Apply",
    },
    body: {
      en: "Explore Check, To do, Timeline, Costs with an interactive World Map and living-cost comparison, Documents with real file upload and AI Examiner rubric review, and Community, paired with Apply-gated Postmaster chat.",
      id: "Telusuri tab Cek, Tugas, Linimasa, Biaya dengan Peta Dunia interaktif dan perbandingan biaya hidup, Dokumen dengan unggah berkas dan ulasan rubrik AI Examiner, serta Komunitas bersama chat Postmaster yang hanya menyimpan setelah tombol Apply.",
    },
    actionLabel: { en: "Open /office/inspector", id: "Buka /office/inspector" },
    videoSrc: "/videos/walkthrough/step-3-summary-tabs.mp4",
    posterSrc: "/images/walkthrough/step-3-summary-tabs.png",
    alt: {
      en: "Overseas /office/inspector workspace showing six tabs including interactive Costs map, Documents Examiner rubric, and Apply-gated Postmaster chat",
      id: "Ruang kerja /office/inspector Overseas menampilkan enam tab termasuk peta Biaya interaktif, rubrik Dokumen Examiner, dan chat Postmaster dengan tombol Apply",
    },
  },
  {
    id: "step-04",
    number: "04",
    route: "/plans",
    shortLabel: { en: "Plans", id: "Rencana" },
    title: {
      en: "Save Koi plans, Folder Archives, and explore /map",
      id: "Simpan rencana Koi, Arsip Folder, dan jelajahi /map",
    },
    body: {
      en: "Keep saved scholarships locally in the WebGL Butterfly Koi Pond view, switch to the Photo Folder Archive list view to compare plans, or open the interactive 15-scholarship /map Living-Cost Explorer.",
      id: "Simpan beasiswa secara lokal dalam tampilan Kolam Koi Kupu-Kupu WebGL, beralih ke daftar Arsip Folder Foto untuk membandingkan rencana, atau buka penjelajah 15 beasiswa interaktif di /map.",
    },
    actionLabel: { en: "Open /plans", id: "Buka /plans" },
    videoSrc: "/videos/walkthrough/step-4-plans-pond.mp4",
    posterSrc: "/images/walkthrough/step-4-plans-pond.png",
    alt: {
      en: "Overseas /plans screen showing WebGL Butterfly Koi Pond, Photo Folder Archive list view, and /map Living-Cost Explorer link",
      id: "Tampilan /plans Overseas menampilkan Kolam Koi Kupu-Kupu WebGL, tampilan Arsip Folder Foto, dan tautan Penjelajah Biaya Hidup /map",
    },
    foldersVideo: {
      videoSrc: "/videos/walkthrough/step-4-plans-folders.mp4",
      posterSrc: "/images/walkthrough/step-5-plans-folders.png",
      alt: {
        en: "Overseas /plans Photo Folder Archive list view with hovering photo cards, country filter, and /map Living-Cost Explorer",
        id: "Tampilan Arsip Folder Foto /plans Overseas dengan kartu foto melayang, filter negara, dan akses Penjelajah Biaya Hidup /map",
      },
    },
  },
];

function prefersReducedMotionNow(): boolean {
  if (typeof window === "undefined") return false;
  const mediaReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const docReduced = document.documentElement.getAttribute("data-motion") === "reduced";
  return mediaReduced || docReduced;
}

export function LandingWalkthrough({ lang }: LandingWalkthroughProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [plansView, setPlansView] = useState<PlansStageView>("pond");
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [lightboxVideoError, setLightboxVideoError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const expandBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);

  const activeStage = CINEMA_STAGES[activeIndex];
  const hasFoldersVariant = Boolean(activeStage.foldersVideo);
  const isFoldersMode = hasFoldersVariant && plansView === "folders";
  const currentVideoSrc =
    isFoldersMode && activeStage.foldersVideo
      ? activeStage.foldersVideo.videoSrc
      : activeStage.videoSrc;
  const currentPosterSrc =
    isFoldersMode && activeStage.foldersVideo
      ? activeStage.foldersVideo.posterSrc
      : activeStage.posterSrc;
  const currentAlt =
    isFoldersMode && activeStage.foldersVideo
      ? activeStage.foldersVideo.alt[lang]
      : activeStage.alt[lang];
  const showFallbackImage = videoError;

  // Respect prefers-reduced-motion on initial client mount: start paused on poster frame
  useEffect(() => {
    if (prefersReducedMotionNow()) {
      setUserPaused(true);
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      if (prefersReducedMotionNow()) {
        setUserPaused(true);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Pause off-screen clips via IntersectionObserver (threshold: 0.25)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting && entry.intersectionRatio >= 0.25);
        }
      },
      { threshold: [0, 0.25, 0.5] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Pause when browser tab becomes hidden
  useEffect(() => {
    const onVisibility = () => {
      setTabHidden(document.hidden);
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Reset playback state when stage or view changes
  useEffect(() => {
    setVideoError(false);
    setLightboxVideoError(false);
    setProgress(0);
  }, [activeIndex, plansView]);

  // Synchronize single mounted <video> playback with visibility, user pause, and lightbox state
  useEffect(() => {
    const video = videoRef.current;
    if (!video || videoError) return;
    const shouldPlay = !userPaused && inView && !tabHidden && !lightboxOpen;
    if (shouldPlay) {
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Autoplay blocked by browser policy; user can click Play intentionally
        });
      }
    } else {
      video.pause();
    }
  }, [currentVideoSrc, userPaused, inView, tabHidden, lightboxOpen, videoError]);

  // Lightbox keyboard handling (Escape + Tab focus containment) and focus restoration
  useEffect(() => {
    if (!lightboxOpen) return;

    const prevOverflow = document.body.style.overflow;
    const expandBtn = expandBtnRef.current;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setLightboxOpen(false);
        return;
      }
      if (event.key === "Tab" && lightboxRef.current) {
        const focusables = lightboxRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], video[controls], [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      expandBtn?.focus();
    };
  }, [lightboxOpen]);

  const selectStage = useCallback((index: number, focusTab = false) => {
    const clamped = (index + CINEMA_STAGES.length) % CINEMA_STAGES.length;
    setActiveIndex(clamped);
    if (clamped !== 3) {
      setPlansView("pond");
    }
    if (focusTab) {
      tabRefs.current[clamped]?.focus();
    }
  }, []);

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowRight":
        event.preventDefault();
        selectStage(index + 1, true);
        break;
      case "ArrowUp":
      case "ArrowLeft":
        event.preventDefault();
        selectStage(index - 1, true);
        break;
      case "Home":
        event.preventDefault();
        selectStage(0, true);
        break;
      case "End":
        event.preventDefault();
        selectStage(CINEMA_STAGES.length - 1, true);
        break;
      default:
        break;
    }
  };

  const handleTogglePlayback = () => {
    setUserPaused((prev) => !prev);
  };

  const handleTimeUpdate = (event: React.SyntheticEvent<HTMLVideoElement>) => {
    const el = event.currentTarget;
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setProgress(Math.min(1, Math.max(0, el.currentTime / el.duration)));
    }
  };

  const isPlayingActive = !userPaused && !videoError;
  const playToggleLabel = isPlayingActive
    ? lang === "id"
      ? `Jeda video tahap ${activeStage.number}`
      : `Pause stage ${activeStage.number} walkthrough video`
    : lang === "id"
      ? `Putar video tahap ${activeStage.number}`
      : `Play stage ${activeStage.number} walkthrough video`;

  return (
    <section
      ref={sectionRef}
      className="pc-cinema"
      aria-labelledby="landing-walkthrough-heading"
      data-testid="landing-walkthrough"
    >
      <div className="pc-cinema__shell" data-pond-ui="true">
        {/* Left Rail (35%): Heading, Quiet Index Tablist, Active Chapter Copy, Route Action */}
        <div className="pc-cinema__rail">
          <h2 id="landing-walkthrough-heading" className="pc-cinema__heading">
            {lang === "id"
              ? "Empat langkah dari CV hingga rencana tersimpan."
              : "Four steps from your CV to a saved plan."}
          </h2>

          <div
            className="pc-cinema__tablist"
            role="tablist"
            aria-label={lang === "id" ? "Tahapan alur kerja Overseas" : "Overseas walkthrough stages"}
          >
            {CINEMA_STAGES.map((stage, index) => {
              const isSelected = index === activeIndex;
              return (
                <button
                  key={stage.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  type="button"
                  role="tab"
                  id={`cinema-tab-${stage.id}`}
                  aria-selected={isSelected}
                  aria-controls={`cinema-panel-${stage.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  className={`pc-cinema__tab${isSelected ? " is-active" : ""}`}
                  onClick={() => selectStage(index)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  data-testid={`walkthrough-tab-${stage.id}`}
                >
                  <span className="pc-cinema__tab-num">{stage.number}</span>
                  <span className="pc-cinema__tab-route">{stage.route}</span>
                  <span className="pc-cinema__tab-short">{stage.shortLabel[lang]}</span>
                </button>
              );
            })}
          </div>

          <div className="pc-cinema__copy" aria-live="polite">
            <h3 className="pc-cinema__title">{activeStage.title[lang]}</h3>
            <p className="pc-cinema__body">{activeStage.body[lang]}</p>
            <Link
              href={activeStage.route}
              className="pc-cinema__action-pill"
              data-testid={`walkthrough-open-${activeStage.id}`}
            >
              {activeStage.actionLabel[lang]}
            </Link>
          </div>
        </div>

        {/* Right Video Cinema Plate (65%, strictly 1 mounted <video> at a time) */}
        <div
          className="pc-cinema__stage"
          role="tabpanel"
          id={`cinema-panel-${activeStage.id}`}
          aria-labelledby={`cinema-tab-${activeStage.id}`}
          data-testid={`walkthrough-${activeStage.id}`}
        >
          <div className="pc-cinema__viewport">
            {showFallbackImage ? (
              <div className="pc-cinema__fallback">
                <img
                  src={currentPosterSrc}
                  alt={currentAlt}
                  width={1280}
                  height={800}
                  className="pc-cinema__media"
                />
                <p className="pc-cinema__fallback-note">
                  {lang === "id"
                    ? "Video tidak tersedia; menampilkan pratinjau gambar."
                    : "Video unavailable; showing still preview."}
                </p>
              </div>
            ) : (
              <video
                key={currentVideoSrc}
                ref={videoRef}
                className="pc-cinema__media"
                src={currentVideoSrc}
                poster={currentPosterSrc}
                width={1280}
                height={800}
                muted
                playsInline
                loop
                preload="metadata"
                aria-label={currentAlt}
                onTimeUpdate={handleTimeUpdate}
                onError={() => setVideoError(true)}
                data-testid="walkthrough-active-video"
              />
            )}

            {!showFallbackImage ? (
              <div className="pc-cinema__progress" aria-hidden="true">
                <span
                  className="pc-cinema__progress-fill"
                  style={{ transform: `scaleX(${progress.toFixed(4)})` }}
                />
              </div>
            ) : null}
          </div>

          <div className="pc-cinema__controls">
            <div className="pc-cinema__controls-left">
              <button
                type="button"
                className="pc-cinema__pill-btn"
                aria-pressed={!isPlayingActive}
                aria-label={playToggleLabel}
                onClick={handleTogglePlayback}
                data-testid="walkthrough-play-toggle"
              >
                {isPlayingActive ? (
                  <svg
                    className="pc-cinema__icon"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <rect x="3.5" y="2.5" width="3.2" height="11" rx="0.8" />
                    <rect x="9.3" y="2.5" width="3.2" height="11" rx="0.8" />
                  </svg>
                ) : (
                  <svg
                    className="pc-cinema__icon"
                    viewBox="0 0 16 16"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <polygon points="4,2.5 13.5,8 4,13.5" />
                  </svg>
                )}
                <span>
                  {isPlayingActive
                    ? lang === "id"
                      ? "Jeda"
                      : "Pause"
                    : lang === "id"
                      ? "Putar"
                      : "Play"}
                </span>
              </button>

              <span className="pc-cinema__counter" aria-live="off">
                <span className="pc-cinema__counter-num">
                  {activeStage.number} / 04
                </span>
                <span className="pc-cinema__counter-route">{activeStage.route}</span>
              </span>
            </div>

            <div className="pc-cinema__controls-right">
              {hasFoldersVariant ? (
                <div
                  className="pc-cinema__segmented"
                  role="group"
                  aria-label={
                    lang === "id" ? "Pilih pratinjau halaman rencana" : "Switch saved plans preview"
                  }
                >
                  <button
                    type="button"
                    className={`pc-cinema__seg-btn${plansView === "pond" ? " is-active" : ""}`}
                    aria-pressed={plansView === "pond"}
                    onClick={() => setPlansView("pond")}
                    data-testid="walkthrough-toggle-pond"
                  >
                    {lang === "id" ? "Kolam" : "Pond"}
                  </button>
                  <button
                    type="button"
                    className={`pc-cinema__seg-btn${plansView === "folders" ? " is-active" : ""}`}
                    aria-pressed={plansView === "folders"}
                    onClick={() => setPlansView("folders")}
                    data-testid="walkthrough-toggle-folders"
                  >
                    {lang === "id" ? "Folder" : "Folders"}
                  </button>
                </div>
              ) : null}

              <button
                ref={expandBtnRef}
                type="button"
                className="pc-cinema__pill-btn"
                onClick={() => setLightboxOpen(true)}
                aria-label={
                  lang === "id"
                    ? `Perbesar video tahap ${activeStage.number}: ${activeStage.title.id}`
                    : `Expand stage ${activeStage.number} video: ${activeStage.title.en}`
                }
                data-testid="walkthrough-expand"
              >
                <span>{lang === "id" ? "Perbesar" : "Expand"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Accessible Fullscreen Video Lightbox */}
      {lightboxOpen ? (
        <div
          ref={lightboxRef}
          className="pc-cinema-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cinema-lightbox-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setLightboxOpen(false);
            }
          }}
          data-testid="walkthrough-lightbox"
        >
          <div className="pc-cinema-lightbox__panel">
            <div className="pc-cinema-lightbox__header">
              <div className="pc-cinema-lightbox__meta">
                <span className="pc-cinema-lightbox__index">
                  {activeStage.number} / 04
                </span>
                <span className="pc-cinema-lightbox__route">{activeStage.route}</span>
                <h3 id="cinema-lightbox-title" className="pc-cinema-lightbox__title">
                  {activeStage.title[lang]}
                </h3>
              </div>

              <div className="pc-cinema-lightbox__actions">
                {hasFoldersVariant ? (
                  <div
                    className="pc-cinema__segmented"
                    role="group"
                    aria-label={
                      lang === "id" ? "Pilih pratinjau halaman rencana" : "Switch saved plans preview"
                    }
                  >
                    <button
                      type="button"
                      className={`pc-cinema__seg-btn${plansView === "pond" ? " is-active" : ""}`}
                      aria-pressed={plansView === "pond"}
                      onClick={() => setPlansView("pond")}
                    >
                      {lang === "id" ? "Kolam" : "Pond"}
                    </button>
                    <button
                      type="button"
                      className={`pc-cinema__seg-btn${plansView === "folders" ? " is-active" : ""}`}
                      aria-pressed={plansView === "folders"}
                      onClick={() => setPlansView("folders")}
                    >
                      {lang === "id" ? "Folder" : "Folders"}
                    </button>
                  </div>
                ) : null}

                <button
                  ref={closeBtnRef}
                  type="button"
                  className="pc-cinema-lightbox__close"
                  onClick={() => setLightboxOpen(false)}
                  aria-label={lang === "id" ? "Tutup pratinjau video" : "Close video preview"}
                  data-testid="walkthrough-lightbox-close"
                >
                  <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M5 5L15 15" />
                    <path d="M15 5L5 15" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="pc-cinema-lightbox__stage">
              {lightboxVideoError ? (
                <div className="pc-cinema__fallback">
                  <img
                    src={currentPosterSrc}
                    alt={currentAlt}
                    width={1280}
                    height={800}
                    className="pc-cinema-lightbox__media"
                  />
                  <p className="pc-cinema__fallback-note">
                    {lang === "id"
                      ? "Video tidak tersedia; menampilkan pratinjau gambar."
                      : "Video unavailable; showing still preview."}
                  </p>
                </div>
              ) : (
                <video
                  key={`lightbox-${currentVideoSrc}`}
                  src={currentVideoSrc}
                  poster={currentPosterSrc}
                  width={1280}
                  height={800}
                  controls
                  autoPlay={!userPaused}
                  muted
                  playsInline
                  loop
                  className="pc-cinema-lightbox__media"
                  aria-label={currentAlt}
                  onError={() => setLightboxVideoError(true)}
                />
              )}
            </div>

            <p className="pc-cinema-lightbox__caption">{activeStage.body[lang]}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
