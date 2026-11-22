"use client";

import React, { useEffect, useRef } from "react";
import { useTimeTheme, type Rgb, type TimeOfDayTheme } from "@/lib/v2/time-theme";
import {
  UNDERWATER_CREATURE_ANIMS,
  type AnimatedTrueColorAsciiSprite,
  type UnderwaterCreatureKey,
} from "@/lib/v2/underwater-ascii-data";
import { useIsReducedMotion } from "./PostcardArt";

export type AsciiBackdropSpecies =
  | "frogs"
  | "dragonflies"
  | "cranes"
  | "jellyfish"
  | "turtles"
  | "mantas"
  | "dolphins";

const CELL = 7;
const LEVEL_GLYPHS = ".:=+*#%@W";

// 22 crisp monospace ASCII glyphs pre-rendered into 7x7px GPU sprite atlas:
// 0..5: @ # % W M 8 (dense internal dark mosaic texture)
// 6..11: x + = * : . (feathered flanks, wing lattice veins & dotted water ripples)
// 12..15: / \ ' , (delicate frog front finger & hind toe tick glyphs)
// 16: 0 (bold dark pupil glyph inside bright white protruding eye tiles)
// 17..21: ( ) ; - ~ (trailing translucent jellyfish tentacle glyphs)
const PROC_GLYPHS = "@#%WM8x+=*:./\\',0();-~";

// Reference palette rows (all registered in REFERENCE_VISUAL_PALETTE in scripts/palette.ts)
const PROC_ATLAS_ROW_COLORS: readonly string[] = [
  "#F8F8F5", // 0: White eye sclera / highlight / ripple dot
  "#76C850", // 1: Frog bright lime-moss dorsal highlight
  "#58A838", // 2: Frog mid olive-emerald body
  "#3B7A24", // 3: Frog deep moss-green mottled spots & legs
  "#265416", // 4: Frog dark forest contour shadow
  "#48F596", // 5: Dragonfly luminous neon-emerald thorax & tail ring highlight
  "#22C868", // 6: Dragonfly mid emerald-mint thorax & tail segment
  "#146838", // 7: Dragonfly deep forest tail ring segment
  "#D8F4EE", // 8: Dragonfly translucent wing lattice bright silver-mint
  "#88D8C8", // 9: Dragonfly translucent wing lattice soft mint
  "#E07868", // 10: Dragonfly warm coral-orange pterostigma wing-edge spot
  "rgba(8, 9, 12, 0.38)", // 11: Dark internal mosaic glyph ink
  "#090A0D", // 12: Crisp obsidian pupil ink inside white eye tiles
  "#FFFFFF", // 13: Crane pure luminous white plumage core
  "#DCE6F2", // 14: Crane cool silver-white wing midtone
  "#B4BCC8", // 15: Crane shaded silver feather & distant crane tone
  "#6D7482", // 16: Crane charcoal-slate primary wingtip & beak/leg accent
  "#E83E4C", // 17: Crane signature crimson-red crown pixel
  "#E848E8", // 18: Jellyfish core glow (bright magenta-fuchsia)
  "#C864E8", // 19: Jellyfish mid dome (luminous orchid-violet)
  "#9B42C8", // 20: Jellyfish outer bell (rich amethyst-purple)
  "#6E2898", // 21: Jellyfish deep margin / inner shadow (deep ultraviolet)
  "#E8D0F8", // 22: Jellyfish translucent rim highlight & glowing inner ribs
  "#B898D8", // 23: Jellyfish trailing wispy tentacles (soft silver-lavender)
] as const;

const RGB_FROG_LIME: Rgb = [118, 200, 80]; // #76C850
const RGB_FROG_OLIVE: Rgb = [88, 168, 56]; // #58A838
const RGB_FROG_MOSS: Rgb = [59, 122, 36]; // #3B7A24
const RGB_FROG_DARK: Rgb = [38, 84, 22]; // #265416

const RGB_DFLY_NEON: Rgb = [72, 245, 150]; // #48F596
const RGB_DFLY_MINT: Rgb = [34, 200, 104]; // #22C868
const RGB_DFLY_DEEP: Rgb = [20, 104, 56]; // #146838
const RGB_DFLY_WING_HI: Rgb = [216, 244, 238]; // #D8F4EE
const RGB_DFLY_WING_LO: Rgb = [136, 216, 200]; // #88D8C8
const RGB_DFLY_CORAL: Rgb = [224, 120, 104]; // #E07868
const RGB_EYE_WHITE: Rgb = [248, 248, 245]; // #F8F8F5

const RGB_CRANE_PURE: Rgb = [255, 255, 255]; // #FFFFFF
const RGB_CRANE_IVORY: Rgb = [248, 248, 245]; // #F8F8F5
const RGB_CRANE_SILVER: Rgb = [220, 230, 242]; // #DCE6F2
const RGB_CRANE_MIST: Rgb = [180, 188, 200]; // #B4BCC8
const RGB_CRANE_SLATE: Rgb = [109, 116, 130]; // #6D7482
const RGB_CRANE_CROWN: Rgb = [232, 62, 76]; // #E83E4C

const RGB_JELLY_CORE: Rgb = [232, 72, 232]; // #E848E8
const RGB_JELLY_MID: Rgb = [200, 100, 232]; // #C864E8
const RGB_JELLY_OUTER: Rgb = [155, 66, 200]; // #9B42C8
const RGB_JELLY_DEEP: Rgb = [110, 40, 152]; // #6E2898
const RGB_JELLY_RIM: Rgb = [232, 208, 248]; // #E8D0F8
const RGB_JELLY_TENTACLE: Rgb = [184, 152, 216]; // #B898D8

const DFLY_COURSE_ANGLE = -0.76; // Upper-right diagonal flight matching dfly-f074.png
const CRANE_COURSE_ANGLE = -0.82; // Upper-right soaring diagonal flight matching crane_04.png & crane_06.png
const JELLY_COURSE_ANGLE = -0.78; // Serene diagonal upper-right drift matching jelly-exact-4.png

interface ThemeBackdropPalette {
  readonly bg: string;
  readonly grid: string;
  readonly tintRgb: Rgb;
  readonly rippleHex: string;
}

const THEME_BACKDROP_PALETTES: Readonly<Record<TimeOfDayTheme, ThemeBackdropPalette>> = {
  morning: {
    bg: "#0D1D1E",
    grid: "#152C2E",
    tintRgb: [250, 216, 101], // #FAD865 warm morning sunrise gold
    rippleHex: "#FAD865",
  },
  afternoon: {
    bg: "#08182C",
    grid: "#102845",
    tintRgb: [124, 224, 255], // #7CE0FF sunlit cerulean cyan
    rippleHex: "#7CE0FF",
  },
  evening: {
    bg: "#140E24",
    grid: "#22183A",
    tintRgb: [255, 123, 194], // #FF7BC2 twilight sunset rose
    rippleHex: "#FF7BC2",
  },
  night: {
    bg: "#07111F",
    grid: "#102038",
    tintRgb: [154, 200, 248], // #9AC8F8 moonlit cobalt ice-blue
    rippleHex: "#9AC8F8",
  },
};

interface CachedFramePair {
  readonly right: HTMLCanvasElement;
  readonly left: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
}

interface BackdropCreature {
  id: number;
  kind: UnderwaterCreatureKey;
  depth: number;
  x: number;
  y: number;
  baseY: number;
  dir: 1 | -1;
  speed: number;
  scale: number;
  animFPS: number;
  animPhase: number;
  bobFreq: number;
  bobAmp: number;
  pitchAmp: number;
}

interface AsciiFrog {
  id: number;
  depth: number; // 0.40..1.00
  scale: number; // 0.62..1.18
  x: number;
  y: number;
  angle: number; // upward/diagonal heading (-Math.PI * 0.78 .. -Math.PI * 0.22)
  baseAngle: number;
  state: "rest" | "leap";
  restTimer: number;
  leapElapsed: number;
  leapDuration: number;
  phase: number;
  b1u: number;
  b1v: number;
  b2u: number;
  b2v: number;
  b3u: number;
  b3v: number;
}

interface AsciiDragonfly {
  id: number;
  depth: number; // 0.36..1.00
  scale: number; // 0.65..1.18
  x: number;
  y: number;
  angle: number;
  courseOffset: number;
  baseSpeed: number;
  dartBoost: number;
  dartFreq: number;
  phase: number;
}

interface AsciiCrane {
  id: number;
  depth: number; // 0.22..1.00 (3 depth parallax tiers)
  scale: number; // 0.56..1.26
  x: number;
  y: number;
  angle: number;
  courseOffset: number;
  baseSpeed: number;
  flapFreq: number;
  phase: number;
  scatterVx: number;
  scatterVy: number;
}

interface AsciiJellyfish {
  id: number;
  depth: number; // 0.36..1.00
  scale: number; // 0.58..1.25
  x: number;
  y: number;
  angle: number;
  courseOffset: number;
  baseSpeed: number;
  pulseFreq: number;
  phase: number;
  strandCount: number; // 4..6 trailing strands
  strandLen: number; // 10..18 grid cells
  scatterVx: number;
  scatterVy: number;
}

interface WaterRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  dottedPatch?: boolean;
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

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  const u = 1 - t;
  return [
    clamp255(a[0] * u + b[0] * t),
    clamp255(a[1] * u + b[1] * t),
    clamp255(a[2] * u + b[2] * t),
  ];
}

function blotch(u: number, v: number, cu: number, cv: number, ru: number, rv: number): number {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  return Math.exp(-(du * du + dv * dv));
}

