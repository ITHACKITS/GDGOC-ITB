import type { DossierWorkPeriod, IsoDate } from "@/lib/data/schemas";
import { addDays, calendarMonthsSpan, daysBetweenInclusive, isValidIsoDate } from "./dates";

export interface HoursParams {
  readonly minHours: number;
  readonly minSpanMonths: number;
  readonly maxPeriods: number;
  readonly includeWindow: "afterDegree" | "any";
  readonly includeTypes: readonly string[];
}

export interface HoursCalculation {
  readonly status: "met" | "not_met" | "unknown";
  readonly reasonCode:
    | "HOURS_AND_SPAN_MET"
    | "HOURS_BELOW_MIN"
    | "SPAN_BELOW_MIN"
    | "INPUT_MISSING"
    | "DONT_KNOW"
    | "INPUT_INVALID";
  readonly totalHours: number;
  readonly excludedBeforeDegreeHours: number;
  readonly spanMonths: number;
  readonly shortfallHours: number;
  readonly countedPeriods: number;
  readonly inputsNeeded?: string[];
  readonly errorDetail?: string;
}

/**
 * Pure work-hours calculator per spec §0.13 item 9 and G-HOURS-1..G-HOURS-7.
 * - Days counted inclusive; weeks = Math.floor(days / 7); hours = weeks * hoursPerWeek.
 * - Overlapping periods return INPUT_INVALID.
 * - Shuffling input periods produces identical results (sorted deterministically by start, end).
 */
