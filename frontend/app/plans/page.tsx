"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AsciiCreatureBackdropCanvas } from "@/components/v2/AsciiCreatureBackdropCanvas";
import { PageTransition } from "@/components/v2/PageTransition";
import {
  DriftingKoi,
  PostcardMiniKoi,
  PostcardPaletteDots,
  StatusLamp,
  useIsReducedMotion,
} from "@/components/v2/PostcardArt";
import { TopBarV2 } from "@/components/v2/TopBarV2";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";
import {
  COUNTRY_OPTIONS,
  deleteAllV2Data,
  loadSavedPlans,
  removePlanSnapshot,
  type KoiPattern,
  type PlanSnapshot,
} from "@/components/v2/v2-runtime";

const PATTERN_ACCENT: Record<KoiPattern, { gutter: string; border: string; text: string }> = {
  vermilion: { gutter: "#171B26", border: "#E0531F", text: "#F4ECE0" },
  harbour: { gutter: "#171B26", border: "#64B5D6", text: "#F4ECE0" },
  teal: { gutter: "#171B26", border: "#379C95", text: "#F4ECE0" },
  gold: { gutter: "#171B26", border: "#E8B84B", text: "#F4ECE0" },
};

function getCountryLabel(code: string): string {
  return COUNTRY_OPTIONS.find((c) => c.code === code)?.label ?? code;
}

