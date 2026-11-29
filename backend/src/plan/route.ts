import type {
  Cycle,
  CycleStatus,
  Dossier,
  IsoDate,
  RouteStop,
  Scheme,
} from "@/lib/data/schemas";
import { addDays, cycleStatus } from "@/lib/engine/dates";
import type { PackingItem } from "./packing";

export interface RouteEntryInput {
  readonly scheme: Scheme;
  readonly cycle: Cycle;
  readonly packingItems?: readonly PackingItem[];
  readonly chosenActionIds?: readonly string[];
}

export interface BuildPostalRouteInput {
  readonly entries: readonly RouteEntryInput[];
  readonly dossier: Dossier;
  readonly doneStopIds?: readonly string[];
  readonly nowIso: string;
}

export interface PostalRouteResult {
  readonly asOfDate: IsoDate;
  readonly datedStops: readonly RouteStop[];
  readonly undatedStops: readonly RouteStop[];
  readonly referenceStops: readonly RouteStop[];
  /** Combined ordered list for `<ol>` rendering: dated stops chronologically, then reference, then undated. */
  readonly allStops: readonly RouteStop[];
  readonly hasUpcomingDates: boolean;
  readonly feasibilityStatus?: "feasible" | "tight" | "unrealistic_for_cycle" | "unscheduled";
  readonly slackDays?: number | null;
  readonly advisoryPrepDays?: number;
}

const KIND_ORDER: Record<RouteStop["kind"], number> = {
  open: 0,
  action: 1,
  stage: 2,
  deadline: 3,
  last_cycle_reference: 4,
};

function computeDatedState(
  stopId: string,
  stopDate: IsoDate,
  todayDate: IsoDate,
  doneSet: ReadonlySet<string>,
): "done" | "overdue" | "upcoming" {
  if (doneSet.has(stopId)) return "done";
  if (stopDate < todayDate) return "overdue";
  return "upcoming";
}

function buildReferenceLabel(cycle: Cycle): string {
  const openDate = cycle.openAt?.slice(0, 10);
  const closeDate = cycle.closeAt?.slice(0, 10);
  if (openDate && closeDate) {
    return `Last cycle (reference): registration ${openDate} to ${closeDate}. Not a deadline.`;
  }
  if (closeDate) {
    return `Last cycle (reference): closed ${closeDate}. Not a deadline.`;
  }
  const firstStage = cycle.stages[0];
  if (firstStage?.start && firstStage?.end) {
    return `Last cycle (reference): registration ${firstStage.start} to ${firstStage.end}. Not a deadline.`;
  }
  if (firstStage?.resultsOn) {
    return `Last cycle (reference): ${firstStage.label} on ${firstStage.resultsOn}. Not a deadline.`;
  }
  return `Last cycle (reference): ${cycle.label}. Next dates are not confirmed. Not a deadline.`;
}

/**
 * Deterministic Telegraphist (spec §0.2 C8 & §0.15 step 4).
 * Merges cycle dates and chosen packing-list actions into ordered Postal Route stops.
 * - Closed and Unconfirmed cycles emit a dashed "Last cycle (reference)" stop (never treated as upcoming deadlines).
 * - Chosen actions with `dossier.actionEstimates[actionId]` on Open/Expected cycles with `closeAt`
 *   are placed at `closeAt - estimateDays`, tagged "Your estimate, not from a source".
 * - Chosen actions without an estimate (or without an upcoming `closeAt`) sit under undated stops as "Date not set".
 */