function buildProceduralGlyphAtlas(): HTMLCanvasElement {
  const numGlyphs = PROC_GLYPHS.length;
  const numRows = PROC_ATLAS_ROW_COLORS.length;
  const c = document.createElement("canvas");
  c.width = numGlyphs * CELL;
  c.height = numRows * CELL;
  const g = c.getContext("2d");
  if (!g) return c;

  g.font = `700 ${CELL}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";

  for (let row = 0; row < numRows; row++) {
    g.fillStyle = PROC_ATLAS_ROW_COLORS[row];
    const cy = row * CELL + CELL * 0.55;
    for (let col = 0; col < numGlyphs; col++) {
      g.fillText(PROC_GLYPHS[col], col * CELL + CELL * 0.5, cy);
    }
  }
  return c;
}

function createFrogColony(count: number, width: number, height: number): AsciiFrog[] {
  const rand = mulberry32(20261121);
  const frogs: AsciiFrog[] = [];

  for (let id = 0; id < count; id++) {
    const uDepth = (id + 0.3 + rand() * 0.35) / Math.max(1, count);
    const depth = 0.4 + Math.pow(clamp01(uDepth), 1.15) * 0.6;
    const scale = (0.62 + depth * 0.56) * (0.92 + rand() * 0.16);

    // 2D R2 plastic-constant low-discrepancy spread across all 4 quadrants of the viewport
    const rx = (id * 0.7548776662466927 + 0.13 + (rand() - 0.5) * 0.06 + 1) % 1;
    const ry = (id * 0.5698402909980532 + 0.27 + (rand() - 0.5) * 0.06 + 1) % 1;
    const x = (0.05 + rx * 0.9) * width;
    const y = (0.07 + ry * 0.86) * height;

    // Upward/diagonal headings matching crop-f103.png & crop-f119.png (-0.78*PI .. -0.22*PI)
    const baseAngle = -Math.PI * (0.22 + rand() * 0.56);
    const leapDuration = 0.48 + (1 - depth) * 0.12;
    // Start 3 frogs mid-leap so initial frame & reduced-motion snapshots showcase long kicking hind legs
    const startLeaping = id % 5 === 1;

    frogs.push({
      id,
      depth,
      scale,
      x,
      y,
      angle: baseAngle,
      baseAngle,
      state: startLeaping ? "leap" : "rest",
      restTimer: 0.25 + ((id * 0.47 + rand() * 0.4) % 2.1),
      leapElapsed: startLeaping ? leapDuration * (0.38 + (id % 3) * 0.12) : 0,
      leapDuration,
      phase: rand() * Math.PI * 2,
      b1u: -0.25 + rand() * 0.45,
      b1v: (rand() - 0.5) * 0.7,
      b2u: 0.1 + rand() * 0.4,
      b2v: (rand() - 0.5) * 0.75,
      b3u: -0.55 + rand() * 0.35,
      b3v: (rand() - 0.5) * 0.65,
    });
  }

  frogs.sort((a, b) => a.depth - b.depth);
  return frogs;
}

function createDragonflySwarm(
  count: number,
  width: number,
  height: number,
): AsciiDragonfly[] {
  const rand = mulberry32(2026074);
  const swarm: AsciiDragonfly[] = [];

  for (let id = 0; id < count; id++) {
    const uDepth = (id + 0.3 + rand() * 0.35) / Math.max(1, count);
    const depth = 0.36 + Math.pow(clamp01(uDepth), 1.15) * 0.64;
    const scale = (0.65 + depth * 0.53) * (0.92 + rand() * 0.16);

    // 2D R2 plastic-constant low-discrepancy spread across all 4 quadrants of the viewport
    const rx = (id * 0.7548776662466927 + 0.19 + (rand() - 0.5) * 0.06 + 1) % 1;
    const ry = (id * 0.5698402909980532 + 0.31 + (rand() - 0.5) * 0.06 + 1) % 1;
    const x = (0.05 + rx * 0.9) * width;
    const y = (0.07 + ry * 0.86) * height;

    const courseOffset = (rand() - 0.5) * 0.34;
    const angle = DFLY_COURSE_ANGLE + courseOffset;
    const baseSpeed = (48 + depth * 64) * (0.88 + rand() * 0.24);

    swarm.push({
      id,
      depth,
      scale,
      x,
      y,
      angle,
      courseOffset,
      baseSpeed,
      dartBoost: 0,
      dartFreq: 1.35 + rand() * 0.9,
      phase: rand() * Math.PI * 2,
    });
  }

  swarm.sort((a, b) => a.depth - b.depth);
  return swarm;
}

function createCraneFlock(
  count: number,
  width: number,
  height: number,
): AsciiCrane[] {
  const rand = mulberry32(20261733);
  const flock: AsciiCrane[] = [];

  for (let id = 0; id < count; id++) {
    // 3 distinct depth parallax tiers: distant silver-mist, crisp mid-ground white, bold foreground white
    const tier = id % 3;
    const depth =
      tier === 0
        ? 0.24 + rand() * 0.18
        : tier === 1
          ? 0.52 + rand() * 0.2
          : 0.8 + rand() * 0.2;
    const scale =
      tier === 0
        ? 0.56 + rand() * 0.14
        : tier === 1
          ? 0.78 + rand() * 0.18
          : 1.02 + rand() * 0.24;

    // 2D R2 plastic-constant low-discrepancy spread across all 4 quadrants of the viewport
    const rx = (id * 0.7548776662466927 + 0.17 + (rand() - 0.5) * 0.06 + 1) % 1;
    const ry = (id * 0.5698402909980532 + 0.23 + (rand() - 0.5) * 0.06 + 1) % 1;
    const x = (0.04 + rx * 0.92) * width;
    const y = (0.06 + ry * 0.88) * height;

    const courseOffset = (rand() - 0.5) * 0.22;
    const angle = CRANE_COURSE_ANGLE + courseOffset;
    const baseSpeed = (28 + depth * 44) * (0.9 + rand() * 0.2);

    flock.push({
      id,
      depth,
      scale,
      x,
      y,
      angle,
      courseOffset,
      baseSpeed,
      flapFreq: 2.0 + rand() * 0.62,
      phase: rand() * Math.PI * 2,
      scatterVx: 0,
      scatterVy: 0,
    });
  }

  flock.sort((a, b) => a.depth - b.depth);
  return flock;
}

function createJellyfishSwarm(
  count: number,
  width: number,
  height: number,
): AsciiJellyfish[] {
  const rand = mulberry32(20261734);
  const swarm: AsciiJellyfish[] = [];

  for (let id = 0; id < count; id++) {
    const tier = id % 3;
    const depth =
      tier === 0
        ? 0.36 + rand() * 0.16
        : tier === 1
          ? 0.58 + rand() * 0.18
          : 0.8 + rand() * 0.2;
    const scale =
      tier === 0
        ? 0.58 + rand() * 0.16
        : tier === 1
          ? 0.8 + rand() * 0.2
          : 1.02 + rand() * 0.23;

    // 2D R2 plastic-constant low-discrepancy spread across all 4 quadrants of the viewport
    const rx = (id * 0.7548776662466927 + 0.21 + (rand() - 0.5) * 0.06 + 1) % 1;
    const ry = (id * 0.5698402909980532 + 0.15 + (rand() - 0.5) * 0.06 + 1) % 1;
    const x = (0.06 + rx * 0.88) * width;
    const y = (0.08 + ry * 0.84) * height;

    const courseOffset = (rand() - 0.5) * 0.24;
    const angle = JELLY_COURSE_ANGLE + courseOffset;
    const baseSpeed = (18 + depth * 28) * (0.88 + rand() * 0.24);

    swarm.push({
      id,
      depth,
      scale,
      x,
      y,
      angle,
      courseOffset,
      baseSpeed,
      pulseFreq: 1.65 + rand() * 0.65,
      phase: rand() * Math.PI * 2,
      strandCount: 4 + (id % 3),
      strandLen: 10 + Math.round((depth * 0.55 + rand() * 0.45) * 8),
      scatterVx: 0,
      scatterVy: 0,
    });
  }

  swarm.sort((a, b) => a.depth - b.depth);
  return swarm;
}

/**
 * Pre-renders all animation frames of a 3D-to-ASCII underwater creature into offscreen canvases
 * (used for "dolphins" on /about and fallback species).
 */
function buildCreatureFrameCache(
  sprite: AnimatedTrueColorAsciiSprite,
  theme: TimeOfDayTheme,
): CachedFramePair[] {
  const pal = THEME_BACKDROP_PALETTES[theme] ?? THEME_BACKDROP_PALETTES.night;
  const cellW = 3.2;
  const cellH = 5.0;
  const canvasW = Math.max(16, Math.round(sprite.cols * cellW));
  const canvasH = Math.max(16, Math.round(sprite.rows * cellH));

  const themedPalette: Rgb[] = sprite.palette.map((rgb) =>
    mixRgb(rgb, pal.tintRgb, 0.24),
  );

  return sprite.frames.map((frame) => {
    const rightCanvas = document.createElement("canvas");
    rightCanvas.width = canvasW;
    rightCanvas.height = canvasH;
    const g = rightCanvas.getContext("2d");

    if (g) {
      const fontPx = Math.max(4.5, Math.min(cellH * 1.08, cellW * 1.55));
      g.font = `700 ${fontPx.toFixed(1)}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
      g.textAlign = "center";
      g.textBaseline = "middle";

      for (let r = 0; r < sprite.rows; r++) {
        const rowStr = frame.grid[r] ?? "";
        const colorRow = frame.colorGrid[r] ?? "";
        const py = r * cellH;
        const cy = (r + 0.54) * cellH;

        for (let c = 0; c < sprite.cols; c++) {
          const ch = rowStr.charCodeAt(c);
          if (ch < 49 || ch > 57) continue;
          const level = ch - 49;
          const cIdx = colorRow.charCodeAt(c) - 97;
          const baseRgb =
            themedPalette[cIdx >= 0 && cIdx < themedPalette.length ? cIdx : 0] ??
            pal.tintRgb;
          const px = c * cellW;
          const cx = (c + 0.5) * cellW;

          if (level >= 4) {
            const tileAlpha = 0.62 + (level - 4) * 0.075;
            g.fillStyle = `rgba(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]},${tileAlpha.toFixed(2)})`;
            g.fillRect(px, py, cellW - 0.3, cellH - 0.3);

            const glyph = LEVEL_GLYPHS[level] ?? "@";
            const darkInk: Rgb = [
              clamp255(baseRgb[0] * 0.55),
              clamp255(baseRgb[1] * 0.55),
              clamp255(baseRgb[2] * 0.55),
            ];
            g.fillStyle = `rgba(${darkInk[0]},${darkInk[1]},${darkInk[2]},0.85)`;
            g.fillText(glyph, cx, cy);
          } else {
            const backAlpha = 0.14 + level * 0.06;
            g.fillStyle = `rgba(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]},${backAlpha.toFixed(2)})`;
            g.fillRect(px, py, cellW - 0.3, cellH - 0.3);

            const glyph = LEVEL_GLYPHS[level] ?? ":";
            const brightInk: Rgb = [
              clamp255(baseRgb[0] * 1.18 + 24),
              clamp255(baseRgb[1] * 1.18 + 24),
              clamp255(baseRgb[2] * 1.18 + 24),
            ];
            g.fillStyle = `rgba(${brightInk[0]},${brightInk[1]},${brightInk[2]},0.88)`;
            g.fillText(glyph, cx, cy);
          }
        }
      }
    }

    const leftCanvas = document.createElement("canvas");
    leftCanvas.width = canvasW;
    leftCanvas.height = canvasH;
    const lg = leftCanvas.getContext("2d");
    if (lg) {
      lg.translate(canvasW, 0);
      lg.scale(-1, 1);
      lg.drawImage(rightCanvas, 0, 0);
    }

    return {
      right: rightCanvas,
      left: leftCanvas,
      width: canvasW,
      height: canvasH,
    };
  });
}

