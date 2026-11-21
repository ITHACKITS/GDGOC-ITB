/**
 * Compiles data/research/schemes.json into client-safe, held-filtered JSON files in data/dataset/:
 *   providers.json, sources.json, schemes.json, cycles.json, rules.json, held.json, manifest.json
 *
 * Per spec §0.11 & §0.14 D-4:
 * - Held schemes (ships: false) are written ONLY to held.json and excluded from client-imported files.
 * - dataHash is the SHA-256 of canonicalized data/research/schemes.json (deterministic sorted keys).
 * - Never invents or sets verifiedAt / verifiedBy.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SeedDatasetSchema, type DatasetManifest } from "../backend/src/data/schemas";
import { isRuleHumanVerified } from "../backend/src/data/stamp";

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map(canonicalJson).join(",") + "]";
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return "{" + keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(",") + "}";
}

export function computeDataHash(rawObj: unknown): string {
  return createHash("sha256").update(canonicalJson(rawObj), "utf8").digest("hex");
}

export function buildDataset(
  seedPath = resolve("data/research/schemes.json"),
  outDir = resolve("data/dataset"),
): DatasetManifest {
  const rawJson = JSON.parse(readFileSync(seedPath, "utf8")) as unknown;
  const parsed = SeedDatasetSchema.parse(rawJson);
  const dataHash = computeDataHash(rawJson);

  const shippedSchemes = parsed.schemes.filter((s) => s.ships);
  const heldSchemes = parsed.schemes.filter((s) => !s.ships);
  const shippedSchemeIds = new Set(shippedSchemes.map((s) => s.id));

  const shippedCycles = parsed.cycles.filter((c) => shippedSchemeIds.has(c.schemeId));
  const heldCycles = parsed.cycles.filter((c) => !shippedSchemeIds.has(c.schemeId));

  const shippedRules = parsed.rules.filter((r) => shippedSchemeIds.has(r.schemeId));

  const shippedProviderIds = new Set(shippedSchemes.map((s) => s.providerId));
  const shippedProviders = parsed.providers.filter((p) => shippedProviderIds.has(p.id));
  const heldProviders = parsed.providers.filter((p) => !shippedProviderIds.has(p.id));

  const shippedSourceIds = new Set<string>();
  for (const c of shippedCycles) {
    for (const sid of c.sourceIds) shippedSourceIds.add(sid);
  }
  for (const r of shippedRules) {
    shippedSourceIds.add(r.sourceId);
  }
  const shippedSources = parsed.sources.filter((s) => shippedSourceIds.has(s.id));
  const heldSources = parsed.sources.filter((s) => !shippedSourceIds.has(s.id));

  const countsByScheme: Record<string, number> = {};
  for (const s of shippedSchemes) {
    countsByScheme[s.id] = shippedRules.filter((r) => r.schemeId === s.id).length;
  }

  const verifiedRuleCount = shippedRules.filter((r) => isRuleHumanVerified(r)).length;

  const manifest: DatasetManifest = {
    dataVersion: parsed.dataVersion,
    asOf: parsed.asOf,
    dataHash,
    shortHash: dataHash.slice(0, 8),
    shippedSchemeCount: shippedSchemes.length,
    heldSchemeCount: heldSchemes.length,
    ruleCount: shippedRules.length,
    verifiedRuleCount,
    countsByScheme,
  };

  mkdirSync(outDir, { recursive: true });
  const write = (name: string, payload: unknown) => {
    writeFileSync(resolve(outDir, name), JSON.stringify(payload, null, 2) + "\n", "utf8");
  };

  write("providers.json", shippedProviders);
  write("sources.json", shippedSources);
  write("schemes.json", shippedSchemes);
  write("cycles.json", shippedCycles);
  write("rules.json", shippedRules);
  write("held.json", {
    schemes: heldSchemes,
    cycles: heldCycles,
    providers: heldProviders,
    sources: heldSources,
  });
  write("manifest.json", manifest);

  return manifest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = buildDataset();
  console.log(
    `build-dataset: ${manifest.dataVersion} (${manifest.shortHash}) — ${manifest.shippedSchemeCount} shipped, ${manifest.heldSchemeCount} held, ${manifest.ruleCount} rules, ${manifest.verifiedRuleCount} verified`,
  );
}
