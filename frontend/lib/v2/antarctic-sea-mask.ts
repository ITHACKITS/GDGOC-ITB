import { ANTARCTIC_ASCII_PANORAMA } from "./antarctic-ascii-data";

/**
 * Open-water mask for the 360x104 Antarctic panorama.
 *
 * The quantized photo uses the same navy palette entries for the Emperor
 * Penguins' backs and for the polar sea, so a colour test alone lets the
 * animated water bleed onto the birds. The mask therefore combines:
 *   1. a colour test for sea-blue cells,
 *   2. hand-placed ellipses around the six penguins (feathered edges),
 *   3. a floor cut-off for the left ice floe, and
 *   4. removal of small disconnected blobs (shadows inside snow).
 */

export const SEA_ROW_MIN = 34;
export const SEA_ROW_MAX = 103;

/** [centerCol, centerRow, radiusCols, radiusRows] in panorama cells. */
export const PENGUIN_EXCLUSIONS: ReadonlyArray<readonly [number, number, number, number]> = [
  [16, 42, 8, 19],
  [36, 40, 10, 22],
  [53, 49, 8.5, 11],
  [79, 48, 12.5, 26],
  [93, 62, 6.5, 10],
  [107, 60, 11, 18.5],
];

const FEATHER_CELLS = 1.6;
const MIN_COMPONENT_CELLS = 14;
/** Left of this column the ice floe starts at LEFT_FLOE_ROW; nothing below is sea. */
const LEFT_FLOE_COL = 132;
const LEFT_FLOE_ROW = 60;

function decodeColorIdx(ch: string | undefined): number {
  if (!ch) return -1;
  const code = ch.charCodeAt(0);
  if (code >= 97 && code <= 122) return code - 97;
  if (code >= 65 && code <= 70) return 26 + (code - 65);
  return -1;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Returns a cols*rows alpha array (0..255): 255 = open water that may receive
 * animated reflections, 0 = penguins, snow, glaciers or sky.
 */
export function computeAntarcticSeaAlpha(): Uint8Array {
  const P = ANTARCTIC_ASCII_PANORAMA;
  const W = P.cols;
  const H = P.rows;
  const maxRow = Math.min(SEA_ROW_MAX, H - 1);
  const raw = new Uint8Array(W * H);

  for (let r = SEA_ROW_MIN; r <= maxRow; r++) {
    const rowStr = P.colorGrid[r];
    for (let c = 0; c < W; c++) {
      if (c < LEFT_FLOE_COL && r > LEFT_FLOE_ROW) continue;
      const idx = decodeColorIdx(rowStr[c]);
      if (idx < 0 || idx >= P.palette.length) continue;
      const [r0, g0, b0] = P.palette[idx];
      if (b0 - r0 >= 28 && b0 >= 70 && r0 <= 88 && g0 <= 132) raw[r * W + c] = 1;
    }
  }

  // Hard-remove the penguin cores before the connectivity pass.
  for (const [cx, cy, rx, ry] of PENGUIN_EXCLUSIONS) {
    const c0 = Math.max(0, Math.floor(cx - rx));
    const c1 = Math.min(W - 1, Math.ceil(cx + rx));
    const r0 = Math.max(0, Math.floor(cy - ry));
    const r1 = Math.min(H - 1, Math.ceil(cy + ry));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const dx = (c + 0.5 - cx) / rx;
        const dy = (r + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) raw[r * W + c] = 0;
      }
    }
  }

  // Drop small 4-connected blobs (snow shadows, single navy flecks).
  const seen = new Uint8Array(W * H);
  const stack: number[] = [];
  const comp: number[] = [];
  for (let start = 0; start < raw.length; start++) {
    if (!raw[start] || seen[start]) continue;
    comp.length = 0;
    stack.push(start);
    seen[start] = 1;
    while (stack.length > 0) {
      const p = stack.pop() as number;
      comp.push(p);
      const pc = p % W;
      const neighbours = [
        pc > 0 ? p - 1 : -1,
        pc < W - 1 ? p + 1 : -1,
        p >= W ? p - W : -1,
        p < W * (H - 1) ? p + W : -1,
      ];
      for (const n of neighbours) {
        if (n >= 0 && raw[n] && !seen[n]) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    if (comp.length < MIN_COMPONENT_CELLS) {
      for (const p of comp) raw[p] = 0;
    }
  }

  const alpha = new Uint8Array(W * H);
  for (let p = 0; p < raw.length; p++) {
    if (!raw[p]) continue;
    const c = p % W;
    const r = (p - c) / W;
    let a = 1;
    for (const [cx, cy, rx, ry] of PENGUIN_EXCLUSIONS) {
      const dx = (c + 0.5 - cx) / rx;
      const dy = (r + 0.5 - cy) / ry;
      const q = Math.sqrt(dx * dx + dy * dy);
      const outside = (q - 1) * Math.min(rx, ry);
      if (outside < FEATHER_CELLS) a = Math.min(a, smoothstep(0, FEATHER_CELLS, outside));
    }
    alpha[p] = Math.round(a * 255);
  }
  return alpha;
}