export function calculateWorkHours(
  work: readonly DossierWorkPeriod[],
  params: HoursParams,
  degreeCompletedOn: IsoDate | null | undefined,
  referenceDate: IsoDate,
): HoursCalculation {
  if (work.length === 0) {
    return {
      status: "unknown",
      reasonCode: "INPUT_MISSING",
      totalHours: 0,
      excludedBeforeDegreeHours: 0,
      spanMonths: 0,
      shortfallHours: params.minHours,
      countedPeriods: 0,
      inputsNeeded: ["work"],
    };
  }

  if (params.includeWindow === "afterDegree") {
    if (degreeCompletedOn === undefined) {
      return {
        status: "unknown",
        reasonCode: "INPUT_MISSING",
        totalHours: 0,
        excludedBeforeDegreeHours: 0,
        spanMonths: 0,
        shortfallHours: params.minHours,
        countedPeriods: 0,
        inputsNeeded: ["degree.completedOn"],
      };
    }
    if (degreeCompletedOn === null) {
      return {
        status: "unknown",
        reasonCode: "DONT_KNOW",
        totalHours: 0,
        excludedBeforeDegreeHours: 0,
        spanMonths: 0,
        shortfallHours: params.minHours,
        countedPeriods: 0,
        inputsNeeded: ["degree.completedOn"],
      };
    }
    if (!isValidIsoDate(degreeCompletedOn)) {
      return {
        status: "unknown",
        reasonCode: "INPUT_INVALID",
        totalHours: 0,
        excludedBeforeDegreeHours: 0,
        spanMonths: 0,
        shortfallHours: params.minHours,
        countedPeriods: 0,
        errorDetail: `Invalid degree completion date: ${degreeCompletedOn}`,
      };
    }
  }

  if (!isValidIsoDate(referenceDate)) {
    return {
      status: "unknown",
      reasonCode: "INPUT_INVALID",
      totalHours: 0,
      excludedBeforeDegreeHours: 0,
      spanMonths: 0,
      shortfallHours: params.minHours,
      countedPeriods: 0,
      errorDetail: `Invalid reference date: ${referenceDate}`,
    };
  }

  // Filter to accepted work types and validate every period.
  const eligible = work.filter((p) => params.includeTypes.includes(p.type));
  for (const p of eligible) {
    if (
      !isValidIsoDate(p.start) ||
      !isValidIsoDate(p.end) ||
      p.end < p.start ||
      !Number.isFinite(p.hoursPerWeek) ||
      p.hoursPerWeek < 0 ||
      p.hoursPerWeek > 168
    ) {
      return {
        status: "unknown",
        reasonCode: "INPUT_INVALID",
        totalHours: 0,
        excludedBeforeDegreeHours: 0,
        spanMonths: 0,
        shortfallHours: params.minHours,
        countedPeriods: 0,
        errorDetail: "Work period has invalid dates or hours per week",
      };
    }
  }

  // Sort deterministically so shuffling `work` never changes verdicts (§0.14 invariant).
  const sorted = [...eligible].sort((a, b) =>
    a.start !== b.start ? (a.start < b.start ? -1 : 1) : a.end < b.end ? -1 : a.end > b.end ? 1 : 0,
  );

  // Overlapping periods are an input error (G-HOURS-6).
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start <= sorted[i - 1].end) {
      return {
        status: "unknown",
        reasonCode: "INPUT_INVALID",
        totalHours: 0,
        excludedBeforeDegreeHours: 0,
        spanMonths: 0,
        shortfallHours: params.minHours,
        countedPeriods: 0,
        errorDetail: "Overlapping work periods are not allowed",
      };
    }
  }

  if (sorted.length > params.maxPeriods) {
    return {
      status: "unknown",
      reasonCode: "INPUT_INVALID",
      totalHours: 0,
      excludedBeforeDegreeHours: 0,
      spanMonths: 0,
      shortfallHours: params.minHours,
      countedPeriods: 0,
      errorDetail: `At most ${params.maxPeriods} work periods can be entered`,
    };
  }

  const afterDegreeFloor =
    params.includeWindow === "afterDegree" && degreeCompletedOn
      ? addDays(degreeCompletedOn, 1)
      : null;

  let totalHours = 0;
  let excludedBeforeDegreeHours = 0;
  let earliestStart: IsoDate | null = null;
  let latestEnd: IsoDate | null = null;
  let countedPeriods = 0;

  for (const period of sorted) {
    if (afterDegreeFloor && degreeCompletedOn && period.start <= degreeCompletedOn) {
      const exclEnd = period.end < degreeCompletedOn ? period.end : degreeCompletedOn;
      const exclDays = daysBetweenInclusive(period.start, exclEnd);
      excludedBeforeDegreeHours += Math.floor(exclDays / 7) * period.hoursPerWeek;
    }

    const effStart =
      afterDegreeFloor && period.start < afterDegreeFloor ? afterDegreeFloor : period.start;
    const effEnd = period.end > referenceDate ? referenceDate : period.end;

    if (effStart <= effEnd) {
      const days = daysBetweenInclusive(effStart, effEnd);
      const weeks = Math.floor(days / 7);
      const hours = weeks * period.hoursPerWeek;
      totalHours += hours;
      countedPeriods += 1;
      if (earliestStart === null || effStart < earliestStart) earliestStart = effStart;
      if (latestEnd === null || effEnd > latestEnd) latestEnd = effEnd;
    }
  }

  const spanMonths =
    earliestStart && latestEnd ? calendarMonthsSpan(earliestStart, latestEnd) : 0;
  const shortfallHours = Math.max(0, params.minHours - totalHours);

  if (totalHours < params.minHours) {
    return {
      status: "not_met",
      reasonCode: "HOURS_BELOW_MIN",
      totalHours,
      excludedBeforeDegreeHours,
      spanMonths,
      shortfallHours,
      countedPeriods,
    };
  }

  if (spanMonths < params.minSpanMonths) {
    return {
      status: "not_met",
      reasonCode: "SPAN_BELOW_MIN",
      totalHours,
      excludedBeforeDegreeHours,
      spanMonths,
      shortfallHours: 0,
      countedPeriods,
    };
  }

  return {
    status: "met",
    reasonCode: "HOURS_AND_SPAN_MET",
    totalHours,
    excludedBeforeDegreeHours,
    spanMonths,
    shortfallHours: 0,
    countedPeriods,
  };
}
