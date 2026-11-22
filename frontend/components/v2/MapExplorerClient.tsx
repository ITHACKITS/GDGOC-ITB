"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AsciiCreatureBackdropCanvas } from "./AsciiCreatureBackdropCanvas";
import { TopBarV2 } from "./TopBarV2";
import { ScholarshipWorldMap } from "./ScholarshipWorldMap";
import { COST_CATEGORIES, LivingCostComparisonCard } from "./LivingCostComparisonCard";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";
import { getFallbackMediaForPlan } from "@/lib/v2/scheme-media";
import {
  FX_IDR_PER_USD,
  LIVING_COSTS,
  formatMoney,
  getLivingCostByScheme,
  localizeCountryName,
  type DegreeLevelCode,
  type DisplayCurrency,
  type LivingCostRegion,
} from "../../lib/v2/living-costs";
import "../../styles/map-explorer.css";

type BudgetFilter = "any" | "covered" | "under_5m" | "under_10m";
type DegreeFilter = "all" | DegreeLevelCode;

const BUDGET_OPTIONS: readonly {
  readonly id: BudgetFilter;
  readonly label: { readonly en: string; readonly id: string };
}[] = [
  { id: "any", label: { en: "Any", id: "Semua" } },
  { id: "covered", label: { en: "Covered", id: "Tertutup" } },
  { id: "under_5m", label: { en: "<Rp 5 jt", id: "<Rp 5 jt" } },
  { id: "under_10m", label: { en: "<Rp 10 jt", id: "<Rp 10 jt" } },
];

const DEGREE_OPTIONS: readonly {
  readonly id: DegreeFilter;
  readonly label: { readonly en: string; readonly id: string };
}[] = [
  { id: "all", label: { en: "All", id: "Semua" } },
  { id: "S1", label: { en: "S1", id: "S1" } },
  { id: "S2", label: { en: "S2", id: "S2" } },
  { id: "S3", label: { en: "S3", id: "S3" } },
];

