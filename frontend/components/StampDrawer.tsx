"use client";

import { useMemo, useState, type RefObject } from "react";
import { getCurrentCycle, getShippedSchemes, sortSchemesForDrawer } from "@/lib/data/light";
import type { AlbumEntry, CheckResult, Dossier, Scheme } from "@/lib/data/schemas";
import type { HallRuleStats } from "@/lib/data/hall-index";
import { cycleStatus, staleDays } from "@/lib/engine/dates";
import { t } from "@/lib/i18n";
import { StampCard } from "./StampCard";
import {
  CONDITION_FILTER_OPTIONS,
  DESTINATION_LABELS,
  getStampCondition,
  getStampConditionLine,
  getTitleLang,
  LEVEL_FILTER_OPTIONS,
  LEVEL_LABELS,
  schemeMatchesLevelFilter,
  summaryToPostmarkStatus,
} from "./hall-helpers";

export interface StampDrawerProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  nowIso: string;
  dossier: Dossier;
  checks: Record<string, CheckResult>;
  album: readonly AlbumEntry[];
  changedSchemeIds: ReadonlySet<string>;
  /** Build-time per-scheme rule counts (no rule catalogue in the initial bundle). */
  ruleStats: Readonly<Record<string, HallRuleStats>>;
  /** Undefined until the rules engine has loaded; saved checks then show no Out of date flag yet. */
  isCheckOutOfDate?: (scheme: Scheme, check: CheckResult, dossier: Dossier) => boolean;
  onOpenDeclare: (schemeId: string) => void;
  onOpenVerdicts: (schemeId: string) => void;
  onMountScheme: (schemeId: string) => void;
  onRemoveScheme: (schemeId: string) => void;
}

function maxStaleDays(stats: HallRuleStats | undefined, todayDate: string): number | null {
  let max: number | null = null;
  for (const date of stats?.readDates ?? []) {
    const days = staleDays(date, todayDate);
    if (days !== null && (max === null || days > max)) max = days;
  }
  return max;
}

/**
 * Step 5 — Stamp Drawer (/hall?place=drawer, desain.md S2b & §9.1).
 * Renders all 15 shipped stamps sorted by condition (Open, Expected, Unconfirmed, Closed) then name.
 * Filter groups: Level, Destination, Condition. Persistent role="status" count.
 */
