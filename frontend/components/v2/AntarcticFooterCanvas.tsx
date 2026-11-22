"use client";

import React, { useEffect, useRef } from "react";
import { useIsReducedMotion } from "./PostcardArt";
import type { Rgb, TimeOfDayTheme } from "@/lib/v2/time-theme";
import { ANTARCTIC_ASCII_PANORAMA } from "@/lib/v2/antarctic-ascii-data";
import { computeAntarcticSeaAlpha, SEA_ROW_MAX, SEA_ROW_MIN } from "@/lib/v2/antarctic-sea-mask";

export interface AntarcticFooterCanvasProps {
  theme: TimeOfDayTheme;
  paused?: boolean;
}

const ATLAS_GLYPHS = ".:;-~=+*%#@|1";
const GLYPH_W = 10;
const GLYPH_H = 13;

// Indices into ATLAS_GLYPHS
const SKY_SHIMMER_IDX = [0, 1, 2, 6] as const; // '.', ':', ';', '+'
const WAVE_RIPPLE_IDX = [4, 5, 3, 6, 7] as const; // '~', '=', '-', '+', '*'
const WATER_STREAK_IDX = [1, 2, 11, 12] as const; // ':', ';', '|', '1'
const SNOW_FLAKE_IDX = [7, 6, 0] as const; // '*', '+', '.'

const MICRO_GLYPHS = " .:-~=+*%#@W";

const TAU = Math.PI * 2;
const VOL_W = 384;
const VOL_H = 168;
const BLOOM_W = 128;
const BLOOM_H = 56;
const SWELL_W = 220;
const SWELL_H = 72;
const NOISE_SIZE = 128;
// ASCII cell size for the aurora "letters" layer (aurora.py renders the sky as text)
const AURORA_CELL_W = 7;
const AURORA_CELL_H = 11;
const AURORA_GLYPH_IDX = [0, 1, 11, 12] as const; // '.', ':', '|', '1'

interface PolarSkyThemeSpec {
  readonly oceanFloor: Rgb;
  readonly skyTop: Rgb;
  readonly skyMid: Rgb;
  readonly skyRidge: Rgb;
  readonly seaUnder: Rgb;
  readonly auroraA: Rgb;
  readonly auroraB: Rgb;
  readonly auroraC: Rgb;
  readonly auroraHemBright: Rgb;
  readonly auroraHemMint: Rgb;
  readonly auroraStrength: number;
  readonly waterTrough: Rgb;
  readonly waterSwell: Rgb;
  readonly streakColor: Rgb;
  readonly starColor: Rgb;
  readonly starStrength: number;
  readonly skyShimmerColor: Rgb;
  readonly skyShimmerAlpha: number;
  readonly waveColor: Rgb;
  readonly waveAlpha: number;
  readonly sparkColor: Rgb;
  readonly snowFlakeColor: Rgb;
  readonly bubbleColor: Rgb;
}

const POLAR_THEMES: Readonly<Record<TimeOfDayTheme, PolarSkyThemeSpec>> = {
  morning: {
    oceanFloor: [13, 29, 30],
    skyTop: [24, 66, 118],
    skyMid: [54, 108, 158],
    skyRidge: [218, 182, 150],
    seaUnder: [10, 44, 106],
    auroraA: [86, 212, 192],
    auroraB: [96, 186, 218],
    auroraC: [148, 128, 214],
    auroraHemBright: [168, 244, 234],
    auroraHemMint: [112, 228, 214],
    auroraStrength: 0.25,
    waterTrough: [10, 38, 86],
    waterSwell: [164, 218, 236],
    streakColor: [188, 236, 242],
    starColor: [248, 242, 232],
    starStrength: 0.1,
    skyShimmerColor: [226, 234, 244],
    skyShimmerAlpha: 0.24,
    waveColor: [216, 232, 244],
    waveAlpha: 0.62,
    sparkColor: [255, 226, 182],
    snowFlakeColor: [250, 242, 232],
    bubbleColor: [210, 236, 240],
  },
  afternoon: {
    oceanFloor: [14, 34, 56],
    skyTop: [4, 42, 122],
    skyMid: [10, 58, 154],
    skyRidge: [20, 78, 178],
    seaUnder: [4, 42, 116],
    auroraA: [140, 200, 248],
    auroraB: [176, 220, 255],
    auroraC: [128, 188, 244],
    auroraHemBright: [190, 232, 255],
    auroraHemMint: [152, 214, 252],
    auroraStrength: 0,
    waterTrough: [6, 36, 98],
    waterSwell: [134, 206, 250],
    streakColor: [186, 228, 255],
    starColor: [240, 248, 255],
    starStrength: 0,
    skyShimmerColor: [188, 218, 252],
    skyShimmerAlpha: 0.22,
    waveColor: [164, 214, 252],
    waveAlpha: 0.64,
    sparkColor: [218, 242, 255],
    snowFlakeColor: [244, 250, 255],
    bubbleColor: [204, 236, 255],
  },
  evening: {
    oceanFloor: [20, 14, 36],
    skyTop: [28, 22, 62],
    skyMid: [48, 34, 86],
    skyRidge: [154, 88, 112],
    seaUnder: [20, 28, 80],
    auroraA: [56, 214, 174],
    auroraB: [92, 162, 216],
    auroraC: [178, 86, 212],
    auroraHemBright: [140, 248, 222],
    auroraHemMint: [86, 236, 206],
    auroraStrength: 0.72,
    waterTrough: [14, 18, 44],
    waterSwell: [88, 192, 198],
    streakColor: [124, 236, 208],
    starColor: [252, 236, 234],
    starStrength: 0.42,
    skyShimmerColor: [228, 198, 222],
    skyShimmerAlpha: 0.26,
    waveColor: [228, 174, 176],
    waveAlpha: 0.66,
    sparkColor: [252, 198, 172],
    snowFlakeColor: [248, 228, 234],
    bubbleColor: [220, 204, 244],
  },
  night: {
    oceanFloor: [6, 13, 23],
    skyTop: [7, 20, 48],
    skyMid: [11, 32, 70],
    skyRidge: [14, 42, 86],
    seaUnder: [6, 22, 62],
    auroraA: [46, 232, 168],
    auroraB: [42, 180, 210],
    auroraC: [142, 76, 228],
    auroraHemBright: [168, 255, 240],
    auroraHemMint: [92, 255, 228],
    auroraStrength: 1.0,
    waterTrough: [4, 14, 30],
    waterSwell: [48, 224, 186],
    streakColor: [92, 255, 228],
    starColor: [238, 246, 255],
    starStrength: 0.92,
    skyShimmerColor: [164, 210, 248],
    skyShimmerAlpha: 0.28,
    waveColor: [122, 196, 236],
    waveAlpha: 0.72,
    sparkColor: [176, 238, 255],
    snowFlakeColor: [220, 238, 255],
    bubbleColor: [186, 228, 252],
  },
};

/**
 * aurora.py-style bands: a thin, bright lower hem that runs across the whole sky with
 * gentle arcs and sharp folds (|sin| cusps), plus faint vertical rays rising above it.
 */
interface AuroraBandSpec {
  readonly seed: number;
  readonly baseYFrac: number;
  readonly arcAmp: number;
  readonly arcFreq: number;
  readonly arcDrift: number;
  readonly foldAmp: number;
  readonly foldFreq: number;
  readonly foldDrift: number;
  readonly rayLenFrac: number;
  readonly gain: number;
}