export default function PlansPondPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const reducedMotion = useIsReducedMotion();
  const activeTheme = useTimeTheme();
  const [plans, setPlans] = useState<PlanSnapshot[]>([]);
  const [listView, setListView] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");

  useEffect(() => {
    setPlans(loadSavedPlans());
  }, []);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((plan) => {
      if (countryFilter !== "ALL" && plan.answers.destination !== countryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${plan.name} ${getCountryLabel(plan.answers.destination)} ${plan.answers.degree} ${plan.answers.startYear}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [plans, searchQuery, countryFilter]);

  const handleDeleteOne = (planId: string) => {
    removePlanSnapshot(planId);
    setPlans(loadSavedPlans());
    if (hoveredId === planId) setHoveredId(null);
    if (focusedId === planId) setFocusedId(null);
  };

  const handleDeleteMyData = () => {
    deleteAllV2Data();
    setPlans([]);
  };

  const activeHighlightId = hoveredId ?? focusedId;
  const isId = lang === "id";

  return (
    <PageTransition>
      <div className="pc-shell" data-time-theme={activeTheme}>
        <AsciiCreatureBackdropCanvas species="dragonflies" theme={activeTheme} />
        <TopBarV2
          contextLink={{
            href: "/start",
            label: isId ? "Rencana baru" : "New plan",
          }}
        />

      <main id="main" tabIndex={-1} className="pc-plans-main">
        {/* Top-left header matching image-8.png: terracotta kicker + display title with mini koi + 1-line subtitle */}
        <header className="pc-plans-header">
          <span className="pc-plans-kicker">{isId ? "RENCANA" : "PLANS"}</span>
          <h1 className="pc-plans-title">
            <span>{isId ? "Rencana kamu" : "Your plans"}</span>
            <PostcardMiniKoi pattern="vermilion" size={34} />
          </h1>
          <p className="pc-plans-subtitle">
            {isId
              ? "Setiap rencana tersimpan adalah seekor koi di kolam. Klik koi untuk membuka kantornya."
              : "Every saved plan is a koi in the pond. Click a koi to open its office."}
          </p>
        </header>

        {plans.length === 0 ? (
          <section
            className="pc-plans-empty pc-frame"
            data-testid="pond-empty-state"
            aria-label={isId ? "Kolam rencana kosong" : "Empty plans pond"}
          >
            <span className="pc-crosshair pc-crosshair--tl" aria-hidden="true" />
            <span className="pc-crosshair pc-crosshair--tr" aria-hidden="true" />
            <span className="pc-crosshair pc-crosshair--br" aria-hidden="true" />

            <div className="pc-plans-empty__basin" aria-hidden="true">
              <svg width="240" height="140" viewBox="0 0 240 140" shapeRendering="crispEdges">
                <rect x="44" y="18" width="152" height="104" fill="none" stroke="#64B5D6" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="6 6" />
                <rect x="74" y="38" width="92" height="64" fill="none" stroke="#379C95" strokeOpacity="0.45" strokeWidth="2" />
                <rect x="104" y="56" width="32" height="28" fill="none" stroke="#E0531F" strokeOpacity="0.65" strokeWidth="2" />
                <rect x="118" y="68" width="4" height="4" fill="#E8B84B" />
              </svg>
            </div>

            <p style={{ margin: 0, fontSize: "var(--type-20)", fontWeight: 600 }}>
              {isId ? "Belum ada rencana." : "No plans yet."}
            </p>
            {isId ? (
              <Link href="/start" transitionTypes={["nav-forward"]} className="btn btn--primary" data-testid="pond-empty-start">
                Mulai
              </Link>
            ) : (
            <Link href="/start" transitionTypes={["nav-forward"]} className="btn btn--primary" data-testid="pond-empty-start">
              Start
            </Link>
            )}
            <button
              type="button"
              className="btn btn--quiet"
              onClick={handleDeleteMyData}
              data-testid="pond-delete-my-data"
            >
              {isId ? "Hapus data saya" : "Delete my data"}
            </button>
          </section>
        ) : listView ? (
          <section className="pc-plans-listview-wrap">
            <div className="pc-button-row" style={{ justifyContent: "space-between", marginBottom: "16px" }}>
              <span className="pc-plans-count">
                {isId ? `Rencana ${filteredPlans.length}` : `Plans ${filteredPlans.length}`}
              </span>
              <button
                type="button"
                className="btn btn--secondary"
                aria-pressed={listView}
                onClick={() => setListView(false)}
                data-testid="pond-list-view-toggle"
              >
                {isId ? "Tampilan kolam" : "Pond view"}
              </button>
            </div>
            <ul className="pc-row-list" data-testid="pond-list-view">
              {filteredPlans.map((plan) => (
                <li key={plan.id} className="pc-row">
                  <div className="pc-row__main">
                    <Link
                      href={`/plans/${plan.id}`}
                      transitionTypes={["nav-forward"]}
                      style={{ fontWeight: 700, fontSize: "var(--type-16)" }}
                    >
                      {plan.name}
                    </Link>
                    <span style={{ fontSize: "var(--type-14)" }}>
                      {`${getCountryLabel(plan.answers.destination)} · ${plan.answers.degree} · ${plan.answers.startYear}`}
                    </span>
                  </div>
                  <div className="pc-row__actions">
                    <StatusLamp
                      status={plan.outOfDate ? "Check again" : "Saved"}
                      labelOverride={
                        isId
                          ? plan.outOfDate
                            ? "Cek lagi"
                            : "Tersimpan"
                          : undefined
                      }
                    />
                    <button
                      type="button"
                      className="btn btn--quiet"
                      onClick={() => handleDeleteOne(plan.id)}
                    >
                      {isId ? "Hapus" : "Delete"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          /* 2-Column Split Layout matching image-8.png: Interactive Koi Pond Left + Bordered Plan Cards Right */
          <div className="pc-plans-split">
            {/* LEFT STAGE (~58%): Framed Digital Postcard Koi Pond */}
            <div className="pc-plans-pond-col">
              <section
                className="pc-pond-stage pc-frame"
                aria-label={isId ? "Kolam rencana kamu" : "Your plans pond"}
                data-testid="koi-pond"
              >
                <span className="pc-crosshair pc-crosshair--tl" aria-hidden="true" />
                <span className="pc-crosshair pc-crosshair--tr" aria-hidden="true" />
                <span className="pc-crosshair pc-crosshair--br" aria-hidden="true" />

                {/* Digital Postcard corner metadata + 4-dot palette column */}
                <div className="pc-pond-stage__meta" aria-hidden="true">
                  <span>{isId ? "KOLAM KOI / KOLEKSI" : "KOI POND / COLLECTION"}</span>
                  <PostcardPaletteDots orientation="horizontal" />
                </div>

                {/* Glowing pixel-ring water ripples & dark-grid crosshair axes */}
                <svg
                  className="pc-pond-stage__bg"
                  viewBox="0 0 600 420"
                  preserveAspectRatio="xMidYMid slice"
                  shapeRendering="crispEdges"
                  aria-hidden="true"
                >
                  <rect x="128" y="38" width="344" height="344" fill="none" stroke="#64B5D6" strokeOpacity="0.16" strokeWidth="2" strokeDasharray="8 8" />
                  <rect x="184" y="94" width="232" height="232" fill="none" stroke="#379C95" strokeOpacity="0.22" strokeWidth="2" />
                  <rect x="236" y="146" width="128" height="128" fill="none" stroke="#E8B84B" strokeOpacity="0.2" strokeWidth="2" strokeDasharray="4 6" />
                  <line x1="300" y1="20" x2="300" y2="400" stroke="#F4ECE0" strokeOpacity="0.08" strokeWidth="1" />
                  <line x1="40" y1="210" x2="560" y2="210" stroke="#F4ECE0" strokeOpacity="0.08" strokeWidth="1" />
                </svg>

                {/* Interactive Koi Grid inside the framed pond */}
                <div className="pc-pond-stage__grid">
                  {filteredPlans.map((plan) => {
                    const isHighlighted = activeHighlightId === plan.id;
                    const isPaused = reducedMotion || isHighlighted;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        className={`pc-koi-item ${isHighlighted ? "pc-koi-item--active" : ""}`}
                        aria-label={isId ? `Buka rencana: ${plan.name}` : `Open plan: ${plan.name}`}
                        onMouseEnter={() => setHoveredId(plan.id)}
                        onMouseLeave={() =>
                          setHoveredId((cur) => (cur === plan.id ? null : cur))
                        }
                        onFocus={() => setFocusedId(plan.id)}
                        onBlur={() =>
                          setFocusedId((cur) => (cur === plan.id ? null : cur))
                        }
                        onClick={() =>
                          router.push(`/plans/${plan.id}`, { transitionTypes: ["nav-forward"] })
                        }
                        data-testid={`pond-koi-${plan.id}`}
                      >
                        <DriftingKoi
                          pattern={plan.pattern}
                          size={148}
                          paused={isPaused}
                          testId={`koi-svg-${plan.id}`}
                        />
                        <span className="pc-koi-nametag">
                          <strong>{plan.name}</strong>
                          {plan.outOfDate && (
                            <StatusLamp
                              status="Check again"
                              labelOverride={isId ? "Cek lagi" : undefined}
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Centered monospace caption underneath (exact match to image-8.png!) */}
              <p className="pc-pond-caption">
                {isId
                  ? "Arahkan ke koi untuk melihat · klik koi untuk membuka kantornya"
                  : "Hover a koi to inspect · click a koi to open its office"}
              </p>
            </div>

            {/* RIGHT SIDEBAR (~42%): Bordered Numbered Plan Cards matching image-8.png! */}
            <aside className="pc-plans-sidebar" aria-label={isId ? "Daftar rencana tersimpan" : "Saved plans list"}>
              {/* Top controls matching image-8.png ("Add project", Search box, Filter select) */}
              <div className="pc-plans-controls">
                <div className="pc-button-row">
                  <Link
                    href="/start"
                    transitionTypes={["nav-forward"]}
                    className="btn btn--secondary"
                    data-testid="plans-new-plan-btn"
                  >
                    {isId ? "Rencana baru" : "New plan"}
                  </Link>
                  <button
                    type="button"
                    className="btn btn--quiet"
                    aria-pressed={listView}
                    onClick={() => setListView(true)}
                    data-testid="pond-list-view-toggle"
                  >
                    {isId ? "Tampilan daftar" : "List view"}
                  </button>
                </div>

                <div className="pc-plans-filter-row">
                  <input
                    type="search"
                    className="pc-input pc-plans-search"
                    placeholder={isId ? "Cari rencana..." : "Search plans..."}
                    aria-label={isId ? "Cari rencana" : "Search plans"}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    data-testid="plans-search-input"
                  />
                  <select
                    className="pc-input pc-plans-select"
                    aria-label={isId ? "Filter berdasarkan negara" : "Filter by country"}
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    data-testid="plans-country-filter"
                  >
                    <option value="ALL">{isId ? "Semua negara" : "All countries"}</option>
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pc-plans-count-row">
                <strong className="pc-plans-count">
                  {isId ? `Rencana ${filteredPlans.length}` : `Plans ${filteredPlans.length}`}
                </strong>
              </div>

              <div className="pc-plan-cards-stack">
                {filteredPlans.map((plan, idx) => {
                  const accent = PATTERN_ACCENT[plan.pattern];
                  const isHighlighted = activeHighlightId === plan.id;
                  const numBadge = String(filteredPlans.length - idx).padStart(2, "0");

                  return (
                    <article
                      key={plan.id}
                      className={`pc-plan-card ${isHighlighted ? "pc-plan-card--highlighted" : ""}`}
                      onMouseEnter={() => setHoveredId(plan.id)}
                      onMouseLeave={() =>
                        setHoveredId((cur) => (cur === plan.id ? null : cur))
                      }
                      data-testid={`plan-sidebar-card-${plan.id}`}
                    >
                      {/* Colored vertical left accent bar + numbered badge (exact match to image-8.png!) */}
                      <div
                        className="pc-plan-card__gutter"
                        style={{
                          backgroundColor: accent.gutter,
                          borderRightColor: accent.border,
                        }}
                      >
                        <span className="pc-plan-card__num">{numBadge}</span>
                      </div>

                      <div className="pc-plan-card__body">
                        <div className="pc-plan-card__top">
                          <h2 className="pc-plan-card__name">
                            <span>{plan.name}</span>
                            <PostcardMiniKoi pattern={plan.pattern} size={22} />
                          </h2>

                          <button
                            type="button"
                            className="btn btn--quiet pc-plan-card__del"
                            onClick={() => handleDeleteOne(plan.id)}
                            aria-label={isId ? `Hapus ${plan.name}` : `Delete ${plan.name}`}
                          >
                            {isId ? "Hapus" : "Delete"}
                          </button>
                        </div>

                        <p className="pc-plan-card__meta">
                          {`${getCountryLabel(plan.answers.destination)} / ${plan.answers.degree} / ${plan.answers.startYear}`}
                        </p>

                        <div className="pc-chip-row" style={{ marginBottom: "10px" }}>
                          <span className="pc-chip">
                            {isId ? "Belum terverifikasi" : "Unverified"}
                          </span>
                          <span className="pc-chip">
                            <StatusLamp
                              status={plan.outOfDate ? "Check again" : "Saved"}
                              labelOverride={
                                isId
                                  ? plan.outOfDate
                                    ? "Cek lagi"
                                    : "Tersimpan"
                                  : undefined
                              }
                            />
                          </span>
                        </div>

                        <Link
                          href={`/plans/${plan.id}`}
                          transitionTypes={["nav-forward"]}
                          className="pc-plan-card__open"
                        >
                          {isId ? "Buka kantor →" : "Open office →"}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div style={{ marginTop: "20px" }}>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={handleDeleteMyData}
                  data-testid="pond-delete-my-data"
                >
                  {isId ? "Hapus data saya" : "Delete my data"}
                </button>
              </div>
            </aside>
          </div>
        )}
      </main>
      </div>
    </PageTransition>
  );
}
