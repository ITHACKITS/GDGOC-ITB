"use client";

import { useEffect, useRef } from "react";
import { WORLD_THEME_PALETTES, useTimeTheme, type TimeOfDayTheme } from "@/lib/time-theme";
import { koiTargetX, pondSegments } from "@/frontend/lib/ascii-pond";

/**
 * To do progress as an ASCII koi pond. Same technique as the /start pond (AsciiKoiPondCanvas):
 * a 20-node follow-the-leader spine with an anatomical width profile, kohaku blotch pattern,
 * luminous mosaic tiles with an inner glyph for the body and coloured glyphs for flanks and fins,
 * plus expanding ASCII ripples. Finished task segments are lit, rippling water; open ones are calm.
 * A small school swims in it: the kohaku leads to the end of the latest finished task while two
 * smaller koi wander the pond. Every koi steers with eased speed and a limited turn rate, its body
 * trails its head (follow-the-leader) and its cell lattice moves with it, so motion stays smooth.
 * Purely visual: the clickable segments and the screen-reader count are DOM.
 */

type Rgb = readonly [number, number, number];

export interface AsciiKoiProgressProps {
  /** Done state of each task, in list order. */
  readonly done: readonly boolean[];
  readonly reducedMotion: boolean;
}

const CELL = 5;
const GAP = 6;
const NODES = 20;
const GLYPHS = "@#%WM8x+=*:.~-";
const WIDTH_PROFILE = [
  5.2, 10.6, 14.4, 16.8, 17.5, 16.5, 14.8, 13.0, 11.2, 9.5, 8.0, 6.6, 5.3, 4.2, 3.4, 3.0, 3.6, 6.6, 10.4, 13.8,
] as const;

const KOI_WHITE: Rgb = [248, 248, 245];
const KOI_VERMILION: Rgb = [240, 74, 28];
const FIN_SILVER: Rgb = [168, 178, 196];
const KOI_GOLD: Rgb = [244, 186, 72];

type KoiKind = "kohaku" | "yamabuki" | "tancho";

interface Koi {
  kind: KoiKind;
  /** body length relative to the lead koi */
  size: number;
  nodes: Array<{ x: number; y: number }>;
  heading: number;
  speed: number;
  tx: number;
  ty: number;
  retarget: number;
  phase: number;
}

