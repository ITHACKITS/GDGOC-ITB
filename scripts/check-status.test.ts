import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compare, parseSpecStatus, type StatusFile } from "./check-status";

const spec = parseSpecStatus(readFileSync("docs/specs/overseas_enterprise_spec.md", "utf8"));
const file = JSON.parse(readFileSync("data/status.json", "utf8")) as StatusFile;

describe("status.json vs spec 0.17", () => {
  it("parses the spec table", () => {
    expect(spec.rows.length).toBeGreaterThan(30);
    expect(spec.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("is equal today", () => {
    expect(compare(spec, file)).toEqual([]);
  });
  it("detects a missing row and a changed status", () => {
    expect(compare(spec, { ...file, rows: file.rows.slice(1) }).length).toBeGreaterThan(0);
    const changed = structuredClone(file);
    changed.rows[3].status = changed.rows[3].status === "Done" ? "Planned" : "Done";
    expect(compare(spec, changed).join("\n")).toContain("status");
  });
  it("detects an asOf date drift between spec 0.17 and status.json", () => {
    const drifted = { ...file, asOf: "2026-01-01" };
    const errs = compare(spec, drifted);
    expect(errs.length).toBeGreaterThan(0);
    expect(errs.join("\n")).toContain("asOf");
  });
  it("uses only the four labels (plus bold Simulated) of 0.17", () => {
    for (const r of spec.rows) expect(r.status).toMatch(/Done|In progress|Planned|Simulated/);
  });
});