export function buildPostalRoute(input: BuildPostalRouteInput): PostalRouteResult {
  const asOfDate: IsoDate = input.nowIso.slice(0, 10);
  const doneSet = new Set(input.doneStopIds ?? []);
  const estimates = input.dossier.actionEstimates ?? {};

  const datedStops: RouteStop[] = [];
  const undatedStops: RouteStop[] = [];
  const referenceStops: RouteStop[] = [];

  for (const entry of input.entries) {
    const { scheme, cycle } = entry;
    const status: CycleStatus = cycleStatus(cycle, input.nowIso);
    // An unconfirmed cycle whose published close date is still ahead keeps that real deadline as a
    // dated stop ("closes <date>") without claiming the window is open; only past or undated cycles
    // become a "Last cycle (reference)" stop.
    const futureCloseOnly =
      status === "unconfirmed" && Boolean(cycle.closeAt) && cycle.closeAt!.slice(0, 10) >= asOfDate;
    const isClosedOrUnconfirmed =
      status === "closed" || (status === "unconfirmed" && !futureCloseOnly);

    if (isClosedOrUnconfirmed) {
      referenceStops.push({
        id: `ref-${cycle.id}`,
        schemeId: scheme.id,
        cycleId: cycle.id,
        kind: "last_cycle_reference",
        label: buildReferenceLabel(cycle),
        date: null,
        state: "reference",
        dashed: true,
        isUserEstimate: false,
      });
    } else {
      if (cycle.openAt) {
        const openDate = cycle.openAt.slice(0, 10);
        const stopId = `open-${cycle.id}`;
        datedStops.push({
          id: stopId,
          schemeId: scheme.id,
          cycleId: cycle.id,
          kind: "open",
          label: `${scheme.shortName}: applications open (${cycle.label})`,
          date: openDate,
          state: computeDatedState(stopId, openDate, asOfDate, doneSet),
          dashed: !doneSet.has(stopId) && openDate >= asOfDate,
          isUserEstimate: false,
        });
      }

      if (cycle.closeAt) {
        const closeDate = cycle.closeAt.slice(0, 10);
        const stopId = `close-${cycle.id}`;
        datedStops.push({
          id: stopId,
          schemeId: scheme.id,
          cycleId: cycle.id,
          kind: "deadline",
          label: futureCloseOnly
            ? `${scheme.shortName}: application closes (${cycle.label}; opening date not published)`
            : `${scheme.shortName}: application closes (${cycle.label})`,
          date: closeDate,
          state: computeDatedState(stopId, closeDate, asOfDate, doneSet),
          dashed: !doneSet.has(stopId) && closeDate >= asOfDate,
          isUserEstimate: false,
        });
      }

      for (const stage of cycle.stages) {
        const stageDate = stage.resultsOn ?? stage.end ?? stage.start;
        if (!stageDate) continue;
        // Skip duplicating the exact close date if the single stage is just the application close.
        if (cycle.closeAt && stageDate === cycle.closeAt.slice(0, 10) && !stage.resultsOn && !stage.start) {
          continue;
        }
        const stopId = `stage-${stage.id}`;
        datedStops.push({
          id: stopId,
          schemeId: scheme.id,
          cycleId: cycle.id,
          kind: "stage",
          label: `${scheme.shortName}: ${stage.label}`,
          date: stageDate,
          ...(stage.end && stage.start && stage.end !== stageDate ? { endDate: stage.end } : {}),
          state: computeDatedState(stopId, stageDate, asOfDate, doneSet),
          dashed: !doneSet.has(stopId) && stageDate >= asOfDate,
          isUserEstimate: false,
        });
      }
    }

    // Merge chosen packing-list actions for this scheme.
    const chosenSet = new Set(entry.chosenActionIds ?? []);
    const chosenItems = (entry.packingItems ?? []).filter((item) =>
      chosenSet.has(item.actionId),
    );
    const closeDateForEstimate = !isClosedOrUnconfirmed ? cycle.closeAt?.slice(0, 10) : undefined;

    for (const item of chosenItems) {
      const stopId = `action-${scheme.id}-${item.actionId}`;
      const rawEstimate = estimates[item.actionId];
      const hasValidEstimate =
        typeof rawEstimate === "number" && Number.isInteger(rawEstimate) && rawEstimate >= 0;

      if (hasValidEstimate && closeDateForEstimate) {
        const placedDate = addDays(closeDateForEstimate, -rawEstimate);
        datedStops.push({
          id: stopId,
          schemeId: scheme.id,
          cycleId: cycle.id,
          kind: "action",
          label: `${scheme.shortName}: ${item.label}`,
          date: placedDate,
          state: computeDatedState(stopId, placedDate, asOfDate, doneSet),
          dashed: !doneSet.has(stopId) && placedDate >= asOfDate,
          isUserEstimate: true,
          estimateDays: rawEstimate,
          estimateNote: "Your estimate, not from a source",
          actionId: item.actionId,
          ruleId: item.ruleId,
          checkedOn: item.checkedOn,
        });
      } else {
        undatedStops.push({
          id: stopId,
          schemeId: scheme.id,
          cycleId: cycle.id,
          kind: "action",
          label: `${scheme.shortName}: ${item.label}`,
          date: null,
          state: doneSet.has(stopId) ? "done" : "undated",
          dashed: !doneSet.has(stopId),
          isUserEstimate: hasValidEstimate,
          estimateDays: hasValidEstimate ? rawEstimate : null,
          ...(hasValidEstimate ? { estimateNote: "Your estimate, not from a source" } : {}),
          actionId: item.actionId,
          ruleId: item.ruleId,
          checkedOn: item.checkedOn,
        });
      }
    }
  }

  datedStops.sort((a, b) => {
    const da = a.date ?? "9999-99-99";
    const db = b.date ?? "9999-99-99";
    if (da !== db) return da < db ? -1 : 1;
    if (KIND_ORDER[a.kind] !== KIND_ORDER[b.kind]) {
      return KIND_ORDER[a.kind] - KIND_ORDER[b.kind];
    }
    return a.id.localeCompare(b.id, "en");
  });

  const allStops = [...datedStops, ...referenceStops, ...undatedStops];
  const hasUpcomingDates = datedStops.some((s) => s.state === "upcoming");

  // Backward-planned advisory lead-time collision check (advisory_prep_buffer, never official rule)
  const earliestUpcomingClose = datedStops.find(
    (s) => s.kind === "deadline" && s.state === "upcoming" && s.date,
  );
  const advisoryPrepDays = Math.min(
    180,
    Math.max(21, undatedStops.filter((s) => s.kind === "action").length * 14 + 28),
  );
  let feasibilityStatus: "feasible" | "tight" | "unrealistic_for_cycle" | "unscheduled" =
    "unscheduled";
  let slackDays: number | null = null;
  if (earliestUpcomingClose?.date) {
    const msDiff =
      Date.parse(`${earliestUpcomingClose.date}T00:00:00Z`) -
      Date.parse(`${asOfDate}T00:00:00Z`);
    const daysUntilClose = Math.floor(msDiff / 86_400_000);
    slackDays = daysUntilClose - advisoryPrepDays;
    feasibilityStatus =
      slackDays < 0 ? "unrealistic_for_cycle" : slackDays < 21 ? "tight" : "feasible";
  }

  return {
    asOfDate,
    datedStops,
    undatedStops,
    referenceStops,
    allStops,
    hasUpcomingDates,
    feasibilityStatus,
    slackDays,
    advisoryPrepDays,
  };
}
