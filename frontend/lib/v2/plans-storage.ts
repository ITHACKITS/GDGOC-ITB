import { isSchemeSourceChanged } from "@/lib/data/changes";
import type { StorageLike } from "@/lib/storage/local";
import {
  DESTINATION_OPTIONS,
  MAX_SAVED_PLANS,
  PlanSnapshotSchema,
  type KoiPattern,
  type PlanSnapshot,
  type StartAnswers,
} from "@/lib/v2/types";

export const PLANS_STORAGE_KEY = "overseas.v2.plans";
export const PLAN_LIMIT_ERROR = "20 plans saved. Delete one first.";

const KOI_PATTERNS: readonly KoiPattern[] = [
  "vermilion",
  "harbour",
  "teal",
  "gold",
] as const;

function getDefaultStorage(): StorageLike | null {
  try {
    if (
      typeof globalThis !== "undefined" &&
      "localStorage" in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getKoiPatternForDestination(destination: string): KoiPattern {
  const code = (destination || "ANY").toUpperCase();
  const explicitMap: Record<string, KoiPattern> = {
    GB: "vermilion",
    US: "harbour",
    AU: "teal",
    JP: "gold",
    DE: "vermilion",
    EU: "harbour",
    NZ: "teal",
    KR: "gold",
    HU: "vermilion",
    TR: "harbour",
    ID: "teal",
    ANY: "gold",
    GLOBAL: "gold",
  };
  if (explicitMap[code]) return explicitMap[code];
  let sum = 0;
  for (let i = 0; i < code.length; i++) {
    sum = (sum + code.charCodeAt(i)) % KOI_PATTERNS.length;
  }
  return KOI_PATTERNS[sum];
}

export function buildDefaultPlanName(answers: StartAnswers): string {
  const found = DESTINATION_OPTIONS.find(
    (d) => d.code === answers.destination.toUpperCase(),
  );
  const countryLabel =
    found && found.code !== "ANY" ? found.label : "Global";
  const degreeLabel = answers.degree === "PhD" ? "PhD" : "MSc";
  return `${countryLabel} ${degreeLabel} ${answers.startYear}`;
}

function stripForbiddenCvKeys(value: unknown): unknown {
  if (value === null || value === undefined || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(stripForbiddenCvKeys);
  }
  const obj = value as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (
      k === "cvText" ||
      k === "rawCvText" ||
      k === "pdfBytes" ||
      k === "rawPdf"
    ) {
      continue;
    }
    cleaned[k] = stripForbiddenCvKeys(v);
  }
  return cleaned;
}

export function loadPlans(
  storage: StorageLike | null = getDefaultStorage(),
): PlanSnapshot[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(PLANS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validPlans: PlanSnapshot[] = [];
    for (const item of parsed) {
      const stripped = stripForbiddenCvKeys(item);
      const res = PlanSnapshotSchema.safeParse(stripped);
      if (res.success) {
        validPlans.push({
          ...res.data,
          outOfDate:
            res.data.outOfDate ?? isSchemeSourceChanged(res.data.focusSchemeId),
        });
      }
    }
    return validPlans.slice(0, MAX_SAVED_PLANS);
  } catch {
    return [];
  }
}

export function getPlanById(
  id: string,
  storage: StorageLike | null = getDefaultStorage(),
): PlanSnapshot | null {
  const plans = loadPlans(storage);
  return plans.find((p) => p.id === id) ?? null;
}

export type SavePlanResult =
  | {
      readonly ok: true;
      readonly plan: PlanSnapshot;
      readonly plans: readonly PlanSnapshot[];
      readonly alreadySaved: boolean;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

/**
 * Persists a `PlanSnapshot` under `overseas.v2.plans` (`my critic.md` §c Screen 7).
 * - Strips any `cvText` / `rawPdf` properties recursively before validation and storage.
 * - Enforces the 20-plan maximum: a 21st distinct plan returns `{ ok: false, error: "20 plans saved. Delete one first." }`.
 * - Idempotent if the exact plan ID is already saved.
 */
export function savePlan(
  planInput: PlanSnapshot | (PlanSnapshot & Record<string, unknown>),
  storage: StorageLike | null = getDefaultStorage(),
): SavePlanResult {
  if (!storage) {
    return { ok: false, error: "Storage is not available in this browser." };
  }

  const stripped = stripForbiddenCvKeys(planInput);
  const validated = PlanSnapshotSchema.safeParse(stripped);
  if (!validated.success) {
    return { ok: false, error: "Invalid plan snapshot." };
  }

  const cleanPlan: PlanSnapshot = {
    ...validated.data,
    pattern:
      validated.data.pattern ||
      getKoiPatternForDestination(validated.data.answers.destination),
    outOfDate:
      validated.data.outOfDate ??
      isSchemeSourceChanged(validated.data.focusSchemeId),
  };

  const existing = loadPlans(storage);
  const existingIdx = existing.findIndex((p) => p.id === cleanPlan.id);

  if (existingIdx >= 0) {
    const nextPlans = [...existing];
    nextPlans[existingIdx] = cleanPlan;
    try {
      storage.setItem(PLANS_STORAGE_KEY, JSON.stringify(nextPlans));
      return {
        ok: true,
        plan: cleanPlan,
        plans: nextPlans,
        alreadySaved: true,
      };
    } catch {
      return { ok: false, error: "Could not write plan to browser storage." };
    }
  }

  if (existing.length >= MAX_SAVED_PLANS) {
    return {
      ok: false,
      error: PLAN_LIMIT_ERROR,
    };
  }

  const nextPlans = [cleanPlan, ...existing];
  try {
    storage.setItem(PLANS_STORAGE_KEY, JSON.stringify(nextPlans));
    return {
      ok: true,
      plan: cleanPlan,
      plans: nextPlans,
      alreadySaved: false,
    };
  } catch {
    return { ok: false, error: "Could not write plan to browser storage." };
  }
}

export function deletePlan(
  id: string,
  storage: StorageLike | null = getDefaultStorage(),
): { readonly ok: true; readonly plans: readonly PlanSnapshot[] } | { readonly ok: false; readonly error: string } {
  if (!storage) {
    return { ok: false, error: "Storage is not available." };
  }
  const existing = loadPlans(storage);
  const nextPlans = existing.filter((p) => p.id !== id);
  try {
    storage.setItem(PLANS_STORAGE_KEY, JSON.stringify(nextPlans));
    return { ok: true, plans: nextPlans };
  } catch {
    return { ok: false, error: "Could not update browser storage." };
  }
}

export function clearAllPlans(
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(PLANS_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
