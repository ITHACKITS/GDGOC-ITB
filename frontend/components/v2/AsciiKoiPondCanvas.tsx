"use client";

import React, { useEffect, useRef } from "react";
import { useTimeTheme, type TimeOfDayTheme } from "@/lib/v2/time-theme";
import { useIsReducedMotion } from "./PostcardArt";

type AsciiKoiPattern = "kohaku" | "sanke" | "showa" | "ogon" | "chagoi";
type Rgb = readonly [number, number, number];

interface SpineNode {
  x: number;
  y: number;
}

interface AsciiKoi {
  id: number;
  pattern: AsciiKoiPattern;
  depth: number; // 0.33..1.00 (small dim deep koi -> large luminous surface koi)
  x: number;
  y: number;
  angle: number;
  courseOffset: number;
  speed: number;
  baseSpeed: number;
  scale: number;
  phase: number;
  meanderFreq: number;
  nodes: SpineNode[];
  spotSeed: number;
  b1u: number;
  b1v: number;
  b2u: number;
  b2v: number;
  b3u: number;
  b3v: number;
}

interface FoodPellet {
  x: number;
  y: number;
  pulse: number;
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const PATTERNS: readonly AsciiKoiPattern[] = [
  "kohaku",
  "sanke",
  "showa",
  "ogon",
  "chagoi",
] as const;

const CELL = 7;
const NODE_COUNT = 20;
const COURSE_ANGLE = -0.74; // ~42deg cohesive diagonal pond flow
const FOOD_RANGE = 280;

// 12 crisp monospace ASCII glyphs pre-rendered into 7x7px GPU sprite atlas
const ASCII_GLYPHS = "@#%WM8x+=*:.";

// 20-node koi anatomical half-width profile (px at scale = 1.0):
// sleek rounded head -> broad shoulders -> smooth taper -> 1-cell tail waist -> flared forked tail
const WIDTH_PROFILE: readonly number[] = [
  5.2, 10.6, 14.4, 16.8, 17.5, 16.5, 14.8, 13.0, 11.2, 9.5,
  8.0, 6.6, 5.3, 4.2, 3.4, 3.0, 3.6, 6.6, 10.4, 13.8,
] as const;

// 5 authentic koi varieties + translucent fin/accent hues (all registered in scripts/palette.ts)
const THEME_GRID_PALETTES: Readonly<
  Record<TimeOfDayTheme, { bg: string; grid: string }>
> = {
  morning: { bg: "#0D1D1E", grid: "#152C2E" },
  afternoon: { bg: "#08182C", grid: "#102845" },
  evening: { bg: "#140E24", grid: "#22183A" },
  night: { bg: "#07111F", grid: "#102038" },
};
const C_PELLET = "#FFE169";

const RGB_WHITE: Rgb = [248, 248, 245]; // #F8F8F5
const RGB_VERMILION: Rgb = [240, 74, 28]; // #F04A1C
const RGB_CRIMSON: Rgb = [232, 62, 24]; // #E83E18
const RGB_SUMI: Rgb = [38, 44, 58]; // sumi charcoal body
const RGB_GOLD_HI: Rgb = [255, 216, 74]; // #FFD84A
const RGB_GOLD_LO: Rgb = [229, 148, 18]; // #E59412
const RGB_BRONZE_HI: Rgb = [224, 138, 69]; // #E08A45
const RGB_BRONZE_LO: Rgb = [154, 75, 32]; // #9A4B20
const RGB_FIN_SILVER: Rgb = [168, 178, 196]; // #A8B2C4
const RGB_FIN_GOLD: Rgb = [246, 216, 132]; // #F6D884

// Atlas tint rows (0..10): 0 white, 1 vermilion, 2 crimson, 3 sumi, 4 goldHi, 5 goldLo,
// 6 bronzeHi, 7 bronzeLo, 8 silverFin, 9 goldFin, 10 subtle dark inner mosaic glyph
const ATLAS_ROW_COLORS: readonly string[] = [
  "#F8F8F5",
  "#F04A1C",
  "#E83E18",
  "#4A5264",
  "#FFD84A",
  "#E59412",
  "#E08A45",
  "#9A4B20",
  "#A8B2C4",
  "#F6D884",
  "rgba(8, 9, 12, 0.34)",
] as const;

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

/** Pre-renders the 12x11 tinted 7x7px monospace ASCII glyph sprite atlas (84x77px). */
function buildKoiGlyphAtlas(): HTMLCanvasElement {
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

function createKoiSchool(count: number, width: number, height: number): AsciiKoi[] {
  const rand = mulberry32(202607);
  const school: AsciiKoi[] = [];

  for (let id = 0; id < count; id++) {
    // True 3D depth distribution: depth in [0.33, 1.00] with farBias = 1.30
    const uDepth = (id + 0.35 + rand() * 0.3) / Math.max(1, count);
    const depth = 0.33 + Math.pow(clamp01(uDepth), 1.3) * 0.67;
    const scale = depth * (0.86 + rand() * 0.28);
    const pattern = PATTERNS[id % PATTERNS.length];

    // 2D R2 plastic-constant low-discrepancy spread across the full viewport
    const rx = ((id * 0.7548776662466927 + 0.13) % 1);
    const ry = ((id * 0.5698402909980532 + 0.27) % 1);
    const x = rx * width;
    const y = ry * height;

    const courseOffset = (rand() - 0.5) * 0.52;
    const angle = COURSE_ANGLE + courseOffset;
    const baseSpeed = (0.62 + depth * 0.72) * (0.88 + rand() * 0.24);
    const segLen = 7.3 * scale;
    const phase = rand() * Math.PI * 2;

    const nodes: SpineNode[] = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      const sCurve = Math.sin(phase - i * 0.38) * 1.4 * scale * (i / NODE_COUNT);
      nodes.push({
        x: x - Math.cos(angle) * i * segLen - Math.sin(angle) * sCurve,
        y: y - Math.sin(angle) * i * segLen + Math.cos(angle) * sCurve,
      });
    }

    school.push({
      id,
      pattern,
      depth,
      x,
      y,
      angle,
      courseOffset,
      speed: baseSpeed,
      baseSpeed,
      scale,
      phase,
      meanderFreq: 0.42 + rand() * 0.36,
      nodes,
      spotSeed: 1 + rand() * 50,
      b1u: 0.1 + rand() * 0.16,
      b1v: (rand() - 0.5) * 0.45,
      b2u: 0.34 + rand() * 0.22,
      b2v: (rand() - 0.5) * 0.55,
      b3u: 0.58 + rand() * 0.18,
      b3v: (rand() - 0.5) * 0.5,
    });
  }

  // Sort back-to-front by depth so luminous surface koi glide over dim deep koi
  school.sort((a, b) => a.depth - b.depth);
  return school;
}

/** Smooth organic blotch helper in fish-local (u, v) coordinates. */
function blotch(u: number, v: number, cu: number, cv: number, ru: number, rv: number): number {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  return Math.exp(-(du * du + dv * dv));
}

interface PatternSample {
  rgb: Rgb;
  atlasRow: number;
}

function sampleKoiPattern(koi: AsciiKoi, u: number, v: number, isFin: boolean): PatternSample {
  if (isFin) {
    if (koi.pattern === "ogon" || koi.pattern === "chagoi") {
      return { rgb: RGB_FIN_GOLD, atlasRow: 9 };
    }
    return { rgb: RGB_FIN_SILVER, atlasRow: 8 };
  }

  const p1 = blotch(u, v, koi.b1u, koi.b1v, 0.16, 0.72);
  const p2 = blotch(u, v, koi.b2u, koi.b2v, 0.17, 0.68);
  const p3 = blotch(u, v, koi.b3u, koi.b3v, 0.14, 0.64);
  const patch = Math.max(p1, p2, p3);

  switch (koi.pattern) {
    case "kohaku":
      return patch > 0.46
        ? { rgb: RGB_VERMILION, atlasRow: 1 }
        : { rgb: RGB_WHITE, atlasRow: 0 };

    case "sanke": {
      const sumi =
        Math.max(
          blotch(u, v, koi.b2u + 0.11, -koi.b2v * 0.7, 0.08, 0.46),
          blotch(u, v, koi.b3u - 0.06, koi.b3v + 0.3, 0.07, 0.42),
        );
      if (sumi > 0.58) return { rgb: RGB_SUMI, atlasRow: 3 };
      if (patch > 0.48) return { rgb: RGB_VERMILION, atlasRow: 1 };
      return { rgb: RGB_WHITE, atlasRow: 0 };
    }

    case "showa": {
      const whiteAcc = Math.max(
        blotch(u, v, 0.24, -koi.b1v, 0.11, 0.65),
        blotch(u, v, 0.66, koi.b2v, 0.11, 0.62),
      );
      if (patch > 0.5) return { rgb: RGB_CRIMSON, atlasRow: 2 };
      if (whiteAcc > 0.52) return { rgb: RGB_WHITE, atlasRow: 0 };
      return { rgb: RGB_SUMI, atlasRow: 3 };
    }

    case "ogon":
      return Math.abs(v) < 0.52
        ? { rgb: RGB_GOLD_HI, atlasRow: 4 }
        : { rgb: RGB_GOLD_LO, atlasRow: 5 };

    case "chagoi":
      return Math.abs(v) < 0.5
        ? { rgb: RGB_BRONZE_HI, atlasRow: 6 }
        : { rgb: RGB_BRONZE_LO, atlasRow: 7 };
  }
}

export function AsciiKoiPondCanvas({
  koiCount = 20,
  theme,
}: {
  koiCount?: number;
  theme?: TimeOfDayTheme;
}) {
  const reducedMotion = useIsReducedMotion();
  const globalTheme = useTimeTheme();
  const activeTheme = theme ?? globalTheme;
  const themeRef = useRef<TimeOfDayTheme>(activeTheme);
  useEffect(() => {
    themeRef.current = activeTheme;
  }, [activeTheme]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pelletsRef = useRef<FoodPellet[]>([]);
  const ripplesRef = useRef<Ripple[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    // Pre-rendered static 7px theme-matched grid & 7x7 monospace ASCII glyph atlas
    const gridCanvas = document.createElement("canvas");
    const gridCtx = gridCanvas.getContext("2d", { alpha: false });
    if (!gridCtx) return;
    const glyphAtlas = buildKoiGlyphAtlas();

    let width = 0;
    let height = 0;
    let lastGridTheme: TimeOfDayTheme = themeRef.current;

    const rebuildGridCanvas = (w: number, h: number, tTheme: TimeOfDayTheme) => {
      const pal = THEME_GRID_PALETTES[tTheme] ?? THEME_GRID_PALETTES.night;
      lastGridTheme = tTheme;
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
      const nextW = Math.max(1, window.innerWidth);
      const nextH = Math.max(1, window.innerHeight);
      width = nextW;
      height = nextH;
      // dpr = 1 for razor-sharp 7px grid alignment & locked 60 FPS
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      rebuildGridCanvas(width, height, themeRef.current);
    };
    resize();

    const koiList = createKoiSchool(koiCount, width, height);

    // Subtle inviting scatter of tiny luminous golden food pellets in the upper-left pond
    pelletsRef.current = [
      { x: width * 0.27, y: height * 0.24, pulse: 0.2 },
      { x: width * 0.295, y: height * 0.265, pulse: 1.4 },
      { x: width * 0.31, y: height * 0.225, pulse: 2.6 },
      { x: width * 0.285, y: height * 0.29, pulse: 3.5 },
      { x: width * 0.33, y: height * 0.27, pulse: 4.7 },
      { x: width * 0.255, y: height * 0.27, pulse: 5.4 },
    ];

    const dropFoodAt = (clientX: number, clientY: number) => {
      const count = 7;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.7;
        const rad = 5 + Math.random() * 28;
        pelletsRef.current.push({
          x: clientX + Math.cos(ang) * rad,
          y: clientY + Math.sin(ang) * rad,
          pulse: Math.random() * Math.PI * 2,
        });
      }
      if (pelletsRef.current.length > 56) {
        pelletsRef.current = pelletsRef.current.slice(-56);
      }
      ripplesRef.current.push({
        x: clientX,
        y: clientY,
        radius: 5,
        maxRadius: 68,
        alpha: 0.65,
      });
    };

    const onWindowClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest("button, a, input, label, textarea, select, [data-pond-ui='true']")) {
        return;
      }
      dropFoodAt(e.clientX, e.clientY);
    };

