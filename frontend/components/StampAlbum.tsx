"use client";

import type { RefObject } from "react";
import {
  getCurrentCycle,
  getRulesForScheme,
  getSchemeById,
  isRuleHumanVerified,
  isSchemeSourceChanged,
  type AlbumEntry,
  type Dossier,
} from "@/lib/data";
import { isCheckOutOfDate } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { StampCard } from "./StampCard";
import {
  getStampCondition,
  getStampConditionLine,
  getTitleLang,
  summaryToPostmarkStatus,
} from "./hall-helpers";
import { getSchemeMaxStaleDays } from "./hall-helpers-data";

export interface StampAlbumProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  nowIso: string;
  dossier: Dossier;
  album: readonly AlbumEntry[];
  changedSchemeIds?: ReadonlySet<string>;
  onOpenDrawer: () => void;
  onOpenVerdicts: (schemeId: string) => void;
  onOpenPackingList: (schemeId: string) => void;
  onRecheckScheme: (schemeId: string) => void;
  onRemoveScheme: (schemeId: string) => void;
}

/**
 * Step 5 — Stamp Album (/hall?place=album, desain.md S8 & §9.7).
 * Persists mounted stamps in localStorage, displays saved postmark and "Out of date" indicator
 * when dossier changed since check, with Remove + Undo toast support.
 */
export function StampAlbum({
  headingRef,
  nowIso,
  dossier,
  album,
  changedSchemeIds,
  onOpenDrawer,
  onOpenVerdicts,
  onOpenPackingList,
  onRecheckScheme,
  onRemoveScheme,
}: StampAlbumProps) {
  return (
    <section aria-labelledby="stamp-album-heading" data-testid="stamp-album">
      <div className="hall-page-header">
        <div>
          <h1
            id="stamp-album-heading"
            ref={headingRef}
            tabIndex={-1}
            className="hall-page-title"
          >
            {t("album.title")}
          </h1>
          <p className="hall-page-subtitle">
            Stamps you have mounted on this device. Each stamp keeps the postmark from its saved check.
          </p>
        </div>

        <div className="hall-page-actions">
          <button type="button" className="btn btn--secondary" onClick={onOpenDrawer}>
            {t("cta.openStampDrawer")}
          </button>
        </div>
      </div>

      {album.length === 0 ? (
        <div className="empty-card" data-testid="album-empty">
          <h2 className="empty-card__title">Your album is empty.</h2>
          <p className="empty-card__body">{t("album.empty")}</p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={onOpenDrawer}>
              {t("cta.openStampDrawer")}
            </button>
          </div>
        </div>
      ) : (
        <div className="stamp-tray">
          <div className="stamp-grid">
            {album.map((entry) => {
              const scheme = getSchemeById(entry.schemeId);
              if (!scheme) return null;
              const rules = getRulesForScheme(scheme.id);
              const cycle = getCurrentCycle(scheme.id);
              const condition = getStampCondition(cycle, nowIso);
              const conditionLine = getStampConditionLine(scheme, cycle, nowIso);
              const verifiedCount = rules.filter((r) => isRuleHumanVerified(r)).length;
              const listingOnly = scheme.tier === "C" || rules.length === 0;
              const outOfDate = isCheckOutOfDate(entry.check, scheme, rules, dossier);
              const sourceChanged = changedSchemeIds
                ? changedSchemeIds.has(scheme.id)
                : isSchemeSourceChanged(scheme.id);
              const schemeStale = getSchemeMaxStaleDays(rules, nowIso.slice(0, 10));

              return (
                <div
                  key={entry.schemeId}
                  className="stamp-item-wrap"
                  data-testid={`album-entry-${entry.schemeId}`}
                >
                  <StampCard
                    schemeId={scheme.id}
                    title={scheme.shortName}
                    titleLang={getTitleLang(scheme)}
                    countryText={scheme.stamp.countryText}
                    condition={condition}
                    conditionText={conditionLine}
                    encodedRulesCount={rules.length}
                    verifiedCount={verifiedCount}
                    listingOnly={listingOnly}
                    palette={scheme.stamp.palette}
                    motif={scheme.stamp.motif}
                    seed={scheme.stamp.seed}
                    postmark={{
                      status: summaryToPostmarkStatus(entry.check),
                      date: entry.checkedOn,
                    }}
                    sourceChanged={sourceChanged}
                    staleDays={schemeStale}
                    outOfDate={outOfDate}
                    onClick={() => onOpenVerdicts(scheme.id)}
                  />

                  <p className="slip-question__hint">
                    {outOfDate
                      ? `${t("banner.outOfDate")} · ${t("album.checkedOn", { date: entry.checkedOn })}`
                      : t("album.checkedOn", { date: entry.checkedOn })}
                  </p>

                  <div className="stamp-item-actions">
                    {!listingOnly ? (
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
                          onClick={() => onOpenPackingList(scheme.id)}
                        >
                          {t("cta.openPackingList")}
                        </button>
                      </>
                    ) : null}

                    {outOfDate && !listingOnly ? (
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={() => onRecheckScheme(scheme.id)}
                      >
                        {t("verdict.sendToInspector")}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      className="btn btn--ghost"
                      onClick={() => onRemoveScheme(scheme.id)}
                    >
                      {t("album.remove")}
                    </button>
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