const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const clampTurn = (delta: number, max: number) => Math.max(-max, Math.min(max, delta));

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  clamp255(a[0] + (b[0] - a[0]) * t),
  clamp255(a[1] + (b[1] - a[1]) * t),
  clamp255(a[2] + (b[2] - a[2]) * t),
];
const lift = (a: Rgb, amt: number): Rgb => [clamp255(a[0] + amt), clamp255(a[1] + amt), clamp255(a[2] + amt)];
const css = (c: Rgb, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/** Atlas rows: 0 koi white, 1 vermilion, 2 fin silver, 3 lit water, 4 calm water, 5 dark inner glyph, 6 ripple, 7 gold. */
function buildAtlas(theme: TimeOfDayTheme, dpr: number): HTMLCanvasElement {
  const p = WORLD_THEME_PALETTES[theme];
  const isDay = p.asciiBrightDarken > 0.15;
  const rows: string[] = [
    css(KOI_WHITE),
    css(KOI_VERMILION),
    css(FIN_SILVER),
    css(mix(lift(p.gustLight, isDay ? 20 : 36), p.celestialHalo, 0.35), 0.95),
    css(lift(p.gustLight, isDay ? 10 : 26), isDay ? 0.5 : 0.6),
    "rgba(8, 9, 12, 0.34)",
    css(lift(p.sparkColor, 24), 0.95),
    css(KOI_GOLD),
  ];
  const c = document.createElement("canvas");
  c.width = Math.ceil(GLYPHS.length * CELL * dpr);
  c.height = Math.ceil(rows.length * CELL * dpr);
  const g = c.getContext("2d");
  if (!g) return c;
  g.scale(dpr, dpr);
  g.font = `700 ${CELL + 1}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  rows.forEach((color, r) => {
    g.fillStyle = color;
    for (let i = 0; i < GLYPHS.length; i++) g.fillText(GLYPHS[i], i * CELL + CELL / 2, r * CELL + CELL * 0.55);
  });
  return c;
}

const blotch = (u: number, v: number, cu: number, cv: number, ru: number, rv: number) => {
  const du = (u - cu) / ru;
  const dv = (v - cv) / rv;
  return Math.exp(-(du * du + dv * dv));
};

/** Body colour at (u along the body 0 head..1 tail, v across -1..1): [colour, atlas row]. */
function koiSkin(kind: KoiKind, u: number, v: number): [Rgb, number] {
  if (kind === "yamabuki") return [KOI_GOLD, 7];
  if (kind === "tancho") return blotch(u, v, 0.1, 0, 0.08, 0.42) > 0.5 ? [KOI_VERMILION, 1] : [KOI_WHITE, 0];
  const red = Math.max(blotch(u, v, 0.18, 0.1, 0.16, 0.72), blotch(u, v, 0.48, -0.15, 0.17, 0.68));
  return red > 0.46 ? [KOI_VERMILION, 1] : [KOI_WHITE, 0];
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  max: number;
}

export function AsciiKoiProgress({ done, reducedMotion }: AsciiKoiProgressProps) {
  const theme = useTimeTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ done, ripples: [] as Ripple[], prevDone: done });

  // New finished task: ripple from the middle of its segment.
  useEffect(() => {
    const prev = live.current.prevDone;
    const canvas = canvasRef.current;
    // under reduced motion a ripple could never spread and fade, so none are started
    if (canvas && !reducedMotion) {
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;
      const segs = pondSegments(done.length, w, GAP);
      done.forEach((d, i) => {
        if (d && !prev[i] && segs[i]) {
          live.current.ripples.push({ x: (segs[i].start + segs[i].end) / 2, y: h / 2, r: 2, max: 30 });
        }
      });
    }
    live.current.done = done;
    live.current.prevDone = done;
    if (reducedMotion) canvasRef.current?.dispatchEvent(new Event("koi-repaint"));
  }, [done, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const atlas = buildAtlas(theme, dpr);
    const palette = WORLD_THEME_PALETTES[theme];
    const waterLit = mix(palette.gustLight, palette.celestialHalo, 0.3);

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let hashes = new Float32Array(0);
    let school: Koi[] = [];
    let raf = 0;
    let visible = true;
    let last = 0;
    let time = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(width / CELL);
      rows = Math.ceil(height / CELL);
      hashes = new Float32Array(cols * rows);
      school = [];
      let seed = 2417;
      for (let i = 0; i < hashes.length; i++) {
        seed = (seed * 16807) % 2147483647;
        hashes[i] = seed / 2147483647;
      }
    };

    const glyph = (gIdx: number, row: number, px: number, py: number, alpha = 1) => {
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(atlas, gIdx * CELL * dpr, row * CELL * dpr, CELL * dpr, CELL * dpr, px, py, CELL, CELL);
      if (alpha < 1) ctx.globalAlpha = 1;
    };

    const draw = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      if (!reducedMotion) time += dt;
      const { done: d, ripples } = live.current;
      const segs = pondSegments(d.length, width, GAP);
      const koiLen = Math.min(92, Math.max(56, width * 0.17));
      const firstOpen = d.findIndex((x) => !x);
      const prefix = firstOpen === -1 ? d.length : firstOpen;
      const leadX = koiTargetX(segs, prefix, koiLen);
      if (school.length === 0) school = spawnSchool(koiLen, leadX);
      for (const koi of school) steer(koi, koi === school[0] ? leadX : null, koiLen, dt);

      ctx.clearRect(0, 0, width, height);

      // 1. Water: lit, rippling glyphs on finished segments; calm and sparse on open ones
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const x = col * CELL;
          const cx = x + CELL / 2;
          const seg = segs.findIndex((s) => cx >= s.start && cx <= s.end);
          if (seg < 0) continue;
          const hash = hashes[row * cols + col];
          const slow = Math.sin(time * 1.6 + hash * 6.283 + col * 0.35 + row * 0.5);
          const y = row * CELL;
          if (d[seg]) {
            if (hash > 0.72) {
              ctx.fillStyle = css(waterLit, 0.08 + (hash - 0.72) * 0.4);
              ctx.fillRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);
            }
            if (hash < 0.42 || (slow < -0.35 && hash < 0.7)) continue;
            const e = clamp01(0.55 + slow * 0.45);
            const gIdx = e > 0.8 ? 9 : e > 0.6 ? 7 : e > 0.4 ? 8 : 12; // * + = ~
            glyph(gIdx, 3, x, y, 0.55 + e * 0.45);
          } else {
            if (hash < 0.62 || slow < -0.2) continue;
            glyph(hash > 0.9 ? 13 : hash > 0.78 ? 10 : 11, 4, x, y); // - : .
          }
        }
      }

      // 2. Ripples spreading from a segment that was just finished
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        if (!reducedMotion) rp.r += dt * 34;
        if (rp.r > rp.max) {
          ripples.splice(i, 1);
          continue;
        }
        const fade = 1 - rp.r / rp.max;
        const steps = Math.max(8, Math.round(rp.r * 0.9));
        for (let k = 0; k < steps; k++) {
          const a = (k / steps) * Math.PI * 2;
          const px = Math.floor((rp.x + Math.cos(a) * rp.r * 1.6) / CELL) * CELL;
          const py = Math.floor((rp.y + Math.sin(a) * rp.r * 0.55) / CELL) * CELL;
          glyph(rp.r < 10 ? 9 : rp.r < 20 ? 10 : 11, 6, px, py, fade);
        }
      }

      // 3. Koi: followers first, the lead kohaku on top
      for (let k = school.length - 1; k >= 0; k--) drawKoi(school[k], koiLen * school[k].size);
    };

    const pondY = (frac: number) => Math.min(height - 12, Math.max(12, height * frac));

    const layStraight = (koi: Koi, x: number, y: number, len: number) => {
      const segLen = len / (NODES - 1);
      koi.nodes = Array.from({ length: NODES }, (_, i) => ({
        x: x - Math.cos(koi.heading) * segLen * i,
        y: y - Math.sin(koi.heading) * segLen * i,
      }));
    };

    const spawnSchool = (len: number, leadX: number): Koi[] => {
      const make = (kind: KoiKind, size: number, x: number, yFrac: number, heading: number, phase: number): Koi => {
        const koi: Koi = { kind, size, nodes: [], heading, speed: 0, tx: x, ty: pondY(yFrac), retarget: 0, phase };
        layStraight(koi, x, pondY(yFrac), len * size);
        return koi;
      };
      return [
        make("kohaku", 1, leadX, 0.5, 0, 0),
        make("yamabuki", 0.72, Math.max(len * 0.2, width * 0.7), 0.32, Math.PI, 1.7),
        make("tancho", 0.6, Math.max(len * 0.6, width * 0.92), 0.7, Math.PI, 3.4),
      ];
    };

    /** Ease toward a target with a capped turn rate; the body follows the head like a rope. */
    const steer = (koi: Koi, leadX: number | null, len: number, dt: number) => {
      const bodyLen = len * koi.size;
      const head = koi.nodes[0];
      const lead = leadX !== null;
      if (lead) {
        koi.tx = leadX;
        koi.ty = pondY(0.5) + Math.sin(time * 0.45) * 5;
      } else if (!reducedMotion) {
        koi.retarget -= dt;
        if (koi.retarget <= 0 || Math.hypot(koi.tx - head.x, koi.ty - head.y) < 10) {
          // long, mostly level legs across the pond, kept clear of the lead and the other koi
          const others = school.filter((o) => o !== koi).map((o) => o.nodes[0].x);
          let best = head.x;
          let bestScore = -1;
          for (let tries = 0; tries < 8; tries++) {
            const x = bodyLen * 0.5 + Math.random() * Math.max(1, width - bodyLen);
            const clear = Math.min(...others.map((ox) => Math.abs(ox - x)), width);
            const score = Math.min(clear, len * 1.2) + Math.min(Math.abs(x - head.x), width * 0.35);
            if (score > bestScore) {
              bestScore = score;
              best = x;
            }
          }
          koi.tx = best;
          koi.ty = pondY(0.3 + Math.random() * 0.4);
          koi.retarget = 3 + Math.random() * 3;
        }
      }
      if (reducedMotion) {
        live.current.ripples.length = 0;
        if (lead) {
          koi.heading = 0;
          layStraight(koi, leadX, pondY(0.5), bodyLen);
        }
        return;
      }
      const dx = koi.tx - head.x;
      const dy = koi.ty - head.y;
      const dist = Math.hypot(dx, dy);
      const cruise = lead ? 150 : 48;
      if (lead && dist < 16) {
        // arrived: hold station facing right, drifting gently onto the target instead of circling it
        koi.speed += (0 - koi.speed) * Math.min(1, dt * 3);
        koi.heading += clampTurn(angleDiff(koi.heading, 0), dt * 0.9);
        head.x += dx * Math.min(1, dt * 1.2);
        head.y += dy * Math.min(1, dt * 1.2);
      } else {
        const wanted = dist < 3 ? 0 : Math.min(cruise, dist * (lead ? 3 : 1.4) + 10);
        koi.speed += (wanted - koi.speed) * Math.min(1, dt * 4.5);
        const goal = dist > 6 ? Math.atan2(dy, dx) : koi.heading;
        const sway = Math.sin(time * (2.2 + koi.speed * 0.05) + koi.phase) * 0.36 * Math.min(1, koi.speed / 20 + 0.3);
        // turning radius never tighter than about half a body, so the koi arcs round instead of curling up
        const turnRate = Math.max(0.35, koi.speed / (bodyLen * 0.55));
        koi.heading += clampTurn(angleDiff(koi.heading, goal), dt * turnRate) + sway * dt;
        head.x += Math.cos(koi.heading) * koi.speed * dt;
        head.y += Math.sin(koi.heading) * koi.speed * dt;
      }
      head.y = Math.min(height - 6, Math.max(6, head.y));
      const segLen = bodyLen / (NODES - 1);
      for (let i = 1; i < NODES; i++) {
        const a = koi.nodes[i - 1];
        const n = koi.nodes[i];
        const ex = n.x - a.x;
        const ey = n.y - a.y;
        const m = Math.hypot(ex, ey) || 1;
        n.x = a.x + (ex / m) * segLen;
        n.y = a.y + (ey / m) * segLen;
      }
      // bending stiffness: each node eases toward the straight continuation of the segment ahead,
      // so the body relaxes into a gentle curve rather than holding a kink
      const k = Math.min(1, dt * 2.4);
      for (let i = 1; i < NODES; i++) {
        const a = koi.nodes[i - 1];
        const n = koi.nodes[i];
        const dirX = i > 1 ? koi.nodes[i - 2].x - a.x : Math.cos(koi.heading);
        const dirY = i > 1 ? koi.nodes[i - 2].y - a.y : Math.sin(koi.heading);
        const dm = Math.hypot(dirX, dirY) || 1;
        const idealX = a.x - (dirX / dm) * segLen;
        const idealY = a.y - (dirY / dm) * segLen;
        n.x += (idealX - n.x) * k;
        n.y += (idealY - n.y) * k;
        const ex = n.x - a.x;
        const ey = n.y - a.y;
        const m = Math.hypot(ex, ey) || 1;
        n.x = a.x + (ex / m) * segLen;
        n.y = a.y + (ey / m) * segLen;
      }
    };

    const drawKoi = (koi: Koi, len: number) => {
      const scale = len / ((NODES - 1) * 7.3);
      const effort = Math.min(1, koi.speed / 40);
      const beat = 4.4 + effort * 5;
      const amp = (2.2 + effort * 3) * koi.size;
      // travelling tail wave, perpendicular to the spine
      const nodes = koi.nodes.map((n, i) => {
        if (reducedMotion || i === 0) return { x: n.x, y: n.y };
        const prev = koi.nodes[i - 1];
        const tx = n.x - prev.x;
        const ty = n.y - prev.y;
        const m = Math.hypot(tx, ty) || 1;
        const tNorm = i / (NODES - 1);
        const w = Math.sin(time * beat + koi.phase - i * 0.42) * amp * tNorm * tNorm;
        return { x: n.x - (ty / m) * w, y: n.y + (tx / m) * w };
      });

      // soft shadow on the pond floor so the white body reads over lit water
      const mid = nodes[9];
      const r = len * 0.58;
      const sy = (mid.y + 3) / 0.42;
      const shadow = ctx.createRadialGradient(mid.x, sy, 1, mid.x, sy, r);
      shadow.addColorStop(0, "rgba(8, 9, 12, 0.5)");
      shadow.addColorStop(1, "rgba(8, 9, 12, 0)");
      ctx.save();
      ctx.scale(1, 0.42);
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(mid.x, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // The koi's own cell lattice is anchored to its head, so it glides instead of hopping cell to cell.
      const ox = ((nodes[0].x % CELL) + CELL) % CELL;
      const oy = ((nodes[0].y % CELL) + CELL) % CELL;
      const stamped = new Set<number>();
      const stamp = (x: number, y: number, rgb: Rgb, row: number, intensity: number, isFin: boolean) => {
        const gx = Math.floor((x - ox) / CELL);
        const gy = Math.floor((y - oy) / CELL);
        const key = (gy + 512) * 4096 + gx + 512;
        if (stamped.has(key)) return;
        stamped.add(key);
        const px = gx * CELL + ox;
        const py = gy * CELL + oy;
        const eff = clamp01(intensity);
        if (!isFin && eff > 0.62) {
          const shade = 0.72 + 0.34 * ((eff - 0.62) / 0.38);
          ctx.fillStyle = css([clamp255(rgb[0] * shade), clamp255(rgb[1] * shade), clamp255(rgb[2] * shade)]);
          ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
          glyph(Math.min(5, Math.floor((1 - (eff - 0.62) / 0.38) * 6)), 5, px, py);
        } else {
          const back = clamp01(eff * (isFin ? 0.22 : 0.36));
          if (back > 0.04) {
            ctx.fillStyle = css(rgb, back);
            ctx.fillRect(px + 0.5, py + 0.5, CELL - 1, CELL - 1);
          }
          glyph(6 + Math.min(5, Math.floor(clamp01(1 - eff / 0.62) * 6)), row, px, py, clamp01(0.28 + eff * 1.15));
        }
      };

      for (let i = 0; i < NODES; i++) {
        const node = nodes[i];
        const prev = i > 0 ? nodes[i - 1] : node;
        const next = i < NODES - 1 ? nodes[i + 1] : node;
        const tan = Math.atan2(prev.y - next.y, prev.x - next.x);
        const nx = -Math.sin(tan);
        const ny = Math.cos(tan);
        const u = i / (NODES - 1);
        const halfW = WIDTH_PROFILE[i] * scale;
        const isTail = i >= 17;
        const steps = Math.max(1, Math.ceil(halfW / (CELL * 0.56)));
        for (let st = -steps; st <= steps; st++) {
          const v = st / steps;
          if (i >= 18 && Math.abs(v) < (i === 19 ? 0.34 : 0.2)) continue;
          const [skin, row]: [Rgb, number] = isTail ? [FIN_SILVER, 2] : koiSkin(koi.kind, u, v);
          const cyl = Math.sqrt(Math.max(0.1, 1 - v * v * 0.86));
          const shimmer = 1 + 0.14 * Math.sin(u * 14 - time * 4.2 + v * 3.1 + koi.phase);
          const tailFade = isTail ? 0.44 - (i - 17) * 0.08 : 1;
          stamp(node.x + nx * v * halfW, node.y + ny * v * halfW, skin, row, cyl * shimmer * tailFade, isTail);
        }
      }
      // pectoral fins swept back from nodes 4..6, paddling a little
      const paddle = reducedMotion ? 0 : Math.sin(time * 3 + koi.phase) * 0.22;
      for (let i = 4; i <= 6; i++) {
        const node = nodes[i];
        const tan = Math.atan2(nodes[i - 1].y - nodes[i + 1].y, nodes[i - 1].x - nodes[i + 1].x);
        const baseHalfW = WIDTH_PROFILE[i] * scale;
        const finLen = (i === 5 ? 19 : 14) * scale;
        const finSteps = Math.max(2, Math.ceil(finLen / (CELL * 0.72)));
        for (const side of [-1, 1] as const) {
          const sweep = tan + side * (Math.PI * 0.5 + 0.68 + paddle);
          const nx = -Math.sin(tan) * side;
          const ny = Math.cos(tan) * side;
          for (let f = 1; f <= finSteps; f++) {
            const frac = f / finSteps;
            const fx = node.x + nx * baseHalfW * 0.72 + Math.cos(sweep) * finLen * frac;
            const fy = node.y + ny * baseHalfW * 0.72 + Math.sin(sweep) * finLen * frac;
            stamp(fx, fy, FIN_SILVER, 2, (0.48 - frac * 0.24) * (i === 5 ? 1 : 0.82), true);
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
    const repaint = () => draw(performance.now());
    canvas.addEventListener("koi-repaint", repaint);

    if (reducedMotion) draw(performance.now());
    else raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("koi-repaint", repaint);
    };
  }, [theme, reducedMotion]);

  return <canvas ref={canvasRef} className="ws-todo-pond" aria-hidden="true" />;
}