    window.addEventListener("click", onWindowClick);

    // Reusable cell occupancy map per koi (integer key = gy * 4096 + gx) to avoid overdraw
    const koiCellStamp = new Map<number, number>();
    let frameStamp = 1;

    const stampCell = (
      gx: number,
      gy: number,
      rgb: Rgb,
      atlasRow: number,
      intensity: number,
      depth: number,
      isFin: boolean,
    ) => {
      const px = gx * CELL;
      const py = gy * CELL;
      if (px < -CELL || py < -CELL || px > width + CELL || py > height + CELL) return;

      const key = (gy + 64) * 4096 + (gx + 64);
      if (koiCellStamp.get(key) === frameStamp) return;
      koiCellStamp.set(key, frameStamp);

      const depthBright = 0.28 + 0.72 * Math.pow(depth, 1.15);
      const eff = clamp01(intensity * depthBright);

      if (!isFin && eff > 0.62) {
        // Mode 1: Luminous saturated dorsal mosaic tile + subtle internal ASCII glyph texture
        const shade = 0.72 + 0.34 * ((eff - 0.62) / 0.38);
        const r = clamp255(rgb[0] * shade);
        const g = clamp255(rgb[1] * shade);
        const b = clamp255(rgb[2] * shade);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);

        // Subtle internal ASCII texture from row 10 (@ # % W M 8)
        const gIdx = Math.min(5, Math.floor((1 - (eff - 0.62) / 0.38) * 6));
        ctx.drawImage(glyphAtlas, gIdx * CELL, 10 * CELL, CELL, CELL, px, py, CELL, CELL);
      } else {
        // Mode 2: Feathered flanks, translucent fins, forked tails & deep koi:
        // dark softly tinted backing + glowing colored ASCII character (x, +, =, *, :, .)
        const backAlpha = clamp01(eff * (isFin ? 0.22 : 0.36));
        if (backAlpha > 0.04) {
          ctx.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${backAlpha.toFixed(2)})`;
          ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
        }
        const tGlyph = clamp01(1 - eff / 0.62);
        const gIdx = 6 + Math.min(5, Math.floor(tGlyph * 6)); // x + = * : .
        const charAlpha = clamp01(0.28 + eff * 1.15);
        ctx.globalAlpha = charAlpha;
        ctx.drawImage(glyphAtlas, gIdx * CELL, atlasRow * CELL, CELL, CELL, px, py, CELL, CELL);
        ctx.globalAlpha = 1;
      }
    };

    const renderFrame = (timeSec: number, dt: number, stepSimulation: boolean) => {
      if (width <= 0 || height <= 0) return;

      if (lastGridTheme !== themeRef.current) {
        rebuildGridCanvas(width, height, themeRef.current);
      }

      // 1. Blit pre-rendered 7px theme-matched grid in 1 drawImage call
      ctx.drawImage(gridCanvas, 0, 0);

      // 2. Expanding delicate concentric ASCII water ripples (·, :, o)
      const ripples = ripplesRef.current;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        if (stepSimulation) {
          rip.radius += dt * 48;
          rip.alpha -= dt * 0.62;
        }
        if (rip.alpha <= 0.02 || rip.radius > rip.maxRadius) {
          ripples.splice(i, 1);
          continue;
        }
        const steps = 18;
        const gIdx = rip.radius < 22 ? 9 : rip.radius < 42 ? 10 : 11; // * : .
        ctx.globalAlpha = clamp01(rip.alpha * 0.72);
        for (let s = 0; s < steps; s++) {
          const a = (Math.PI * 2 * s) / steps;
          const gx = Math.floor((rip.x + Math.cos(a) * rip.radius) / CELL);
          const gy = Math.floor((rip.y + Math.sin(a) * rip.radius) / CELL);
          ctx.drawImage(glyphAtlas, gIdx * CELL, 9 * CELL, CELL, CELL, gx * CELL, gy * CELL, CELL, CELL);
        }
        ctx.globalAlpha = 1;
      }

      // 3. Delicate tiny luminous golden food pellets (3x3px glowing dots)
      const pellets = pelletsRef.current;
      for (let i = 0; i < pellets.length; i++) {
        const pellet = pellets[i];
        if (stepSimulation) {
          pellet.pulse += dt * 4.2;
        }
        const glow = 0.68 + Math.sin(pellet.pulse) * 0.28;
        const px = Math.floor(pellet.x / CELL) * CELL;
        const py = Math.floor(pellet.y / CELL) * CELL;

        ctx.fillStyle = `rgba(255, 225, 105, ${(glow * 0.22).toFixed(2)})`;
        ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
        ctx.globalAlpha = glow;
        ctx.fillStyle = C_PELLET;
        ctx.fillRect(px + 2, py + 2, 3, 3);
        ctx.globalAlpha = 1;
      }

      // 4. Step physics & draw all 20 depth-sorted articulated koi
      const stepScale = dt * 60;
      const margin = 150;

      for (let kIdx = 0; kIdx < koiList.length; kIdx++) {
        const koi = koiList[kIdx];

        if (stepSimulation) {
          // 4a. Nearest food pellet attraction (within 280px)
          let nearestIdx = -1;
          let nearestDist = FOOD_RANGE;
          for (let p = 0; p < pellets.length; p++) {
            const dx = pellets[p].x - koi.x;
            const dy = pellets[p].y - koi.y;
            const d = Math.hypot(dx, dy);
            if (d < nearestDist) {
              nearestDist = d;
              nearestIdx = p;
            }
          }

          let chasingFood = false;
          if (nearestIdx >= 0) {
            chasingFood = true;
            const food = pellets[nearestIdx];
            const desired = Math.atan2(food.y - koi.y, food.x - koi.x);
            const diff = wrapAngleDiff(desired, koi.angle);
            koi.angle += Math.max(-0.07, Math.min(0.07, diff * 0.12)) * stepScale;
            koi.speed += (koi.baseSpeed * 1.75 - koi.speed) * 0.08 * stepScale;

            if (nearestDist < 14) {
              pellets.splice(nearestIdx, 1);
              ripples.push({
                x: food.x,
                y: food.y,
                radius: 4,
                maxRadius: 46,
                alpha: 0.52,
              });
            }
          } else {
            // Cohesive diagonal pond flow + holdCourse + gentle slow sine meander
            const targetCourse =
              COURSE_ANGLE +
              koi.courseOffset +
              Math.sin(timeSec * koi.meanderFreq + koi.phase) * 0.4;
            const courseDiff = wrapAngleDiff(targetCourse, koi.angle);
            koi.angle += courseDiff * 0.022 * stepScale;
            koi.speed += (koi.baseSpeed - koi.speed) * 0.04 * stepScale;
          }

          // 4b. Gentle separation steering from neighboring koi at similar depth
          let sepX = 0;
          let sepY = 0;
          const sepRadius = 96 * (0.45 + koi.depth * 0.55);
          for (let o = 0; o < koiList.length; o++) {
            if (o === kIdx) continue;
            const other = koiList[o];
            if (Math.abs(other.depth - koi.depth) > 0.24) continue;
            const dx = koi.x - other.x;
            const dy = koi.y - other.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > 1 && d2 < sepRadius * sepRadius) {
              const d = Math.sqrt(d2);
              const w = (sepRadius - d) / sepRadius;
              sepX += (dx / d) * w;
              sepY += (dy / d) * w;
            }
          }
          if (sepX !== 0 || sepY !== 0) {
            const awayAngle = Math.atan2(sepY, sepX);
            const sepDiff = wrapAngleDiff(awayAngle, koi.angle);
            koi.angle += Math.max(-0.032, Math.min(0.032, sepDiff * 0.06)) * stepScale;
          }

          koi.x += Math.cos(koi.angle) * koi.speed * 1.25 * stepScale;
          koi.y += Math.sin(koi.angle) * koi.speed * 1.25 * stepScale;

          // Seamless corner-to-corner wrap-around
          if (koi.x < -margin) {
            const shift = width + margin * 2;
            koi.x += shift;
            for (let i = 0; i < NODE_COUNT; i++) koi.nodes[i].x += shift;
          } else if (koi.x > width + margin) {
            const shift = width + margin * 2;
            koi.x -= shift;
            for (let i = 0; i < NODE_COUNT; i++) koi.nodes[i].x -= shift;
          }
          if (koi.y < -margin) {
            const shift = height + margin * 2;
            koi.y += shift;
            for (let i = 0; i < NODE_COUNT; i++) koi.nodes[i].y += shift;
          } else if (koi.y > height + margin) {
            const shift = height + margin * 2;
            koi.y -= shift;
            for (let i = 0; i < NODE_COUNT; i++) koi.nodes[i].y -= shift;
          }

          // 4c. 20-node follow-the-leader spine kinematics with graceful S-curve tailBeat
          const segLen = 7.3 * koi.scale;
          const beatFreq = chasingFood ? 7.4 : 4.6;
          koi.nodes[0].x = koi.x;
          koi.nodes[0].y = koi.y;
          for (let i = 1; i < NODE_COUNT; i++) {
            const prev = koi.nodes[i - 1];
            const cur = koi.nodes[i];
            const dx = cur.x - prev.x;
            const dy = cur.y - prev.y;
            const segAng = Math.atan2(dy, dx);
            const tNorm = i / (NODE_COUNT - 1);
            const wag =
              i >= 3
                ? Math.sin(timeSec * beatFreq + koi.phase - i * 0.42) * 0.038 * tNorm * tNorm
                : 0;
            cur.x = prev.x + Math.cos(segAng + wag) * segLen;
            cur.y = prev.y + Math.sin(segAng + wag) * segLen;
          }
        }

        // 4d. Rasterize koi onto 7x7px grid (unique stamp per koi so body core overrides fins)
        frameStamp++;
        if (frameStamp > 1_000_000) {
          koiCellStamp.clear();
          frameStamp = 1;
        }

        const nodes = koi.nodes;

        // First stamp dorsal body & forked caudal tail (nodes 0..19)
        for (let i = 0; i < NODE_COUNT; i++) {
          const node = nodes[i];
          const prev = i > 0 ? nodes[i - 1] : node;
          const next = i < NODE_COUNT - 1 ? nodes[i + 1] : node;
          const tanAng = Math.atan2(prev.y - next.y, prev.x - next.x);
          const nx = -Math.sin(tanAng);
          const ny = Math.cos(tanAng);

          const u = i / (NODE_COUNT - 1);
          const halfW = WIDTH_PROFILE[i] * koi.scale;
          const isTailFan = i >= 17;
          const steps = Math.max(1, Math.ceil(halfW / (CELL * 0.56)));

          for (let s = -steps; s <= steps; s++) {
            const v = steps > 0 ? s / steps : 0;
            // Carve subtle central V-fork notch on caudal tail lobes (nodes 18..19)
            if (i >= 18 && Math.abs(v) < (i === 19 ? 0.34 : 0.2)) continue;

            const sx = node.x + nx * (v * halfW);
            const sy = node.y + ny * (v * halfW);
            const gx = Math.floor(sx / CELL);
            const gy = Math.floor(sy / CELL);

            const sample = sampleKoiPattern(koi, u, v, isTailFan);
            // 3D cylindrical dorsal shading + subtle underwater caustic shimmer (0.35)
            const cyl = Math.sqrt(Math.max(0.1, 1 - v * v * 0.86));
            const shimmer = 1 + 0.14 * Math.sin(u * 14 - timeSec * 4.2 + koi.phase + v * 3.1);
            const tailFade = isTailFan ? 0.44 - (i - 17) * 0.08 : 1;
            const noseFade = i === 0 ? 0.86 : 1;
            const intensity = clamp01(cyl * shimmer * tailFade * noseFade);

            stampCell(gx, gy, sample.rgb, sample.atlasRow, intensity, koi.depth, isTailFan);
          }
        }

        // Next stamp swept-back translucent pectoral fins emerging around nodes 4..6 (~40deg sweep)
        for (let i = 4; i <= 6; i++) {
          const node = nodes[i];
          const prev = nodes[i - 1];
          const next = nodes[i + 1];
          const tanAng = Math.atan2(prev.y - next.y, prev.x - next.x);
          const baseHalfW = WIDTH_PROFILE[i] * koi.scale;
          const finSample = sampleKoiPattern(koi, i / 19, 1, true);
          const finLen = (i === 5 ? 19 : 14) * koi.scale;
          const finSteps = Math.max(2, Math.ceil(finLen / (CELL * 0.72)));

          for (const side of [-1, 1] as const) {
            // Swept gracefully backward ~40 degrees toward the tail (never blunt 90deg wings)
            const sweepAng = tanAng + side * (Math.PI * 0.5 + 0.68);
            const fxDir = Math.cos(sweepAng);
            const fyDir = Math.sin(sweepAng);
            const nx = -Math.sin(tanAng) * side;
            const ny = Math.cos(tanAng) * side;

            for (let f = 1; f <= finSteps; f++) {
              const frac = f / finSteps;
              const fx = node.x + nx * (baseHalfW * 0.72) + fxDir * (finLen * frac);
              const fy = node.y + ny * (baseHalfW * 0.72) + fyDir * (finLen * frac);
              const gx = Math.floor(fx / CELL);
              const gy = Math.floor(fy / CELL);
              const finIntensity = (0.48 - frac * 0.24) * (i === 5 ? 1.0 : 0.82);
              stampCell(gx, gy, finSample.rgb, finSample.atlasRow, finIntensity, koi.depth, true);
            }
          }
        }
      }
    };

    const onResize = () => {
      resize();
      if (reducedMotion) {
        renderFrame(0, 0, false);
      }
    };
    window.addEventListener("resize", onResize);

    // Immediate crisp initial frame (also used by reduced-motion mode)
    renderFrame(0, 0, false);

    if (reducedMotion) {
      return () => {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("click", onWindowClick);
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
    };
  }, [reducedMotion, koiCount, activeTheme]);

  return (
    <canvas
      ref={canvasRef}
      className="pc-ascii-pond-canvas"
      aria-hidden="true"
      data-testid="ascii-koi-pond-canvas"
      data-time-theme={activeTheme}
    />
  );
}
