"use client";

import React, { useEffect, useRef } from "react";
import type { TimeOfDayTheme } from "@/lib/v2/time-theme";
import { useIsReducedMotion } from "./PostcardArt";

type SpinnerKoiPattern = "kohaku" | "ogon" | "sanke";
type Rgb = readonly [number, number, number];

const CELL = 7;
const SPINNER_NODES = 14;
const ASCII_GLYPHS = "@#%WM8x+=*:.";

// 14-node koi anatomical half-width profile scaled for compact circular orbit
const SPINNER_WIDTH_PROFILE: readonly number[] = [
  4.2, 8.2, 10.8, 12.2, 12.6, 11.4, 9.8, 8.2, 6.6, 5.2, 3.8, 3.0, 5.8, 9.4,
] as const;

const RGB_WHITE: Rgb = [248, 248, 245]; // #F8F8F5
const RGB_VERMILION: Rgb = [240, 74, 28]; // #F04A1C
const RGB_SUMI: Rgb = [74, 82, 100]; // #4A5264
const RGB_GOLD_HI: Rgb = [255, 216, 74]; // #FFD84A
const RGB_GOLD_LO: Rgb = [229, 148, 18]; // #E59412
const RGB_FIN_SILVER: Rgb = [168, 178, 196]; // #A8B2C4
const RGB_FIN_GOLD: Rgb = [246, 216, 132]; // #F6D884

const ATLAS_ROW_COLORS: readonly string[] = [
  "#F8F8F5",
  "#F04A1C",
  "#E83E18",
  "#4A5264",
  "#FFD84A",
  "#E59412",
  "#A8B2C4",
  "#F6D884",
  "rgba(8, 9, 12, 0.34)",
] as const;

const SPINNER_KOI_PATTERNS: readonly SpinnerKoiPattern[] = [
  "kohaku",
  "ogon",
  "sanke",
] as const;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function blotch(
  u: number,
  v: number,
  cu: number,
  cv: number,
  ru: number,
  rv: number,
): number {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  return Math.exp(-(du * du + dv * dv));
}