function createCreatureSchool(
  species: AsciiBackdropSpecies,
  count: number | undefined,
  width: number,
  height: number,
): BackdropCreature[] {
  const seed =
    species === "turtles" ? 202611 : species === "mantas" ? 202622 : 202633;
  const rand = mulberry32(seed);
  const school: BackdropCreature[] = [];

  if (species === "turtles") {
    const total = count ?? 9;
    for (let i = 0; i < total; i++) {
      const depth = 0.45 + (i / Math.max(1, total - 1)) * 0.5;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const rx = (i * 0.61803398875 + 0.11) % 1;
      const ry = (i * 0.38196601125 + 0.16) % 1;
      school.push({
        id: i,
        kind: "turtle",
        depth,
        x: rx * width,
        y: (0.08 + ry * 0.84) * height,
        baseY: (0.08 + ry * 0.84) * height,
        dir,
        speed: (18 + depth * 26) * (0.85 + rand() * 0.3),
        scale: (0.48 + depth * 0.44) * (0.9 + rand() * 0.2),
        animFPS: 4.2 + depth * 1.8,
        animPhase: rand() * 12,
        bobFreq: 0.55 + rand() * 0.45,
        bobAmp: 10 + depth * 14,
        pitchAmp: 0.04,
      });
    }
  } else if (species === "mantas") {
    const total = count ?? 8;
    for (let i = 0; i < total; i++) {
      const depth = 0.45 + (i / Math.max(1, total - 1)) * 0.5;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const rx = (i * 0.61803398875 + 0.19) % 1;
      const ry = (i * 0.38196601125 + 0.23) % 1;
      school.push({
        id: i,
        kind: "manta",
        depth,
        x: rx * width,
        y: (0.08 + ry * 0.84) * height,
        baseY: (0.08 + ry * 0.84) * height,
        dir,
        speed: (22 + depth * 32) * (0.86 + rand() * 0.28),
        scale: (0.46 + depth * 0.46) * (0.9 + rand() * 0.2),
        animFPS: 4.6 + depth * 2.0,
        animPhase: rand() * 12,
        bobFreq: 0.48 + rand() * 0.38,
        bobAmp: 14 + depth * 16,
        pitchAmp: 0.05,
      });
    }
  } else {
    const dolphinCount = count ?? 7;
    for (let i = 0; i < dolphinCount; i++) {
      const depth = 0.48 + (i / Math.max(1, dolphinCount - 1)) * 0.47;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const rx = (i * 0.61803398875 + 0.14) % 1;
      const ry = (i * 0.38196601125 + 0.18) % 1;
      school.push({
        id: i,
        kind: "dolphin",
        depth,
        x: rx * width,
        y: (0.1 + ry * 0.78) * height,
        baseY: (0.1 + ry * 0.78) * height,
        dir,
        speed: (30 + depth * 38) * (0.88 + rand() * 0.26),
        scale: (0.46 + depth * 0.44) * (0.9 + rand() * 0.2),
        animFPS: 5.8 + depth * 2.4,
        animPhase: rand() * 12,
        bobFreq: 0.75 + rand() * 0.45,
        bobAmp: 16 + depth * 18,
        pitchAmp: 0.07,
      });
    }

    const jellyCount = 5;
    for (let j = 0; j < jellyCount; j++) {
      const depth = 0.45 + (j / Math.max(1, jellyCount - 1)) * 0.44;
      const rx = ((j + 3) * 0.61803398875 + 0.27) % 1;
      const ry = ((j + 2) * 0.38196601125 + 0.12) % 1;
      school.push({
        id: dolphinCount + j,
        kind: "jellyfish",
        depth,
        x: rx * width,
        y: (0.12 + ry * 0.76) * height,
        baseY: (0.12 + ry * 0.76) * height,
        dir: j % 2 === 0 ? 1 : -1,
        speed: 6 + depth * 8,
        scale: 0.36 + depth * 0.32,
        animFPS: 2.0,
        animPhase: rand() * 10,
        bobFreq: 0.9 + rand() * 0.4,
        bobAmp: 18 + depth * 12,
        pitchAmp: 0.02,
      });
    }
  }

  school.sort((a, b) => a.depth - b.depth);
  return school;
}

