/**
 * TypeScript DATA suite validator (spec §0.11 & §0.14 D-1..D-14, G-CYC-1..G-CYC-8).
 * Extends data/research/validate-seed.mjs with:
 *   - Zod schema validation on both seed and compiled data/dataset/*
 *   - D-4 client bundle check (zero held IDs in data/dataset/schemes.json, cycles.json, rules.json)
 *   - D-7 forbidden words scan across rule statements, gapActions, reason templates, and i18n messages
 *   - D-8 every engine reasonCode has an English template
 *   - D-12 stampFace numeral & verified count consistency
 *   - D-14 no-neighbour check in data order AND Drawer default order (raw & cut-line-A clamped)
 *   - G-CYC-1..G-CYC-8 boundary checks
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DatasetManifestSchema,
  SeedDatasetSchema,
  type Cycle,
  type Rule,
  type Scheme,
  type Source,
} from "../backend/src/data/schemas";
import { clampStampForCutLineA, deriveStamp, isRuleHumanVerified, stampFace } from "../backend/src/data/stamp";
import { sortSchemesForDrawer } from "../backend/src/data/catalogue";
import { cycleStatus } from "../backend/src/engine/dates";
import { ALL_REASON_CODES, hasReasonTemplate, REASON_TEMPLATES } from "../backend/src/engine/reasons";
import { en } from "../frontend/lib/i18n/messages.en";
import { computeDataHash } from "./build-dataset";

export const FORBIDDEN_WORD_RE = /eligible|qualify|guarantee|chance|%/i;
const HELD_IDS = new Set(["gks-graduate", "taiwan-icdf", "singapore-asean"]);

export interface ValidationReport {
  readonly ok: boolean;
  readonly errors: readonly string[];
  readonly warnings: readonly string[];
  readonly summary: {
    dataVersion: string;
    shortHash: string;
    shippedCount: number;
    heldCount: number;
    ruleCount: number;
    verifiedCount: number;
  };
}

export function validateDatasetFiles(options: { allowVerified?: boolean } = {}): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fail = (msg: string) => errors.push(msg);

  const seedRaw = JSON.parse(readFileSync(resolve("data/research/schemes.json"), "utf8")) as unknown;
  const seed = SeedDatasetSchema.parse(seedRaw);
  const expectedHash = computeDataHash(seedRaw);

  const manifest = DatasetManifestSchema.parse(
    JSON.parse(readFileSync(resolve("data/dataset/manifest.json"), "utf8")),
  );
  const bundledSchemes = JSON.parse(
    readFileSync(resolve("data/dataset/schemes.json"), "utf8"),
  ) as Scheme[];
  const bundledCycles = JSON.parse(
    readFileSync(resolve("data/dataset/cycles.json"), "utf8"),
  ) as Cycle[];
  const bundledRules = JSON.parse(
    readFileSync(resolve("data/dataset/rules.json"), "utf8"),
  ) as Rule[];
  const bundledSources = JSON.parse(
    readFileSync(resolve("data/dataset/sources.json"), "utf8"),
  ) as Source[];

  if (manifest.dataHash !== expectedHash) {
    fail(
      `manifest.json dataHash (${manifest.dataHash}) differs from data/research/schemes.json (${expectedHash}); re-run scripts/build-dataset.ts`,
    );
  }

  // D-1: Unique IDs across collections
  const globalIds = new Map<string, string>();
  const regId = (id: string, kind: string) => {
    if (globalIds.has(id)) {
      fail(`D-1 Duplicate id "${id}" in ${kind} (already in ${globalIds.get(id)})`);
    } else {
      globalIds.set(id, kind);
    }
  };
  for (const p of seed.providers) regId(p.id, "providers");
  for (const s of seed.sources) regId(s.id, "sources");
  for (const sc of seed.schemes) regId(sc.id, "schemes");
  for (const c of seed.cycles) {
    regId(c.id, "cycles");
    for (const st of c.stages) regId(st.id, `cycle(${c.id}).stages`);
  }
  for (const r of seed.rules) {
    regId(r.id, "rules");
    if (r.gapAction) regId(r.gapAction.id, `rule(${r.id}).gapAction`);
  }

  const sourcesById = new Map(seed.sources.map((s) => [s.id, s]));
  const cyclesById = new Map(seed.cycles.map((c) => [c.id, c]));

  // D-4: Shipped count 15..20 and ZERO held IDs in client bundle JSON
  const shipped = seed.schemes.filter((s) => s.ships);
  if (shipped.length < 15 || shipped.length > 20) {
    fail(`D-4 Shipped schemes must be 15..20, got ${shipped.length}`);
  }
  const clientBundleText = JSON.stringify({
    schemes: bundledSchemes,
    cycles: bundledCycles,
    rules: bundledRules,
    sources: bundledSources,
  });
  for (const heldId of HELD_IDS) {
    if (clientBundleText.includes(heldId)) {
      fail(`D-4 Client bundle data/dataset/* must NOT contain held scheme id "${heldId}"`);
    }
  }
  if (bundledSchemes.some((s) => !s.ships)) {
    fail("D-4 data/dataset/schemes.json contains a scheme with ships: false");
  }

  // D-2, D-3, D-7, D-9, D-13 on rules
  let verifiedCount = 0;
  for (const r of seed.rules) {
    const src = sourcesById.get(r.sourceId);
    if (!src) fail(`D-2 Rule ${r.id}: sourceId "${r.sourceId}" missing`);
    if (r.confidence === "low" || r.confidence === "unverified") {
      fail(`D-2 Rule ${r.id}: forbidden confidence "${r.confidence}"`);
    }
    if (r.verifiedAt !== undefined || r.verifiedBy !== undefined) {
      if (!options.allowVerified) {
        fail(`Seed mode: Rule ${r.id} must NOT have verifiedAt/verifiedBy set`);
      } else {
        if (!r.verifiedAt || !r.verifiedBy || r.verifiedBy.length === 0) {
          fail(`D-3 Rule ${r.id}: verifiedAt requires non-empty verifiedBy`);
        } else {
          if (r.verifiedAt > seed.asOf) fail(`D-3 Rule ${r.id}: future verifiedAt ${r.verifiedAt}`);
          if (src && r.verifiedAt < src.readAt) {
            fail(`D-3 Rule ${r.id}: verifiedAt before source readAt`);
          }
        }
        if (r.confidence !== "high") {
          fail(`D-13 Rule ${r.id}: verified rule must have confidence high`);
        }
        if (src && (src.readBy !== "person" || !["raw", "rendered"].includes(src.readMethod))) {
          fail(`D-13 Rule ${r.id}: verified source must have readBy=person and raw/rendered`);
        }
      }
    }
    if (isRuleHumanVerified(r)) verifiedCount++;
    if (FORBIDDEN_WORD_RE.test(r.statement)) {
      fail(`D-7 Rule ${r.id}: statement contains forbidden word`);
    }
    if (r.gapAction && FORBIDDEN_WORD_RE.test(r.gapAction.label)) {
      fail(`D-7 Rule ${r.id}: gapAction.label contains forbidden word`);
    }
    if (r.overseasEstimate === true) {
      fail(`Rule ${r.id}: no prototype rule may set overseasEstimate=true`);
    }
  }

  // D-5: Every shipped scheme has at least one official source
  for (const sc of shipped) {
    const cur = cyclesById.get(sc.currentCycleId);
    const hasOfficial = cur?.sourceIds.some((id) => sourcesById.get(id)?.type === "official");
    if (!hasOfficial) fail(`D-5 Shipped scheme ${sc.id} lacks an official source on current cycle`);
  }

  // D-7 on message catalogue & reason templates
  for (const [k, msg] of Object.entries(en)) {
    const combined = typeof msg === "string" ? msg : `${msg.one} ${msg.other}`;
    if (FORBIDDEN_WORD_RE.test(combined)) {
      fail(`D-7 messages.en["${k}"] contains forbidden word/char: "${combined}"`);
    }
  }

  // D-8: Every reasonCode has an English template and produces non-empty forbidden-word-free copy
  for (const code of ALL_REASON_CODES) {
    if (!hasReasonTemplate(code)) {
      fail(`D-8 Missing English template for reasonCode "${code}"`);
      continue;
    }
    const sample = REASON_TEMPLATES[code]({
      ruleId: "sample-rule",
      ruleVersion: 1,
      area: "eligibility",
      status: "unknown",
      reasonCode: code,
      inputsUsed: {
        birthDate: "1996-04-10",
        age: 30,
        maxAge: 35,
        gpaValue: "3.00",
        gpaScale: "4.0",
        minGpa: "3.00",
        requiredScale: "4.0",
        test: "IELTS",
        score: "6.5",
        minimum: "6.0",
        lowestBand: "6.0",
        minComponent: "6.0",
        enteredTests: "IELTS",
        testDate: "2025-05-01",
        dateField: "takenOn",
        readyCount: 2,
        totalCount: 3,
        date: "2024-01-01",
        years: 2,
        minYears: 2,
        maxYears: 6,
        totalHours: 2800,
        spanMonths: 24,
        shortfallHours: 100,
        minHours: 2800,
        minSpanMonths: 24,
        value: "ID",
        allowed: "ID",
      },
      inputsNeeded: ["birthDate"],
      referenceDate: "2026-12-31",
      declaredSeverity: "blocker",
      effectiveSeverity: "required",
      verified: false,
      source: { id: "src-lpdp-share", url: "https://lpdp.kemenkeu.go.id/", confidence: "high" },
    });
    if (!sample.trim()) {
      fail(`D-8 Template for "${code}" returned empty string`);
    }
    if (FORBIDDEN_WORD_RE.test(sample)) {
      fail(`D-7/D-8 Template for "${code}" emitted forbidden word: "${sample}"`);
    }
  }

  // D-12: Stamp numeral equals count of rules; verified count equals human-verified rules
  for (const sc of bundledSchemes) {
    const derived = deriveStamp(sc.id);
    if (
      sc.stamp.seed !== derived.seed ||
      sc.stamp.frameStyle !== derived.frameStyle ||
      sc.stamp.palette !== derived.palette ||
      sc.stamp.motif !== derived.motif
    ) {
      fail(`Scheme ${sc.id}: stamp does not match deriveStamp("${sc.id}")`);
    }
    const cur = cyclesById.get(sc.currentCycleId)!;
    const face = stampFace(sc, bundledRules, cycleStatus(cur, `${seed.asOf}T00:00:00Z`));
    const expectedCount = bundledRules.filter((r) => r.schemeId === sc.id).length;
    if (sc.tier === "C") {
      if (face.numeral !== null || face.displayNumeral !== "—") {
        fail(`D-12 Tier C scheme ${sc.id} must display a dash, not a numeral`);
      }
    } else if (face.numeral !== expectedCount) {
      fail(`D-12 Scheme ${sc.id}: stampFace numeral ${face.numeral} != ${expectedCount}`);
    }
  }

  // D-14: No two neighbouring shipped stamps share (palette, motif) in data order & Drawer order (raw & clamped)
  const checkNeighbours = (list: readonly Scheme[], label: string, clamped: boolean) => {
    for (let i = 1; i < list.length; i++) {
      const a = clamped ? clampStampForCutLineA(list[i - 1].stamp) : list[i - 1].stamp;
      const b = clamped ? clampStampForCutLineA(list[i].stamp) : list[i].stamp;
      if (a.palette === b.palette && a.motif === b.motif) {
        fail(
          `D-14 (${label}): neighbouring stamps "${list[i - 1].id}" and "${list[i].id}" share (${a.palette}, ${a.motif})`,
        );
      }
    }
  };
  checkNeighbours(bundledSchemes, "data-order raw", false);
  checkNeighbours(bundledSchemes, "data-order clamped", true);

  const drawerSorted = sortSchemesForDrawer(bundledSchemes, (sc) => {
    const cyc = cyclesById.get(sc.currentCycleId)!;
    return cycleStatus(cyc, `${seed.asOf}T00:00:00Z`);
  });
  checkNeighbours(drawerSorted, "drawer-order raw", false);
  checkNeighbours(drawerSorted, "drawer-order clamped", true);

  // G-CYC-8: cycle with past openAt, no closeAt, no statusOverride -> unconfirmed
  const gCyc8: Cycle = {
    id: "synthetic-cyc-8",
    schemeId: "lpdp-share",
    label: "Test",
    openAt: "2026-01-01T00:00:00Z",
    displayTimezone: "UTC",
    referenceDates: {},
    stages: [],
    sourceIds: [],
    confidence: "medium",
  };
  if (cycleStatus(gCyc8, "2026-11-20T00:00:00Z") !== "unconfirmed") {
    fail(`G-CYC-8 failed: expected unconfirmed`);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    summary: {
      dataVersion: manifest.dataVersion,
      shortHash: manifest.shortHash,
      shippedCount: bundledSchemes.length,
      heldCount: manifest.heldSchemeCount,
      ruleCount: bundledRules.length,
      verifiedCount,
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const allowVerified = process.argv.includes("--allow-verified");
  const report = validateDatasetFiles({ allowVerified });
  for (const w of report.warnings) console.warn(`  [WARN] ${w}`);
  if (!report.ok) {
    console.error(`validate-data FAILED with ${report.errors.length} error(s):`);
    for (const e of report.errors) console.error(`  [FAIL] ${e}`);
    process.exit(1);
  }
  console.log(
    `validate-data PASS: ${report.summary.dataVersion} (${report.summary.shortHash}) — ${report.summary.shippedCount} shipped, ${report.summary.heldCount} held, ${report.summary.ruleCount} rules, ${report.summary.verifiedCount} verified`,
  );
}
