import { AREAS, type Area, type Status, type Verdict } from "@/lib/data/schemas";

export const VERDICT_SORT_RANK: Record<Status, number> = {
  not_met: 0,
  unknown: 1,
  partly: 2,
  met: 3,
  not_applicable: 4,
};

export const AREA_LABELS: Record<Area, string> = {
  eligibility: "Eligibility",
  academic_standing: "Academic standing",
  tests: "Tests",
  experience: "Experience",
  documents: "Documents",
  commitments: "Commitments",
  selection_stages: "Selection stages",
};

export interface RackAreaGroup {
  readonly area: Area;
  readonly label: string;
  readonly verdicts: readonly Verdict[];
  readonly metCount: number;
  readonly applicableCount: number;
  readonly totalCount: number;
  readonly missingCount: number;
  readonly unknownCount: number;
  readonly partlyCount: number;
  readonly hasMissingOrUnknown: boolean;
  readonly defaultOpen: boolean;
  readonly countSummary: string;
}

/**
 * Sorts verdicts per spec §0.15 step 2 & desain.md S4:
 * Missing (not_met), Unknown (unknown), Partly met (partly), Met (met), N/A (not_applicable).
 * Preserves relative input order within ties (stable sort).
 */
export function sortVerdicts(verdicts: readonly Verdict[]): Verdict[] {
  return [...verdicts].sort(
    (a, b) => VERDICT_SORT_RANK[a.status] - VERDICT_SORT_RANK[b.status],
  );
}

/**
 * Groups verdicts into the 7 Sorting Rack areas in canonical order, with sorted rows
 * and `n of m met` counts (counting applicable rules in the denominator when > 0).
 */
export function groupVerdictsByArea(
  verdicts: readonly Verdict[],
  options: { includeEmpty?: boolean } = {},
): RackAreaGroup[] {
  const byArea = new Map<Area, Verdict[]>();
  for (const area of AREAS) byArea.set(area, []);
  for (const v of verdicts) {
    byArea.get(v.area)?.push(v);
  }

  const groups: RackAreaGroup[] = [];
  for (const area of AREAS) {
    const raw = byArea.get(area) ?? [];
    if (raw.length === 0 && !options.includeEmpty) continue;
    const sorted = sortVerdicts(raw);
    const metCount = sorted.filter((v) => v.status === "met").length;
    const missingCount = sorted.filter((v) => v.status === "not_met").length;
    const unknownCount = sorted.filter((v) => v.status === "unknown").length;
    const partlyCount = sorted.filter((v) => v.status === "partly").length;
    const applicableCount = sorted.filter((v) => v.status !== "not_applicable").length;
    const hasMissingOrUnknown = missingCount > 0 || unknownCount > 0;
    const denom = applicableCount;
    const countSummary =
      sorted.length === 0
        ? "No encoded rules"
        : denom === 0
          ? "All N/A"
          : `${metCount} of ${denom} met`;

    groups.push({
      area,
      label: AREA_LABELS[area],
      verdicts: sorted,
      metCount,
      applicableCount,
      totalCount: sorted.length,
      missingCount,
      unknownCount,
      partlyCount,
      hasMissingOrUnknown,
      defaultOpen: hasMissingOrUnknown,
      countSummary,
    });
  }

  return groups;
}
