import { describe, expect, it } from "vitest";
import {
  SWARM_CREW,
  inferRuleSwarmField,
  normalizeSwarmField,
  planCursorSwarm,
  sampleCursor,
  selectionLabel,
  swarmAreasForField,
  swarmCursorCount,
  swarmTiming,
  unionRect,
  type SwarmRect,
} from "@/lib/cursor-swarm";

const viewport = { x: 1440, y: 900 };
const origin = { x: 1384, y: 844 }; // where the chatbot launcher sits
const gpaRow: SwarmRect = { x: 220, y: 300, width: 640, height: 56 };
const testRow: SwarmRect = { x: 220, y: 380, width: 640, height: 56 };

const inside = (p: { x: number; y: number }, r: SwarmRect, pad = 6) =>
  p.x >= r.x - pad - 0.01 &&
  p.x <= r.x + r.width + pad + 0.01 &&
  p.y >= r.y - pad - 0.01 &&
  p.y <= r.y + r.height + pad + 0.01;

describe("cursor swarm plan", () => {
  it("sends the swarm only to the changed element", () => {
    const tm = swarmTiming("apply");
    const plan = planCursorSwarm({ targets: [gpaRow], origin, viewport, count: 14, kind: "apply", seed: 1 });
    expect(plan).toHaveLength(14);
    for (const c of plan) {
      // Every working stop lies on the target (or just around its edge)…
      const working = c.keys.filter((k) => k.t >= tm.flyIn - 1 && k.t <= tm.flyIn + tm.work);
      expect(working.length).toBeGreaterThan(1);
      for (const k of working) expect(inside(k, gpaRow)).toBe(true);
    }
  });

  it("starts at the chatbot and has left the screen when it ends", () => {
    const tm = swarmTiming("apply");
    const plan = planCursorSwarm({ targets: [gpaRow], origin, viewport, count: 10, kind: "apply", seed: 2 });
    for (const c of plan) {
      const s0 = sampleCursor(c, 0);
      expect(Math.hypot(s0.x - origin.x, s0.y - origin.y)).toBeLessThan(60);
      expect(sampleCursor(c, tm.total).opacity).toBe(0);
      expect(sampleCursor(c, tm.flyIn + tm.work / 2).opacity).toBe(1);
    }
  });

  it("shares the cursors out over several changed rows", () => {
    const plan = planCursorSwarm({ targets: [gpaRow, testRow], origin, viewport, count: 8, kind: "apply", seed: 3 });
    expect(new Set(plan.map((c) => c.target))).toEqual(new Set([0, 1]));
  });

  it("is the same swarm for the same seed, and nothing without a target", () => {
    const a = planCursorSwarm({ targets: [gpaRow], origin, viewport, count: 6, kind: "undo", seed: 42 });
    const b = planCursorSwarm({ targets: [gpaRow], origin, viewport, count: 6, kind: "undo", seed: 42 });
    expect(a).toEqual(b);
    expect(planCursorSwarm({ targets: [], origin, viewport, count: 6, kind: "apply" })).toEqual([]);
  });

  it("uses the crew colours and turns a few cursors into text carets", () => {
    const plan = planCursorSwarm({ targets: [gpaRow], origin, viewport, count: 14, kind: "apply", seed: 5 });
    const crew: string[] = SWARM_CREW.map((c) => c.color);
    expect(plan.every((c) => crew.includes(c.color))).toBe(true);
    expect(plan.some((c) => c.keys.some((k) => k.mode === "text"))).toBe(true);
  });

  it("keeps undo shorter than apply", () => {
    expect(swarmTiming("undo").total).toBeLessThan(swarmTiming("apply").total);
  });
});

describe("cursor swarm helpers", () => {
  it("labels a selection with its size, like a design tool", () => {
    expect(selectionLabel({ x: 0, y: 0, width: 428.4, height: 88.6 })).toBe("428 × 89");
  });

  it("selects round every changed row", () => {
    expect(unionRect([gpaRow, testRow])).toEqual({ x: 220, y: 300, width: 640, height: 136 });
    expect(unionRect([])).toBeNull();
  });

  it("finds the rule rows a dossier field feeds", () => {
    expect(swarmAreasForField("degree.gpa")).toEqual(["academic_standing"]);
    expect(swarmAreasForField("tests")).toEqual(["tests"]);
    expect(swarmAreasForField("citizenship")).toEqual(["eligibility"]);
    expect(swarmAreasForField(undefined)).toEqual([]);
  });

  it("sends fewer cursors on a phone", () => {
    expect(swarmCursorCount(390)).toBeLessThan(swarmCursorCount(1440));
  });

  it("classifies scholarship rules to exact dossier fields so GPA never hits degree-age or citizenship", () => {
    expect(
      inferRuleSwarmField({
        id: "lpdp-share-gpa-s2",
        area: "academic_standing",
        params: { type: "number_min", field: "degree.gpa", min: 3.0 },
      }),
    ).toBe("degree.gpa");

    expect(
      inferRuleSwarmField({
        id: "chev-degree-age",
        area: "academic_standing",
        params: { type: "date_before", field: "degree.completedOn" },
      }),
    ).toBe("degree.completedOn");

    expect(
      inferRuleSwarmField({
        id: "lpdp-share-english-ln",
        area: "tests",
        params: { type: "test_requirement" },
      }),
    ).toBe("tests");

    expect(
      inferRuleSwarmField({
        id: "chev-work-hours",
        area: "experience",
        params: { type: "hours_calculator" },
      }),
    ).toBe("work");

    expect(normalizeSwarmField("dateOfBirth")).toBe("birthDate");
    expect(normalizeSwarmField("degree.gpa")).toBe("degree.gpa");
    expect(normalizeSwarmField("englishScore")).toBe("tests");
  });
});