const AURORA_BANDS: ReadonlyArray<AuroraBandSpec> = [
  {
    seed: 0.7,
    baseYFrac: 0.3,
    arcAmp: 0.05,
    arcFreq: 0.62,
    arcDrift: 0.05,
    foldAmp: 0.085,
    foldFreq: 0.82,
    foldDrift: 0.016,
    rayLenFrac: 0.17,
    gain: 0.78,
  },
  {
    seed: 2.9,
    baseYFrac: 0.54,
    arcAmp: 0.055,
    arcFreq: 0.5,
    arcDrift: -0.04,
    foldAmp: -0.1,
    foldFreq: 1.05,
    foldDrift: -0.02,
    rayLenFrac: 0.24,
    gain: 1.0,
  },
  {
    seed: 5.1,
    baseYFrac: 0.75,
    arcAmp: 0.022,
    arcFreq: 0.9,
    arcDrift: 0.03,
    foldAmp: 0.03,
    foldFreq: 1.35,
    foldDrift: 0.014,
    rayLenFrac: 0.15,
    gain: 0.86,
  },
];

interface StarPoint {
  nx: number;
  ny: number;
  phase: number;
  speed: number;
  size: number;
  sparkle: boolean;
}

interface SkyShimmerPoint {
  nx: number;
  ny: number;
  phase: number;
  speed: number;
  glyph: number;
}

interface PortalBubble {
  nx: number;
  ny: number;
  vy: number;
  swayPhase: number;
  swayAmp: number;
  radius: number;
  alpha: number;
}

interface PolarFlake {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  swayPhase: number;
  swayAmp: number;
  glyph: number;
  alpha: number;
}

interface SeaRippleCell {
  colFrac: number;
  rowFrac: number;
  phase: number;
  hash: number;
}

interface WaterSparklePoint {
  colFrac: number;
  rowFrac: number;
  phase: number;
  speed: number;
  radius: number;
}

interface PanoramaLayout {
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
  visibleW: number;
  horizonY: number;
}

function decodeColorIdx(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 97 && code <= 122) return code - 97;
  if (code >= 65 && code <= 70) return 26 + (code - 65);
  return -1;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(1e-6, e1 - e0));
  return t * t * (3 - 2 * t);
}

function easeCubicInOut(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const k = clamp01(t);
  return [
    clamp255(a[0] + (b[0] - a[0]) * k),
    clamp255(a[1] + (b[1] - a[1]) * k),
    clamp255(a[2] + (b[2] - a[2]) * k),
  ];
}

function rgbStr(c: Rgb, a?: number): string {
  return a === undefined
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

function gradePanoramaColor(rgb: readonly [number, number, number], theme: TimeOfDayTheme): Rgb {
  if (theme === "afternoon") {
    return [rgb[0], rgb[1], rgb[2]];
  }
  const lum = (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) / 255;

  if (theme === "morning") {
    const warmAmt = smoothstep(0.42, 0.94, lum) * 0.24;
    const base: Rgb = [
      clamp255(rgb[0] * 1.02),
      clamp255(rgb[1] * 0.99),
      clamp255(rgb[2] * 0.95),
    ];
    return mixRgb(base, [255, 224, 184], warmAmt);
  }

  if (theme === "evening") {
    const shadowAmt = (1 - smoothstep(0.18, 0.62, lum)) * 0.36;
    const litAmt = smoothstep(0.45, 0.94, lum) * 0.32;
    let graded = mixRgb(
      [clamp255(rgb[0] * 0.98), clamp255(rgb[1] * 0.88), clamp255(rgb[2] * 0.94)],
      [38, 30, 82],
      shadowAmt,
    );
    graded = mixRgb(graded, [246, 180, 172], litAmt);
    return graded;
  }

  // Night: moonlit silver-blue ice & deep sapphire shadows
  const shadowMix = 1 - smoothstep(0.24, 0.72, lum);
  const darkScaled: Rgb = [
    clamp255(rgb[0] * 0.56),
    clamp255(rgb[1] * 0.64),
    clamp255(rgb[2] * 0.82),
  ];
  const moonlitIce: Rgb = [
    clamp255(rgb[0] * 0.68 + 14),
    clamp255(rgb[1] * 0.78 + 20),
    clamp255(rgb[2] * 0.96 + 32),
  ];
  return mixRgb(moonlitIce, darkScaled, shadowMix);
}

function buildGradedPalette(theme: TimeOfDayTheme): Rgb[] {
  return ANTARCTIC_ASCII_PANORAMA.palette.map((rgb) => gradePanoramaColor(rgb, theme));
}

function buildPanoramaCanvas(theme: TimeOfDayTheme): HTMLCanvasElement {
  const P = ANTARCTIC_ASCII_PANORAMA;
  const c = document.createElement("canvas");
  c.width = P.cols;
  c.height = P.rows;
  const g = c.getContext("2d");
  if (!g) return c;

  const graded = buildGradedPalette(theme);
  const img = g.createImageData(P.cols, P.rows);
  const d = img.data;

  for (let r = 0; r < P.rows; r++) {
    const rowStr = P.colorGrid[r];
    const rowOff = r * P.cols;
    for (let col = 0; col < P.cols; col++) {
      const ch = rowStr[col];
      if (!ch || ch === " ") continue;
      const idx = decodeColorIdx(ch);
      if (idx < 0 || idx >= graded.length) continue;
      const rgb = graded[idx];
      const off = (rowOff + col) << 2;
      d[off] = rgb[0];
      d[off + 1] = rgb[1];
      d[off + 2] = rgb[2];
      d[off + 3] = 255;
    }
  }

  g.putImageData(img, 0, 0);
  return c;
}

function buildMicroAsciiCanvas(
  visibleW: number,
  drawW: number,
  drawH: number,
  dpr: number,
  theme: TimeOfDayTheme,
): HTMLCanvasElement {
  const P = ANTARCTIC_ASCII_PANORAMA;
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(visibleW * dpr));
  c.height = Math.max(2, Math.round(drawH * dpr));
  const g = c.getContext("2d");
  if (!g) return c;

  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const mColsTotal = Math.max(1, Math.round(drawW / 4.5));
  const mColsVisible = Math.min(mColsTotal, Math.max(1, Math.ceil(visibleW / 4.5)));
  const mRows = Math.max(1, Math.round(drawH / 5.5));
  const cellW = drawW / mColsTotal;
  const cellH = drawH / mRows;
  const fontPx = Math.max(4.4, Math.min(cellH * 0.98, cellW * 1.32));

  const graded = buildGradedPalette(theme);
  const inkStyles: string[] = new Array(graded.length);
  const glyphByCluster: string[] = new Array(graded.length);

  for (let i = 0; i < graded.length; i++) {
    const rgb = graded[i];
    const lum = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114;
    const ink: Rgb =
      lum > 142
        ? [clamp255(rgb[0] * 0.66), clamp255(rgb[1] * 0.66), clamp255(rgb[2] * 0.66)]
        : [
            clamp255(rgb[0] * 1.22 + 26),
            clamp255(rgb[1] * 1.22 + 26),
            clamp255(rgb[2] * 1.22 + 26),
          ];
    inkStyles[i] = rgbStr(ink);
    const normLum = clamp01((lum - 24) / 220);
    const gIdx = Math.min(
      MICRO_GLYPHS.length - 1,
      Math.max(1, Math.round(normLum * (MICRO_GLYPHS.length - 1))),
    );
    glyphByCluster[i] = MICRO_GLYPHS[gIdx];
  }

  g.font = `700 ${fontPx.toFixed(1)}px "JetBrains Mono", "SFMono-Regular", Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";

  // Bucket cells by cluster index so fillStyle is only mutated 32 times total
  const buckets: number[][] = Array.from({ length: graded.length }, () => []);
  for (let mr = 0; mr < mRows; mr++) {
    const srcR = Math.min(P.rows - 1, Math.floor(((mr + 0.5) / mRows) * P.rows));
    const colorRow = P.colorGrid[srcR];
    for (let mc = 0; mc < mColsVisible; mc++) {
      const srcC = Math.min(P.cols - 1, Math.floor(((mc + 0.5) / mColsTotal) * P.cols));
      const ch = colorRow[srcC];
      if (!ch || ch === " ") continue;
      const idx = decodeColorIdx(ch);
      if (idx < 0 || idx >= graded.length) continue;
      buckets[idx].push(mc, mr);
    }
  }

  for (let i = 0; i < buckets.length; i++) {
    const coords = buckets[i];
    if (coords.length === 0) continue;
    g.fillStyle = inkStyles[i];
    const glyph = glyphByCluster[i];
    for (let k = 0; k < coords.length; k += 2) {
      const px = (coords[k] + 0.5) * cellW;
      const py = (coords[k + 1] + 0.54) * cellH;
      g.fillText(glyph, px, py);
    }
  }

  return c;
}

function buildAsciiAtlas(spec: PolarSkyThemeSpec): HTMLCanvasElement {
  const numGlyphs = ATLAS_GLYPHS.length;
  const numRows = 5;
  const c = document.createElement("canvas");
  c.width = numGlyphs * GLYPH_W;
  c.height = numRows * GLYPH_H;
  const g = c.getContext("2d");
  if (!g) return c;

  const rowSpecs: ReadonlyArray<readonly [Rgb, number]> = [
    [spec.skyShimmerColor, spec.skyShimmerAlpha],
    [spec.waveColor, spec.waveAlpha],
    [spec.snowFlakeColor, 0.88],
    [spec.streakColor, 0.86],
    [spec.auroraHemMint, 1],
  ];

  g.font = `600 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";

  for (let row = 0; row < numRows; row++) {
    const [rgb, alpha] = rowSpecs[row];
    g.fillStyle = rgbStr(rgb, alpha);
    const cy = row * GLYPH_H + GLYPH_H * 0.53;
    for (let col = 0; col < numGlyphs; col++) {
      g.fillText(ATLAS_GLYPHS[col], col * GLYPH_W + GLYPH_W * 0.5, cy);
    }
  }
  return c;
}

