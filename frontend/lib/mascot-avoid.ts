/**
 * Collision rule for the mascot speech bubble: the tip is optional, the page's buttons are not.
 * When the bubble's box would sit on top of any control outside the mascot widget, the bubble steps
 * aside (hidden, no pointer events) instead of covering or intercepting clicks on that control.
 */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** True when the two boxes overlap, treating each box as `margin` px larger on every side. */
export function boxesOverlap(a: Box, b: Box, margin = 0): boolean {
  return !(
    a.right + margin <= b.left - margin ||
    b.right + margin <= a.left - margin ||
    a.bottom + margin <= b.top - margin ||
    b.bottom + margin <= a.top - margin
  );
}

/** True when `bubble` overlaps any of `controls` (empty boxes are ignored). */
export function bubbleCoversControl(bubble: Box, controls: readonly Box[], margin = 6): boolean {
  if (bubble.right <= bubble.left || bubble.bottom <= bubble.top) return false;
  return controls.some(
    (c) => c.right > c.left && c.bottom > c.top && boxesOverlap(bubble, c, margin),
  );
}

const CONTROL_SELECTOR =
  'button, a[href], [role="button"], input:not([type="hidden"]), select, textarea, summary';

/** Boxes of the visible page controls that are not part of the mascot widgets or chat panels. */
export function collectPageControlBoxes(doc: Document): Box[] {
  const boxes: Box[] = [];
  const view = doc.defaultView;
  if (!view) return boxes;
  doc.querySelectorAll<HTMLElement>(CONTROL_SELECTOR).forEach((el) => {
    if (el.closest('[data-pond-ui="true"]')) return;
    const style = view.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    // Only controls that are on screen can be covered.
    if (r.bottom < 0 || r.top > view.innerHeight || r.right < 0 || r.left > view.innerWidth) return;
    boxes.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  });
  return boxes;
}
