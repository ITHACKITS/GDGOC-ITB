"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useIsReducedMotion } from "./PostcardArt";
import { resolveActiveTheme, type Rgb, type TimeOfDayTheme } from "@/lib/time-theme";

const CELL_PX = 16;
const HOLD_MS = 0;
const OPEN_MS = 820;
const TOTAL_DURATION_MS = HOLD_MS + OPEN_MS; // 820ms center-to-outward radial wave
const INITIAL_IRIS_RADIUS = 0.04;
const MAX_IRIS_RADIUS = 1.42;
const DISSOLVE_BAND = 0.34;
const OUTER_EDGE_PAD = 0.08;
const ATLAS_GLYPHS = "@#%WM+=*:.";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface CurtainPalette {
  readonly baseTile: Rgb;
  readonly altTile: Rgb;
  readonly mutedGlyph: Rgb;
  readonly ringHighlight: Rgb;
  readonly edgeSparkle: Rgb;
}

/**
 * Theme-matched pixel-ASCII transition palettes using numeric RGB tuples
 * (aligned with Morning / Afternoon / Evening / Night landing themes).
 */
const CURTAIN_PALETTES: Readonly<Record<TimeOfDayTheme, CurtainPalette>> = {
  morning: {
    baseTile: [13, 29, 30],
    altTile: [23, 49, 50],
    mutedGlyph: [146, 158, 112],
    ringHighlight: [255, 232, 181],
    edgeSparkle: [250, 216, 101],
  },
  afternoon: {
    baseTile: [8, 24, 44],
    altTile: [19, 48, 84],
    mutedGlyph: [74, 148, 204],
    ringHighlight: [184, 240, 255],
    edgeSparkle: [124, 224, 255],
  },
  evening: {
    baseTile: [20, 14, 36],
    altTile: [33, 24, 56],
    mutedGlyph: [184, 96, 158],
    ringHighlight: [255, 181, 223],
    edgeSparkle: [255, 123, 194],
  },
  night: {
    baseTile: [7, 17, 31],
    altTile: [19, 38, 66],
    mutedGlyph: [78, 122, 184],
    ringHighlight: [198, 224, 245],
    edgeSparkle: [154, 200, 248],
  },
};

function rgbaStr(c: Rgb, a: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(2)})`;
}

/** Deterministic integer hash in [0, 1) for per-cell radial jitter & tile variation. */
function hashCell(gx: number, gy: number): number {
  let h = Math.imul(gx + 374761393, 668265263) ^ Math.imul(gy + 1274126177, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const cachedTransitionAtlases = new Map<string, HTMLCanvasElement>();

/**
 * Pre-renders the 10-glyph monospace sprite atlas (`@#%WM+=*:.`) across 3 color tiers
 * and caches by `(theme, dpr)` so route transitions perform zero `fillText` calls.
 */
