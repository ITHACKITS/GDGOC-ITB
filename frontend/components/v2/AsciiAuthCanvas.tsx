"use client";

import React, { useEffect, useRef } from "react";
import { useIsReducedMotion } from "./PostcardArt";
import type { TimeOfDayTheme } from "@/lib/v2/time-theme";

export type AsciiAuthMode = "butterflies" | "sharks";

type Rgb = readonly [number, number, number];
type SharkVariety = "great_white" | "hammerhead" | "blacktip" | "whale_shark";

interface SpineNode {
  x: number;
  y: number;
}

interface FlyingButterfly {
  id: number;
  depth: number; // 0.30..1.00
  x: number;
  y: number;
  angle: number;
  homeAngle: number;
  speed: number;
  baseSpeed: number;
  size: number;
  phase: number;
  flapFreq: number;
  glideFreq: number;
  glidePhase: number;
  meanderFreq: number;
  sparkleTimer: number;
  toneBias: number;
}

interface SwimmingShark {
  id: number;
  variety: SharkVariety;
  depth: number; // 0.34..1.00
  x: number;
  y: number;
  angle: number;
  homeAngle: number;
  speed: number;
  baseSpeed: number;
  scale: number;
  phase: number;
  meanderFreq: number;
  nodes: SpineNode[];
  bankAwayTimer: number;
  bankSide: 1 | -1;
}

interface AsciiRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  atlasRow: number;
  speed: number;
}

interface StardustSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  atlasRow: number;
  glyphIdx: number;
}

