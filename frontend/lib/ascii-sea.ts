/**
 * Pure helpers for the timeline's ASCII sea (components/ui/AsciiArcSea.tsx).
 * Same approach as the landing world (MeadowLakeWorldCanvas): ocean cells pick a glyph from
 * a wave energy plus a slow per-cell wave, and the sailing ship is the landing's photo-ASCII
 * sprite, resampled so its cell density matches the landing at a smaller size.
 */

import type { TrueColorAsciiSprite } from "./landmark-ascii-data";

export interface QuadArc {
  readonly p0: readonly [number, number];
  readonly p1: readonly [number, number];
  readonly p2: readonly [number, number];
}

/** Point on a quadratic Bezier at t (0..1). */
export function bezierPoint(arc: QuadArc, t: number): { x: number; y: number } {
  const u = 1 - t;
  return {
    x: u * u * arc.p0[0] + 2 * u * t * arc.p1[0] + t * t * arc.p2[0],
    y: u * u * arc.p0[1] + 2 * u * t * arc.p1[1] + t * t * arc.p2[1],
  };
}

/** Tangent angle (radians) of the arc at t; 0 is level, negative climbs left to right. */
export function bezierAngle(arc: QuadArc, t: number): number {
  const dx = 2 * (1 - t) * (arc.p1[0] - arc.p0[0]) + 2 * t * (arc.p2[0] - arc.p1[0]);
  const dy = 2 * (1 - t) * (arc.p1[1] - arc.p0[1]) + 2 * t * (arc.p2[1] - arc.p1[1]);
  return Math.atan2(dy, dx);
}

/** Calm to crest, the same family of glyphs the landing ocean uses. */
export const SEA_GLYPHS = [".", ":", "-", "~", "=", "+", "*"] as const;

/** Glyph for a sea cell from its wave energy (0..1) and its slow wave (-1..1). */
export function seaGlyphIndex(energy: number, slowWave: number): number {
  const d = Math.min(1, Math.max(0, energy * 0.85 + slowWave * 0.15));
  return Math.min(SEA_GLYPHS.length - 1, Math.floor(d * SEA_GLYPHS.length));
}

/**
 * Resample a photo-ASCII sprite to `cols` x `rows`. A block keeps ink when at least 35% of its
 * source cells are ink; it takes their average level and most common palette colour.
 */
export function downsampleSprite(
  sprite: TrueColorAsciiSprite,
  cols: number,
  rows: number,
): TrueColorAsciiSprite {
  const fx = sprite.cols / cols;
  const fy = sprite.rows / rows;
  const grid: string[] = [];
  const colorGrid: string[] = [];

  for (let r = 0; r < rows; r++) {
    let line = "";
    let colorLine = "";
    const r0 = Math.floor(r * fy);
    const r1 = Math.max(r0 + 1, Math.floor((r + 1) * fy));
    for (let c = 0; c < cols; c++) {
      const c0 = Math.floor(c * fx);
      const c1 = Math.max(c0 + 1, Math.floor((c + 1) * fx));
      let ink = 0;
      let levelSum = 0;
      const colorCount = new Map<string, number>();
      for (let sr = r0; sr < r1; sr++) {
        const row = sprite.grid[sr] ?? "";
        const colorRow = sprite.colorGrid[sr] ?? "";
        for (let sc = c0; sc < c1; sc++) {
          const code = row.charCodeAt(sc);
          if (code < 49 || code > 57) continue;
          ink += 1;
          levelSum += code - 49;
          const col = colorRow[sc] ?? "a";
          colorCount.set(col, (colorCount.get(col) ?? 0) + 1);
        }
      }
      const area = (r1 - r0) * (c1 - c0);
      if (ink / area < 0.35) {
        line += " ";
        colorLine += " ";
        continue;
      }
      line += String.fromCharCode(49 + Math.round(levelSum / ink));
      let best = "a";
      let bestN = -1;
      for (const [k, n] of colorCount) {
        if (n > bestN) {
          best = k;
          bestN = n;
        }
      }
      colorLine += best;
    }
    grid.push(line);
    colorGrid.push(colorLine);
  }

  return { cols, rows, aspect: sprite.aspect, palette: sprite.palette, grid, colorGrid };
}
