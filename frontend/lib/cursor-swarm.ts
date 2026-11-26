// The cursor swarm that plays when the chatbot changes something on the page: a crew
// of coloured cursors flies in from the chatbot, works over the changed element (some
// as text carets, "typing"), then scatters. This module is the plan only (where each
// cursor is at each moment) so it can be tested without a browser.

export type SwarmRect = { x: number; y: number; width: number; height: number };
export type SwarmPoint = { x: number; y: number };
export type CursorMode = "arrow" | "text";
export type SwarmKind = "apply" | "undo";

export interface SwarmKeyframe {
  t: number;
  x: number;
  y: number;
  mode: CursorMode;
}

export interface SwarmCursor {
  id: number;
  color: string;
  target: number; // index into the targets the cursor works on
  keys: SwarmKeyframe[];
}

export interface SwarmTiming {
  flyIn: number;
  work: number;
  flyOut: number;
  total: number;
}

// The seven Overseas agents, one palette colour each, as the swarm's crew.
export const SWARM_CREW = [
  { initial: "P", name: "Postmaster", color: "#E0531F" },
  { initial: "I", name: "Inspector", color: "#64B5D6" },
  { initial: "P", name: "Planner", color: "#E8B84B" },
  { initial: "T", name: "Telegraphist", color: "#C98A7A" },
  { initial: "C", name: "Cartographer", color: "#379C95" },
  { initial: "E", name: "Examiner", color: "#C87A42" },
  { initial: "C", name: "Consul", color: "#F4ECE0" },
] as const;

export function swarmTiming(kind: SwarmKind): SwarmTiming {
  return kind === "undo"
    ? { flyIn: 380, work: 700, flyOut: 380, total: 1460 }
    : { flyIn: 620, work: 1500, flyOut: 520, total: 2640 };
}

export function swarmCursorCount(viewportWidth: number): number {
  return viewportWidth < 768 ? 7 : 14;
}

// Normalize any dossier/chat field name to its canonical DOM `data-swarm-field` token.
export function normalizeSwarmField(field: string | undefined): string | undefined {
  if (!field) return undefined;
  const trimmed = field.trim();
  if (!trimmed) return undefined;
  if (trimmed === "dateOfBirth" || trimmed === "birthDate") return "birthDate";
  if (trimmed === "degree.gpa" || trimmed === "gpa") return "degree.gpa";
  if (trimmed === "tests" || trimmed === "englishScore" || trimmed.startsWith("tests.")) return "tests";
  if (trimmed === "work" || trimmed.startsWith("work")) return "work";
  if (trimmed === "focusScheme" || trimmed === "focusSchemeId" || trimmed === "scheme") return "focusScheme";
  return trimmed;
}

// Classify a scholarship rule into the exact dossier field it evaluates so GPA edits
// target only GPA rules, IELTS edits target only language-test rules, etc.
export function inferRuleSwarmField(
  rule:
    | {
        id: string;
        area?: string;
        params?: Record<string, unknown>;
      }
    | undefined,
): string | undefined {
  if (!rule) return undefined;
  const id = rule.id.toLowerCase();
  const params = rule.params ?? {};
  const pType = typeof params.type === "string" ? params.type.toLowerCase() : "";
  const pField = typeof params.field === "string" ? params.field : "";

  if (pField === "degree.gpa" || pType === "number_min" || id.includes("gpa")) {
    return "degree.gpa";
  }
  if (
    rule.area === "tests" ||
    pType === "test_requirement" ||
    pType === "date_valid_on" ||
    id.includes("ielts") ||
    id.includes("toefl") ||
    id.includes("english") ||
    id.includes("language")
  ) {
    return "tests";
  }
  if (rule.area === "experience" || pType === "hours_calculator" || id.includes("work")) {
    return "work";
  }
  if (pField === "degree.completedOn" || id.includes("degree-age")) {
    return "degree.completedOn";
  }
  if (pType === "age_max_on_date" || pField === "birthDate" || id.includes("age")) {
    return "birthDate";
  }
  if (pField === "degree.level" || id.includes("degree")) {
    return "degree.level";
  }
  if (pField === "citizenship" || id.includes("citizen")) {
    return "citizenship";
  }
  if (pField === "residenceCountry" || id.includes("resident")) {
    return "residenceCountry";
  }
  return normalizeSwarmField(pField || undefined);
}

