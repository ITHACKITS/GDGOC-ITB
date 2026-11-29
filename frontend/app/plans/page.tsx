"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LazyAsciiCreatureBackdropCanvas as AsciiCreatureBackdropCanvas,
  LazyFlagKoiPondCanvas as FlagKoiPondCanvas,
} from "@/components/lazy";
import { ConfirmDeleteModal } from "@/components/ConfirmDeleteModal";
import { getKoiVarietyMeta, resolvePlanCountryCode } from "../../lib/koi-meta";
import type { HoveredKoiInfo } from "@/components/FlagKoiPondCanvas";
import { PageTransition } from "@/components/PageTransition";
import { PlanFolderCard } from "@/components/PlanFolderCard";
import { StatusLamp, useIsReducedMotion } from "@/components/PostcardArt";
import { ThemedSelect } from "@/components/ThemedSelect";
import { TopBar } from "@/components/TopBar";
import { useLanguage } from "@/lib/i18n/use-language";
import { localizeCountryName, localizeDegree } from "../../lib/localize-light";
import { getFallbackMediaForPlan } from "@/lib/scheme-media";
import { useTimeTheme } from "@/lib/time-theme";
import {
  ACCOUNT_STORAGE_KEY,
  COUNTRY_OPTIONS,
  DEMO_ACCOUNT_EMAIL,
} from "@/components/workspace-static";
import type { PlanSnapshot } from "@/components/workspace-runtime";

// The runtime (rules engine, dataset, zod) is only needed after hydration to read and edit saved
// plans, so it loads on demand and stays out of the first-load JavaScript of this route.
const loadWorkspaceRuntime = () => import("@/components/workspace-runtime");

function getCountryLabel(code: string, lang: "en" | "id" = "en"): string {
  const base = COUNTRY_OPTIONS.find((c) => c.code === code)?.label ?? code;
  return localizeCountryName(base, lang);
}

function getFlagCodeBadge(code?: string): string {
  const normalized = (code ?? "ANY").trim().toUpperCase();
  if (!normalized || normalized === "ANY") return "KOI";
  if (normalized === "UK") return "GB";
  return normalized;
}