export function StampDrawer({
  headingRef,
  nowIso,
  dossier,
  checks,
  album,
  changedSchemeIds,
  ruleStats,
  isCheckOutOfDate,
  onOpenDeclare,
  onOpenVerdicts,
  onMountScheme,
  onRemoveScheme,
}: StampDrawerProps) {
  const [levelFilter, setLevelFilter] = useState<string>("all_filter");
  const [destFilter, setDestFilter] = useState<string>("all");
  const [conditionFilter, setConditionFilter] = useState<string>("all");
  const [selectedListingScheme, setSelectedListingScheme] = useState<Scheme | null>(null);

  const allSchemes = useMemo(() => {
    const shipped = getShippedSchemes();
    return sortSchemesForDrawer(shipped, (scheme) => {
      const cycle = getCurrentCycle(scheme.id);
      return cycle ? cycleStatus(cycle, nowIso) : "unconfirmed";
    });
  }, [nowIso]);

  const destinationOptions = useMemo(() => {
    const codes = new Set<string>();
    for (const s of allSchemes) {
      for (const d of s.destinations) codes.add(d);
    }
    return [...codes].sort((a, b) =>
      (DESTINATION_LABELS[a] ?? a).localeCompare(DESTINATION_LABELS[b] ?? b, "en"),
    );
  }, [allSchemes]);

  const mountedSet = useMemo(() => new Set(album.map((e) => e.schemeId)), [album]);

  const filteredSchemes = useMemo(() => {
    return allSchemes.filter((scheme) => {
      if (!schemeMatchesLevelFilter(scheme, levelFilter)) return false;
      if (destFilter !== "all" && !scheme.destinations.includes(destFilter)) return false;
      if (conditionFilter !== "all") {
        const cycle = getCurrentCycle(scheme.id);
        const cond = getStampCondition(cycle, nowIso);
        if (conditionFilter === "open") {
          if (cond !== "open" && cond !== "closing_soon") return false;
        } else if (cond !== conditionFilter) {
          return false;
        }
      }
      return true;
    });
  }, [allSchemes, levelFilter, destFilter, conditionFilter, nowIso]);

  const hasActiveFilters =
    levelFilter !== "all_filter" || destFilter !== "all" || conditionFilter !== "all";

  function clearFilters() {
    setLevelFilter("all_filter");
    setDestFilter("all");
    setConditionFilter("all");
  }

  return (
    <section aria-labelledby="stamp-drawer-heading" data-testid="stamp-drawer">
      <div className="hall-page-header">
        <div>
          <h1
            id="stamp-drawer-heading"
            ref={headingRef}
            tabIndex={-1}
            className="hall-page-title"
          >
            {t("drawer.chooseHeading")}
          </h1>
          <p className="hall-page-subtitle">
            Browse all 15 shipped scholarship stamps. Denomination numerals show how many rules are encoded, never a score.
          </p>
        </div>
      </div>

      {/* Filter groups */}
      <div className="drawer-filters" aria-label="Filter stamps">
        <fieldset className="drawer-filter-group">
          <legend className="drawer-filter-group__legend">Level</legend>
          <div className="drawer-filter-pills">
            {LEVEL_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="filter-btn"
                aria-pressed={levelFilter === opt.value}
                onClick={() => setLevelFilter(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="drawer-filter-group">
          <legend className="drawer-filter-group__legend">Destination</legend>
          <div className="drawer-filter-pills">
            <button
              type="button"
              className="filter-btn"
              aria-pressed={destFilter === "all"}
              onClick={() => setDestFilter("all")}
            >
              All
            </button>
            {destinationOptions.map((code) => (
              <button
                key={code}
                type="button"
                className="filter-btn"
                aria-pressed={destFilter === code}
                onClick={() => setDestFilter(code)}
              >
                {DESTINATION_LABELS[code] ?? code}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="drawer-filter-group">
          <legend className="drawer-filter-group__legend">Condition</legend>
          <div className="drawer-filter-pills">
            {CONDITION_FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className="filter-btn"
                aria-pressed={conditionFilter === opt.value}
                onClick={() => setConditionFilter(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      {/* Persistent role="status" live region for filtered result count */}
      <div className="drawer-status-bar">
        <p
          className="drawer-count"
          role="status"
          aria-live="polite"
          data-testid="drawer-result-count"
        >
          {t("drawer.resultCount", { count: filteredSchemes.length })}
        </p>

        {hasActiveFilters ? (
          <button type="button" className="btn btn--secondary" onClick={clearFilters}>
            {t("drawer.clearFilters")}
          </button>
        ) : null}
      </div>

      {/* Tier C listing-only detail sheet when inspected */}
      {selectedListingScheme ? (
        <aside
          className="listing-sheet"
          aria-labelledby="listing-sheet-heading"
          data-testid="listing-only-sheet"
        >
          <div className="listing-sheet__header">
            <div>
              <h2 id="listing-sheet-heading" className="listing-sheet__title">
                {selectedListingScheme.name}
              </h2>
              <p className="hall-page-subtitle">
                {`${LEVEL_LABELS[selectedListingScheme.level]} · ${t("stamp.listingOnly")}`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setSelectedListingScheme(null)}
            >
              {t("cta.close")}
            </button>
          </div>

          <p>
            This stamp is included in the catalogue as a reference listing only. No automated rules are encoded yet; check the official programme page directly.
          </p>

          {selectedListingScheme.listingNotes.length > 0 ? (
            <ul className="listing-sheet__notes">
              {selectedListingScheme.listingNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          ) : null}

          <div className="empty-card__actions">
            {selectedListingScheme.officialUrl ? (
              <a
                href={selectedListingScheme.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--primary"
              >
                Open official page (opens in a new tab)
              </a>
            ) : null}
            {mountedSet.has(selectedListingScheme.id) ? (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => onRemoveScheme(selectedListingScheme.id)}
              >
                {t("album.remove")}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => onMountScheme(selectedListingScheme.id)}
              >
                {t("album.mount")}
              </button>
            )}
          </div>
        </aside>
      ) : null}

      {filteredSchemes.length === 0 ? (
        <div className="empty-card" data-testid="drawer-empty">
          <h2 className="empty-card__title">{t("drawer.empty")}</h2>
          <p className="empty-card__body">
            Try clearing one or more filters to view all 15 shipped stamps.
          </p>
          <button type="button" className="btn btn--primary" onClick={clearFilters}>
            {t("drawer.clearFilters")}
          </button>
        </div>
      ) : (
        <div className="stamp-tray">
          <div className="stamp-grid">
            {filteredSchemes.map((scheme) => {
              const stats = ruleStats[scheme.id];
              const ruleCount = stats?.ruleCount ?? 0;
              const cycle = getCurrentCycle(scheme.id);
              const condition = getStampCondition(cycle, nowIso);
              const conditionLine = getStampConditionLine(scheme, cycle, nowIso);
              const verifiedCount = stats?.verifiedCount ?? 0;
              const listingOnly = scheme.tier === "C" || ruleCount === 0;
              const savedCheck = checks[scheme.id];
              const isMounted = mountedSet.has(scheme.id);
              const outOfDate =
                savedCheck && isCheckOutOfDate ? isCheckOutOfDate(scheme, savedCheck, dossier) : false;
              const sourceChanged = changedSchemeIds.has(scheme.id);
              const schemeStale = maxStaleDays(stats, nowIso.slice(0, 10));

              const postmark = savedCheck
                ? {
                    status: summaryToPostmarkStatus(savedCheck),
                    date: savedCheck.evaluatedOn,
                  }
                : null;

              return (
                <div
                  key={scheme.id}
                  className="stamp-item-wrap"
                  data-testid={`drawer-stamp-${scheme.id}`}
                >
                  <StampCard
                    schemeId={scheme.id}
                    title={scheme.shortName}
                    titleLang={getTitleLang(scheme)}
                    countryText={scheme.stamp.countryText}
                    condition={condition}
                    conditionText={conditionLine}
                    encodedRulesCount={ruleCount}
                    verifiedCount={verifiedCount}
                    listingOnly={listingOnly}
                    palette={scheme.stamp.palette}
                    motif={scheme.stamp.motif}
                    seed={scheme.stamp.seed}
                    postmark={postmark}
                    sourceChanged={sourceChanged}
                    staleDays={schemeStale}
                    outOfDate={outOfDate}
                    onClick={() => {
                      if (listingOnly) {
                        setSelectedListingScheme(scheme);
                      } else if (savedCheck) {
                        onOpenVerdicts(scheme.id);
                      } else {
                        onOpenDeclare(scheme.id);
                      }
                    }}
                  />

                  <div className="stamp-item-actions">
                    {listingOnly ? (
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => setSelectedListingScheme(scheme)}
                      >
                        Listing details
                      </button>
                    ) : savedCheck ? (
                      <>
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => onOpenVerdicts(scheme.id)}
                        >
                          {t("cta.openVerdicts")}
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary"
                          onClick={() => onOpenDeclare(scheme.id)}
                        >
                          Declaration slip
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => onOpenDeclare(scheme.id)}
                      >
                        Check this stamp
                      </button>
                    )}

                    {isMounted ? (
                      <button
                        type="button"
                        className="btn btn--ghost"
                        onClick={() => onRemoveScheme(scheme.id)}
                      >
                        {t("album.remove")}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => onMountScheme(scheme.id)}
                      >
                        {t("album.mount")}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
