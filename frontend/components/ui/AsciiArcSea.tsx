"use client";

import { useEffect, useRef } from "react";
import { SCENE_EXTRA_ASCII_GRIDS } from "@/lib/scene-extras-ascii-data";
import type { TrueColorAsciiSprite } from "@/lib/landmark-ascii-data";
import { WORLD_THEME_PALETTES, useTimeTheme, type TimeOfDayTheme } from "@/lib/time-theme";
import {
  SEA_GLYPHS,
  bezierAngle,
  bezierPoint,
  downsampleSprite,
  seaGlyphIndex,
  type QuadArc,
} from "@/frontend/lib/ascii-sea";

/**
 * ASCII sea drawn along the timeline arc, with the landing page's sailing ship riding it.
 * Technique follows the landing world (MeadowLakeWorldCanvas): a pre-tinted glyph atlas,
 * per-cell hash + slow wave for living shimmer, and the photo-ASCII ship sprite rendered
 * in two passes (true-colour cell mass, then glyphs) with theme light and night lanterns.
 * Text (dates, titles) stays in the DOM above this canvas.
 */

type Rgb = readonly [number, number, number];

export interface AsciiArcSeaProps {
  /** Arc in viewBox units (the same path the timeline nodes use). */
  readonly arc: QuadArc;
  readonly viewWidth: number;
  readonly viewHeight: number;
  /** Share of the arc already sailed (0..1), lit like the landing's sun/moon path. */
  readonly progress: number;
  /** Where the ship sits on the arc (0..1). */
  readonly shipT: number;
  /** Changes when the student moves to another stage; the sea flows that way. */
  readonly sailKey: number;
  readonly sailDirection: 1 | -1;
  readonly reducedMotion: boolean;
  /** Ship width in CSS px. */
  readonly shipWidth?: number;
}

const GLYPH_W = 8;
const GLYPH_H = 11;
const CELL_X = 7;
const CELL_Y = 8;
const BAND_DEPTH = 30; // px of lively surface water below the arc; deeper water fills down to the chord
const SPRAY = 6; // px of spray above it

const THEME_PHOTO_LIGHT_MUL: Readonly<Record<TimeOfDayTheme, Rgb>> = {
  morning: [1.04, 0.99, 0.93],
  afternoon: [1.0, 1.0, 1.0],
  evening: [1.06, 0.9, 0.8],
  night: [0.52, 0.6, 0.78],
};

const SHIP_GLYPHS = ["@", "#", "%", "W", "M", "*", "+", "=", ":"] as const;