function buildGlowSprite(): HTMLCanvasElement {
  const S = 64;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d");
  if (!g) return c;
  const grad = g.createRadialGradient(S * 0.5, S * 0.5, 0, S * 0.5, S * 0.5, S * 0.5);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, "rgba(255,255,255,0.72)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.22)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return c;
}

function buildTintedGlowSprite(baseGlow: HTMLCanvasElement, rgb: Rgb): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = baseGlow.width;
  c.height = baseGlow.height;
  const g = c.getContext("2d");
  if (!g) return c;
  g.drawImage(baseGlow, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = `rgb(${clamp255(rgb[0])},${clamp255(rgb[1])},${clamp255(rgb[2])})`;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Open-water mask (see lib/v2/antarctic-sea-mask): colour test + feathered penguin
 * exclusions + blob cleanup, so reflections never paint over the Emperor Penguins.
 */
function buildPolarSeaMask(): { mask: Uint8Array; seaMaskCanvas: HTMLCanvasElement } {
  const P = ANTARCTIC_ASCII_PANORAMA;
  const alpha = computeAntarcticSeaAlpha();
  const mask = new Uint8Array(alpha.length);
  const seaMaskCanvas = document.createElement("canvas");
  seaMaskCanvas.width = P.cols;
  seaMaskCanvas.height = P.rows;
  const g = seaMaskCanvas.getContext("2d");
  const img = g ? g.createImageData(P.cols, P.rows) : null;
  const d = img ? img.data : null;
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i];
    if (a === 0) continue;
    if (a >= 200) mask[i] = 1;
    if (d) {
      const pOff = i << 2;
      d[pOff] = 255;
      d[pOff + 1] = 255;
      d[pOff + 2] = 255;
      d[pOff + 3] = a;
    }
  }
  if (g && img) g.putImageData(img, 0, 0);
  return { mask, seaMaskCanvas };
}

/**
 * Precompute a seamless tileable 128x128 2D 1/f mottled wave-patch noise texture.
 */
function buildTileableWaveNoise(): Float32Array {
  const out = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  const rand = mulberry32(99173);
  const octaves: ReadonlyArray<readonly [number, number, number]> = [
    [4, 8, 0.44],
    [8, 16, 0.3],
    [16, 32, 0.17],
    [32, 64, 0.09],
  ];

  for (let o = 0; o < octaves.length; o++) {
    const [gx, gy, weight] = octaves[o];
    const grid = new Float32Array(gx * gy);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();

    for (let y = 0; y < NOISE_SIZE; y++) {
      const fy = (y / NOISE_SIZE) * gy;
      const y0 = Math.floor(fy) % gy;
      const y1 = (y0 + 1) % gy;
      const ty = fy - Math.floor(fy);
      const sy = ty * ty * (3 - 2 * ty);

      for (let x = 0; x < NOISE_SIZE; x++) {
        const fx = (x / NOISE_SIZE) * gx;
        const x0 = Math.floor(fx) % gx;
        const x1 = (x0 + 1) % gx;
        const tx = fx - Math.floor(fx);
        const sx = tx * tx * (3 - 2 * tx);

        const v00 = grid[y0 * gx + x0];
        const v10 = grid[y0 * gx + x1];
        const v01 = grid[y1 * gx + x0];
        const v11 = grid[y1 * gx + x1];
        const top = v00 + (v10 - v00) * sx;
        const bot = v01 + (v11 - v01) * sx;
        out[y * NOISE_SIZE + x] += (top + (bot - top) * sy) * weight;
      }
    }
  }

  let minV = 1;
  let maxV = 0;
  for (let i = 0; i < out.length; i++) {
    if (out[i] < minV) minV = out[i];
    if (out[i] > maxV) maxV = out[i];
  }
  const inv = 1 / Math.max(1e-5, maxV - minV);
  for (let i = 0; i < out.length; i++) {
    out[i] = (out[i] - minV) * inv;
  }
  return out;
}