export function MapExplorerClient() {
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [currencyOverride, setCurrencyOverride] = useState<DisplayCurrency | null>(null);
  const currency: DisplayCurrency = currencyOverride ?? (isId ? "IDR" : "USD");
  const altCurrency: DisplayCurrency = currency === "IDR" ? "USD" : "IDR";

  const [regionFilter, setRegionFilter] = useState<"all" | LivingCostRegion>("all");
  const [degreeFilter, setDegreeFilter] = useState<DegreeFilter>("all");
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>("any");

  const [selectedSchemeId, setSelectedSchemeId] = useState<string>("mext-research");
  const [compareSchemeIds, setCompareSchemeIds] = useState<string[]>([
    "chevening",
    "daad-epos",
  ]);
  const [failedPhotoIds, setFailedPhotoIds] = useState<Record<string, boolean>>({});

  const filteredSchemes = useMemo(() => {
    return LIVING_COSTS.filter((item) => {
      if (regionFilter !== "all" && item.region !== regionFilter) {
        return false;
      }
      if (degreeFilter !== "all" && !item.degreeLevels.includes(degreeFilter)) {
        return false;
      }
      const monthlyGapIdr = Math.max(0, -item.netMonthlyUsd) * FX_IDR_PER_USD;
      if (budgetFilter === "covered" && item.netMonthlyUsd < 0) {
        return false;
      }
      if (budgetFilter === "under_5m" && monthlyGapIdr > 5_000_000) {
        return false;
      }
      if (budgetFilter === "under_10m" && monthlyGapIdr > 10_000_000) {
        return false;
      }
      return true;
    });
  }, [regionFilter, degreeFilter, budgetFilter]);

  useEffect(() => {
    if (
      filteredSchemes.length > 0 &&
      !filteredSchemes.some((item) => item.schemeId === selectedSchemeId)
    ) {
      setSelectedSchemeId(filteredSchemes[0].schemeId);
    }
  }, [filteredSchemes, selectedSchemeId]);

  const visibleSchemeIds = useMemo(
    () => filteredSchemes.map((item) => item.schemeId),
    [filteredSchemes],
  );

  const selectedEntry = useMemo(
    () => getLivingCostByScheme(selectedSchemeId) ?? LIVING_COSTS[0],
    [selectedSchemeId],
  );

  const handleToggleCompare = (schemeId: string) => {
    setCompareSchemeIds((prev) => {
      if (prev.includes(schemeId)) {
        return prev.filter((id) => id !== schemeId);
      }
      const nonPrimary = prev.filter(
        (id) => id !== selectedSchemeId && id !== schemeId,
      );
      if (schemeId === selectedSchemeId) {
        return [...nonPrimary.slice(-2), schemeId];
      }
      const keptPrimary = prev.includes(selectedSchemeId) ? [selectedSchemeId] : [];
      return [...nonPrimary.slice(-1), schemeId, ...keptPrimary];
    });
  };

  const handleSelectScheme = (schemeId: string) => {
    setSelectedSchemeId(schemeId);
  };

  const handleResetFilters = () => {
    setRegionFilter("all");
    setDegreeFilter("all");
    setBudgetFilter("any");
  };

  const countBadgeText = `${filteredSchemes.length} / ${LIVING_COSTS.length}`;
  const countAriaLabel =
    filteredSchemes.length === LIVING_COSTS.length
      ? isId
        ? `${LIVING_COSTS.length} beasiswa terkurasi`
        : `${LIVING_COSTS.length} curated scholarships`
      : isId
        ? `${filteredSchemes.length} dari ${LIVING_COSTS.length} beasiswa`
        : `${filteredSchemes.length} of ${LIVING_COSTS.length} scholarships`;

  const selectedPhotoUrl = getFallbackMediaForPlan(
    selectedEntry.schemeId,
    selectedEntry.countryCode,
  )[0];
  const canShowSelectedPhoto =
    Boolean(selectedPhotoUrl) && !failedPhotoIds[selectedEntry.schemeId];

  const selectedScaleMax = Math.max(
    selectedEntry.stipendUsdMonthly,
    selectedEntry.totalCostUsdMonthly,
    1,
  );
  const selectedStipendWidth =
    (selectedEntry.stipendUsdMonthly / selectedScaleMax) * 100;
  const isSelectedCompared = compareSchemeIds.includes(selectedEntry.schemeId);

  const selectedTierLabel =
    selectedEntry.balanceTier === "surplus"
      ? "● Surplus"
      : selectedEntry.balanceTier === "tight"
        ? isId
          ? "◐ Ketat"
          : "◐ Tight"
        : isId
          ? "◐ Selisih"
          : "◐ Gap";

  return (
    <div className="pc-shell map-shell" data-time-theme={activeTheme}>
      <AsciiCreatureBackdropCanvas species="jellyfish" theme={activeTheme} />
      <TopBarV2 contextLink={{ href: "/plans", label: isId ? "Rencana" : "Plans" }} />

      <main id="main" tabIndex={-1} className="map-main">
        {/* Compact Single-Strip Atlas Command Bar */}
        <section
          className="map-atlas-bar"
          aria-label={isId ? "Bilah perintah atlas beasiswa" : "Scholarship atlas command bar"}
        >
          <div className="map-atlas-bar__lead">
            <h1 className="map-atlas-bar__title">
              {isId ? "Atlas Beasiswa" : "Scholarship Atlas"}
            </h1>
            <span
              className="map-count-tag"
              data-testid="map-live-count"
              aria-label={countAriaLabel}
            >
              {countBadgeText}
            </span>
            <span className="map-disclosure-tag">
              {isId ? "Perkiraan · 2026-11" : "Est. · 2026-11"}
            </span>
          </div>

          <div className="map-atlas-bar__controls">
            {/* Currency Switcher */}
            <div
              className="map-segmented"
              role="group"
              aria-label={isId ? "Pilih mata uang" : "Select currency"}
            >
              <button
                type="button"
                className="map-segmented__btn"
                aria-pressed={currency === "IDR"}
                onClick={() => setCurrencyOverride("IDR")}
                data-testid="map-filter-currency-idr"
              >
                IDR
              </button>
              <button
                type="button"
                className="map-segmented__btn"
                aria-pressed={currency === "USD"}
                onClick={() => setCurrencyOverride("USD")}
                data-testid="map-filter-currency-usd"
              >
                USD
              </button>
            </div>

            {/* Degree Filter */}
            <div
              className="map-filter-group"
              role="group"
              aria-label={isId ? "Filter jenjang" : "Filter by degree"}
            >
              <span className="map-filter-label">
                {isId ? "Jenjang" : "Degree"}
              </span>
              {DEGREE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="map-pill-btn"
                  aria-pressed={degreeFilter === opt.id}
                  onClick={() => setDegreeFilter(opt.id)}
                  data-testid={`map-degree-${opt.id}`}
                >
                  {opt.label[lang]}
                </button>
              ))}
            </div>

            {/* Monthly Gap Filter */}
            <div
              className="map-filter-group"
              role="group"
              aria-label={isId ? "Batas dana tambahan bulanan" : "Max monthly self-funded gap"}
            >
              <span className="map-filter-label">
                {isId ? "Selisih" : "Gap"}
              </span>
              {BUDGET_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="map-pill-btn"
                  aria-pressed={budgetFilter === opt.id}
                  onClick={() => setBudgetFilter(opt.id)}
                  data-testid={`map-budget-${opt.id}`}
                >
                  {opt.label[lang]}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 65/35 Split Hero Atlas Workspace */}
        <section className="map-studio-split">
          <ScholarshipWorldMap
            selectedSchemeId={selectedSchemeId}
            compareSchemeIds={compareSchemeIds}
            onSelectScheme={handleSelectScheme}
            onToggleCompare={handleToggleCompare}
            lang={lang}
            hideBottomInfoCard
            visibleSchemeIds={visibleSchemeIds}
            currency={currency}
            activeRegion={regionFilter}
            onRegionChange={setRegionFilter}
          />

          {/* Right (35%) Sticky Live Selected City Dossier Rail */}
          <aside
            className="map-dossier-rail"
            aria-label={
              isId
                ? `Ringkasan biaya hidup ${selectedEntry.city}`
                : `Living cost dossier for ${selectedEntry.city}`
            }
            data-testid="map-selected-info"
          >
            {/* City Photo Masthead */}
            <div className="map-dossier__masthead">
              {canShowSelectedPhoto && (
                <img
                  src={selectedPhotoUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="map-dossier__photo"
                  onError={() =>
                    setFailedPhotoIds((prev) =>
                      prev[selectedEntry.schemeId]
                        ? prev
                        : { ...prev, [selectedEntry.schemeId]: true },
                    )
                  }
                />
              )}
              <div className="map-dossier__scrim" aria-hidden="true" />
              <div className="map-dossier__masthead-body">
                <span className="map-dossier__kicker">
                  {selectedEntry.city}, {localizeCountryName(selectedEntry.country, lang)}
                </span>
                <h2 className="map-dossier__title">{selectedEntry.name}</h2>
                <div className="map-dossier__pills">
                  {selectedEntry.programBadge ? (
                    <span className="map-dossier__pill">
                      {selectedEntry.programBadge[lang]}
                    </span>
                  ) : (
                    selectedEntry.degreeLevels.map((lvl) => (
                      <span key={lvl} className="map-dossier__pill">
                        {lvl}
                      </span>
                    ))
                  )}
                  <span className="map-dossier__pill">
                    {selectedEntry.tuitionCovered
                      ? isId
                        ? "Kuliah penuh"
                        : "Full tuition"
                      : isId
                        ? "Kuliah sebagian"
                        : "Partial tuition"}
                  </span>
                </div>
              </div>
            </div>

            {/* Net Monthly Balance Hero KPI */}
            <div
              className="map-dossier__kpi"
              data-tier={selectedEntry.balanceTier}
              data-testid="lcc-net-balance"
            >
              <div className="map-dossier__kpi-left">
                <span className="map-dossier__kpi-label">
                  {isId ? "Selisih bersih / bln" : "Net monthly balance"}
                </span>
                <span className="map-dossier__kpi-value">
                  {formatMoney(selectedEntry.netMonthlyUsd, currency, { signed: true })}
                </span>
                <span className="map-dossier__kpi-alt">
                  {formatMoney(selectedEntry.netMonthlyUsd, altCurrency, { signed: true })}{" "}
                  {isId ? "/ bulan" : "/ month"}
                </span>
              </div>
              <span className={`lcc-badge lcc-badge--${selectedEntry.balanceTier}`}>
                {selectedTierLabel}
              </span>
            </div>

            {/* Proportional Stipend vs 5-Segment Living Cost Dual Bar */}
            <div className="map-dossier__bars">
              <div className="lcc-bar-block">
                <div className="lcc-bar-head">
                  <span className="lcc-bar-head__label">
                    {isId ? "Uang saku" : "Stipend"}
                  </span>
                  <span className="lcc-bar-head__amount">
                    {formatMoney(selectedEntry.stipendUsdMonthly, currency)}
                    <span className="lcc-bar-head__sub">
                      ({selectedEntry.localStipendMonthly})
                    </span>
                  </span>
                </div>
                <div className="lcc-bar-track" aria-hidden="true">
                  <div
                    className="lcc-bar-fill lcc-bar-fill--stipend"
                    style={{ width: `${selectedStipendWidth.toFixed(1)}%` }}
                  />
                </div>
              </div>

              <div className="lcc-bar-block">
                <div className="lcc-bar-head">
                  <span className="lcc-bar-head__label">
                    {isId ? "Biaya hidup" : "Living cost"}
                  </span>
                  <span className="lcc-bar-head__amount">
                    {formatMoney(selectedEntry.totalCostUsdMonthly, currency)}
                  </span>
                </div>
                <div className="lcc-bar-track" aria-hidden="true">
                  {COST_CATEGORIES.map((cat) => {
                    const amount = selectedEntry.costsUsd[cat.key];
                    const segWidth = (amount / selectedScaleMax) * 100;
                    if (segWidth <= 0) return null;
                    return (
                      <div
                        key={cat.key}
                        className={`lcc-bar-fill ${cat.barClass}`}
                        style={{ width: `${segWidth.toFixed(1)}%` }}
                        title={`${cat.label[lang]}: ${formatMoney(amount, currency)}`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Compact 5-Category Ledger */}
            <div className="map-dossier__ledger">
              {COST_CATEGORIES.map((cat) => (
                <div key={cat.key} className="lcc-ledger-row">
                  <span className="lcc-ledger-row__cat">
                    <span className={`lcc-swatch ${cat.swatchClass}`} aria-hidden="true" />
                    {cat.shortLabel[lang]}
                  </span>
                  <span>{formatMoney(selectedEntry.costsUsd[cat.key], currency)}</span>
                </div>
              ))}
              <div className="lcc-ledger-row lcc-ledger-row--total">
                <span>{isId ? "Total / bulan" : "Total / month"}</span>
                <span>{formatMoney(selectedEntry.totalCostUsdMonthly, currency)}</span>
              </div>
            </div>

            <p className="map-dossier__note">
              <strong>{isId ? "Tempat tinggal: " : "Housing: "}</strong>
              {selectedEntry.housingNote[lang]}
            </p>

            <div className="map-dossier__source">
              <span>
                {isId
                  ? selectedEntry.costRefLabel.replace(/\bavg\b/gi, "rata-rata")
                  : selectedEntry.costRefLabel}
              </span>
              <a
                href={selectedEntry.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="lcc-source-link"
              >
                {selectedEntry.sourceLabel}
              </a>
            </div>

            {/* Uniform 40px 999px Action Row */}
            <div className="map-dossier__actions">
              <button
                type="button"
                className={`map-dossier__action-btn${isSelectedCompared ? " is-active" : ""}`}
                aria-pressed={isSelectedCompared}
                onClick={() => handleToggleCompare(selectedEntry.schemeId)}
                data-testid="map-selected-compare-toggle"
              >
                {isSelectedCompared
                  ? isId
                    ? "Dibandingkan"
                    : "Comparing"
                  : isId
                    ? "+ Bandingkan"
                    : "+ Compare"}
              </button>

              <Link
                href={`/start?scheme=${selectedEntry.schemeId}`}
                transitionTypes={["nav-forward"]}
                className="map-dossier__action-btn map-dossier__action-btn--primary"
              >
                {isId ? "Buka di /start" : "Open on /start"}
              </Link>
            </div>
          </aside>
        </section>

        {/* Visual 3-Column Side-by-Side Comparison Studio */}
        <LivingCostComparisonCard
          primarySchemeId={selectedSchemeId}
          compareSchemeIds={compareSchemeIds}
          onToggleCompare={handleToggleCompare}
          lang={lang}
          currency={currency}
          onCurrencyChange={(next) => setCurrencyOverride(next)}
        />

        {/* Curated 15-Scholarship Atlas Directory */}
        <section
          className="map-directory"
          aria-label={isId ? "Daftar beasiswa terkurasi" : "Curated scholarship directory"}
          data-testid="map-directory"
        >
          <div className="map-directory__head">
            <h2 className="map-directory__title">
              {isId ? "Direktori 15 Beasiswa & Kota Tujuan" : "Curated Scholarship Directory"}
            </h2>
            <p className="map-directory__hint">
              {isId
                ? "Pilih kartu untuk melihat rincian di peta atau tambahkan hingga 2 pembanding."
                : "Select any card to focus its pin on the map, or add up to 2 peers to compare."}
            </p>
          </div>

          {filteredSchemes.length === 0 ? (
            <div className="map-empty-state">
              <p>
                {isId
                  ? "Tidak ada beasiswa yang cocok dengan kombinasi filter ini."
                  : "No curated scholarships match this filter combination."}
              </p>
              <button
                type="button"
                className="map-pill-btn is-active"
                onClick={handleResetFilters}
              >
                {isId ? "Reset semua filter" : "Reset all filters"}
              </button>
            </div>
          ) : (
            <div className="map-directory__grid">
              {filteredSchemes.map((item) => {
                const isSelected = item.schemeId === selectedSchemeId;
                const isCompared = compareSchemeIds.includes(item.schemeId);
                const cardMax = Math.max(
                  item.stipendUsdMonthly,
                  item.totalCostUsdMonthly,
                  1,
                );
                const sparkStipendPct = (item.stipendUsdMonthly / cardMax) * 100;

                return (
                  <article
                    key={item.schemeId}
                    className={`map-dir-card${isSelected ? " is-selected" : ""}`}
                    data-testid={`map-dir-${item.schemeId}`}
                  >
                    <div className="map-dir-card__top">
                      <div>
                        <span className="map-dir-card__city">
                          {item.city}, {localizeCountryName(item.country, lang)}
                        </span>
                        <h3 className="map-dir-card__name">{item.shortName}</h3>
                      </div>
                      <span className={`lcc-badge lcc-badge--${item.balanceTier}`}>
                        <span aria-hidden="true">
                          {item.netMonthlyUsd >= 0 ? "●" : "◐"}
                        </span>
                        {formatMoney(item.netMonthlyUsd, currency, { signed: true })}
                      </span>
                    </div>

                    {/* 4px proportional stipend-vs-cost spark bar */}
                    <div className="map-dir-spark" aria-hidden="true">
                      <div className="map-dir-spark__track">
                        <div
                          className="map-dir-spark__stipend"
                          style={{ width: `${sparkStipendPct.toFixed(1)}%` }}
                        />
                      </div>
                      <div className="map-dir-spark__track">
                        {COST_CATEGORIES.map((cat) => {
                          const segPct = (item.costsUsd[cat.key] / cardMax) * 100;
                          if (segPct <= 0) return null;
                          return (
                            <div
                              key={cat.key}
                              className={`lcc-bar-fill ${cat.barClass}`}
                              style={{ width: `${segPct.toFixed(1)}%` }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="map-dir-card__nums">
                      <div className="swm-stat-pair">
                        <span className="swm-stat-pair__label">
                          {isId ? "Uang saku" : "Stipend"}
                        </span>
                        <span className="swm-stat-pair__value">
                          {formatMoney(item.stipendUsdMonthly, currency)}
                        </span>
                      </div>
                      <div className="swm-stat-pair">
                        <span className="swm-stat-pair__label">
                          {isId ? "Biaya hidup" : "Living cost"}
                        </span>
                        <span className="swm-stat-pair__value">
                          {formatMoney(item.totalCostUsdMonthly, currency)}
                        </span>
                      </div>
                    </div>

                    <div className="map-dir-card__actions">
                      <button
                        type="button"
                        className={`map-dir-btn${isSelected ? " map-dir-btn--active" : ""}`}
                        aria-pressed={isSelected}
                        onClick={() => handleSelectScheme(item.schemeId)}
                      >
                        {isSelected
                          ? isId
                            ? "Sedang dilihat"
                            : "Focused"
                          : isId
                            ? "Lihat di peta"
                            : "Focus pin"}
                      </button>

                      {!isSelected && (
                        <button
                          type="button"
                          className={`map-dir-btn${isCompared ? " map-dir-btn--compare-on" : ""}`}
                          aria-pressed={isCompared}
                          onClick={() => handleToggleCompare(item.schemeId)}
                        >
                          {isCompared
                            ? isId
                              ? "Dibandingkan"
                              : "Comparing"
                            : isId
                              ? "+ Bandingkan"
                              : "+ Compare"}
                        </button>
                      )}

                      <Link
                        href={`/start?scheme=${item.schemeId}`}
                        transitionTypes={["nav-forward"]}
                        className="map-dir-btn"
                      >
                        {isId ? "Buka di /start" : "Open on /start"}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