export function AsciiCreatureBackdropCanvas({
  species,
  count,
  theme,
}: {
  species: AsciiBackdropSpecies;
  count?: number;
  theme?: TimeOfDayTheme;
}) {
  const reducedMotion = useIsReducedMotion();
  const globalTheme = useTimeTheme();
  const activeTheme = theme ?? globalTheme;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ripplesRef = useRef<WaterRipple[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const pal = THEME_BACKDROP_PALETTES[activeTheme] ?? THEME_BACKDROP_PALETTES.night;

    // Pre-rendered static 7px theme-tinted grid
    const gridCanvas = document.createElement("canvas");
    const gridCtx = gridCanvas.getContext("2d", { alpha: false });
    if (!gridCtx) return;

    const glyphAtlas =
      species === "frogs" ||
      species === "dragonflies" ||
      species === "cranes" ||
      species === "jellyfish"
        ? buildProceduralGlyphAtlas()
        : null;

    // Pre-render underwater creature frame caches only when needed
    const frameCaches: Partial<Record<UnderwaterCreatureKey, CachedFramePair[]>> = {};
    if (species === "turtles") {
      frameCaches.turtle = buildCreatureFrameCache(
        UNDERWATER_CREATURE_ANIMS.turtle,
        activeTheme,
      );
    } else if (species === "mantas") {
      frameCaches.manta = buildCreatureFrameCache(
        UNDERWATER_CREATURE_ANIMS.manta,
        activeTheme,
      );
    } else if (species === "dolphins") {
      frameCaches.dolphin = buildCreatureFrameCache(
        UNDERWATER_CREATURE_ANIMS.dolphin,
        activeTheme,
      );
      frameCaches.jellyfish = buildCreatureFrameCache(
        UNDERWATER_CREATURE_ANIMS.jellyfish,
        activeTheme,
      );
    }

    let width = 0;
    let height = 0;

    const rebuildGrid = (w: number, h: number) => {
      gridCanvas.width = w;
      gridCanvas.height = h;
      gridCtx.fillStyle = pal.bg;
      gridCtx.fillRect(0, 0, w, h);
      gridCtx.strokeStyle = pal.grid;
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

    const resize = () => {
      width = Math.max(1, window.innerWidth);
      height = Math.max(1, window.innerHeight);
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      rebuildGrid(width, height);
    };
    resize();

    const frogs =
      species === "frogs" ? createFrogColony(count ?? 15, width, height) : [];
    const dragonflies =
      species === "dragonflies"
        ? createDragonflySwarm(count ?? 14, width, height)
        : [];
    const cranes =
      species === "cranes" ? createCraneFlock(count ?? 15, width, height) : [];
    const jellyfishes =
      species === "jellyfish"
        ? createJellyfishSwarm(count ?? 12, width, height)
        : [];
    const creatures =
      species === "frogs" ||
      species === "dragonflies" ||
      species === "cranes" ||
      species === "jellyfish"
        ? []
        : createCreatureSchool(species, count, width, height);

    if (species === "frogs" && ripplesRef.current.length === 0) {
      // Seed 2 subtle dotted grid ripples matching crop-f103.png & crop-f119.png
      ripplesRef.current.push(
        {
          x: width * 0.78,
          y: height * 0.42,
          radius: 28,
          maxRadius: 56,
          alpha: 0.62,
          dottedPatch: true,
        },
        {
          x: width * 0.24,
          y: height * 0.68,
          radius: 18,
          maxRadius: 48,
          alpha: 0.54,
          dottedPatch: true,
        },
      );
    }

    const onWindowClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.closest(
          "button, a, input, label, textarea, select, [data-pond-ui='true']",
        )
      ) {
        return;
      }

      ripplesRef.current.push({
        x: e.clientX,
        y: e.clientY,
        radius: 6,
        maxRadius: species === "frogs" ? 56 : 72,
        alpha: 0.72,
        dottedPatch: species === "frogs",
      });

      // Click-to-scatter interaction for Frogs (turn away & leap immediately!)
      if (species === "frogs") {
        for (let i = 0; i < frogs.length; i++) {
          const f = frogs[i];
          const dx = f.x - e.clientX;
          const dy = f.y - e.clientY;
          const dist = Math.hypot(dx, dy);
          if (dist < 260) {
            f.angle = Math.atan2(dy, dx);
            f.state = "leap";
            f.leapElapsed = 0;
            f.leapDuration = 0.46 + (1 - f.depth) * 0.1;
            ripplesRef.current.push({
              x: f.x,
              y: f.y,
              radius: 5,
              maxRadius: Math.round(46 * f.scale),
              alpha: 0.58,
              dottedPatch: true,
            });
          }
        }
      } else if (species === "dragonflies") {
        for (let i = 0; i < dragonflies.length; i++) {
          const d = dragonflies[i];
          const dist = Math.hypot(d.x - e.clientX, d.y - e.clientY);
          if (dist < 260) {
            d.dartBoost = 1.6;
          }
        }
      } else if (species === "cranes") {
        for (let i = 0; i < cranes.length; i++) {
          const c = cranes[i];
          const dx = c.x - e.clientX;
          const dy = c.y - e.clientY;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5 && dist < 290) {
            const impulse = ((290 - dist) / 290) * (120 + c.depth * 95);
            c.scatterVx += (dx / dist) * impulse;
            c.scatterVy += (dy / dist) * impulse;
          }
        }
      } else if (species === "jellyfish") {
        for (let i = 0; i < jellyfishes.length; i++) {
          const j = jellyfishes[i];
          const dx = j.x - e.clientX;
          const dy = j.y - e.clientY;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.5 && dist < 280) {
            const impulse = ((280 - dist) / 280) * (95 + j.depth * 75);
            j.scatterVx += (dx / dist) * impulse;
            j.scatterVy += (dy / dist) * impulse;
          }
        }
      }
    };
    window.addEventListener("click", onWindowClick);

    const onWindowPointerMove = (e: PointerEvent) => {
      if ((species !== "cranes" && species !== "jellyfish") || reducedMotion) return;
      if (species === "cranes") {
        for (let i = 0; i < cranes.length; i++) {
          const c = cranes[i];
          const dx = c.x - e.clientX;
          const dy = c.y - e.clientY;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 150) {
            const push = ((150 - dist) / 150) * 14;
            c.scatterVx += (dx / dist) * push;
            c.scatterVy += (dy / dist) * push;
          }
        }
      } else {
        for (let i = 0; i < jellyfishes.length; i++) {
          const j = jellyfishes[i];
          const dx = j.x - e.clientX;
          const dy = j.y - e.clientY;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 150) {
            const push = ((150 - dist) / 150) * 11;
            j.scatterVx += (dx / dist) * push;
            j.scatterVy += (dy / dist) * push;
          }
        }
      }
    };
    window.addEventListener("pointermove", onWindowPointerMove, { passive: true });

    // Reusable cell occupancy map per creature to prevent cell overdraw
    const cellStamp = new Map<number, number>();
    let frameStamp = 1;

    const stampMosaicOrAsciiCell = (
      gx: number,
      gy: number,
      rgb: Rgb,
      atlasRow: number,
      intensity: number,
      depth: number,
      translucentOnly: boolean,
      customGlyphIdx?: number,
    ) => {
      if (!glyphAtlas) return;
      const px = gx * CELL;
      const py = gy * CELL;
      if (px < -CELL || py < -CELL || px > width + CELL || py > height + CELL) return;

      const key = (gy + 64) * 4096 + (gx + 64);
      if (cellStamp.get(key) === frameStamp) return;
      cellStamp.set(key, frameStamp);

      const depthBright = 0.34 + 0.66 * Math.pow(depth, 1.05);
      const eff = clamp01(intensity * depthBright);

      if (!translucentOnly && eff > 0.48) {
        // Mode 1: Saturated 7px mosaic tile + subtle dark internal ASCII glyph (@ # % W M 8)
        const shade = 0.74 + 0.32 * ((eff - 0.48) / 0.52);
        const r = clamp255(rgb[0] * shade);
        const g = clamp255(rgb[1] * shade);
        const b = clamp255(rgb[2] * shade);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

        const gIdx =
          customGlyphIdx !== undefined
            ? customGlyphIdx
            : Math.min(5, Math.floor((1 - (eff - 0.48) / 0.52) * 6));
        ctx.drawImage(
          glyphAtlas,
          gIdx * CELL,
          11 * CELL,
          CELL,
          CELL,
          px,
          py,
          CELL,
          CELL,
        );
      } else {
        // Mode 2: Feathered contour / gossamer dragonfly wing lattice / toe tick
        const backAlpha = clamp01(eff * (translucentOnly ? 0.16 : 0.32));
        if (backAlpha > 0.03) {
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${backAlpha.toFixed(2)})`;
          ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
        }
        const gIdx =
          customGlyphIdx !== undefined
            ? customGlyphIdx
            : 6 + Math.min(5, Math.floor(clamp01(1 - eff / 0.65) * 6));
        const charAlpha = clamp01(0.32 + eff * 1.15);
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

    const stampProtrudingEyeCell = (gx: number, gy: number, depth: number) => {
      if (!glyphAtlas) return;
      const px = gx * CELL;
      const py = gy * CELL;
      if (px < -CELL || py < -CELL || px > width + CELL || py > height + CELL) return;

      const key = (gy + 64) * 4096 + (gx + 64);
      cellStamp.set(key, frameStamp);

      const shade = 0.8 + 0.2 * depth;
      const r = clamp255(RGB_EYE_WHITE[0] * shade);
      const g = clamp255(RGB_EYE_WHITE[1] * shade);
      const b = clamp255(RGB_EYE_WHITE[2] * shade);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

      // Bold dark '0' pupil glyph (col 16, row 12 #090A0D) centered inside the white sclera tile
      ctx.drawImage(
        glyphAtlas,
        16 * CELL,
        12 * CELL,
        CELL,
        CELL,
        px,
        py,
        CELL,
        CELL,
      );
    };

    const drawFrog = (frog: AsciiFrog, timeSec: number) => {
      frameStamp++;
      if (frameStamp > 1_000_000) {
        cellStamp.clear();
        frameStamp = 1;
      }

      const p =
        frog.state === "leap"
          ? clamp01(frog.leapElapsed / Math.max(0.05, frog.leapDuration))
          : 0;
      const extension = frog.state === "leap" ? Math.sin(p * Math.PI) : 0;
      const breath =
        frog.state === "rest"
          ? 1 + 0.04 * Math.sin(timeSec * 4.5 + frog.phase)
          : 1;

      const fx = Math.cos(frog.angle);
      const fy = Math.sin(frog.angle);
      const rx = -fy;
      const ry = fx;

      const radiusLong =
        3.6 * CELL * frog.scale * (1 + 0.28 * extension);
      const radiusWide =
        3.3 * CELL * frog.scale * (1 - 0.12 * extension) * breath;

      // 1. Stamp 2 bright white protruding eyes FIRST into occupancy map so torso never overwrites them
      const eyeForward = 0.64 * radiusLong;
      const eyeSpread = Math.max(CELL * 0.85, 0.56 * radiusWide);
      const leftEyeX = frog.x + fx * eyeForward - rx * eyeSpread;
      const leftEyeY = frog.y + fy * eyeForward - ry * eyeSpread;
      const rightEyeX = frog.x + fx * eyeForward + rx * eyeSpread;
      const rightEyeY = frog.y + fy * eyeForward + ry * eyeSpread;

      const eye1Gx = Math.floor(leftEyeX / CELL);
      const eye1Gy = Math.floor(leftEyeY / CELL);
      let eye2Gx = Math.floor(rightEyeX / CELL);
      let eye2Gy = Math.floor(rightEyeY / CELL);
      if (eye2Gx === eye1Gx && eye2Gy === eye1Gy) {
        eye2Gx += Math.round(rx) || 1;
        eye2Gy += Math.round(ry) || 0;
      }
      stampProtrudingEyeCell(eye1Gx, eye1Gy, frog.depth);
      stampProtrudingEyeCell(eye2Gx, eye2Gy, frog.depth);

      // 2. Plump oval/pear-shaped torso with mottled moss-green dorsal spots
      const maxR = Math.ceil(Math.max(radiusLong, radiusWide) / CELL) + 2;
      const cGx = Math.floor(frog.x / CELL);
      const cGy = Math.floor(frog.y / CELL);

      for (let gy = cGy - maxR; gy <= cGy + maxR; gy++) {
        for (let gx = cGx - maxR; gx <= cGx + maxR; gx++) {
          const cx = (gx + 0.5) * CELL - frog.x;
          const cy = (gy + 0.5) * CELL - frog.y;
          const uRaw = cx * fx + cy * fy;
          const vRaw = cx * rx + cy * ry;

          const u = uRaw / radiusLong;
          const v = vRaw / radiusWide;
          // Pear-shaped frog contour: broad rounded belly, gentle taper toward snout
          const pearShape = 1.0 - 0.12 * u + 0.08 * (1 - u * u);
          const vNorm = v / Math.max(0.65, pearShape);
          const dist2 = u * u + vNorm * vNorm;
          if (dist2 > 1.0) continue;

          const dome = Math.sqrt(Math.max(0.1, 1 - dist2 * 0.85));
          const spot = Math.max(
            blotch(u, v, frog.b1u, frog.b1v, 0.34, 0.38),
            blotch(u, v, frog.b2u, frog.b2v, 0.32, 0.36),
            blotch(u, v, frog.b3u, frog.b3v, 0.3, 0.34),
          );

          let rgb: Rgb = RGB_FROG_OLIVE;
          let row = 2;
          if (dist2 > 0.82) {
            rgb = RGB_FROG_DARK;
            row = 4;
          } else if (spot > 0.52 || dist2 > 0.64) {
            rgb = RGB_FROG_MOSS;
            row = 3;
          } else if (dist2 < 0.38 && spot < 0.36 && u > -0.35) {
            rgb = RGB_FROG_LIME;
            row = 1;
          }

          const intensity = clamp01(0.42 + dome * 0.62);
          stampMosaicOrAsciiCell(
            gx,
            gy,
            rgb,
            row,
            intensity,
            frog.depth,
            dist2 > 0.84,
          );
        }
      }

      // 3. Hind Legs:
      //    - When resting (extension <= 0.15): folded thighs tucked tightly along rear flanks
      //    - When leaping (extension > 0.15): 2 long muscular hind legs kicking straight back (10-13 cells!)
      if (extension <= 0.15) {
        for (const side of [-1, 1] as const) {
          const foldSteps = Math.max(3, Math.ceil(2.6 * frog.scale));
          for (let s = 0; s <= foldSteps; s++) {
            const frac = s / foldSteps;
            const uPos = (-0.75 + frac * 0.55) * radiusLong;
            const vPos = side * (0.96 + Math.sin(frac * Math.PI) * 0.18) * radiusWide;
            const lx = frog.x + fx * uPos + rx * vPos;
            const ly = frog.y + fy * uPos + ry * vPos;
            const gx = Math.floor(lx / CELL);
            const gy = Math.floor(ly / CELL);
            stampMosaicOrAsciiCell(
              gx,
              gy,
              RGB_FROG_MOSS,
              3,
              0.78,
              frog.depth,
              false,
            );
          }
          // Tiny ASCII hind toe ticks at rear flank corner
          const toeX =
            frog.x - fx * (0.82 * radiusLong) + rx * (side * 1.16 * radiusWide);
          const toeY =
            frog.y - fy * (0.82 * radiusLong) + ry * (side * 1.16 * radiusWide);
          stampMosaicOrAsciiCell(
            Math.floor(toeX / CELL),
            Math.floor(toeY / CELL),
            RGB_FROG_LIME,
            1,
            0.42,
            frog.depth,
            true,
            side === -1 ? 12 : 13, // '/' or '\'
          );
        }
      } else {
        // 2 long extended hind legs kicking straight back in parallel / slight V (matching crop-f103.png & crop-f119.png!)
        const legLen = (3.0 + 10.5 * extension) * CELL * frog.scale;
        const legSteps = Math.max(6, Math.ceil(legLen / (CELL * 0.52)));

        for (const side of [-1, 1] as const) {
          const hipU = -0.74 * radiusLong;
          const hipV = side * 0.62 * radiusWide;

          for (let s = 0; s <= legSteps; s++) {
            const frac = s / legSteps;
            const uPos = hipU - frac * legLen;
            // Slight knee bow outward at mid-leg, tapering straight behind
            const kneeBow =
              side * (Math.sin(frac * Math.PI) * 0.45 + frac * 0.25) * CELL * frog.scale;
            const vPos = hipV + kneeBow;

            const lx = frog.x + fx * uPos + rx * vPos;
            const ly = frog.y + fy * uPos + ry * vPos;
            const gx = Math.floor(lx / CELL);
            const gy = Math.floor(ly / CELL);

            if (frac >= 0.86) {
              // Webbed toe tips at trailing ends in bright lime-white (#76C850 / #F8F8F5)
              const isTip = frac > 0.93;
              stampMosaicOrAsciiCell(
                gx,
                gy,
                isTip ? RGB_EYE_WHITE : RGB_FROG_LIME,
                isTip ? 0 : 1,
                0.76,
                frog.depth,
                true,
                isTip ? 14 : 7, // "'" or "+"
              );
            } else {
              // Muscular green thigh & calf mosaic cells
              const isThigh = frac < 0.46;
              stampMosaicOrAsciiCell(
                gx,
                gy,
                isThigh ? RGB_FROG_OLIVE : RGB_FROG_MOSS,
                isThigh ? 2 : 3,
                0.86 - frac * 0.18,
                frog.depth,
                false,
              );
              // Second thickness cell on upper thigh for authentic muscular frog leg silhouette
              if (isThigh && frog.scale >= 0.72) {
                const innerX = lx - rx * (side * CELL * 0.65);
                const innerY = ly - ry * (side * CELL * 0.65);
                stampMosaicOrAsciiCell(
                  Math.floor(innerX / CELL),
                  Math.floor(innerY / CELL),
                  RGB_FROG_MOSS,
                  3,
                  0.78,
                  frog.depth,
                  false,
                );
              }
            }
          }
        }
      }

      // 4. Two short front hands reaching forward with delicate ASCII finger ticks (/ \ ' ,)
      for (const side of [-1, 1] as const) {
        const handU = (0.86 + 0.26 * extension) * radiusLong;
        const handV = side * 0.84 * radiusWide;
        const hx = frog.x + fx * handU + rx * handV;
        const hy = frog.y + fy * handU + ry * handV;
        stampMosaicOrAsciiCell(
          Math.floor(hx / CELL),
          Math.floor(hy / CELL),
          RGB_FROG_OLIVE,
          2,
          0.74,
          frog.depth,
          false,
        );

        const fingerU = handU + CELL * 0.95;
        const fingerV = handV + side * CELL * 0.35;
        const fgx = Math.floor((frog.x + fx * fingerU + rx * fingerV) / CELL);
        const fgy = Math.floor((frog.y + fy * fingerU + ry * fingerV) / CELL);
        stampMosaicOrAsciiCell(
          fgx,
          fgy,
          RGB_FROG_LIME,
          1,
          0.52,
          frog.depth,
          true,
          side === -1 ? 12 : 13, // '/' or '\'
        );
      }
    };

    const drawDragonfly = (dfly: AsciiDragonfly, timeSec: number) => {
      frameStamp++;
      if (frameStamp > 1_000_000) {
        cellStamp.clear();
        frameStamp = 1;
      }

      const fx = Math.cos(dfly.angle);
      const fy = Math.sin(dfly.angle);
      const rx = -fy;
      const ry = fx;
      const effScale = Math.max(0.76, dfly.scale);

      // 1. Twin bright white compound eyes at the front tip of the head (#F8F8F5 + dark '0' pupil)
      const headDist = 1.95 * CELL * effScale;
      const eyeOffset = CELL * 0.58;
      const e1x = dfly.x + fx * headDist - rx * eyeOffset;
      const e1y = dfly.y + fy * headDist - ry * eyeOffset;
      const e2x = dfly.x + fx * headDist + rx * eyeOffset;
      const e2y = dfly.y + fy * headDist + ry * eyeOffset;

      const e1Gx = Math.floor(e1x / CELL);
      const e1Gy = Math.floor(e1y / CELL);
      let e2Gx = Math.floor(e2x / CELL);
      let e2Gy = Math.floor(e2y / CELL);
      if (e2Gx === e1Gx && e2Gy === e1Gy) {
        e2Gx += Math.round(rx) || 1;
        e2Gy += Math.round(ry) || 0;
      }
      stampProtrudingEyeCell(e1Gx, e1Gy, dfly.depth);
      stampProtrudingEyeCell(e2Gx, e2Gy, dfly.depth);

      // 2. Muscular Neon-Emerald Thorax centered at (dfly.x, dfly.y) (3x3 cells at scale 1.0)
      const thoraxLong = 1.55 * CELL * effScale;
      const thoraxWide = 1.28 * CELL * effScale;
      const tMaxR = Math.ceil(thoraxLong / CELL) + 1;
      const cGx = Math.floor(dfly.x / CELL);
      const cGy = Math.floor(dfly.y / CELL);

      for (let gy = cGy - tMaxR; gy <= cGy + tMaxR; gy++) {
        for (let gx = cGx - tMaxR; gx <= cGx + tMaxR; gx++) {
          const cx = (gx + 0.5) * CELL - dfly.x;
          const cy = (gy + 0.5) * CELL - dfly.y;
          const u = (cx * fx + cy * fy) / thoraxLong;
          const v = (cx * rx + cy * ry) / thoraxWide;
          const d2 = u * u + v * v;
          if (d2 > 1.0) continue;

          const isCore = d2 < 0.55;
          stampMosaicOrAsciiCell(
            gx,
            gy,
            isCore ? RGB_DFLY_NEON : RGB_DFLY_MINT,
            isCore ? 5 : 6,
            isCore ? 0.96 : 0.82,
            dfly.depth,
            false,
          );
        }
      }

      // 3. Long Slender Segmented Bamboo Tail / Abdomen (12 cells straight behind thorax along -angle)
      const tailCount = 12;
      const segStep = 0.95 * CELL * Math.max(0.76, dfly.scale * 0.92);
      for (let seg = 1; seg <= tailCount; seg++) {
        const tx = dfly.x - fx * (thoraxLong * 0.75 + seg * segStep);
        const ty = dfly.y - fy * (thoraxLong * 0.75 + seg * segStep);
        const gx = Math.floor(tx / CELL);
        const gy = Math.floor(ty / CELL);

        const isBrightRing = seg % 2 === 0;
        const taper = 1 - (seg / (tailCount + 2)) * 0.28;
        if (isBrightRing) {
          // Bright neon-emerald mosaic segment (#48F596)
          stampMosaicOrAsciiCell(
            gx,
            gy,
            RGB_DFLY_NEON,
            5,
            0.94 * taper,
            dfly.depth,
            false,
          );
        } else {
          // Alternating mid/deep emerald ring segment (#22C868 / #146838)
          const isTip = seg >= tailCount - 1;
          stampMosaicOrAsciiCell(
            gx,
            gy,
            isTip ? RGB_DFLY_DEEP : RGB_DFLY_MINT,
            isTip ? 7 : 6,
            (isTip ? 0.54 : 0.78) * taper,
            dfly.depth,
            isTip,
          );
        }
      }

      // 4. 4 Long Perpendicular Translucent ASCII-Lattice Wings (2 Forewings + 2 Hindwings)
      const flutterAngle = Math.sin(timeSec * 28 + dfly.phase) * 0.13;
      const wingConfigs = [
        {
          isFore: true,
          rootOffset: 0.35 * CELL * effScale,
          baseSweep: Math.PI * 0.44 + flutterAngle,
          length: 9.5 * CELL * dfly.scale,
          width: 2.1 * CELL * dfly.scale,
        },
        {
          isFore: false,
          rootOffset: -0.65 * CELL * effScale,
          baseSweep: Math.PI * 0.57 - flutterAngle * 0.85,
          length: 8.5 * CELL * dfly.scale,
          width: 2.3 * CELL * dfly.scale,
        },
      ] as const;

      for (let wIdx = 0; wIdx < wingConfigs.length; wIdx++) {
        const wc = wingConfigs[wIdx];
        const uSteps = Math.max(6, Math.ceil(wc.length / (CELL * 0.58)));

        for (const side of [-1, 1] as const) {
          const wAng = dfly.angle + side * wc.baseSweep;
          const wxDir = Math.cos(wAng);
          const wyDir = Math.sin(wAng);
          const wnX = -wyDir * side;
          const wnY = wxDir * side;

          const rootX =
            dfly.x + fx * wc.rootOffset + rx * (side * 0.75 * CELL * effScale);
          const rootY =
            dfly.y + fy * wc.rootOffset + ry * (side * 0.75 * CELL * effScale);

          for (let s = 1; s <= uSteps; s++) {
            const fracLen = s / uSteps;
            const chordProfile = Math.sin(Math.pow(fracLen, 0.75) * Math.PI);
            const halfW = wc.width * 0.5 * chordProfile;
            const vSteps = Math.max(1, Math.ceil(halfW / (CELL * 0.6)));

            for (let vIdx = -vSteps; vIdx <= vSteps; vIdx++) {
              const vFrac = vSteps > 0 ? vIdx / vSteps : 0;
              const pxWorld =
                rootX + wxDir * (fracLen * wc.length) + wnX * (vFrac * halfW);
              const pyWorld =
                rootY + wyDir * (fracLen * wc.length) + wnY * (vFrac * halfW);
              const gx = Math.floor(pxWorld / CELL);
              const gy = Math.floor(pyWorld / CELL);

              // Warm coral-orange pterostigma wing-edge accent spot on outer forewing (matching dfly-f074.png!)
              const isPterostigma =
                wc.isFore &&
                fracLen >= 0.72 &&
                fracLen <= 0.86 &&
                vFrac >= -0.35 &&
                vFrac <= 0.45;

              if (isPterostigma) {
                stampMosaicOrAsciiCell(
                  gx,
                  gy,
                  RGB_DFLY_CORAL,
                  10,
                  0.78,
                  dfly.depth,
                  true,
                  7, // '+'
                );
              } else {
                // Mode 2 translucent ASCII lattice glyphs ONLY (x + = * : . in #D8F4EE & #88D8C8)
                const isLeadingVein = vFrac <= 0;
                const latticeGlyph =
                  6 + ((s + Math.abs(vIdx) + dfly.id) % 6); // x + = * : .
                const wingIntensity =
                  (0.46 + 0.34 * chordProfile) * (isLeadingVein ? 1.0 : 0.85);
                stampMosaicOrAsciiCell(
                  gx,
                  gy,
                  isLeadingVein ? RGB_DFLY_WING_HI : RGB_DFLY_WING_LO,
                  isLeadingVein ? 8 : 9,
                  wingIntensity,
                  dfly.depth,
                  true,
                  latticeGlyph,
                );
              }
            }
          }
        }
      }
    };

    const drawCrane = (crane: AsciiCrane, timeSec: number) => {
      frameStamp++;
      if (frameStamp > 1_000_000) {
        cellStamp.clear();
        frameStamp = 1;
      }

      const fx = Math.cos(crane.angle);
      const fy = Math.sin(crane.angle);
      const rx = -fy;
      const ry = fx;
      const s = crane.scale;

      // Distant tier uses soft silver-mist palette; mid/near tiers shine pure luminous white
      const isDistant = crane.depth < 0.45;
      const coreRgb = isDistant ? RGB_CRANE_SILVER : RGB_CRANE_PURE;
      const coreRow = isDistant ? 14 : 13;
      const midRgb = isDistant ? RGB_CRANE_MIST : RGB_CRANE_IVORY;
      const midRow = isDistant ? 15 : 0;
      const shadeRgb = isDistant ? RGB_CRANE_SLATE : RGB_CRANE_SILVER;
      const shadeRow = isDistant ? 16 : 14;

      // Majestic slow flap-and-glide wave (long serene glide plateau + smooth wingstroke)
      const cycle = timeSec * crane.flapFreq + crane.phase;
      const glideWave = Math.sin(cycle) * 0.8 + Math.sin(cycle * 2) * 0.14;
      const openFactor = clamp01(0.5 + 0.5 * glideWave);
      const wingSpanFactor = 0.6 + 0.4 * openFactor;
      const wingSweep = 0.24 - 0.34 * openFactor;

      // 1. Stamp signature crimson-red crane crown pixel FIRST so neck/head never overwrites it
      const neckLen = (4.8 + 1.4 * Math.min(1.15, s)) * CELL * s;
      const crownDist = neckLen;
      const crownGx = Math.floor((crane.x + fx * crownDist) / CELL);
      const crownGy = Math.floor((crane.y + fy * crownDist) / CELL);
      stampMosaicOrAsciiCell(
        crownGx,
        crownGy,
        RGB_CRANE_CROWN,
        17,
        0.98,
        Math.max(0.68, crane.depth),
        false,
        1,
      );

      // Delicate pointed beak extending 1..2 cells straight ahead of the red crown
      const beak1Gx = Math.floor((crane.x + fx * (crownDist + CELL * 1.05)) / CELL);
      const beak1Gy = Math.floor((crane.y + fy * (crownDist + CELL * 1.05)) / CELL);
      stampMosaicOrAsciiCell(
        beak1Gx,
        beak1Gy,
        RGB_CRANE_SLATE,
        16,
        0.58,
        Math.max(0.58, crane.depth),
        true,
        10, // ':'
      );
      if (s >= 0.82) {
        const beak2Gx = Math.floor((crane.x + fx * (crownDist + CELL * 2.0)) / CELL);
        const beak2Gy = Math.floor((crane.y + fy * (crownDist + CELL * 2.0)) / CELL);
        stampMosaicOrAsciiCell(
          beak2Gx,
          beak2Gy,
          RGB_CRANE_MIST,
          15,
          0.38,
          crane.depth,
          true,
          11, // '.'
        );
      }

      // 2. Compact Pure-White Mosaic Torso (tapered oval ~3-4 cells long x 2 cells wide)
      const torsoLong = 2.15 * CELL * s;
      const torsoWide = 1.25 * CELL * s;
      const tMaxR = Math.ceil(torsoLong / CELL) + 1;
      const cGx = Math.floor(crane.x / CELL);
      const cGy = Math.floor(crane.y / CELL);

      for (let gy = cGy - tMaxR; gy <= cGy + tMaxR; gy++) {
        for (let gx = cGx - tMaxR; gx <= cGx + tMaxR; gx++) {
          const cx = (gx + 0.5) * CELL - crane.x;
          const cy = (gy + 0.5) * CELL - crane.y;
          const u = (cx * fx + cy * fy) / torsoLong;
          const v = (cx * rx + cy * ry) / torsoWide;
          const d2 = u * u + v * v;
          if (d2 > 1.0) continue;

          const isCore = d2 < 0.58;
          stampMosaicOrAsciiCell(
            gx,
            gy,
            isCore ? coreRgb : midRgb,
            isCore ? coreRow : midRow,
            isCore ? 0.98 : 0.84,
            crane.depth,
            false,
          );
        }
      }

      // 3. Long Slender Outstretched Neck (1-cell delicate white/silver spine from chest to red crown)
      const neckStart = torsoLong * 0.78;
      const neckSpan = Math.max(CELL * 2, crownDist - neckStart - CELL * 0.55);
      const neckSteps = Math.max(4, Math.ceil(neckSpan / (CELL * 0.72)));
      for (let k = 1; k <= neckSteps; k++) {
        const frac = k / (neckSteps + 1);
        const dist = neckStart + frac * neckSpan;
        const ngx = Math.floor((crane.x + fx * dist) / CELL);
        const ngy = Math.floor((crane.y + fy * dist) / CELL);
        // Alternating crisp ivory/silver mosaic & airy feathered ASCII neck cells (matching crane_04 & crane_06)
        const isSolid = k <= 2 || k % 2 === 1;
        stampMosaicOrAsciiCell(
          ngx,
          ngy,
          isSolid ? midRgb : shadeRgb,
          isSolid ? midRow : shadeRow,
          isSolid ? 0.78 : 0.46,
          crane.depth,
          !isSolid,
          isSolid ? undefined : 7 + (k % 4), // '+' '=' '*' ':'
        );
      }

      // 4. Slender Trailing Tail Fan & Tucked Legs (3-4 cells behind torso along -angle)
      const tailLen = 3.8 * CELL * s;
      const tailSteps = Math.max(4, Math.ceil(tailLen / (CELL * 0.72)));
      for (let k = 1; k <= tailSteps; k++) {
        const frac = k / tailSteps;
        const dist = torsoLong * 0.72 + frac * tailLen;
        const tgx = Math.floor((crane.x - fx * dist) / CELL);
        const tgy = Math.floor((crane.y - fy * dist) / CELL);
        const isBaseFan = frac < 0.4;
        const isTip = frac > 0.78;
        stampMosaicOrAsciiCell(
          tgx,
          tgy,
          isBaseFan ? midRgb : isTip ? RGB_CRANE_SLATE : RGB_CRANE_MIST,
          isBaseFan ? midRow : isTip ? 16 : 15,
          isBaseFan ? 0.84 : isTip ? 0.44 : 0.62,
          crane.depth,
          frac >= 0.45,
          isBaseFan ? undefined : isTip ? 11 : 8, // '=' or '.'
        );
      }

      // 5. Broad Sweeping Graceful X-Shaped White Wings (flapping & gliding)
      const wingLength = 7.2 * CELL * s * wingSpanFactor;
      const wingMaxChord = 2.45 * CELL * s;
      const uSteps = Math.max(6, Math.ceil(wingLength / (CELL * 0.56)));

      for (const side of [-1, 1] as const) {
        const wAng = crane.angle + side * (Math.PI * 0.5 + wingSweep);
        const wxDir = Math.cos(wAng);
        const wyDir = Math.sin(wAng);
        // Trailing normal pointing backward relative to wing leading edge
        const trailX = -fx;
        const trailY = -fy;

        const rootX = crane.x + fx * (0.28 * CELL * s) + rx * (side * 0.75 * CELL * s);
        const rootY = crane.y + fy * (0.28 * CELL * s) + ry * (side * 0.75 * CELL * s);

        for (let step = 1; step <= uSteps; step++) {
          const fracLen = step / uSteps;
          // Graceful tapered crane wing chord: fuller inner shoulder, sweeping primary tip
          const chordEnv =
            Math.pow(1 - fracLen * 0.72, 0.78) *
            Math.sin(Math.pow(fracLen, 0.48) * Math.PI * 0.92 + 0.14);
          const chord = Math.max(CELL * 0.75, wingMaxChord * chordEnv);
          const vSteps = Math.max(1, Math.ceil(chord / (CELL * 0.62)));

          // Subtle natural backward curve of outer primary feathers
          const camberBack = Math.pow(fracLen, 1.8) * 1.15 * CELL * s;

          for (let vIdx = 0; vIdx <= vSteps; vIdx++) {
            const vFrac = vSteps > 0 ? vIdx / vSteps : 0; // 0 = leading edge, 1 = trailing edge
            const pxWorld =
              rootX + wxDir * (fracLen * wingLength) + trailX * (vFrac * chord + camberBack);
            const pyWorld =
              rootY + wyDir * (fracLen * wingLength) + trailY * (vFrac * chord + camberBack);
            const gx = Math.floor(pxWorld / CELL);
            const gy = Math.floor(pyWorld / CELL);

            const isPrimaryTip = fracLen > 0.82;
            const isTrailingEdge = vFrac > 0.68;

            if (isPrimaryTip) {
              // Charcoal-slate primary feather tips (classic tancho crane wingtip accent)
              const isOuterFeathered = fracLen > 0.91;
              stampMosaicOrAsciiCell(
                gx,
                gy,
                isOuterFeathered ? RGB_CRANE_SLATE : RGB_CRANE_MIST,
                isOuterFeathered ? 16 : 15,
                isOuterFeathered ? 0.56 : 0.76,
                crane.depth,
                isOuterFeathered,
                isOuterFeathered ? 6 + ((step + crane.id) % 4) : undefined,
              );
            } else if (isTrailingEdge) {
              // Cool silver feathered trailing edge with delicate ASCII glyphs (x + = * : .)
              const featherGlyph = 6 + ((step + vIdx + crane.id) % 6);
              stampMosaicOrAsciiCell(
                gx,
                gy,
                shadeRgb,
                shadeRow,
                0.62 - fracLen * 0.14,
                crane.depth,
                vFrac > 0.82,
                vFrac > 0.82 ? featherGlyph : undefined,
              );
            } else {
              // Pure luminous white core & leading edge mosaic tiles
              const isLeading = vFrac < 0.35 && fracLen < 0.7;
              stampMosaicOrAsciiCell(
                gx,
                gy,
                isLeading ? coreRgb : midRgb,
                isLeading ? coreRow : midRow,
                isLeading ? 0.98 : 0.88 - fracLen * 0.12,
                crane.depth,
                false,
              );
            }
          }
        }
      }
    };

    const drawJellyfish = (j: AsciiJellyfish, timeSec: number) => {
      if (!glyphAtlas) return;
      frameStamp++;
      if (frameStamp > 1_000_000) {
        cellStamp.clear();
        frameStamp = 1;
      }

      const fx = Math.cos(j.angle);
      const fy = Math.sin(j.angle);
      const rx = -fy;
      const ry = fx;

      // Rhythmic bell contraction (narrow & elongated on surge) & expansion on glide
      const bellPulse = Math.sin(timeSec * j.pulseFreq + j.phase);
      const widthScale = 1 + 0.14 * bellPulse;
      const heightScale = 1 - 0.11 * bellPulse;

      const bellRadiusW = 4.6 * CELL * j.scale * widthScale;
      const bellHeight = 4.2 * CELL * j.scale * heightScale;
      const maxR = Math.ceil(Math.max(bellRadiusW, bellHeight) / CELL) + 2;
      const cGx = Math.floor(j.x / CELL);
      const cGy = Math.floor(j.y / CELL);
      const themeBlend = 0.12 * (1 - j.depth);

      // 1. Luminous Magenta-Violet Pixel-ASCII Dome Bell
      for (let gy = cGy - maxR; gy <= cGy + maxR; gy++) {
        for (let gx = cGx - maxR; gx <= cGx + maxR; gx++) {
          const cx = (gx + 0.5) * CELL - j.x;
          const cy = (gy + 0.5) * CELL - j.y;
          const u = (cx * fx + cy * fy) / bellHeight;
          const v = (cx * rx + cy * ry) / bellRadiusW;

          const bottomU = -0.34 + 0.065 * Math.cos(v * Math.PI * 3.0);
          const skirtW =
            1.0 +
            0.07 * Math.sin((-Math.min(0, u) / 0.38) * Math.PI * 0.5) -
            0.05 * bellPulse;

          let d2 = 0;
          if (u >= 0) {
            d2 = u * u + v * v;
            if (d2 > 1.0) continue;
          } else {
            if (u < bottomU || Math.abs(v) > skirtW) continue;
            d2 =
              Math.pow(Math.abs(v) / skirtW, 2) * 0.72 +
              Math.pow(-u / 0.36, 2) * 0.28;
          }

          const coreDist = Math.hypot((u - 0.24) * 1.15, v * 1.32);
          const ribWave = Math.abs(Math.cos(v * Math.PI * 2.5));
          const isRim =
            (u >= 0 && d2 > 0.78) ||
            (u < 0 && (u < bottomU + 0.13 || Math.abs(v) > skirtW * 0.85));
          const isDeepCavity = u < -0.06 && Math.abs(v) < 0.56;

          let rgb: Rgb;
          let row: number;
          let intensity: number;
          let translucentOnly: boolean;
          let glyphIdx: number;

          if (isRim) {
            rgb = RGB_JELLY_RIM;
            row = 22;
            intensity = 0.74 + 0.18 * (1 - Math.abs(v));
            translucentOnly = true;
            glyphIdx = 7 + (Math.abs(gx + gy + j.id) % 4); // '+' '=' '*' ':'
          } else if (coreDist < 0.42) {
            rgb = RGB_JELLY_CORE;
            row = 18;
            intensity = 0.96 - coreDist * 0.18;
            translucentOnly = false;
            glyphIdx = Math.min(4, Math.floor(coreDist * 9)); // '@' '#' '%' 'W' 'M'
          } else if (ribWave > 0.86 && u > -0.16 && d2 < 0.76) {
            rgb = RGB_JELLY_RIM;
            row = 22;
            intensity = 0.86;
            translucentOnly = false;
            glyphIdx = 2; // '%'
          } else if (isDeepCavity) {
            rgb = RGB_JELLY_DEEP;
            row = 21;
            intensity = 0.62;
            translucentOnly = false;
            glyphIdx = 4; // 'M'
          } else if (d2 < 0.6) {
            rgb = RGB_JELLY_MID;
            row = 19;
            intensity = 0.84 - d2 * 0.2;
            translucentOnly = false;
            glyphIdx = 1 + (Math.abs(gx + gy) % 4); // '#' '%' 'W' 'M'
          } else {
            rgb = RGB_JELLY_OUTER;
            row = 20;
            intensity = 0.72 - (d2 - 0.6) * 0.34;
            translucentOnly = false;
            glyphIdx = 2 + (Math.abs(gx + gy) % 3); // '%' 'W' 'M'
          }

          stampMosaicOrAsciiCell(
            gx,
            gy,
            mixRgb(rgb, pal.tintRgb, themeBlend),
            row,
            intensity,
            j.depth,
            translucentOnly,
            glyphIdx,
          );
        }
      }

      // 2. Trailing Wavy Translucent ASCII Tentacles (4..6 strands, 10..18 grid cells)
      const depthFade = 0.48 + 0.52 * j.depth;
      const stepSize = CELL * Math.max(0.78, j.scale * 0.9);
      const anchorU = -0.24 * bellHeight;
      const tentacleGlyphs = [17, 18, 10, 19, 20, 21, 11, 8, 9] as const; // ( ) : ; - ~ . = *

      for (let sIdx = 0; sIdx < j.strandCount; sIdx++) {
        const vAnchor =
          j.strandCount > 1
            ? -0.68 + (sIdx / (j.strandCount - 1)) * 1.36
            : 0;
        const isInnerArm = Math.abs(vAnchor) < 0.35;
        const anchorV = vAnchor * bellRadiusW * 0.82;
        const startX = j.x + fx * anchorU + rx * anchorV;
        const startY = j.y + fy * anchorU + ry * anchorV;

        for (let step = 1; step <= j.strandLen; step++) {
          const frac = (step - 1) / Math.max(1, j.strandLen - 1);
          const wave = Math.sin(timeSec * 2.8 - step * 0.45 + sIdx + j.phase);
          const swayAmp = (0.38 + 1.05 * frac) * CELL * j.scale;
          const splay = vAnchor * frac * 0.85 * CELL * j.scale;
          const stepDist = step * stepSize;

          const tx = startX - fx * stepDist + rx * (wave * swayAmp + splay);
          const ty = startY - fy * stepDist + ry * (wave * swayAmp + splay);
          const gx = Math.floor(tx / CELL);
          const gy = Math.floor(ty / CELL);
          const px = gx * CELL;
          const py = gy * CELL;
          if (px < -CELL || py < -CELL || px > width + CELL || py > height + CELL) {
            continue;
          }

          const key = (gy + 64) * 4096 + (gx + 64);
          if (cellStamp.get(key) === frameStamp) continue;
          cellStamp.set(key, frameStamp);

          // Opacity smoothly tapers from 0.78 near the bell rim down to 0.15 at tips
          const baseAlpha = 0.78 - frac * 0.63;
          const cellAlpha = clamp01(baseAlpha * depthFade);
          const usePaleRim =
            (isInnerArm && frac < 0.45) || (step + sIdx) % 3 === 0;
          const row = usePaleRim ? 22 : 23; // #E8D0F8 or #B898D8
          const tileRgb = usePaleRim ? RGB_JELLY_RIM : RGB_JELLY_TENTACLE;

          if (frac < 0.48) {
            ctx.fillStyle = `rgba(${tileRgb[0]},${tileRgb[1]},${tileRgb[2]},${(cellAlpha * 0.18).toFixed(2)})`;
            ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
          }

          let gIdx: number;
          if (frac < 0.28) {
            gIdx = isInnerArm ? (wave >= 0 ? 8 : 9) : wave >= 0 ? 18 : 17; // '=' '*' ')' '('
          } else if (frac < 0.72) {
            const pick = (step + sIdx + j.id) % 5;
            gIdx = pick === 0 ? 21 : pick === 1 ? 19 : pick === 2 ? 10 : wave >= 0 ? 18 : 17; // '~' ';' ':' ')' '('
          } else {
            gIdx = tentacleGlyphs[(step + sIdx + 4) % 4 + 3] ?? 11; // '-' '~' '.' ':'
          }

          ctx.globalAlpha = cellAlpha;
          ctx.drawImage(
            glyphAtlas,
            gIdx * CELL,
            row * CELL,
            CELL,
            CELL,
            px,
            py,
            CELL,
            CELL,
          );
          ctx.globalAlpha = 1;
        }
      }
    };

    const renderFrame = (timeSec: number, dt: number, stepSimulation: boolean) => {
      if (width <= 0 || height <= 0) return;

      // 1. Blit pre-rendered 7px theme-matched grid
      ctx.drawImage(gridCanvas, 0, 0);

      // 2. Render expanding water ripples snapped to 7px grid cells
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        if (stepSimulation) {
          rip.radius += dt * 44;
          rip.alpha -= dt * 0.56;
        }
        if (rip.alpha <= 0.02 || rip.radius > rip.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }

        if (rip.dottedPatch && glyphAtlas) {
          // Circular 7px-grid-snapped dotted ASCII ripple patch matching crop-f103.png & crop-f119.png
          const rCells = Math.ceil(rip.radius / CELL);
          const cGx = Math.floor(rip.x / CELL);
          const cGy = Math.floor(rip.y / CELL);
          for (let gy = cGy - rCells; gy <= cGy + rCells; gy++) {
            for (let gx = cGx - rCells; gx <= cGx + rCells; gx++) {
              const dx = (gx + 0.5) * CELL - rip.x;
              const dy = (gy + 0.5) * CELL - rip.y;
              const dist = Math.hypot(dx, dy);
              if (dist > rip.radius) continue;
              const edgeBand = dist > rip.radius - CELL * 2.2;
              const innerGridDot = (gx + gy) % 2 === 0;
              if (!edgeBand && !innerGridDot) continue;

              const falloff = edgeBand
                ? 0.95
                : 0.45 * (1 - dist / Math.max(1, rip.radius));
              ctx.globalAlpha = clamp01(rip.alpha * falloff);
              const gIdx = edgeBand ? 10 : 11; // ':' or '.'
              const row = edgeBand ? 0 : 1; // #F8F8F5 or #76C850
              ctx.drawImage(
                glyphAtlas,
                gIdx * CELL,
                row * CELL,
                CELL,
                CELL,
                gx * CELL,
                gy * CELL,
                CELL,
                CELL,
              );
            }
          }
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = pal.rippleHex;
          ctx.globalAlpha = Math.max(0, Math.min(1, rip.alpha * 0.55));
          const steps = 16;
          for (let s = 0; s < steps; s++) {
            const a = (Math.PI * 2 * s) / steps;
            const gx = Math.floor((rip.x + Math.cos(a) * rip.radius) / CELL) * CELL;
            const gy = Math.floor((rip.y + Math.sin(a) * rip.radius) / CELL) * CELL;
            ctx.fillRect(gx + 2, gy + 2, 3, 3);
          }
          ctx.globalAlpha = 1;
        }
      }

      // 3A. Step & draw Pixel-ASCII Frogs (/office & /office/[agent])
      if (species === "frogs") {
        const margin = 84;
        for (let i = 0; i < frogs.length; i++) {
          const frog = frogs[i];
          if (stepSimulation) {
            if (frog.state === "rest") {
              frog.restTimer -= dt;
              if (frog.restTimer <= 0) {
                frog.state = "leap";
                frog.leapElapsed = 0;
                frog.leapDuration = 0.48 + (1 - frog.depth) * 0.12;
                // Subtle diagonal heading variation on takeoff
                frog.angle =
                  frog.baseAngle +
                  Math.sin(timeSec * 1.3 + frog.id * 1.7) * 0.22;
                // Spawn takeoff dotted ASCII grid ripple
                ripples.push({
                  x: frog.x,
                  y: frog.y,
                  radius: 8,
                  maxRadius: Math.round(48 * frog.scale),
                  alpha: 0.62,
                  dottedPatch: true,
                });
              }
            } else {
              frog.leapElapsed += dt;
              const p = clamp01(frog.leapElapsed / frog.leapDuration);
              const speed =
                (175 + frog.depth * 115) * Math.sin(p * Math.PI);
              frog.x += Math.cos(frog.angle) * speed * dt;
              frog.y += Math.sin(frog.angle) * speed * dt;

              if (frog.x < -margin) frog.x += width + margin * 2;
              else if (frog.x > width + margin) frog.x -= width + margin * 2;
              if (frog.y < -margin) frog.y += height + margin * 2;
              else if (frog.y > height + margin) frog.y -= height + margin * 2;

              if (p >= 1) {
                frog.state = "rest";
                frog.restTimer = 1.15 + ((frog.id * 0.41 + timeSec * 0.3) % 1.35);
                // Spawn landing dotted ASCII grid ripple
                ripples.push({
                  x: frog.x,
                  y: frog.y,
                  radius: 8,
                  maxRadius: Math.round(48 * frog.scale),
                  alpha: 0.64,
                  dottedPatch: true,
                });
              }
            }
          }
          drawFrog(frog, timeSec);
        }
        ctx.globalAlpha = 1;
        return;
      }

      // 3B. Step & draw Pixel-ASCII Dragonflies (/plans & /plans/[id])
      if (species === "dragonflies") {
        const margin = 96;
        for (let i = 0; i < dragonflies.length; i++) {
          const dfly = dragonflies[i];
          if (stepSimulation) {
            if (dfly.dartBoost > 0) {
              dfly.dartBoost = Math.max(0, dfly.dartBoost - dt * 1.8);
            }
            // Agile dart-and-hover dragonfly flight modulation
            const dartWave =
              0.35 +
              0.65 * Math.pow(0.5 + 0.5 * Math.sin(timeSec * dfly.dartFreq + dfly.phase), 1.6);
            const speed = dfly.baseSpeed * (dartWave + dfly.dartBoost);
            const weave =
              Math.sin(timeSec * 2.1 + dfly.phase) * 0.08;
            dfly.angle = DFLY_COURSE_ANGLE + dfly.courseOffset + weave;

            dfly.x += Math.cos(dfly.angle) * speed * dt;
            dfly.y += Math.sin(dfly.angle) * speed * dt;

            if (dfly.x < -margin) dfly.x += width + margin * 2;
            else if (dfly.x > width + margin) dfly.x -= width + margin * 2;
            if (dfly.y < -margin) dfly.y += height + margin * 2;
            else if (dfly.y > height + margin) dfly.y -= height + margin * 2;
          }
          drawDragonfly(dfly, timeSec);
        }
        ctx.globalAlpha = 1;
        return;
      }

      // 3B-2. Step & draw White Pixel-ASCII Cranes (empty /plans backdrop)
      if (species === "cranes") {
        const margin = 128;
        for (let i = 0; i < cranes.length; i++) {
          const crane = cranes[i];
          if (stepSimulation) {
            // Smooth exponential decay on pointer-scatter impulse
            const decay = Math.exp(-dt * 2.8);
            crane.scatterVx *= decay;
            crane.scatterVy *= decay;

            // Gentle thermal soaring bank & speed glide
            const thermalWave = Math.sin(timeSec * 0.85 + crane.phase) * 0.065;
            crane.angle = CRANE_COURSE_ANGLE + crane.courseOffset + thermalWave;
            const glideSpeed =
              crane.baseSpeed * (0.86 + 0.18 * Math.sin(timeSec * crane.flapFreq * 0.5 + crane.phase));

            crane.x += (Math.cos(crane.angle) * glideSpeed + crane.scatterVx) * dt;
            crane.y += (Math.sin(crane.angle) * glideSpeed + crane.scatterVy) * dt;

            if (crane.x < -margin) crane.x += width + margin * 2;
            else if (crane.x > width + margin) crane.x -= width + margin * 2;
            if (crane.y < -margin) crane.y += height + margin * 2;
            else if (crane.y > height + margin) crane.y -= height + margin * 2;
          }
          drawCrane(crane, timeSec);
        }
        ctx.globalAlpha = 1;
        return;
      }

      // 3B-3. Step & draw Luminous Magenta-Violet Pixel-ASCII Jellyfish swarm
      if (species === "jellyfish") {
        const margin = 148;
        for (let i = 0; i < jellyfishes.length; i++) {
          const j = jellyfishes[i];
          if (stepSimulation) {
            const decay = Math.exp(-dt * 2.6);
            j.scatterVx *= decay;
            j.scatterVy *= decay;

            const bellPulse = Math.sin(timeSec * j.pulseFreq + j.phase);
            const surge =
              0.55 +
              0.68 * Math.pow(clamp01(0.5 - 0.5 * bellPulse), 1.35);
            const weave = Math.sin(timeSec * 0.72 + j.phase) * 0.06;
            j.angle = JELLY_COURSE_ANGLE + j.courseOffset + weave;

            j.x += (Math.cos(j.angle) * j.baseSpeed * surge + j.scatterVx) * dt;
            j.y += (Math.sin(j.angle) * j.baseSpeed * surge + j.scatterVy) * dt;

            if (j.x < -margin) j.x += width + margin * 2;
            else if (j.x > width + margin) j.x -= width + margin * 2;
            if (j.y < -margin) j.y += height + margin * 2;
            else if (j.y > height + margin) j.y -= height + margin * 2;
          }
          drawJellyfish(j, timeSec);
        }
        ctx.globalAlpha = 1;
        return;
      }

      // 3C. Step & draw depth-sorted animated ASCII underwater creatures (dolphins / fallback)
      for (let i = 0; i < creatures.length; i++) {
        const c = creatures[i];
        const frames = frameCaches[c.kind];
        if (!frames || frames.length === 0) continue;

        if (stepSimulation) {
          c.x += c.dir * c.speed * dt;
          c.y =
            c.baseY +
            Math.sin(timeSec * c.bobFreq + c.animPhase) * c.bobAmp;
        }

        const frameIdx =
          Math.floor(timeSec * c.animFPS + c.animPhase) % frames.length;
        const pair = frames[Math.abs(frameIdx) % frames.length];
        if (!pair) continue;

        const pulseScale =
          c.kind === "jellyfish"
            ? 1 + Math.sin(timeSec * 2.2 + c.animPhase) * 0.08
            : 1;
        const drawW = pair.width * c.scale * pulseScale;
        const drawH =
          pair.height * c.scale * (c.kind === "jellyfish" ? 2 - pulseScale : 1);

        const margin = Math.max(drawW, 180);
        if (stepSimulation) {
          if (c.dir === 1 && c.x - drawW * 0.5 > width + margin) {
            c.x = -margin;
          } else if (c.dir === -1 && c.x + drawW * 0.5 < -margin) {
            c.x = width + margin;
          }
        }

        const depthAlpha = 0.34 + c.depth * 0.56;
        ctx.globalAlpha = Math.max(0.2, Math.min(0.92, depthAlpha));
        const img = c.dir === 1 ? pair.right : pair.left;
        const snapX = Math.round((c.x - drawW * 0.5) / CELL) * CELL;
        const snapY = Math.round((c.y - drawH * 0.5) / CELL) * CELL;
        ctx.drawImage(img, snapX, snapY, drawW, drawH);
      }
      ctx.globalAlpha = 1;
    };

    const onResize = () => {
      resize();
      if (reducedMotion) {
        renderFrame(0, 0, false);
      }
    };
    window.addEventListener("resize", onResize);

    renderFrame(0, 0, false);

    if (reducedMotion) {
      return () => {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("click", onWindowClick);
        window.removeEventListener("pointermove", onWindowPointerMove);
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
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("click", onWindowClick);
      window.removeEventListener("pointermove", onWindowPointerMove);
    };
  }, [species, count, activeTheme, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      className="pc-ascii-pond-canvas"
      aria-hidden="true"
      data-testid={`ascii-backdrop-${species}`}
      data-time-theme={activeTheme}
    />
  );
}