function buildSpinnerGlyphAtlas(): HTMLCanvasElement {
  const numGlyphs = ASCII_GLYPHS.length;
  const numRows = ATLAS_ROW_COLORS.length;
  const c = document.createElement("canvas");
  c.width = numGlyphs * CELL;
  c.height = numRows * CELL;
  const g = c.getContext("2d");
  if (!g) return c;

  g.font = `700 ${CELL}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";

  for (let row = 0; row < numRows; row++) {
    g.fillStyle = ATLAS_ROW_COLORS[row];
    const cy = row * CELL + CELL * 0.55;
    for (let col = 0; col < numGlyphs; col++) {
      g.fillText(ASCII_GLYPHS[col], col * CELL + CELL * 0.5, cy);
    }
  }
  return c;
}

function sampleSpinnerKoiPattern(
  pattern: SpinnerKoiPattern,
  u: number,
  v: number,
  isFin: boolean,
): { rgb: Rgb; atlasRow: number } {
  if (isFin) {
    if (pattern === "ogon") {
      return { rgb: RGB_FIN_GOLD, atlasRow: 7 };
    }
    return { rgb: RGB_FIN_SILVER, atlasRow: 6 };
  }

  const p1 = blotch(u, v, 0.16, 0.08, 0.17, 0.72);
  const p2 = blotch(u, v, 0.48, -0.12, 0.18, 0.68);
  const p3 = blotch(u, v, 0.74, 0.1, 0.15, 0.65);
  const patch = Math.max(p1, p2, p3);

  switch (pattern) {
    case "kohaku":
      return patch > 0.45
        ? { rgb: RGB_VERMILION, atlasRow: 1 }
        : { rgb: RGB_WHITE, atlasRow: 0 };
    case "ogon":
      return Math.abs(v) < 0.52
        ? { rgb: RGB_GOLD_HI, atlasRow: 4 }
        : { rgb: RGB_GOLD_LO, atlasRow: 5 };
    case "sanke": {
      const sumi = Math.max(
        blotch(u, v, 0.36, 0.18, 0.09, 0.48),
        blotch(u, v, 0.64, -0.18, 0.08, 0.45),
      );
      if (sumi > 0.56) return { rgb: RGB_SUMI, atlasRow: 3 };
      if (patch > 0.47) return { rgb: RGB_VERMILION, atlasRow: 1 };
      return { rgb: RGB_WHITE, atlasRow: 0 };
    }
  }
}

export interface AsciiKoiLoadingSpinnerProps {
  size?: number;
  theme?: TimeOfDayTheme;
}

export function AsciiKoiLoadingSpinner({
  size = 154,
  theme: _theme = "night",
}: AsciiKoiLoadingSpinnerProps) {
  void _theme;
  const reducedMotion = useIsReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const alignedSize = Math.max(98, Math.round(size / CELL) * CELL);
    canvas.width = alignedSize;
    canvas.height = alignedSize;
    canvas.style.width = `${alignedSize}px`;
    canvas.style.height = `${alignedSize}px`;

    const glyphAtlas = buildSpinnerGlyphAtlas();

    const koiCellStamp = new Map<number, number>();
    let frameStamp = 1;

    const stampCell = (
      gx: number,
      gy: number,
      rgb: Rgb,
      atlasRow: number,
      intensity: number,
      isFin: boolean,
    ) => {
      const px = gx * CELL;
      const py = gy * CELL;
      if (px < 0 || py < 0 || px >= alignedSize || py >= alignedSize) return;

      const key = gy * 256 + gx;
      if (koiCellStamp.get(key) === frameStamp) return;
      koiCellStamp.set(key, frameStamp);

      const eff = clamp01(intensity);

      if (!isFin && eff > 0.6) {
        const shade = 0.74 + 0.32 * ((eff - 0.6) / 0.4);
        const r = clamp255(rgb[0] * shade);
        const g = clamp255(rgb[1] * shade);
        const b = clamp255(rgb[2] * shade);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

        const gIdx = Math.min(5, Math.floor((1 - (eff - 0.6) / 0.4) * 6));
        ctx.drawImage(
          glyphAtlas,
          gIdx * CELL,
          8 * CELL,
          CELL,
          CELL,
          px,
          py,
          CELL,
          CELL,
        );
      } else {
        const backAlpha = clamp01(eff * (isFin ? 0.24 : 0.38));
        if (backAlpha > 0.04) {
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${backAlpha.toFixed(2)})`;
          ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
        }
        const tGlyph = clamp01(1 - eff / 0.6);
        const gIdx = 6 + Math.min(5, Math.floor(tGlyph * 6)); // x + = * : .
        ctx.globalAlpha = clamp01(0.32 + eff * 1.12);
        ctx.drawImage(
          glyphAtlas,
          gIdx * CELL,
          atlasRow * CELL,
          CELL,
          CELL,
          px,
          py,
          CELL,
          CELL,
        );
        ctx.globalAlpha = 1;
      }
    };

    const renderFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, alignedSize, alignedSize);

      const cx = alignedSize * 0.5;
      const cy = alignedSize * 0.5;
      const orbitRadius = alignedSize * 0.295; // ~45px on 154x154 canvas
      const koiScale = 0.78;
      const angularSpeed = 2.05; // rad/sec smooth circling rhythm

      // 1. Concentric ASCII water ripple in the center (* : .)
      const ripplePhase = (timeSec * 1.4) % 1;
      const rippleRadius = 8 + ripplePhase * 18;
      const rippleAlpha = (1 - ripplePhase) * 0.55;
      const rippleSteps = 12;
      const rippleGlyphIdx = rippleRadius < 15 ? 9 : 10;
      ctx.globalAlpha = rippleAlpha;
      for (let s = 0; s < rippleSteps; s++) {
        const a = (Math.PI * 2 * s) / rippleSteps + timeSec * 0.6;
        const gx = Math.floor((cx + Math.cos(a) * rippleRadius) / CELL);
        const gy = Math.floor((cy + Math.sin(a) * rippleRadius) / CELL);
        ctx.drawImage(
          glyphAtlas,
          rippleGlyphIdx * CELL,
          7 * CELL,
          CELL,
          CELL,
          gx * CELL,
          gy * CELL,
          CELL,
          CELL,
        );
      }
      ctx.globalAlpha = 1;

      // 2. Render 3 koi fish spaced 120° apart swimming along the circular orbit
      for (let kIdx = 0; kIdx < 3; kIdx++) {
        const pattern = SPINNER_KOI_PATTERNS[kIdx];
        const headTheta =
          timeSec * angularSpeed + (Math.PI * 2 * kIdx) / 3;

        // Build 14-node curved spine along the circular arc trailing behind headTheta
        const nodes: Array<{ x: number; y: number; tanAng: number }> = [];
        const arcStep = 0.118; // radians between spine nodes along orbit
        for (let i = 0; i < SPINNER_NODES; i++) {
          const theta = headTheta - i * arcStep;
          const tNorm = i / (SPINNER_NODES - 1);
          // Lively S-curve radial tail beat
          const radialWag =
            i >= 2
              ? Math.sin(timeSec * 9.5 - i * 0.48 + kIdx * 2.1) *
                3.4 *
                tNorm *
                tNorm
              : 0;
          const r = orbitRadius + radialWag;
          const nx = cx + Math.cos(theta) * r;
          const ny = cy + Math.sin(theta) * r;
          // Tangent direction along counterclockwise/clockwise orbit
          const tanAng = theta + Math.PI * 0.5;
          nodes.push({ x: nx, y: ny, tanAng });
        }

        frameStamp++;
        if (frameStamp > 1_000_000) {
          koiCellStamp.clear();
          frameStamp = 1;
        }

        // Stamp dorsal body & forked caudal tail
        for (let i = 0; i < SPINNER_NODES; i++) {
          const node = nodes[i];
          const prev = i > 0 ? nodes[i - 1] : node;
          const next = i < SPINNER_NODES - 1 ? nodes[i + 1] : node;
          const tanAng =
            i === 0
              ? node.tanAng
              : Math.atan2(prev.y - next.y, prev.x - next.x);
          const perpX = -Math.sin(tanAng);
          const perpY = Math.cos(tanAng);

          const u = i / (SPINNER_NODES - 1);
          const halfW = SPINNER_WIDTH_PROFILE[i] * koiScale;
          const isTailFan = i >= 12;
          const steps = Math.max(1, Math.ceil(halfW / (CELL * 0.55)));

          for (let s = -steps; s <= steps; s++) {
            const v = steps > 0 ? s / steps : 0;
            if (i === 13 && Math.abs(v) < 0.28) continue;

            const sx = node.x + perpX * (v * halfW);
            const sy = node.y + perpY * (v * halfW);
            const gx = Math.floor(sx / CELL);
            const gy = Math.floor(sy / CELL);

            const sample = sampleSpinnerKoiPattern(pattern, u, v, isTailFan);
            const cyl = Math.sqrt(Math.max(0.12, 1 - v * v * 0.85));
            const shimmer =
              1 + 0.12 * Math.sin(u * 12 - timeSec * 5.2 + kIdx * 2.0);
            const tailFade = isTailFan ? 0.48 - (i - 12) * 0.08 : 1;
            const intensity = clamp01(cyl * shimmer * tailFade);

            stampCell(gx, gy, sample.rgb, sample.atlasRow, intensity, isTailFan);
          }
        }

        // Stamp swept-back translucent pectoral fins at nodes 3..4
        for (let i = 3; i <= 4; i++) {
          const node = nodes[i];
          const prev = nodes[i - 1];
          const next = nodes[i + 1];
          const tanAng = Math.atan2(prev.y - next.y, prev.x - next.x);
          const baseHalfW = SPINNER_WIDTH_PROFILE[i] * koiScale;
          const finSample = sampleSpinnerKoiPattern(pattern, i / 13, 1, true);
          const finLen = (i === 3 ? 12 : 9) * koiScale;
          const finSteps = Math.max(2, Math.ceil(finLen / (CELL * 0.72)));

          for (const side of [-1, 1] as const) {
            const sweepAng = tanAng + side * (Math.PI * 0.5 + 0.65);
            const fxDir = Math.cos(sweepAng);
            const fyDir = Math.sin(sweepAng);
            const perpX = -Math.sin(tanAng) * side;
            const perpY = Math.cos(tanAng) * side;

            for (let f = 1; f <= finSteps; f++) {
              const frac = f / finSteps;
              const fx =
                node.x + perpX * (baseHalfW * 0.7) + fxDir * (finLen * frac);
              const fy =
                node.y + perpY * (baseHalfW * 0.7) + fyDir * (finLen * frac);
              const gx = Math.floor(fx / CELL);
              const gy = Math.floor(fy / CELL);
              const finIntensity = (0.5 - frac * 0.24) * (i === 3 ? 1.0 : 0.82);
              stampCell(
                gx,
                gy,
                finSample.rgb,
                finSample.atlasRow,
                finIntensity,
                true,
              );
            }
          }
        }
      }
    };

    renderFrame(0.35);
    if (reducedMotion) {
      return;
    }

    let rafId = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      if (!document.hidden) {
        renderFrame((now - t0) * 0.001);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [reducedMotion, size]);

  return (
    <canvas
      ref={canvasRef}
      className="pc-ascii-koi-spinner"
      style={{
        display: "block",
        background: "transparent",
      }}
      aria-hidden="true"
      data-testid="ascii-koi-loading-spinner"
    />
  );
}