export default function PlansPondPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const reducedMotion = useIsReducedMotion();
  const activeTheme = useTimeTheme();
  const [plans, setPlans] = useState<PlanSnapshot[]>([]);
  const [listView, setListView] = useState(false);
  const [hoveredKoi, setHoveredKoi] = useState<HoveredKoiInfo | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [countryFilter, setCountryFilter] = useState("ALL");
  const [confirmDelete, setConfirmDelete] = useState<
    { kind: "one"; plan: PlanSnapshot } | { kind: "all" } | null
  >(null);

  useEffect(() => {
    let demoRequested = false;
    if (typeof window !== "undefined") {
      const demoParam = new URLSearchParams(window.location.search)
        .get("demo")
        ?.trim()
        .toLowerCase();
      if (demoParam === "arya") {
        try {
          window.localStorage.setItem(
            ACCOUNT_STORAGE_KEY,
            JSON.stringify({
              email: DEMO_ACCOUNT_EMAIL,
              displayName: "Arya",
              name: "Arya",
              signedInAt: new Date().toISOString(),
            }),
          );
        } catch {
          // Ignore storage errors in restricted browsers
        }
        demoRequested = true;
        try {
          window.history.replaceState(null, "", "/plans");
        } catch {
          // Ignore history restrictions
        }
      }
    }
    let cancelled = false;
    void loadWorkspaceRuntime().then((rt) => {
      if (cancelled) return;
      if (demoRequested) rt.seedDemoAccountForEmail(DEMO_ACCOUNT_EMAIL);
      setPlans(rt.loadSavedPlans());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const availableCountries = useMemo(() => {
    const codes = new Set<string>();
    for (const plan of plans) {
      codes.add(plan.answers.destination);
    }
    return COUNTRY_OPTIONS.filter((c) => codes.has(c.code));
  }, [plans]);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return plans.filter((plan) => {
      if (countryFilter !== "ALL" && plan.answers.destination !== countryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack =
        `${plan.name} ${getCountryLabel(plan.answers.destination, "en")} ${getCountryLabel(plan.answers.destination, "id")} ${plan.answers.destination} ${plan.answers.degree} ${localizeDegree(plan.answers.degree, "id")} ${plan.answers.startYear}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [plans, searchQuery, countryFilter]);

  const handleOpenPlan = useCallback(
    (planId: string) => {
      router.push(`/plans/${planId}`, { transitionTypes: ["nav-forward"] });
    },
    [router],
  );

  const handleDeleteOne = (planId: string) => {
    void loadWorkspaceRuntime().then((rt) => {
      rt.removePlanSnapshot(planId);
      const next = rt.loadSavedPlans();
      setPlans(next);
      if (hoveredKoi?.plan.id === planId) setHoveredKoi(null);
      if (focusedId === planId) setFocusedId(null);
      if (
        countryFilter !== "ALL" &&
        !next.some((p) => p.answers.destination === countryFilter)
      ) {
        setCountryFilter("ALL");
      }
    });
  };

  const handleDeleteMyData = () => {
    void loadWorkspaceRuntime().then((rt) => rt.deleteAllWorkspaceData());
    setPlans([]);
    setHoveredKoi(null);
    setFocusedId(null);
    setCountryFilter("ALL");
    setSearchQuery("");
  };

  const activeHighlightId = hoveredKoi?.plan.id ?? focusedId;
  const focusedPlan = useMemo(
    () => (focusedId ? filteredPlans.find((p) => p.id === focusedId) ?? null : null),
    [filteredPlans, focusedId],
  );
  const tooltipPlan = hoveredKoi?.plan ?? focusedPlan;
  const isId = lang === "id";
  const tooltipVariety = useMemo(
    () =>
      tooltipPlan
        ? getKoiVarietyMeta(
            tooltipPlan.answers.destination,
            tooltipPlan.focusSchemeId,
            tooltipPlan.id,
          )
        : null,
    [tooltipPlan],
  );

  const tooltipStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (!tooltipPlan) return undefined;
    if (hoveredKoi && hoveredKoi.plan.id === tooltipPlan.id) {
      return {
        left: `clamp(16px, ${Math.round(hoveredKoi.x)}px, calc(100vw - 296px))`,
        top: `clamp(88px, ${Math.round(hoveredKoi.y - 96)}px, calc(100vh - 220px))`,
      };
    }
    return {
      left: "50%",
      bottom: "104px",
      transform: "translateX(-50%)",
    };
  }, [hoveredKoi, tooltipPlan]);

  return (
    <PageTransition>
      <div className="pc-shell pc-flag-pond-shell" data-time-theme={activeTheme}>
        {plans.length === 0 ? (
          <AsciiCreatureBackdropCanvas species="cranes" theme={activeTheme} />
        ) : (
          <FlagKoiPondCanvas
            plans={listView ? [] : filteredPlans}
            theme={activeTheme}
            reducedMotion={reducedMotion}
            activePlanId={activeHighlightId}
            onHoverPlan={setHoveredKoi}
            onSelectPlan={handleOpenPlan}
          />
        )}

        <TopBar
          contextLink={{
            href: "/start",
            label: isId ? "Rencana baru" : "New plan",
          }}
        />

        <main
          id="main"
          tabIndex={-1}
          className="pc-flag-pond-main"
          data-testid="koi-pond"
          aria-label={isId ? "Kolam rencana kamu" : "Your plans pond"}
        >
          {plans.length === 0 ? (
            <div
              className="pc-flag-pond-empty-bare"
              data-testid="pond-empty-state"
            >
              <h1 className="pc-flag-pond-empty-bare__text">
                {isId ? "Belum ada rencana tersimpan." : "No saved plans yet."}
              </h1>
            </div>
          ) : listView ? (
            <section
              className="pc-flag-pond-list-overlay pc-card"
              aria-label={isId ? "Daftar rencana tersimpan" : "Saved plans list"}
            >
              <header className="pc-flag-pond-list-header">
                <div>
                  <span className="pc-flag-pond-kicker">
                    {isId ? "RENCANA" : "PLANS"}
                  </span>
                  <h1 className="pc-flag-pond-list-title">
                    {isId ? "Rencana kamu" : "Your plans"}
                  </h1>
                </div>
                <div className="pc-button-row">
                  <Link
                    href="/start"
                    transitionTypes={["nav-forward"]}
                    className="btn btn--primary"
                    data-testid="plans-new-plan-btn"
                  >
                    {isId ? "Rencana baru" : "New plan"}
                  </Link>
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
              </header>

              <div className="pc-flag-pond-list-filters">
                <input
                  type="search"
                  className="pc-input pc-plans-search"
                  placeholder={isId ? "Cari rencana..." : "Search plans..."}
                  aria-label={isId ? "Cari rencana" : "Search plans"}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="plans-search-input"
                />
                <ThemedSelect
                  variant="field"
                  className="pc-plans-select"
                  ariaLabel={isId ? "Filter berdasarkan negara" : "Filter by country"}
                  value={countryFilter}
                  onChange={setCountryFilter}
                  dataTestId="plans-country-filter"
                  options={[
                    { value: "ALL", label: isId ? "Semua negara" : "All countries" },
                    ...COUNTRY_OPTIONS.map((c) => ({
                      value: c.code,
                      label: localizeCountryName(c.label, lang),
                    })),
                  ]}
                />
              </div>

              {filteredPlans.length > 0 ? (
                <div className="pc-folder-grid" data-testid="pond-list-view">
                  {filteredPlans.map((plan) => {
                    const images =
                      plan.mediaImages && plan.mediaImages.length > 0
                        ? plan.mediaImages
                        : getFallbackMediaForPlan(
                            plan.focusSchemeId,
                            plan.answers.destination,
                          );
                    const displayPlan: PlanSnapshot = isId
                      ? {
                          ...plan,
                          answers: {
                            ...plan.answers,
                            degree: localizeDegree(
                              plan.answers.degree,
                              lang,
                            ) as PlanSnapshot["answers"]["degree"],
                          },
                        }
                      : plan;
                    return (
                      <PlanFolderCard
                        key={plan.id}
                        plan={displayPlan}
                        countryLabel={getCountryLabel(plan.answers.destination, lang)}
                        flagCode={getFlagCodeBadge(plan.answers.destination)}
                        images={images}
                        isId={isId}
                        onRequestDelete={(targetPlan) =>
                          setConfirmDelete({ kind: "one", plan: targetPlan })
                        }
                      />
                    );
                  })}
                </div>
              ) : (
                <div className="pc-folder-grid-empty" data-testid="pond-list-view">
                  <p className="pc-folder-grid-empty__text">
                    {isId
                      ? "Tidak ada rencana yang cocok dengan filter ini."
                      : "No plans match this filter."}
                  </p>
                </div>
              )}

              <div className="pc-flag-pond-list-footer">
                <span className="pc-plans-count">
                  {isId
                    ? `${filteredPlans.length} rencana`
                    : `${filteredPlans.length} plan${filteredPlans.length === 1 ? "" : "s"}`}
                </span>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => setConfirmDelete({ kind: "all" })}
                  data-testid="pond-delete-my-data"
                >
                  {isId ? "Hapus data saya" : "Delete my data"}
                </button>
              </div>
            </section>
          ) : (
            <>
              <h1
                className="pc-flag-pond-center-title"
                data-testid="pond-center-title"
                aria-label={isId ? "Rencana kamu" : "Your plans"}
              >
                <span className="pc-sr-only">
                  {isId ? "Rencana kamu" : "Your plans"}
                </span>
                <span className="pc-budarina-title" aria-hidden="true">
                  <span className="pc-budarina-title__word">
                    {isId ? "RENCANA" : "MY"}
                  </span>
                  <span className="pc-budarina-title__row2">
                    <span className="pc-budarina-title__word">
                      {isId ? "SAYA" : "PLANS"}
                    </span>
                  </span>
                </span>
              </h1>

              {/* Floating glass nametag tooltip anchored near hovered or focused koi */}
              {tooltipPlan && (
                <div
                  className="pc-flag-pond-tooltip"
                  style={tooltipStyle}
                  role="status"
                  aria-live="polite"
                  data-testid="pond-koi-tooltip"
                >
                  <div className="pc-flag-pond-tooltip__top">
                    <span className="pc-flag-badge">
                      {getFlagCodeBadge(
                        resolvePlanCountryCode(
                          tooltipPlan.answers.destination,
                          tooltipPlan.focusSchemeId,
                        ),
                      )}
                    </span>
                    <strong className="pc-flag-pond-tooltip__name">
                      {tooltipPlan.name}
                    </strong>
                  </div>
                  <p className="pc-flag-pond-tooltip__meta">
                    {`${getCountryLabel(tooltipPlan.answers.destination, lang)} · ${localizeDegree(tooltipPlan.answers.degree, lang)} · ${tooltipPlan.answers.startYear}`}
                  </p>
                  {tooltipVariety && (
                    <p
                      className="pc-flag-pond-tooltip__meta"
                      data-testid="pond-koi-variety"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        color: "var(--pc-ink)",
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: "18px",
                          height: "10px",
                          borderRadius: "3px",
                          flexShrink: 0,
                          background: tooltipVariety.flagSwatchCss,
                          border: "1px solid var(--theme-border)",
                        }}
                      />
                      <span>
                        {`${tooltipVariety.varietyLabel[lang]} · ${tooltipVariety.continentLabel[lang]}`}
                      </span>
                    </p>
                  )}
                  <div className="pc-flag-pond-tooltip__foot">
                    {tooltipPlan.outOfDate ? (
                      <StatusLamp
                        status="Check again"
                        labelOverride={isId ? "Cek lagi" : undefined}
                      />
                    ) : (
                      <StatusLamp
                        status="Saved"
                        labelOverride={isId ? "Tersimpan" : undefined}
                      />
                    )}
                    <span className="pc-flag-pond-tooltip__cta">
                      {isId ? "Buka" : "Open"}
                    </span>
                  </div>
                </div>
              )}

              {/* Accessible keyboard & screen-reader koi directory (WCAG 2.2 AA) */}
              <nav
                className="pc-sr-only"
                aria-label={isId ? "Pilih koi rencana" : "Select a plan koi"}
              >
                {filteredPlans.map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    data-testid={`pond-koi-${plan.id}`}
                    onFocus={() => setFocusedId(plan.id)}
                    onBlur={() =>
                      setFocusedId((cur) => (cur === plan.id ? null : cur))
                    }
                    onClick={() => handleOpenPlan(plan.id)}
                  >
                    {isId
                      ? `Buka rencana ${plan.name} (${getCountryLabel(plan.answers.destination, lang)}, ${localizeDegree(plan.answers.degree, lang)} ${plan.answers.startYear})`
                      : `Open plan ${plan.name} (${getCountryLabel(plan.answers.destination, lang)}, ${plan.answers.degree} ${plan.answers.startYear})`}
                  </button>
                ))}
              </nav>

              {/* Half-circle translucent floating bottom dock capsule */}
              <div
                className="pc-dark-pillbar pc-flag-pond-dock"
                role="toolbar"
                aria-label={isId ? "Kontrol kolam rencana" : "Plans pond controls"}
              >
                <Link
                  href="/start"
                  transitionTypes={["nav-forward"]}
                  className="pc-flag-pond-dock__pill pc-flag-pond-dock__pill--primary"
                  data-testid="plans-new-plan-btn"
                >
                  {isId ? "Rencana baru" : "New plan"}
                </Link>

                <span className="pc-flag-pond-dock__sep" aria-hidden="true" />

                <button
                  type="button"
                  className="pc-flag-pond-dock__pill"
                  aria-pressed={listView}
                  onClick={() => {
                    setHoveredKoi(null);
                    setListView(true);
                  }}
                  data-testid="pond-list-view-toggle"
                >
                  {isId ? "Tampilan daftar" : "List view"}
                </button>

                {availableCountries.length > 1 && (
                  <ThemedSelect
                    variant="pill"
                    menuPlacement="up"
                    className="pc-flag-pond-dock__select"
                    ariaLabel={isId ? "Filter berdasarkan negara" : "Filter by country"}
                    value={countryFilter}
                    onChange={setCountryFilter}
                    dataTestId="plans-country-filter"
                    options={[
                      { value: "ALL", label: isId ? "Semua negara" : "All countries" },
                      ...availableCountries.map((c) => ({
                        value: c.code,
                        label: localizeCountryName(c.label, lang),
                      })),
                    ]}
                  />
                )}

                <span className="pc-flag-pond-dock__sep" aria-hidden="true" />

                <button
                  type="button"
                  className="pc-flag-pond-dock__pill pc-flag-pond-dock__pill--quiet"
                  onClick={() => setConfirmDelete({ kind: "all" })}
                  data-testid="pond-delete-my-data"
                >
                  {isId ? "Hapus data saya" : "Delete my data"}
                </button>
              </div>
            </>
          )}
        </main>

        <ConfirmDeleteModal
          open={confirmDelete !== null}
          title={
            confirmDelete?.kind === "one"
              ? isId
                ? "Hapus rencana ini?"
                : "Delete this plan?"
              : isId
                ? "Hapus semua data saya?"
                : "Delete all my data?"
          }
          description={
            confirmDelete?.kind === "one"
              ? isId
                ? `Rencana "${confirmDelete.plan.name}" akan dihapus permanen dari browser ini.`
                : `Plan "${confirmDelete.plan.name}" will be permanently removed from this browser.`
              : isId
                ? "Semua rencana tersimpan, sesi aktif, dan data CV di browser ini akan dihapus permanen."
                : "All saved plans, active run sessions, and CV data in this browser will be permanently erased."
          }
          confirmLabel={
            confirmDelete?.kind === "one"
              ? isId
                ? "Hapus rencana"
                : "Delete plan"
              : isId
                ? "Hapus semua"
                : "Delete everything"
          }
          cancelLabel={isId ? "Batal" : "Cancel"}
          onConfirm={() => {
            if (!confirmDelete) return;
            if (confirmDelete.kind === "one") {
              handleDeleteOne(confirmDelete.plan.id);
            } else {
              handleDeleteMyData();
            }
            setConfirmDelete(null);
          }}
          onCancel={() => setConfirmDelete(null)}
          dialogTestId="plans-confirm-delete-modal"
          confirmTestId="plans-confirm-delete-ok"
          cancelTestId="plans-confirm-delete-cancel"
        />
      </div>
    </PageTransition>
  );
}
