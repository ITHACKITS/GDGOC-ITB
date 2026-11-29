import { describe, expect, it } from "vitest";
import { getCycleById } from "@/lib/data";
import { cycleStatus } from "@/lib/engine/dates";
import { computeAgentOutputs } from "@/components/workspace-runtime";
import { getToday, setTodayOverride } from "@/components/workspace-static";

const dossier = {
  schemaVersion: 1 as const,
  id: "w9",
  label: "w9",
  synthetic: true as const,
  tests: [],
  work: [],
  flags: {},
  documentsReady: {},
  commitments: {},
};

function route(today: string) {
  return computeAgentOutputs({
    answers: { destination: "GB", degree: "Master", startYear: 2027 },
    dossier,
    focusSchemeId: "chevening",
    routeState: { chosenActionIds: [], doneStopIds: [] },
    today,
  });
}

describe("W9 close date without an opening date (Chevening)", () => {
  const cyc = getCycleById("chevening-2027-28")!;

  it("is open before the published close date, closed after", () => {
    expect(cyc.openAt).toBeUndefined();
    expect(cycleStatus(cyc, "2026-08-28T09:00:00Z")).toBe("open");
    expect(cycleStatus(cyc, "2026-10-05T09:00:00Z")).toBe("open");
    expect(cycleStatus(cyc, "2026-11-26T09:00:00Z")).toBe("closed");
  });

  it("far from the close date it is unconfirmed but the deadline is still a dated stop (W10 M4)", () => {
    expect(cycleStatus(cyc, "2026-04-21T09:00:00Z")).toBe("unconfirmed");
    const out = route("2026-04-21");
    const deadline = out.routeStops.find((s) => s.kind === "deadline");
    expect(deadline?.date).toBe("2026-10-06");
    expect(deadline?.label).toMatch(/opening date not published/);
    expect(out.routeStops.some((s) => s.kind === "last_cycle_reference")).toBe(false);
  });

  it("the route shows an upcoming deadline stop, not a last-cycle reference", () => {
    const out = route("2026-10-05");
    const deadline = out.routeStops.find((s) => s.kind === "deadline");
    expect(deadline?.date).toBe("2026-10-06");
    expect(deadline?.state).toBe("upcoming");
    expect(out.routeStops.some((s) => s.kind === "last_cycle_reference")).toBe(false);
  });

  it("days left to the close date are exact", () => {
    const days = (today: string) => {
      const d = route(today).routeStops.find((s) => s.kind === "deadline" && s.state === "upcoming");
      return d?.date ? Math.round((Date.parse(`${d.date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000) : null;
    };
    expect(days("2026-04-21")).toBe(168);
    expect(days("2026-08-28")).toBe(39);
    expect(days("2026-10-05")).toBe(1);
    expect(days("2026-10-06")).toBe(0);
  });

  it("after the close date it is a reference, never a deadline", () => {
    const out = route("2026-11-26");
    expect(out.routeStops.some((s) => s.kind === "last_cycle_reference")).toBe(true);
    expect(out.routeStops.some((s) => s.kind === "deadline" && s.state === "upcoming")).toBe(false);
  });
});

describe("W9 the office tabs use the real current date", () => {
  it("getToday is the real UTC day and honours the injectable override", () => {
    setTodayOverride(null);
    expect(getToday()).toBe(new Date().toISOString().slice(0, 10));
    setTodayOverride("2026-10-05");
    expect(getToday()).toBe("2026-10-05");
    setTodayOverride(null);
  });

  it("computeAgentOutputs without `today` follows getToday()", () => {
    const params = {
      answers: { destination: "GB", degree: "Master" as const, startYear: 2027 as const },
      dossier,
      focusSchemeId: "chevening",
      routeState: { chosenActionIds: [], doneStopIds: [] },
    };
    setTodayOverride("2026-10-05");
    try {
      const pinned = computeAgentOutputs(params);
      expect(pinned.routeStops.some((s) => s.kind === "deadline" && s.state === "upcoming")).toBe(true);
      setTodayOverride("2026-11-26");
      const later = computeAgentOutputs(params);
      expect(later.routeStops.some((s) => s.kind === "deadline" && s.state === "upcoming")).toBe(false);
    } finally {
      setTodayOverride(null);
    }
  });
});
