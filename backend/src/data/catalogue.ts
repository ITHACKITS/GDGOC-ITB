import providersJson from "@/data/dataset/providers.json";
import sourcesJson from "@/data/dataset/sources.json";
import rulesJson from "@/data/dataset/rules.json";
import { LIGHT_CYCLES, LIGHT_MANIFEST, LIGHT_SCHEMES } from "./light";
import {
  type Cycle,
  type DatasetManifest,
  type Provider,
  type Rule,
  type Scheme,
  type Source,
} from "./schemas";

export interface Catalogue {
  manifest: DatasetManifest;
  providers: readonly Provider[];
  sources: readonly Source[];
  schemes: readonly Scheme[];
  cycles: readonly Cycle[];
  rules: readonly Rule[];
}

const MANIFEST: DatasetManifest = LIGHT_MANIFEST;
const PROVIDERS = providersJson as Provider[];
const SOURCES = sourcesJson as Source[];
const SCHEMES: Scheme[] = LIGHT_SCHEMES;
const CYCLES: Cycle[] = LIGHT_CYCLES;
const RULES = rulesJson as Rule[];

const PROVIDERS_BY_ID = new Map<string, Provider>(PROVIDERS.map((p) => [p.id, p]));
const SOURCES_BY_ID = new Map<string, Source>(SOURCES.map((s) => [s.id, s]));
const RULES_BY_ID = new Map<string, Rule>(RULES.map((r) => [r.id, r]));

const RULES_BY_SCHEME = new Map<string, readonly Rule[]>();
for (const scheme of SCHEMES) {
  RULES_BY_SCHEME.set(
    scheme.id,
    RULES.filter((r) => r.schemeId === scheme.id),
  );
}

const CATALOGUE: Catalogue = {
  manifest: MANIFEST,
  providers: PROVIDERS,
  sources: SOURCES,
  schemes: SCHEMES,
  cycles: CYCLES,
  rules: RULES,
};

export function getCatalogue(): Catalogue {
  return CATALOGUE;
}

export function getRulesForScheme(schemeId: string): readonly Rule[] {
  return RULES_BY_SCHEME.get(schemeId) ?? [];
}

export function getRuleById(id: string): Rule | undefined {
  return RULES_BY_ID.get(id);
}

export function getSourceById(id: string): Source | undefined {
  return SOURCES_BY_ID.get(id);
}

export function getProviderById(id: string): Provider | undefined {
  return PROVIDERS_BY_ID.get(id);
}

export * from "./light";
