"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LIVING_COSTS,
  REGION_ZOOM_PRESETS,
  formatMoney,
  getLivingCostByScheme,
  localizeCountryName,
  projectEquirectangular,
  type DisplayCurrency,
  type LivingCostRegion,
  type ScholarshipLivingCost,
} from "@/lib/living-costs";
import {
  WORLD_BORDERS_SVG_PATH,
  WORLD_LAND_SVG_PATH,
} from "@/lib/world-coastlines";
import { layoutPins, type PinRect } from "../lib/pin-layout";
import "../styles/map-explorer.css";

export interface ScholarshipWorldMapProps {
  selectedSchemeId: string;
  compareSchemeIds?: readonly string[];
  onSelectScheme?: (schemeId: string) => void;
  onToggleCompare?: (schemeId: string) => void;
  lang: "en" | "id";
  compact?: boolean;
  /** Suppress the bottom summary card when an external dossier rail is shown. */
  hideBottomInfoCard?: boolean;
  /** Optional subset of schemeIds to render as pins (defaults to all 15 shipped schemes). */
  visibleSchemeIds?: readonly string[];
  /** Optional external display currency for the selected-pin info card. */
  currency?: DisplayCurrency;
  /** Optional external active region sync. */
  activeRegion?: "all" | LivingCostRegion;
  onRegionChange?: (region: "all" | LivingCostRegion) => void;
}

const GRATICULE_LATS = [-60, -30, 0, 30, 60] as const;
const TROPIC_LATS = [-23.5, 23.5] as const;
const GRATICULE_LONS = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150] as const;

const MIN_VIEWBOX_W = 160;
const MAX_VIEWBOX_W = 1000;

/** Indonesia origin beacon (Jakarta / Bandung) for scholarship flight trajectories. */
const ORIGIN_COORDS = projectEquirectangular(-6.92, 107.62);

/** Tap target edge (px) plus a 2px gutter, so neighbouring pins never share a pixel. */
const PIN_TAP_PX = 44;
const PIN_SPACING_PX = PIN_TAP_PX + 2;
/** A pin pushed further than this from its city gets a leader line back to it. */
const LEADER_MIN_PX = 6;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.getAttribute("data-motion") === "reduced"
  );
}

