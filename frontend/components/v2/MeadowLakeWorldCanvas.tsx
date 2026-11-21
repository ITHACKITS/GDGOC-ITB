"use client";

import React, { useEffect, useRef } from "react";
import { useIsReducedMotion } from "./PostcardArt";
import {
  WORLD_THEME_PALETTES,
  type Rgb,
  type TimeOfDayTheme,
  type WorldThemePalette,
} from "@/lib/v2/time-theme";
import {
  LANDMARK_ASCII_GRIDS,
  TREE_ASCII_GRIDS,
  type LandmarkKey,
  type TreeSpeciesKey,
  type TrueColorAsciiSprite,
} from "@/lib/v2/landmark-ascii-data";
import { SCENE_EXTRA_ASCII_GRIDS } from "@/lib/v2/scene-extras-ascii-data";
import {
  UNDERWATER_CREATURE_ANIMS,
  type AnimatedTrueColorAsciiSprite,
  type UnderwaterCreatureKey,
} from "@/lib/v2/underwater-ascii-data";

export interface MeadowLakeWorldCanvasProps {
  theme?: TimeOfDayTheme;
  /** False during initial clock/?theme= hydration so the palette snaps immediately; true on interactive theme toggle. */
  smoothThemeTransition?: boolean;
  /** Direct DOM refs for zero-rerender, frame-locked split-surface dive parallax sync. */
  heroStageRef?: React.RefObject<HTMLDivElement | null>;
  heroCtaRef?: React.RefObject<HTMLDivElement | null>;
  scrollCueRef?: React.RefObject<HTMLDivElement | null>;
  diveCtaRef?: React.RefObject<HTMLDivElement | null>;
}

interface StarSpec {
  nx: number;
  ny: number;
  size: number;
  phase: number;
  speed: number;
  sparkle: boolean;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  len: number;
}

interface SparkSpec {
  nx: number;
  z: number;
  phase: number;
  speed: number;
  radius: number;
  driftAmp: number;
  dimOnly: boolean;
}

interface ClickBurst {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  rgb: Rgb;
}

interface GustRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

interface FallingFoliageParticle {
  kind: "maple" | "sakura";
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  shadeIdx: number;
  landingDepth: number;
  age: number;
}

interface MutablePalette {
  zenith: [number, number, number];
  skyline: [number, number, number];
  haze: [number, number, number];
  cloudDark: [number, number, number];
  cloudLit: [number, number, number];
  celestialCore: [number, number, number];
  celestialHalo: [number, number, number];
  celestialX: number;
  celestialY: number;
  celestialScale: number;
  treeFar: [number, number, number];
  treeNear: [number, number, number];
  groundDark: [number, number, number];
  groundLight: [number, number, number];
  gustLight: [number, number, number];
  bladeDark: [number, number, number];
  bladeMid: [number, number, number];
  bladeLight: [number, number, number];
  stalkColor: [number, number, number];
  flowerMul: [number, number, number];
  flowerLift: [number, number, number];
  sparkColor: [number, number, number];
  starStrength: number;
  shootingStarStrength: number;
  bloomStrength: number;
  cloudDimRange: number;
  asciiBrightDarken: number;
  asciiLift: number;
  asciiAlpha: number;
}

// 22 crisp monospace glyphs pre-rendered into 10x13px GPU sprite atlas (zero per-frame fillText!)
const ATLAS_GLYPHS = ".:;-~=+*%#08@WM|/\\vyto";
const GLYPH_W = 10;
const GLYPH_H = 13;

const SKY_QUIET_IDX = [0, 1, 2] as const;
const SKY_RIM_IDX = [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
const SHORE_IDX = [15, 1, 2, 4, 5] as const;
const WATER_REFLECT_IDX = [1, 2, 15, 1, 15] as const; // ':', ';', '|' vertical reflection streaks
const WATER_WAVE_IDX = [0, 3, 4, 5, 6, 4, 5] as const; // '.', '-', '~', '=', '+' horizontal wave crests
const WATER_SUNPATH_IDX = [4, 5, 6, 7, 12] as const; // '~', '=', '+', '*', '@' sunlit/moonlit water shimmer
const DIVE_FOAM_IDX = [5, 4, 7, 8, 12] as const; // '=', '~', '*', '#', '@' frothy split-surface meniscus
const DIVE_CAUSTIC_IDX = [15, 1, 2, 6, 7, 4] as const; // '|', ':', ';', '+', '*', '~' volumetric light shafts
const DIVE_CURRENT_IDX = [4, 3, 0, 1, 2] as const; // '~', '-', '.', ':', ';' deep ocean swells & currents

const NOISE_SIZE = 128;
const NOISE_MASK = 127;
const HORIZON_FRAC = 0.56; // 56% sweeping sky + 10-monument world skyline, 44% aurora.py rippling ocean
const Z_NEAR = 1.18;
const Z_FAR = 18.0;
const INV_NEAR = 1 / Z_NEAR;
const INV_FAR = 1 / Z_FAR;
const INV_RANGE = INV_NEAR - INV_FAR;
const NUM_REFLECT_STRIPS = 36;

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
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/** In-place radix-2 Cooley-Tukey 1D FFT (power-of-2 length). */
function fft1d(re: Float32Array, im: Float32Array, inverse: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (sign * 2 * Math.PI) / len;
    const wLenR = Math.cos(ang);
    const wLenI = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wR = 1;
      let wI = 0;
      for (let j = 0; j < half; j++) {
        const uR = re[i + j];
        const uI = im[i + j];
        const vR = re[i + j + half] * wR - im[i + j + half] * wI;
        const vI = re[i + j + half] * wI + im[i + j + half] * wR;
        re[i + j] = uR + vR;
        im[i + j] = uI + vI;
        re[i + j + half] = uR - vR;
        im[i + j + half] = uI - vI;
        const nextR = wR * wLenR - wI * wLenI;
        wI = wR * wLenI + wI * wLenR;
        wR = nextR;
      }
    }
  }
  if (inverse) {
    const invN = 1 / n;
    for (let i = 0; i < n; i++) {
      re[i] *= invN;
      im[i] *= invN;
    }
  }
}

/**
 * Generates a seamlessly tileable 2D 1/f^beta spectral noise texture whose values are
 * rank-equalized to uniform [0, 1], powering both volumetric sky clouds and aurora.py ocean wave patches.
 */
function buildSpectralCloudNoise(size: number, beta: number, seed: number): Float32Array {
  const rand = mulberry32(seed);
  const total = size * size;
  const re = new Float32Array(total);
  const im = new Float32Array(total);

  const gauss = (): number => {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };

  const half = size >> 1;
  for (let y = 0; y < size; y++) {
    const fy = y <= half ? y : y - size;
    const rowOff = y * size;
    for (let x = 0; x < size; x++) {
      const fx = x <= half ? x : x - size;
      if (fx === 0 && fy === 0) continue;
      const k = Math.hypot(fx, fy);
      const amp = 1 / Math.pow(k, beta);
      re[rowOff + x] = gauss() * amp;
      im[rowOff + x] = gauss() * amp;
    }
  }

  const rowR = new Float32Array(size);
  const rowI = new Float32Array(size);
  for (let y = 0; y < size; y++) {
    const off = y * size;
    for (let x = 0; x < size; x++) {
      rowR[x] = re[off + x];
      rowI[x] = im[off + x];
    }
    fft1d(rowR, rowI, true);
    for (let x = 0; x < size; x++) {
      re[off + x] = rowR[x];
      im[off + x] = rowI[x];
    }
  }

  const colR = new Float32Array(size);
  const colI = new Float32Array(size);
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) {
      colR[y] = re[y * size + x];
      colI[y] = im[y * size + x];
    }
    fft1d(colR, colI, true);
    for (let y = 0; y < size; y++) {
      re[y * size + x] = colR[y];
    }
  }

  const order = new Int32Array(total);
  for (let i = 0; i < total; i++) order[i] = i;
  order.sort((a, b) => re[a] - re[b]);

  const out = new Float32Array(total);
  const denom = Math.max(1, total - 1);
  for (let rank = 0; rank < total; rank++) {
    out[order[rank]] = rank / denom;
  }
  return out;
}

/** Zero-modulo bitmask bilinear sampler for 128x128 power-of-2 spectral textures. */
function sampleTile128(tex: Float32Array, u: number, v: number): number {
  const fx = u * NOISE_SIZE;
  const fy = v * NOISE_SIZE;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const x0 = ix & NOISE_MASK;
  const y0 = iy & NOISE_MASK;
  const x1 = (x0 + 1) & NOISE_MASK;
  const y1 = (y0 + 1) & NOISE_MASK;
  const tx = fx - ix;
  const ty = fy - iy;
  const r0 = y0 << 7;
  const r1 = y1 << 7;
  const a = tex[r0 + x0] + (tex[r0 + x1] - tex[r0 + x0]) * tx;
  const b = tex[r1 + x0] + (tex[r1 + x1] - tex[r1 + x0]) * tx;
  return a + (b - a) * ty;
}

/**
 * Pre-renders a 9-row theme-harmonized monospace ASCII glyph sprite atlas (220x117px).
 * Rows 0..3 cover sky & horizon shoreline; rows 4..8 cover aurora.py water reflection & wave crests.
 */
