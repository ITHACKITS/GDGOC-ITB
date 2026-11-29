import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getRulesForScheme, getSchemeById, type Dossier } from "@/lib/data";
import { runCheck } from "@/lib/engine";
import { buildPackingList } from "@/lib/plan";

const base: Dossier = {
  schemaVersion: 1,
  id: "w9-planner",
  label: "w9",
  synthetic: true,
  citizenship: "ID",
  residenceCountry: "ID",
  birthDate: "2000-03-10",
  plan: { level: "S2", studyLocation: "overseas", criterion: "umum" },
  degree: { level: "S1", completedOn: "2022-07-15", firstCompletedOn: "2022-07-15", gpa: { value: "3.70", scale: "4.0" } },
  tests: [],
  work: [],
  flags: {},
  documentsReady: {},
  commitments: {},
};

function listFor(schemeId: string, dossier: Dossier) {
  const scheme = getSchemeById(schemeId)!;
  const rules = getRulesForScheme(schemeId);
  const check = runCheck(schemeId, dossier, { asOfDate: "2026-11-26" });
  return { check, list: buildPackingList(check, scheme, rules, dossier), rules };
}

describe("W9 Planner", () => {
  it("a DEPENDS_ON_SCORE rule becomes a prepare/verify item with its own action id", () => {
    // A test that does not reach the minimum: the validity rule cannot be judged yet.
    const dossier: Dossier = { ...base, tests: [{ test: "IELTS", score: "4.5", scale: "0-9" }] };
    const { check, list, rules } = listFor("lpdp-share", dossier);
    const dependent = check.verdicts.filter((v) => v.reasonCode === "DEPENDS_ON_SCORE");
    expect(dependent.length, "fixture must produce a DEPENDS_ON_SCORE verdict").toBeGreaterThan(0);
    for (const v of dependent) {
      const item = list.items.find((i) => i.ruleId === v.ruleId);
      expect(item, v.ruleId).toBeDefined();
      expect(item!.actionId).toBe(`prepare-${v.ruleId}`);
      expect(item!.kind).toBe("verify_official");
      expect(item!.verdictStatus).toBe("unknown");
      expect(item!.label).toContain(rules.find((r) => r.id === v.ruleId)!.statement);
    }
    const ids = list.items.map((i) => i.actionId);
    expect(new Set(ids).size, "no duplicate action ids").toBe(ids.length);
  });

  it("an unknown input (no test date) yields a find-out item, never silence", () => {
    const dossier: Dossier = { ...base, tests: [{ test: "IELTS", score: "7.5", scale: "0-9" }] };
    const { check, list } = listFor("lpdp-share", dossier);
    const missing = check.verdicts.filter((v) => v.status === "unknown" && v.inputsNeeded?.includes("tests.takenOn"));
    expect(missing.length).toBeGreaterThan(0);
    for (const v of missing) expect(list.items.some((i) => i.ruleId === v.ruleId)).toBe(true);
  });

  it("the To-do tab no longer injects canned tasks and shows an honest empty state", () => {
    const src = readFileSync(path.resolve(__dirname, "../../frontend/components/AgentDetailView.tsx"), "utf8");
    expect(src).not.toMatch(/todo-default-(?:portal|docs|submit)/);
    expect(src).toContain('data-testid="planner-empty"');
  });

  it("the budget fallback and timeline fallback carry no unsourced figure", () => {
    const src = readFileSync(path.resolve(__dirname, "../../frontend/app/api/run/route.ts"), "utf8");
    expect(src).not.toMatch(/USD 220/);
    expect(src).not.toMatch(/IDR 3,5/);
    expect(src).not.toMatch(/3 months before call opening/);
  });

  it("MEXT cost table and funding profile agree with the dataset (143,000 / 144,000 / 145,000)", () => {
    const lc = readFileSync(path.resolve(__dirname, "../../frontend/lib/living-costs.ts"), "utf8");
    expect(lc).toContain('localStipendMonthly: "JPY 144,000"');
    expect(lc).not.toContain("JPY 146,000");
    const schemes = readFileSync(path.resolve(__dirname, "../../data/dataset/schemes.json"), "utf8");
    expect(schemes).toMatch(/143,000 research \/ 144,000 master's \/ 145,000 doctoral/);
  });
});