interface ViewBoxState {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

function clampViewBox(next: ViewBoxState, aspect = 2): ViewBoxState {
  const safeAspect = Number.isFinite(aspect) && aspect > 0.4 ? aspect : 2;
  const w = Math.max(MIN_VIEWBOX_W, Math.min(MAX_VIEWBOX_W, next.w));
  const h = w / safeAspect;
  const x = Math.max(0, Math.min(1000 - w, next.x));
  const y =
    h >= 500
      ? (500 - h) / 2
      : Math.max(0, Math.min(500 - h, next.y));
  return { x, y, w, h };
}

function presetToViewBox(regionId: "all" | LivingCostRegion, aspect = 2): ViewBoxState {
  const preset =
    REGION_ZOOM_PRESETS.find((item) => item.id === regionId) ?? REGION_ZOOM_PRESETS[0];
  const safeAspect = Number.isFinite(aspect) && aspect > 0.4 ? aspect : 2;
  const cx = preset.vbX + preset.vbW / 2;
  const cy = preset.vbY + preset.vbH / 2;
  const w = Math.max(MIN_VIEWBOX_W, Math.min(MAX_VIEWBOX_W, preset.vbW));
  const h = w / safeAspect;
  return clampViewBox(
    {
      x: cx - w / 2,
      y: cy - h / 2,
      w,
      h,
    },
    safeAspect,
  );
}

function buildFlightArcPath(dx: number, dy: number): string | null {
  const ox = ORIGIN_COORDS.x;
  const oy = ORIGIN_COORDS.y;
  const vx = dx - ox;
  const vy = dy - oy;
  const chordLen = Math.hypot(vx, vy);
  if (chordLen < 4) return null;

  const lift = Math.min(95, chordLen * 0.28);
  let nx = -vy / chordLen;
  if (vx > 0 && vy < 0) {
    nx = -nx;
  }
  const mx = (ox + dx) / 2 + nx * lift * 0.22;
  const my = Math.max(12, (oy + dy) / 2 - lift);
  return `M ${ox.toFixed(2)},${oy.toFixed(2)} Q ${mx.toFixed(2)},${my.toFixed(2)} ${dx.toFixed(2)},${dy.toFixed(2)}`;
}

function formatLatLabel(lat: number): string {
  if (lat === 0) return "0°";
  return `${Math.abs(lat)}°${lat > 0 ? "N" : "S"}`;
}

function formatLonLabel(lon: number): string {
  if (lon === 0) return "0°";
  return `${Math.abs(lon)}°${lon > 0 ? "E" : "W"}`;
}

export function ScholarshipWorldMap({
  selectedSchemeId,
  compareSchemeIds = [],
  onSelectScheme,
  onToggleCompare,
  lang,
  compact = false,
  hideBottomInfoCard = false,
  visibleSchemeIds,
  currency,
  activeRegion: controlledRegion,
  onRegionChange,
}: ScholarshipWorldMapProps) {
  const isId = lang === "id";
  const displayCurrency: DisplayCurrency = currency ?? (isId ? "IDR" : "USD");

  const selectedEntry = useMemo(
    () => getLivingCostByScheme(selectedSchemeId) ?? LIVING_COSTS[0],
    [selectedSchemeId],
  );

  const [internalRegion, setInternalRegion] = useState<"all" | LivingCostRegion>(() =>
    compact ? selectedEntry.region : "all",
  );
  const currentRegion = controlledRegion ?? internalRegion;
  const [presetNonce, setPresetNonce] = useState(0);

  const initialAspect = compact ? 2 : 1.6;
  const stageAspectRef = useRef<number>(initialAspect);

  const [viewBox, setViewBox] = useState<ViewBoxState>(() =>
    presetToViewBox(currentRegion, initialAspect),
  );
  const viewBoxRef = useRef<ViewBoxState>(viewBox);
  useEffect(() => {
    viewBoxRef.current = viewBox;
  }, [viewBox]);

  const animRafRef = useRef<number>(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startVb: ViewBoxState;
    hasMoved: boolean;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [overlayRects, setOverlayRects] = useState<readonly PinRect[]>([]);

  const cancelAnimation = useCallback(() => {
    if (animRafRef.current) {
      window.cancelAnimationFrame(animRafRef.current);
      animRafRef.current = 0;
    }
  }, []);

  // Dynamically sync SVG viewBox aspect ratio to stageRef dimensions so HTML pins never drift
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    // Floating chips, legend and zoom buttons sit over the stage; pins keep clear of them.
    const measureOverlays = () => {
      const stageRect = el.getBoundingClientRect();
      const rects: PinRect[] = [];
      el.querySelectorAll<HTMLElement>("[data-pin-obstacle]").forEach((node) => {
        const r = node.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        rects.push({
          left: r.left - stageRect.left,
          top: r.top - stageRect.top,
          right: r.right - stageRect.left,
          bottom: r.bottom - stageRect.top,
        });
      });
      setOverlayRects(rects);
    };

    const syncAspect = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      setStageSize((prev) =>
        Math.abs(prev.w - width) < 0.5 && Math.abs(prev.h - height) < 0.5
          ? prev
          : { w: width, h: height },
      );
      measureOverlays();
      const nextAspect = width / height;
      if (Math.abs(nextAspect - stageAspectRef.current) < 0.005) return;
      stageAspectRef.current = nextAspect;
      setViewBox((prev) => clampViewBox(prev, nextAspect));
    };

    const rect = el.getBoundingClientRect();
    syncAspect(rect.width, rect.height);

    if (typeof ResizeObserver === "undefined") return;
    // Also fires when an overlay control resizes (e.g. chips wrap), so always read the stage itself.
    const observer = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      syncAspect(box.width, box.height);
    });
    observer.observe(el);
    el.querySelectorAll<HTMLElement>("[data-pin-obstacle]").forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [compact, lang]);

  const animateToViewBox = useCallback(
    (rawTarget: ViewBoxState) => {
      cancelAnimation();
      const target = clampViewBox(rawTarget, stageAspectRef.current);
      const start = viewBoxRef.current;
      if (
        Math.abs(start.x - target.x) < 0.2 &&
        Math.abs(start.y - target.y) < 0.2 &&
        Math.abs(start.w - target.w) < 0.2 &&
        Math.abs(start.h - target.h) < 0.2
      ) {
        setViewBox(target);
        return;
      }

      if (prefersReducedMotion()) {
        setViewBox(target);
        return;
      }

      const duration = 220;
      const startedAt = performance.now();

      const step = (now: number) => {
        const elapsed = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - Math.pow(1 - elapsed, 3);
        setViewBox({
          x: start.x + (target.x - start.x) * eased,
          y: start.y + (target.y - start.y) * eased,
          w: start.w + (target.w - start.w) * eased,
          h: start.h + (target.h - start.h) * eased,
        });
        if (elapsed < 1) {
          animRafRef.current = window.requestAnimationFrame(step);
        } else {
          animRafRef.current = 0;
        }
      };

      animRafRef.current = window.requestAnimationFrame(step);
    },
    [cancelAnimation],
  );

  useEffect(() => {
    animateToViewBox(presetToViewBox(currentRegion, stageAspectRef.current));
    return cancelAnimation;
  }, [currentRegion, presetNonce, animateToViewBox, cancelAnimation]);

  const handleRegionSelect = (next: "all" | LivingCostRegion) => {
    if (onRegionChange) {
      onRegionChange(next);
    } else {
      setInternalRegion(next);
    }
    setPresetNonce((n) => n + 1);
  };

  const handleZoomStep = (factor: number) => {
    const cur = viewBoxRef.current;
    const aspect = stageAspectRef.current;
    const nextW = Math.max(MIN_VIEWBOX_W, Math.min(MAX_VIEWBOX_W, cur.w * factor));
    const nextH = nextW / aspect;
    const cx = cur.x + cur.w / 2;
    const cy = cur.y + cur.h / 2;
    animateToViewBox({
      x: cx - nextW / 2,
      y: cy - nextH / 2,
      w: nextW,
      h: nextH,
    });
  };

  const handleZoomReset = () => {
    if (currentRegion !== "all") {
      handleRegionSelect("all");
    } else {
      animateToViewBox(presetToViewBox("all", stageAspectRef.current));
    }
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("button")) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    cancelAnimation();
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startVb: viewBoxRef.current,
      hasMoved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer events in tests
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const dxPx = e.clientX - drag.startX;
    const dyPx = e.clientY - drag.startY;
    if (!drag.hasMoved && Math.hypot(dxPx, dyPx) < 3) return;
    drag.hasMoved = true;
    setIsDragging(true);

    const dxVb = (dxPx / rect.width) * drag.startVb.w;
    const dyVb = (dyPx / rect.height) * drag.startVb.h;
    setViewBox(
      clampViewBox(
        {
          x: drag.startVb.x - dxVb,
          y: drag.startVb.y - dyVb,
          w: drag.startVb.w,
          h: drag.startVb.h,
        },
        stageAspectRef.current,
      ),
    );
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore synthetic pointer events
    }
  };

  const visibleEntries = useMemo<readonly ScholarshipLivingCost[]>(() => {
    if (!visibleSchemeIds) return LIVING_COSTS;
    const allowed = new Set(visibleSchemeIds);
    return LIVING_COSTS.filter((item) => allowed.has(item.schemeId));
  }, [visibleSchemeIds]);

  const compareSet = useMemo(() => new Set(compareSchemeIds), [compareSchemeIds]);
  const isSelectedCompared = compareSet.has(selectedEntry.schemeId);

  const isZoomedIn = viewBox.w <= 560;
  const canZoomIn = viewBox.w > MIN_VIEWBOX_W + 2;
  const canZoomOut = viewBox.w < MAX_VIEWBOX_W - 2;

  const tierGlyph = (entry: ScholarshipLivingCost) =>
    entry.netMonthlyUsd >= 0 ? "●" : "◐";

  const tierLabel = (entry: ScholarshipLivingCost) => {
    if (entry.balanceTier === "surplus") return "Surplus";
    if (entry.balanceTier === "tight") return isId ? "Ketat" : "Tight";
    return isId ? "Selisih" : "Gap";
  };

  const selectedCountryDisplay = localizeCountryName(selectedEntry.country, lang);

  // Build flight trajectories sorted by priority: ghost -> compared -> selected
  const flightArcs = useMemo(() => {
    const ghost: { id: string; d: string }[] = [];
    const compared: { id: string; d: string }[] = [];
    let selectedArc: { id: string; d: string } | null = null;

    for (const entry of visibleEntries) {
      const projected = projectEquirectangular(entry.lat, entry.lon);
      const d = buildFlightArcPath(projected.x, projected.y);
      if (!d) continue;

      if (entry.schemeId === selectedEntry.schemeId) {
        selectedArc = { id: entry.schemeId, d };
      } else if (compareSet.has(entry.schemeId)) {
        compared.push({ id: entry.schemeId, d });
      } else {
        ghost.push({ id: entry.schemeId, d });
      }
    }
    return { ghost, compared, selectedArc };
  }, [visibleEntries, selectedEntry.schemeId, compareSet]);

  // Pins in screen pixels: true city anchor, then a collision-free spot for the tap target.
  const pinPlacements = useMemo(() => {
    const anchors: { id: string; x: number; y: number }[] = [];
    for (const entry of visibleEntries) {
      const projected = projectEquirectangular(entry.lat, entry.lon);
      const leftPct = ((projected.x - viewBox.x) / viewBox.w) * 100;
      const topPct = ((projected.y - viewBox.y) / viewBox.h) * 100;
      if (leftPct < -6 || leftPct > 106 || topPct < -6 || topPct > 106) continue;
      anchors.push({
        id: entry.schemeId,
        x: (leftPct / 100) * stageSize.w,
        y: (topPct / 100) * stageSize.h,
      });
    }
    const spots = layoutPins(anchors, stageSize, PIN_SPACING_PX, overlayRects);
    return new Map(
      anchors.map((a) => {
        const spot = spots.get(a.id) ?? a;
        return [a.id, { anchorX: a.x, anchorY: a.y, x: spot.x, y: spot.y }] as const;
      }),
    );
  }, [visibleEntries, viewBox, stageSize, overlayRects]);

  const pinPct = (px: number, total: number) => (total > 0 ? (px / total) * 100 : 0);

  return (
    <section
      className={`swm-card${compact ? " swm-card--compact" : ""}`}
      aria-label={isId ? "Peta destinasi beasiswa" : "Scholarship destination map"}
      data-testid="scholarship-world-map"
    >
      {/* Compact mode (AgentDetailView) preserves outer toolbar */}
      {compact && (
        <div className="swm-toolbar">
          <div
            className="swm-zoom-bar"
            role="group"
            aria-label={isId ? "Fokus wilayah peta" : "Map region zoom"}
          >
            {REGION_ZOOM_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="map-pill-btn"
                aria-pressed={currentRegion === preset.id}
                onClick={() => handleRegionSelect(preset.id)}
                data-testid={`map-zoom-${preset.id}`}
              >
                {preset.label[lang]}
              </button>
            ))}
          </div>

          <div className="swm-legend" aria-hidden="true">
            <span className="swm-legend__item">
              <span className="swm-dot swm-dot--selected" />
              {isId ? "Dipilih" : "Selected"}
            </span>
            <span className="swm-legend__item">
              <span className="swm-dot swm-dot--compare" />
              {isId ? "Dibandingkan" : "Compared"}
            </span>
            <span className="swm-legend__item">
              <span className="swm-dot swm-dot--surplus" />
              Surplus
            </span>
            <span className="swm-legend__item">
              <span className="swm-dot swm-dot--tight" />
              {isId ? "Ketat / Selisih" : "Tight / Gap"}
            </span>
          </div>
        </div>
      )}

      <div
        ref={stageRef}
        className={`swm-stage${isDragging ? " is-dragging" : ""}`}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerEnd}
        onPointerCancel={handleStagePointerEnd}
      >
        <svg
          className="swm-svg"
          viewBox={`${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.w.toFixed(2)} ${viewBox.h.toFixed(2)}`}
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label={
            isId
              ? "Peta dunia kartografis berisi garis pantai Natural Earth, jalur penerbangan dari Indonesia, dan lokasi kota tujuan beasiswa"
              : "Cartographic world map with Natural Earth coastlines, flight trajectories from Indonesia, and scholarship host cities"
          }
        >
          <rect x="0" y="0" width="1000" height="500" className="swm-world-bounds" />

          {GRATICULE_LATS.map((lat) => {
            const y = ((90 - lat) / 180) * 500;
            return (
              <line
                key={`lat-${lat}`}
                x1="0"
                y1={y}
                x2="1000"
                y2={y}
                className={lat === 0 ? "swm-equator" : "swm-graticule"}
              />
            );
          })}

          {TROPIC_LATS.map((lat) => {
            const y = ((90 - lat) / 180) * 500;
            return (
              <line
                key={`tropic-${lat}`}
                x1="0"
                y1={y}
                x2="1000"
                y2={y}
                className="swm-tropic"
              />
            );
          })}

          {GRATICULE_LONS.map((lon) => {
            const x = ((lon + 180) / 360) * 1000;
            return (
              <line
                key={`lon-${lon}`}
                x1={x}
                y1="0"
                x2={x}
                y2="500"
                className="swm-graticule"
              />
            );
          })}

          <path className="swm-land" d={WORLD_LAND_SVG_PATH} />
          <path className="swm-borders" d={WORLD_BORDERS_SVG_PATH} />

          {/* Glowing Flight-Arc Trajectories from Indonesia */}
          <g className="swm-arcs" aria-hidden="true">
            {flightArcs.ghost.map((arc) => (
              <path
                key={`arc-ghost-${arc.id}`}
                d={arc.d}
                className="swm-arc swm-arc--ghost"
              />
            ))}
            {flightArcs.compared.map((arc) => (
              <path
                key={`arc-cmp-${arc.id}`}
                d={arc.d}
                className="swm-arc swm-arc--compared"
              />
            ))}
            {flightArcs.selectedArc && (
              <>
                <path
                  d={flightArcs.selectedArc.d}
                  className="swm-arc swm-arc--selected-glow"
                />
                <path
                  d={flightArcs.selectedArc.d}
                  className="swm-arc swm-arc--selected"
                />
              </>
            )}

            <circle
              cx={ORIGIN_COORDS.x}
              cy={ORIGIN_COORDS.y}
              r="5.5"
              className="swm-origin-ring"
            />
            <circle
              cx={ORIGIN_COORDS.x}
              cy={ORIGIN_COORDS.y}
              r="2.6"
              className="swm-origin-core"
            />
            <text
              x={ORIGIN_COORDS.x + 6}
              y={ORIGIN_COORDS.y + 3}
              className="swm-origin-label"
            >
              ID
            </text>
          </g>

          {/* Subtle cartographic degree edge ticks */}
          {([-60, -30, 0, 30, 60] as const).map((lat) => {
            const y = ((90 - lat) / 180) * 500;
            return (
              <text
                key={`lat-lbl-${lat}`}
                x={viewBox.x + viewBox.w * 0.008}
                y={y - 3}
                className="swm-grat-label"
              >
                {formatLatLabel(lat)}
              </text>
            );
          })}
          {([-120, -60, 0, 60, 120] as const).map((lon) => {
            const x = ((lon + 180) / 360) * 1000;
            return (
              <text
                key={`lon-lbl-${lon}`}
                x={x + 4}
                y={Math.min(494, viewBox.y + viewBox.h * 0.985)}
                className="swm-grat-label"
              >
                {formatLonLabel(lon)}
              </text>
            );
          })}
        </svg>

        <div className="swm-pin-layer">
          {stageSize.w > 0 && (
            <svg
              className="swm-leaders"
              width={stageSize.w}
              height={stageSize.h}
              viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
              aria-hidden="true"
            >
              {[...pinPlacements].map(([id, p]) =>
                Math.hypot(p.x - p.anchorX, p.y - p.anchorY) < LEADER_MIN_PX ? null : (
                  <g key={`leader-${id}`}>
                    <line x1={p.anchorX} y1={p.anchorY} x2={p.x} y2={p.y} className="swm-leader" />
                    <circle cx={p.anchorX} cy={p.anchorY} r="2" className="swm-leader-anchor" />
                  </g>
                ),
              )}
            </svg>
          )}
          {visibleEntries.map((entry) => {
            const placement = pinPlacements.get(entry.schemeId);
            if (!placement) return null;
            const leftPct = pinPct(placement.x, stageSize.w);
            const topPct = pinPct(placement.y, stageSize.h);

            const isSelected = entry.schemeId === selectedEntry.schemeId;
            const isCompared = compareSet.has(entry.schemeId) && !isSelected;
            const netFormatted = formatMoney(entry.netMonthlyUsd, displayCurrency, {
              signed: true,
            });
            const countryDisplay = localizeCountryName(entry.country, lang);
            const tooltipText = `${entry.city}, ${countryDisplay} · ${entry.shortName} (${netFormatted})`;

            return (
              <button
                key={entry.schemeId}
                type="button"
                className={`swm-pin${isSelected ? " is-selected" : ""}${isCompared ? " is-compared" : ""}${isZoomedIn ? " is-zoom-labeled" : ""}`}
                data-tier={entry.balanceTier}
                data-testid={`map-pin-${entry.schemeId}`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                title={tooltipText}
                aria-pressed={isSelected}
                aria-label={`${entry.city}, ${countryDisplay}: ${entry.shortName} (${tierLabel(entry)} ${netFormatted})`}
                onClick={() => onSelectScheme?.(entry.schemeId)}
              >
                <span className="swm-pin__marker" aria-hidden="true" />
                <span className="swm-pin__label" aria-hidden="true">
                  {entry.city}
                </span>
              </button>
            );
          })}
        </div>

        {/* Floating Integrated Controls inside .swm-stage on /map (!compact) */}
        {!compact && (
          <>
            <div
              className="swm-floating-regions" data-pin-obstacle=""
              role="group"
              aria-label={isId ? "Fokus wilayah peta" : "Map region zoom"}
            >
              {REGION_ZOOM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className="swm-floating-chip"
                  aria-pressed={currentRegion === preset.id}
                  onClick={() => handleRegionSelect(preset.id)}
                  data-testid={`map-zoom-${preset.id}`}
                >
                  {preset.label[lang]}
                </button>
              ))}
            </div>

            <div className="swm-floating-legend" data-pin-obstacle="" aria-hidden="true">
              <span className="swm-legend__item">
                <span className="swm-dot swm-dot--surplus" />
                Surplus
              </span>
              <span className="swm-legend__item">
                <span className="swm-dot swm-dot--tight" />
                {isId ? "Ketat / Selisih" : "Tight / Gap"}
              </span>
              <span className="swm-legend__item">
                <span className="swm-dot swm-dot--selected" />
                {isId ? "Dipilih" : "Selected"}
              </span>
              <span className="swm-legend__item">
                <span className="swm-dot swm-dot--compare" />
                {isId ? "Dibandingkan" : "Compared"}
              </span>
            </div>
          </>
        )}

        <div
          className="swm-zoom-controls" data-pin-obstacle=""
          role="group"
          aria-label={isId ? "Kontrol perbesaran peta" : "Map zoom controls"}
        >
          <button
            type="button"
            className="swm-zoom-btn"
            onClick={() => handleZoomStep(0.72)}
            disabled={!canZoomIn}
            aria-label={isId ? "Perbesar peta" : "Zoom in"}
            title={isId ? "Perbesar" : "Zoom in"}
            data-testid="map-zoom-in"
          >
            +
          </button>
          <button
            type="button"
            className="swm-zoom-btn"
            onClick={() => handleZoomStep(1 / 0.72)}
            disabled={!canZoomOut}
            aria-label={isId ? "Perkecil peta" : "Zoom out"}
            title={isId ? "Perkecil" : "Zoom out"}
            data-testid="map-zoom-out"
          >
            −
          </button>
          <button
            type="button"
            className="swm-zoom-btn swm-zoom-btn--reset"
            onClick={handleZoomReset}
            aria-label={isId ? "Reset tampilan peta" : "Reset map view"}
            title={isId ? "Reset peta" : "Reset"}
            data-testid="map-zoom-reset"
          >
            {isId ? "Reset" : "Reset"}
          </button>
        </div>
      </div>

      {/* Selected Pin Floating Summary Card (shown in compact/legacy mode when not suppressed) */}
      {!hideBottomInfoCard && (
        <div className="swm-info-card" data-testid="map-selected-info">
          <div className="swm-info-card__identity">
            <span className="swm-info-card__city">
              {selectedEntry.city}, {selectedCountryDisplay}
            </span>
            <h3 className="swm-info-card__name">{selectedEntry.name}</h3>
          </div>

          <div className="swm-info-card__stats">
            <div className="swm-stat-pair">
              <span className="swm-stat-pair__label">
                {isId ? "Uang saku / bln" : "Stipend / mo"}
              </span>
              <span className="swm-stat-pair__value">
                {formatMoney(selectedEntry.stipendUsdMonthly, displayCurrency)}
              </span>
            </div>

            <div className="swm-stat-pair">
              <span className="swm-stat-pair__label">
                {isId ? "Biaya hidup / bln" : "Est. living cost / mo"}
              </span>
              <span className="swm-stat-pair__value">
                {formatMoney(selectedEntry.totalCostUsdMonthly, displayCurrency)}
              </span>
            </div>

            <span className={`lcc-badge lcc-badge--${selectedEntry.balanceTier}`}>
              <span aria-hidden="true">{tierGlyph(selectedEntry)}</span>
              {formatMoney(selectedEntry.netMonthlyUsd, displayCurrency, { signed: true })}
            </span>
          </div>

          {onToggleCompare && (
            <div className="swm-info-card__actions">
              <button
                type="button"
                className={`map-pill-btn${isSelectedCompared ? " is-active" : ""}`}
                aria-pressed={isSelectedCompared}
                onClick={() => onToggleCompare(selectedEntry.schemeId)}
                data-testid="map-selected-compare-toggle"
              >
                {isSelectedCompared
                  ? isId
                    ? "Dalam perbandingan"
                    : "Comparing"
                  : isId
                    ? "+ Bandingkan"
                    : "+ Compare"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