function getOrBuildTransitionAtlas(
  theme: TimeOfDayTheme,
  palette: CurtainPalette,
  dpr: number,
): HTMLCanvasElement {
  const key = `${theme}:${dpr}:v2`;
  const existing = cachedTransitionAtlases.get(key);
  if (existing) return existing;

  const numGlyphs = ATLAS_GLYPHS.length;
  const cellPx = Math.round(CELL_PX * dpr);
  const atlas = document.createElement("canvas");
  atlas.width = numGlyphs * cellPx;
  atlas.height = 3 * cellPx;
  const ctx = atlas.getContext("2d");
  if (!ctx) return atlas;

  ctx.scale(dpr, dpr);
  ctx.font = `700 12px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const rows: ReadonlyArray<readonly [Rgb, number]> = [
    [palette.mutedGlyph, 0.56],
    [palette.ringHighlight, 0.88],
    [palette.edgeSparkle, 0.98],
  ];

  for (let row = 0; row < rows.length; row++) {
    const [rgb, alpha] = rows[row];
    ctx.fillStyle = rgbaStr(rgb, alpha);
    const cy = row * CELL_PX + CELL_PX * 0.54;
    for (let i = 0; i < numGlyphs; i++) {
      ctx.fillText(ATLAS_GLYPHS[i], i * CELL_PX + CELL_PX * 0.5, cy);
    }
  }

  cachedTransitionAtlases.set(key, atlas);
  return atlas;
}

/**
 * Instant center-outward dissolving ASCII/pixel radial wave on client route changes.
 * - Never fires on initial page load (keeps LCP instant).
 * - Triggers solely once on `usePathname()` change with ZERO solid hold (`HOLD_MS = 0`).
 * - Opens immediately from `INITIAL_IRIS_RADIUS = 0.04` at frame 0 to `MAX_IRIS_RADIUS = 1.42`
 *   over 820ms using clamped accumulated frame deltas (`dt <= 32ms`) so heavy route mounts like `/` never skip frames.
 * - Automatically unmounts canvas and cancels RAF after completion (zero idle overhead).
 * - Skips animation entirely when prefers-reduced-motion or data-motion="reduced" is active.
 */
export function AsciiPageTransition() {
  const pathname = usePathname();
  const reducedMotion = useIsReducedMotion();
  const prevPathnameRef = useRef<string | null>(pathname);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [runId, setRunId] = useState(0);
  const [active, setActive] = useState(false);

  useIsomorphicLayoutEffect(() => {
    if (prevPathnameRef.current === pathname) {
      return;
    }
    prevPathnameRef.current = pathname;
    if (reducedMotion) {
      setActive(false);
      return;
    }
    setActive(true);
    setRunId((n) => n + 1);
  }, [pathname, reducedMotion]);

  useIsomorphicLayoutEffect(() => {
    if (!active || runId === 0 || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setActive(false);
      return;
    }

    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const theme = resolveActiveTheme(window.location.search);
    const palette = CURTAIN_PALETTES[theme];
    const atlas = getOrBuildTransitionAtlas(theme, palette, dpr);
    const atlasCellPx = Math.round(CELL_PX * dpr);

    const cols = Math.ceil(width / CELL_PX);
    const rows = Math.ceil(height / CELL_PX);
    const totalCells = cols * rows;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxR = Math.max(1, Math.hypot(cx, cy));

    const cellEffDist = new Float32Array(totalCells);
    const cellSeed = new Float32Array(totalCells);

    for (let gy = 0; gy < rows; gy++) {
      const py = (gy + 0.5) * CELL_PX - cy;
      const rowOff = gy * cols;
      for (let gx = 0; gx < cols; gx++) {
        const px = (gx + 0.5) * CELL_PX - cx;
        const dNorm = Math.hypot(px, py) / maxR;
        const h = hashCell(gx, gy);
        cellEffDist[rowOff + gx] = dNorm + h * 0.16;
        cellSeed[rowOff + gx] = h;
      }
    }

    const sparkDotStr = rgbaStr(palette.edgeSparkle, 0.92);
    const bandTotal = DISSOLVE_BAND + OUTER_EDGE_PAD;

    const drawFrame = (elapsedMs: number) => {
      const rawP = Math.min(1, Math.max(0, elapsedMs / OPEN_MS));
      const progress = 1 - Math.pow(1 - rawP, 2.4);
      const irisRadius =
        INITIAL_IRIS_RADIUS + progress * (MAX_IRIS_RADIUS - INITIAL_IRIS_RADIUS);
      const innerCut = irisRadius - DISSOLVE_BAND;
      const outerCut = irisRadius + OUTER_EDGE_PAD;
      const shimmerTick = Math.floor(elapsedMs / 70);
      const outerAlpha = Math.max(0, 0.90 * (1 - rawP * 0.45));
      const outerBaseFill = rgbaStr(palette.baseTile, outerAlpha);
      const outerAltFill = rgbaStr(palette.altTile, outerAlpha);

      ctx.clearRect(0, 0, width, height);

      for (let gy = 0; gy < rows; gy++) {
        const y = gy * CELL_PX;
        const rowOff = gy * cols;

        for (let gx = 0; gx < cols; gx++) {
          const idx = rowOff + gx;
          const dEff = cellEffDist[idx];

          // 1. Inside cleared center: 100% crisp new page visible immediately from frame 0
          if (dEff < innerCut) continue;

          const x = gx * CELL_PX;
          const seed = cellSeed[idx];

          // 2. Outside the expanding radial wave: softly feathered translucent ASCII matrix
          if (dEff > outerCut) {
            if (outerAlpha > 0.04) {
              ctx.fillStyle = seed > 0.52 ? outerAltFill : outerBaseFill;
              ctx.fillRect(x, y, CELL_PX, CELL_PX);

              if (seed > 0.22) {
                const solidGlyphIdx = 1 + ((gx * 3 + gy * 5 + shimmerTick) % 4);
                ctx.globalAlpha = outerAlpha * (0.64 + seed * 0.28);
                ctx.drawImage(
                  atlas,
                  solidGlyphIdx * atlasCellPx,
                  0,
                  atlasCellPx,
                  atlasCellPx,
                  x,
                  y,
                  CELL_PX,
                  CELL_PX,
                );
                ctx.globalAlpha = 1;
              }
            }
            continue;
          }

          // 3. Along the expanding dissolving ASCII/pixel ring
          const ringPos = (dEff - innerCut) / bandTotal; // 0 = inner vanishing edge, 1 = outer leading edge
          const tileAlpha = ringPos * ringPos * outerAlpha;

          if (tileAlpha > 0.04) {
            const tileSize = Math.max(3, Math.round(CELL_PX * (0.24 + 0.76 * ringPos)));
            const pad = (CELL_PX - tileSize) * 0.5;
            const tileRgb = seed > 0.5 ? palette.altTile : palette.baseTile;
            ctx.fillStyle = rgbaStr(tileRgb, tileAlpha);
            ctx.fillRect(x + pad, y + pad, tileSize, tileSize);
          }

          // Map dissolve progress from dense (@ # % W M) -> sparse (+ = * : .)
          const glyphFloat = (1 - ringPos) * (ATLAS_GLYPHS.length - 1);
          const glyphIdx = Math.max(
            0,
            Math.min(ATLAS_GLYPHS.length - 1, Math.round(glyphFloat + (seed - 0.5) * 0.8)),
          );

          const isSparkleCrest = ringPos >= 0.34 && ringPos <= 0.88;
          const atlasRow = isSparkleCrest ? 2 : ringPos > 0.88 ? 0 : 1;
          const glyphAlpha =
            (isSparkleCrest
              ? 0.88 + 0.12 * Math.sin(ringPos * Math.PI)
              : Math.min(1, ringPos * 2.1)) *
            (1 - rawP * 0.22);

          if (glyphAlpha > 0.03) {
            ctx.globalAlpha = glyphAlpha;
            ctx.drawImage(
              atlas,
              glyphIdx * atlasCellPx,
              atlasRow * atlasCellPx,
              atlasCellPx,
              atlasCellPx,
              x,
              y,
              CELL_PX,
              CELL_PX,
            );
            ctx.globalAlpha = 1;
          }

          // Crisp accent pixel spark right on the dissolving crest
          if (ringPos >= 0.46 && ringPos <= 0.84 && seed > 0.56) {
            ctx.fillStyle = sparkDotStr;
            const sparkX = x + ((gx * 5 + gy * 3) % 10) + 2;
            const sparkY = y + ((gx * 7 + gy * 11) % 10) + 2;
            ctx.fillRect(sparkX, sparkY, 3, 3);
          }
        }
      }
    };

    let rafId = 0;
    let elapsedMs = 0;
    let lastNow = performance.now();
    let isFirstTick = true;

    // Paint initial frame synchronously from the center (irisRadius = 0.04)
    drawFrame(0);

    const tick = (now: number) => {
      if (isFirstTick) {
        isFirstTick = false;
        lastNow = now;
        elapsedMs = 16;
      } else {
        const dt = Math.min(32, Math.max(0, now - lastNow));
        lastNow = now;
        elapsedMs += dt;
      }
      if (elapsedMs >= TOTAL_DURATION_MS) {
        ctx.clearRect(0, 0, width, height);
        setActive(false);
        return;
      }
      drawFrame(elapsedMs);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [active, runId, reducedMotion]);

  if (!active || reducedMotion) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="ascii-page-transition"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        zIndex: 9999,
        pointerEvents: "none",
      }}
    />
  );
}
