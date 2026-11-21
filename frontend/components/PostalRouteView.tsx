"use client";

import { useMemo, useState, type RefObject } from "react";
import {
  getCurrentCycle,
  getRulesForScheme,
  getSchemeById,
  type AlbumEntry,
  type CheckResult,
  type Dossier,
  type RouteStop,
} from "@/lib/data";
import { isCheckOutOfDate } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { buildPackingList, buildPostalRoute, type RouteEntryInput } from "@/lib/plan";

export interface PostalRouteViewProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  nowIso: string;
  dossier: Dossier;
  checks: Record<string, CheckResult>;
  album: readonly AlbumEntry[];
  chosenRouteActions: Record<string, string[]>;
  doneStopIds: readonly string[];
  onOpenDrawer: () => void;
  onOpenAlbum: () => void;
  onOpenPackingList: (schemeId: string) => void;
  onToggleDoneStop: (stopId: string) => void;
  onMoveActionStop: (actionId: string, estimateDays: number | null) => void;
  onDeleteActionStop: (schemeId: string, actionId: string, label: string) => void;
}

function stopStateText(stop: RouteStop): string {
  if (stop.state === "done") return t("route.state.done");
  if (stop.state === "overdue") return t("route.state.overdue");
  if (stop.state === "upcoming") return t("route.state.upcoming");
  if (stop.state === "reference") return t("route.state.reference");
  return t("route.dateNotSet");
}

function stopCardClass(stop: RouteStop): string {
  const parts = ["route-stop"];
  if (stop.state === "done") parts.push("route-stop--done");
  else if (stop.state === "overdue") parts.push("route-stop--overdue");
  else if (stop.state === "reference") parts.push("route-stop--reference");
  else if (stop.dashed) parts.push("route-stop--dashed");
  return parts.join(" ");
}

/**
 * Step 4 — Postal Route (/hall?station=telegraphist, desain.md S7 & §9.4).
 * Semantic ordered list <ol> with decorative SVG route track, dated stops,
 * dashed "Last cycle (reference)" stops, undated stops, and keyboard-operable
 * Move / Mark done / Delete stop controls (with Undo toast on Delete).
 */
