import { describe, expect, it } from "vitest";
import {
  SEA_GLYPHS,
  bezierAngle,
  bezierPoint,
  downsampleSprite,
  seaGlyphIndex,
} from "@/frontend/lib/ascii-sea";

const ARC = { p0: [48, 148], p1: [380, 28], p2: [712, 148] } as const;

describe("bezierPoint", () => {
  it("starts, peaks and ends where the timeline arc does", () => {
    expect(bezierPoint(ARC, 0)).toEqual({ x: 48, y: 148 });
    expect(bezierPoint(ARC, 0.5)).toEqual({ x: 380, y: 88 });
    expect(bezierPoint(ARC, 1)).toEqual({ x: 712, y: 148 });
  });
});

describe("bezierAngle", () => {
  it("is level at the apex, climbing on the left and falling on the right", () => {
    expect(bezierAngle(ARC, 0.5)).toBeCloseTo(0, 6);
    expect(bezierAngle(ARC, 0.1)).toBeLessThan(0);
    expect(bezierAngle(ARC, 0.9)).toBeGreaterThan(0);
  });
});

describe("downsampleSprite", () => {
  const sprite = {
    cols: 4,
    rows: 2,
    aspect: 2,
    palette: [
      [10, 10, 10],
      [200, 200, 200],
    ] as const,
    grid: ["13  ", "33 9"],
    colorGrid: ["aa  ", "ab b"],
  };

  it("keeps a block when most of it is ink, using its average level and most common colour", () => {
    const small = downsampleSprite(sprite, 2, 1);
    expect(small.cols).toBe(2);
    expect(small.rows).toBe(1);
    expect(small.grid[0][0]).toBe("3"); // levels 0,2,2,2 -> mean 1.5 -> rounds to 2 -> "3"
    expect(small.colorGrid[0][0]).toBe("a");
  });

  it("leaves a block empty when too little of it is ink", () => {
    const small = downsampleSprite(sprite, 2, 1);
    expect(small.grid[0][1]).toBe(" ");
  });

  it("keeps palette and aspect", () => {
    const small = downsampleSprite(sprite, 2, 1);
    expect(small.palette).toBe(sprite.palette);
    expect(small.aspect).toBe(2);
  });
});

describe("seaGlyphIndex", () => {
  it("always returns a valid glyph index", () => {
    for (const e of [0, 0.2, 0.5, 0.8, 1]) {
      for (const w of [-1, 0, 1]) {
        const idx = seaGlyphIndex(e, w);
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(SEA_GLYPHS.length);
      }
    }
  });

  it("uses calmer glyphs for low energy than for crests", () => {
    expect(seaGlyphIndex(0.05, 0)).toBeLessThan(seaGlyphIndex(0.95, 0));
  });
});