function hash1(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function valueNoise1D(x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = hash1(i);
  return a + (hash1(i + 1) - a) * u;
}

/**
 * aurora.py-style aurora: for every column of each band, a razor-thin bright hem line
 * (cyan-mint) plus faint vertical rays that rise and fade upward (teal -> blue -> violet).
 * Two Gaussian surges travel along every band, brightening hem and rays as they pass.
 */
function renderVolumetricAurora(
  t: number,
  spec: PolarSkyThemeSpec,
  volR: Float32Array,
  volG: Float32Array,
  volB: Float32Array,
  volImg: ImageData,
  volCtx: CanvasRenderingContext2D,
  volCanvas: HTMLCanvasElement,
  bloomCtx: CanvasRenderingContext2D,
): void {
  volR.fill(0);
  volG.fill(0);
  volB.fill(0);

  const strength = spec.auroraStrength;
  const [hBr, hBg, hBb] = spec.auroraHemBright;
  const [hMr, hMg, hMb] = spec.auroraHemMint;
  const [aAr, aAg, aAb] = spec.auroraA;
  const [aBr, aBg, aBb] = spec.auroraB;
  const [aCr, aCg, aCb] = spec.auroraC;

  for (let k = 0; k < AURORA_BANDS.length; k++) {
    const band = AURORA_BANDS[k];
    const activity = 0.78 + 0.22 * Math.sin(t * 0.11 + band.seed * 1.7);
    const rayLenBase = band.rayLenFrac * VOL_H;
    const p1 = ((t * 0.045 + k * 0.31) % 1.5) - 0.25;
    const p2 = ((t * 0.032 + k * 0.57 + 0.6) % 1.5) - 0.25;

    for (let ix = 0; ix < VOL_W; ix++) {
      const u = (ix + 0.5) / VOL_W;
      const hemFrac =
        band.baseYFrac +
        band.arcAmp * Math.sin(TAU * band.arcFreq * u + t * band.arcDrift + band.seed) +
        band.arcAmp *
          0.35 *
          Math.sin(TAU * band.arcFreq * 2.4 * u - t * band.arcDrift * 1.7 + band.seed * 2.3) +
        band.foldAmp *
          (Math.abs(Math.sin(Math.PI * (band.foldFreq * u + t * band.foldDrift + band.seed * 0.37))) -
            0.64);
      const hemY = hemFrac * VOL_H;
      const surge =
        0.32 +
        Math.exp(-((u - p1) * (u - p1)) / 0.0144) +
        0.65 * Math.exp(-((u - p2) * (u - p2)) / 0.03);
      const coarse = valueNoise1D(u * 26 + band.seed * 13 + t * 0.09);
      const fine = valueNoise1D(u * 118 + band.seed * 7 - t * 0.21);
      const ray = Math.pow(coarse, 1.7) * 0.8 + Math.pow(fine, 3) * 0.55;
      const rayLen = Math.max(2, rayLenBase * (0.3 + 1.15 * coarse));
      const lineI = strength * band.gain * activity * (0.55 + 0.45 * surge) * 1.25;
      const curtainI = strength * band.gain * activity * surge * (0.1 + 0.95 * ray) * 0.55;

      const rowTop = Math.max(0, Math.floor(hemY - rayLen * 2.4));
      const rowBot = Math.min(VOL_H - 1, Math.ceil(hemY + 3));
      for (let iy = rowTop; iy <= rowBot; iy++) {
        const d = hemY - (iy + 0.5);
        let er: number;
        let eg: number;
        let eb: number;
        if (d < 0) {
          const e = lineI * Math.exp(d / 0.7);
          er = e * hBr;
          eg = e * hBg;
          eb = e * hBb;
        } else {
          const line = lineI * Math.exp(-(d * d) / 1.3);
          er = line * hBr;
          eg = line * hBg;
          eb = line * hBb;
          const hRel = d / rayLen;
          const curtain = curtainI * Math.exp(-hRel) * smoothstep(0.4, 2.2, d);
          if (curtain > 0.001) {
            let cr: number;
            let cg: number;
            let cb: number;
            if (hRel < 0.35) {
              const m = hRel / 0.35;
              cr = hMr + (aAr - hMr) * m;
              cg = hMg + (aAg - hMg) * m;
              cb = hMb + (aAb - hMb) * m;
            } else if (hRel < 1.1) {
              const m = (hRel - 0.35) / 0.75;
              cr = aAr + (aBr - aAr) * m;
              cg = aAg + (aBg - aAg) * m;
              cb = aAb + (aBb - aAb) * m;
            } else {
              const m = Math.min(1, (hRel - 1.1) / 1.3);
              cr = aBr + (aCr - aBr) * m;
              cg = aBg + (aCg - aBg) * m;
              cb = aBb + (aCb - aBb) * m;
            }
            er += curtain * cr;
            eg += curtain * cg;
            eb += curtain * cb;
          }
        }
        const idx = iy * VOL_W + ix;
        volR[idx] += er;
        volG[idx] += eg;
        volB[idx] += eb;
      }
    }
  }

  const out = volImg.data;
  for (let iy = 0; iy < VOL_H; iy++) {
    const skyFade = smoothstep(0.0, 0.08, iy / (VOL_H - 1));
    const rowOff = iy * VOL_W;
    for (let ix = 0; ix < VOL_W; ix++) {
      const idx = rowOff + ix;
      const pOff = idx << 2;
      const rr = (volR[idx] / 255) * skyFade;
      const gg = (volG[idx] / 255) * skyFade;
      const bb = (volB[idx] / 255) * skyFade;
      const maxLin = Math.max(rr, gg, bb);
      if (maxLin <= 0.004) {
        out[pOff] = 0;
        out[pOff + 1] = 0;
        out[pOff + 2] = 0;
        out[pOff + 3] = 0;
        continue;
      }
      const tone = 1 - Math.exp(-maxLin * 1.25);
      const scale = (tone / maxLin) * 255;
      out[pOff] = clamp255(rr * scale);
      out[pOff + 1] = clamp255(gg * scale);
      out[pOff + 2] = clamp255(bb * scale);
      out[pOff + 3] = clamp255(tone * 255);
    }
  }
  volCtx.putImageData(volImg, 0, 0);

  bloomCtx.clearRect(0, 0, BLOOM_W, BLOOM_H);
  bloomCtx.save();
  if ("filter" in bloomCtx) {
    bloomCtx.filter = "blur(3px)";
  }
  bloomCtx.drawImage(volCanvas, 0, 0, BLOOM_W, BLOOM_H);
  bloomCtx.restore();
}

function renderWaterSwells(
  t: number,
  spec: PolarSkyThemeSpec,
  waveNoise: Float32Array,
  swellImg: ImageData,
  swellCtx: CanvasRenderingContext2D,
): void {
  const out = swellImg.data;
  const [tr, tg, tb] = spec.waterTrough;
  const [sr, sg, sb] = spec.waterSwell;
  const [cr, cg, cb] = spec.auroraC;
  const auroraTint = spec.auroraStrength;

  for (let r = 0; r < SWELL_H; r++) {
    const v = (r + 0.5) / SWELL_H;
    const z = 1.35 / (v + 0.05);
    const ny = (((z * 0.14 + t * 0.095) % 1) + 1) % 1;
    const noiseRow = Math.floor(ny * NOISE_SIZE) & (NOISE_SIZE - 1);
    const driftU = Math.sin(z * 1.8 - t * 1.1) * 0.03 + t * 0.022;
    const swellWave = 0.5 + 0.5 * Math.sin(z * 3.8 - t * 2.1);
    const depthAlpha = 0.58 + 0.28 * v;
    const rowOff = r * SWELL_W;

    for (let c = 0; c < SWELL_W; c++) {
      const u = c / SWELL_W;
      const nx = (((u * (2.2 + 0.14 * z) + driftU) % 1) + 1) % 1;
      const noiseCol = Math.floor(nx * NOISE_SIZE) & (NOISE_SIZE - 1);
      const n = waveNoise[(noiseRow << 7) | noiseCol];
      const mottle = clamp01(n * 0.72 + swellWave * 0.28);
      const crest = smoothstep(0.32, 0.88, mottle);

      const violetMix =
        auroraTint > 0.3
          ? auroraTint * 0.24 * Math.max(0, Math.sin(u * TAU * 1.5 - t * 0.25 + z * 0.3))
          : 0;
      const litR = sr + (cr - sr) * violetMix;
      const litG = sg + (cg - sg) * violetMix;
      const litB = sb + (cb - sb) * violetMix;

      const pOff = (rowOff + c) << 2;
      out[pOff] = clamp255(tr + (litR - tr) * crest);
      out[pOff + 1] = clamp255(tg + (litG - tg) * crest);
      out[pOff + 2] = clamp255(tb + (litB - tb) * crest);
      out[pOff + 3] = clamp255(depthAlpha * (0.65 + 0.35 * crest) * 255);
    }
  }
  swellCtx.putImageData(swellImg, 0, 0);
}

function computePanoramaLayout(cssW: number, cssH: number): PanoramaLayout {
  const P = ANTARCTIC_ASCII_PANORAMA;
  const targetH = cssH * 0.49;
  const drawH = Math.max(targetH, cssW / P.aspect);
  const drawW = drawH * P.aspect;
  const drawX = 0;
  const drawY = cssH - drawH;
  const visibleW = Math.min(cssW, drawW);
  const horizonY = drawY + drawH * P.horizonRowFrac;
  return { drawX, drawY, drawW, drawH, visibleW, horizonY };
}

function paintSkyGradient(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  horizonY: number,
  spec: PolarSkyThemeSpec,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, cssH);
  const portalEndFrac = 0.24;
  const ridgeFrac = clamp01(Math.max(0.42, horizonY / Math.max(1, cssH)));

  // 0..24%: smooth cubic ease from exact underwater ocean floor into polar sky top
  const portalSteps = 5;
  for (let i = 0; i <= portalSteps; i++) {
    const u = i / portalSteps;
    const stop = u * portalEndFrac;
    const c = mixRgb(spec.oceanFloor, spec.skyTop, easeCubicInOut(u));
    grad.addColorStop(stop, rgbStr(c));
  }

  // 24%..ridge: smooth cubic ease from skyTop -> skyMid -> skyRidge
  const midFrac = portalEndFrac + (ridgeFrac - portalEndFrac) * 0.5;
  const upperMid = mixRgb(spec.skyTop, spec.skyMid, easeCubicInOut(0.55));
  grad.addColorStop(portalEndFrac + (midFrac - portalEndFrac) * 0.5, rgbStr(upperMid));
  grad.addColorStop(midFrac, rgbStr(spec.skyMid));

  const lowerMid = mixRgb(spec.skyMid, spec.skyRidge, easeCubicInOut(0.5));
  grad.addColorStop(midFrac + (ridgeFrac - midFrac) * 0.5, rgbStr(lowerMid));
  grad.addColorStop(ridgeFrac, rgbStr(spec.skyRidge));

  // Below ridge: deepen smoothly behind the translucent polar sea under-layer
  const seaStop = Math.min(0.99, ridgeFrac + 0.14);
  grad.addColorStop(seaStop, rgbStr(spec.seaUnder));
  grad.addColorStop(1, rgbStr(spec.seaUnder));

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cssW, cssH);
}

