"use client";

import Link from "next/link";
import { t } from "@/lib/i18n";
import type { HallQueryState } from "./hall-helpers";

export interface TopBarProps {
  query: HallQueryState;
  docketLine: string;
  verifiedCount: number;
  totalRulesCount: number;
  dataVersion: string;
  shortHash: string;
  sourceChangeSummary?: string;
  motionMode: "full" | "reduced";
  osPrefersReduced: boolean;
  dossierOpen: boolean;
  albumCount: number;
  onNavigate: (next: Partial<HallQueryState>, options?: { replace?: boolean }) => void;
  onToggleMotion: () => void;
  onToggleDossier: () => void;
  onOpenDeleteDialog: () => void;
  onLoadDemoD1: () => void;
  onLoadDemoD2: () => void;
  onClearDossier: () => void;
}

export function TopBar({
  query,
  docketLine,
  verifiedCount,
  totalRulesCount,
  dataVersion,
  shortHash,
  sourceChangeSummary,
  motionMode,
  osPrefersReduced,
  dossierOpen,
  albumCount,
  onNavigate,
  onToggleMotion,
  onToggleDossier,
  onOpenDeleteDialog,
  onLoadDemoD1,
  onLoadDemoD2,
  onClearDossier,
}: TopBarProps) {
  const isListView = query.view === "list";

  return (
    <header className="hall-topbar">
      <div className="hall-topbar__row">
        <div className="hall-topbar__brand-group">
          <Link href="/" className="hall-brand">
            <span>{t("site.name")}</span>
          </Link>

          <nav aria-label="Hall navigation" className="hall-nav">
            <button
              type="button"
              className={
                !isListView && !query.place && !query.station
                  ? "hall-nav__btn hall-nav__btn--active"
                  : "hall-nav__btn"
              }
              aria-current={!isListView && !query.place && !query.station ? "page" : undefined}
              onClick={() =>
                onNavigate({
                  view: "hall",
                  place: undefined,
                  station: undefined,
                  step: undefined,
                  why: undefined,
                })
              }
            >
              {t("nav.hall")}
            </button>

            <button
              type="button"
              className={isListView ? "hall-nav__btn hall-nav__btn--active" : "hall-nav__btn"}
              aria-pressed={isListView}
              onClick={() =>
                onNavigate({
                  view: isListView ? "hall" : "list",
                })
              }
            >
              {t("cta.listView")}
            </button>

            <button
              type="button"
              className={
                query.place === "drawer" ? "hall-nav__btn hall-nav__btn--active" : "hall-nav__btn"
              }
              aria-current={query.place === "drawer" ? "page" : undefined}
              onClick={() =>
                onNavigate({
                  place: "drawer",
                  station: undefined,
                  step: undefined,
                  why: undefined,
                })
              }
            >
              {t("drawer.title")}
            </button>

            <button
              type="button"
              className={
                query.place === "album" ? "hall-nav__btn hall-nav__btn--active" : "hall-nav__btn"
              }
              aria-current={query.place === "album" ? "page" : undefined}
              onClick={() =>
                onNavigate({
                  place: "album",
                  station: undefined,
                  step: undefined,
                  why: undefined,
                })
              }
            >
              {`${t("album.title")} (${albumCount})`}
            </button>

            <button
              type="button"
              className={
                query.station === "telegraphist"
                  ? "hall-nav__btn hall-nav__btn--active"
                  : "hall-nav__btn"
              }
              aria-current={query.station === "telegraphist" ? "page" : undefined}
              onClick={() =>
                onNavigate({
                  place: undefined,
                  station: "telegraphist",
                  step: undefined,
                  why: undefined,
                })
              }
            >
              {t("route.title")}
            </button>

            <button
              type="button"
              className={dossierOpen ? "hall-nav__btn hall-nav__btn--active" : "hall-nav__btn"}
              aria-expanded={dossierOpen}
              aria-controls="dossier-drawer"
              onClick={onToggleDossier}
            >
              Dossier
            </button>

            <Link href="/about" className="hall-nav__link">
              {t("nav.about")}
            </Link>
          </nav>
        </div>

        <div className="hall-topbar__controls">
          <button
            type="button"
            className="hall-nav__btn"
            aria-pressed={motionMode === "reduced"}
            disabled={osPrefersReduced}
            onClick={onToggleMotion}
            data-testid="motion-switch"
          >
            {motionMode === "reduced" || osPrefersReduced
              ? t("docket.motionReduced")
              : t("docket.motionFull")}
          </button>

          <button
            type="button"
            className="hall-nav__btn hall-nav__btn--danger"
            onClick={onOpenDeleteDialog}
            data-testid="delete-data-trigger"
          >
            {t("privacy.deleteMyData")}
          </button>
        </div>
      </div>

      {/* Docket line (NOT a live region per spec §0.7!) & Data freshness */}
      <div className="hall-docket-bar">
        <div className="hall-docket-bar__inner">
          <p className="hall-docket__line" data-testid="docket-line">
            {docketLine}
          </p>
          <p className="hall-docket__freshness" data-testid="data-freshness">
            {`${verifiedCount} of ${totalRulesCount} rules verified by a person · Data ${dataVersion} (${shortHash})`}
          </p>
          {sourceChangeSummary ? (
            <p className="hall-docket__changes" data-testid="source-change-summary">
              {sourceChangeSummary}
            </p>
          ) : null}
        </div>
      </div>

      {/* Always-visible Demo banner with synthetic-data notice & quick Demo D1/D2 loaders */}
      <div className="hall-demo-banner" data-testid="demo-banner">
        <div className="hall-demo-banner__inner">
          <p className="hall-demo-banner__text">{t("banner.demo")}</p>
          <div className="hall-demo-banner__actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onLoadDemoD1}
              data-testid="load-demo-d1"
            >
              Load Demo D1
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onLoadDemoD2}
              data-testid="load-demo-d2"
            >
              Load Demo D2
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={onClearDossier}
              data-testid="clear-dossier-btn"
            >
              Clear dossier
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
