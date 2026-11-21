/**
 * Light slice of the catalogue for the initial /hall bundle: manifest, schemes and cycles only.
 * No rules, sources, providers or source-change data (those load lazily; see lib/hall-engine.ts).
 * `catalogue.ts` re-exports everything here, so `@/lib/data` consumers see the same API.
 */
import manifestJson from "@/data/dataset/manifest.json";
import schemesJson from "@/data/dataset/schemes.json";
import cyclesJson from "@/data/dataset/cycles.json";
import { ENGINE_VERSION, type Cycle, type CycleStatus, type DatasetManifest, type Scheme } from "./schemas";

export interface DatasetMeta {
  dataVersion: string;
  asOf: string;
  dataHash: string;
  shortHash: string;
  engineVersion: string;
  shippedSchemeCount: number;
  ruleCount: number;
  verifiedRuleCount: number;
}

export const LIGHT_MANIFEST = manifestJson as DatasetManifest;
export const LIGHT_SCHEMES = schemesJson as Scheme[];
export const LIGHT_CYCLES = cyclesJson as Cycle[];

const SCHEMES_BY_ID = new Map<string, Scheme>(LIGHT_SCHEMES.map((s) => [s.id, s]));
const CYCLES_BY_ID = new Map<string, Cycle>(LIGHT_CYCLES.map((c) => [c.id, c]));

export function getDatasetMeta(): DatasetMeta {
  return {
    dataVersion: LIGHT_MANIFEST.dataVersion,
    asOf: LIGHT_MANIFEST.asOf,
    dataHash: LIGHT_MANIFEST.dataHash,
    shortHash: LIGHT_MANIFEST.shortHash,
    engineVersion: ENGINE_VERSION,
    shippedSchemeCount: LIGHT_MANIFEST.shippedSchemeCount,
    ruleCount: LIGHT_MANIFEST.ruleCount,
    verifiedRuleCount: LIGHT_MANIFEST.verifiedRuleCount,
  };
}

export function getShippedSchemes(): readonly Scheme[] {
  return LIGHT_SCHEMES;
}

export function getSchemeById(id: string): Scheme | undefined {
  return SCHEMES_BY_ID.get(id);
}

export function getCycleById(id: string): Cycle | undefined {
  return CYCLES_BY_ID.get(id);
}

export function getCurrentCycle(schemeId: string): Cycle | undefined {
  const scheme = SCHEMES_BY_ID.get(schemeId);
  return scheme ? CYCLES_BY_ID.get(scheme.currentCycleId) : undefined;
}

export function getReferenceCycle(schemeId: string): Cycle | undefined {
  const scheme = SCHEMES_BY_ID.get(schemeId);
  return scheme ? CYCLES_BY_ID.get(scheme.referenceCycleId) : undefined;
}

export const DRAWER_CONDITION_ORDER: Record<CycleStatus, number> = {
  open: 0,
  expected: 1,
  unconfirmed: 2,
  closed: 3,
};

/**
 * Sorts schemes in Stamp Drawer default order (desain.md §11.2 & spec §0.14 D-14):
 * condition (Open, Expected, Unconfirmed, Closed), then alphabetical by shortName.
 */
export function sortSchemesForDrawer(
  schemes: readonly Scheme[],
  getStatus: (scheme: Scheme) => CycleStatus,
): Scheme[] {
  return [...schemes].sort((a, b) => {
    const diff = DRAWER_CONDITION_ORDER[getStatus(a)] - DRAWER_CONDITION_ORDER[getStatus(b)];
    if (diff !== 0) return diff;
    return a.shortName.localeCompare(b.shortName, "en");
  });
}
