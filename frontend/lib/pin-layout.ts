/**
 * Collision-aware placement for map pins drawn in screen pixels.
 *
 * Every pin is a square tap target of `size` px. Pins are placed greedily in a fixed
 * order (so selecting a pin never makes the others jump): each takes its true anchor
 * if that spot is free, otherwise the nearest free spot on rings around the anchor
 * that stays inside the stage, clear of already placed pins and of overlay controls.
 * When nothing overlaps (zoomed in, wide screens) every pin stays on its anchor.
 */

export interface PinAnchor {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export interface PinRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface PlacedPin {
  readonly x: number;
  readonly y: number;
}

const RING_STEP = 4;

export function layoutPins(
  anchors: readonly PinAnchor[],
  stage: { readonly w: number; readonly h: number },
  size: number,
  obstacles: readonly PinRect[] = [],
): Map<string, PlacedPin> {
  const placed = new Map<string, PlacedPin>();
  if (stage.w <= 0 || stage.h <= 0) {
    for (const a of anchors) placed.set(a.id, { x: a.x, y: a.y });
    return placed;
  }

  const half = size / 2;
  const boxes: PinRect[] = [];
  const minX = half;
  const maxX = Math.max(half, stage.w - half);
  const minY = half;
  const maxY = Math.max(half, stage.h - half);
  const maxRadius = Math.hypot(stage.w, stage.h);

  const hits = (r: PinRect, o: PinRect) =>
    r.left < o.right && r.right > o.left && r.top < o.bottom && r.bottom > o.top;

  const isFree = (x: number, y: number) => {
    if (x < minX || x > maxX || y < minY || y > maxY) return false;
    const box = { left: x - half, top: y - half, right: x + half, bottom: y + half };
    for (const b of boxes) if (hits(box, b)) return false;
    for (const o of obstacles) if (hits(box, o)) return false;
    return true;
  };

  // Crowded pins claim spots first so the fan-out stays close to the dense cluster;
  // the sort is stable, so ties keep data order and selection never reshuffles pins.
  const crowding = new Map(
    anchors.map((a) => [
      a.id,
      anchors.filter((b) => b !== a && Math.abs(b.x - a.x) < size && Math.abs(b.y - a.y) < size).length,
    ]),
  );
  const ordered = [...anchors].sort((p, q) => (crowding.get(q.id) ?? 0) - (crowding.get(p.id) ?? 0));

  for (const a of ordered) {
    // Anchors slightly outside the stage start from the nearest in-bounds point.
    const ax = Math.min(maxX, Math.max(minX, a.x));
    const ay = Math.min(maxY, Math.max(minY, a.y));
    let spot: PlacedPin | null = isFree(ax, ay) ? { x: ax, y: ay } : null;

    for (let r = RING_STEP; !spot && r <= maxRadius; r += RING_STEP) {
      const samples = Math.max(8, Math.round((2 * Math.PI * r) / RING_STEP));
      let best: PlacedPin | null = null;
      let bestScore = Infinity;
      for (let k = 0; k < samples; k += 1) {
        const t = (k / samples) * 2 * Math.PI;
        const x = ax + r * Math.cos(t);
        const y = ay + r * Math.sin(t);
        if (!isFree(x, y)) continue;
        // On equal rings prefer horizontal moves: they keep the pin on its latitude band.
        const score = Math.abs(y - a.y) * 1.25 + Math.abs(x - a.x);
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
      spot = best;
    }

    const final = spot ?? { x: a.x, y: a.y };
    placed.set(a.id, final);
    boxes.push({ left: final.x - half, top: final.y - half, right: final.x + half, bottom: final.y + half });
  }

  return placed;
}