export function AntarcticFooterCanvas({ theme, paused = false }: AntarcticFooterCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useIsReducedMotion();
  const themeRef = useRef<TimeOfDayTheme>(theme);
  const pausedRef = useRef<boolean>(paused || reducedMotion);

  useEffect(() => {
    themeRef.current = theme;
    pausedRef.current = paused || reducedMotion;
  }, [theme, paused, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const P = ANTARCTIC_ASCII_PANORAMA;
    const { mask: seaMask, seaMaskCanvas } = buildPolarSeaMask();
    const waveNoise = buildTileableWaveNoise();
    const baseGlow = buildGlowSprite();

    // Offscreen volumetric aurora buffers + downscaled bloom
    const volCanvas = document.createElement("canvas");
    volCanvas.width = VOL_W;
    volCanvas.height = VOL_H;
    const volCtx = volCanvas.getContext("2d");
    const volImg = volCtx ? volCtx.createImageData(VOL_W, VOL_H) : null;
    const volR = new Float32Array(VOL_W * VOL_H);
    const volG = new Float32Array(VOL_W * VOL_H);
    const volB = new Float32Array(VOL_W * VOL_H);

    const bloomCanvas = document.createElement("canvas");
    bloomCanvas.width = BLOOM_W;
    bloomCanvas.height = BLOOM_H;
    const bloomCtx = bloomCanvas.getContext("2d");

    // Offscreen textured water swell & composite reflection buffers
    const swellCanvas = document.createElement("canvas");
    swellCanvas.width = SWELL_W;
    swellCanvas.height = SWELL_H;
    const swellCtx = swellCanvas.getContext("2d");
    const swellImg = swellCtx ? swellCtx.createImageData(SWELL_W, SWELL_H) : null;

    const waterFxCanvas = document.createElement("canvas");
    const waterFxCtx = waterFxCanvas.getContext("2d");

    const panoramaCache = new Map<TimeOfDayTheme, HTMLCanvasElement>();
    const asciiAtlasCache = new Map<TimeOfDayTheme, HTMLCanvasElement>();
    const sparkGlowCache = new Map<TimeOfDayTheme, HTMLCanvasElement>();
    const dotPatternCache = new Map<TimeOfDayTheme, CanvasPattern | null>();

    const getThemeAssets = (tKey: TimeOfDayTheme) => {
      let pano = panoramaCache.get(tKey);
      if (!pano) {
        pano = buildPanoramaCanvas(tKey);
        panoramaCache.set(tKey, pano);
      }
      let atlas = asciiAtlasCache.get(tKey);
      if (!atlas) {
        atlas = buildAsciiAtlas(POLAR_THEMES[tKey]);
        asciiAtlasCache.set(tKey, atlas);
      }
      let sparkGlow = sparkGlowCache.get(tKey);
      if (!sparkGlow) {
        sparkGlow = buildTintedGlowSprite(baseGlow, POLAR_THEMES[tKey].sparkColor);
        sparkGlowCache.set(tKey, sparkGlow);
      }
      return { pano, atlas, sparkGlow };
    };

    const rand = mulberry32(20261122);

    const stars: StarPoint[] = [];
    for (let i = 0; i < 88; i++) {
      stars.push({
        nx: rand(),
        ny: 0.08 + rand() * 0.5,
        phase: rand() * Math.PI * 2,
        speed: 0.75 + rand() * 1.45,
        size: 0.9 + rand() * 1.25,
        sparkle: rand() > 0.72,
      });
    }

    const skyShimmers: SkyShimmerPoint[] = [];
    for (let i = 0; i < 76; i++) {
      skyShimmers.push({
        nx: rand(),
        ny: 0.12 + rand() * 0.48,
        phase: rand() * Math.PI * 2,
        speed: 0.55 + rand() * 0.95,
        glyph: SKY_SHIMMER_IDX[Math.floor(rand() * SKY_SHIMMER_IDX.length)],
      });
    }

    const bubbles: PortalBubble[] = [];
    for (let i = 0; i < 26; i++) {
      bubbles.push({
        nx: rand(),
        ny: 0.01 + rand() * 0.17,
        vy: 0.011 + rand() * 0.014,
        swayPhase: rand() * Math.PI * 2,
        swayAmp: 0.004 + rand() * 0.007,
        radius: 1.5 + rand() * 2.3,
        alpha: 0.2 + rand() * 0.32,
      });
    }

    const flakes: PolarFlake[] = [];
    for (let i = 0; i < 52; i++) {
      flakes.push({
        nx: rand(),
        ny: 0.14 + rand() * 0.82,
        vx: 0.005 + rand() * 0.011,
        vy: 0.014 + rand() * 0.02,
        swayPhase: rand() * Math.PI * 2,
        swayAmp: 0.004 + rand() * 0.008,
        glyph: SNOW_FLAKE_IDX[rand() > 0.66 ? 0 : rand() > 0.34 ? 1 : 2],
        alpha: 0.44 + rand() * 0.42,
      });
    }

    let cssW = 0;
    let cssH = 0;
    let dpr = 1;
    let layout: PanoramaLayout = computePanoramaLayout(1280, 760);
    let microAsciiCanvas: HTMLCanvasElement | null = null;
    let cachedLayerKey = "";
    let seaRipples: SeaRippleCell[] = [];
    let waterSparkles: WaterSparklePoint[] = [];

    let isVisible = true;
    let rafId = 0;
    let lastFrameTime = performance.now();
    let simTime = 1.8;

    const rebuildSeaPoints = (currentLayout: PanoramaLayout) => {
      const nextRipples: SeaRippleCell[] = [];
      const visibleColFracMax = Math.min(1, currentLayout.visibleW / Math.max(1, currentLayout.drawW));
      const rRand = mulberry32(84211);

      const stepX = 11;
      const stepY = 10;
      for (let py = 0; py < currentLayout.drawH; py += stepY) {
        const rowFrac = (py + 0.5) / currentLayout.drawH;
        const srcR = Math.min(P.rows - 1, Math.floor(rowFrac * P.rows));
        if (srcR < SEA_ROW_MIN || srcR > SEA_ROW_MAX) continue;

        for (let px = 0; px < currentLayout.visibleW; px += stepX) {
          const colFrac = (px + 0.5) / currentLayout.drawW;
          if (colFrac >= visibleColFracMax) continue;
          const srcC = Math.min(P.cols - 1, Math.floor(colFrac * P.cols));
          if (!seaMask[srcR * P.cols + srcC]) continue;

          const h = rRand();
          if (h < 0.32) continue;
          nextRipples.push({
            colFrac,
            rowFrac,
            phase: h * Math.PI * 2,
            hash: h,
          });
        }
      }
      seaRipples = nextRipples;

      const nextSparkles: WaterSparklePoint[] = [];
      if (nextRipples.length > 0) {
        const sRand = mulberry32(55109);
        const count = Math.min(30, Math.max(12, Math.floor(nextRipples.length / 18)));
        for (let i = 0; i < count; i++) {
          const pick = nextRipples[Math.floor(sRand() * nextRipples.length)];
          nextSparkles.push({
            colFrac: pick.colFrac,
            rowFrac: pick.rowFrac,
            phase: sRand() * Math.PI * 2,
            speed: 1.3 + sRand() * 1.9,
            radius: 7 + sRand() * 10,
          });
        }
      }
      waterSparkles = nextSparkles;
    };

    const ensureCachedMicroLayer = (tKey: TimeOfDayTheme) => {
      const nextKey = `${tKey}:${cssW}x${cssH}@${dpr}`;
      if (cachedLayerKey === nextKey && microAsciiCanvas) return;
      cachedLayerKey = nextKey;
      layout = computePanoramaLayout(cssW, cssH);
      microAsciiCanvas = buildMicroAsciiCanvas(
        layout.visibleW,
        layout.drawW,
        layout.drawH,
        dpr,
        tKey,
      );
      const wFxW = Math.max(2, Math.round(layout.visibleW));
      const wFxH = Math.max(2, Math.round(layout.drawH));
      if (waterFxCanvas.width !== wFxW || waterFxCanvas.height !== wFxH) {
        waterFxCanvas.width = wFxW;
        waterFxCanvas.height = wFxH;
      }
      rebuildSeaPoints(layout);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(320, Math.round(rect.width));
      const nextH = Math.max(480, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);

      if (nextW === cssW && nextH === cssH && nextDpr === dpr) return;
      cssW = nextW;
      cssH = nextH;
      dpr = nextDpr;

      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cachedLayerKey = "";
    };

    const renderFrame = (t: number) => {
      if (cssW === 0 || cssH === 0) return;
      const active = themeRef.current;
      const spec = POLAR_THEMES[active];
      ensureCachedMicroLayer(active);
      const { pano, atlas, sparkGlow } = getThemeAssets(active);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      // =======================================================================
      // LAYER 1: SWEEPING 4-THEME POLAR SKY + VOLUMETRIC AURORA + STARS
      // =======================================================================
      paintSkyGradient(ctx, cssW, cssH, layout.horizonY, spec);

      const skyBandH = Math.max(140, layout.horizonY + 14);
      const hasAurora =
        spec.auroraStrength > 0.02 && volCtx !== null && volImg !== null && bloomCtx !== null;

      if (hasAurora && volCtx && volImg && bloomCtx) {
        renderVolumetricAurora(t, spec, volR, volG, volB, volImg, volCtx, volCanvas, bloomCtx);

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, cssW, layout.horizonY + 12);
        ctx.clip();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 0.9;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(volCanvas, 0, 0, cssW, skyBandH);
        ctx.globalAlpha = 0.55;
        ctx.drawImage(bloomCanvas, 0, 0, cssW, skyBandH);

        // aurora.py renders the light as text: sample the aurora field onto an ASCII grid
        // so the rays read as columns of ':', '|' and '1' glyphs.
        ctx.globalCompositeOperation = "lighter";
        const cellsX = Math.ceil(cssW / AURORA_CELL_W);
        const cellsY = Math.ceil(Math.min(skyBandH, layout.horizonY + 12) / AURORA_CELL_H);
        const sxScale = VOL_W / cssW;
        const syScale = VOL_H / skyBandH;
        for (let cy = 0; cy < cellsY; cy++) {
          const py = (cy + 0.5) * AURORA_CELL_H;
          const vy = Math.min(VOL_H - 1, Math.floor(py * syScale));
          const rowOff = vy * VOL_W;
          for (let cx = 0; cx < cellsX; cx++) {
            const px = (cx + 0.5) * AURORA_CELL_W;
            const vIdx = rowOff + Math.min(VOL_W - 1, Math.floor(px * sxScale));
            const lin = Math.max(volR[vIdx], volG[vIdx], volB[vIdx]) / 255;
            if (lin < 0.07) continue;
            const gi = lin < 0.16 ? 0 : lin < 0.32 ? 1 : lin < 0.62 ? 2 : 3;
            ctx.globalAlpha = clamp01(0.25 + lin * 0.9) * 0.8;
            ctx.drawImage(
              atlas,
              AURORA_GLYPH_IDX[gi] * GLYPH_W,
              4 * GLYPH_H,
              GLYPH_W,
              GLYPH_H,
              cx * AURORA_CELL_W - 1.5,
              cy * AURORA_CELL_H - 1,
              GLYPH_W,
              GLYPH_H,
            );
          }
        }
        ctx.restore();
      }

      // Faint dotted "letters" texture across the night sky (aurora.py's text grid)
      if (spec.starStrength > 0.2) {
        let dotPattern = dotPatternCache.get(active);
        if (dotPattern === undefined) {
          const tile = document.createElement("canvas");
          tile.width = AURORA_CELL_W;
          tile.height = AURORA_CELL_H;
          const tg = tile.getContext("2d");
          if (tg) {
            tg.fillStyle = rgbStr(spec.skyShimmerColor, 0.9);
            tg.fillRect(3, 5, 1, 1);
          }
          dotPattern = ctx.createPattern(tile, "repeat");
          dotPatternCache.set(active, dotPattern);
        }
        if (dotPattern) {
          ctx.save();
          ctx.globalAlpha = 0.1 * spec.starStrength;
          ctx.fillStyle = dotPattern;
          const dotTop = cssH * 0.16;
          ctx.fillRect(0, dotTop, cssW, Math.max(0, layout.horizonY - dotTop));
          ctx.restore();
        }
      }

      // Twinkling polar stars + 4-point '+' sparkles (NO sun and NO moon)
      if (spec.starStrength > 0.02) {
        const [sr, sg, sb] = spec.starColor;
        const maxStarY = layout.horizonY - 8;
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const sy = s.ny * cssH;
          if (sy >= maxStarY) continue;
          const portalFade = smoothstep(0.08, 0.2, s.ny);
          const horizonFade = 1 - smoothstep(maxStarY - 90, maxStarY, sy);
          const tw = 0.36 + 0.64 * Math.sin(t * s.speed + s.phase);
          const alpha = spec.starStrength * portalFade * horizonFade * tw * 0.92;
          if (alpha < 0.05) continue;

          const sx = s.nx * cssW;
          ctx.fillStyle = `rgba(${sr},${sg},${sb},${alpha.toFixed(2)})`;
          if (s.sparkle && tw > 0.58) {
            const arm = s.size * 2.7;
            ctx.fillRect(sx - arm, sy - 0.5, arm * 2, 1);
            ctx.fillRect(sx - 0.5, sy - arm, 1, arm * 2);
            ctx.fillRect(sx - 1, sy - 1, 2, 2);
          } else {
            ctx.fillRect(sx - s.size * 0.55, sy - s.size * 0.55, s.size * 1.15, s.size * 1.15);
          }
        }
      }

      // Occasional delicate diagonal shooting star (night only)
      if (active === "night") {
        const period = 9.5;
        const cycleIdx = Math.floor(t / period);
        const phase = t - cycleIdx * period;
        if (phase >= 0 && phase < 0.95) {
          const u = phase / 0.95;
          const seedFrac = ((Math.sin(cycleIdx * 12.9898) * 43758.5453) % 1 + 1) % 1;
          const startX = cssW * (0.18 + seedFrac * 0.45);
          const startY = cssH * (0.13 + ((seedFrac * 1.7) % 1) * 0.14);
          const travelX = cssW * 0.19;
          const travelY = cssH * 0.11;
          const headX = startX + travelX * u;
          const headY = startY + travelY * u;
          const tailLen = 0.22;
          const uTail = Math.max(0, u - tailLen);
          const tailX = startX + travelX * uTail;
          const tailY = startY + travelY * uTail;
          const meteorAlpha = Math.sin(Math.PI * u) * 0.82;

          if (headY < layout.horizonY - 14 && meteorAlpha > 0.03) {
            ctx.save();
            const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
            grad.addColorStop(0, "rgba(180,248,255,0)");
            grad.addColorStop(0.65, `rgba(180,248,255,${(meteorAlpha * 0.45).toFixed(3)})`);
            grad.addColorStop(1, `rgba(240,255,255,${meteorAlpha.toFixed(3)})`);
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(tailX, tailY);
            ctx.lineTo(headX, headY);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // Delicate Slide-1-style quiet sky ASCII shimmer (pre-rendered GPU glyph atlas)
      const maxShimmerY = layout.horizonY - 12;
      ctx.save();
      for (let i = 0; i < skyShimmers.length; i++) {
        const sh = skyShimmers[i];
        const sy = sh.ny * cssH;
        if (sy >= maxShimmerY) continue;
        const pulse = 0.5 + 0.5 * Math.sin(t * sh.speed + sh.phase);
        if (pulse < 0.42) continue;
        const portalFade = smoothstep(0.12, 0.24, sh.ny);
        const ridgeFade = 1 - smoothstep(maxShimmerY - 70, maxShimmerY, sy);
        const alpha = clamp01(((pulse - 0.42) / 0.58) * portalFade * ridgeFade * 0.72);
        if (alpha < 0.05) continue;

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          atlas,
          sh.glyph * GLYPH_W,
          0,
          GLYPH_W,
          GLYPH_H,
          Math.round(sh.nx * cssW - GLYPH_W * 0.5),
          Math.round(sy - GLYPH_H * 0.5),
          GLYPH_W,
          GLYPH_H,
        );
      }
      ctx.restore();

      // =======================================================================
      // LAYER 2: RAZOR-SHARP HD 360x104 TRUE-COLOR PANORAMA UNDER-LAYER
      // =======================================================================
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 0.84;
      ctx.drawImage(pano, layout.drawX, layout.drawY, layout.drawW, layout.drawH);
      ctx.restore();

      // =======================================================================
      // LAYER 3: ULTRA-FINE SLIDE-1 MICRO-ASCII OVERLAY (CACHED OFFSCREEN)
      // =======================================================================
      if (microAsciiCanvas) {
        ctx.save();
        ctx.globalAlpha = 0.64;
        ctx.drawImage(
          microAsciiCanvas,
          layout.drawX,
          layout.drawY,
          layout.visibleW,
          layout.drawH,
        );
        ctx.restore();
      }

      // =======================================================================
      // LAYER 4: TEXTURED REFLECTIVE POLAR SEA (STRICTLY MASKED TO OPEN WATER)
      // =======================================================================
      if (waterFxCtx && swellCtx && swellImg && waterFxCanvas.width > 0 && waterFxCanvas.height > 0) {
        const wFxW = waterFxCanvas.width;
        const wFxH = waterFxCanvas.height;
        const yTop = (SEA_ROW_MIN / P.rows) * layout.drawH;
        const yBot = ((SEA_ROW_MAX + 1) / P.rows) * layout.drawH;
        const waterH = Math.max(8, yBot - yTop);

        waterFxCtx.clearRect(0, 0, wFxW, wFxH);

        // Pass B: Textured mottled aurora.py water swells (perspective-foreshortened)
        renderWaterSwells(t, spec, waveNoise, swellImg, swellCtx);
        waterFxCtx.drawImage(swellCanvas, 0, yTop, wFxW, waterH);

        // Pass A: Live vertically mirrored aurora & sky reflection across 20 wave-displaced strips
        const numStrips = 20;
        const stripH = waterH / numStrips;
        waterFxCtx.save();
        waterFxCtx.globalCompositeOperation = "screen";
        for (let s = 0; s < numStrips; s++) {
          const vm = (s + 0.5) / numStrips;
          const z = 1.35 / (vm + 0.05);
          const dxShift = Math.sin(z * 2.4 - t * 1.9 + s * 0.65) * (1.5 + 4.8 * vm);
          const dy = yTop + (s / numStrips) * waterH;
          const dh = stripH + 1;

          if (hasAurora) {
            const srcNormBot = 1 - (s / numStrips) * 0.85;
            const srcNormTop = 1 - ((s + 1) / numStrips) * 0.85;
            const sy = Math.max(0, srcNormTop * VOL_H);
            const sh = Math.max(1, (srcNormBot - srcNormTop) * VOL_H);

            waterFxCtx.save();
            waterFxCtx.translate(dxShift, dy + dh);
            waterFxCtx.scale(1, -1);
            waterFxCtx.globalAlpha = (0.44 + 0.24 * (1 - vm)) * spec.auroraStrength;
            waterFxCtx.drawImage(volCanvas, 0, sy, VOL_W, sh, 0, 0, wFxW, dh);

            const bSy = Math.max(0, srcNormTop * BLOOM_H);
            const bSh = Math.max(1, (srcNormBot - srcNormTop) * BLOOM_H);
            waterFxCtx.globalAlpha = 0.34 * spec.auroraStrength;
            waterFxCtx.drawImage(bloomCanvas, 0, bSy, BLOOM_W, bSh, 0, 0, wFxW, dh);
            waterFxCtx.restore();
          } else {
            const skyAlpha = (0.14 + 0.1 * Math.sin(z * 1.6 - t * 1.2)) * (1 - vm * 0.65);
            if (skyAlpha > 0.02) {
              waterFxCtx.fillStyle = rgbStr(spec.skyRidge, skyAlpha);
              waterFxCtx.fillRect(dxShift, dy, wFxW, dh);
            }
          }
        }
        waterFxCtx.restore();

        // Pass C: Crisp vertical ASCII reflection streaks (:, ;, |, 1) + horizontal wave ripples (~, =, -, +, *)
        waterFxCtx.save();
        for (let i = 0; i < seaRipples.length; i++) {
          const cell = seaRipples[i];
          const px = Math.round(cell.colFrac * layout.drawW - GLYPH_W * 0.5);
          const py = Math.round(cell.rowFrac * layout.drawH - GLYPH_H * 0.5);

          const wave = Math.sin(t * 2.0 + cell.colFrac * 42.0 - cell.rowFrac * 18.0 + cell.phase);
          if (wave >= 0.22) {
            const strength = (wave - 0.22) / 0.78;
            const glyph =
              WAVE_RIPPLE_IDX[
                Math.min(
                  WAVE_RIPPLE_IDX.length - 1,
                  Math.floor((cell.hash * 4 + strength * 3) % WAVE_RIPPLE_IDX.length),
                )
              ];
            waterFxCtx.globalAlpha = clamp01(0.28 + strength * 0.52);
            waterFxCtx.drawImage(
              atlas,
              glyph * GLYPH_W,
              GLYPH_H,
              GLYPH_W,
              GLYPH_H,
              px,
              py,
              GLYPH_W,
              GLYPH_H,
            );
          }

          const streakWave = Math.sin(
            t * 2.4 + cell.colFrac * 48.0 - cell.rowFrac * 13.0 + cell.phase * 1.37,
          );
          if (streakWave >= 0.36) {
            const sStrength = (streakWave - 0.36) / 0.64;
            const sGlyph =
              WATER_STREAK_IDX[
                Math.min(
                  WATER_STREAK_IDX.length - 1,
                  Math.floor((cell.hash * 5 + sStrength * 2) % WATER_STREAK_IDX.length),
                )
              ];
            const streakAlpha =
              clamp01(0.22 + sStrength * 0.56) * (0.45 + 0.55 * spec.auroraStrength);
            if (streakAlpha > 0.08) {
              waterFxCtx.globalAlpha = streakAlpha;
              waterFxCtx.drawImage(
                atlas,
                sGlyph * GLYPH_W,
                3 * GLYPH_H,
                GLYPH_W,
                GLYPH_H,
                px,
                py,
                GLYPH_W,
                GLYPH_H,
              );
            }
          }
        }
        waterFxCtx.restore();

        // Pass D: Strict sea masking (zero overlap on 6 Emperor Penguins, snow floes, or glaciers)
        waterFxCtx.save();
        waterFxCtx.globalCompositeOperation = "destination-in";
        waterFxCtx.imageSmoothingEnabled = true;
        waterFxCtx.drawImage(seaMaskCanvas, 0, 0, layout.drawW, layout.drawH);
        waterFxCtx.restore();

        ctx.save();
        ctx.globalAlpha = 0.8;
        ctx.drawImage(
          waterFxCanvas,
          layout.drawX,
          layout.drawY,
          layout.visibleW,
          layout.drawH,
        );
        ctx.restore();
      }

      // Additive coreGlow water sparkles strictly inside polar sea cells
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < waterSparkles.length; i++) {
        const sp = waterSparkles[i];
        const pulse = 0.35 + 0.65 * Math.sin(t * sp.speed + sp.phase);
        const alpha = clamp01(pulse * 0.42);
        if (alpha < 0.08) continue;

        const sx = layout.drawX + sp.colFrac * layout.drawW;
        const sy = layout.drawY + sp.rowFrac * layout.drawH;
        const r = sp.radius * (0.78 + 0.35 * pulse);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sparkGlow, sx - r, sy - r, r * 2, r * 2);
      }
      ctx.restore();

      // Delicate rising ocean-portal bubbles (top 0..18%)
      for (let i = 0; i < bubbles.length; i++) {
        const b = bubbles[i];
        const cycleY = ((b.ny - t * b.vy) % 0.18 + 0.18) % 0.18;
        const bx = ((b.nx + Math.sin(t * 0.85 + b.swayPhase) * b.swayAmp) % 1 + 1) % 1;
        const fadeTop = smoothstep(0.01, 0.05, cycleY);
        const fadePortal = 1 - smoothstep(0.13, 0.18, cycleY);
        const alpha = b.alpha * fadeTop * fadePortal;
        if (alpha < 0.02) continue;

        const px = bx * cssW;
        const py = cycleY * cssH;
        ctx.strokeStyle = rgbStr(spec.bubbleColor, alpha);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, b.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = rgbStr(spec.bubbleColor, alpha * 0.68);
        ctx.beginPath();
        ctx.arc(px - b.radius * 0.32, py - b.radius * 0.32, Math.max(0.6, b.radius * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }

      // Softly falling polar snow particles across sky & Antarctic coast
      const flakeSpan = 0.82; // 0.14 .. 0.96
      ctx.save();
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        const fy = 0.14 + (((f.ny - 0.14 + t * f.vy) % flakeSpan + flakeSpan) % flakeSpan);
        const fx = ((f.nx + t * f.vx + Math.sin(t * 0.72 + f.swayPhase) * f.swayAmp) % 1 + 1) % 1;
        const fadeIn = smoothstep(0.14, 0.21, fy);
        const fadeOut = 1 - smoothstep(0.9, 0.96, fy);
        const alpha = f.alpha * fadeIn * fadeOut;
        if (alpha < 0.04) continue;

        ctx.globalAlpha = alpha;
        ctx.drawImage(
          atlas,
          f.glyph * GLYPH_W,
          2 * GLYPH_H,
          GLYPH_W,
          GLYPH_H,
          fx * cssW - GLYPH_W * 0.5,
          fy * cssH - GLYPH_H * 0.5,
          GLYPH_W,
          GLYPH_H,
        );
      }
      ctx.restore();
    };

    resize();
    renderFrame(simTime);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            resize();
            renderFrame(simTime);
          })
        : null;
    resizeObserver?.observe(canvas);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isVisible = entry.isIntersecting;
              if (isVisible && !pausedRef.current && rafId === 0) {
                lastFrameTime = performance.now();
                rafId = window.requestAnimationFrame(tick);
              }
            },
            { rootMargin: "120px 0px" },
          )
        : null;
    intersectionObserver?.observe(canvas);

    const tick = (now: number) => {
      rafId = 0;
      if (pausedRef.current || !isVisible) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      simTime += dt;
      renderFrame(simTime);
      rafId = window.requestAnimationFrame(tick);
    };

    if (!pausedRef.current) {
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
    };
  }, [theme, paused, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="pc-polar-footer__canvas"
      aria-hidden="true"
      data-testid="antarctic-footer-canvas"
    />
  );
}