function buildAsciiAtlas(p: WorldThemePalette): HTMLCanvasElement {
  const numGlyphs = ATLAS_GLYPHS.length;
  const numRows = 9;
  const c = document.createElement("canvas");
  c.width = numGlyphs * GLYPH_W;
  c.height = numRows * GLYPH_H;
  const g = c.getContext("2d");
  if (!g) return c;

  const isDay = p.asciiBrightDarken > 0.15;
  const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
    clamp255(a[0] + (b[0] - a[0]) * t),
    clamp255(a[1] + (b[1] - a[1]) * t),
    clamp255(a[2] + (b[2] - a[2]) * t),
  ];
  const lift = (a: Rgb, amt: number): Rgb => [
    clamp255(a[0] + amt),
    clamp255(a[1] + amt),
    clamp255(a[2] + amt),
  ];
  const scale = (a: Rgb, k: number): Rgb => [
    clamp255(a[0] * k),
    clamp255(a[1] * k),
    clamp255(a[2] * k),
  ];

  const rowSpecs: ReadonlyArray<readonly [Rgb, number]> = [
    // 0: quiet clear-sky shimmer
    [isDay ? scale(p.skyline, 0.78) : lift(p.skyline, 44), isDay ? 0.36 : 0.46],
    // 1: mid-lit cloud rim
    [isDay ? mix(p.cloudDark, p.cloudLit, 0.35) : mix(p.cloudDark, p.cloudLit, 0.74), isDay ? 0.74 : 0.82],
    // 2: blazing bright cloud rim / sun-moon corona
    [isDay ? scale(p.cloudLit, 0.72) : lift(p.cloudLit, 28), isDay ? 0.86 : 0.96],
    // 3: horizon haze / shoreline water-edge mist
    [isDay ? scale(p.haze, 0.76) : lift(p.haze, 34), 0.72],
    // 4: vertical water mirror reflection streaks (|, :, ;)
    [lift(p.bladeMid, isDay ? 24 : 38), isDay ? 0.62 : 0.74],
    // 5: aurora.py luminous perspective wave patches (~, -, =, +)
    [lift(p.gustLight, isDay ? 18 : 34), isDay ? 0.78 : 0.88],
    // 6: sunlit / moonlit water shimmer column (*, +, ~, @)
    [mix(p.celestialHalo, p.celestialCore, 0.56), 0.94],
    // 7: subtle deep-water trough ripple (., :, -)
    [lift(p.groundLight, isDay ? 22 : 34), isDay ? 0.54 : 0.64],
    // 8: luminous ocean glint / spark accent
    [lift(p.sparkColor, 20), 0.92],
  ];

  g.font = `600 11px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";

  for (let row = 0; row < numRows; row++) {
    const [rgb, alpha] = rowSpecs[row];
    g.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha.toFixed(2)})`;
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

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    clamp255(a[0] + (b[0] - a[0]) * t),
    clamp255(a[1] + (b[1] - a[1]) * t),
    clamp255(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbStr(c: Rgb, a?: number): string {
  return a === undefined
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(2)})`;
}

const LANDMARK_ASCII_GLYPHS = ["@", "#", "%", "W", "M", "*", "+", "=", ":"] as const;

const THEME_PHOTO_LIGHT_MUL: Readonly<Record<TimeOfDayTheme, readonly [number, number, number]>> = {
  morning: [1.04, 0.99, 0.93],
  afternoon: [1.0, 1.0, 1.0],
  evening: [1.06, 0.9, 0.8],
  night: [0.52, 0.6, 0.78],
};

type CellLightTransform = (r: number, c: number, level: number, baseRgb: Rgb) => Rgb;

interface RenderTrueColorOpts {
  readonly hazeMix?: number;
  readonly fillAlpha?: number;
  readonly glyphAlpha?: number;
  readonly baseHazeFade?: number;
  readonly cellTransform?: CellLightTransform;
}

/**
 * Renders one true-color photo-to-ASCII sprite (monument, tree, framing branch, or cruise ship)
 * onto a cached offscreen canvas using its authentic 12-cluster photograph palette (`colorGrid` + `palette`)
 * modulated naturally by time-of-day sunlight/moonlight and optional cell-accurate architectural lighting.
 */
function renderTrueColorAsciiSprite(
  lCtx: CanvasRenderingContext2D,
  sprite: TrueColorAsciiSprite,
  cx: number,
  baseY: number,
  drawW: number,
  drawH: number,
  theme: TimeOfDayTheme,
  opts: RenderTrueColorOpts = {},
): { left: number; top: number; w: number; h: number } {
  const left = cx - drawW * 0.5;
  const top = baseY - drawH;
  if (drawW < 5 || drawH < 5) {
    return { left, top, w: drawW, h: drawH };
  }

  const p = WORLD_THEME_PALETTES[theme];
  const [mulR, mulG, mulB] = THEME_PHOTO_LIGHT_MUL[theme];
  const hazeMix = opts.hazeMix ?? 0.05;
  const fillAlpha = opts.fillAlpha ?? 0.93;
  const glyphAlpha = opts.glyphAlpha ?? 0.72;
  const baseHazeMax = opts.baseHazeFade ?? 0.24;
  const cellTransform = opts.cellTransform;

  // Pre-modulate the 12 true-color clusters for this sprite & theme
  const litPal: Rgb[] = sprite.palette.map((rgb) => {
    const mr = clamp255(rgb[0] * mulR);
    const mg = clamp255(rgb[1] * mulG);
    const mb = clamp255(rgb[2] * mulB);
    return hazeMix > 0 ? mixRgb([mr, mg, mb], p.haze, hazeMix) : [mr, mg, mb];
  });

  const cellW = drawW / sprite.cols;
  const cellH = drawH / sprite.rows;
  const fontPx = Math.max(4.2, Math.min(cellH * 1.15, cellW * 1.62));

  lCtx.save();
  lCtx.font = `700 ${fontPx.toFixed(1)}px "JetBrains Mono", "SFMono-Regular", Consolas, monospace`;
  lCtx.textAlign = "center";
  lCtx.textBaseline = "middle";

  // Pass 1: True-color photographic pixel mass + subtle horizon mist blend at very base
  for (let r = 0; r < sprite.rows; r++) {
    const rowStr = sprite.grid[r];
    const colorRow = sprite.colorGrid[r] ?? "";
    const yFrac = r / Math.max(1, sprite.rows - 1);
    const hazeFade = yFrac > 0.78 ? ((yFrac - 0.78) / 0.22) * baseHazeMax : 0;
    const py = top + r * cellH;

    for (let c = 0; c < sprite.cols; c++) {
      const ch = rowStr.charCodeAt(c);
      if (ch < 49 || ch > 57) continue;
      const level = ch - 49; // 0..8
      const cIdx = colorRow.charCodeAt(c) - 97;
      const rawRgb = litPal[cIdx >= 0 && cIdx < litPal.length ? cIdx : 0];
      const litRgb = cellTransform ? cellTransform(r, c, level, rawRgb) : rawRgb;
      const finalTone = hazeFade > 0 ? mixRgb(litRgb, p.haze, hazeFade) : litRgb;
      const px = left + c * cellW;

      lCtx.fillStyle = rgbStr(finalTone, fillAlpha);
      lCtx.fillRect(px - 0.35, py - 0.35, cellW + 0.7, cellH + 0.7);
    }
  }

  // Pass 2: Contrast-harmonized monospace ASCII detail glyphs (@ # % W M * + = :)
  for (let r = 0; r < sprite.rows; r++) {
    const rowStr = sprite.grid[r];
    const colorRow = sprite.colorGrid[r] ?? "";
    const yFrac = r / Math.max(1, sprite.rows - 1);
    const hazeFade = yFrac > 0.78 ? ((yFrac - 0.78) / 0.22) * baseHazeMax : 0;
    const cy = top + (r + 0.54) * cellH;

    for (let c = 0; c < sprite.cols; c++) {
      const ch = rowStr.charCodeAt(c);
      if (ch < 49 || ch > 57) continue;
      const level = ch - 49; // 0..8
      const glyph = LANDMARK_ASCII_GLYPHS[level];
      const cIdx = colorRow.charCodeAt(c) - 97;
      const rawRgb = litPal[cIdx >= 0 && cIdx < litPal.length ? cIdx : 0];
      const litRgb = cellTransform ? cellTransform(r, c, level, rawRgb) : rawRgb;
      const lum = litRgb[0] * 0.299 + litRgb[1] * 0.587 + litRgb[2] * 0.114;

      // Darken glyph ink (0.68x) on bright cells (snow/white marble/shells/lit dials), lift on darker cells
      const inkBase: Rgb =
        lum > 142
          ? [clamp255(litRgb[0] * 0.68), clamp255(litRgb[1] * 0.68), clamp255(litRgb[2] * 0.68)]
          : [
              clamp255(litRgb[0] * 1.22 + 26),
              clamp255(litRgb[1] * 1.22 + 26),
              clamp255(litRgb[2] * 1.22 + 26),
            ];
      const finalInk = hazeFade > 0 ? mixRgb(inkBase, p.haze, hazeFade) : inkBase;
      const cxCell = left + (c + 0.5) * cellW;

      lCtx.fillStyle = rgbStr(finalInk, glyphAlpha * (1 - hazeFade * 0.4));
      lCtx.fillText(glyph, cxCell, cy);
    }
  }

  lCtx.restore();
  return { left, top, w: drawW, h: drawH };
}

const BG_SHORE_TREES: ReadonlyArray<readonly [number, TreeSpeciesKey, number]> = [
  [0.032, "tree_pine", 0.074],
  [0.118, "tree_broadleaf", 0.064],
  [0.152, "tree_sakura", 0.06],
  [0.215, "tree_palm", 0.074],
  [0.246, "tree_broadleaf", 0.062],
  [0.326, "tree_sakura", 0.066],
  [0.356, "tree_pine", 0.076],
  [0.422, "tree_palm", 0.068],
  [0.458, "tree_sakura", 0.058],
  [0.538, "tree_sakura", 0.06],
  [0.575, "tree_pine", 0.072],
  [0.648, "tree_broadleaf", 0.064],
  [0.682, "tree_palm", 0.07],
  [0.745, "tree_pine", 0.075],
  [0.782, "tree_sakura", 0.062],
  [0.868, "tree_broadleaf", 0.065],
  [0.956, "tree_pine", 0.074],
];

const FG_SHORE_TREES: ReadonlyArray<readonly [number, TreeSpeciesKey, number]> = [
  [0.018, "tree_sakura", 0.074],
  [0.048, "tree_pine", 0.088],
  [0.13, "tree_broadleaf", 0.076],
  [0.225, "tree_palm", 0.09],
  [0.335, "tree_sakura", 0.076],
  [0.435, "tree_pine", 0.086],
  [0.555, "tree_sakura", 0.078],
  [0.66, "tree_broadleaf", 0.076],
  [0.758, "tree_palm", 0.092],
  [0.875, "tree_pine", 0.09],
  [0.952, "tree_sakura", 0.074],
  [0.978, "tree_broadleaf", 0.078],
];

/** Builds a cell-accurate evening/night architectural lighting transform for each world monument. */
function makeMonumentNightLight(key: LandmarkKey, lightStrength: number): CellLightTransform | undefined {
  if (lightStrength <= 0) return undefined;

  const dialGold: Rgb = [255, 232, 162];
  const warmFlood: Rgb = [246, 202, 126];
  const parisDeck: Rgb = [255, 224, 146];
  const parisLattice: Rgb = [255, 204, 118];
  const romanAmber: Rgb = [255, 186, 92];
  const harbourGlow: Rgb = [255, 212, 132];
  const sydneyPearl: Rgb = [238, 242, 250];
  const copperFlood: Rgb = [196, 226, 184];

  switch (key) {
    case "bigben":
      return (r, c, level, baseRgb) => {
        const dL = Math.hypot((c - 17) / 2.6, (r - 16.2) / 2.4);
        const dR = Math.hypot((c - 33) / 2.2, (r - 17.0) / 2.3);
        const dDial = Math.min(dL, dR);
        if (dDial <= 1.0) {
          const dialMix = (1 - dDial * 0.34) * (level <= 2 ? 0.62 : 0.94) * (0.76 + 0.24 * lightStrength);
          return mixRgb(baseRgb, dialGold, dialMix);
        }
        if (r >= 34) {
          const u = (r - 34) / 22;
          return mixRgb(baseRgb, warmFlood, u * 0.34 * lightStrength);
        }
        return baseRgb;
      };
    case "eiffel":
      return (r, _c, level, baseRgb) => {
        const isDeck = (r >= 23 && r <= 25) || (r >= 48 && r <= 51) || (r >= 69 && r <= 72);
        if (isDeck) {
          return mixRgb(baseRgb, parisDeck, 0.64 * lightStrength);
        }
        if (r >= 73) {
          const u = (r - 73) / 14;
          return mixRgb(baseRgb, parisLattice, (0.24 + 0.22 * u) * lightStrength);
        }
        if (level >= 4 && r >= 8) {
          const taper = 0.55 + 0.45 * (r / 86);
          return mixRgb(baseRgb, parisLattice, 0.36 * taper * lightStrength);
        }
        return baseRgb;
      };
    case "liberty":
      return (r, c, level, baseRgb) => {
        if (r === 17 && c >= 23 && c <= 28) {
          return mixRgb(baseRgb, dialGold, (level <= 4 ? 0.78 : 0.48) * lightStrength);
        }
        if (r <= 11 && c >= 12 && c <= 25) {
          return mixRgb(baseRgb, harbourGlow, 0.26 * lightStrength);
        }
        if (r >= 46) {
          const u = (r - 46) / 38;
          return mixRgb(baseRgb, copperFlood, u * 0.36 * lightStrength);
        }
        return baseRgb;
      };
    case "colosseum":
      return (r, c, level, baseRgb) => {
        if (level <= 3 && r >= 10 && r <= 26 && c >= 10 && c <= 98) {
          return mixRgb(baseRgb, romanAmber, (0.64 - level * 0.07) * lightStrength);
        }
        if (r >= 21) {
          const u = (r - 21) / 8;
          return mixRgb(baseRgb, warmFlood, u * 0.24 * lightStrength);
        }
        return baseRgb;
      };
    case "sydney":
      return (r, _c, level, baseRgb) => {
        if (r >= 21 && r <= 25) {
          return mixRgb(baseRgb, harbourGlow, (level <= 5 ? 0.62 : 0.3) * lightStrength);
        }
        if (r < 21 && level >= 5) {
          return mixRgb(baseRgb, sydneyPearl, 0.2 * lightStrength);
        }
        return baseRgb;
      };
    case "tajmahal":
    case "pisa":
    case "stbasil": {
      const totalRows = Math.max(1, LANDMARK_ASCII_GRIDS[key].rows - 1);
      return (r, _c, _level, baseRgb) => {
        const yFrac = r / totalRows;
        if (yFrac >= 0.7) {
          const u = (yFrac - 0.7) / 0.3;
          return mixRgb(baseRgb, warmFlood, u * 0.36 * lightStrength);
        }
        return baseRgb;
      };
    }
    default:
      return undefined;
  }
}

/**
 * Pre-renders the True-Color 10-Monument World Skyline & 4 Real-Photo Tree Species onto an
 * offscreen canvas (rebuilt ONLY on resize or theme switch -> 1 drawImage/frame = < 0.1ms),
 * and populates `skylineProfile` (0..1 normalized height per column) for water reflection shimmer.
 */
function paintWorldLandmarks(
  lCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  theme: TimeOfDayTheme,
  skylineProfile: Float32Array,
): void {
  lCtx.clearRect(0, 0, width, height);
  skylineProfile.fill(0);
  if (width <= 0 || height <= 0) return;

  const p = WORLD_THEME_PALETTES[theme];
  const lightStrength = theme === "night" ? 1.0 : theme === "evening" ? 0.72 : 0;
  const baseY = horizonY + 2;
  // Proportional to width so the continuous 10-monument panorama scales seamlessly from 320px to 2560px
  const sH = Math.min(height * 0.94, width * 0.64);
  const dialGoldRgb: Rgb = [255, 232, 162];
  const beaconGoldRgb: Rgb = [255, 238, 178];
  const torchFlameRgb: Rgb = [255, 222, 124];

  const recordProfile = (box: { left: number; top: number; w: number; h: number }, weight = 1) => {
    const nCols = skylineProfile.length;
    if (nCols <= 0) return;
    const c0 = Math.max(0, Math.floor((box.left / width) * nCols));
    const c1 = Math.min(nCols - 1, Math.ceil(((box.left + box.w) / width) * nCols));
    const hNorm = clamp01((box.h / Math.max(1, height - horizonY)) * 0.92 * weight);
    for (let c = c0; c <= c1; c++) {
      const u = (c - c0) / Math.max(1, c1 - c0);
      const arch = Math.sin(u * Math.PI);
      const val = hNorm * (0.45 + 0.55 * arch);
      if (val > skylineProfile[c]) skylineProfile[c] = val;
    }
  };

  /** Soft radial halo without any solid opaque blob — used on Big Ben's two clock dials. */
  const drawSubtleHalo = (gx: number, gy: number, radius: number, alpha: number, rgb: Rgb) => {
    const grad = lCtx.createRadialGradient(gx, gy, 0, gx, gy, radius);
    grad.addColorStop(0, rgbStr(rgb, alpha));
    grad.addColorStop(0.45, rgbStr(rgb, alpha * 0.42));
    grad.addColorStop(1, rgbStr(rgb, 0));
    lCtx.fillStyle = grad;
    lCtx.beginPath();
    lCtx.arc(gx, gy, radius, 0, Math.PI * 2);
    lCtx.fill();
  };

  /** Tightly anchored pinpoint beacon — used on Eiffel summit tip & Statue of Liberty torch flame. */
  const drawTightBeacon = (
    gx: number,
    gy: number,
    radius: number,
    coreRadius: number,
    rgb: Rgb,
    strength: number,
  ) => {
    const grad = lCtx.createRadialGradient(gx, gy, Math.max(0.4, coreRadius * 0.3), gx, gy, radius);
    grad.addColorStop(0, rgbStr(rgb, 0.9 * strength));
    grad.addColorStop(0.42, rgbStr(rgb, 0.34 * strength));
    grad.addColorStop(1, rgbStr(rgb, 0));
    lCtx.fillStyle = grad;
    lCtx.beginPath();
    lCtx.arc(gx, gy, radius, 0, Math.PI * 2);
    lCtx.fill();

    lCtx.fillStyle = rgbStr([255, 248, 224], 0.92 * strength);
    lCtx.beginPath();
    lCtx.arc(gx, gy, coreRadius, 0, Math.PI * 2);
    lCtx.fill();
  };

  // Layer 0: Grand Centerpiece Backdrop — Mount Fuji centered at cx = 0.50
  {
    const fujiW = Math.min(width * 0.54, sH * 0.98);
    const fujiH = sH * 0.25;
    const box = renderTrueColorAsciiSprite(
      lCtx,
      LANDMARK_ASCII_GRIDS.fuji,
      width * 0.5,
      baseY,
      fujiW,
      fujiH,
      theme,
      { hazeMix: 0.14, fillAlpha: 0.88, glyphAlpha: 0.58, baseHazeFade: 0.36 },
    );
    recordProfile(box, 0.72);
  }

  // Layer 1: Background Shoreline Real-Photo ASCII Trees (~17 varied trees along the horizon)
  for (let i = 0; i < BG_SHORE_TREES.length; i++) {
    const [cxFrac, species, hFrac] = BG_SHORE_TREES[i];
    const sprite = TREE_ASCII_GRIDS[species];
    const th = sH * hFrac;
    const tw = th * sprite.aspect;
    const box = renderTrueColorAsciiSprite(
      lCtx,
      sprite,
      width * cxFrac,
      baseY,
      tw,
      th,
      theme,
      { hazeMix: 0.12, fillAlpha: 0.88, glyphAlpha: 0.64, baseHazeFade: 0.22 },
    );
    recordProfile(box, 0.75);
  }

  // Layer 2: Continuous Overlapping 10-Monument World Skyline (left-to-right panorama)
  const drawMonument = (
    key: LandmarkKey,
    cxFrac: number,
    hFrac: number,
    hazeMix = 0.04,
  ): { left: number; top: number; w: number; h: number } => {
    const sprite = LANDMARK_ASCII_GRIDS[key];
    const mh = sH * hFrac;
    const mw = mh * sprite.aspect;
    const box = renderTrueColorAsciiSprite(lCtx, sprite, width * cxFrac, baseY, mw, mh, theme, {
      hazeMix,
      fillAlpha: 0.95,
      glyphAlpha: 0.74,
      baseHazeFade: 0.18,
      cellTransform: makeMonumentNightLight(key, lightStrength),
    });
    recordProfile(box, 1.0);
    return box;
  };

  // 1. Colosseum (Rome) — warm amber recessed archway lighting inside ASCII cells
  drawMonument("colosseum", 0.075, 0.135);

  // 2. Big Ben / Elizabeth Tower (London) — BOTH real clock faces lit inside ASCII cells + tiny subtle dial halos
  {
    const benBox = drawMonument("bigben", 0.175, 0.255);
    if (lightStrength > 0) {
      const leftDialX = benBox.left + ((17 + 0.5) / 48) * benBox.w;
      const leftDialY = benBox.top + ((16.2 + 0.5) / 57) * benBox.h;
      const rightDialX = benBox.left + ((33 + 0.5) / 48) * benBox.w;
      const rightDialY = benBox.top + ((17.0 + 0.5) / 57) * benBox.h;
      drawSubtleHalo(leftDialX, leftDialY, Math.max(4, benBox.h * 0.048), 0.42 * lightStrength, dialGoldRgb);
      drawSubtleHalo(rightDialX, rightDialY, Math.max(3.6, benBox.h * 0.044), 0.38 * lightStrength, dialGoldRgb);
    }
  }

  // 3. Taj Mahal (Agra) — subtle warm base floodlight in lower 30% rows
  drawMonument("tajmahal", 0.278, 0.155);

  // 4. Eiffel Tower (Paris) — warm lattice + 3 observation deck bands + crisp tiny summit beacon
  {
    const eifBox = drawMonument("eiffel", 0.382, 0.305);
    if (lightStrength > 0) {
      drawTightBeacon(
        eifBox.left + eifBox.w * 0.526,
        eifBox.top + eifBox.h * 0.012,
        Math.max(4.5, eifBox.h * 0.032),
        Math.max(1.1, eifBox.h * 0.008),
        beaconGoldRgb,
        lightStrength,
      );
    }
  }

  // 5. Pyramids of Giza (nestled in foreground at the foot of centered Mount Fuji!)
  drawMonument("pyramids", 0.495, 0.115);

  // 6. St. Basil's Cathedral (Moscow) — subtle warm base floodlight ONLY (zero floating spire dot)
  drawMonument("stbasil", 0.608, 0.21);

  // 7. Leaning Tower of Pisa — subtle warm base floodlight
  drawMonument("pisa", 0.708, 0.215);

  // 8. Sydney Opera House — warm harbour glass foyer glow beneath pearl-lit sails
  drawMonument("sydney", 0.818, 0.135);

  // 9. Statue of Liberty (New York) — crown pinpoints + robe uplight + tightly anchored torch flame
  {
    const libBox = drawMonument("liberty", 0.925, 0.25);
    if (lightStrength > 0) {
      drawTightBeacon(
        libBox.left + libBox.w * 0.315,
        libBox.top + libBox.h * 0.02,
        Math.max(5.5, libBox.h * 0.042),
        Math.max(1.3, libBox.h * 0.01),
        torchFlameRgb,
        lightStrength,
      );
    }
  }

  // Layer 3: Foreground Shoreline Real-Photo ASCII Trees framing monument bases
  for (let i = 0; i < FG_SHORE_TREES.length; i++) {
    const [cxFrac, species, hFrac] = FG_SHORE_TREES[i];
    const sprite = TREE_ASCII_GRIDS[species];
    const th = sH * hFrac;
    const tw = th * sprite.aspect;
    const box = renderTrueColorAsciiSprite(
      lCtx,
      sprite,
      width * cxFrac,
      baseY + 1,
      tw,
      th,
      theme,
      { hazeMix: 0.03, fillAlpha: 0.95, glyphAlpha: 0.76, baseHazeFade: 0.12 },
    );
    recordProfile(box, 0.9);
  }

  // Thin 2px dark shoreline coastal water-edge bank at horizonY
  lCtx.fillStyle = rgbStr(p.treeNear, 0.92);
  lCtx.fillRect(0, horizonY - 1, width, 2);
}

interface SceneExtraMetrics {
  mapleW: number;
  mapleH: number;
  sakuraW: number;
  sakuraH: number;
  shipW: number;
  shipH: number;
}

/**
 * Pre-renders foreground framing branches (`branch_maple`, `branch_sakura`) and the ocean wooden
 * tall-mast sailing ship (`sailing_ship`) onto cached offscreen canvases ONLY on resize or theme switch.
 */
function paintSceneExtras(
  mapleCanvas: HTMLCanvasElement,
  mapleCtx: CanvasRenderingContext2D,
  sakuraCanvas: HTMLCanvasElement,
  sakuraCtx: CanvasRenderingContext2D,
  shipCanvas: HTMLCanvasElement,
  shipCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: TimeOfDayTheme,
): SceneExtraMetrics {
  const mapleSprite = SCENE_EXTRA_ASCII_GRIDS.branch_maple;
  const sakuraSprite = SCENE_EXTRA_ASCII_GRIDS.branch_sakura;
  const shipSprite = SCENE_EXTRA_ASCII_GRIDS.sailing_ship;

  const isMobile = width < 520;
  const mapleW = Math.max(64, Math.round(isMobile ? width * 0.34 : Math.min(width * 0.29, 390)));
  const mapleH = Math.max(44, Math.round(mapleW / mapleSprite.aspect));
  const sakuraW = Math.max(64, Math.round(isMobile ? width * 0.34 : Math.min(width * 0.3, 410)));
  const sakuraH = Math.max(44, Math.round(sakuraW / sakuraSprite.aspect));

  // Majestic 3D side-profile bow-right tall sailing ship (~242px tall x 315px wide on 1280x720)
  const shipH = Math.max(136, Math.round(Math.min(height * 0.34, width * 0.24)));
  const shipW = Math.max(140, Math.round(shipH * shipSprite.aspect));

  mapleCanvas.width = mapleW;
  mapleCanvas.height = mapleH;
  mapleCtx.clearRect(0, 0, mapleW, mapleH);
  renderTrueColorAsciiSprite(mapleCtx, mapleSprite, mapleW * 0.5, mapleH, mapleW, mapleH, theme, {
    hazeMix: 0.01,
    fillAlpha: 0.96,
    glyphAlpha: 0.74,
    baseHazeFade: 0,
  });

  sakuraCanvas.width = sakuraW;
  sakuraCanvas.height = sakuraH;
  sakuraCtx.clearRect(0, 0, sakuraW, sakuraH);
  renderTrueColorAsciiSprite(sakuraCtx, sakuraSprite, sakuraW * 0.5, sakuraH, sakuraW, sakuraH, theme, {
    hazeMix: 0.01,
    fillAlpha: 0.96,
    glyphAlpha: 0.72,
    baseHazeFade: 0,
  });

  shipCanvas.width = shipW;
  shipCanvas.height = shipH;
  shipCtx.clearRect(0, 0, shipW, shipH);

  const shipLight = theme === "night" ? 1.0 : theme === "evening" ? 0.76 : 0;
  const lanternAmber: Rgb = [255, 218, 128];
  const mastGold: Rgb = [255, 240, 188];
  const sailWash: Rgb = [255, 214, 142];

  const shipCellLight: CellLightTransform | undefined =
    shipLight > 0
      ? (r, c, level, baseRgb) => {
          // Warm evening/night deckhouse cabin windows & portholes on 138x59 hull (r in 46..53, c in 22..96)
          if (r >= 46 && r <= 53 && c >= 22 && c <= 96) {
            const isCabinWindow = (r === 47 || r === 50 || r === 52) && ((c * 3 + r * 5) % 5 === 0) && level <= 5;
            if (isCabinWindow) {
              return mixRgb(baseRgb, lanternAmber, 0.78 * shipLight);
            }
            return mixRgb(baseRgb, sailWash, 0.16 * shipLight);
          }
          // Subtle warm deck lantern wash on lower sails (r in 32..44, c in 14..102)
          if (r >= 32 && r <= 44 && c >= 14 && c <= 102 && level >= 4) {
            const u = (r - 32) / 12;
            return mixRgb(baseRgb, sailWash, u * 0.2 * shipLight);
          }
          return baseRgb;
        }
      : undefined;

  // The new 3D sailing_ship (138x59) ALREADY faces RIGHT — render natively with zero horizontal flip!
  renderTrueColorAsciiSprite(shipCtx, shipSprite, shipW * 0.5, shipH, shipW, shipH, theme, {
    hazeMix: 0.02,
    fillAlpha: 0.97,
    glyphAlpha: 0.74,
    baseHazeFade: 0.02,
    cellTransform: shipCellLight,
  });

  if (shipLight > 0) {
    // Soft masthead lights + stern lantern + midship deckhouse glow (native bow-right coords)
    const drawNavLight = (gx: number, gy: number, rad: number, rgb: Rgb) => {
      const g = shipCtx.createRadialGradient(gx, gy, 0, gx, gy, rad);
      g.addColorStop(0, rgbStr(rgb, 0.94 * shipLight));
      g.addColorStop(0.42, rgbStr(rgb, 0.36 * shipLight));
      g.addColorStop(1, rgbStr(rgb, 0));
      shipCtx.fillStyle = g;
      shipCtx.beginPath();
      shipCtx.arc(gx, gy, rad, 0, Math.PI * 2);
      shipCtx.fill();
    };
    drawNavLight(shipW * 0.38, shipH * 0.08, Math.max(4.0, shipH * 0.036), mastGold);
    drawNavLight(shipW * 0.58, shipH * 0.09, Math.max(3.8, shipH * 0.034), mastGold);
    drawNavLight(shipW * 0.15, shipH * 0.78, Math.max(4.8, shipH * 0.044), lanternAmber);
    drawNavLight(shipW * 0.48, shipH * 0.8, Math.max(4.2, shipH * 0.038), lanternAmber);
  }

  return { mapleW, mapleH, sakuraW, sakuraH, shipW, shipH };
}

interface UnderwaterThemeSpec {
  readonly lipRgb: Rgb;
  readonly lipAlpha: number;
  readonly upperRgb: Rgb;
  readonly midRgb: Rgb;
  readonly abyssRgb: Rgb;
  readonly rayRgb: Rgb;
  readonly rayAlpha: number;
  readonly foamRgb: Rgb;
  readonly refractDarkRgb: Rgb;
  readonly creatureTint: Rgb;
  readonly jellyGlowRgb: Rgb;
}

const UNDERWATER_PALETTES: Readonly<Record<TimeOfDayTheme, UnderwaterThemeSpec>> = {
  morning: {
    lipRgb: [72, 186, 184],
    lipAlpha: 0.72,
    upperRgb: [14, 94, 118],
    midRgb: [7, 46, 68],
    abyssRgb: [4, 21, 36],
    rayRgb: [168, 240, 224],
    rayAlpha: 0.24,
    foamRgb: [236, 255, 250],
    refractDarkRgb: [6, 48, 62],
    creatureTint: [92, 188, 192],
    jellyGlowRgb: [146, 238, 232],
  },
  afternoon: {
    lipRgb: [64, 198, 194],
    lipAlpha: 0.7,
    upperRgb: [11, 99, 126],
    midRgb: [6, 49, 74],
    abyssRgb: [4, 22, 38],
    rayRgb: [152, 244, 250],
    rayAlpha: 0.26,
    foamRgb: [240, 255, 255],
    refractDarkRgb: [5, 44, 62],
    creatureTint: [84, 198, 208],
    jellyGlowRgb: [138, 236, 250],
  },
  evening: {
    lipRgb: [78, 152, 166],
    lipAlpha: 0.74,
    upperRgb: [12, 68, 92],
    midRgb: [8, 33, 58],
    abyssRgb: [5, 14, 30],
    rayRgb: [192, 198, 224],
    rayAlpha: 0.2,
    foamRgb: [238, 234, 242],
    refractDarkRgb: [6, 28, 46],
    creatureTint: [98, 156, 178],
    jellyGlowRgb: [176, 196, 242],
  },
  night: {
    lipRgb: [54, 138, 162],
    lipAlpha: 0.74,
    upperRgb: [8, 49, 73],
    midRgb: [5, 25, 46],
    abyssRgb: [3, 11, 24],
    rayRgb: [132, 218, 242],
    rayAlpha: 0.19,
    foamRgb: [204, 238, 252],
    refractDarkRgb: [4, 20, 38],
    creatureTint: [72, 148, 178],
    jellyGlowRgb: [120, 224, 252],
  },
};

const CREATURE_KEYS: readonly UnderwaterCreatureKey[] = [
  "whale",
  "manta",
  "turtle",
  "dolphin",
  "clownfish",
  "blue_tang",
  "jellyfish",
];

interface UnderwaterCreatureMetrics {
  whaleW: number;
  whaleH: number;
  mantaW: number;
  mantaH: number;
  turtleW: number;
  turtleH: number;
  dolphinW: number;
  dolphinH: number;
  clownW: number;
  clownH: number;
  blueTangW: number;
  blueTangH: number;
  jellyW: number;
  jellyH: number;
}

interface UnderwaterBubbleSpec {
  nx: number;
  ny: number;
  radius: number;
  speed: number;
  phase: number;
  wobbleAmp: number;
}

interface MarineSnowSpec {
  nx: number;
  ny: number;
  size: number;
  phase: number;
  speedX: number;
  speedY: number;
  alpha: number;
}

interface ReefFishOffset {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
  readonly phase: number;
}

const CLOWNFISH_SCHOOL: ReadonlyArray<ReefFishOffset> = [
  { dx: 0.55, dy: -0.42, scale: 1.04, phase: 0.0 },
  { dx: -0.42, dy: -1.12, scale: 0.9, phase: 0.85 },
  { dx: -0.78, dy: 0.78, scale: 0.86, phase: 1.65 },
  { dx: -1.85, dy: -0.28, scale: 0.94, phase: 2.5 },
  { dx: -2.45, dy: 0.98, scale: 0.78, phase: 3.4 },
];

const BLUE_TANG_SHOAL: ReadonlyArray<ReefFishOffset> = [
  { dx: 0.45, dy: -0.22, scale: 1.02, phase: 0.6 },
  { dx: -0.65, dy: -0.94, scale: 0.88, phase: 1.55 },
  { dx: -1.05, dy: 0.72, scale: 0.92, phase: 2.4 },
  { dx: -2.05, dy: -0.32, scale: 0.82, phase: 3.35 },
  { dx: -2.85, dy: 0.84, scale: 0.76, phase: 4.2 },
];

interface JellyfishInstance {
  readonly xFrac: number;
  readonly baseDepthY: number;
  readonly scale: number;
  readonly phase: number;
  readonly driftX: number;
  readonly currentDir: number;
}

const JELLYFISH_TRIO: ReadonlyArray<JellyfishInstance> = [
  { xFrac: 0.11, baseDepthY: 0.48, scale: 0.78, phase: 0.4, driftX: 20, currentDir: 1 },
  { xFrac: 0.5, baseDepthY: 0.78, scale: 0.96, phase: 2.3, driftX: -22, currentDir: -1 },
  { xFrac: 0.89, baseDepthY: 0.42, scale: 0.68, phase: 4.1, driftX: -18, currentDir: -1 },
];

const MAPLE_LEAF_PALETTE: ReadonlyArray<Rgb> = [
  [198, 42, 34],
  [222, 86, 36],
  [236, 148, 52],
];

const SAKURA_PETAL_PALETTE: ReadonlyArray<Rgb> = [
  [255, 198, 216],
  [246, 162, 192],
  [255, 228, 238],
];

/** Draws a stylized 5-lobed palmate Japanese maple leaf tumbling in 3D space. */
function drawMapleLeaf(
  g: CanvasRenderingContext2D,
  p: FallingFoliageParticle,
  rgb: Rgb,
  alpha: number,
): void {
  const s = p.size;
  const flipScale = Math.max(0.24, Math.abs(Math.cos(p.flipPhase)));
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.rot);
  g.scale(1, flipScale);
  g.fillStyle = rgbStr(rgb, alpha);
  g.beginPath();
  g.moveTo(0, -s * 1.08);
  g.lineTo(s * 0.24, -s * 0.34);
  g.lineTo(s * 0.98, -s * 0.56);
  g.lineTo(s * 0.44, -s * 0.04);
  g.lineTo(s * 0.78, s * 0.46);
  g.lineTo(s * 0.16, s * 0.34);
  g.lineTo(0, s * 0.72);
  g.lineTo(-s * 0.16, s * 0.34);
  g.lineTo(-s * 0.78, s * 0.46);
  g.lineTo(-s * 0.44, -s * 0.04);
  g.lineTo(-s * 0.98, -s * 0.56);
  g.lineTo(-s * 0.24, -s * 0.34);
  g.closePath();
  g.fill();

  // Subtle sunlit central vein highlight
  g.strokeStyle = rgbStr([255, 224, 172], alpha * 0.42);
  g.lineWidth = Math.max(0.6, s * 0.09);
  g.beginPath();
  g.moveTo(0, -s * 0.72);
  g.lineTo(0, s * 0.62);
  g.stroke();
  g.restore();
}

/** Draws a delicate notched sakura cherry blossom petal tumbling in 3D space. */
function drawSakuraPetal(
  g: CanvasRenderingContext2D,
  p: FallingFoliageParticle,
  rgb: Rgb,
  alpha: number,
): void {
  const s = p.size;
  const flipScale = Math.max(0.22, Math.abs(Math.cos(p.flipPhase)));
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.rot);
  g.scale(1, flipScale);
  g.fillStyle = rgbStr(rgb, alpha);
  g.beginPath();
  g.moveTo(0, s * 0.92);
  g.bezierCurveTo(s * 0.78, s * 0.44, s * 0.86, -s * 0.48, s * 0.28, -s * 0.92);
  g.lineTo(0, -s * 0.58);
  g.lineTo(-s * 0.28, -s * 0.92);
  g.bezierCurveTo(-s * 0.86, -s * 0.48, -s * 0.78, s * 0.44, 0, s * 0.92);
  g.closePath();
  g.fill();

  g.fillStyle = rgbStr([255, 246, 250], alpha * 0.45);
  g.beginPath();
  g.ellipse(-s * 0.14, -s * 0.08, s * 0.22, s * 0.42, -0.25, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * Smoothly cross-fades adjacent pre-rendered 3D animation keyframes so multi-frame ASCII sprites
 * swim with cinema-fluid skeletal motion (zero per-frame fillText).
 */
function drawAnimatedCreature(
  g: CanvasRenderingContext2D,
  frames: readonly HTMLCanvasElement[],
  frameFloat: number,
  x: number,
  y: number,
  drawW: number,
  drawH: number,
  alpha: number,
  rotRad: number,
  flipX = false,
): void {
  const n = frames.length;
  if (n === 0 || alpha <= 0.01) return;
  g.save();
  g.translate(x, y);
  if (flipX) g.scale(-1, 1);
  if (rotRad !== 0) g.rotate(rotRad);
  if (n === 1) {
    g.globalAlpha = alpha;
    g.drawImage(frames[0], -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  } else {
    const wrapped = ((frameFloat % n) + n) % n;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) % n;
    const frac = wrapped - i0;
    const blend = frac * frac * (3 - 2 * frac);
    // Keep overlapping body mass solid (~0.94..1.0) while smoothly morphing moving fins/flukes
    g.globalAlpha = alpha * (1 - blend * 0.46);
    g.drawImage(frames[i0], -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    if (blend > 0.02) {
      g.globalAlpha = alpha * blend;
      g.drawImage(frames[i1], -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    }
  }
  g.restore();
}

/**
 * Pre-renders EVERY real 3D animation keyframe of all 7 marine species onto cached offscreen canvases
 * ONLY on resize or theme switch (zero per-frame fillText).
 */
function paintUnderwaterCreatures(
  frameCanvases: Record<UnderwaterCreatureKey, HTMLCanvasElement[]>,
  frameCtxs: Record<UnderwaterCreatureKey, CanvasRenderingContext2D[]>,
  width: number,
  height: number,
  theme: TimeOfDayTheme,
): UnderwaterCreatureMetrics {
  const uPal = UNDERWATER_PALETTES[theme];
  const isMobile = width < 520;

  const whaleAnim = UNDERWATER_CREATURE_ANIMS.whale;
  const mantaAnim = UNDERWATER_CREATURE_ANIMS.manta;
  const turtleAnim = UNDERWATER_CREATURE_ANIMS.turtle;
  const dolphinAnim = UNDERWATER_CREATURE_ANIMS.dolphin;
  const clownAnim = UNDERWATER_CREATURE_ANIMS.clownfish;
  const blueTangAnim = UNDERWATER_CREATURE_ANIMS.blue_tang;
  const jellyAnim = UNDERWATER_CREATURE_ANIMS.jellyfish;

  const whaleW = Math.round(
    Math.max(isMobile ? 210 : 320, Math.min(isMobile ? width * 0.78 : width * 0.44, 580)),
  );
  const whaleH = Math.max(100, Math.round(whaleW / whaleAnim.aspect));

  const mantaW = Math.round(
    Math.max(isMobile ? 165 : 230, Math.min(isMobile ? width * 0.62 : width * 0.32, 420)),
  );
  const mantaH = Math.max(76, Math.round(mantaW / mantaAnim.aspect));

  const turtleW = Math.round(
    Math.max(isMobile ? 115 : 160, Math.min(isMobile ? width * 0.42 : width * 0.195, 255)),
  );
  const turtleH = Math.max(44, Math.round(turtleW / turtleAnim.aspect));

  const dolphinW = Math.round(
    Math.max(isMobile ? 120 : 175, Math.min(isMobile ? width * 0.44 : width * 0.21, 275)),
  );
  const dolphinH = Math.max(46, Math.round(dolphinW / dolphinAnim.aspect));

  const clownW = Math.round(
    Math.max(isMobile ? 42 : 54, Math.min(isMobile ? width * 0.15 : width * 0.068, 88)),
  );
  const clownH = Math.max(22, Math.round(clownW / clownAnim.aspect));

  const blueTangW = Math.round(
    Math.max(isMobile ? 42 : 52, Math.min(isMobile ? width * 0.15 : width * 0.066, 86)),
  );
  const blueTangH = Math.max(26, Math.round(blueTangW / blueTangAnim.aspect));

  const jellyH = Math.round(
    Math.max(isMobile ? 88 : 112, Math.min(isMobile ? height * 0.19 : width * 0.145, 184)),
  );
  const jellyW = Math.max(68, Math.round(jellyH * jellyAnim.aspect));

  const renderAnimatedSpecies = (
    key: UnderwaterCreatureKey,
    anim: AnimatedTrueColorAsciiSprite,
    w: number,
    h: number,
    opts: RenderTrueColorOpts,
  ) => {
    const canvases = frameCanvases[key];
    const ctxs = frameCtxs[key];
    for (let f = 0; f < anim.frames.length; f++) {
      const c = canvases[f];
      const g = ctxs[f];
      if (!c || !g) continue;
      c.width = w;
      c.height = h;
      g.clearRect(0, 0, w, h);
      const frameSprite: TrueColorAsciiSprite = {
        cols: anim.cols,
        rows: anim.rows,
        aspect: anim.aspect,
        palette: anim.palette,
        grid: anim.frames[f].grid,
        colorGrid: anim.frames[f].colorGrid,
      };
      renderTrueColorAsciiSprite(g, frameSprite, w * 0.5, h, w, h, theme, opts);
    }
  };

  // 1. Humpback Whale (6 real 3D frames): sunlit backlit dorsal sheen + deep pelagic belly shade
  renderAnimatedSpecies("whale", whaleAnim, whaleW, whaleH, {
    hazeMix: 0,
    fillAlpha: 0.94,
    glyphAlpha: 0.68,
    baseHazeFade: 0,
    cellTransform: (r, _c, level, baseRgb) => {
      const yFrac = r / Math.max(1, whaleAnim.rows - 1);
      const dorsalSheen = (1 - smoothstep(0.16, 0.55, yFrac)) * (0.22 + level * 0.03);
      const depthWash = smoothstep(0.48, 0.96, yFrac) * 0.4;
      let col = mixRgb(baseRgb, uPal.creatureTint, 0.34);
      col = mixRgb(col, uPal.rayRgb, dorsalSheen);
      return mixRgb(col, uPal.midRgb, depthWash);
    },
  });

  // 2. Giant Manta Ray (6 real 3D wing-flapping frames): sleek pelagic shading + cyan dorsal rim
  renderAnimatedSpecies("manta", mantaAnim, mantaW, mantaH, {
    hazeMix: 0,
    fillAlpha: 0.93,
    glyphAlpha: 0.68,
    baseHazeFade: 0,
    cellTransform: (r, _c, level, baseRgb) => {
      const yFrac = r / Math.max(1, mantaAnim.rows - 1);
      const rim = (1 - smoothstep(0.05, 0.44, yFrac)) * (0.18 + level * 0.025);
      const tinted = mixRgb(baseRgb, uPal.creatureTint, 0.32);
      return mixRgb(tinted, uPal.rayRgb, rim);
    },
  });

  // 3. Flatback Sea Turtle (6 real 3D flipper-rowing frames): rich natural shell with sunlit marine wash
  renderAnimatedSpecies("turtle", turtleAnim, turtleW, turtleH, {
    hazeMix: 0,
    fillAlpha: 0.95,
    glyphAlpha: 0.72,
    baseHazeFade: 0,
    cellTransform: (r, _c, _level, baseRgb) => {
      const yFrac = r / Math.max(1, turtleAnim.rows - 1);
      const sunlit = (1 - smoothstep(0.1, 0.52, yFrac)) * 0.16;
      const washed = mixRgb(baseRgb, uPal.creatureTint, 0.22);
      return mixRgb(washed, uPal.rayRgb, sunlit);
    },
  });

  // 4. Bottlenose Dolphin (6 real 3D tail-fluke frames): sleek silvery-blue pelagic glow
  renderAnimatedSpecies("dolphin", dolphinAnim, dolphinW, dolphinH, {
    hazeMix: 0,
    fillAlpha: 0.94,
    glyphAlpha: 0.7,
    baseHazeFade: 0,
    cellTransform: (r, _c, level, baseRgb) => {
      const yFrac = r / Math.max(1, dolphinAnim.rows - 1);
      const dorsal = (1 - smoothstep(0.08, 0.46, yFrac)) * (0.2 + level * 0.025);
      const washed = mixRgb(baseRgb, uPal.creatureTint, 0.28);
      return mixRgb(washed, uPal.rayRgb, dorsal);
    },
  });

  // 5. Clownfish (4 real 3D frames): crisp vibrant coral-orange & white stripes popping in sunlit water
  renderAnimatedSpecies("clownfish", clownAnim, clownW, clownH, {
    hazeMix: 0,
    fillAlpha: 0.96,
    glyphAlpha: 0.68,
    baseHazeFade: 0,
    cellTransform: (_r, _c, _level, baseRgb) => mixRgb(baseRgb, uPal.creatureTint, 0.12),
  });

  // 6. Pacific Blue Tang (side profile): rich electric cobalt & sunlit yellow tail
  renderAnimatedSpecies("blue_tang", blueTangAnim, blueTangW, blueTangH, {
    hazeMix: 0,
    fillAlpha: 0.95,
    glyphAlpha: 0.7,
    baseHazeFade: 0,
    cellTransform: (_r, _c, _level, baseRgb) => mixRgb(baseRgb, uPal.creatureTint, 0.16),
  });

  // 7. Moon Jellyfish: translucent opalescent bioluminescent bell + gossamer trailing tentacles
  renderAnimatedSpecies("jellyfish", jellyAnim, jellyW, jellyH, {
    hazeMix: 0,
    fillAlpha: 0.86,
    glyphAlpha: 0.66,
    baseHazeFade: 0,
    cellTransform: (r, _c, level, baseRgb) => {
      const yFrac = r / Math.max(1, jellyAnim.rows - 1);
      const bellGlow = yFrac < 0.5 ? 0.36 + level * 0.03 : 0.22;
      return mixRgb(baseRgb, uPal.jellyGlowRgb, bellGlow);
    },
  });

  return {
    whaleW,
    whaleH,
    mantaW,
    mantaH,
    turtleW,
    turtleH,
    dolphinW,
    dolphinH,
    clownW,
    clownH,
    blueTangW,
    blueTangH,
    jellyW,
    jellyH,
  };
}

interface CelestialBodyPos {
  x: number; // 0..1 viewport width
  y: number; // 0..1 viewport height
}

interface CelestialRestSpec {
  readonly sunX: number;
  readonly sunY: number;
  readonly sunVisible: boolean;
  readonly moonX: number;
  readonly moonY: number;
  readonly moonVisible: boolean;
}

const CELESTIAL_REST: Readonly<Record<TimeOfDayTheme, CelestialRestSpec>> = {
  morning: { sunX: 0.16, sunY: 0.31, sunVisible: true, moonX: 0.88, moonY: 0.66, moonVisible: false },
  afternoon: { sunX: 0.5, sunY: 0.13, sunVisible: true, moonX: 0.88, moonY: 0.66, moonVisible: false },
  evening: { sunX: 0.84, sunY: 0.38, sunVisible: true, moonX: 0.14, moonY: 0.66, moonVisible: false },
  night: { sunX: 0.9, sunY: 0.66, sunVisible: false, moonX: 0.7, moonY: 0.19, moonVisible: true },
};

type CelestialTransitionKind = "none" | "day-to-day" | "sun-to-moon" | "moon-to-sun";

interface CelestialTransitionState {
  kind: CelestialTransitionKind;
  elapsed: number;
  duration: number;
  fromSun: CelestialBodyPos;
  toSun: CelestialBodyPos;
  fromMoon: CelestialBodyPos;
  toMoon: CelestialBodyPos;
}

const LUNAR_MARIA: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [-0.24, -0.18, 0.24, 0.19, -0.35, 0.28],
  [0.18, -0.22, 0.2, 0.16, 0.25, 0.24],
  [-0.08, 0.16, 0.28, 0.2, 0.15, 0.26],
  [0.32, 0.14, 0.15, 0.14, -0.2, 0.22],
  [-0.36, 0.1, 0.13, 0.11, 0.4, 0.2],
];

/**
 * Draws the independent high-resolution Sun and Moon discs strictly clipped to `y <= horizonY`
 * (and BEFORE `landmarksCanvas`), so both bodies physically sink behind the world skyline & ocean
 * horizon and emerge upward from behind them during sunset/moonrise and moonset/sunrise transitions.
 */
function drawHorizonClippedCelestials(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  horizonY: number,
  sunPos: CelestialBodyPos,
  moonPos: CelestialBodyPos,
  occlusionPhase: number,
): void {
  const minDim = Math.min(width, height);
  const sunR = Math.max(15, minDim * 0.036);
  const moonR = Math.max(14, minDim * 0.032);
  const sunX = sunPos.x * width;
  const sunY = sunPos.y * height;
  const moonX = moonPos.x * width;
  const moonY = moonPos.y * height;

  const showSun = sunY < horizonY + sunR * 2.2;
  const showMoon = moonY < horizonY + moonR * 2.2;
  if (!showSun && !showMoon) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, horizonY);
  ctx.clip();

  // 1. Independent Sun (warm sunlit golden-white core + atmospheric solar corona)
  if (showSun) {
    const horizonWarmth = smoothstep(horizonY - height * 0.3, horizonY + sunR * 0.6, sunY);
    const coronaStrength = (0.58 + 0.42 * occlusionPhase) * smoothstep(horizonY + sunR * 1.9, horizonY - sunR * 0.5, sunY);
    const coronaOuter: Rgb = mixRgb([255, 224, 148], [255, 146, 74], horizonWarmth);
    const rimRgb: Rgb = mixRgb([255, 232, 162], [255, 174, 92], horizonWarmth);
    const coreRgb: Rgb = mixRgb([255, 254, 242], [255, 238, 186], horizonWarmth);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const coronaGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.35, sunX, sunY, sunR * 4.5);
    coronaGrad.addColorStop(0, rgbStr(coreRgb, 0.78 * coronaStrength));
    coronaGrad.addColorStop(0.24, rgbStr(coronaOuter, 0.44 * coronaStrength));
    coronaGrad.addColorStop(0.58, rgbStr(coronaOuter, 0.15 * coronaStrength));
    coronaGrad.addColorStop(1, rgbStr(coronaOuter, 0));
    ctx.fillStyle = coronaGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const discGrad = ctx.createRadialGradient(
      sunX - sunR * 0.16,
      sunY - sunR * 0.16,
      sunR * 0.08,
      sunX,
      sunY,
      sunR,
    );
    discGrad.addColorStop(0, rgbStr([255, 255, 248], 0.98));
    discGrad.addColorStop(0.68, rgbStr(coreRgb, 0.96));
    discGrad.addColorStop(1, rgbStr(rimRgb, 0.9));
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Independent Moon (cool silver-ivory disc + shaded lunar maria/craters + moonlit halo)
  if (showMoon) {
    const moonPresence = smoothstep(horizonY + moonR * 1.9, horizonY - moonR * 0.5, moonY);
    const haloStrength = (0.56 + 0.44 * occlusionPhase) * moonPresence;
    const moonHaloRgb: Rgb = [156, 204, 255];

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const haloGrad = ctx.createRadialGradient(moonX, moonY, moonR * 0.45, moonX, moonY, moonR * 4.2);
    haloGrad.addColorStop(0, rgbStr([236, 246, 255], 0.62 * haloStrength));
    haloGrad.addColorStop(0.28, rgbStr(moonHaloRgb, 0.34 * haloStrength));
    haloGrad.addColorStop(0.62, rgbStr(moonHaloRgb, 0.11 * haloStrength));
    haloGrad.addColorStop(1, rgbStr(moonHaloRgb, 0));
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.clip();

    const moonGrad = ctx.createRadialGradient(
      moonX - moonR * 0.24,
      moonY - moonR * 0.24,
      moonR * 0.08,
      moonX,
      moonY,
      moonR * 1.05,
    );
    moonGrad.addColorStop(0, rgbStr([251, 253, 255], 0.98));
    moonGrad.addColorStop(0.62, rgbStr([226, 234, 246], 0.96));
    moonGrad.addColorStop(1, rgbStr([184, 198, 220], 0.95));
    ctx.fillStyle = moonGrad;
    ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);

    // Subtle shaded lunar maria / craters
    for (let i = 0; i < LUNAR_MARIA.length; i++) {
      const [ox, oy, rx, ry, rot, alpha] = LUNAR_MARIA[i];
      ctx.fillStyle = rgbStr([136, 152, 178], alpha);
      ctx.beginPath();
      ctx.ellipse(moonX + ox * moonR, moonY + oy * moonR, rx * moonR, ry * moonR, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}

function clonePalette(src: WorldThemePalette): MutablePalette {
  return {
    zenith: [src.zenith[0], src.zenith[1], src.zenith[2]],
    skyline: [src.skyline[0], src.skyline[1], src.skyline[2]],
    haze: [src.haze[0], src.haze[1], src.haze[2]],
    cloudDark: [src.cloudDark[0], src.cloudDark[1], src.cloudDark[2]],
    cloudLit: [src.cloudLit[0], src.cloudLit[1], src.cloudLit[2]],
    celestialCore: [src.celestialCore[0], src.celestialCore[1], src.celestialCore[2]],
    celestialHalo: [src.celestialHalo[0], src.celestialHalo[1], src.celestialHalo[2]],
    celestialX: src.celestialX,
    celestialY: src.celestialY,
    celestialScale: src.celestialScale,
    treeFar: [src.treeFar[0], src.treeFar[1], src.treeFar[2]],
    treeNear: [src.treeNear[0], src.treeNear[1], src.treeNear[2]],
    groundDark: [src.groundDark[0], src.groundDark[1], src.groundDark[2]],
    groundLight: [src.groundLight[0], src.groundLight[1], src.groundLight[2]],
    gustLight: [src.gustLight[0], src.gustLight[1], src.gustLight[2]],
    bladeDark: [src.bladeDark[0], src.bladeDark[1], src.bladeDark[2]],
    bladeMid: [src.bladeMid[0], src.bladeMid[1], src.bladeMid[2]],
    bladeLight: [src.bladeLight[0], src.bladeLight[1], src.bladeLight[2]],
    stalkColor: [src.stalkColor[0], src.stalkColor[1], src.stalkColor[2]],
    flowerMul: [src.flowerMul[0], src.flowerMul[1], src.flowerMul[2]],
    flowerLift: [src.flowerLift[0], src.flowerLift[1], src.flowerLift[2]],
    sparkColor: [src.sparkColor[0], src.sparkColor[1], src.sparkColor[2]],
    starStrength: src.starStrength,
    shootingStarStrength: src.shootingStarStrength,
    bloomStrength: src.bloomStrength,
    cloudDimRange: src.cloudDimRange,
    asciiBrightDarken: src.asciiBrightDarken,
    asciiLift: src.asciiLift,
    asciiAlpha: src.asciiAlpha,
  };
}

function lerpRgbInPlace(dst: [number, number, number], target: Rgb, k: number): void {
  dst[0] += (target[0] - dst[0]) * k;
  dst[1] += (target[1] - dst[1]) * k;
  dst[2] += (target[2] - dst[2]) * k;
}

function lerpPaletteInPlace(dst: MutablePalette, target: WorldThemePalette, k: number): void {
  lerpRgbInPlace(dst.zenith, target.zenith, k);
  lerpRgbInPlace(dst.skyline, target.skyline, k);
  lerpRgbInPlace(dst.haze, target.haze, k);
  lerpRgbInPlace(dst.cloudDark, target.cloudDark, k);
  lerpRgbInPlace(dst.cloudLit, target.cloudLit, k);
  lerpRgbInPlace(dst.celestialCore, target.celestialCore, k);
  lerpRgbInPlace(dst.celestialHalo, target.celestialHalo, k);
  dst.celestialX += (target.celestialX - dst.celestialX) * k;
  dst.celestialY += (target.celestialY - dst.celestialY) * k;
  dst.celestialScale += (target.celestialScale - dst.celestialScale) * k;
  lerpRgbInPlace(dst.treeFar, target.treeFar, k);
  lerpRgbInPlace(dst.treeNear, target.treeNear, k);
  lerpRgbInPlace(dst.groundDark, target.groundDark, k);
  lerpRgbInPlace(dst.groundLight, target.groundLight, k);
  lerpRgbInPlace(dst.gustLight, target.gustLight, k);
  lerpRgbInPlace(dst.bladeDark, target.bladeDark, k);
  lerpRgbInPlace(dst.bladeMid, target.bladeMid, k);
  lerpRgbInPlace(dst.bladeLight, target.bladeLight, k);
  lerpRgbInPlace(dst.stalkColor, target.stalkColor, k);
  lerpRgbInPlace(dst.flowerMul, target.flowerMul, k);
  lerpRgbInPlace(dst.flowerLift, target.flowerLift, k);
  lerpRgbInPlace(dst.sparkColor, target.sparkColor, k);
  dst.starStrength += (target.starStrength - dst.starStrength) * k;
  dst.shootingStarStrength += (target.shootingStarStrength - dst.shootingStarStrength) * k;
  dst.bloomStrength += (target.bloomStrength - dst.bloomStrength) * k;
  dst.cloudDimRange += (target.cloudDimRange - dst.cloudDimRange) * k;
  dst.asciiBrightDarken += (target.asciiBrightDarken - dst.asciiBrightDarken) * k;
  dst.asciiLift += (target.asciiLift - dst.asciiLift) * k;
  dst.asciiAlpha += (target.asciiAlpha - dst.asciiAlpha) * k;
}

// Module-level caches so remounting `/` when returning from `/login` or `/register` completes in < 2ms
let cachedCloudTexA: Float32Array | null = null;
let cachedCloudTexB: Float32Array | null = null;
let cachedAsciiAtlases: Record<TimeOfDayTheme, HTMLCanvasElement> | null = null;
let cachedBaseGlow: HTMLCanvasElement | null = null;
let cachedThemeSparkGlows: Record<TimeOfDayTheme, HTMLCanvasElement> | null = null;
let cachedCoreGlow: HTMLCanvasElement | null = null;

interface CachedViewportSprites {
  width: number;
  height: number;
  bufW: number;
  theme: TimeOfDayTheme | null;
  landmarksCanvas: HTMLCanvasElement;
  landmarksCtx: CanvasRenderingContext2D;
  mapleBranchCanvas: HTMLCanvasElement;
  mapleBranchCtx: CanvasRenderingContext2D;
  sakuraBranchCanvas: HTMLCanvasElement;
  sakuraBranchCtx: CanvasRenderingContext2D;
  cruiseShipCanvas: HTMLCanvasElement;
  cruiseShipCtx: CanvasRenderingContext2D;
  creatureFrameCanvases: Record<UnderwaterCreatureKey, HTMLCanvasElement[]>;
  creatureFrameCtxs: Record<UnderwaterCreatureKey, CanvasRenderingContext2D[]>;
  skylineProfile: Float32Array;
  extraMetrics: SceneExtraMetrics;
  creatureMetrics: UnderwaterCreatureMetrics;
}

let cachedViewportSprites: CachedViewportSprites | null = null;

function getOrCreateViewportSprites(): CachedViewportSprites | null {
  if (cachedViewportSprites) return cachedViewportSprites;

  const landmarksCanvas = document.createElement("canvas");
  const landmarksCtx = landmarksCanvas.getContext("2d");
  const mapleBranchCanvas = document.createElement("canvas");
  const mapleBranchCtx = mapleBranchCanvas.getContext("2d");
  const sakuraBranchCanvas = document.createElement("canvas");
  const sakuraBranchCtx = sakuraBranchCanvas.getContext("2d");
  const cruiseShipCanvas = document.createElement("canvas");
  const cruiseShipCtx = cruiseShipCanvas.getContext("2d");

  const creatureFrameCanvases = {} as Record<UnderwaterCreatureKey, HTMLCanvasElement[]>;
  const creatureFrameCtxs = {} as Record<UnderwaterCreatureKey, CanvasRenderingContext2D[]>;
  for (let k = 0; k < CREATURE_KEYS.length; k++) {
    const key = CREATURE_KEYS[k];
    const nFrames = UNDERWATER_CREATURE_ANIMS[key].frames.length;
    const canvases: HTMLCanvasElement[] = [];
    const ctxs: CanvasRenderingContext2D[] = [];
    for (let f = 0; f < nFrames; f++) {
      const fc = document.createElement("canvas");
      const fg = fc.getContext("2d");
      if (!fg) return null;
      canvases.push(fc);
      ctxs.push(fg);
    }
    creatureFrameCanvases[key] = canvases;
    creatureFrameCtxs[key] = ctxs;
  }

  if (!landmarksCtx || !mapleBranchCtx || !sakuraBranchCtx || !cruiseShipCtx) {
    return null;
  }

  cachedViewportSprites = {
    width: 0,
    height: 0,
    bufW: 0,
    theme: null,
    landmarksCanvas,
    landmarksCtx,
    mapleBranchCanvas,
    mapleBranchCtx,
    sakuraBranchCanvas,
    sakuraBranchCtx,
    cruiseShipCanvas,
    cruiseShipCtx,
    creatureFrameCanvases,
    creatureFrameCtxs,
    skylineProfile: new Float32Array(156),
    extraMetrics: {
      mapleW: 200,
      mapleH: 155,
      sakuraW: 190,
      sakuraH: 138,
      shipW: 315,
      shipH: 242,
    },
    creatureMetrics: {
      whaleW: 540,
      whaleH: 308,
      mantaW: 400,
      mantaH: 229,
      turtleW: 240,
      turtleH: 80,
      dolphinW: 260,
      dolphinH: 89,
      clownW: 84,
      clownH: 42,
      blueTangW: 82,
      blueTangH: 63,
      jellyW: 130,
      jellyH: 164,
    },
  };
  return cachedViewportSprites;
}

/**
 * Full-bleed Locked-60-FPS True-Color 10-Monument World Skyline & aurora.py Perspective Rippling Ocean.
 * Profiler-tuned: interleaved even/odd ASCII layers + sprite atlas, 36-strip Fresnel mirror reflection,
 * perspective spectral wave patches, and zero GPU->CPU readbacks.
 */
export function MeadowLakeWorldCanvas({
  theme = "night",
  smoothThemeTransition = false,
  heroStageRef,
  heroCtaRef,
  scrollCueRef,
  diveCtaRef,
}: MeadowLakeWorldCanvasProps) {
  const reducedMotion = useIsReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const diveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetThemeRef = useRef<TimeOfDayTheme>(theme);
  const snapImmediateRef = useRef<boolean>(!smoothThemeTransition);
  const redrawRef = useRef<(() => void) | null>(null);
  const domRefsRef = useRef({
    heroStageRef,
    heroCtaRef,
    scrollCueRef,
    diveCtaRef,
  });

  useEffect(() => {
    domRefsRef.current = { heroStageRef, heroCtaRef, scrollCueRef, diveCtaRef };
  }, [heroStageRef, heroCtaRef, scrollCueRef, diveCtaRef]);

  useEffect(() => {
    targetThemeRef.current = theme;
    snapImmediateRef.current = !smoothThemeTransition;
    redrawRef.current?.();
  }, [theme, smoothThemeTransition]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const fgCanvas = fgCanvasRef.current;
    const diveCanvas = diveCanvasRef.current;
    if (!canvas || !fgCanvas || !diveCanvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    const fgCtx = fgCanvas.getContext("2d");
    const diveCtx = diveCanvas.getContext("2d");
    if (!ctx || !fgCtx || !diveCtx) return;

    const sceneCanvas = document.createElement("canvas");
    const sceneCtx = sceneCanvas.getContext("2d");
    const waterPatchCanvas = document.createElement("canvas");
    const waterPatchCtx = waterPatchCanvas.getContext("2d");
    const bloomCanvas = document.createElement("canvas");
    const bloomCtx = bloomCanvas.getContext("2d");
    const asciiEvenCanvas = document.createElement("canvas");
    const asciiEvenCtx = asciiEvenCanvas.getContext("2d");
    const asciiOddCanvas = document.createElement("canvas");
    const asciiOddCtx = asciiOddCanvas.getContext("2d");

    // Procedural spectral underwater buffer + full-frame interleaved underwater ASCII layers (0 per-frame fillText!)
    const diveBufCanvas = document.createElement("canvas");
    const diveBufCtx = diveBufCanvas.getContext("2d");
    const diveAsciiEvenCanvas = document.createElement("canvas");
    const diveAsciiEvenCtx = diveAsciiEvenCanvas.getContext("2d");
    const diveAsciiOddCanvas = document.createElement("canvas");
    const diveAsciiOddCtx = diveAsciiOddCanvas.getContext("2d");

    const vpCache = getOrCreateViewportSprites();
    if (
      !vpCache ||
      !sceneCtx ||
      !waterPatchCtx ||
      !bloomCtx ||
      !asciiEvenCtx ||
      !asciiOddCtx ||
      !diveBufCtx ||
      !diveAsciiEvenCtx ||
      !diveAsciiOddCtx
    ) {
      return;
    }

    const {
      landmarksCanvas,
      landmarksCtx,
      mapleBranchCanvas,
      mapleBranchCtx,
      sakuraBranchCanvas,
      sakuraBranchCtx,
      cruiseShipCanvas,
      cruiseShipCtx,
      creatureFrameCanvases,
      creatureFrameCtxs,
    } = vpCache;

    const pal = clonePalette(WORLD_THEME_PALETTES[targetThemeRef.current]);
    const initRest = CELESTIAL_REST[targetThemeRef.current];
    const sunPos: CelestialBodyPos = { x: initRest.sunX, y: initRest.sunY };
    const moonPos: CelestialBodyPos = { x: initRest.moonX, y: initRest.moonY };
    let celestialTheme: TimeOfDayTheme = targetThemeRef.current;
    const celTrans: CelestialTransitionState = {
      kind: "none",
      elapsed: 0,
      duration: 1.45,
      fromSun: { x: initRest.sunX, y: initRest.sunY },
      toSun: { x: initRest.sunX, y: initRest.sunY },
      fromMoon: { x: initRest.moonX, y: initRest.moonY },
      toMoon: { x: initRest.moonX, y: initRest.moonY },
    };
    let extraMetrics: SceneExtraMetrics = vpCache.extraMetrics;
    let creatureMetrics: UnderwaterCreatureMetrics = vpCache.creatureMetrics;

    // 1. Rank-equalized 2D spectral noise textures (128x128 tileable 1/f^beta for clouds, ocean swells & underwater rays)
    if (!cachedCloudTexA) {
      cachedCloudTexA = buildSpectralCloudNoise(NOISE_SIZE, 1.75, 4041);
    }
    if (!cachedCloudTexB) {
      cachedCloudTexB = buildSpectralCloudNoise(NOISE_SIZE, 1.55, 9017);
    }
    const cloudTexA = cachedCloudTexA;
    const cloudTexB = cachedCloudTexB;

    // 2. Pre-rendered 10x13px monospace ASCII glyph sprite atlases (1 per theme)
    if (!cachedAsciiAtlases) {
      cachedAsciiAtlases = {
        morning: buildAsciiAtlas(WORLD_THEME_PALETTES.morning),
        afternoon: buildAsciiAtlas(WORLD_THEME_PALETTES.afternoon),
        evening: buildAsciiAtlas(WORLD_THEME_PALETTES.evening),
        night: buildAsciiAtlas(WORLD_THEME_PALETTES.night),
      };
    }
    const asciiAtlases = cachedAsciiAtlases;

    // 3. Pre-rendered additive glow sprites for ocean water sparkles & shooting stars
    if (!cachedBaseGlow) {
      cachedBaseGlow = buildGlowSprite();
    }
    const baseGlow = cachedBaseGlow;
    if (!cachedThemeSparkGlows) {
      cachedThemeSparkGlows = {
        morning: buildTintedGlowSprite(baseGlow, WORLD_THEME_PALETTES.morning.sparkColor),
        afternoon: buildTintedGlowSprite(baseGlow, WORLD_THEME_PALETTES.afternoon.sparkColor),
        evening: buildTintedGlowSprite(baseGlow, WORLD_THEME_PALETTES.evening.sparkColor),
        night: buildTintedGlowSprite(baseGlow, WORLD_THEME_PALETTES.night.sparkColor),
      };
    }
    const themeSparkGlows = cachedThemeSparkGlows;
    if (!cachedCoreGlow) {
      cachedCoreGlow = buildTintedGlowSprite(baseGlow, [245, 250, 255]);
    }
    const coreGlow = cachedCoreGlow;

    const rand = mulberry32(9421);

    const stars: StarSpec[] = [];
    for (let i = 0; i < 115; i++) {
      stars.push({
        nx: rand(),
        ny: Math.pow(rand(), 1.3) * 0.5,
        size: i < 20 ? 1.5 + rand() * 0.85 : 0.65 + rand() * 0.8,
        phase: rand() * Math.PI * 2,
        speed: 0.75 + rand() * 1.85,
        sparkle: i < 20,
      });
    }

    // 28 floating ocean water glints / bioluminescent surface sparkles
    const sparks: SparkSpec[] = [];
    for (let i = 0; i < 28; i++) {
      sparks.push({
        nx: 0.04 + rand() * 0.92,
        z: Z_NEAR + 0.5 + Math.pow(rand(), 1.25) * 12.5,
        phase: rand() * Math.PI * 2,
        speed: 0.65 + rand() * 1.45,
        radius: 1.8 + rand() * 2.2,
        driftAmp: 10 + rand() * 22,
        dimOnly: i >= 16,
      });
    }

    // 36 rising specular ocean bubbles + 52 drifting marine-snow motes
    const uRand = mulberry32(7331);
    const bubbles: UnderwaterBubbleSpec[] = [];
    for (let i = 0; i < 36; i++) {
      bubbles.push({
        nx: 0.03 + uRand() * 0.94,
        ny: uRand(),
        radius: 1.6 + Math.pow(uRand(), 1.6) * 5.2,
        speed: 0.042 + uRand() * 0.068,
        phase: uRand() * Math.PI * 2,
        wobbleAmp: 5 + uRand() * 13,
      });
    }

    const marineSnow: MarineSnowSpec[] = [];
    for (let i = 0; i < 52; i++) {
      marineSnow.push({
        nx: uRand(),
        ny: uRand(),
        size: 0.9 + uRand() * 1.8,
        phase: uRand() * Math.PI * 2,
        speedX: 0.004 + uRand() * 0.01,
        speedY: -0.006 + uRand() * 0.014,
        alpha: 0.16 + uRand() * 0.34,
      });
    }

    // 14 falling autumn maple leaves + 18 falling sakura petals driven by left -> right wind gusts
    const fRand = mulberry32(5523);
    const foliage: FallingFoliageParticle[] = [];
    let foliageInitialized = false;

    const meteors: ShootingStar[] = [];
    const bursts: ClickBurst[] = [];
    const gustRipples: GustRipple[] = [];

    let width = 0;
    let height = 0;
    let bufW = 156;
    let bufH = 94;
    let sceneImgData = sceneCtx.createImageData(bufW, bufH);
    let waterPatchImgData = waterPatchCtx.createImageData(bufW, bufH);
    let diveImgData = diveBufCtx.createImageData(bufW, bufH);
    let skyRimMask = new Float32Array(bufW * bufH);
    let waterWaveMask = new Float32Array(bufW * bufH);
    let waterReflectMask = new Float32Array(bufW * bufH);
    let waterSunMask = new Float32Array(bufW * bufH);
    let diveCausticMask = new Float32Array(bufW * bufH);
    let diveFoamMask = new Float32Array(bufW * bufH);
    let diveCurrentMask = new Float32Array(bufW * bufH);
    let diveFrontWaveBufY = new Float32Array(bufW);
    let diveBackWaveBufY = new Float32Array(bufW);
    let diveMeniscusBufH = new Float32Array(bufW);
    let diveChopCrestBuf = new Float32Array(bufW);
    let skylineProfile = new Float32Array(bufW);

    let cols = 128;
    let rows = 62;
    let cellHash = new Float32Array(cols * rows);
    let asciiDirtyBoth = true;
    let diveAsciiDirtyBoth = true;
    let lastAtlasTheme: TimeOfDayTheme = targetThemeRef.current;
    let frameIdx = 0;
    let diveFrameIdx = 0;

    // Mutable physics positions for smooth hydrodynamic locomotion
    let shipPosInitialized = false;
    let shipPos = 0;
    let turtlePosInitialized = false;
    let turtlePos = 0;

    const spawnFoliageParticle = (
      kind: "maple" | "sakura",
      scatterVertical: boolean,
    ): FallingFoliageParticle => {
      const w = Math.max(320, width);
      const h = Math.max(320, height);
      const isMaple = kind === "maple";
      const sakuraTopY = Math.max(74, Math.round(h * 0.105));
      const baseX = isMaple
        ? w * (0.02 + fRand() * 0.22)
        : w * (0.72 + fRand() * 0.24);
      const baseY = isMaple
        ? h * (0.04 + fRand() * 0.22)
        : sakuraTopY + fRand() * Math.max(70, extraMetrics.sakuraH * 0.82);

      let x = baseX;
      let y = baseY;
      let age = 0;
      if (scatterVertical) {
        const flightFrac = fRand();
        const horizonPx = h * HORIZON_FRAC;
        const maxDrop = Math.max(100, horizonPx + (h - horizonPx) * 0.35 - baseY);
        y = baseY + flightFrac * maxDrop;
        x = isMaple
          ? baseX + flightFrac * w * (0.14 + fRand() * 0.36)
          : baseX + (flightFrac * w * 0.08 - fRand() * w * 0.12);
        age = 0.6 + flightFrac * 4;
      }

      return {
        kind,
        x,
        y,
        vx: isMaple ? 18 + fRand() * 22 : 10 + fRand() * 18,
        vy: isMaple ? 18 + fRand() * 14 : 18 + fRand() * 16,
        size: isMaple ? 5.8 + fRand() * 3.6 : 4.2 + fRand() * 2.8,
        rot: fRand() * Math.PI * 2,
        rotSpeed: (fRand() - 0.5) * 1.9,
        flipPhase: fRand() * Math.PI * 2,
        flipSpeed: 1.8 + fRand() * 2.1,
        swayPhase: fRand() * Math.PI * 2,
        swayFreq: 1.1 + fRand() * 1.2,
        swayAmp: isMaple ? 18 + fRand() * 20 : 16 + fRand() * 24,
        shadeIdx: Math.floor(fRand() * 3),
        landingDepth: 0.1 + fRand() * 0.62,
        age,
      };
    };

    const readTargetScroll = (): number => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      return clamp01(window.scrollY / maxScroll);
    };
    let smoothScroll = readTargetScroll();
    let prevHeroSubmerged: boolean | null = null;
    let prevDiveCtaVisible: boolean | null = null;

    const applyResize = (): boolean => {
      const nextW = Math.max(0, window.innerWidth);
      const nextH = Math.max(0, window.innerHeight);
      if (nextW <= 0 || nextH <= 0) {
        width = nextW;
        height = nextH;
        return false;
      }
      const prevW = width;
      const prevH = height;
      width = nextW;
      height = nextH;

      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);

      fgCanvas.width = width;
      fgCanvas.height = height;
      fgCanvas.style.width = `${width}px`;
      fgCanvas.style.height = `${height}px`;
      fgCtx.setTransform(1, 0, 0, 1, 0, 0);

      diveCanvas.width = width;
      diveCanvas.height = height;
      diveCanvas.style.width = `${width}px`;
      diveCanvas.style.height = `${height}px`;
      diveCtx.setTransform(1, 0, 0, 1, 0, 0);

      bufW = Math.min(160, Math.max(116, Math.round(width / 8.2)));
      bufH = Math.min(96, Math.max(70, Math.round(height / 7.8)));
      sceneCanvas.width = bufW;
      sceneCanvas.height = bufH;
      waterPatchCanvas.width = bufW;
      waterPatchCanvas.height = bufH;
      diveBufCanvas.width = bufW;
      diveBufCanvas.height = bufH;
      bloomCanvas.width = Math.max(24, Math.round(bufW / 5));
      bloomCanvas.height = Math.max(16, Math.round(bufH / 5));
      sceneImgData = sceneCtx.createImageData(bufW, bufH);
      waterPatchImgData = waterPatchCtx.createImageData(bufW, bufH);
      diveImgData = diveBufCtx.createImageData(bufW, bufH);
      skyRimMask = new Float32Array(bufW * bufH);
      waterWaveMask = new Float32Array(bufW * bufH);
      waterReflectMask = new Float32Array(bufW * bufH);
      waterSunMask = new Float32Array(bufW * bufH);
      diveCausticMask = new Float32Array(bufW * bufH);
      diveFoamMask = new Float32Array(bufW * bufH);
      diveCurrentMask = new Float32Array(bufW * bufH);
      diveFrontWaveBufY = new Float32Array(bufW);
      diveBackWaveBufY = new Float32Array(bufW);
      diveMeniscusBufH = new Float32Array(bufW);
      diveChopCrestBuf = new Float32Array(bufW);
      skylineProfile = new Float32Array(bufW);

      asciiEvenCanvas.width = width;
      asciiEvenCanvas.height = height;
      asciiOddCanvas.width = width;
      asciiOddCanvas.height = height;
      diveAsciiEvenCanvas.width = width;
      diveAsciiEvenCanvas.height = height;
      diveAsciiOddCanvas.width = width;
      diveAsciiOddCanvas.height = height;

      const curTheme = targetThemeRef.current;
      if (
        vpCache.width === width &&
        vpCache.height === height &&
        vpCache.bufW === bufW &&
        vpCache.theme === curTheme &&
        vpCache.skylineProfile.length === bufW
      ) {
        skylineProfile.set(vpCache.skylineProfile);
        extraMetrics = vpCache.extraMetrics;
        creatureMetrics = vpCache.creatureMetrics;
      } else {
        landmarksCanvas.width = width;
        landmarksCanvas.height = height;
        paintWorldLandmarks(
          landmarksCtx,
          width,
          height,
          Math.round(height * HORIZON_FRAC),
          curTheme,
          skylineProfile,
        );
        extraMetrics = paintSceneExtras(
          mapleBranchCanvas,
          mapleBranchCtx,
          sakuraBranchCanvas,
          sakuraBranchCtx,
          cruiseShipCanvas,
          cruiseShipCtx,
          width,
          height,
          curTheme,
        );
        creatureMetrics = paintUnderwaterCreatures(
          creatureFrameCanvases,
          creatureFrameCtxs,
          width,
          height,
          curTheme,
        );
        vpCache.width = width;
        vpCache.height = height;
        vpCache.bufW = bufW;
        vpCache.theme = curTheme;
        vpCache.skylineProfile = new Float32Array(skylineProfile);
        vpCache.extraMetrics = extraMetrics;
        vpCache.creatureMetrics = creatureMetrics;
      }

      // Frame bow-right 3D tall ship nicely on left-mid ocean at load time so it sails dramatically across OVERSEAS
      const leftEntryMargin = extraMetrics.shipW * 0.7;
      if (!shipPosInitialized || prevW <= 0) {
        shipPos = width * 0.28 + leftEntryMargin;
        shipPosInitialized = true;
      } else {
        shipPos = (shipPos / prevW) * width;
      }
      if (!turtlePosInitialized || prevW <= 0) {
        turtlePos = width * 0.8 + creatureMetrics.turtleW * 0.8;
        turtlePosInitialized = true;
      } else {
        turtlePos = (turtlePos / prevW) * width;
      }

      if (!foliageInitialized) {
        foliage.length = 0;
        for (let i = 0; i < 14; i++) foliage.push(spawnFoliageParticle("maple", true));
        for (let i = 0; i < 18; i++) foliage.push(spawnFoliageParticle("sakura", true));
        foliageInitialized = true;
      } else if (prevW > 0 && prevH > 0) {
        const sx = width / prevW;
        const sy = height / prevH;
        for (let i = 0; i < foliage.length; i++) {
          foliage[i].x *= sx;
          foliage[i].y *= sy;
        }
      }

      asciiDirtyBoth = true;
      diveAsciiDirtyBoth = true;

      cols = Math.max(32, Math.min(138, Math.ceil(width / GLYPH_W)));
      rows = Math.max(24, Math.min(70, Math.ceil(height / GLYPH_H)));
      cellHash = new Float32Array(cols * rows);
      const hr = mulberry32(4117);
      for (let i = 0; i < cellHash.length; i++) cellHash[i] = hr();
      return true;
    };

    applyResize();

    /**
     * Renders either even (rowParity=0) or odd (rowParity=1) rows onto its cached ASCII layer canvas.
     * Above horizon: cloud rim shimmer & quiet sky stars.
     * Below horizon: aurora.py vertical reflection streaks (|, :, ;) & horizontal perspective wave crests (~, -, =, +).
     */
    const paintAsciiParityLayer = (
      layerCtx: CanvasRenderingContext2D,
      rowParity: 0 | 1,
      atlas: HTMLCanvasElement,
      horizonFrac: number,
      t: number,
      data: Uint8ClampedArray,
      isDaySky: boolean,
    ): void => {
      layerCtx.clearRect(0, 0, width, height);
      const asciiHorizonRow = Math.round(rows * horizonFrac);
      const stepX = width / cols;
      const stepY = height / rows;
      const tSlow = t * 1.25;

      for (let row = rowParity; row < rows; row += 2) {
        const dy = Math.round((row + 0.5) * stepY - GLYPH_H * 0.5);
        const isSky = row < asciiHorizonRow - 1;
        const isShoreline = row === asciiHorizonRow - 1 || row === asciiHorizonRow;
        const rowBase = row * cols;
        const bufY = Math.min(bufH - 1, Math.floor(((row + 0.5) / rows) * bufH));
        const maskRow = bufY * bufW;

        for (let col = 0; col < cols; col++) {
          const cellIdx = rowBase + col;
          const hash = cellHash[cellIdx];
          const slowWave = Math.sin(tSlow + hash * 6.283 + col * 0.14 + row * 0.18);
          const bufX = Math.min(bufW - 1, Math.floor(((col + 0.5) / cols) * bufW));
          const bufPix = maskRow + bufX;

          let gIdx = -1;
          let tintRow = 0;

          if (isSky) {
            const rimEnergy = skyRimMask[bufPix];
            if (rimEnergy > 0.2) {
              const d = clamp01(rimEnergy * 0.94 + slowWave * 0.08);
              gIdx = SKY_RIM_IDX[Math.min(SKY_RIM_IDX.length - 1, Math.floor(d * SKY_RIM_IDX.length))];
              tintRow = rimEnergy > 0.5 ? 2 : 1;
            } else if (hash > 0.89 && slowWave > 0.18) {
              const pOff = bufPix << 2;
              const lum = (data[pOff] * 0.299 + data[pOff + 1] * 0.587 + data[pOff + 2] * 0.114) * 0.00392;
              if (isDaySky || lum > 0.18) {
                gIdx = SKY_QUIET_IDX[Math.floor(hash * 9) % 3];
                tintRow = 0;
              }
            }
          } else if (isShoreline) {
            if (hash > 0.68) {
              gIdx = SHORE_IDX[Math.floor((hash * 7 + slowWave + 1) * 2.5) % SHORE_IDX.length];
              tintRow = 3;
            }
          } else {
            // aurora.py Ocean ASCII Layer: Sun/Moon shimmer column, horizontal wave patches, and vertical reflection streaks
            const sunEnergy = waterSunMask[bufPix];
            const waveEnergy = waterWaveMask[bufPix];
            const reflEnergy = waterReflectMask[bufPix];

            if (sunEnergy > 0.36 && hash > 0.24) {
              const sd = clamp01(sunEnergy * 0.88 + slowWave * 0.12);
              gIdx =
                WATER_SUNPATH_IDX[
                  Math.min(WATER_SUNPATH_IDX.length - 1, Math.floor(sd * WATER_SUNPATH_IDX.length))
                ];
              tintRow = 6;
            } else if (waveEnergy > 0.38 && ((col + row) & 1) === 0) {
              const wd = clamp01(waveEnergy * 0.9 + slowWave * 0.1);
              gIdx =
                WATER_WAVE_IDX[
                  Math.min(WATER_WAVE_IDX.length - 1, Math.floor(wd * WATER_WAVE_IDX.length))
                ];
              tintRow = 5;
            } else if (reflEnergy > 0.28 && (col & 1) === (row & 1) && hash > 0.32) {
              const rd = clamp01(reflEnergy * 0.85 + hash * 0.25);
              gIdx =
                WATER_REFLECT_IDX[
                  Math.min(WATER_REFLECT_IDX.length - 1, Math.floor(rd * WATER_REFLECT_IDX.length))
                ];
              tintRow = 4;
            } else if (hash > 0.86 && slowWave > 0.05) {
              gIdx = WATER_WAVE_IDX[Math.floor(hash * 11) % 4];
              tintRow = 7;
            }
          }

          if (gIdx < 0) continue;
          const dx = Math.round((col + 0.5) * stepX - GLYPH_W * 0.5);
          layerCtx.drawImage(
            atlas,
            gIdx * GLYPH_W,
            tintRow * GLYPH_H,
            GLYPH_W,
            GLYPH_H,
            dx,
            dy,
            GLYPH_W,
            GLYPH_H,
          );
        }
      }
    };

    const spawnShootingStar = (fromX?: number, fromY?: number): void => {
      const startX = fromX ?? width * (0.14 + Math.random() * 0.68);
      const startY = fromY ?? height * (0.04 + Math.random() * 0.17);
      const dir = startX > width * 0.5 ? -1 : 1;
      const speed = 310 + Math.random() * 180;
      meteors.push({
        x: startX,
        y: startY,
        vx: dir * speed * 0.88,
        vy: speed * 0.42,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.44,
        len: 84 + Math.random() * 76,
      });
    };

    let meteorTimer = 2.6;
    let driftDist = 0;

    /**
     * Full-frame interleaved underwater ASCII texture engine (0 per-frame fillText — blits from cached atlas).
     * Alternates even/odd rows matching the surface ASCII soul: frothy meniscus foam (= ~ * # @),
     * volumetric caustic light-shaft glyphs (| : ; + * ~), and deep pelagic currents (~ - . : ;).
     */
    const paintDiveAsciiParityLayer = (
      layerCtx: CanvasRenderingContext2D,
      rowParity: 0 | 1,
      atlas: HTMLCanvasElement,
      t: number,
    ): void => {
      layerCtx.clearRect(0, 0, width, height);
      const stepX = width / cols;
      const stepY = height / rows;
      const tSlow = t * 1.1;

      for (let row = rowParity; row < rows; row += 2) {
        const dy = Math.round((row + 0.5) * stepY - GLYPH_H * 0.5);
        const bufY = Math.min(bufH - 1, Math.floor(((row + 0.5) / rows) * bufH));
        const maskRow = bufY * bufW;
        const rowBase = row * cols;

        for (let col = 0; col < cols; col++) {
          const bufX = Math.min(bufW - 1, Math.floor(((col + 0.5) / cols) * bufW));
          // Strictly stay beneath/on the organic split-surface wave meniscus
          if (bufY < diveFrontWaveBufY[bufX] - 0.6) continue;

          const bufPix = maskRow + bufX;
          const foamE = diveFoamMask[bufPix];
          const causticE = diveCausticMask[bufPix];
          const curE = diveCurrentMask[bufPix];

          const hash = cellHash[rowBase + col];
          const slowWave = Math.sin(tSlow + hash * 6.283 + col * 0.16 + row * 0.2);

          let gIdx = -1;
          let tintRow = 7;

          if (foamE > 0.3 && hash > 0.2) {
            const fd = clamp01(foamE * 0.92 + slowWave * 0.08);
            gIdx = DIVE_FOAM_IDX[Math.min(DIVE_FOAM_IDX.length - 1, Math.floor(fd * DIVE_FOAM_IDX.length))];
            tintRow = foamE > 0.62 ? 8 : 6;
          } else if (causticE > 0.22 && ((col + row) & 1) === 0 && hash > 0.18) {
            const cd = clamp01(causticE * 0.9 + slowWave * 0.1);
            gIdx =
              DIVE_CAUSTIC_IDX[
                Math.min(DIVE_CAUSTIC_IDX.length - 1, Math.floor(cd * DIVE_CAUSTIC_IDX.length))
              ];
            tintRow = causticE > 0.52 ? 6 : 5;
          } else if (curE > 0.32 && (col & 1) === (row & 1) && hash > 0.28) {
            const ed = clamp01(curE * 0.88 + slowWave * 0.12);
            gIdx =
              DIVE_CURRENT_IDX[
                Math.min(DIVE_CURRENT_IDX.length - 1, Math.floor(ed * DIVE_CURRENT_IDX.length))
              ];
            tintRow = 4;
          } else if (hash > 0.9 && slowWave > 0.12) {
            gIdx = DIVE_CURRENT_IDX[Math.floor(hash * 13) % DIVE_CURRENT_IDX.length];
            tintRow = 7;
          }

          if (gIdx < 0) continue;
          const dx = Math.round((col + 0.5) * stepX - GLYPH_W * 0.5);
          layerCtx.drawImage(
            atlas,
            gIdx * GLYPH_W,
            tintRow * GLYPH_H,
            GLYPH_W,
            GLYPH_H,
            dx,
            dy,
            GLYPH_W,
            GLYPH_H,
          );
        }
      }
    };

    /**
     * Renders the photorealistic procedural spectral underwater world onto `diveCanvas` (z-index: 15):
     * - Low-res spectral ocean-interior buffer (`diveBufCanvas`, ~156x94 upscaled smoothly) with:
     *   * Organic noise-modulated split-surface wave cross-section (sloping dark back-face + backlit emerald-jade meniscus)
     *   * Continuous per-pixel fBm volumetric caustic light shafts (ZERO polygon stripes) + Snell's window shimmer
     *   * Beer-Lambert pelagic-to-abyss depth absorption
     * - Full-frame interleaved underwater ASCII texture (`diveAsciiEvenCanvas` / `diveAsciiOddCanvas`, 0 fillText)
     * - All 7 real 3D-animated ASCII marine species (`UNDERWATER_CREATURE_ANIMS`) with smooth keyframe cross-fading
     * - Rising specular ocean bubbles (36), drifting marine snow (52), and trapped crest foam micro-bubbles
     */
    const renderDiveOverlay = (
      t: number,
      dt: number,
      animate: boolean,
      scrollP: number,
      waterlineBaseY: number,
      curTheme: TimeOfDayTheme,
      activeCelU: number,
    ): void => {
      diveCtx.clearRect(0, 0, width, height);
      if (scrollP <= 0.003 || width <= 0 || height <= 0) return;

      const uPal = UNDERWATER_PALETTES[curTheme];
      const waveT = animate ? t : 0;
      const waveAmpScale = animate ? 1 : 0.45;
      const deepOpaque = smoothstep(0.44, 0.56, scrollP);
      const baseBufY = (waterlineBaseY / height) * bufH;
      const invBufW = 1 / bufW;
      const invBufH = 1 / bufH;
      const bufToScreenX = width / bufW;
      const bufToScreenY = height / bufH;

      // 1. Compute organic multi-octave split-surface front & back wave cross-section profiles per buffer column
      const meniscusHs = diveMeniscusBufH;
      const chopCrests = diveChopCrestBuf;
      for (let bx = 0; bx < bufW; bx++) {
        const u = bx * invBufW;
        const nChop1 = sampleTile128(cloudTexA, u * 1.45 - waveT * 0.052, 0.27 + waveT * 0.016);
        const nChop2 = sampleTile128(cloudTexB, u * 3.15 + waveT * 0.08, 0.61 - waveT * 0.022);
        const nBack = sampleTile128(cloudTexA, u * 2.25 - waveT * 0.038, 0.78 + waveT * 0.014);

        const swell =
          Math.sin(u * Math.PI * 3.1 - waveT * 1.15) * 2.0 +
          Math.sin(u * Math.PI * 6.8 - waveT * 1.85 + 1.3) * 0.9;
        const chop = (nChop1 - 0.5) * 4.4 + (nChop2 - 0.5) * 2.1;
        const crestPeak = Math.pow(clamp01(nChop1 * 0.65 + nChop2 * 0.35), 2.1) * 2.3;
        const frontY = baseBufY + (swell + chop - crestPeak) * waveAmpScale;

        const backSep = 2.2 + nBack * 4.2 + smoothstep(0.42, 0.92, nChop1) * 2.1;
        const backY = frontY - backSep * (0.65 + 0.35 * waveAmpScale);

        diveFrontWaveBufY[bx] = frontY;
        diveBackWaveBufY[bx] = backY;
        meniscusHs[bx] = 3.2 + (nChop1 * 0.62 + nChop2 * 0.38) * 3.8;
        chopCrests[bx] = nChop2;
      }

      // 2. Render procedural spectral ocean-interior buffer (`diveBufCanvas`) with fBm volumetric caustic shafts
      const dData = diveImgData.data;
      const focalX = activeCelU * bufW;
      const focalY = baseBufY - bufH * 0.46;
      const diveDim = 1 - smoothstep(0.55, 1.0, scrollP) * 0.38;
      const scrollDepthLift = smoothstep(0.36, 1.0, scrollP) * 0.48;
      const skyReflR = pal.skyline[0] * 0.65 + pal.haze[0] * 0.35;
      const skyReflG = pal.skyline[1] * 0.65 + pal.haze[1] * 0.35;
      const skyReflB = pal.skyline[2] * 0.65 + pal.haze[2] * 0.35;

      for (let by = 0; by < bufH; by++) {
        const rowPix = by * bufW;
        const rowOff = rowPix << 2;
        const dyFocal = Math.max(4, by - focalY);

        for (let bx = 0; bx < bufW; bx++) {
          const pix = rowPix + bx;
          const idx = rowOff + (bx << 2);
          const frontY = diveFrontWaveBufY[bx];
          const backY = diveBackWaveBufY[bx];

          if (by < backY - 1.0) {
            dData[idx] = 0;
            dData[idx + 1] = 0;
            dData[idx + 2] = 0;
            dData[idx + 3] = 0;
            diveCausticMask[pix] = 0;
            diveFoamMask[pix] = 0;
            diveCurrentMask[pix] = 0;
            continue;
          }

          if (by < frontY) {
            // 2a. Upper 3D sloping ocean back-face catching sky/sun Fresnel reflection & foamy wave crests
            const edgeA = smoothstep(backY - 1.0, backY + 0.55, by);
            const surfFrac = clamp01((by - backY) / Math.max(1, frontY - backY));
            const surfTex = sampleTile128(
              cloudTexB,
              bx * invBufW * 3.8 - waveT * 0.07,
              surfFrac * 1.4 + waveT * 0.03,
            );
            const fres = (1 - surfFrac) * 0.44 + 0.14;
            let r = uPal.refractDarkRgb[0] * (1 - fres) + skyReflR * fres;
            let g = uPal.refractDarkRgb[1] * (1 - fres) + skyReflG * fres;
            let b = uPal.refractDarkRgb[2] * (1 - fres) + skyReflB * fres;

            const crestFoam =
              smoothstep(0.56, 0.88, surfTex * 0.68 + chopCrests[bx] * 0.32) *
              (0.45 + 0.55 * smoothstep(0.05, 0.7, surfFrac));
            if (crestFoam > 0.02) {
              r += (uPal.foamRgb[0] - r) * crestFoam * 0.88;
              g += (uPal.foamRgb[1] - g) * crestFoam * 0.88;
              b += (uPal.foamRgb[2] - b) * crestFoam * 0.88;
            }
            const backAlpha = clamp01(edgeA * (0.74 + 0.22 * surfFrac + 0.26 * deepOpaque));
            dData[idx] = clamp255(r);
            dData[idx + 1] = clamp255(g);
            dData[idx + 2] = clamp255(b);
            dData[idx + 3] = clamp255(backAlpha * 255);
            diveFoamMask[pix] = crestFoam;
            diveCausticMask[pix] = 0;
            diveCurrentMask[pix] = 0;
            continue;
          }

          // 2b. Underwater interior below camera-lens meniscus (`frontY`)
          const dyBelow = by - frontY;
          const depthNorm = clamp01(dyBelow * invBufH);
          const effectiveDepth = clamp01(depthNorm * 0.86 + scrollDepthLift);

          // Rich Beer-Lambert pelagic-to-abyss depth gradient
          let r: number;
          let g: number;
          let b: number;
          if (effectiveDepth < 0.36) {
            const u = effectiveDepth / 0.36;
            r = uPal.upperRgb[0] + (uPal.midRgb[0] - uPal.upperRgb[0]) * u;
            g = uPal.upperRgb[1] + (uPal.midRgb[1] - uPal.upperRgb[1]) * u;
            b = uPal.upperRgb[2] + (uPal.midRgb[2] - uPal.upperRgb[2]) * u;
          } else {
            const u = (effectiveDepth - 0.36) / 0.64;
            r = uPal.midRgb[0] + (uPal.abyssRgb[0] - uPal.midRgb[0]) * u;
            g = uPal.midRgb[1] + (uPal.abyssRgb[1] - uPal.midRgb[1]) * u;
            b = uPal.midRgb[2] + (uPal.abyssRgb[2] - uPal.midRgb[2]) * u;
          }

          // Backlit translucent emerald-jade meniscus ribbon (`dyBelow < meniscusH + 4`)
          const menH = meniscusHs[bx];
          let foamMaskVal = 0;
          let meniscusTranslucency = 0;
          if (dyBelow < menH + 4.0) {
            const inMeniscus = 1 - smoothstep(0.0, menH, dyBelow);
            meniscusTranslucency = inMeniscus;
            const sssGlow = inMeniscus * (0.58 + 0.42 * chopCrests[bx]);
            r += (uPal.lipRgb[0] - r) * sssGlow * 0.86;
            g += (uPal.lipRgb[1] - g) * sssGlow * 0.86;
            b += (uPal.lipRgb[2] - b) * sssGlow * 0.86;

            // Subtle dark emerald-teal refractive underside lip contour at base of meniscus
            const rimDist = (dyBelow - menH * 0.88) / 1.45;
            const rimDark = Math.exp(-(rimDist * rimDist)) * 0.46;
            r += (uPal.refractDarkRgb[0] - r) * rimDark;
            g += (uPal.refractDarkRgb[1] - g) * rimDark;
            b += (uPal.refractDarkRgb[2] - b) * rimDark;

            // Frothy white under-crest foam wisps & trapped air sheen clinging to frontWaveY
            if (dyBelow < 2.2) {
              const lipFoam =
                (1 - dyBelow / 2.2) *
                smoothstep(0.32, 0.86, chopCrests[bx] * 0.72 + (1 - dyBelow / 2.2) * 0.36);
              r += (uPal.foamRgb[0] - r) * lipFoam * 0.72;
              g += (uPal.foamRgb[1] - g) * lipFoam * 0.72;
              b += (uPal.foamRgb[2] - b) * lipFoam * 0.72;
              foamMaskVal = lipFoam;
            }
          }

          // Continuous per-pixel fBm volumetric caustic light shafts (ZERO polygon stripes!)
          const ang = Math.atan2(bx - focalX, dyFocal);
          const n1 = sampleTile128(cloudTexA, ang * 1.15 - waveT * 0.022, depthNorm * 0.26 - waveT * 0.014);
          const n2 = sampleTile128(cloudTexB, ang * 2.45 + waveT * 0.036, depthNorm * 0.52 - waveT * 0.026);
          const nFine = sampleTile128(cloudTexA, ang * 4.2 - waveT * 0.048, depthNorm * 0.78 - waveT * 0.038);
          const rayRaw = clamp01(n1 * 0.54 + n2 * 0.31 + nFine * 0.15);
          const lateralEnv = Math.exp(-ang * ang * 1.15);
          const topLip = smoothstep(0.0, 0.075, depthNorm);
          const beerAtten = Math.exp(-depthNorm * 2.25);
          const rayEnergy =
            Math.pow(rayRaw, 2.55) * 2.45 * topLip * beerAtten * (0.44 + 0.56 * lateralEnv) * diveDim;

          // Snell's-window underside caustic web shimmer right beneath the surface (`depthNorm < 0.19`)
          let causticWeb = 0;
          if (depthNorm < 0.19) {
            const snellZone = (1 - smoothstep(0.02, 0.19, depthNorm)) * smoothstep(0.0, 0.03, depthNorm);
            const webN = sampleTile128(
              cloudTexB,
              bx * 0.035 - waveT * 0.058,
              depthNorm * 2.4 + waveT * 0.038,
            );
            causticWeb = snellZone * Math.pow(webN, 2.15) * 0.72 * diveDim;
          }

          const totalLight = clamp01(rayEnergy * uPal.rayAlpha * 2.65 + causticWeb * 0.55);
          if (totalLight > 0.005) {
            r += (uPal.rayRgb[0] - r) * totalLight + uPal.rayRgb[0] * totalLight * 0.16;
            g += (uPal.rayRgb[1] - g) * totalLight + uPal.rayRgb[1] * totalLight * 0.16;
            b += (uPal.rayRgb[2] - b) * totalLight + uPal.rayRgb[2] * totalLight * 0.16;
          }

          // Ambient deep pelagic current eddy mask for interleaved underwater ASCII
          const curNoise = sampleTile128(
            cloudTexB,
            bx * 0.022 + waveT * 0.015,
            by * 0.032 + scrollP * 0.45,
          );
          diveCurrentMask[pix] = smoothstep(0.5, 0.88, curNoise) * smoothstep(0.06, 0.22, depthNorm);
          diveCausticMask[pix] = clamp01(rayEnergy * 0.95 + causticWeb * 0.85);
          diveFoamMask[pix] = foamMaskVal;

          // Split-surface translucency: OVERSEAS ghosts visibly through turbulent emerald meniscus (`scrollP <= 0.44`),
          // smoothly ramping to 100% opaque across `scrollP 0.44..0.56` so zero surface bleeds deep underwater!
          const interiorAlpha =
            meniscusTranslucency > 0.01
              ? (0.64 + (1 - meniscusTranslucency) * 0.24 + foamMaskVal * 0.14)
              : 0.88 + smoothstep(0.06, 0.44, depthNorm) * 0.11;
          const finalAlpha = clamp01(interiorAlpha + (1 - interiorAlpha) * deepOpaque);

          dData[idx] = clamp255(r);
          dData[idx + 1] = clamp255(g);
          dData[idx + 2] = clamp255(b);
          dData[idx + 3] = clamp255(finalAlpha * 255);
        }
      }

      diveBufCtx.putImageData(diveImgData, 0, 0);
      diveCtx.imageSmoothingEnabled = true;
      diveCtx.drawImage(diveBufCanvas, 0, 0, width, height);

      // 3. Full-Frame Interleaved Underwater ASCII Layer (zero per-frame fillText!)
      {
        const atlas = asciiAtlases[curTheme];
        if (diveAsciiDirtyBoth || !animate) {
          paintDiveAsciiParityLayer(diveAsciiEvenCtx, 0, atlas, t);
          paintDiveAsciiParityLayer(diveAsciiOddCtx, 1, atlas, t);
          diveAsciiDirtyBoth = false;
        } else if ((diveFrameIdx & 1) === 0) {
          paintDiveAsciiParityLayer(diveAsciiEvenCtx, 0, atlas, t);
        } else {
          paintDiveAsciiParityLayer(diveAsciiOddCtx, 1, atlas, t);
        }
        diveFrameIdx++;

        diveCtx.save();
        diveCtx.globalAlpha = 0.56;
        diveCtx.drawImage(diveAsciiEvenCanvas, 0, 0);
        diveCtx.drawImage(diveAsciiOddCanvas, 0, 0);
        diveCtx.restore();
      }

      // 4. Clip strictly below the organic `frontWaveY` meniscus for marine creatures, bubbles & snow
      diveCtx.save();
      diveCtx.beginPath();
      diveCtx.moveTo(0, diveFrontWaveBufY[0] * bufToScreenY);
      for (let bx = 1; bx < bufW; bx++) {
        diveCtx.lineTo((bx + 0.5) * bufToScreenX, diveFrontWaveBufY[bx] * bufToScreenY);
      }
      diveCtx.lineTo(width, diveFrontWaveBufY[bufW - 1] * bufToScreenY);
      diveCtx.lineTo(width, height);
      diveCtx.lineTo(0, height);
      diveCtx.closePath();
      diveCtx.clip();

      // 5. All 7 Real 3D-Animated Marine Species (`UNDERWATER_CREATURE_ANIMS`) across fixed vertical depth lanes
      const {
        whaleW,
        whaleH,
        mantaW,
        mantaH,
        turtleW,
        turtleH,
        dolphinW,
        dolphinH,
        clownW,
        clownH,
        blueTangW,
        blueTangH,
        jellyW,
        jellyH,
      } = creatureMetrics;

      // 5a. GIANT MANTA RAY (6 real 3D wing-flapping frames, flipped LEFT, lower-center fixed lane)
      {
        const mantaSpan = width + mantaW * 1.5;
        const mantaStart = width * 0.74 + mantaW * 0.75;
        const mantaX =
          ((((mantaStart - (animate ? t * 20 : 0)) % mantaSpan) + mantaSpan) % mantaSpan) -
          mantaW * 0.75;
        const arcY = animate ? Math.sin(t * 0.42 + 0.6) * 24 : 0;
        const arcSlope = animate ? (Math.cos(t * 0.42 + 0.6) * 24 * 0.42) / 20 : 0;
        const mantaBank = Math.atan(arcSlope) * 0.24;
        const mantaY = height * 0.74 + arcY;

        if (mantaY > -mantaH && mantaY < height + mantaH) {
          const mantaFrames = creatureFrameCanvases.manta;
          const mantaFrameFloat = animate ? t * 0.52 * mantaFrames.length : 0;
          drawAnimatedCreature(
            diveCtx,
            mantaFrames,
            mantaFrameFloat,
            mantaX,
            mantaY,
            mantaW,
            mantaH,
            0.91,
            mantaBank,
            true,
          );
        }
      }

      // 5b. PACIFIC BLUE TANG SHOAL (5 fish, facing RIGHT, lower-left fixed lane)
      {
        const tangMargin = blueTangW * 2.2;
        const tangSpan = width + blueTangW * 6.0;
        const leadStart = width * 0.24 + tangMargin;
        const leadX =
          ((((leadStart + (animate ? t * 23 : 0)) % tangSpan) + tangSpan) % tangSpan) -
          tangMargin;
        const leadBaseY = height * 0.80;
        const tangCanvas = creatureFrameCanvases.blue_tang[0];

        if (tangCanvas && leadBaseY > -blueTangH * 3 && leadBaseY < height + blueTangH * 3) {
          const SLICES = 5;
          const srcSliceW = blueTangW / SLICES;
          for (let f = 0; f < BLUE_TANG_SHOAL.length; f++) {
            const fo = BLUE_TANG_SHOAL[f];
            const fw = blueTangW * fo.scale;
            const fh = blueTangH * fo.scale;
            const dstSliceW = fw / SLICES;
            const fx = leadX + fo.dx * blueTangW * 0.95 + (animate ? Math.sin(t * 1.3 + fo.phase) * 6 : 0);
            const waveY = animate ? Math.sin(t * 1.25 + 1.8 + fo.dx * 0.62) * 14 : 0;
            const vy = animate ? Math.cos(t * 1.25 + 1.8 + fo.dx * 0.62) * 14 * 1.25 : 0;
            const fy = leadBaseY + fo.dy * blueTangH * 0.96 + waveY;
            const bank = Math.atan2(vy, 23 * 2.2) * 0.48;

            diveCtx.save();
            diveCtx.translate(fx, fy);
            diveCtx.rotate(bank);
            diveCtx.globalAlpha = 0.92;
            for (let s = 0; s < SLICES; s++) {
              const u = (s + 0.5) / SLICES;
              const tailWeight = 1 - u;
              const sliceDy = animate
                ? Math.sin(t * 6.5 + fo.phase + u * 4.8) * (tailWeight * tailWeight) * 5.0 * fo.scale
                : 0;
              const sx = s * srcSliceW;
              diveCtx.drawImage(
                tangCanvas,
                sx,
                0,
                Math.min(blueTangW - sx, srcSliceW + 0.8),
                blueTangH,
                -fw * 0.5 + s * dstSliceW,
                -fh * 0.5 + sliceDy,
                dstSliceW + 0.8,
                fh,
              );
            }
            diveCtx.restore();
          }
        }
      }

      // 5c. CLOWNFISH SCHOOL (5 fish, 4 real 3D frames each, facing RIGHT, mid-left fixed lane)
      {
        const clownMargin = clownW * 2.2;
        const clownSpan = width + clownW * 6.0;
        const leadStart = width * 0.14 + clownMargin;
        const leadX =
          ((((leadStart + (animate ? t * 25 : 0)) % clownSpan) + clownSpan) % clownSpan) -
          clownMargin;
        const leadBaseY = height * 0.54;
        const clownFrames = creatureFrameCanvases.clownfish;

        if (leadBaseY > -clownH * 3 && leadBaseY < height + clownH * 3) {
          for (let f = 0; f < CLOWNFISH_SCHOOL.length; f++) {
            const fo = CLOWNFISH_SCHOOL[f];
            const fw = clownW * fo.scale;
            const fh = clownH * fo.scale;
            const fx = leadX + fo.dx * clownW * 0.98 + (animate ? Math.sin(t * 1.45 + fo.phase) * 6.5 : 0);
            const waveY = animate ? Math.sin(t * 1.4 + fo.dx * 0.65) * 12 : 0;
            const vy = animate ? Math.cos(t * 1.4 + fo.dx * 0.65) * 12 * 1.4 : 0;
            const fy = leadBaseY + fo.dy * clownH * 1.12 + waveY;
            const bank = Math.atan2(vy, 25 * 2.4) * 0.45;
            const frameFloat = animate ? (t * 1.25 + fo.phase * 0.18) * clownFrames.length : f % clownFrames.length;
            drawAnimatedCreature(diveCtx, clownFrames, frameFloat, fx, fy, fw, fh, 0.95, bank);
          }
        }
      }

      // 5d. FLATBACK SEA TURTLE (6 real 3D flipper-rowing frames, flipped LEFT — serene Right -> Left glide, mid-right fixed lane)
      {
        const turtleSpan = width + turtleW * 1.8;
        const strokePhase = t * 0.68 * Math.PI * 2;
        if (animate && dt > 0) {
          // Ultra-gentle ±10% hydrodynamic stroke cadence gliding Right -> Left (-x)
          const speedMult = 1 + 0.1 * Math.sin(strokePhase);
          turtlePos = (turtlePos - 22 * speedMult * dt) % turtleSpan;
          if (turtlePos < 0) turtlePos += turtleSpan;
        }
        const turtleX = turtlePos - turtleW * 0.8;
        const turtleGlideY = animate ? Math.sin(t * 0.62) * 8 : 0;
        const turtleY = height * 0.56 + turtleGlideY;

        if (turtleY > -turtleH && turtleY < height + turtleH) {
          const turtlePitch = animate ? Math.sin(strokePhase - 0.4) * 0.035 : -0.015;
          const turtleFrames = creatureFrameCanvases.turtle;
          const turtleFrameFloat = animate ? t * 0.68 * turtleFrames.length : 0;
          drawAnimatedCreature(
            diveCtx,
            turtleFrames,
            turtleFrameFloat,
            turtleX,
            turtleY,
            turtleW,
            turtleH,
            0.95,
            turtlePitch,
            true,
          );
        }
      }

      // 5e. BOTTLENOSE DOLPHIN (6 real 3D tail-fluke swim frames, facing RIGHT, upper-left sunlit fixed lane)
      {
        const dolphinSpan = width + dolphinW * 1.7;
        const dolphinStart = width * 0.18 + dolphinW * 0.85;
        const dolphinX =
          ((((dolphinStart + (animate ? t * 28 : 0)) % dolphinSpan) + dolphinSpan) % dolphinSpan) -
          dolphinW * 0.85;
        const dolWaveY = animate ? Math.sin(t * 0.95 + 0.8) * 18 : 0;
        const dolVy = animate ? Math.cos(t * 0.95 + 0.8) * 18 * 0.95 : 0;
        const dolphinPitch = animate ? Math.atan2(dolVy, 28 * 1.8) * 0.45 : -0.03;
        const dolphinY = height * 0.25 + dolWaveY;

        if (dolphinY > -dolphinH && dolphinY < height + dolphinH) {
          const dolphinFrames = creatureFrameCanvases.dolphin;
          const dolphinFrameFloat = animate ? t * 0.72 * dolphinFrames.length : 0;
          drawAnimatedCreature(
            diveCtx,
            dolphinFrames,
            dolphinFrameFloat,
            dolphinX,
            dolphinY,
            dolphinW,
            dolphinH,
            0.92,
            dolphinPitch,
          );
        }
      }

      // 5f. HERO HUMPBACK WHALE (6 real 3D swim frames, natively facing LEFT, center-upper fixed hero lane)
      {
        const whaleSpan = width + whaleW * 1.45;
        const whaleStart = width * 0.56 + whaleW * 0.72;
        const whaleX =
          ((((whaleStart - (animate ? t * 18 : 0)) % whaleSpan) + whaleSpan) % whaleSpan) -
          whaleW * 0.72;
        const buoyancyY = animate ? Math.sin(t * 0.52) * 10 : 0;
        const whaleY = height * 0.40 + buoyancyY;

        if (whaleY > -whaleH && whaleY < height + whaleH) {
          const whaleFrames = creatureFrameCanvases.whale;
          const whaleFrameFloat = animate ? t * 0.42 * whaleFrames.length : 0;
          const whalePitch = animate ? Math.cos(t * 0.52) * 0.022 : 0.01;
          drawAnimatedCreature(
            diveCtx,
            whaleFrames,
            whaleFrameFloat,
            whaleX,
            whaleY,
            whaleW,
            whaleH,
            0.96,
            whalePitch,
          );

          // Faint bubble wisps rising off the whale's tail fluke & pectoral fin tips
          const flukeX = whaleX + whaleW * 0.44;
          const flukeY = whaleY + whaleH * 0.04;
          const pecX = whaleX - whaleW * 0.04;
          const pecY = whaleY + whaleH * 0.34;
          diveCtx.save();
          for (let b = 0; b < 7; b++) {
            const age = (waveT * 0.5 + b * 0.145) % 1;
            const fromPec = b >= 5;
            const ox = fromPec ? pecX : flukeX;
            const oy = fromPec ? pecY : flukeY;
            const bx = ox + age * (fromPec ? 28 : 48) + Math.sin(waveT * 2.3 + b * 2.1) * 4;
            const by = oy - age * (fromPec ? 32 : 44);
            const br = (1 - age * 0.55) * (1.6 + (b % 3) * 0.75);
            diveCtx.fillStyle = rgbStr(uPal.foamRgb, (1 - age) * 0.45);
            diveCtx.beginPath();
            diveCtx.arc(bx, by, br, 0, Math.PI * 2);
            diveCtx.fill();
          }
          diveCtx.restore();
        }
      }

      // 5g. MOON JELLYFISH TRIO (x3 widely spread drifters across 0.11 / 0.50 / 0.89 width with opposing diagonal currents)
      {
        const jellyCanvas = creatureFrameCanvases.jellyfish[0];
        if (jellyCanvas) {
          const bellSrcH = Math.round(jellyH * 0.48);
          const tentSrcH = Math.max(1, jellyH - bellSrcH);
          const TENT_SLICES = 6;
          const tentSliceSrcH = tentSrcH / TENT_SLICES;

          for (let j = 0; j < JELLYFISH_TRIO.length; j++) {
            const jf = JELLYFISH_TRIO[j];
            const diagDriftX = animate
              ? Math.sin(t * 0.28 + jf.phase) * jf.driftX +
                Math.cos(t * 0.14 + jf.phase) * jf.currentDir * 14
              : 0;
            const jx = width * jf.xFrac + diagDriftX;
            const contract = animate
              ? Math.pow(0.5 + 0.5 * Math.sin(t * 1.6 + jf.phase), 2.3)
              : 0.2;
            const jetThrustY = animate
              ? -Math.sin(t * 1.6 + jf.phase - 0.55) * 13 * jf.scale -
                Math.sin(t * 0.22 + jf.phase) * 9
              : 0;
            const jy = height * jf.baseDepthY + jetThrustY;
            const drawW = jellyW * jf.scale;
            const drawH = jellyH * jf.scale;

            if (jy < -drawH || jy > height + drawH) continue;

            const bellScaleX = 1 - 0.14 * contract;
            const bellScaleY = 1 + 0.11 * contract;
            const bellDstW = drawW * bellScaleX;
            const bellDstH = drawH * 0.48 * bellScaleY;
            const bellTopY = -drawH * 0.5;
            const bellBotY = bellTopY + bellDstH;
            const tentDstSliceH = (drawH * 0.52) / TENT_SLICES;

            diveCtx.save();
            diveCtx.globalCompositeOperation = "screen";
            const auraR = drawW * 0.72;
            const auraGrad = diveCtx.createRadialGradient(
              jx,
              jy - drawH * 0.16,
              auraR * 0.1,
              jx,
              jy - drawH * 0.16,
              auraR,
            );
            auraGrad.addColorStop(0, rgbStr(uPal.jellyGlowRgb, 0.28 + 0.14 * contract));
            auraGrad.addColorStop(0.55, rgbStr(uPal.jellyGlowRgb, 0.1));
            auraGrad.addColorStop(1, rgbStr(uPal.jellyGlowRgb, 0));
            diveCtx.fillStyle = auraGrad;
            diveCtx.beginPath();
            diveCtx.arc(jx, jy - drawH * 0.16, auraR, 0, Math.PI * 2);
            diveCtx.fill();
            diveCtx.restore();

            diveCtx.save();
            diveCtx.translate(jx, jy);
            diveCtx.rotate(
              (animate ? Math.sin(t * 0.45 + jf.phase) * 0.08 : 0.04) + jf.currentDir * 0.06,
            );
            diveCtx.globalAlpha = 0.92;

            diveCtx.drawImage(
              jellyCanvas,
              0,
              0,
              jellyW,
              bellSrcH,
              -bellDstW * 0.5,
              bellTopY,
              bellDstW,
              bellDstH + 0.8,
            );

            for (let s = 0; s < TENT_SLICES; s++) {
              const v = (s + 0.5) / TENT_SLICES;
              const dx = animate
                ? Math.sin(t * 2.1 + jf.phase - v * 3.1) * (v * v) * 11 * jf.scale
                : 0;
              const sy = bellSrcH + s * tentSliceSrcH;
              const dy = bellBotY + s * tentDstSliceH;
              const sliceW = drawW * (bellScaleX + (1 - bellScaleX) * v);
              diveCtx.drawImage(
                jellyCanvas,
                0,
                sy,
                jellyW,
                Math.min(jellyH - sy, tentSliceSrcH + 0.8),
                -sliceW * 0.5 + dx,
                dy,
                sliceW,
                tentDstSliceH + 0.8,
              );
            }
            diveCtx.restore();
          }
        }
      }

      // 6. Rising specular ocean bubbles (36) + drifting marine snow (52) + subtle abyss depth fog
      {
        diveCtx.save();
        for (let i = 0; i < marineSnow.length; i++) {
          const ms = marineSnow[i];
          const sx = ((((ms.nx + (animate ? t * ms.speedX : 0)) % 1) + 1) % 1) * width;
          const sy =
            ((((ms.ny + (animate ? t * ms.speedY : 0)) % 1) + 1) % 1) * height;
          if (sy < waterlineBaseY + 4) continue;
          const tw = 0.6 + 0.4 * Math.sin(waveT * 1.2 + ms.phase);
          diveCtx.fillStyle = rgbStr(uPal.foamRgb, ms.alpha * tw);
          diveCtx.beginPath();
          diveCtx.arc(sx, sy, ms.size, 0, Math.PI * 2);
          diveCtx.fill();
        }

        for (let i = 0; i < bubbles.length; i++) {
          const b = bubbles[i];
          const byFrac = (((b.ny - (animate ? t * b.speed : 0)) % 1) + 1) % 1;
          const by = byFrac * height;
          if (by < waterlineBaseY + 2) continue;
          const bx = b.nx * width + Math.sin(waveT * 1.7 + b.phase) * b.wobbleAmp;

          diveCtx.fillStyle = rgbStr(uPal.rayRgb, 0.14);
          diveCtx.strokeStyle = rgbStr(uPal.foamRgb, 0.48);
          diveCtx.lineWidth = 0.9;
          diveCtx.beginPath();
          diveCtx.arc(bx, by, b.radius, 0, Math.PI * 2);
          diveCtx.fill();
          diveCtx.stroke();

          diveCtx.fillStyle = rgbStr([255, 255, 255], 0.72);
          diveCtx.beginPath();
          diveCtx.arc(
            bx - b.radius * 0.32,
            by - b.radius * 0.32,
            Math.max(0.6, b.radius * 0.26),
            0,
            Math.PI * 2,
          );
          diveCtx.fill();
        }

        // Subtle lower-abyss depth fog so the deep-sea Start CTA floats cleanly over dark water
        if (scrollP > 0.48) {
          const fogStrength = smoothstep(0.48, 0.92, scrollP) * 0.44;
          const fogGrad = diveCtx.createLinearGradient(0, height * 0.68, 0, height);
          fogGrad.addColorStop(0, rgbStr(uPal.abyssRgb, 0));
          fogGrad.addColorStop(1, rgbStr(uPal.abyssRgb, fogStrength));
          diveCtx.fillStyle = fogGrad;
          diveCtx.fillRect(0, height * 0.68, width, height * 0.32);
        }
        diveCtx.restore();
      }

      diveCtx.restore(); // Exit underwater wave clip

      // 7. Organic sparkling micro-bubbles & frothy foam flecks clinging along the split-surface meniscus
      if (waterlineBaseY > -56 && waterlineBaseY < height + 56) {
        diveCtx.save();
        for (let bx = 2; bx < bufW - 2; bx += 3) {
          const foamStrength = chopCrests[bx];
          if (foamStrength < 0.46) continue;
          const sx = (bx + 0.5) * bufToScreenX;
          const sy = diveFrontWaveBufY[bx] * bufToScreenY;
          const jitterY = Math.sin(bx * 1.9 + waveT * 2.8) * 3.5 + 3.2;
          const rad = 0.9 + (foamStrength - 0.46) * 4.2;
          diveCtx.fillStyle = rgbStr(uPal.foamRgb, (foamStrength - 0.36) * 0.78);
          diveCtx.beginPath();
          diveCtx.arc(sx, sy + jitterY, rad, 0, Math.PI * 2);
          diveCtx.fill();
        }
        diveCtx.restore();
      }
    };

    const renderFrame = (t: number, dt: number, animate: boolean): void => {
      if (width <= 0 || height <= 0) return;

      const curTheme = targetThemeRef.current;
      const targetPal = WORLD_THEME_PALETTES[curTheme];
      const targetRest = CELESTIAL_REST[curTheme];
      if (!animate || dt <= 0 || snapImmediateRef.current) {
        lerpPaletteInPlace(pal, targetPal, 1);
        sunPos.x = targetRest.sunX;
        sunPos.y = targetRest.sunY;
        moonPos.x = targetRest.moonX;
        moonPos.y = targetRest.moonY;
        celestialTheme = curTheme;
        celTrans.kind = "none";
        celTrans.elapsed = 0;
        snapImmediateRef.current = false;
        asciiDirtyBoth = true;
        diveAsciiDirtyBoth = true;
      } else {
        const k = 1 - Math.exp(-dt * 5.0);
        lerpPaletteInPlace(pal, targetPal, k);

        // Launch choreographed Sun/Moon transition whenever theme switches interactively
        if (curTheme !== celestialTheme) {
          const wasNight = celestialTheme === "night";
          const isNight = curTheme === "night";
          celestialTheme = curTheme;
          celTrans.elapsed = 0;

          if (!wasNight && !isNight) {
            // Day -> Day: smooth parabolic sky arc for Sun; if Moon is still above horizon (rapid click), finish sinking smoothly
            celTrans.kind = "day-to-day";
            celTrans.duration = 1.15;
            celTrans.fromSun = { x: sunPos.x, y: sunPos.y };
            celTrans.toSun = { x: targetRest.sunX, y: targetRest.sunY };
            celTrans.fromMoon = { x: moonPos.x, y: moonPos.y };
            celTrans.toMoon = { x: targetRest.moonX, y: targetRest.moonY };
          } else if (!wasNight && isNight) {
            // Sun -> Moon: Setting Sun sinks below West horizon; Silver Moon rises from East horizon (or glides if already above horizon)
            celTrans.kind = "sun-to-moon";
            celTrans.duration = 1.45;
            celTrans.fromSun = { x: sunPos.x, y: sunPos.y };
            celTrans.toSun = { x: 0.9, y: 0.66 };
            if (moonPos.y >= HORIZON_FRAC + 0.06) {
              moonPos.x = 0.22;
              moonPos.y = 0.66;
            }
            celTrans.fromMoon = { x: moonPos.x, y: moonPos.y };
            celTrans.toMoon = { x: targetRest.moonX, y: targetRest.moonY };
          } else {
            // Moon -> Sun: Setting Moon sinks below West horizon; Rising Sun climbs from East horizon (or glides if already above horizon)
            celTrans.kind = "moon-to-sun";
            celTrans.duration = 1.45;
            celTrans.fromMoon = { x: moonPos.x, y: moonPos.y };
            celTrans.toMoon = { x: 0.88, y: 0.66 };
            if (sunPos.y >= HORIZON_FRAC + 0.06) {
              sunPos.x = 0.12;
              sunPos.y = 0.66;
            }
            celTrans.fromSun = { x: sunPos.x, y: sunPos.y };
            celTrans.toSun = { x: targetRest.sunX, y: targetRest.sunY };
          }
        }

        if (celTrans.kind !== "none") {
          celTrans.elapsed += dt;
          const p = clamp01(celTrans.elapsed / Math.max(0.01, celTrans.duration));

          if (celTrans.kind === "day-to-day") {
            const e = smoothstep(0, 1, p);
            const arcLift = Math.min(0.11, Math.abs(celTrans.toSun.x - celTrans.fromSun.x) * 0.24);
            sunPos.x = celTrans.fromSun.x + (celTrans.toSun.x - celTrans.fromSun.x) * e;
            sunPos.y =
              celTrans.fromSun.y + (celTrans.toSun.y - celTrans.fromSun.y) * e - arcLift * 4 * e * (1 - e);
            if (celTrans.fromMoon.y < HORIZON_FRAC + 0.06) {
              const u1 = smoothstep(0, 0.55, p);
              moonPos.x = celTrans.fromMoon.x + (celTrans.toMoon.x - celTrans.fromMoon.x) * u1;
              moonPos.y = celTrans.fromMoon.y + (0.66 - celTrans.fromMoon.y) * u1;
            } else {
              moonPos.x = targetRest.moonX;
              moonPos.y = targetRest.moonY;
            }
          } else if (celTrans.kind === "sun-to-moon") {
            // Phase 1 (0..0.58): Setting Sun sinks downward below West horizon
            const u1 = smoothstep(0, 0.58, p);
            sunPos.x = celTrans.fromSun.x + (celTrans.toSun.x - celTrans.fromSun.x) * u1;
            sunPos.y =
              celTrans.fromSun.y +
              (celTrans.toSun.y - celTrans.fromSun.y) * (u1 * u1 * 0.35 + u1 * 0.65);

            // Phase 2 (0.32..1.0): Silver Moon rises upward from below East horizon
            const u2 = smoothstep(0.32, 1.0, p);
            moonPos.x = celTrans.fromMoon.x + (celTrans.toMoon.x - celTrans.fromMoon.x) * u2;
            moonPos.y =
              celTrans.fromMoon.y +
              (celTrans.toMoon.y - celTrans.fromMoon.y) * u2 -
              0.06 * 4 * u2 * (1 - u2);
          } else if (celTrans.kind === "moon-to-sun") {
            // Phase 1 (0..0.58): Setting Moon sinks downward below West horizon
            const u1 = smoothstep(0, 0.58, p);
            moonPos.x = celTrans.fromMoon.x + (celTrans.toMoon.x - celTrans.fromMoon.x) * u1;
            moonPos.y =
              celTrans.fromMoon.y +
              (celTrans.toMoon.y - celTrans.fromMoon.y) * (u1 * u1 * 0.35 + u1 * 0.65);

            // Phase 2 (0.32..1.0): Rising Sun climbs upward from below East horizon
            const u2 = smoothstep(0.32, 1.0, p);
            sunPos.x = celTrans.fromSun.x + (celTrans.toSun.x - celTrans.fromSun.x) * u2;
            sunPos.y =
              celTrans.fromSun.y +
              (celTrans.toSun.y - celTrans.fromSun.y) * u2 -
              0.05 * 4 * u2 * (1 - u2);
          }

          if (p >= 1) {
            sunPos.x = targetRest.sunX;
            sunPos.y = targetRest.sunY;
            moonPos.x = targetRest.moonX;
            moonPos.y = targetRest.moonY;
            celTrans.kind = "none";
          }
        }
      }

      if (curTheme !== lastAtlasTheme) {
        lastAtlasTheme = curTheme;
        asciiDirtyBoth = true;
        diveAsciiDirtyBoth = true;
        paintWorldLandmarks(
          landmarksCtx,
          width,
          height,
          Math.round(height * HORIZON_FRAC),
          curTheme,
          skylineProfile,
        );
        extraMetrics = paintSceneExtras(
          mapleBranchCanvas,
          mapleBranchCtx,
          sakuraBranchCanvas,
          sakuraBranchCtx,
          cruiseShipCanvas,
          cruiseShipCtx,
          width,
          height,
          curTheme,
        );
        creatureMetrics = paintUnderwaterCreatures(
          creatureFrameCanvases,
          creatureFrameCtxs,
          width,
          height,
          curTheme,
        );
        vpCache.width = width;
        vpCache.height = height;
        vpCache.bufW = bufW;
        vpCache.theme = curTheme;
        vpCache.skylineProfile = new Float32Array(skylineProfile);
        vpCache.extraMetrics = extraMetrics;
        vpCache.creatureMetrics = creatureMetrics;
      }

      // Frame-locked spring-damped scroll progress (zero React re-renders)
      const targetScroll = readTargetScroll();
      if (!animate || dt <= 0) {
        smoothScroll = targetScroll;
      } else {
        const sk = 1 - Math.exp(-dt * 9.5);
        smoothScroll += (targetScroll - smoothScroll) * sk;
        if (Math.abs(targetScroll - smoothScroll) < 0.0005) {
          smoothScroll = targetScroll;
        }
      }

      // Compute rising split-surface waterline Y & sync hero stage / scroll cue / deep-sea CTA refs
      const diveEnter = smoothstep(0.0, 0.54, smoothScroll);
      const waterlineBaseY = height * (1.06 - diveEnter * 1.24);
      {
        const {
          heroStageRef: hStageRef,
          heroCtaRef: hCtaRef,
          scrollCueRef: sCueRef,
          diveCtaRef: dCtaRef,
        } = domRefsRef.current;

        const sinkProgress = smoothstep(0.0, 0.52, smoothScroll);
        const sinkY = sinkProgress * height * 0.1;
        const heroScale = 1 - sinkProgress * 0.06;
        const heroOpacity = 1 - smoothstep(0.32, 0.54, smoothScroll);
        const heroSubmerged = smoothScroll > 0.34;

        if (hStageRef?.current) {
          hStageRef.current.style.transform = `translate3d(0, ${sinkY.toFixed(1)}px, 0) scale(${heroScale.toFixed(4)})`;
          hStageRef.current.style.opacity = heroOpacity.toFixed(3);
          hStageRef.current.style.pointerEvents = heroSubmerged ? "none" : "";
        }
        if (hCtaRef?.current) {
          hCtaRef.current.style.pointerEvents = heroSubmerged ? "none" : "auto";
          hCtaRef.current.style.visibility = heroOpacity <= 0.01 ? "hidden" : "visible";
          if (prevHeroSubmerged !== heroSubmerged) {
            prevHeroSubmerged = heroSubmerged;
            if (heroSubmerged) {
              hCtaRef.current.setAttribute("aria-hidden", "true");
            } else {
              hCtaRef.current.removeAttribute("aria-hidden");
            }
            const link = hCtaRef.current.querySelector("a, button") as HTMLElement | null;
            if (link) {
              link.tabIndex = heroSubmerged ? -1 : 0;
              if (heroSubmerged && document.activeElement === link) {
                link.blur();
              }
            }
          }
        }
        if (sCueRef?.current) {
          const cueOpacity = clamp01(1 - smoothScroll / 0.09);
          sCueRef.current.style.opacity = cueOpacity.toFixed(3);
          sCueRef.current.style.visibility = cueOpacity <= 0.01 ? "hidden" : "visible";
        }
        if (dCtaRef?.current) {
          const diveCtaAlpha = smoothstep(0.76, 0.92, smoothScroll);
          const diveCtaVisible = smoothScroll > 0.78;
          dCtaRef.current.style.opacity = diveCtaAlpha.toFixed(3);
          dCtaRef.current.style.pointerEvents = diveCtaVisible ? "auto" : "none";
          dCtaRef.current.style.visibility = diveCtaAlpha <= 0.01 ? "hidden" : "visible";
          if (prevDiveCtaVisible !== diveCtaVisible) {
            prevDiveCtaVisible = diveCtaVisible;
            if (diveCtaVisible) {
              dCtaRef.current.removeAttribute("aria-hidden");
            } else {
              dCtaRef.current.setAttribute("aria-hidden", "true");
            }
            const link = dCtaRef.current.querySelector("a, button") as HTMLElement | null;
            if (link) {
              link.tabIndex = diveCtaVisible ? 0 : -1;
              if (!diveCtaVisible && document.activeElement === link) {
                link.blur();
              }
            }
          }
        }

        // Smooth upward camera lift on BOTH surface & foreground-3D canvases as the user dives
        // Fade both out cleanly across 0.46 -> 0.56 so zero surface landmarks/ship/branches bleed deep underwater
        const maxSafeShift = Math.max(0, height - (waterlineBaseY + 28));
        const surfaceShiftY =
          smoothScroll > 0.003 ? -Math.min(smoothScroll * height * 0.42, maxSafeShift) : 0;
        const surfaceOpacity = 1 - smoothstep(0.46, 0.56, smoothScroll);
        const surfTransform =
          surfaceShiftY < -0.2 ? `translate3d(0, ${surfaceShiftY.toFixed(1)}px, 0)` : "";
        const surfOpacityStr = surfaceOpacity.toFixed(3);
        canvas.style.transform = surfTransform;
        canvas.style.opacity = surfOpacityStr;
        fgCanvas.style.transform = surfTransform;
        fgCanvas.style.opacity = surfOpacityStr;
      }

      // Compute active Sun/Moon horizontal refraction focal point for underwater caustic shafts
      const activeCelU = curTheme === "night" ? moonPos.x : sunPos.x;

      // Render procedural spectral underwater world, meniscus, fBm caustic shafts, underwater ASCII & 7 animated 3D species (z-index: 15)
      renderDiveOverlay(t, dt, animate, smoothScroll, waterlineBaseY, curTheme, activeCelU);

      // Deep underwater optimization: skip 100% of surface + foreground-3D canvas work once fully submerged
      if (smoothScroll >= 0.56) {
        return;
      }

      const horizonFrac = HORIZON_FRAC;
      const horizonY = Math.round(height * horizonFrac);
      const horizonRow = Math.max(10, Math.round(bufH * horizonFrac));
      const waterH = Math.max(1, height - horizonY);

      const occlusionPhase = animate ? 0.5 + 0.5 * Math.cos(t * 0.22) : 0.94;
      const lightMod = 1 - pal.cloudDimRange * (1 - occlusionPhase);
      const sparkAwake = clamp01(1 - occlusionPhase * 0.55);

      const sunPxY = sunPos.y * height;
      const moonPxY = moonPos.y * height;
      const sunAbove = smoothstep(horizonY + 12, horizonY - 40, sunPxY);
      const moonAbove = smoothstep(horizonY + 12, horizonY - 40, moonPxY);
      const sunGlowWt = smoothstep(horizonY + 56, horizonY - 20, sunPxY);
      const moonGlowWt = smoothstep(horizonY + 50, horizonY - 20, moonPxY);

      if (animate) {
        driftDist += dt * 0.48;
        if (pal.shootingStarStrength > 0.15) {
          meteorTimer -= dt;
          if (meteorTimer <= 0) {
            spawnShootingStar();
            meteorTimer = (5.0 + Math.random() * 6.5) / Math.max(0.35, pal.shootingStarStrength);
          }
        }
      }

      // =======================================================================
      // 1. VOLUMETRIC CLOUD SKY + AURORA.PY PERSPECTIVE OCEAN SWELLS & CRACKS
      // =======================================================================
      const data = sceneImgData.data;
      const patchData = waterPatchImgData.data;
      const slideA = t * 0.011;
      const slideB = t * 0.016;
      const aspect = bufW / Math.max(1, bufH);
      const invBufW = 1 / bufW;
      const invBufH = 1 / bufH;
      const sunU = sunPos.x;
      const sunV = sunPos.y;
      const moonU = moonPos.x;
      const moonV = moonPos.y;
      const useSunLight = sunGlowWt >= moonGlowWt;
      const celU = useSunLight ? sunU : moonU;
      const celV = useSunLight ? sunV : moonV;
      const activeGlowWt = Math.max(sunGlowWt, moonGlowWt);
      const gapScale = 0.3 * (0.2 + 0.8 * occlusionPhase) * activeGlowWt;
      const glowMult = (0.4 + 0.6 * occlusionPhase) * activeGlowWt;
      const haloMult = 0.56 * (0.45 + 0.55 * occlusionPhase);
      const litLightScale = 0.45 + 0.55 * lightMod;
      const coverBase = 0.41 + 0.06 * occlusionPhase;
      const slideB35 = slideB * 0.35;

      const sunHorizonWarmth = smoothstep(horizonY - height * 0.28, horizonY + 12, sunPxY);
      const sunHaloRgb = mixRgb([255, 224, 152], [255, 146, 76], sunHorizonWarmth);
      const sunCoreRgb = mixRgb([255, 252, 234], [255, 224, 148], sunHorizonWarmth);
      const moonHaloRgb: Rgb = [148, 198, 255];
      const moonCoreRgb: Rgb = [246, 252, 255];

      for (let y = 0; y < bufH; y++) {
        const ny = y * invBufH;
        const rowPix = y * bufW;
        const rowOff = rowPix << 2;

        if (y < horizonRow) {
          const skyUp = (horizonRow - y) / horizonRow;
          const invUp = 1 - skyUp;
          const skyCurve = invUp * Math.sqrt(invUp);
          const hazeAmt = 0.56 * Math.exp(-skyUp * 6.5);
          const ceilZ = 1 / (skyUp + 0.14);
          const cv = ceilZ * 0.21 + slideB * 0.42;
          const cvB = cv * 1.38 + 0.19;
          const upFade = 0.2 + 0.8 * smoothstep(0.06, 0.3, skyUp);
          const dy = ny - celV;
          const dy2 = dy * dy;
          const dySun = ny - sunV;
          const dySun2 = dySun * dySun;
          const dyMoon = ny - moonV;
          const dyMoon2 = dyMoon * dyMoon;

          const baseR = pal.zenith[0] + (pal.skyline[0] - pal.zenith[0]) * skyCurve;
          const baseG = pal.zenith[1] + (pal.skyline[1] - pal.zenith[1]) * skyCurve;
          const baseB = pal.zenith[2] + (pal.skyline[2] - pal.zenith[2]) * skyCurve;
          const cuStep = ceilZ * 0.56;

          for (let x = 0; x < bufW; x++) {
            const nx = x * invBufW;
            const dx = (nx - celU) * aspect;
            const d2 = dx * dx + dy2;
            const dist = Math.sqrt(d2);
            const invD = dist > 0.001 ? 1 / dist : 0;

            const cu = (nx - 0.5) * cuStep - slideA;
            const cuB = cu * 1.48 - slideB35;
            const dense =
              0.68 * sampleTile128(cloudTexA, cu, cv) +
              0.32 * sampleTile128(cloudTexB, cuB, cvB);

            const shiftU = -dx * invD * 0.017;
            const shiftV = -dy * invD * 0.014;
            const toward =
              0.68 * sampleTile128(cloudTexA, cu + shiftU, cv + shiftV) +
              0.32 * sampleTile128(cloudTexB, cuB + shiftU * 1.48, cvB + shiftV * 1.38);

            const cloudGap = gapScale * Math.exp(-d2 * 38.46);
            const cover = smoothstep(coverBase - cloudGap, 0.74, dense - cloudGap * 0.42) * upFade;

            const celGlow = Math.exp(-dist * 4.4) * glowMult;
            const lit = clamp01((0.38 + 4.3 * (dense - toward)) * litLightScale + celGlow * 0.76);

            const cr = pal.cloudDark[0] + (pal.cloudLit[0] - pal.cloudDark[0]) * lit;
            const cg = pal.cloudDark[1] + (pal.cloudLit[1] - pal.cloudDark[1]) * lit;
            const cb = pal.cloudDark[2] + (pal.cloudLit[2] - pal.cloudDark[2]) * lit;

            let r = baseR;
            let g = baseG;
            let b = baseB;

            // Independent atmospheric halos for both Sun and Moon
            if (sunGlowWt > 0.01) {
              const dxs = (nx - sunU) * aspect;
              const sDist = Math.sqrt(dxs * dxs + dySun2);
              const sHalo = Math.exp(-sDist * 6.8) * haloMult * sunGlowWt;
              r += (sunHaloRgb[0] - r) * sHalo;
              g += (sunHaloRgb[1] - g) * sHalo;
              b += (sunHaloRgb[2] - b) * sHalo;
            }
            if (moonGlowWt > 0.01) {
              const dxm = (nx - moonU) * aspect;
              const mDist = Math.sqrt(dxm * dxm + dyMoon2);
              const mHalo = Math.exp(-mDist * 7.4) * haloMult * moonGlowWt;
              r += (moonHaloRgb[0] - r) * mHalo;
              g += (moonHaloRgb[1] - g) * mHalo;
              b += (moonHaloRgb[2] - b) * mHalo;
            }

            const cBlend = cover * 0.94;
            r += (cr - r) * cBlend;
            g += (cg - g) * cBlend;
            b += (cb - b) * cBlend;

            r += (pal.haze[0] - r) * hazeAmt;
            g += (pal.haze[1] - g) * hazeAmt;
            b += (pal.haze[2] - b) * hazeAmt;

            const rimEnergy = cover * smoothstep(0.36, 0.92, lit);
            skyRimMask[rowPix + x] = clamp01(rimEnergy + celGlow * 0.14);
            waterWaveMask[rowPix + x] = 0;
            waterReflectMask[rowPix + x] = 0;
            waterSunMask[rowPix + x] = 0;

            const idx = rowOff + (x << 2);
            data[idx] = clamp255(r);
            data[idx + 1] = clamp255(g);
            data[idx + 2] = clamp255(b);
            data[idx + 3] = 255;

            patchData[idx] = 0;
            patchData[idx + 1] = 0;
            patchData[idx + 2] = 0;
            patchData[idx + 3] = 0;
          }
        } else {
          // ===================================================================
          // aurora.py Perspective Ocean Physics:
          // - 3-tap rippled sky mirror (`back`) weighted by Fresnel `fres = 0.88 - 0.50 * exp(-z/7)`
          // - Deep water (`groundDark`) + mid ocean swell (`groundLight`)
          // - Foreshortened spectral wave patches (`drift` / `gustLight`) & wave-crest `crack`
          // - Dual Sun & Moon water reflection shimmer columns weighted by altitude above horizon
          // ===================================================================
          const down = (y - horizonRow + 0.5) / Math.max(1, bufH - horizonRow);
          const z = 1.38 / (down + 0.052);
          const fres = (0.88 - 0.5 * Math.exp(-z / 7.0)) * (1 - 0.18 * down);
          const horizonMist = Math.exp(-down * 8.5) * 0.34;

          const wxScale = z * 0.42;
          const mottV = (z - driftDist * 1.35) * 0.24;
          const swellV = z * 0.38 + slideB * 1.1;

          // 3-tap vertical mirror row indices above horizonRow (aurora.py: weights 0.45, 0.33, 0.22)
          const mirSpan = Math.round((y - horizonRow) * 0.94);
          const my0 = Math.max(0, Math.min(horizonRow - 1, horizonRow - 1 - mirSpan));
          const my1 = Math.max(0, Math.min(horizonRow - 1, my0 - 2));
          const my2 = Math.max(0, Math.min(horizonRow - 1, my0 + 2));
          const mRow0 = my0 * bufW;
          const mRow1 = my1 * bufW;
          const mRow2 = my2 * bufW;

          const rippleBase =
            (Math.sin(z * 2.8 - t * 2.3 + y * 0.65) + 0.5 * Math.cos(z * 1.55 + t * 1.75)) *
            (0.75 + 2.2 * down);
          const sunPathHalfW = 0.022 + down * 0.095;
          const invSunPathW2 = 1 / (sunPathHalfW * sunPathHalfW);

          for (let x = 0; x < bufW; x++) {
            const nx = x * invBufW;
            const wx = (nx - 0.5) * wxScale;
            const mott = sampleTile128(cloudTexA, wx, mottV);
            const swell = sampleTile128(cloudTexB, wx * 1.42 - slideA * 1.5, swellV);

            // 3-tap rippled sky mirror reflection
            const mx0 = Math.max(0, Math.min(bufW - 1, Math.round(x + rippleBase)));
            const mx1 = Math.max(0, Math.min(bufW - 1, Math.round(x - rippleBase * 0.8 + 1)));
            const mx2 = Math.max(0, Math.min(bufW - 1, Math.round(x + rippleBase * 0.5 - 1)));
            const p0 = (mRow0 + mx0) << 2;
            const p1 = (mRow1 + mx1) << 2;
            const p2 = (mRow2 + mx2) << 2;

            const backR = data[p0] * 0.45 + data[p1] * 0.33 + data[p2] * 0.22;
            const backG = data[p0 + 1] * 0.45 + data[p1 + 1] * 0.33 + data[p2 + 1] * 0.22;
            const backB = data[p0 + 2] * 0.45 + data[p1 + 2] * 0.33 + data[p2 + 2] * 0.22;

            // Deep water trough + mottled ocean body (`ice` in aurora.py)
            const waterShade = clamp01((0.35 + 0.65 * mott) * (0.65 + 0.35 * swell) * lightMod);
            const troughR = pal.groundDark[0] + (pal.groundLight[0] - pal.groundDark[0]) * waterShade;
            const troughG = pal.groundDark[1] + (pal.groundLight[1] - pal.groundDark[1]) * waterShade;
            const troughB = pal.groundDark[2] + (pal.groundLight[2] - pal.groundDark[2]) * waterShade;

            let r = troughR * (1 - fres * 0.72) + backR * (fres * 0.72);
            let g = troughG * (1 - fres * 0.72) + backG * (fres * 0.72);
            let b = troughB * (1 - fres * 0.72) + backB * (fres * 0.72);

            // Foreshortened luminous wave patches (`snow` / `drift` in aurora.py)
            const waveSignal =
              0.58 * mott +
              0.42 * swell +
              0.08 * Math.sin(z * 2.15 - t * 2.1 + nx * 11.0);
            const wavePatch = smoothstep(0.51, 0.71, waveSignal) * smoothstep(0.01, 0.14, down);

            // Thin horizontal wave-crest cracks (`crack = max(long_c, web_c) * (1 - snow)`)
            const crestWave = Math.sin(z * 4.6 - t * 2.9 + mott * 5.4 + nx * 4.0);
            const crack =
              smoothstep(0.84, 0.985, crestWave) *
              (1 - wavePatch * 0.55) *
              smoothstep(0.02, 0.2, down);

            // Independent Sun & Moon water reflection shimmer columns
            const glitterMod =
              0.32 +
              0.68 *
                smoothstep(
                  0.4,
                  0.82,
                  0.55 * swell + 0.45 * (0.5 + 0.5 * Math.sin(z * 5.8 - t * 3.6 + mott * 6.0)),
                );
            let sunGlit = 0;
            if (sunAbove > 0.01) {
              const dxSun = nx - sunU + (mott - 0.5) * 0.045;
              sunGlit = Math.exp(-(dxSun * dxSun) * invSunPathW2) * glitterMod * sunAbove;
            }
            let moonGlit = 0;
            if (moonAbove > 0.01) {
              const dxMoon = nx - moonU + (mott - 0.5) * 0.045;
              moonGlit = Math.exp(-(dxMoon * dxMoon) * invSunPathW2) * glitterMod * moonAbove;
            }
            const totalGlitter = clamp01(sunGlit + moonGlit);

            const driftBoost = 0.78 + 0.36 * mott;
            const driftR = clamp255(pal.gustLight[0] * driftBoost);
            const driftG = clamp255(pal.gustLight[1] * driftBoost);
            const driftB = clamp255(pal.gustLight[2] * driftBoost);

            const patchMix = clamp01(wavePatch * 0.82 + crack * 0.74);
            let pr = driftR + (pal.bladeLight[0] - driftR) * crack;
            let pg = driftG + (pal.bladeLight[1] - driftG) * crack;
            let pb = driftB + (pal.bladeLight[2] - driftB) * crack;

            if (totalGlitter > 0.02) {
              const denom = Math.max(0.001, sunGlit + moonGlit);
              const sFrac = sunGlit / denom;
              const mFrac = moonGlit / denom;
              const srSun = sunHaloRgb[0] + (sunCoreRgb[0] - sunHaloRgb[0]) * (sunGlit * 0.65);
              const sgSun = sunHaloRgb[1] + (sunCoreRgb[1] - sunHaloRgb[1]) * (sunGlit * 0.65);
              const sbSun = sunHaloRgb[2] + (sunCoreRgb[2] - sunHaloRgb[2]) * (sunGlit * 0.65);
              const srMoon = moonHaloRgb[0] + (moonCoreRgb[0] - moonHaloRgb[0]) * (moonGlit * 0.65);
              const sgMoon = moonHaloRgb[1] + (moonCoreRgb[1] - moonHaloRgb[1]) * (moonGlit * 0.65);
              const sbMoon = moonHaloRgb[2] + (moonCoreRgb[2] - moonHaloRgb[2]) * (moonGlit * 0.65);
              const sr = srSun * sFrac + srMoon * mFrac;
              const sg = sgSun * sFrac + sgMoon * mFrac;
              const sb = sbSun * sFrac + sbMoon * mFrac;
              const sMix = clamp01(totalGlitter * 0.92);
              pr = pr * (1 - sMix) + sr * sMix;
              pg = pg * (1 - sMix) + sg * sMix;
              pb = pb * (1 - sMix) + sb * sMix;
            }

            const totalOverlay = clamp01(patchMix + totalGlitter * 0.78);
            r = r + (pr - r) * (totalOverlay * 0.48);
            g = g + (pg - g) * (totalOverlay * 0.48);
            b = b + (pb - b) * (totalOverlay * 0.48);

            r += (pal.haze[0] - r) * horizonMist;
            g += (pal.haze[1] - g) * horizonMist;
            b += (pal.haze[2] - b) * horizonMist;

            const skyReflLum = (backR * 0.299 + backG * 0.587 + backB * 0.114) * 0.00392;
            const monRefl = down < skylineProfile[x] ? 0.62 * (1 - down / Math.max(0.05, skylineProfile[x])) : 0;

            skyRimMask[rowPix + x] = 0;
            waterWaveMask[rowPix + x] = clamp01(wavePatch * 0.95 + crack * 0.85);
            waterReflectMask[rowPix + x] = clamp01(
              (skyReflLum * fres * 1.15 + monRefl) * (1 - wavePatch * 0.55),
            );
            waterSunMask[rowPix + x] = totalGlitter;

            const idx = rowOff + (x << 2);
            data[idx] = clamp255(r);
            data[idx + 1] = clamp255(g);
            data[idx + 2] = clamp255(b);
            data[idx + 3] = 255;

            // Store semi-transparent wave-patch + crack + sun/moon shimmer overlay to layer over the 36-strip landmark mirror reflection
            patchData[idx] = clamp255(pr);
            patchData[idx + 1] = clamp255(pg);
            patchData[idx + 2] = clamp255(pb);
            patchData[idx + 3] = clamp255(totalOverlay * 196);
          }
        }
      }

      sceneCtx.putImageData(sceneImgData, 0, 0);
      waterPatchCtx.putImageData(waterPatchImgData, 0, 0);

      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(sceneCanvas, 0, 0, width, height);

      if (pal.bloomStrength > 0.02) {
        bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
        bloomCtx.drawImage(sceneCanvas, 0, 0, bloomCanvas.width, bloomCanvas.height);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = pal.bloomStrength * (0.65 + 0.35 * occlusionPhase);
        ctx.drawImage(bloomCanvas, 0, 0, width, height);
        ctx.restore();
      }

      // =======================================================================
      // 2. TWINKLING STARS, ADDITIVE SHOOTING STARS & HORIZON-CLIPPED SUN / MOON
      // =======================================================================
      if (pal.starStrength > 0.03) {
        const sr = clamp255(pal.celestialCore[0]);
        const sg = clamp255(pal.celestialCore[1]);
        const sb = clamp255(pal.celestialCore[2]);
        for (let i = 0; i < stars.length; i++) {
          const s = stars[i];
          const zenithFade = 1 - smoothstep(0.28, 0.5, s.ny);
          const tw = 0.38 + 0.62 * Math.sin(t * s.speed + s.phase);
          const alpha = pal.starStrength * zenithFade * tw * 0.9;
          if (alpha < 0.05) continue;

          const sx = s.nx * width;
          const sy = s.ny * height;
          ctx.fillStyle = `rgba(${sr},${sg},${sb},${alpha.toFixed(2)})`;
          if (s.sparkle && tw > 0.55) {
            const arm = s.size * 2.6;
            ctx.fillRect(sx - arm, sy - 0.5, arm * 2, 1);
            ctx.fillRect(sx - 0.5, sy - arm, 1, arm * 2);
          } else {
            ctx.fillRect(sx - s.size * 0.6, sy - s.size * 0.6, s.size * 1.3, s.size * 1.3);
          }
        }
      }

      if (meteors.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          if (animate) {
            m.life += dt;
            m.x += m.vx * dt;
            m.y += m.vy * dt;
          }
          if (m.life >= m.maxLife) {
            meteors.splice(i, 1);
            continue;
          }
          const p = m.life / m.maxLife;
          const fade = Math.sin(p * Math.PI);
          const speed = Math.hypot(m.vx, m.vy) || 1;
          const dx = m.vx / speed;
          const dy = m.vy / speed;
          const totalLen = m.len * (0.4 + 0.6 * fade);

          for (let seg = 0; seg < 4; seg++) {
            const f0 = seg / 4;
            const f1 = (seg + 1) / 4;
            const segAlpha = fade * (1 - f0) * 0.72;
            ctx.strokeStyle = `rgba(${clamp255(pal.celestialHalo[0])},${clamp255(pal.celestialHalo[1])},${clamp255(pal.celestialHalo[2])},${segAlpha.toFixed(2)})`;
            ctx.lineWidth = Math.max(0.8, 2.4 * (1 - f0 * 0.75));
            ctx.beginPath();
            ctx.moveTo(m.x - dx * totalLen * f0, m.y - dy * totalLen * f0);
            ctx.lineTo(m.x - dx * totalLen * f1, m.y - dy * totalLen * f1);
            ctx.stroke();
          }
          const hs = 20 * fade;
          ctx.globalAlpha = fade;
          ctx.drawImage(coreGlow, m.x - hs * 0.5, m.y - hs * 0.5, hs, hs);
        }
        ctx.restore();
      }

      // Draw independent Sun & Moon clipped strictly to y <= horizonY BEFORE landmarksCanvas!
      drawHorizonClippedCelestials(ctx, width, height, horizonY, sunPos, moonPos, occlusionPhase);

      // =======================================================================
      // 3. TRUE-COLOR 10-MONUMENT WORLD SKYLINE + 4 REAL-PHOTO TREE SPECIES
      // =======================================================================
      ctx.drawImage(landmarksCanvas, 0, 0);

      // =======================================================================
      // 4. AURORA.PY 36-STRIP RIPPLING FRESNEL MIRROR REFLECTION + WAVE PATCHES
      // =======================================================================
      ctx.save();
      for (let s = 0; s < NUM_REFLECT_STRIPS; s++) {
        const v0 = s / NUM_REFLECT_STRIPS;
        const v1 = (s + 1) / NUM_REFLECT_STRIPS;
        const vm = (s + 0.5) / NUM_REFLECT_STRIPS;
        const dy = Math.floor(horizonY + v0 * waterH);
        const dyNext = Math.ceil(horizonY + v1 * waterH);
        const dh = Math.max(1, dyNext - dy);

        const z = 1.4 / Math.max(0.04, vm);
        const sh = Math.max(1, Math.round(dh * 1.06));
        const sy = Math.max(0, Math.round(horizonY - (dy - horizonY) * 1.06 - sh));
        if (sy + sh > horizonY) continue;

        const dxShift =
          (Math.sin(z * 2.6 - t * 2.1 + s * 0.7) + 0.5 * Math.cos(z * 1.4 + t * 1.6)) *
          (1.2 + 5.8 * vm);
        const fres = (0.64 - 0.36 * Math.exp(-z / 6.5)) * (1 - 0.32 * vm);

        ctx.globalAlpha = clamp01(fres);
        // Flip source strip vertically across dy..dy+dh
        ctx.setTransform(1, 0, 0, -1, dxShift, 2 * dy + dh);
        ctx.drawImage(canvas, 0, sy, width, sh, 0, dy, width, dh);
      }
      ctx.restore();

      // Layer aurora.py's foreshortened spectral wave patches (`drift`), cracks & sun/moon shimmer column over the reflection
      ctx.drawImage(
        waterPatchCanvas,
        0,
        horizonRow,
        bufW,
        bufH - horizonRow,
        0,
        horizonY,
        width,
        waterH,
      );

      // =======================================================================
      // 5. INTERLEAVED CACHED ASCII LAYERS (~500 blits/frame + 2 composites!)
      // =======================================================================
      const atlas = asciiAtlases[curTheme];
      const isDaySky = pal.asciiBrightDarken > 0.15;

      if (asciiDirtyBoth || !animate) {
        paintAsciiParityLayer(asciiEvenCtx, 0, atlas, horizonFrac, t, data, isDaySky);
        paintAsciiParityLayer(asciiOddCtx, 1, atlas, horizonFrac, t, data, isDaySky);
        asciiDirtyBoth = false;
      } else if ((frameIdx & 1) === 0) {
        paintAsciiParityLayer(asciiEvenCtx, 0, atlas, horizonFrac, t, data, isDaySky);
      } else {
        paintAsciiParityLayer(asciiOddCtx, 1, atlas, horizonFrac, t, data, isDaySky);
      }
      frameIdx++;

      ctx.globalAlpha = pal.asciiAlpha;
      ctx.drawImage(asciiEvenCanvas, 0, 0);
      ctx.drawImage(asciiOddCanvas, 0, 0);
      ctx.globalAlpha = 1;

      // =======================================================================
      // 6. OCEAN WATER GLINTS & INTERACTIVE CLICK RIPPLES (Surface bg canvas, z-index: 0)
      // =======================================================================
      const activeGlow = themeSparkGlows[curTheme];
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const dimGate = sp.dimOnly ? smoothstep(0.18, 0.72, sparkAwake) : 1;
        if (dimGate <= 0.03) continue;

        const invZ = 1 / sp.z;
        const baseY = horizonY + ((invZ - INV_FAR) / INV_RANGE) * waterH;
        const sx = sp.nx * width + Math.sin(t * sp.speed * 0.72 + sp.phase) * sp.driftAmp;
        const sy = Math.max(
          horizonY + 4,
          baseY + Math.cos(t * sp.speed * 0.95 + sp.phase * 1.3) * (6 + 12 * invZ),
        );
        const pulse =
          0.22 +
          0.78 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.7 + sp.speed) + sp.phase), 2);
        const alpha = pulse * dimGate * (pal.starStrength > 0.3 ? 0.85 : 0.6);
        const diameter = sp.radius * (0.5 + 0.65 * Math.sqrt(invZ)) * 9.5;

        ctx.globalAlpha = alpha;
        ctx.drawImage(activeGlow, sx - diameter * 0.5, sy - diameter * 0.5, diameter, diameter);
        const coreD = diameter * 0.26;
        ctx.globalAlpha = alpha * 0.82;
        ctx.drawImage(coreGlow, sx - coreD * 0.5, sy - coreD * 0.5, coreD, coreD);
      }

      for (let i = bursts.length - 1; i >= 0; i--) {
        const bp = bursts[i];
        if (animate) {
          bp.life += dt;
          bp.x += bp.vx * dt;
          bp.y += bp.vy * dt;
          bp.vx *= 0.97;
          bp.vy *= 0.97;
        }
        if (bp.life >= bp.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        const a = 1 - bp.life / bp.maxLife;
        const d = bp.radius * 10;
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(activeGlow, bp.x - d * 0.5, bp.y - d * 0.5, d, d);
      }

      ctx.restore();

      for (let i = gustRipples.length - 1; i >= 0; i--) {
        const rp = gustRipples[i];
        if (animate) {
          rp.life += dt;
          rp.radius = (rp.life / rp.maxLife) * rp.maxRadius;
        }
        if (rp.life >= rp.maxLife) {
          gustRipples.splice(i, 1);
          continue;
        }
        const a = (1 - rp.life / rp.maxLife) * 0.52;
        ctx.strokeStyle = `rgba(${clamp255(pal.sparkColor[0])},${clamp255(pal.sparkColor[1])},${clamp255(pal.sparkColor[2])},${a.toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.radius, rp.radius * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // =======================================================================
      // 7. FOREGROUND 3D LAYER (fgCanvas, z-index: 12, pointer-events: none)
      //    Renders IN FRONT OF OVERSEAS + Start CTA for true 3D parallax depth:
      //    7a. Bow-right 3D Tall Sailing Ship + 10-strip hull mirror reflection + wake + bow spray
      //    7b. Framing Maple & Sakura Branches (synchronized left->right wind gusts)
      //    7c. 14 Falling Maple Leaves + 18 Falling Sakura Petals tumbling in 3D wind gusts
      // =======================================================================
      fgCtx.clearRect(0, 0, width, height);

      // 7a. BOW-RIGHT 3D TALL SAILING SHIP (waterline at horizonY + waterH * 0.56 so masts pass in front of OVERSEAS!)
      {
        const { shipW, shipH } = extraMetrics;
        const shipWaterlineY = horizonY + waterH * 0.56;

        // Include wakeLen in right exit margin so left-trailing wake never pops abruptly at screen edges
        const wakeLen = Math.min(width * 0.3, shipW * 1.35);
        const leftEntryMargin = shipW * 0.7;
        const rightExitMargin = shipW * 0.65 + wakeLen;
        const trackSpan = width + leftEntryMargin + rightExitMargin;

        // Coupled multi-harmonic swell surge velocity integration (sailing left -> right WITH the wind)
        if (animate && dt > 0) {
          const prevCx = shipPos - leftEntryMargin;
          const prevPhase1 = t * 1.15 - prevCx * 0.011;
          const speedMult = 1 + 0.24 * Math.cos(prevPhase1) + 0.12 * Math.sin(t * 0.42);
          shipPos = (shipPos + 12.2 * speedMult * dt) % trackSpan;
          if (shipPos < 0) shipPos += trackSpan;
        }

        const shipCx = shipPos - leftEntryMargin;
        const swellPhase1 = t * 1.15 - shipCx * 0.011;
        const swellPhase2 = t * 1.85 + shipCx * 0.008 + 1.4;
        const heaveY = animate ? Math.sin(swellPhase1) * 4.4 + Math.sin(swellPhase2) * 1.6 : 0;
        // Bow-leading wave pitch (+1.22 rad phase lead -> bow lifts before midship crests)
        const pitch = animate
          ? Math.sin(swellPhase1 + 1.22) * 0.036 + Math.sin(swellPhase2 + 1.1) * 0.014
          : 0;
        const waterlineY = shipWaterlineY + heaveY;

        const shipLeft = shipCx - shipW * 0.5;
        // Native 138x59 bow-right ship hull meets water from stern (0.14) to wooden prow (0.78); bowsprit reaches 1.0
        const sternX = shipLeft + shipW * 0.14;
        const bowX = shipLeft + shipW * 0.78;
        const foamRgb = mixRgb(pal.bladeLight, [255, 255, 255], 0.64);

        // Trailing V-wake & foam ribbon streaming cleanly to the LEFT behind stern
        fgCtx.save();
        const wakeGrad = fgCtx.createLinearGradient(sternX + 4, waterlineY, sternX - wakeLen, waterlineY);
        wakeGrad.addColorStop(0, rgbStr(foamRgb, 0.48));
        wakeGrad.addColorStop(0.45, rgbStr(foamRgb, 0.2));
        wakeGrad.addColorStop(1, rgbStr(foamRgb, 0));
        fgCtx.fillStyle = wakeGrad;
        fgCtx.beginPath();
        fgCtx.moveTo(sternX + 6, waterlineY - 1.5);
        fgCtx.lineTo(sternX - wakeLen, waterlineY - 8.5);
        fgCtx.lineTo(sternX - wakeLen, waterlineY + 11.5);
        fgCtx.lineTo(sternX + 6, waterlineY + 3);
        fgCtx.closePath();
        fgCtx.fill();

        // Foaming wake crest ticks streaming behind stern (leftward)
        fgCtx.strokeStyle = rgbStr(foamRgb, 0.36);
        fgCtx.lineWidth = 1.2;
        for (let w = 0; w < 6; w++) {
          const frac = (w + 0.5) / 6;
          const wx0 = sternX - frac * wakeLen * 0.78 + (animate ? Math.sin(t * 2.2 + w) * 2.8 : 0);
          const wSpan = 12 + frac * 16;
          const wyOff = (w % 2 === 0 ? -1 : 1) * (1.4 + frac * 4.5);
          fgCtx.beginPath();
          fgCtx.moveTo(wx0, waterlineY + wyOff);
          fgCtx.lineTo(wx0 - wSpan, waterlineY + wyOff * 1.18);
          fgCtx.stroke();
        }
        fgCtx.restore();

        // Pitch-synced 10-strip rippling vertical hull mirror reflection directly below waterlineY
        const SHIP_REFLECT_SLICES = 10;
        const reflH = Math.min(Math.max(52, height - waterlineY + 14), shipH * 0.62);
        fgCtx.save();
        for (let s = 0; s < SHIP_REFLECT_SLICES; s++) {
          const u0 = s / SHIP_REFLECT_SLICES;
          const u1 = (s + 1) / SHIP_REFLECT_SLICES;
          const um = (s + 0.5) / SHIP_REFLECT_SLICES;
          const dy = waterlineY + u0 * reflH;
          const dh = Math.max(1, (u1 - u0) * reflH + 0.6);
          const sh = Math.max(1, shipH * (u1 - u0));
          const sy = Math.max(0, shipH - u1 * shipH);
          const waveShift =
            (animate ? Math.sin(t * 2.4 + s * 1.1 + shipCx * 0.015) : Math.sin(s * 1.1)) *
            (1.2 + um * 4.6);
          const pitchShear = -pitch * um * reflH * 0.85;
          const stripAlpha = 0.44 - um * 0.34;
          fgCtx.globalAlpha = clamp01(stripAlpha);
          fgCtx.setTransform(1, 0, 0, -1, waveShift + pitchShear, 2 * dy + dh);
          fgCtx.drawImage(cruiseShipCanvas, 0, sy, shipW, sh, shipLeft, dy, shipW, dh);
        }
        fgCtx.restore();

        // Majestic 3D tall sailing ship with coupled swell heave & bow-leading pitch
        fgCtx.save();
        fgCtx.translate(shipCx, waterlineY);
        fgCtx.rotate(pitch);
        fgCtx.drawImage(cruiseShipCanvas, -shipW * 0.5, -shipH + 3);
        fgCtx.restore();

        // Frothy white waterline collar & dynamic bow spray cresting when bow dips into swells
        fgCtx.save();
        const collarGrad = fgCtx.createLinearGradient(sternX - 8, waterlineY, bowX + 8, waterlineY);
        collarGrad.addColorStop(0, rgbStr(foamRgb, 0.14));
        collarGrad.addColorStop(0.14, rgbStr(foamRgb, 0.38));
        collarGrad.addColorStop(0.62, rgbStr(foamRgb, 0.48));
        collarGrad.addColorStop(0.88, rgbStr(foamRgb, 0.84));
        collarGrad.addColorStop(1, rgbStr(foamRgb, 0));
        fgCtx.strokeStyle = collarGrad;
        fgCtx.lineWidth = 2.1;
        fgCtx.beginPath();
        fgCtx.moveTo(sternX - 4, waterlineY + 1.4);
        fgCtx.quadraticCurveTo(sternX + (bowX - sternX) * 0.52, waterlineY + 3.2, bowX + 6, waterlineY + 1);
        fgCtx.stroke();

        const bowDip = animate ? clamp01(pitch * 18) : 0.35;
        const sprayAmp = animate ? 0.72 + 0.38 * bowDip + 0.18 * Math.sin(t * 4.2) : 0.9;
        const splashRx = 6.5 + bowDip * 6.5;
        const splashRy = 2.1 + bowDip * 2.1;
        fgCtx.fillStyle = rgbStr([255, 255, 255], clamp01(0.68 * sprayAmp));
        fgCtx.beginPath();
        fgCtx.ellipse(bowX - 2, waterlineY + 0.6, splashRx, splashRy, 0.16, 0, Math.PI * 2);
        fgCtx.fill();

        if (bowDip > 0.12) {
          fgCtx.fillStyle = rgbStr([255, 255, 255], clamp01(0.75 * bowDip));
          for (let f = 0; f < 4; f++) {
            const fPhase = (t * 3.1 + f * 0.27) % 1;
            const fx = bowX + 1 + fPhase * (8 + f * 3.2);
            const fy = waterlineY - Math.sin(fPhase * Math.PI) * (5 + bowDip * 9 + f * 1.4);
            const fr = (1 - fPhase * 0.55) * (1.2 + (f % 2) * 0.65);
            fgCtx.beginPath();
            fgCtx.arc(fx, fy, fr, 0, Math.PI * 2);
            fgCtx.fill();
          }
        }
        fgCtx.restore();
      }

      // 7b. FOREGROUND FRAMING TREE BRANCHES + 7c. FALLING MAPLE LEAVES & SAKURA PETALS
      {
        const branchAlpha = width < 520 ? 0.9 : 0.98;
        const gustLeft = animate
          ? 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.34 + 0.4), 1.8)
          : 0.5;
        const gustRight = animate
          ? 0.42 + 0.58 * Math.pow(0.5 + 0.5 * Math.sin((t - 0.65) * 0.34 + 0.4), 1.8)
          : 0.5;
        const mapleSway = animate
          ? (-0.008 + Math.sin(t * 0.68) * 0.022 + Math.sin(t * 1.45) * 0.008 + Math.sin(t * 2.35) * 0.0035) *
            gustLeft
          : 0;
        const sakuraSway = animate
          ? (0.006 +
              Math.sin((t - 0.65) * 0.68 + 0.5) * 0.02 +
              Math.cos((t - 0.65) * 1.45) * 0.0075 +
              Math.sin((t - 0.65) * 2.35) * 0.0035) *
            gustRight
          : 0;

        // 7c. Falling maple leaves (14) & sakura petals (18) tumbling in 3D wind gusts
        const [mulR, mulG, mulB] = THEME_PHOTO_LIGHT_MUL[curTheme];
        const foliageDim = curTheme === "night" ? 0.84 : 1.0;

        for (let i = 0; i < foliage.length; i++) {
          const p = foliage[i];
          const isMaple = p.kind === "maple";
          const localGust = isMaple ? gustLeft : gustRight;
          const landingY = horizonY + waterH * p.landingDepth;

          if (animate && dt > 0) {
            p.age += dt;
            const flutterX = Math.sin(t * p.swayFreq + p.swayPhase) * p.swayAmp;
            const gustBoost = localGust * (isMaple ? 24 : 15);
            const driftDir = isMaple ? 1 : (p.shadeIdx === 2 ? -0.35 : 0.72);
            p.x += (p.vx * driftDir + gustBoost * driftDir + flutterX) * dt;
            p.y += (p.vy + Math.cos(t * p.swayFreq * 0.8 + p.swayPhase) * 4.5) * dt;
            p.rot += (p.rotSpeed + localGust * 0.55) * dt;
            p.flipPhase += p.flipSpeed * dt;

            const touchedOcean = p.y >= landingY;
            const outOfBounds = p.x > width + 24 || p.x < -24 || p.y > height + 20;
            if (touchedOcean || outOfBounds) {
              if (touchedOcean && p.x > 16 && p.x < width - 16 && gustRipples.length < 18) {
                gustRipples.push({
                  x: p.x,
                  y: landingY,
                  radius: 2,
                  maxRadius: isMaple ? 34 : 26,
                  life: 0,
                  maxLife: 0.78,
                });
              }
              foliage[i] = spawnFoliageParticle(p.kind, false);
              continue;
            }
          }

          const spawnFade = smoothstep(0, 0.55, p.age);
          const waterFade = 1 - smoothstep(landingY - 34, landingY, p.y);
          const alpha = clamp01(spawnFade * waterFade * 0.92 * foliageDim);
          if (alpha <= 0.02) continue;

          const baseRgb = isMaple
            ? MAPLE_LEAF_PALETTE[p.shadeIdx % MAPLE_LEAF_PALETTE.length]
            : SAKURA_PETAL_PALETTE[p.shadeIdx % SAKURA_PETAL_PALETTE.length];
          const litRgb: Rgb = [
            clamp255(baseRgb[0] * mulR),
            clamp255(baseRgb[1] * mulG),
            clamp255(baseRgb[2] * mulB),
          ];

          if (isMaple) {
            drawMapleLeaf(fgCtx, p, litRgb, alpha);
          } else {
            drawSakuraPetal(fgCtx, p, litRgb, alpha);
          }
        }

        // Top-left Japanese Red Maple branch anchored at (0, 0)
        fgCtx.save();
        fgCtx.translate(-6, -4);
        fgCtx.rotate(mapleSway);
        fgCtx.globalAlpha = branchAlpha;
        fgCtx.drawImage(mapleBranchCanvas, 0, 0);
        fgCtx.restore();

        // Right-edge sweeping Pink Sakura blossom branch (natural rounded top) anchored below sky toggle
        const sakuraTopY = Math.max(74, Math.round(height * 0.105));
        const stemOffsetY = extraMetrics.sakuraH * 0.74;
        fgCtx.save();
        fgCtx.translate(width + 6, sakuraTopY + stemOffsetY);
        fgCtx.rotate(sakuraSway);
        fgCtx.globalAlpha = branchAlpha;
        fgCtx.drawImage(sakuraBranchCanvas, -extraMetrics.sakuraW, -stemOffsetY);
        fgCtx.restore();
      }
    };

    const onWindowClick = (ev: MouseEvent) => {
      if (smoothScroll > 0.35) return;
      const target = ev.target as HTMLElement | null;
      if (target && target.closest("[data-pond-ui='true'], a, button, input, textarea, select")) {
        return;
      }
      const x = ev.clientX;
      const y = ev.clientY;
      const horizonY = height * HORIZON_FRAC;

      if (y < horizonY) {
        if (pal.shootingStarStrength > 0.15) {
          spawnShootingStar(x, y);
        } else {
          for (let i = 0; i < 10; i++) {
            const ang = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
            const spd = 28 + Math.random() * 58;
            bursts.push({
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 0,
              maxLife: 0.75 + Math.random() * 0.4,
              radius: 1.8 + Math.random() * 1.4,
              rgb: pal.celestialCore,
            });
          }
        }
      } else {
        gustRipples.push({
          x,
          y,
          radius: 4,
          maxRadius: 108,
          life: 0,
          maxLife: 1.05,
        });
        for (let i = 0; i < 12; i++) {
          const ang = -Math.PI * Math.random();
          const spd = 22 + Math.random() * 58;
          bursts.push({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 12,
            life: 0,
            maxLife: 0.85 + Math.random() * 0.45,
            radius: 1.6 + Math.random() * 1.5,
            rgb: i % 2 === 0 ? pal.sparkColor : pal.gustLight,
          });
        }
      }
    };

    const onResize = () => {
      if (applyResize() && reducedMotion) {
        renderFrame(0, 0, false);
      }
    };

    const onReducedScroll = () => {
      renderFrame(0, 0, false);
    };

    redrawRef.current = () => {
      if (reducedMotion || snapImmediateRef.current) {
        renderFrame(0, 0, false);
      }
    };

    window.addEventListener("resize", onResize);

    // Immediate first frame for crisp SSR hydration & reduced-motion mode
    renderFrame(0, 0, false);

    if (reducedMotion) {
      window.addEventListener("scroll", onReducedScroll, { passive: true });
      return () => {
        redrawRef.current = null;
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onReducedScroll);
      };
    }

    window.addEventListener("click", onWindowClick);

    let rafId = 0;
    const t0 = performance.now();
    let lastNow = t0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) * 0.001));
      lastNow = now;
      if (!document.hidden) {
        renderFrame((now - t0) * 0.001, dt, true);
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      redrawRef.current = null;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("click", onWindowClick);
    };
  }, [reducedMotion]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="pc-meadow-world-bg"
        aria-hidden="true"
        data-testid="meadow-lake-bg-canvas"
      />
      <canvas
        ref={fgCanvasRef}
        className="pc-foreground-3d-canvas"
        aria-hidden="true"
        data-testid="meadow-foreground-3d-canvas"
      />
      <canvas
        ref={diveCanvasRef}
        className="pc-dive-overlay-canvas"
        aria-hidden="true"
        data-testid="meadow-dive-overlay-canvas"
      />
    </>
  );
}