// Which rule rows a dossier field feeds, by the rule's `area`, so a GPA change swarms
// the GPA rules and an IELTS change the language-test rules.
export function swarmAreasForField(field: string | undefined): string[] {
  if (!field) return [];
  if (field.startsWith("degree")) return ["academic_standing"];
  if (field === "tests") return ["tests"];
  if (field === "citizenship" || field === "dateOfBirth" || field === "birthDate") return ["eligibility"];
  if (field.startsWith("work")) return ["experience"];
  return [];
}

export function selectionLabel(rect: SwarmRect): string {
  return `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
}

export function unionRect(rects: SwarmRect[]): SwarmRect | null {
  if (rects.length === 0) return null;
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.width));
  const y1 = Math.max(...rects.map((r) => r.y + r.height));
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

// Small deterministic generator, so a given seed always plans the same swarm.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A spot on or just around a target, where a cursor "works".
function spotOn(rect: SwarmRect, r: () => number): SwarmPoint {
  const pad = 6;
  return {
    x: rect.x - pad + r() * (rect.width + pad * 2),
    y: rect.y - pad + r() * (rect.height + pad * 2),
  };
}

// Where a cursor leaves: off the nearest edge, away from its target.
function exitFrom(rect: SwarmRect, viewport: SwarmPoint, r: () => number): SwarmPoint {
  const cx = rect.x + rect.width / 2;
  const cy = rect.y + rect.height / 2;
  const angle = r() * Math.PI * 2;
  const reach = Math.max(viewport.x, viewport.y);
  return { x: cx + Math.cos(angle) * reach, y: cy + Math.sin(angle) * reach };
}

export function planCursorSwarm(params: {
  targets: SwarmRect[];
  origin: SwarmPoint;
  viewport: SwarmPoint;
  count: number;
  kind: SwarmKind;
  seed?: number;
}): SwarmCursor[] {
  const { targets, origin, viewport, kind } = params;
  if (targets.length === 0) return [];
  const count = Math.max(1, Math.min(24, Math.round(params.count)));
  const tm = swarmTiming(kind);
  const r = rng(params.seed ?? 7);
  const cursors: SwarmCursor[] = [];

  for (let i = 0; i < count; i++) {
    const target = i % targets.length;
    const rect = targets[target];
    const typist = i % 5 === 2; // a few cursors turn into text carets while working
    const start = { x: origin.x + (r() - 0.5) * 80, y: origin.y + (r() - 0.5) * 80 };
    const delay = r() * 200;
    const keys: SwarmKeyframe[] = [
      { t: 0, ...start, mode: "arrow" },
      { t: delay, ...start, mode: "arrow" },
    ];
    const arrive = tm.flyIn + delay * 0.4;
    keys.push({ t: arrive, ...spotOn(rect, r), mode: typist ? "text" : "arrow" });
    let t = arrive;
    const workEnd = tm.flyIn + tm.work;
    while (t < workEnd - 120) {
      t = Math.min(workEnd, t + 240 + r() * 220);
      keys.push({ t, ...spotOn(rect, r), mode: typist ? "text" : "arrow" });
    }
    keys.push({ t: tm.total, ...exitFrom(rect, viewport, r), mode: "arrow" });
    cursors.push({ id: i, color: SWARM_CREW[i % SWARM_CREW.length].color, target, keys });
  }
  return cursors;
}

const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// Where a cursor is at time t (ms), and how visible.
export function sampleCursor(
  cursor: SwarmCursor,
  t: number,
): { x: number; y: number; mode: CursorMode; opacity: number } {
  const keys = cursor.keys;
  const last = keys[keys.length - 1];
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const span = b.t - a.t;
  const k = span > 0 ? easeInOut(Math.min(1, Math.max(0, (t - a.t) / span))) : 1;
  const fadeIn = Math.min(1, t / 140);
  const fadeOut = Math.min(1, Math.max(0, (last.t - t) / 260));
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    mode: k < 0.5 ? a.mode : b.mode,
    opacity: t >= last.t ? 0 : Math.min(fadeIn, fadeOut),
  };
}