interface ClickAttractBeacon {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface ThemeCanvasPalette {
  bg: string;
  grid: string;
  innerGlyphDark: string;
  // Butterfly luminous 5-stop gradient (core -> bright -> mid -> deep -> halo)
  bfCore: Rgb;
  bfBright: Rgb;
  bfMid: Rgb;
  bfDeep: Rgb;
  bfThorax: Rgb;
  butterflyAtlasRows: readonly string[]; // 0..5 (5 = innerGlyphDark)
  // Shark 4-variety theme-matched pelagic palette
  gwDorsal: Rgb;
  gwShadow: Rgb;
  gwVentral: Rgb;
  hhLight: Rgb;
  hhMid: Rgb;
  btSand: Rgb;
  btGlint: Rgb;
  btTip: Rgb;
  wsDeep: Rgb;
  wsMid: Rgb;
  wsSpot: Rgb;
  wsAccent: Rgb;
  sharkAtlasRows: readonly string[]; // 0..13 (13 = innerGlyphDark)
}

const CELL = 7;
const ASCII_GLYPHS = "@#%WM8x+=*:.";
const SHARK_NODE_COUNT = 22;

const THEME_PALETTES: Readonly<Record<TimeOfDayTheme, ThemeCanvasPalette>> = {
  morning: {
    bg: "#0D1D1E",
    grid: "#163034",
    innerGlyphDark: "rgba(13, 29, 30, 0.34)",
    // Warm morning amber-gold & sunrise peach-ivory butterflies (like bf_05.png)
    bfCore: [255, 243, 176], // #FFF3B0
    bfBright: [250, 216, 101], // #FAD865
    bfMid: [232, 168, 56], // #E8A838
    bfDeep: [217, 126, 42], // #D97E2A
    bfThorax: [168, 88, 30], // #A8581E
    butterflyAtlasRows: [
      "#FFF3B0", // 0 luminous core
      "#FAD865", // 1 sunrise gold
      "#E8A838", // 2 warm amber
      "#D97E2A", // 3 deep amber
      "#FFE8B5", // 4 peach shimmer ripple
      "rgba(13, 29, 30, 0.34)", // 5 inner mosaic dark glyph
    ],
    // Sunrise teal-bronze & golden-highlighted pelagic sharks
    gwDorsal: [138, 180, 200], // #8AB4C8
    gwShadow: [61, 124, 138], // #3D7C8A
    gwVentral: [255, 243, 176], // #FFF3B0
    hhLight: [85, 184, 177], // #55B8B1
    hhMid: [40, 84, 94], // #28545E
    btSand: [217, 168, 78], // #D9A84E
    btGlint: [250, 216, 101], // #FAD865
    btTip: [42, 48, 56], // #2A3038
    wsDeep: [29, 60, 69], // #1D3C45
    wsMid: [61, 124, 138], // #3D7C8A
    wsSpot: [255, 243, 176], // #FFF3B0
    wsAccent: [250, 216, 101], // #FAD865
    sharkAtlasRows: [
      "#8AB4C8", // 0 gw dorsal
      "#3D7C8A", // 1 gw shadow
      "#FFF3B0", // 2 gw ventral / bright crest
      "#55B8B1", // 3 hh light / ws accent
      "#28545E", // 4 hh mid
      "#D9A84E", // 5 bt sand
      "#FAD865", // 6 bt glint
      "#2A3038", // 7 bt dark tip
      "#1D3C45", // 8 ws deep
      "#3D7C8A", // 9 ws mid
      "#FFF3B0", // 10 ws ivory-gold spot
      "#FAD865", // 11 primary sonar ripple
      "#55B8B1", // 12 secondary sonar ripple
      "rgba(13, 29, 30, 0.34)", // 13 inner dark glyph
    ],
  },
  afternoon: {
    bg: "#08182C",
    grid: "#112A48",
    innerGlyphDark: "rgba(8, 24, 44, 0.34)",
    // Vivid electric sky-cyan & cerulean Morpho butterflies (like bf_01.png)
    bfCore: [232, 250, 255], // #E8FAFF
    bfBright: [124, 224, 255], // #7CE0FF
    bfMid: [56, 168, 240], // #38A8F0
    bfDeep: [30, 108, 200], // #1E6CC8
    bfThorax: [20, 72, 150], // #144896
    butterflyAtlasRows: [
      "#E8FAFF", // 0 luminous core
      "#7CE0FF", // 1 electric sky-cyan
      "#38A8F0", // 2 cerulean mid
      "#1E6CC8", // 3 deep morpho blue
      "#C6E6FC", // 4 sky shimmer ripple
      "rgba(8, 24, 44, 0.34)", // 5 inner mosaic dark glyph
    ],
    // Sunlit cerulean-steel & azure pelagic sharks
    gwDorsal: [124, 224, 255], // #7CE0FF
    gwShadow: [43, 125, 196], // #2B7DC4
    gwVentral: [232, 250, 255], // #E8FAFF
    hhLight: [100, 181, 214], // #64B5D6
    hhMid: [30, 108, 200], // #1E6CC8
    btSand: [198, 224, 245], // #C6E0F5
    btGlint: [56, 168, 240], // #38A8F0
    btTip: [42, 48, 56], // #2A3038
    wsDeep: [20, 72, 150], // #144896
    wsMid: [43, 125, 196], // #2B7DC4
    wsSpot: [232, 250, 255], // #E8FAFF
    wsAccent: [124, 224, 255], // #7CE0FF
    sharkAtlasRows: [
      "#7CE0FF", // 0 gw dorsal
      "#2B7DC4", // 1 gw shadow
      "#E8FAFF", // 2 gw ventral
      "#64B5D6", // 3 hh light
      "#1E6CC8", // 4 hh mid
      "#C6E0F5", // 5 bt silver-sky
      "#38A8F0", // 6 bt azure glint
      "#2A3038", // 7 bt dark tip
      "#144896", // 8 ws deep
      "#2B7DC4", // 9 ws mid
      "#E8FAFF", // 10 ws ivory-sky spot
      "#7CE0FF", // 11 primary sonar ripple
      "#FBD64E", // 12 sunlit sonar accent
      "rgba(8, 24, 44, 0.34)", // 13 inner dark glyph
    ],
  },
  evening: {
    bg: "#140E24",
    grid: "#22173B",
    innerGlyphDark: "rgba(20, 14, 36, 0.34)",
    // Radiant sunset rose-magenta & warm peach-violet butterflies (like bf_03.png)
    bfCore: [255, 230, 242], // #FFE6F2
    bfBright: [255, 123, 194], // #FF7BC2
    bfMid: [224, 74, 152], // #E04A98
    bfDeep: [168, 50, 120], // #A83278
    bfThorax: [118, 32, 88], // #762058
    butterflyAtlasRows: [
      "#FFE6F2", // 0 luminous core
      "#FF7BC2", // 1 sunset rose-magenta
      "#E04A98", // 2 deep magenta
      "#A83278", // 3 plum-rose rim
      "#F7BF82", // 4 sunset peach ripple
      "rgba(20, 14, 36, 0.34)", // 5 inner mosaic dark glyph
    ],
    // Twilight amethyst-slate & coral-glint pelagic sharks
    gwDorsal: [217, 196, 219], // #D9C4DB
    gwShadow: [107, 83, 140], // #6B538C
    gwVentral: [250, 240, 228], // #FAF0E4
    hhLight: [158, 130, 184], // #9E82B8
    hhMid: [76, 58, 102], // #4C3A66
    btSand: [247, 191, 130], // #F7BF82
    btGlint: [224, 125, 92], // #E07D5C
    btTip: [42, 48, 56], // #2A3038
    wsDeep: [76, 58, 102], // #4C3A66
    wsMid: [107, 83, 140], // #6B538C
    wsSpot: [250, 240, 228], // #FAF0E4
    wsAccent: [247, 191, 130], // #F7BF82
    sharkAtlasRows: [
      "#D9C4DB", // 0 gw dorsal
      "#6B538C", // 1 gw shadow
      "#FAF0E4", // 2 gw ventral
      "#9E82B8", // 3 hh light
      "#4C3A66", // 4 hh mid
      "#F7BF82", // 5 bt sunset sand
      "#E07D5C", // 6 bt coral glint
      "#2A3038", // 7 bt dark tip
      "#4C3A66", // 8 ws deep
      "#6B538C", // 9 ws mid
      "#FAF0E4", // 10 ws cream spot
      "#F7BF82", // 11 primary sonar ripple
      "#FF7BC2", // 12 twilight rose ripple
      "rgba(20, 14, 36, 0.34)", // 13 inner dark glyph
    ],
  },
  night: {
    bg: "#07111F",
    grid: "#11203A",
    innerGlyphDark: "rgba(7, 17, 31, 0.34)",
    // Luminous moonlit ice-cyan, silver-blue & soft periwinkle butterflies
    bfCore: [238, 246, 255], // #EEF6FF
    bfBright: [154, 200, 248], // #9AC8F8
    bfMid: [94, 148, 224], // #5E94E0
    bfDeep: [58, 100, 180], // #3A64B4
    bfThorax: [39, 74, 140], // #274A8C
    butterflyAtlasRows: [
      "#EEF6FF", // 0 moonlit core
      "#9AC8F8", // 1 silver-blue bright
      "#5E94E0", // 2 periwinkle mid
      "#3A64B4", // 3 cobalt rim
      "#DCE6F2", // 4 moonlit ripple
      "rgba(7, 17, 31, 0.34)", // 5 inner mosaic dark glyph
    ],
    // Moonlit silver-slate & cobalt pelagic sharks
    gwDorsal: [154, 200, 248], // #9AC8F8
    gwShadow: [74, 108, 168], // #4A6CA8
    gwVentral: [238, 246, 255], // #EEF6FF
    hhLight: [123, 158, 212], // #7B9ED4
    hhMid: [44, 73, 130], // #2C4982
    btSand: [185, 206, 232], // #B9CEE8
    btGlint: [90, 210, 230], // #5AD2E6
    btTip: [42, 48, 56], // #2A3038
    wsDeep: [26, 47, 92], // #1A2F5C
    wsMid: [44, 73, 130], // #2C4982
    wsSpot: [220, 230, 242], // #DCE6F2
    wsAccent: [154, 200, 248], // #9AC8F8
    sharkAtlasRows: [
      "#9AC8F8", // 0 gw dorsal
      "#4A6CA8", // 1 gw shadow
      "#EEF6FF", // 2 gw ventral
      "#7B9ED4", // 3 hh light
      "#2C4982", // 4 hh mid
      "#B9CEE8", // 5 bt silver
      "#5AD2E6", // 6 bt cyan glint
      "#2A3038", // 7 bt dark tip
      "#1A2F5C", // 8 ws deep
      "#2C4982", // 9 ws mid
      "#DCE6F2", // 10 ws ivory spot
      "#5AD2E6", // 11 primary sonar ripple
      "#9AC8F8", // 12 secondary moonlit ripple
      "rgba(7, 17, 31, 0.34)", // 13 inner dark glyph
    ],
  },
};

const SHARK_VARIETIES: readonly SharkVariety[] = [
  "great_white",
  "hammerhead",
  "blacktip",
  "whale_shark",
] as const;

// 22-node half-width profiles (px at scale = 1.0) per shark variety:
// snout (0..2) -> shoulders/pectorals (4..7) -> taper (8..16) -> peduncle (17) -> crescent caudal fin (18..21)
const SHARK_PROFILES: Record<SharkVariety, readonly number[]> = {
  great_white: [
    3.6, 8.8, 13.8, 17.2, 19.2, 19.8, 18.8, 17.0, 14.8, 12.6, 10.6,
    8.8, 7.2, 5.8, 4.6, 3.8, 3.3, 3.6, 8.2, 14.6, 19.6, 16.2,
  ],
  hammerhead: [
    4.0, 6.8, 9.6, 12.2, 14.0, 14.8, 14.2, 12.8, 11.2, 9.6, 8.2,
    6.8, 5.6, 4.6, 3.8, 3.2, 2.8, 3.2, 7.6, 13.8, 18.8, 15.0,
  ],
  blacktip: [
    3.0, 7.4, 11.4, 14.0, 15.6, 16.0, 15.0, 13.4, 11.6, 9.8, 8.2,
    6.8, 5.5, 4.5, 3.6, 3.0, 2.8, 3.2, 7.4, 13.2, 17.4, 14.0,
  ],
  whale_shark: [
    13.5, 16.8, 19.4, 21.4, 22.6, 22.8, 21.8, 20.0, 17.8, 15.4, 13.0,
    10.8, 8.8, 7.2, 5.8, 4.8, 4.2, 4.8, 9.8, 16.2, 21.2, 17.6,
  ],
};

// Diverse personal cruising angles for multi-directional swimming (never stuck on one diagonal!)
const SHARK_HEADINGS: readonly number[] = [
  0.08, // L -> R horizontal
  Math.PI - 0.1, // R -> L horizontal
  -0.38, // shallow upward-right
  Math.PI + 0.36, // shallow upward-left
  0.42, // shallow downward-right
  Math.PI - 0.44, // shallow downward-left
  -0.16, // gentle rising right
  -Math.PI + 0.18, // gentle rising left
  0.22, // gentle diving right
  Math.PI - 0.24, // gentle diving left
  -0.58, // diagonal upward-right
  Math.PI + 0.56, // diagonal upward-left
  0.54, // diagonal downward-right
];

const BUTTERFLY_HEADINGS: readonly number[] = [
  -0.72, -0.34, 0.28, -2.42, 2.66, -1.08, 0.62, -2.74,
  -0.18, 2.28, -0.88, 0.44, -2.18, 2.94, -0.52,
];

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

function wrapAngleDiff(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/** Deterministic shuffled stratified 4x4 grid coordinates covering [minFrac..maxFrac] of canvas. */
function buildStratifiedCells(
  count: number,
  width: number,
  height: number,
  minFrac: number,
  maxFrac: number,
  rand: () => number,
): Array<{ x: number; y: number }> {
  const cols = 4;
  const rows = 4;
  const indices: number[] = [];
  for (let i = 0; i < cols * rows; i++) indices.push(i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }

  const spanX = (maxFrac - minFrac) * width;
  const spanY = (maxFrac - minFrac) * height;
  const cellW = spanX / cols;
  const cellH = spanY / rows;

  const points: Array<{ x: number; y: number }> = [];
  for (let k = 0; k < count; k++) {
    const idx = indices[k % indices.length];
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const jitterX = (rand() - 0.5) * 0.56 * cellW;
    const jitterY = (rand() - 0.5) * 0.56 * cellH;
    points.push({
      x: minFrac * width + (col + 0.5) * cellW + jitterX,
      y: minFrac * height + (row + 0.5) * cellH + jitterY,
    });
  }
  return points;
}

/** Pre-renders the 12xN tinted 7x7px monospace ASCII glyph sprite atlas (zero per-frame fillText). */
function buildGlyphAtlas(rowColors: readonly string[]): HTMLCanvasElement {
  const numGlyphs = ASCII_GLYPHS.length;
  const numRows = rowColors.length;
  const c = document.createElement("canvas");
  c.width = numGlyphs * CELL;
  c.height = numRows * CELL;
  const g = c.getContext("2d");
  if (!g) return c;

  g.font = `700 ${CELL}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";

  for (let row = 0; row < numRows; row++) {
    g.fillStyle = rowColors[row];
    const cy = row * CELL + CELL * 0.55;
    for (let col = 0; col < numGlyphs; col++) {
      g.fillText(ASCII_GLYPHS[col], col * CELL + CELL * 0.5, cy);
    }
  }
  return c;
}

function createButterflyKaleidoscope(
  count: number,
  width: number,
  height: number,
): FlyingButterfly[] {
  const rand = mulberry32(202641);
  const positions = buildStratifiedCells(count, width, height, 0.1, 0.9, rand);
  const butterflies: FlyingButterfly[] = [];

  for (let id = 0; id < count; id++) {
    const uDepth = (id + 0.25 + rand() * 0.4) / Math.max(1, count);
    const depth = 0.3 + Math.pow(clamp01(uDepth), 1.1) * 0.7;
    const size = (20 + depth * 36) * (0.9 + rand() * 0.22);
    const homeAngle = BUTTERFLY_HEADINGS[id % BUTTERFLY_HEADINGS.length] + (rand() - 0.5) * 0.24;
    const baseSpeed = (0.48 + depth * 0.56) * (0.86 + rand() * 0.28);

    butterflies.push({
      id,
      depth,
      x: positions[id].x,
      y: positions[id].y,
      angle: homeAngle,
      homeAngle,
      speed: baseSpeed,
      baseSpeed,
      size,
      phase: rand() * Math.PI * 2,
      flapFreq: 3.4 + rand() * 2.1,
      glideFreq: 0.42 + rand() * 0.32,
      glidePhase: rand() * Math.PI * 2,
      meanderFreq: 0.38 + rand() * 0.36,
      sparkleTimer: rand() * 0.25,
      toneBias: rand(),
    });
  }

  butterflies.sort((a, b) => a.depth - b.depth);
  return butterflies;
}

function createSharkShiver(count: number, width: number, height: number): SwimmingShark[] {
  const rand = mulberry32(202677);
  const positions = buildStratifiedCells(count, width, height, 0.12, 0.88, rand);
  const shiver: SwimmingShark[] = [];

  for (let id = 0; id < count; id++) {
    const uDepth = (id + 0.3 + rand() * 0.35) / Math.max(1, count);
    const depth = 0.34 + Math.pow(clamp01(uDepth), 1.18) * 0.66;
    const variety = SHARK_VARIETIES[id % SHARK_VARIETIES.length];
    const varietyScale =
      variety === "whale_shark" ? 1.14 : variety === "great_white" ? 1.02 : 0.94;
    const scale = depth * varietyScale * (0.86 + rand() * 0.2);

    const x = positions[id].x;
    const y = positions[id].y;
    const homeAngle = SHARK_HEADINGS[id % SHARK_HEADINGS.length] + (rand() - 0.5) * 0.14;
    const varietySpeed = variety === "whale_shark" ? 0.74 : variety === "blacktip" ? 1.1 : 0.98;
    const baseSpeed = (0.58 + depth * 0.64) * varietySpeed * (0.9 + rand() * 0.2);
    const segLen = 7.4 * scale;
    const phase = rand() * Math.PI * 2;

    const nodes: SpineNode[] = [];
    for (let i = 0; i < SHARK_NODE_COUNT; i++) {
      const sCurve = Math.sin(phase - i * 0.34) * 1.3 * scale * (i / SHARK_NODE_COUNT);
      nodes.push({
        x: x - Math.cos(homeAngle) * i * segLen - Math.sin(homeAngle) * sCurve,
        y: y - Math.sin(homeAngle) * i * segLen + Math.cos(homeAngle) * sCurve,
      });
    }

    shiver.push({
      id,
      variety,
      depth,
      x,
      y,
      angle: homeAngle,
      homeAngle,
      speed: baseSpeed,
      baseSpeed,
      scale,
      phase,
      meanderFreq: 0.34 + rand() * 0.26,
      nodes,
      bankAwayTimer: 0,
      bankSide: id % 2 === 0 ? 1 : -1,
    });
  }

  shiver.sort((a, b) => a.depth - b.depth);
  return shiver;
}

interface ColorSample {
  rgb: Rgb;
  atlasRow: number;
}

function sampleSharkBody(
  shark: SwimmingShark,
  u: number,
  v: number,
  isTail: boolean,
  pal: ThemeCanvasPalette,
): ColorSample {
  const av = Math.abs(v);

  switch (shark.variety) {
    case "great_white": {
      if (isTail) {
        return av > 0.7
          ? { rgb: pal.gwVentral, atlasRow: 2 }
          : { rgb: pal.gwDorsal, atlasRow: 0 };
      }
      if (av > 0.72) return { rgb: pal.gwVentral, atlasRow: 2 };
      if (av > 0.42) return { rgb: pal.gwShadow, atlasRow: 1 };
      return { rgb: pal.gwDorsal, atlasRow: 0 };
    }

    case "hammerhead": {
      if (av > 0.76) return { rgb: pal.wsSpot, atlasRow: 10 };
      if (av > 0.44 || isTail) return { rgb: pal.hhMid, atlasRow: 4 };
      return { rgb: pal.hhLight, atlasRow: 3 };
    }

    case "blacktip": {
      if (isTail && av > 0.62) {
        return { rgb: pal.btTip, atlasRow: 7 };
      }
      if (av > 0.68) return { rgb: pal.btGlint, atlasRow: 6 };
      if (av < 0.28 && u > 0.14 && u < 0.74) {
        return { rgb: pal.wsSpot, atlasRow: 10 };
      }
      return { rgb: pal.btSand, atlasRow: 5 };
    }

    case "whale_shark": {
      // Luminous pale-ivory & accent ASCII spot checkerboard rows along the broad back
      if (!isTail && u > 0.08 && u < 0.8) {
        const spotRow = Math.sin(u * 38.0 + shark.id * 1.7);
        const spotCol = Math.cos(av * 13.5);
        if (spotRow * spotCol > 0.56) {
          return av < 0.45
            ? { rgb: pal.wsSpot, atlasRow: 10 }
            : { rgb: pal.wsAccent, atlasRow: 3 };
        }
      }
      if (av > 0.58 || isTail) return { rgb: pal.wsMid, atlasRow: 9 };
      return { rgb: pal.wsDeep, atlasRow: 8 };
    }
  }
}

export function AsciiAuthCanvas({
  mode,
  theme = "night",
}: {
  mode: AsciiAuthMode;
  theme?: TimeOfDayTheme;
}) {
  const reducedMotion = useIsReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<TimeOfDayTheme>(theme);
  const applyThemeRef = useRef<((next: TimeOfDayTheme) => void) | null>(null);
  const ripplesRef = useRef<AsciiRipple[]>([]);
  const sparklesRef = useRef<StardustSparkle[]>([]);
  const beaconRef = useRef<ClickAttractBeacon | null>(null);

  useEffect(() => {
    themeRef.current = theme;
    applyThemeRef.current?.(theme);
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const container = canvas.parentElement;
    if (!container) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const gridCanvas = document.createElement("canvas");
    const gridCtx = gridCanvas.getContext("2d", { alpha: false });
    if (!gridCtx) return;

    const isButterflies = mode === "butterflies";
    const darkGlyphRow = isButterflies ? 5 : 13;

    let activePalette = THEME_PALETTES[themeRef.current];
    let glyphAtlas = buildGlyphAtlas(
      isButterflies ? activePalette.butterflyAtlasRows : activePalette.sharkAtlasRows,
    );

    let width = 0;
    let height = 0;
    let butterflies: FlyingButterfly[] = [];
    let sharks: SwimmingShark[] = [];
    let initialized = false;

    const rebuildGridCanvas = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      gridCanvas.width = w;
      gridCanvas.height = h;
      gridCtx.fillStyle = activePalette.bg;
      gridCtx.fillRect(0, 0, w, h);
      gridCtx.strokeStyle = activePalette.grid;
      gridCtx.lineWidth = 1;
      gridCtx.beginPath();
      for (let x = 0; x <= w; x += CELL) {
        gridCtx.moveTo(x + 0.5, 0);
        gridCtx.lineTo(x + 0.5, h);
      }
      for (let y = 0; y <= h; y += CELL) {
        gridCtx.moveTo(0, y + 0.5);
        gridCtx.lineTo(w, y + 0.5);
      }
      gridCtx.stroke();
    };

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));
      if (nextW === width && nextH === height) return;
      width = nextW;
      height = nextH;
      // dpr = 1 for razor-sharp 7px grid alignment & smooth 60 FPS
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      rebuildGridCanvas(width, height);

      if (!initialized && width > 10 && height > 10) {
        initialized = true;
        if (isButterflies) {
          butterflies = createButterflyKaleidoscope(15, width, height);
        } else {
          sharks = createSharkShiver(13, width, height);
        }
      }
    };

    syncSize();
    ripplesRef.current = [];
    sparklesRef.current = [];
    beaconRef.current = null;

    // Reusable per-creature cell stamp map (prevents intra-creature overdraw)
    const cellStamp = new Map<number, number>();
    let frameStamp = 1;

    const stampCell = (
      gx: number,
      gy: number,
      rgb: Rgb,
      atlasRow: number,
      intensity: number,
      depth: number,
      isFeathered: boolean,
    ) => {
      const px = gx * CELL;
      const py = gy * CELL;
      if (px < -CELL || py < -CELL || px > width + CELL || py > height + CELL) return;

      const key = (gy + 96) * 4096 + (gx + 96);
      if (cellStamp.get(key) === frameStamp) return;
      cellStamp.set(key, frameStamp);

      const depthBright = 0.28 + 0.72 * Math.pow(depth, 1.08);
      const eff = clamp01(intensity * depthBright);

      if (!isFeathered && eff > 0.54) {
        // Mode 1: Luminous saturated mosaic tile + subtle internal dark ASCII texture
        const shade = 0.74 + 0.34 * ((eff - 0.54) / 0.46);
        const r = clamp255(rgb[0] * shade);
        const g = clamp255(rgb[1] * shade);
        const b = clamp255(rgb[2] * shade);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

        const gIdx = Math.min(5, Math.floor((1 - (eff - 0.54) / 0.46) * 6));
        ctx.drawImage(
          glyphAtlas,
          gIdx * CELL,
          darkGlyphRow * CELL,
          CELL,
          CELL,
          px,
          py,
          CELL,
          CELL,
        );
      } else {
        // Mode 2: Softly tinted luminous wing margins, glow halo & fins + glowing colored ASCII glyph
        const backAlpha = clamp01(eff * (isFeathered ? 0.26 : 0.38));
        if (backAlpha > 0.04) {
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${backAlpha.toFixed(2)})`;
          ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
        }
        const tGlyph = clamp01(1 - eff / 0.54);
        const gIdx = 6 + Math.min(5, Math.floor(tGlyph * 6)); // x + = * : .
        const charAlpha = clamp01(0.28 + eff * 1.18);
        ctx.globalAlpha = charAlpha;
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

    const drawButterfly = (bf: FlyingButterfly, timeSec: number) => {
      frameStamp++;
      if (frameStamp > 1_000_000) {
        cellStamp.clear();
        frameStamp = 1;
      }

      const pal = activePalette;
      const R = bf.size;
      const cosA = Math.cos(bf.angle);
      const sinA = Math.sin(bf.angle);
      // Forward (thorax nose) & lateral (wing span) unit vectors
      const fx = cosA;
      const fy = sinA;
      const sx = -sinA;
      const sy = cosA;

      // Realistic 3D wingbeat foreshortening alternating lively flutter beats with wide glides
      const flapPhase = timeSec * bf.flapFreq + bf.phase;
      const rawFlap = Math.abs(Math.cos(flapPhase));
      const glideWindow = clamp01((Math.sin(timeSec * bf.glideFreq + bf.glidePhase) - 0.12) * 1.45);
      const wingOpen = 0.24 + 0.76 * (rawFlap * (1 - glideWindow * 0.74) + glideWindow * 0.74);
      const flapLift = 0.86 + 0.18 * wingOpen;

      // Analytical bounding box on the 7px cell grid (zero rotation gaps!)
      const boundPx = R * 1.32 + CELL * 2;
      const minGx = Math.floor((bf.x - boundPx) / CELL);
      const maxGx = Math.ceil((bf.x + boundPx) / CELL);
      const minGy = Math.floor((bf.y - boundPx) / CELL);
      const maxGy = Math.ceil((bf.y + boundPx) / CELL);

      const invR = 1 / R;
      const invWingOpen = 1 / Math.max(0.22, wingOpen);

      for (let gy = minGy; gy <= maxGy; gy++) {
        const cellY = gy * CELL + CELL * 0.5;
        const dy = cellY - bf.y;
        for (let gx = minGx; gx <= maxGx; gx++) {
          const cellX = gx * CELL + CELL * 0.5;
          const dx = cellX - bf.x;

          // Butterfly-local normalized coordinates: un = forward/back, vn = left/right
          const un = (dx * fx + dy * fy) * invR;
          const vn = (dx * sx + dy * sy) * invR;
          const av = Math.abs(vn);

          if (Math.abs(un) > 1.24 || av > 1.26) continue;

          // 1. Slender central thorax body & subtle glowing head core
          const isThorax = av < 0.12 && un > -0.54 && un < 0.6;
          if (isThorax) {
            const headGlow = un > 0.22 && un < 0.52;
            const bodyIntensity = headGlow ? 0.62 : 0.44 - Math.abs(un) * 0.18;
            stampCell(
              gx,
              gy,
              headGlow ? pal.bfBright : pal.bfThorax,
              headGlow ? 1 : 3,
              clamp01(bodyIntensity),
              bf.depth,
              !headGlow,
            );
            continue;
          }

          // 2. Delicate glowing antennae on foreground butterflies
          if (bf.depth > 0.6 && un >= 0.58 && un <= 0.88) {
            const antTarget = 0.08 + (un - 0.58) * 0.48;
            if (Math.abs(av - antTarget) < 0.085) {
              stampCell(gx, gy, pal.bfCore, 0, 0.36, bf.depth, true);
              continue;
            }
          }

          // Foreshorten lateral wing span by wingOpen
          const vw = av * invWingOpen;
          if (vw > 1.32) continue;

          // Subtle cleft separating left & right wings along the thorax spine
          if (av < 0.13) continue;

          // Upper Forewing lobe: large rounded lobe sweeping slightly forward & wide
          const duF = un - 0.34 - (vw - 0.58) * 0.26;
          const dvF = vw - 0.62;
          const dFore = Math.hypot(duF / 0.45, dvF / 0.54);

          // Lower Hindwing lobe: smaller rounded lobe sweeping gracefully back
          const duH = un + 0.38 + (vw - 0.44) * 0.2;
          const dvH = vw - 0.46;
          const dHind = Math.hypot(duH / 0.38, dvH / 0.39);

          const isFore = dFore <= dHind;
          const dWing = isFore ? dFore : dHind;

          // Crisp waist notch between forewing and hindwing on the outer margin
          const waistNotch = Math.abs(un + 0.02) < 0.09 && vw > 0.42 && dWing > 0.72;
          if (waistNotch || dWing > 1.18) continue;

          const shimmer =
            0.94 + 0.12 * Math.sin(un * 5.4 + vw * 4.2 - timeSec * 3.6 + bf.phase + bf.toneBias * 3);

          if (dWing < 0.42) {
            // Luminous near-white / pastel glowing wing heart (Mode 1 mosaic core)
            const intensity = clamp01((1.0 - dWing * 0.25) * flapLift * shimmer);
            stampCell(gx, gy, pal.bfCore, 0, intensity, bf.depth, false);
          } else if (dWing < 0.72) {
            // Vivid saturated mid-wing mosaic tiles
            const isInner = dWing < 0.57;
            const intensity = clamp01((0.92 - (dWing - 0.42) * 0.75) * flapLift * shimmer);
            stampCell(
              gx,
              gy,
              isInner ? pal.bfBright : pal.bfMid,
              isInner ? 1 : 2,
              intensity,
              bf.depth,
              false,
            );
          } else if (dWing < 0.96) {
            // Rich wing border: mix of deep mosaic & glowing ASCII edge glyphs
            const edgeFrac = (dWing - 0.72) / 0.24;
            const intensity = clamp01((0.68 - edgeFrac * 0.32) * flapLift * shimmer);
            stampCell(
              gx,
              gy,
              edgeFrac < 0.45 ? pal.bfMid : pal.bfDeep,
              edgeFrac < 0.45 ? 2 : 3,
              intensity,
              bf.depth,
              edgeFrac > 0.42,
            );
          } else {
            // Soft outer luminous ASCII glow halo (x + = * : .) around wing perimeter
            const haloFrac = (dWing - 0.96) / 0.22;
            const haloIntensity = clamp01((0.36 - haloFrac * 0.28) * flapLift);
            if (haloIntensity > 0.08) {
              stampCell(gx, gy, pal.bfBright, 1, haloIntensity, bf.depth, true);
            }
          }
        }
      }
    };

    const drawShark = (shark: SwimmingShark, timeSec: number) => {
      frameStamp++;
      if (frameStamp > 1_000_000) {
        cellStamp.clear();
        frameStamp = 1;
      }

      const pal = activePalette;
      const nodes = shark.nodes;
      const profile = SHARK_PROFILES[shark.variety];

      // 1. Hammerhead unmistakable wide T-shaped cephalofoil bar at head nodes 0..1
      if (shark.variety === "hammerhead") {
        const head = nodes[0];
        const neck = nodes[1];
        const headAng = Math.atan2(head.y - neck.y, head.x - neck.x);
        const nx = -Math.sin(headAng);
        const ny = Math.cos(headAng);
        const bx = -Math.cos(headAng);
        const by = -Math.sin(headAng);

        const barHalfLen = 25 * shark.scale;
        const barSteps = Math.max(6, Math.ceil(barHalfLen / (CELL * 0.52)));
        for (let s = -barSteps; s <= barSteps; s++) {
          const frac = Math.abs(s) / barSteps;
          const sideSign = s < 0 ? -1 : 1;
          const sweepBack = frac * frac * 5.2 * shark.scale;
          for (const rowOff of [-2.4, 2.2]) {
            const hx =
              head.x + nx * (sideSign * frac * barHalfLen) + bx * (sweepBack + rowOff * shark.scale);
            const hy =
              head.y + ny * (sideSign * frac * barHalfLen) + by * (sweepBack + rowOff * shark.scale);
            const gx = Math.floor(hx / CELL);
            const gy = Math.floor(hy / CELL);
            const isTip = frac > 0.78;
            stampCell(
              gx,
              gy,
              isTip ? pal.wsSpot : pal.hhLight,
              isTip ? 10 : 3,
              clamp01(0.94 - frac * 0.16),
              shark.depth,
              false,
            );
          }
        }
      }

      // 2. Dorsal body & asymmetrical crescent caudal tail (nodes 0..21)
      for (let i = 0; i < SHARK_NODE_COUNT; i++) {
        const node = nodes[i];
        const prev = i > 0 ? nodes[i - 1] : node;
        const next = i < SHARK_NODE_COUNT - 1 ? nodes[i + 1] : node;
        const tanAng = Math.atan2(prev.y - next.y, prev.x - next.x);
        const nx = -Math.sin(tanAng);
        const ny = Math.cos(tanAng);

        const u = i / (SHARK_NODE_COUNT - 1);
        const halfW = profile[i] * shark.scale;
        const isTailFan = i >= 18;
        const steps = Math.max(1, Math.ceil(halfW / (CELL * 0.56)));

        for (let s = -steps; s <= steps; s++) {
          const v = steps > 0 ? s / steps : 0;
          // Deep sweeping crescent fork notch on caudal tail (nodes 19..21)
          if (i >= 19 && Math.abs(v) < (i === 21 ? 0.44 : i === 20 ? 0.32 : 0.16)) continue;

          const sx = node.x + nx * (v * halfW);
          const sy = node.y + ny * (v * halfW);
          const gx = Math.floor(sx / CELL);
          const gy = Math.floor(sy / CELL);

          const sample = sampleSharkBody(shark, u, v, isTailFan, pal);
          const cyl = Math.sqrt(Math.max(0.14, 1 - v * v * 0.84));
          const shimmer = 1 + 0.12 * Math.sin(u * 13 - timeSec * 3.8 + shark.phase + v * 2.8);
          const tailFade = isTailFan ? 0.58 - (i - 18) * 0.08 : 1;
          const noseFade = i === 0 ? 0.9 : 1;
          const intensity = clamp01(cyl * shimmer * tailFade * noseFade);

          stampCell(gx, gy, sample.rgb, sample.atlasRow, intensity, shark.depth, isTailFan);
        }
      }

      // 3. Prominent triangular dorsal fin ridge highlight along spine nodes 7..10
      for (let i = 7; i <= 10; i++) {
        const node = nodes[i];
        const gx = Math.floor(node.x / CELL);
        const gy = Math.floor(node.y / CELL);
        if (shark.variety === "blacktip" && i === 9) {
          stampCell(gx, gy, pal.btTip, 7, 0.72, shark.depth, false);
        } else if (shark.variety !== "whale_shark") {
          stampCell(gx, gy, pal.wsSpot, 10, 0.92, shark.depth, false);
        }
      }

      // 4. Broad swept-back pectoral fins emerging from shoulders (nodes 5..7)
      const finBaseLen =
        shark.variety === "whale_shark"
          ? 31
          : shark.variety === "hammerhead"
            ? 29
            : shark.variety === "great_white"
              ? 28
              : 25;

      for (let i = 5; i <= 7; i++) {
        const node = nodes[i];
        const prev = nodes[i - 1];
        const next = nodes[i + 1];
        const tanAng = Math.atan2(prev.y - next.y, prev.x - next.x);
        const baseHalfW = profile[i] * shark.scale;
        const finLen = (i === 6 ? finBaseLen : finBaseLen * 0.74) * shark.scale;
        const finSteps = Math.max(3, Math.ceil(finLen / (CELL * 0.64)));

        for (const side of [-1, 1] as const) {
          const sweepAng = tanAng + side * (Math.PI * 0.5 + 0.56);
          const fxDir = Math.cos(sweepAng);
          const fyDir = Math.sin(sweepAng);
          const nx = -Math.sin(tanAng) * side;
          const ny = Math.cos(tanAng) * side;

          for (let f = 1; f <= finSteps; f++) {
            const frac = f / finSteps;
            const fx = node.x + nx * (baseHalfW * 0.68) + fxDir * (finLen * frac);
            const fy = node.y + ny * (baseHalfW * 0.68) + fyDir * (finLen * frac);
            const gx = Math.floor(fx / CELL);
            const gy = Math.floor(fy / CELL);

            let finSample: ColorSample;
            if (shark.variety === "blacktip") {
              finSample =
                frac > 0.62
                  ? { rgb: pal.btTip, atlasRow: 7 }
                  : { rgb: pal.btSand, atlasRow: 5 };
            } else if (shark.variety === "whale_shark") {
              finSample =
                frac > 0.4 && f % 2 === 0
                  ? { rgb: pal.wsAccent, atlasRow: 3 }
                  : { rgb: pal.wsMid, atlasRow: 9 };
            } else if (shark.variety === "hammerhead") {
              finSample = { rgb: pal.hhMid, atlasRow: 4 };
            } else {
              finSample =
                frac < 0.45
                  ? { rgb: pal.gwDorsal, atlasRow: 0 }
                  : { rgb: pal.gwShadow, atlasRow: 1 };
            }

            const finIntensity = (0.56 - frac * 0.24) * (i === 6 ? 1.0 : 0.82);
            stampCell(
              gx,
              gy,
              finSample.rgb,
              finSample.atlasRow,
              clamp01(finIntensity),
              shark.depth,
              true,
            );
          }
        }
      }

      // 5. Compact rear pelvic fins (node 13)
      const pNode = nodes[13];
      const pPrev = nodes[12];
      const pNext = nodes[14];
      const pAng = Math.atan2(pPrev.y - pNext.y, pPrev.x - pNext.x);
      const pBase = profile[13] * shark.scale;
      const pLen = 11 * shark.scale;
      for (const side of [-1, 1] as const) {
        const sAng = pAng + side * (Math.PI * 0.5 + 0.72);
        const nx = -Math.sin(pAng) * side;
        const ny = Math.cos(pAng) * side;
        for (let f = 1; f <= 2; f++) {
          const frac = f / 2;
          const fx = pNode.x + nx * (pBase * 0.7) + Math.cos(sAng) * (pLen * frac);
          const fy = pNode.y + ny * (pBase * 0.7) + Math.sin(sAng) * (pLen * frac);
          const gx = Math.floor(fx / CELL);
          const gy = Math.floor(fy / CELL);
          const sample =
            shark.variety === "whale_shark"
              ? { rgb: pal.wsMid, atlasRow: 9 }
              : shark.variety === "hammerhead"
                ? { rgb: pal.hhMid, atlasRow: 4 }
                : { rgb: pal.gwShadow, atlasRow: 1 };
          stampCell(gx, gy, sample.rgb, sample.atlasRow, 0.36 - frac * 0.12, shark.depth, true);
        }
      }
    };

    const renderFrame = (timeSec: number, dt: number, stepSimulation: boolean) => {
      if (width <= 0 || height <= 0) return;

      // 1. Blit pre-rendered 7px themed obsidian grid in 1 drawImage call
      ctx.drawImage(gridCanvas, 0, 0);

      // 2. Step beacon timer
      if (stepSimulation && beaconRef.current) {
        beaconRef.current.life -= dt;
        if (beaconRef.current.life <= 0) {
          beaconRef.current = null;
        }
      }

      // 3. Expanding concentric ASCII ripples (*, :, .)
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        if (stepSimulation) {
          rip.radius += dt * rip.speed;
          rip.alpha -= dt * 0.52;
        }
        if (rip.alpha <= 0.02 || rip.radius > rip.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        const steps = 22;
        const gIdx = rip.radius < 28 ? 9 : rip.radius < 58 ? 10 : 11; // * : .
        ctx.globalAlpha = clamp01(rip.alpha * 0.78);
        for (let s = 0; s < steps; s++) {
          const a = (Math.PI * 2 * s) / steps;
          const gx = Math.floor((rip.x + Math.cos(a) * rip.radius) / CELL);
          const gy = Math.floor((rip.y + Math.sin(a) * rip.radius) / CELL);
          ctx.drawImage(
            glyphAtlas,
            gIdx * CELL,
            rip.atlasRow * CELL,
            CELL,
            CELL,
            gx * CELL,
            gy * CELL,
            CELL,
            CELL,
          );
        }
        ctx.globalAlpha = 1;
      }

      // 4. Delicate 4-point fading stardust sparkles (butterfly trail + click burst)
      const sparkles = sparklesRef.current;
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        if (stepSimulation) {
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= 0.975;
          sp.vy *= 0.975;
          sp.life -= dt;
        }
        if (sp.life <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        const gx = Math.floor(sp.x / CELL);
        const gy = Math.floor(sp.y / CELL);
        const fade = sp.life / sp.maxLife;
        // Shift from + / * to : / . as stardust fades
        const glyphIdx = fade > 0.65 ? sp.glyphIdx : fade > 0.32 ? 10 : 11;
        ctx.globalAlpha = clamp01(fade * 0.88);
        ctx.drawImage(
          glyphAtlas,
          glyphIdx * CELL,
          sp.atlasRow * CELL,
          CELL,
          CELL,
          gx * CELL,
          gy * CELL,
          CELL,
          CELL,
        );
        ctx.globalAlpha = 1;
      }

      const stepScale = dt * 60;
      const beacon = beaconRef.current;

      if (isButterflies) {
        const margin = 80;

        for (let i = 0; i < butterflies.length; i++) {
          const bf = butterflies[i];

          if (stepSimulation) {
            if (beacon) {
              const dx = beacon.x - bf.x;
              const dy = beacon.y - bf.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 300 && dist > 22) {
                const toward = Math.atan2(dy, dx) + 0.22;
                const diff = wrapAngleDiff(toward, bf.angle);
                bf.angle += Math.max(-0.05, Math.min(0.05, diff * 0.085)) * stepScale;
                bf.speed += (bf.baseSpeed * 1.45 - bf.speed) * 0.06 * stepScale;
              } else {
                const target =
                  bf.homeAngle + Math.sin(timeSec * bf.meanderFreq + bf.phase) * 0.42;
                bf.angle += wrapAngleDiff(target, bf.angle) * 0.026 * stepScale;
                bf.speed += (bf.baseSpeed - bf.speed) * 0.04 * stepScale;
              }
            } else {
              const target =
                bf.homeAngle + Math.sin(timeSec * bf.meanderFreq + bf.phase) * 0.42;
              bf.angle += wrapAngleDiff(target, bf.angle) * 0.026 * stepScale;
              bf.speed += (bf.baseSpeed - bf.speed) * 0.04 * stepScale;
            }

            // Gentle separation at matching depth so butterflies stay gracefully spread
            let sepX = 0;
            let sepY = 0;
            const sepRadius = 96 * (0.45 + bf.depth * 0.55);
            for (let o = 0; o < butterflies.length; o++) {
              if (o === i) continue;
              const other = butterflies[o];
              if (Math.abs(other.depth - bf.depth) > 0.28) continue;
              const dx = bf.x - other.x;
              const dy = bf.y - other.y;
              const d2 = dx * dx + dy * dy;
              if (d2 > 1 && d2 < sepRadius * sepRadius) {
                const d = Math.sqrt(d2);
                const w = (sepRadius - d) / sepRadius;
                sepX += (dx / d) * w;
                sepY += (dy / d) * w;
              }
            }
            if (sepX !== 0 || sepY !== 0) {
              const away = Math.atan2(sepY, sepX);
              const sDiff = wrapAngleDiff(away, bf.angle);
              bf.angle += Math.max(-0.028, Math.min(0.028, sDiff * 0.05)) * stepScale;
            }

            bf.x += Math.cos(bf.angle) * bf.speed * 1.04 * stepScale;
            bf.y += Math.sin(bf.angle) * bf.speed * 1.04 * stepScale;

            // Interior-friendly wrap-around so all regions stay evenly populated
            const laneSeed = ((bf.id * 0.6180339 + timeSec * 0.09) % 1 + 1) % 1;
            if (bf.x < -margin) {
              bf.x = width + margin;
              bf.y = height * (0.14 + laneSeed * 0.72);
            } else if (bf.x > width + margin) {
              bf.x = -margin;
              bf.y = height * (0.14 + laneSeed * 0.72);
            }
            if (bf.y < -margin) {
              bf.y = height + margin;
              bf.x = width * (0.14 + laneSeed * 0.72);
            } else if (bf.y > height + margin) {
              bf.y = -margin;
              bf.x = width * (0.14 + laneSeed * 0.72);
            }

            // Delicate stardust sparkle trail emitted behind brighter foreground butterflies
            if (bf.depth > 0.56) {
              bf.sparkleTimer -= dt;
              if (bf.sparkleTimer <= 0) {
                bf.sparkleTimer = 0.24 + (1 - bf.depth) * 0.28;
                const trailBack = bf.size * 0.55;
                const sideJitter = (Math.sin(timeSec * 5.3 + bf.id) * 0.45) * bf.size;
                const cosA = Math.cos(bf.angle);
                const sinA = Math.sin(bf.angle);
                sparkles.push({
                  x: bf.x - cosA * trailBack - sinA * sideJitter,
                  y: bf.y - sinA * trailBack + cosA * sideJitter,
                  vx: -cosA * 8 + (Math.cos(timeSec + bf.id) * 5),
                  vy: -sinA * 8 + (Math.sin(timeSec + bf.id) * 5),
                  life: 0.95 + bf.depth * 0.45,
                  maxLife: 1.4,
                  atlasRow: bf.id % 2 === 0 ? 0 : 1,
                  glyphIdx: bf.id % 3 === 0 ? 7 : 9, // + or *
                });
                if (sparkles.length > 68) {
                  sparkles.splice(0, sparkles.length - 68);
                }
              }
            }
          }

          drawButterfly(bf, timeSec);
        }
      } else {
        const margin = 95;

        for (let i = 0; i < sharks.length; i++) {
          const shark = sharks[i];

          if (stepSimulation) {
            if (shark.bankAwayTimer > 0) {
              shark.bankAwayTimer -= dt;
              shark.angle += shark.bankSide * 0.022 * stepScale;
              shark.speed += (shark.baseSpeed * 1.25 - shark.speed) * 0.04 * stepScale;
            } else if (beacon) {
              const dx = beacon.x - shark.x;
              const dy = beacon.y - shark.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 62) {
                // Reached sonar ping -> bank gracefully away in a smooth predator arc
                shark.bankAwayTimer = 1.45;
                shark.bankSide = dx >= 0 ? 1 : -1;
              } else if (dist < 320) {
                const desired = Math.atan2(dy, dx);
                const diff = wrapAngleDiff(desired, shark.angle);
                shark.angle += Math.max(-0.055, Math.min(0.055, diff * 0.09)) * stepScale;
                shark.speed += (shark.baseSpeed * 1.5 - shark.speed) * 0.06 * stepScale;
              } else {
                const target =
                  shark.homeAngle + Math.sin(timeSec * shark.meanderFreq + shark.phase) * 0.34;
                shark.angle += wrapAngleDiff(target, shark.angle) * 0.022 * stepScale;
                shark.speed += (shark.baseSpeed - shark.speed) * 0.04 * stepScale;
              }
            } else {
              const target =
                shark.homeAngle + Math.sin(timeSec * shark.meanderFreq + shark.phase) * 0.34;
              shark.angle += wrapAngleDiff(target, shark.angle) * 0.022 * stepScale;
              shark.speed += (shark.baseSpeed - shark.speed) * 0.04 * stepScale;
            }

            // Gentle boid separation at matching depth
            let sepX = 0;
            let sepY = 0;
            const sepRadius = 110 * (0.45 + shark.depth * 0.55);
            for (let o = 0; o < sharks.length; o++) {
              if (o === i) continue;
              const other = sharks[o];
              if (Math.abs(other.depth - shark.depth) > 0.26) continue;
              const dx = shark.x - other.x;
              const dy = shark.y - other.y;
              const d2 = dx * dx + dy * dy;
              if (d2 > 1 && d2 < sepRadius * sepRadius) {
                const d = Math.sqrt(d2);
                const w = (sepRadius - d) / sepRadius;
                sepX += (dx / d) * w;
                sepY += (dy / d) * w;
              }
            }
            if (sepX !== 0 || sepY !== 0) {
              const away = Math.atan2(sepY, sepX);
              const sDiff = wrapAngleDiff(away, shark.angle);
              shark.angle += Math.max(-0.026, Math.min(0.026, sDiff * 0.05)) * stepScale;
            }

            // Subtle interior-ocean awareness so sharks never linger hugged along edges
            const edgePadX = width * 0.08;
            const edgePadY = height * 0.08;
            if (
              (shark.x > 0 && shark.x < edgePadX) ||
              (shark.x < width && shark.x > width - edgePadX) ||
              (shark.y > 0 && shark.y < edgePadY) ||
              (shark.y < height && shark.y > height - edgePadY)
            ) {
              const toCenter = Math.atan2(height * 0.5 - shark.y, width * 0.5 - shark.x);
              const cDiff = wrapAngleDiff(toCenter, shark.angle);
              shark.angle += Math.max(-0.014, Math.min(0.014, cDiff * 0.02)) * stepScale;
            }

            shark.x += Math.cos(shark.angle) * shark.speed * 1.18 * stepScale;
            shark.y += Math.sin(shark.angle) * shark.speed * 1.18 * stepScale;

            // Interior-aware seamless wrap shifting all 22 spine nodes together (zero edge clumping!)
            const laneSeed = ((shark.id * 0.6180339 + timeSec * 0.07) % 1 + 1) % 1;
            let shiftX = 0;
            let shiftY = 0;
            if (shark.x < -margin) {
              shiftX = width + margin * 2;
              shiftY = height * (0.16 + laneSeed * 0.68) - shark.y;
            } else if (shark.x > width + margin) {
              shiftX = -(width + margin * 2);
              shiftY = height * (0.16 + laneSeed * 0.68) - shark.y;
            } else if (shark.y < -margin) {
              shiftY = height + margin * 2;
              shiftX = width * (0.16 + laneSeed * 0.68) - shark.x;
            } else if (shark.y > height + margin) {
              shiftY = -(height + margin * 2);
              shiftX = width * (0.16 + laneSeed * 0.68) - shark.x;
            }
            if (shiftX !== 0 || shiftY !== 0) {
              shark.x += shiftX;
              shark.y += shiftY;
              for (let n = 0; n < SHARK_NODE_COUNT; n++) {
                shark.nodes[n].x += shiftX;
                shark.nodes[n].y += shiftY;
              }
            }

            // 22-node follow-the-leader predator spine: rigid forward torso -> sweeping caudal beat
            const segLen = 7.4 * shark.scale;
            const beatFreq = shark.variety === "whale_shark" ? 3.2 : 4.5;
            shark.nodes[0].x = shark.x;
            shark.nodes[0].y = shark.y;
            for (let n = 1; n < SHARK_NODE_COUNT; n++) {
              const prev = shark.nodes[n - 1];
              const cur = shark.nodes[n];
              const segAng = Math.atan2(cur.y - prev.y, cur.x - prev.x);
              const tNorm = n / (SHARK_NODE_COUNT - 1);
              const wag =
                n >= 6
                  ? Math.sin(timeSec * beatFreq + shark.phase - n * 0.36) * 0.042 * tNorm * tNorm
                  : 0;
              cur.x = prev.x + Math.cos(segAng + wag) * segLen;
              cur.y = prev.y + Math.sin(segAng + wag) * segLen;
            }
          }

          drawShark(shark, timeSec);
        }
      }
    };

    applyThemeRef.current = (nextTheme: TimeOfDayTheme) => {
      activePalette = THEME_PALETTES[nextTheme];
      glyphAtlas = buildGlyphAtlas(
        isButterflies ? activePalette.butterflyAtlasRows : activePalette.sharkAtlasRows,
      );
      rebuildGridCanvas(width, height);
      if (reducedMotion) {
        renderFrame(0, 0, false);
      }
    };

    const handleCanvasClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;

      if (isButterflies) {
        ripplesRef.current.push(
          { x: cx, y: cy, radius: 6, maxRadius: 82, alpha: 0.78, atlasRow: 4, speed: 54 },
          { x: cx, y: cy, radius: 2, maxRadius: 52, alpha: 0.7, atlasRow: 1, speed: 38 },
        );
        for (let g = 0; g < 10; g++) {
          const ang = (Math.PI * 2 * g) / 10 + Math.random() * 0.35;
          const spd = 22 + Math.random() * 40;
          sparklesRef.current.push({
            x: cx + Math.cos(ang) * 7,
            y: cy + Math.sin(ang) * 7,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1.25 + Math.random() * 0.75,
            maxLife: 2.0,
            atlasRow: g % 2 === 0 ? 0 : 1,
            glyphIdx: g % 3 === 0 ? 9 : g % 3 === 1 ? 7 : 10, // * + :
          });
        }
        if (sparklesRef.current.length > 68) {
          sparklesRef.current = sparklesRef.current.slice(-68);
        }
        beaconRef.current = { x: cx, y: cy, life: 2.8, maxLife: 2.8 };
      } else {
        ripplesRef.current.push(
          { x: cx, y: cy, radius: 6, maxRadius: 96, alpha: 0.82, atlasRow: 11, speed: 62 },
          { x: cx, y: cy, radius: 2, maxRadius: 62, alpha: 0.72, atlasRow: 12, speed: 42 },
        );
        beaconRef.current = { x: cx, y: cy, life: 4.2, maxLife: 4.2 };
      }

      if (ripplesRef.current.length > 12) {
        ripplesRef.current = ripplesRef.current.slice(-12);
      }

      if (reducedMotion) {
        renderFrame(0, 0, false);
      }
    };

    canvas.addEventListener("click", handleCanvasClick);

    const ro = new ResizeObserver(() => {
      syncSize();
      if (reducedMotion) {
        renderFrame(0, 0, false);
      }
    });
    ro.observe(container);

    // Immediate crisp initial frame (also used by reduced-motion mode)
    renderFrame(0, 0, false);

    if (reducedMotion) {
      return () => {
        applyThemeRef.current = null;
        ro.disconnect();
        canvas.removeEventListener("click", handleCanvasClick);
      };
    }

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
      applyThemeRef.current = null;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvas.removeEventListener("click", handleCanvasClick);
    };
  }, [mode, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="pc-auth-canvas"
      aria-hidden="true"
      data-testid={`ascii-auth-canvas-${mode}`}
    />
  );
}
