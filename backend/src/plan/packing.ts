import type {
  Area,
  CheckResult,
  Dossier,
  IsoDate,
  Rule,
  Scheme,
  Status,
  Verdict,
} from "@/lib/data/schemas";
import { humanizeInputField } from "@/lib/engine/reasons";

export type PackingItemKind = "gap_action" | "find_out" | "verify_official";

export interface PackingItem {
  readonly actionId: string;
  readonly ruleId: string;
  readonly schemeId: string;
  readonly area: Area;
  readonly kind: PackingItemKind;
  readonly verdictStatus: Extract<Status, "not_met" | "partly" | "unknown">;
  readonly label: string;
  readonly changesVerdictTo: Status;
  /** Sourced lead time in days, or null when no verified lead-time source exists (never invented). */
  readonly leadTimeDays: number | null;
  readonly leadTimeSourceId: string | null;
  readonly leadTimeLabel: string;
  /** Optional student-entered estimate from dossier.actionEstimates (never from a source). */
  readonly userEstimateDays: number | null;
  readonly dependsOn: readonly string[];
  readonly linkTarget: "declaration" | "official";
  readonly officialUrl?: string;
  readonly declarationField?: string;
  readonly checkedOn: IsoDate;
}

export interface PackingListResult {
  readonly schemeId: string;
  readonly checkedOn: IsoDate;
  readonly items: readonly PackingItem[];
}

function formatLeadTimeLabel(leadTimeDays: number | null): string {
  if (leadTimeDays === null) return "Lead time not verified";
  return `${leadTimeDays} ${leadTimeDays === 1 ? "day" : "days"}`;
}

function isUnknownInputCause(v: Verdict): boolean {
  return (
    v.status === "unknown" &&
    (v.reasonCode === "DONT_KNOW" ||
      v.reasonCode === "INPUT_MISSING" ||
      v.reasonCode === "WAIVER_UNKNOWN" ||
      v.reasonCode === "SCALE_AMBIGUOUS" ||
      v.reasonCode === "INPUT_INVALID")
  );
}

/**
 * Deterministic Planner (spec §0.2 C7 & §0.15 step 4).
 * Lists one action per `not_met`, `partly`, or fixable `unknown` verdict.
 * `met` and `not_applicable` NEVER produce an action.
 * Never invents lead times: `leadTimeDays` stays `null` unless sourced in rule data with a `sourceId`.
 */
export function buildPackingList(
  check: CheckResult,
  scheme: Scheme,
  rules: readonly Rule[],
  dossier: Dossier,
): PackingListResult {
  const rulesById = new Map<string, Rule>(rules.map((r) => [r.id, r]));
  const items: PackingItem[] = [];

  for (const verdict of check.verdicts) {
    if (verdict.status === "met" || verdict.status === "not_applicable") {
      continue;
    }

    const rule = rulesById.get(verdict.ruleId);
    if (!rule) continue;

    const estimates = dossier.actionEstimates ?? {};

    // Case 1: Unknown caused by "I do not know", missing input, or ambiguous/invalid input.
    if (isUnknownInputCause(verdict)) {
      const actionId = `find-out-${verdict.ruleId}`;
      const fieldNames =
        verdict.inputsNeeded && verdict.inputsNeeded.length > 0
          ? Array.from(new Set(verdict.inputsNeeded.map(humanizeInputField))).join(", ")
          : "required detail";
      const userEstimate =
        typeof estimates[actionId] === "number" && estimates[actionId] >= 0
          ? estimates[actionId]
          : null;

      items.push({
        actionId,
        ruleId: verdict.ruleId,
        schemeId: check.schemeId,
        area: verdict.area,
        kind: "find_out",
        verdictStatus: "unknown",
        label: `Find out: ${fieldNames}`,
        changesVerdictTo: "met",
        leadTimeDays: null,
        leadTimeSourceId: null,
        leadTimeLabel: "Lead time not verified",
        userEstimateDays: userEstimate,
        dependsOn: [],
        linkTarget: "declaration",
        declarationField: verdict.inputsNeeded?.[0],
        officialUrl: verdict.source.url ?? scheme.officialUrl,
        checkedOn: check.evaluatedOn,
      });
      continue;
    }

    // Case 2: Unknown caused by manual review, unencoded criterion, or unsupported scale.
    if (verdict.status === "unknown") {
      if (verdict.reasonCode === "DEPENDS_ON_SCORE") {
        // Already covered by the score rule's gap action; avoid duplicate unactionable item.
        continue;
      }
      const actionId = rule.gapAction?.id ?? `verify-${verdict.ruleId}`;
      const label =
        verdict.reasonCode === "NOT_ENCODED_FOR_CRITERION"
          ? `Check official page for ${scheme.shortName} (${verdict.area.replace("_", " ")})`
          : verdict.reasonCode === "SCALE_UNSUPPORTED"
            ? "Check provider GPA conversion guidance on the official page"
            : rule.params.type === "manual_check"
              ? rule.params.prompt
              : rule.gapAction?.label ?? `Check official requirement for ${scheme.shortName}`;
      const userEstimate =
        typeof estimates[actionId] === "number" && estimates[actionId] >= 0
          ? estimates[actionId]
          : null;

      items.push({
        actionId,
        ruleId: verdict.ruleId,
        schemeId: check.schemeId,
        area: verdict.area,
        kind: "verify_official",
        verdictStatus: "unknown",
        label,
        changesVerdictTo: rule.gapAction?.changesVerdictTo ?? "met",
        leadTimeDays: null,
        leadTimeSourceId: null,
        leadTimeLabel: "Lead time not verified",
        userEstimateDays: userEstimate,
        dependsOn: rule.gapAction?.dependsOn ?? [],
        linkTarget: "official",
        officialUrl: verdict.source.url ?? scheme.officialUrl,
        checkedOn: check.evaluatedOn,
      });
      continue;
    }

    // Case 3: `not_met` or `partly` -> use rule.gapAction (leadTimeDays ONLY when sourced).
    const ga = rule.gapAction;
    if (!ga) continue;

    const sourcedLeadTime =
      typeof ga.leadTimeDays === "number" && rule.sourceId ? ga.leadTimeDays : null;
    const userEstimate =
      typeof estimates[ga.id] === "number" && estimates[ga.id] >= 0
        ? estimates[ga.id]
        : null;

    items.push({
      actionId: ga.id,
      ruleId: verdict.ruleId,
      schemeId: check.schemeId,
      area: verdict.area,
      kind: "gap_action",
      verdictStatus: verdict.status,
      label: ga.label,
      changesVerdictTo: ga.changesVerdictTo,
      leadTimeDays: sourcedLeadTime,
      leadTimeSourceId: sourcedLeadTime !== null ? rule.sourceId : null,
      leadTimeLabel: formatLeadTimeLabel(sourcedLeadTime),
      userEstimateDays: userEstimate,
      dependsOn: ga.dependsOn ?? [],
      linkTarget: "official",
      officialUrl: verdict.source.url ?? scheme.officialUrl,
      checkedOn: check.evaluatedOn,
    });
  }

  return {
    schemeId: check.schemeId,
    checkedOn: check.evaluatedOn,
    items,
  };
}
