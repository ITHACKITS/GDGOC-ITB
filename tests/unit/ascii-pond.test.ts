import { describe, expect, it } from "vitest";
import { koiTargetX, pondSegments } from "@/frontend/lib/ascii-pond";

describe("pondSegments", () => {
  it("splits the width into equal task segments separated by a gap", () => {
    const segs = pondSegments(3, 300, 6);
    expect(segs).toHaveLength(3);
    expect(segs[0].start).toBe(0);
    expect(segs[2].end).toBe(300);
    expect(segs[1].start - segs[0].end).toBe(6);
    expect(segs[0].end - segs[0].start).toBeCloseTo(segs[1].end - segs[1].start, 6);
  });

  it("returns nothing for an empty list", () => {
    expect(pondSegments(0, 300, 6)).toEqual([]);
  });
});

describe("koiTargetX", () => {
  const segs = pondSegments(4, 400, 6);

  it("waits at the start of the pond when nothing is done", () => {
    expect(koiTargetX(segs, 0, 60)).toBe(60);
  });

  it("swims to the end of the last finished segment", () => {
    expect(koiTargetX(segs, 2, 60)).toBe(segs[1].end);
  });

  it("stays inside the pond when everything is done", () => {
    expect(koiTargetX(segs, 4, 60)).toBe(400);
    expect(koiTargetX(segs, 9, 60)).toBe(400);
  });

  it("never puts the head before the koi's own length", () => {
    expect(koiTargetX(pondSegments(10, 400, 4), 1, 80)).toBe(80);
  });
});