const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  clamp255(a[0] + (b[0] - a[0]) * t),
  clamp255(a[1] + (b[1] - a[1]) * t),
  clamp255(a[2] + (b[2] - a[2]) * t),
];
const lift = (a: Rgb, amt: number): Rgb => [clamp255(a[0] + amt), clamp255(a[1] + amt), clamp255(a[2] + amt)];
const rgba = (c: Rgb, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Atlas rows: 0 open sea crest, 1 deep trough, 2 sailed water (sun/moon path), 3 spark. */
function buildSeaAtlas(theme: TimeOfDayTheme, dpr: number): HTMLCanvasElement {
  const p = WORLD_THEME_PALETTES[theme];
  const isDay = p.asciiBrightDarken > 0.15;
  const rows: ReadonlyArray<readonly [Rgb, number]> = [
    [lift(p.gustLight, isDay ? 18 : 34), isDay ? 0.8 : 0.9],
    [lift(p.groundLight, isDay ? 22 : 34), isDay ? 0.56 : 0.66],
    [mix(p.celestialHalo, p.celestialCore, 0.56), 0.95],
    [lift(p.sparkColor, 20), 0.95],
  ];
  const c = document.createElement("canvas");
  c.width = Math.ceil(SEA_GLYPHS.length * GLYPH_W * dpr);
  c.height = Math.ceil(rows.length * GLYPH_H * dpr);
  const g = c.getContext("2d");
  if (!g) return c;
  g.scale(dpr, dpr);
  g.font = `600 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  rows.forEach(([rgb, alpha], r) => {
    g.fillStyle = rgba(rgb, alpha);
    SEA_GLYPHS.forEach((ch, i) => g.fillText(ch, i * GLYPH_W + GLYPH_W / 2, r * GLYPH_H + GLYPH_H * 0.53));
  });
  return c;
}

/** The landing ship, two-pass photo-ASCII, with the landing's theme light and night lanterns. */
function renderShip(
  sprite: TrueColorAsciiSprite,
  theme: TimeOfDayTheme,
  w: number,
  h: number,
  dpr: number,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w * dpr);
  c.height = Math.ceil(h * dpr);
  const g = c.getContext("2d");
  if (!g) return c;
  g.scale(dpr, dpr);

  const p = WORLD_THEME_PALETTES[theme];
  const [mr, mg, mb] = THEME_PHOTO_LIGHT_MUL[theme];
  const pal: Rgb[] = sprite.palette.map((rgb) =>
    mix([clamp255(rgb[0] * mr), clamp255(rgb[1] * mg), clamp255(rgb[2] * mb)], p.haze, 0.02),
  );
  const shipLight = theme === "night" ? 1 : theme === "evening" ? 0.76 : 0;
  const lantern: Rgb = [255, 218, 128];
  const sailWash: Rgb = [255, 214, 142];

  const cw = w / sprite.cols;
  const ch = h / sprite.rows;
  const fontPx = Math.max(4.2, Math.min(ch * 1.15, cw * 1.62));
  const cellColor = (r: number, c2: number, level: number, base: Rgb): Rgb => {
    if (shipLight <= 0) return base;
    const fr = r / sprite.rows;
    if (fr > 0.78 && fr < 0.92) {
      const isWindow = level <= 5 && (c2 * 3 + r * 5) % 5 === 0;
      return mix(base, isWindow ? lantern : sailWash, (isWindow ? 0.78 : 0.16) * shipLight);
    }
    if (fr > 0.54 && fr < 0.76 && level >= 4) return mix(base, sailWash, 0.18 * shipLight);
    return base;
  };

  // Pass 1: true-colour cell mass
  for (let r = 0; r < sprite.rows; r++) {
    const row = sprite.grid[r];
    const colorRow = sprite.colorGrid[r] ?? "";
    for (let c2 = 0; c2 < sprite.cols; c2++) {
      const code = row.charCodeAt(c2);
      if (code < 49 || code > 57) continue;
      const level = code - 49;
      const idx = colorRow.charCodeAt(c2) - 97;
      const base = pal[idx >= 0 && idx < pal.length ? idx : 0];
      g.fillStyle = rgba(cellColor(r, c2, level, base), 0.97);
      g.fillRect(c2 * cw - 0.3, r * ch - 0.3, cw + 0.6, ch + 0.6);
    }
  }
  // Pass 2: glyph detail, dark ink on bright cells and lifted ink on dark ones
  g.font = `700 ${fontPx.toFixed(1)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  for (let r = 0; r < sprite.rows; r++) {
    const row = sprite.grid[r];
    const colorRow = sprite.colorGrid[r] ?? "";
    for (let c2 = 0; c2 < sprite.cols; c2++) {
      const code = row.charCodeAt(c2);
      if (code < 49 || code > 57) continue;
      const level = code - 49;
      const idx = colorRow.charCodeAt(c2) - 97;
      const lit = cellColor(r, c2, level, pal[idx >= 0 && idx < pal.length ? idx : 0]);
      const lum = lit[0] * 0.299 + lit[1] * 0.587 + lit[2] * 0.114;
      const ink: Rgb =
        lum > 142
          ? [clamp255(lit[0] * 0.68), clamp255(lit[1] * 0.68), clamp255(lit[2] * 0.68)]
          : [clamp255(lit[0] * 1.22 + 26), clamp255(lit[1] * 1.22 + 26), clamp255(lit[2] * 1.22 + 26)];
      g.fillStyle = rgba(ink, 0.74);
      g.fillText(SHIP_GLYPHS[level], (c2 + 0.5) * cw, (r + 0.54) * ch);
    }
  }
  // Night: mast and stern lanterns, as on the landing ship
  if (shipLight > 0) {
    const glow = (x: number, y: number, rad: number, rgb: Rgb) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, rgba(rgb, 0.94 * shipLight));
      gr.addColorStop(0.42, rgba(rgb, 0.36 * shipLight));
      gr.addColorStop(1, rgba(rgb, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    };
    glow(w * 0.38, h * 0.08, Math.max(3, h * 0.04), [255, 240, 188]);
    glow(w * 0.58, h * 0.09, Math.max(3, h * 0.04), [255, 240, 188]);
    glow(w * 0.15, h * 0.78, Math.max(3.5, h * 0.05), lantern);
    glow(w * 0.48, h * 0.8, Math.max(3, h * 0.045), lantern);
  }
  return c;
}

interface SeaCell {
  x: number;
  y: number;
  t: number;
  depth: number;
  /** px from the surface down to the arc's chord: the sea fills the whole half-disc */
  floor: number;
  hash: number;
  col: number;
  row: number;
}

export function AsciiArcSea({
  arc,
  viewWidth,
  viewHeight,
  progress,
  shipT,
  sailKey,
  sailDirection,
  reducedMotion,
  shipWidth = 118,
}: AsciiArcSeaProps) {
  const theme = useTimeTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ progress, shipT, sailDirection, sailStart: -1e9 });

  useEffect(() => {
    live.current.progress = progress;
    live.current.shipT = shipT;
  }, [progress, shipT]);

  // A stage change starts a short "sailing" burst in that direction.
  useEffect(() => {
    live.current.sailDirection = sailDirection;
    live.current.sailStart = performance.now();
  }, [sailKey, sailDirection]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let width = 0;
    let height = 0;
    let cells: SeaCell[] = [];
    let atlas = buildSeaAtlas(theme, dpr);
    const palette = WORLD_THEME_PALETTES[theme];
    let shipW = shipWidth;
    let shipH = shipW / SCENE_EXTRA_ASCII_GRIDS.sailing_ship.aspect;
    let ship: HTMLCanvasElement = document.createElement("canvas");

    // Ship sprite resampled to the landing's cell density (~2.3 px per cell) at the current size.
    const buildShip = () => {
      const src = SCENE_EXTRA_ASCII_GRIDS.sailing_ship;
      shipW = Math.round(Math.min(shipWidth, Math.max(64, width * 0.17)));
      shipH = shipW / src.aspect;
      const cols = Math.max(24, Math.round(shipW / 2.3));
      const rows = Math.max(10, Math.round((src.rows * cols) / src.cols));
      ship = renderShip(downsampleSprite(src, cols, rows), theme, shipW, shipH, dpr);
      canvas.parentElement?.style.setProperty("--ship-h", `${Math.round(shipH)}px`);
    };
    let raf = 0;
    let visible = true;
    let last = 0;
    let phase = 0;

    const toPx = (pt: { x: number; y: number }) => ({
      x: (pt.x / viewWidth) * width,
      y: (pt.y / viewHeight) * height,
    });

    const buildCells = () => {
      const rand = mulberry32(9137);
      const next: SeaCell[] = [];
      const startX = (arc.p0[0] / viewWidth) * width;
      const endX = (arc.p2[0] / viewWidth) * width;
      const chordY = (Math.max(arc.p0[1], arc.p2[1]) / viewHeight) * height;
      const cols = Math.ceil(width / CELL_X);
      const rows = Math.ceil(height / CELL_Y);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = (col + 0.5) * CELL_X;
          const y = (row + 0.5) * CELL_Y;
          if (x < startX || x > endX) {
            rand();
            continue;
          }
          // The arc's control point sits at the horizontal middle, so x is linear in t.
          const t = (x - startX) / (endX - startX);
          const surface = toPx(bezierPoint(arc, t)).y;
          const depth = y - surface;
          const hash = rand();
          const floor = Math.max(8, chordY - surface);
          // keep room for the swell (about +/- 5 px) above the surface
          if (depth < -SPRAY - 6 || depth > floor) continue;
          next.push({ x, y, t, depth, floor, hash, col, row });
        }
      }
      cells = next;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildCells();
      buildShip();
    };

    const draw = (now: number) => {
      const { progress: prog, shipT: st, sailDirection: dir, sailStart } = live.current;
      const sinceSail = (now - sailStart) / 1000;
      const sailing = !reducedMotion && sinceSail >= 0 && sinceSail < 0.9;
      const sailEase = sailing ? 1 - sinceSail / 0.9 : 0;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!reducedMotion) phase += dt * (1.25 + sailEase * 5) * (sailing ? dir : 1);
      const time = reducedMotion ? 0 : phase;

      ctx.clearRect(0, 0, width, height);

      // Rolling swells travelling along the arc (px of surface displacement at x)
      const swell = (x: number) =>
        Math.sin(x * 0.045 - time * 1.9) * 3.2 + Math.sin(x * 0.11 + time * 1.3) * 1.4;
      const waterTop = mix(palette.skyline, palette.zenith, 0.45);
      const lit = mix(palette.celestialHalo, palette.celestialCore, 0.4);
      const shipX = toPx(bezierPoint(arc, st)).x;

      // Pass 1: scratchy water mosaic, one ragged block per cell (the landing's pixel ocean under its glyphs)
      for (const cell of cells) {
        const d = cell.depth - swell(cell.x);
        if (d < 0 || d > cell.floor - cell.hash * 6) continue;
        if (cell.hash < 0.12) continue; // holes keep it from reading as a solid block
        const surfFrac = Math.min(1, d / BAND_DEPTH);
        const depthFrac = Math.min(1, d / cell.floor);
        const flicker = Math.sin(time * 2.3 + cell.hash * 12.7) * 0.05;
        let tone = mix(waterTop, palette.groundDark, surfFrac * 0.45 + depthFrac * 0.3);
        if (cell.t <= prog) tone = mix(tone, lit, 0.22 * (1 - depthFrac * 0.6));
        if (Math.abs(cell.x - shipX) < shipW * 0.6) tone = mix(tone, lit, 0.3 * (1 - surfFrac));
        // bright at the surface, settling to a calm, low-alpha body of water toward the chord
        const alpha = Math.max(
          0.06,
          0.1 + 0.4 * (1 - surfFrac) - depthFrac * 0.04 + (cell.hash - 0.5) * 0.16 + flicker,
        );
        const jx = (cell.hash - 0.5) * 2;
        ctx.fillStyle = rgba(tone, alpha);
        ctx.fillRect(cell.x - CELL_X / 2 + jx, cell.y - CELL_Y / 2, CELL_X - 1, CELL_Y - 1 - (cell.hash > 0.7 ? 2 : 0));
      }

      // Pass 2: glyphs from wave energy (crest near the moving surface) plus a slow per-cell wave
      for (const cell of cells) {
        const d = cell.depth - swell(cell.x);
        if (d < -SPRAY || d > cell.floor) continue;
        const slow = Math.sin(time + cell.hash * 6.283 + cell.col * 0.14 + cell.row * 0.18);
        if (d > BAND_DEPTH) {
          // deep water: sparse, slowly drifting glyphs so the half-disc stays quiet behind the text
          if (cell.hash < 0.55 || slow < 0.15) continue;
          ctx.globalAlpha = 0.35 + (slow - 0.15) * 0.4;
          ctx.drawImage(
            atlas,
            (slow > 0.7 ? 3 : slow > 0.45 ? 1 : 0) * GLYPH_W * dpr,
            (cell.t <= prog ? 2 : 1) * GLYPH_H * dpr,
            GLYPH_W * dpr,
            GLYPH_H * dpr,
            cell.x - GLYPH_W / 2,
            cell.y - GLYPH_H / 2,
            GLYPH_W,
            GLYPH_H,
          );
          ctx.globalAlpha = 1;
          continue;
        }
        const crest = 1 - Math.max(0, d) / BAND_DEPTH;
        const isSpray = d < 0;
        if (isSpray && (cell.hash < 0.78 || slow < 0.3)) continue;
        if (!isSpray && crest < 0.3 && cell.hash < 0.35) continue;
        const sailed = cell.t <= prog;
        const nearShip = !isSpray && Math.abs(cell.x - shipX) < shipW * 0.55;
        const tintRow = isSpray
          ? 3
          : nearShip || (sailed && crest > 0.45)
            ? 2
            : crest > 0.5
              ? 0
              : 1;
        const gIdx = isSpray ? 0 : seaGlyphIndex(nearShip ? Math.max(crest, 0.6) : crest, slow);
        ctx.drawImage(
          atlas,
          gIdx * GLYPH_W * dpr,
          tintRow * GLYPH_H * dpr,
          GLYPH_W * dpr,
          GLYPH_H * dpr,
          cell.x - GLYPH_W / 2,
          cell.y - GLYPH_H / 2,
          GLYPH_W,
          GLYPH_H,
        );
      }

      // Ship heaving on the swell: rises and falls with it, pitches with its slope, rolls on top
      const pt = toPx(bezierPoint(arc, st));
      const heave = swell(pt.x);
      const slope = (swell(pt.x + 8) - swell(pt.x - 8)) / 16;
      const lean = bezierAngle(arc, st) * 0.6;
      const pitch = reducedMotion ? 0 : Math.atan(slope) * 0.9;
      const roll = reducedMotion ? 0 : Math.sin(time * 1.4 + 0.6) * 0.045 + sailEase * 0.09 * dir;
      ctx.save();
      ctx.translate(pt.x, pt.y + heave);
      ctx.rotate(lean + pitch + roll);
      ctx.drawImage(ship, -shipW / 2, -shipH * 0.9, shipW, shipH);
      ctx.restore();

      // Foam at the bow and stern, thrown up as the hull meets the swell
      if (!reducedMotion) {
        const foam = [
          { x: pt.x + shipW * (dir > 0 ? 0.42 : -0.42), strength: 1 + sailEase * 1.5 },
          { x: pt.x - shipW * (dir > 0 ? 0.4 : -0.4), strength: 0.6 },
        ];
        for (const f of foam) {
          for (let i = 0; i < 6; i++) {
            const k = Math.sin(time * 3.1 + i * 1.7 + f.x * 0.05);
            if (k < 0.1) continue;
            const fx = f.x + (i - 2.5) * 4;
            const fy = pt.y + swell(fx) - 3 - k * 6 * f.strength;
            ctx.drawImage(
              atlas,
              (i % 3 === 0 ? 6 : i % 2 === 0 ? 4 : 3) * GLYPH_W * dpr,
              3 * GLYPH_H * dpr,
              GLYPH_W * dpr,
              GLYPH_H * dpr,
              fx - GLYPH_W / 2,
              fy - GLYPH_H / 2,
              GLYPH_W,
              GLYPH_H,
            );
          }
        }
      }
    };

    const loop = (now: number) => {
      if (visible) draw(now);
      raf = requestAnimationFrame(loop);
    };

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reducedMotion) draw(performance.now());
    });
    ro.observe(canvas);
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting);
    });
    io.observe(canvas);

    if (reducedMotion) {
      draw(performance.now());
    } else {
      raf = requestAnimationFrame(loop);
    }

    // Repaint the static frame when inputs change under reduced motion
    const repaint = () => draw(performance.now());
    canvas.addEventListener("ascii-sea-repaint", repaint);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("ascii-sea-repaint", repaint);
      atlas = document.createElement("canvas");
      ship = document.createElement("canvas");
    };
  }, [arc, viewWidth, viewHeight, theme, reducedMotion, shipWidth]);

  // Under reduced motion there is no loop: repaint once when the stage or progress changes.
  useEffect(() => {
    if (reducedMotion) canvasRef.current?.dispatchEvent(new Event("ascii-sea-repaint"));
  }, [reducedMotion, progress, shipT, sailKey]);

  return <canvas ref={canvasRef} className="ws-arc-tl__sea" aria-hidden="true" />;
}
