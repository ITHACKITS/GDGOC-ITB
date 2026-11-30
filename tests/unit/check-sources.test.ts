import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  getCatalogue,
  getChangedSourcesForScheme,
  getSourceChangeEntry,
  getSourceChanges,
  getSourceChangeStatus,
  isRuleSourceChanged,
  isSchemeSourceChanged,
} from "@/lib/data";
import {
  isPublicHttpsUrl,
  normalizeHtmlToText,
  runSourceCheck,
  sha256Hex,
} from "@/scripts/check-sources";

const EXPECTED_CHANGED_SOURCES = [
  "src-lpdp-share",
  "src-mext-guidelines-fy2027",
  "src-chevening-eligibility",
  "src-aminef-fulbright-masters",
  "src-aai-general-requirements",
] as const;

const EXPECTED_CHANGED_SCHEMES = [
  "lpdp-share",
  "mext-research",
  "chevening",
  "fulbright-masters",
  "australia-awards",
] as const;

const EXPECTED_CONTROL_SOURCES = [
  "src-lpdp-stem",
  "src-daad-epos-brochure-mirror",
] as const;

const EXPECTED_CONTROL_SCHEMES = ["lpdp-stem", "daad-epos"] as const;

describe("Step 5b source-change simulation checker", () => {
  it("flags EXACTLY the 5 edited fixtures as changed, 2 controls as unchanged, and every remaining source as unchecked", () => {
    const { report, latencyLog } = runSourceCheck({
      writeOutputs: false,
      checkedAt: "2026-11-20T00:00:00.000Z",
    });

    const allSources = getCatalogue().sources;
    expect(report.simulated).toBe(true);
    expect(report.entries).toHaveLength(allSources.length);

    expect(report.summary.total).toBe(allSources.length);
    expect(report.summary.changed).toBe(5);
    expect(report.summary.unchanged).toBe(2);
    expect(report.summary.unchecked).toBe(allSources.length - 7);

    const changedIds = report.entries
      .filter((e) => e.status === "changed")
      .map((e) => e.sourceId)
      .sort();
    expect(changedIds).toEqual([...EXPECTED_CHANGED_SOURCES].sort());

    const unchangedIds = report.entries
      .filter((e) => e.status === "unchanged")
      .map((e) => e.sourceId)
      .sort();
    expect(unchangedIds).toEqual([...EXPECTED_CONTROL_SOURCES].sort());

    // Every changed entry has distinct non-empty hashes, diffSummary, schemeIds, and simulated: true
    for (const entry of report.entries.filter((e) => e.status === "changed")) {
      expect(entry.simulated).toBe(true);
      expect(entry.baselineHash).toMatch(/^[0-9a-f]{64}$/);
      expect(entry.currentHash).toMatch(/^[0-9a-f]{64}$/);
      expect(entry.baselineHash).not.toBe(entry.currentHash);
      expect(entry.diffSummary).toBeTruthy();
      expect(entry.schemeIds.length).toBeGreaterThan(0);
      expect(typeof entry.latencyMs).toBe("number");
    }

    // Every control entry has identical hashes and no diffSummary
    for (const entry of report.entries.filter((e) => e.status === "unchanged")) {
      expect(entry.simulated).toBe(true);
      expect(entry.baselineHash).toMatch(/^[0-9a-f]{64}$/);
      expect(entry.currentHash).toBe(entry.baselineHash);
      expect(entry.diffSummary).toBeNull();
      expect(typeof entry.latencyMs).toBe("number");
    }

    // Every remaining source NOT in fixtures is strictly "unchecked" (never "unchanged")
    const fixtureIdSet = new Set<string>([
      ...EXPECTED_CHANGED_SOURCES,
      ...EXPECTED_CONTROL_SOURCES,
    ]);
    const remainingEntries = report.entries.filter((e) => !fixtureIdSet.has(e.sourceId));
    expect(remainingEntries.length).toBe(allSources.length - 7);
    for (const entry of remainingEntries) {
      expect(entry.status).toBe("unchecked");
      expect(entry.baselineHash).toBeNull();
      expect(entry.currentHash).toBeNull();
      expect(entry.diffSummary).toBeNull();
      expect(entry.simulated).toBe(false);
    }

    // Latency log records all 7 fixture checks and meets < 1 hour target
    expect(latencyLog.simulated).toBe(true);
    expect(latencyLog.perSource).toHaveLength(7);
    expect(latencyLog.underOneHourTargetMet).toBe(true);
    expect(latencyLog.maxSourceLatencyMs).toBeLessThan(60 * 60 * 1000);
  });

  it("ignores <script>/<style> blocks and extra whitespace when normalizing HTML", () => {
    const a = "<html><head><style>body{color:red}</style><script>const x=1;</script></head><body><p>Hello   world</p></body></html>";
    const b = "<html><body><p>Hello world</p></body></html>";
    expect(normalizeHtmlToText(a)).toBe("Hello world");
    expect(sha256Hex(normalizeHtmlToText(a))).toBe(sha256Hex(normalizeHtmlToText(b)));
  });

  it("exposes accurate statuses per source and scheme via client-safe lib/data/changes.ts", () => {
    const report = getSourceChanges();
    const allSources = getCatalogue().sources;

    expect(report.simulated).toBe(true);
    expect(report.summary.changed).toBe(5);
    expect(report.summary.unchanged).toBe(2);
    expect(report.summary.unchecked).toBe(allSources.length - 7);

    for (const srcId of EXPECTED_CHANGED_SOURCES) {
      expect(getSourceChangeStatus(srcId)).toBe("changed");
      const entry = getSourceChangeEntry(srcId);
      expect(entry?.simulated).toBe(true);
      expect(entry?.diffSummary).toBeTruthy();
    }

    for (const srcId of EXPECTED_CONTROL_SOURCES) {
      expect(getSourceChangeStatus(srcId)).toBe("unchanged");
    }

    // Unchecked sources (including 403/browser/manual sources not in fixtures) report "unchecked"
    expect(getSourceChangeStatus("src-mext-embassy-id")).toBe("unchecked");
    expect(getSourceChangeStatus("src-daad-epos-official")).toBe("unchecked");
    expect(getSourceChangeStatus("src-manaaki-kemdiktisaintek")).toBe("unchecked");
    // Unknown IDs never report "unchanged"
    expect(getSourceChangeStatus("src-does-not-exist")).toBe("unchecked");

    // Scheme-level helpers
    for (const schemeId of EXPECTED_CHANGED_SCHEMES) {
      expect(isSchemeSourceChanged(schemeId)).toBe(true);
      const changed = getChangedSourcesForScheme(schemeId);
      expect(changed.length).toBe(1);
      expect(changed[0].status).toBe("changed");
    }

    for (const schemeId of EXPECTED_CONTROL_SCHEMES) {
      expect(isSchemeSourceChanged(schemeId)).toBe(false);
      expect(getChangedSourcesForScheme(schemeId)).toEqual([]);
    }

    // Unchecked Tier C schemes are not flagged as changed
    expect(isSchemeSourceChanged("manaaki-nz")).toBe(false);
    expect(isSchemeSourceChanged("turkiye-burslari")).toBe(false);

    // Rule-level helper
    expect(isRuleSourceChanged("lpdp-age-umum")).toBe(true);
    expect(isRuleSourceChanged("lpdp-stem-age-umum")).toBe(false);
    expect(isRuleSourceChanged("daad-degree-age")).toBe(false);
  });

  it("keeps backend/src/data/changes.ts strictly client-safe (no node:fs imports) and commits latency evidence", () => {
    const sourceCode = readFileSync(resolve("backend/src/data/changes.ts"), "utf8");
    expect(sourceCode).not.toMatch(/from\s+["'](?:node:)?fs["']|require\s*\(\s*["'](?:node:)?fs["']\s*\)/);

    const latencyLog = JSON.parse(
      readFileSync(resolve("docs/evidence/source-check-latency.json"), "utf8"),
    ) as { simulated: boolean; perSource: unknown[]; underOneHourTargetMet: boolean };
    expect(latencyLog.simulated).toBe(true);
    expect(latencyLog.perSource).toHaveLength(7);
    expect(latencyLog.underOneHourTargetMet).toBe(true);
  });

  it("enforces SSRF-safe public HTTPS filtering for --live source checks", () => {
    expect(isPublicHttpsUrl("https://lpdp.kemenkeu.go.id/en/beasiswa/")).toBe(true);
    expect(isPublicHttpsUrl("http://lpdp.kemenkeu.go.id/")).toBe(false);
    expect(isPublicHttpsUrl("https://localhost:3000/admin")).toBe(false);
    expect(isPublicHttpsUrl("https://127.0.0.1/")).toBe(false);
    expect(isPublicHttpsUrl("https://169.254.169.254/latest/meta-data/")).toBe(false);
    expect(isPublicHttpsUrl("https://192.168.1.10/")).toBe(false);
    expect(isPublicHttpsUrl("not-a-url")).toBe(false);
  });
});
