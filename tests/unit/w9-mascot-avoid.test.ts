import { describe, expect, it } from "vitest";
import { boxesOverlap, bubbleCoversControl } from "../../frontend/lib/mascot-avoid";

const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });

describe("W9 mascot bubble steps aside from page controls", () => {
  it("detects overlap and near-overlap (margin) between boxes", () => {
    expect(boxesOverlap(box(0, 0, 10, 10), box(5, 5, 20, 20))).toBe(true);
    expect(boxesOverlap(box(0, 0, 10, 10), box(11, 0, 20, 10))).toBe(false);
    expect(boxesOverlap(box(0, 0, 10, 10), box(11, 0, 20, 10), 1)).toBe(true);
  });

  it("the bubble over a primary button (desktop bottom-right) must hide", () => {
    // 1280x900: bubble above the mascot, delegate button in the same corner.
    const bubble = box(1000, 700, 1252, 790);
    const delegate = box(1040, 740, 1200, 784);
    expect(bubbleCoversControl(bubble, [delegate])).toBe(true);
  });

  it("the bubble over a primary button (mobile bottom) must hide", () => {
    const bubble = box(120, 640, 374, 730);
    const cta = box(40, 700, 350, 748);
    expect(bubbleCoversControl(bubble, [cta])).toBe(true);
  });

  it("a bubble clear of every control stays visible", () => {
    const bubble = box(1000, 700, 1252, 790);
    expect(bubbleCoversControl(bubble, [box(20, 20, 200, 60), box(500, 300, 700, 340)])).toBe(false);
  });

  it("empty boxes and empty control lists never trigger", () => {
    expect(bubbleCoversControl(box(0, 0, 0, 0), [box(0, 0, 50, 50)])).toBe(false);
    expect(bubbleCoversControl(box(0, 0, 50, 50), [])).toBe(false);
    expect(bubbleCoversControl(box(0, 0, 50, 50), [box(10, 10, 10, 10)])).toBe(false);
  });
});

import { isImageHostAllowedByCsp } from "../../frontend/lib/scheme-media";

describe("W9 portal images the page CSP would block are never offered", () => {
  it("mirrors img-src: first-party, data/blob and Wikimedia only", () => {
    expect(isImageHostAllowedByCsp("/images/sources/chevening.png")).toBe(true);
    expect(isImageHostAllowedByCsp("data:image/png;base64,AAAA")).toBe(true);
    expect(isImageHostAllowedByCsp("https://upload.wikimedia.org/wikipedia/commons/a/a1/x.jpg")).toBe(true);
    expect(isImageHostAllowedByCsp("https://www.chevening.org/wp-content/themes/chevening/assets/images/og-img.png")).toBe(false);
    expect(isImageHostAllowedByCsp("https://evil.example/x.png")).toBe(false);
    expect(isImageHostAllowedByCsp("not a url")).toBe(false);
  });
});