export function PostalRouteView({
  headingRef,
  nowIso,
  dossier,
  checks,
  album,
  chosenRouteActions,
  doneStopIds,
  onOpenDrawer,
  onOpenAlbum,
  onOpenPackingList,
  onToggleDoneStop,
  onMoveActionStop,
  onDeleteActionStop,
}: PostalRouteViewProps) {
  const [movingStopId, setMovingStopId] = useState<string | null>(null);
  const [moveDraftDays, setMoveDraftDays] = useState<string>("");

  const routeSchemeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const a of album) ids.add(a.schemeId);
    for (const k of Object.keys(checks)) ids.add(k);
    for (const k of Object.keys(chosenRouteActions)) {
      if ((chosenRouteActions[k]?.length ?? 0) > 0) ids.add(k);
    }
    return [...ids];
  }, [album, checks, chosenRouteActions]);

  const outOfDateByScheme = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const id of routeSchemeIds) {
      const scheme = getSchemeById(id);
      const check = checks[id];
      if (scheme && check) {
        map.set(id, isCheckOutOfDate(check, scheme, getRulesForScheme(id), dossier));
      }
    }
    return map;
  }, [routeSchemeIds, checks, dossier]);

  const route = useMemo(() => {
    const entries: RouteEntryInput[] = [];
    for (const id of routeSchemeIds) {
      const scheme = getSchemeById(id);
      const cycle = getCurrentCycle(id);
      if (!scheme || !cycle) continue;
      const check = checks[id];
      const rules = getRulesForScheme(id);
      const packingItems = check ? buildPackingList(check, scheme, rules, dossier).items : [];
      entries.push({
        scheme,
        cycle,
        packingItems,
        chosenActionIds: chosenRouteActions[id] ?? [],
      });
    }
    return buildPostalRoute({
      entries,
      dossier,
      doneStopIds,
      nowIso,
    });
  }, [routeSchemeIds, checks, dossier, chosenRouteActions, doneStopIds, nowIso]);

  function openMoveEditor(stop: RouteStop) {
    setMovingStopId(stop.id);
    setMoveDraftDays(stop.estimateDays !== null && stop.estimateDays !== undefined ? String(stop.estimateDays) : "");
  }

  function saveMoveEditor(actionId: string) {
    const raw = moveDraftDays.trim();
    if (raw === "") {
      onMoveActionStop(actionId, null);
    } else {
      const parsed = Number.parseInt(raw, 10);
      if (!Number.isNaN(parsed) && parsed >= 0) {
        onMoveActionStop(actionId, parsed);
      }
    }
    setMovingStopId(null);
  }

  function renderStopItem(stop: RouteStop) {
    const isAction = stop.kind === "action" && Boolean(stop.actionId);
    const isDone = stop.state === "done";
    const isMoving = movingStopId === stop.id;
    const isOutOfDate = isAction && Boolean(outOfDateByScheme.get(stop.schemeId));

    return (
      <li key={stop.id} className={stopCardClass(stop)} data-testid={`route-stop-${stop.id}`}>
        <div className="route-stop__date-col">
          <p className="route-stop__date">
            {stop.date
              ? stop.endDate
                ? `${stop.date} to ${stop.endDate}`
                : stop.date
              : stop.state === "reference"
                ? "Last cycle"
                : t("route.dateNotSet")}
          </p>
          <span className="route-stop__state">{stopStateText(stop)}</span>
        </div>

        <div className="route-stop__body">
          <p className="route-stop__label">{stop.label}</p>
          {stop.estimateNote ? (
            <p className="route-stop__note">
              {`${stop.estimateNote}${stop.estimateDays !== null && stop.estimateDays !== undefined ? ` (${stop.estimateDays} days before close)` : ""}`}
            </p>
          ) : null}
          {isAction && stop.checkedOn ? (
            <p className="route-stop__note">
              {isOutOfDate
                ? t("banner.builtFromCheckOutOfDate", { date: stop.checkedOn })
                : t("banner.builtFromCheck", { date: stop.checkedOn })}
            </p>
          ) : null}
        </div>

        <div className="route-stop__actions">
          {stop.state !== "reference" ? (
            <button
              type="button"
              className="btn btn--secondary"
              aria-pressed={isDone}
              onClick={() => onToggleDoneStop(stop.id)}
              data-testid={`stop-done-${stop.id}`}
            >
              {isDone ? "Undo done" : t("route.markDone")}
            </button>
          ) : null}

          {isAction && stop.actionId ? (
            <>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => openMoveEditor(stop)}
                data-testid={`stop-move-${stop.id}`}
              >
                Move
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => onDeleteActionStop(stop.schemeId, stop.actionId!, stop.label)}
                data-testid={`stop-delete-${stop.id}`}
              >
                {t("route.deleteStop")}
              </button>
            </>
          ) : null}
        </div>

        {isMoving && stop.actionId ? (
          <div className="route-move-form">
            <div className="slip-field">
              <label htmlFor={`move-days-${stop.id}`} className="slip-label">
                Days before application close (blank = Date not set)
              </label>
              <input
                id={`move-days-${stop.id}`}
                type="number"
                min={0}
                max={730}
                className="slip-input"
                value={moveDraftDays}
                onChange={(e) => setMoveDraftDays(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => saveMoveEditor(stop.actionId!)}
            >
              Save date
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setMovingStopId(null)}
            >
              Cancel
            </button>
          </div>
        ) : null}
      </li>
    );
  }

  return (
    <section
      className="route-board"
      aria-labelledby="postal-route-heading"
      data-testid="postal-route-view"
    >
      <div className="hall-page-header">
        <div>
          <h1
            id="postal-route-heading"
            ref={headingRef}
            tabIndex={-1}
            className="hall-page-title"
          >
            {t("route.title")}
          </h1>
          <p className="hall-page-subtitle">
            {`Ordered stops from cycle dates and your chosen Packing list actions (as of ${route.asOfDate}).`}
          </p>
        </div>

        <div className="hall-page-actions">
          {routeSchemeIds[0] ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => onOpenPackingList(routeSchemeIds[0])}
            >
              {t("cta.openPackingList")}
            </button>
          ) : null}
          <button type="button" className="btn btn--secondary" onClick={onOpenAlbum}>
            {t("cta.openAlbum")}
          </button>
        </div>
      </div>

      {/* Decorative SVG dashed route track (always backed by semantic <ol> lists below) */}
      <svg
        className="route-track-svg"
        viewBox="0 0 800 28"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line
          x1="12"
          y1="14"
          x2="788"
          y2="14"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="8 6"
        />
        <circle cx="12" cy="14" r="5" fill="currentColor" />
        <circle cx="400" cy="14" r="4" fill="currentColor" />
        <circle cx="788" cy="14" r="5" fill="currentColor" />
      </svg>

      {route.allStops.length === 0 ? (
        <div className="empty-card" data-testid="route-empty">
          <h2 className="empty-card__title">Your route has no stops.</h2>
          <p className="empty-card__body">{t("route.empty")}</p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={onOpenDrawer}>
              {t("cta.openStampDrawer")}
            </button>
            <button type="button" className="btn btn--secondary" onClick={onOpenAlbum}>
              {t("cta.openAlbum")}
            </button>
          </div>
        </div>
      ) : (
        <>
          {!route.hasUpcomingDates ? (
            <div className="cycle-banner cycle-banner--dashed" role="status">
              <p className="cycle-banner__title">{t("route.emptyUnconfirmed")}</p>
            </div>
          ) : null}

          {route.datedStops.length > 0 ? (
            <section className="route-section" aria-labelledby="route-dated-heading">
              <h2 id="route-dated-heading" className="route-section__title">
                Dated stops
              </h2>
              <ol className="route-list">{route.datedStops.map(renderStopItem)}</ol>
            </section>
          ) : null}

          {route.referenceStops.length > 0 ? (
            <section className="route-section" aria-labelledby="route-reference-heading">
              <h2 id="route-reference-heading" className="route-section__title">
                Last cycle (reference)
              </h2>
              <ol className="route-list">{route.referenceStops.map(renderStopItem)}</ol>
            </section>
          ) : null}

          {route.undatedStops.length > 0 ? (
            <section className="route-section" aria-labelledby="route-undated-heading">
              <h2 id="route-undated-heading" className="route-section__title">
                Undated stops
              </h2>
              <ol className="route-list">{route.undatedStops.map(renderStopItem)}</ol>
            </section>
          ) : null}
        </>
      )}
    </section>
  );
}
