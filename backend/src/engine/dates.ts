import {
  isValidIsoDateString,
  type Cycle,
  type CycleStatus,
  type DisplayTimezone,
  type IsoDate,
  type IsoDateTime,
} from "@/lib/data/schemas";

export interface IsoDateParts {
  readonly y: number;
  readonly m: number;
  readonly d: number;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function isValidIsoDate(val: string): boolean {
  return isValidIsoDateString(val);
}

export function parseIsoDateParts(val: string): IsoDateParts | null {
  if (!isValidIsoDateString(val)) return null;
  const [y, m, d] = val.split("-").map(Number);
  return { y, m, d };
}

export function formatIsoDateParts(y: number, m: number, d: number): IsoDate {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function compareIsoDates(a: IsoDate, b: IsoDate): -1 | 0 | 1 {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function toUtcMs(iso: IsoDate): number {
  const p = parseIsoDateParts(iso);
  if (!p) return Number.NaN;
  return Date.UTC(p.y, p.m - 1, p.d);
}

const MS_PER_DAY = 86_400_000;

export function addDays(iso: IsoDate, deltaDays: number): IsoDate {
  const p = parseIsoDateParts(iso);
  if (!p) throw new Error(`Invalid ISO date: ${iso}`);
  const dt = new Date(Date.UTC(p.y, p.m - 1, p.d + deltaDays));
  return formatIsoDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function daysBetweenInclusive(start: IsoDate, end: IsoDate): number {
  const s = toUtcMs(start);
  const e = toUtcMs(end);
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  return Math.floor((e - s) / MS_PER_DAY) + 1;
}

export function daysElapsed(from: IsoDate, to: IsoDate): number {
  const f = toUtcMs(from);
  const t = toUtcMs(to);
  if (Number.isNaN(f) || Number.isNaN(t)) return Number.NaN;
  return Math.floor((t - f) / MS_PER_DAY);
}

/**
 * Shifts an ISO date by `deltaYears` keeping month and day.
 * If the source is 29 Feb and the target year is non-leap, rolls to 28 Feb.
 */
export function shiftYears(iso: IsoDate, deltaYears: number): IsoDate {
  const p = parseIsoDateParts(iso);
  if (!p) throw new Error(`Invalid ISO date: ${iso}`);
  const targetYear = p.y + deltaYears;
  if (p.m === 2 && p.d === 29 && !isLeapYear(targetYear)) {
    return formatIsoDateParts(targetYear, 2, 28);
  }
  return formatIsoDateParts(targetYear, p.m, p.d);
}

/**
 * Completed years on `refDate` per spec §0.13 item 2 (G-AGE-1..G-AGE-6).
 * - A birthday on `refDate` counts as completed.
 * - A 29 February birthday is treated as 1 March in non-leap years.
 */
export function ageOnDate(birthDate: IsoDate, refDate: IsoDate): number {
  const b = parseIsoDateParts(birthDate);
  const r = parseIsoDateParts(refDate);
  if (!b || !r) return Number.NaN;

  let bMonth = b.m;
  let bDay = b.d;
  if (b.m === 2 && b.d === 29 && !isLeapYear(r.y)) {
    bMonth = 3;
    bDay = 1;
  }

  let age = r.y - b.y;
  if (r.m < bMonth || (r.m === bMonth && r.d < bDay)) {
    age -= 1;
  }
  return age;
}

export function yearsCompletedBetween(fromDate: IsoDate, toDate: IsoDate): number {
  return ageOnDate(fromDate, toDate);
}

/**
 * Whole calendar months elapsed between `start` and `end` (spec §0.13 item 9).
 */
export function calendarMonthsSpan(start: IsoDate, end: IsoDate): number {
  const s = parseIsoDateParts(start);
  const e = parseIsoDateParts(end);
  if (!s || !e) return 0;
  if (end < start) return 0;
  let months = (e.y - s.y) * 12 + (e.m - s.m);
  if (e.d < s.d) {
    months -= 1;
  }
  return Math.max(0, months);
}

/** A cycle with only a close date is treated as open within this many days before the close. */
export const CLOSE_ONLY_OPEN_WINDOW_DAYS = 120;

/**
 * Pure cycle status derivation per spec §0.13 item 10 and G-CYC-1..G-CYC-8.
 * `nowIso` may be an IsoDateTime (with offset/Z) or an IsoDate (interpreted as 00:00:00Z).
 */
export function cycleStatus(cycle: Cycle, nowIso: string): CycleStatus {
  const normalizedNow = nowIso.length === 10 ? `${nowIso}T00:00:00Z` : nowIso;
  const now = Date.parse(normalizedNow);
  if (Number.isNaN(now)) {
    return cycle.statusOverride ?? "unconfirmed";
  }

  const closeMs = cycle.closeAt
    ? Date.parse(cycle.closeAt) + (cycle.closeEndOfMinute ? 60_000 : 0)
    : null;
  const openMs = cycle.openAt ? Date.parse(cycle.openAt) : null;

  if (closeMs !== null && now >= closeMs) {
    return "closed";
  }
  // Open when the opening date has passed, or the provider says so (override). A close date ALONE
  // (no open date, no override) counts as open only inside the last CLOSE_ONLY_OPEN_WINDOW_DAYS before
  // the close: a far-off close date does not prove that the window has opened, so it stays
  // "unconfirmed" (the route still shows its real deadline; see buildPostalRoute).
  if (
    closeMs !== null &&
    (openMs === null || openMs <= now) &&
    cycle.statusOverride !== "unconfirmed" &&
    cycle.statusOverride !== "expected" &&
    (openMs !== null ||
      cycle.statusOverride === "open" ||
      closeMs - now <= CLOSE_ONLY_OPEN_WINDOW_DAYS * MS_PER_DAY)
  ) {
    return "open";
  }
  if (openMs !== null && now < openMs) {
    return "expected";
  }
  return cycle.statusOverride ?? "unconfirmed";
}

/**
 * Optional helper for UI urgency cue without altering the closed CycleStatus enum.
 */
export function isCycleClosingSoon(
  cycle: Cycle,
  nowIso: string,
  thresholdDays = 14,
): boolean {
  if (cycleStatus(cycle, nowIso) !== "open" || !cycle.closeAt) return false;
  const normalizedNow = nowIso.length === 10 ? `${nowIso}T00:00:00Z` : nowIso;
  const nowMs = Date.parse(normalizedNow);
  const closeMs = Date.parse(cycle.closeAt) + (cycle.closeEndOfMinute ? 60_000 : 0);
  if (Number.isNaN(nowMs) || Number.isNaN(closeMs)) return false;
  const diffDays = (closeMs - nowMs) / MS_PER_DAY;
  return diffDays >= 0 && diffDays <= thresholdDays;
}

/**
 * Staleness helper per spec §0.2 item 10 & G-STALE-1.
 * Returns days since `lastReadOrVerifiedAt` if valid; label appears only when > 180 days.
 */
export function staleDays(
  lastReadOrVerifiedAt: IsoDate | undefined,
  nowDate: IsoDate,
): number | null {
  if (!lastReadOrVerifiedAt) return null;
  const diff = daysElapsed(lastReadOrVerifiedAt, nowDate);
  if (Number.isNaN(diff) || diff < 0) return null;
  return diff;
}

export function staleLabel(
  lastReadOrVerifiedAt: IsoDate | undefined,
  nowDate: IsoDate,
): string | null {
  const days = staleDays(lastReadOrVerifiedAt, nowDate);
  if (days === null || days <= 180) return null;
  return `Not re-read for ${days} ${days === 1 ? "day" : "days"}`;
}

function formatUtcOffsetMinutes(offsetMinutes: number): string {
  if (offsetMinutes === 0) return "UTC";
  const sign = offsetMinutes > 0 ? "+" : "-";
  const abs = Math.abs(offsetMinutes);
  const hours = Math.floor(abs / 60);
  const mins = abs % 60;
  return mins === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${String(mins).padStart(2, "0")}`;
}

function formatMsWithFixedOffset(ms: number, offsetMinutes: number): string {
  const shifted = new Date(ms + offsetMinutes * 60_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  const hh = String(shifted.getUTCHours()).padStart(2, "0");
  const mm = String(shifted.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

function providerTzOffsetAndLabel(
  displayTimezone: DisplayTimezone,
  ms: number,
): { offsetMinutes: number; label: string } {
  if (displayTimezone === "Asia/Jakarta") {
    return { offsetMinutes: 7 * 60, label: "WIB" };
  }
  if (displayTimezone === "UTC") {
    return { offsetMinutes: 0, label: "UTC" };
  }
  // Europe/London: BST (UTC+1) from last Sunday of March 01:00 UTC to last Sunday of October 01:00 UTC
  const dt = new Date(ms);
  const year = dt.getUTCFullYear();
  const lastSunday = (monthIndex: number) => {
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0, 1, 0, 0));
    lastDay.setUTCDate(lastDay.getUTCDate() - lastDay.getUTCDay());
    return lastDay.getTime();
  };
  const bstStart = lastSunday(2);
  const bstEnd = lastSunday(9);
  if (ms >= bstStart && ms < bstEnd) {
    return { offsetMinutes: 60, label: "BST" };
  }
  return { offsetMinutes: 0, label: "GMT" };
}

export interface FormattedDeadline {
  readonly providerText: string;
  readonly viewerText: string;
  readonly combined: string;
}

/**
 * Formats an instant in both the provider's display timezone and the viewer's offset
 * (spec §0.13 item 11 & G-TZ-1).
 * `viewerOffsetMinutes` is minutes EAST of UTC (e.g. UTC-5 = -300, WIB = +420, UTC = 0).
 */
export function formatInstantForViewer(
  isoDateTime: IsoDateTime,
  displayTimezone: DisplayTimezone,
  viewerOffsetMinutes = 0,
): FormattedDeadline {
  const ms = Date.parse(isoDateTime);
  if (Number.isNaN(ms)) {
    return { providerText: isoDateTime, viewerText: isoDateTime, combined: isoDateTime };
  }
  const provider = providerTzOffsetAndLabel(displayTimezone, ms);
  const providerText = `${formatMsWithFixedOffset(ms, provider.offsetMinutes)} ${provider.label}`;
  const viewerTzLabel = formatUtcOffsetMinutes(viewerOffsetMinutes);
  const viewerClock = formatMsWithFixedOffset(ms, viewerOffsetMinutes);
  const viewerText =
    viewerOffsetMinutes === 0 ? `${viewerClock} UTC` : `${viewerClock} (${viewerTzLabel})`;
  const combined =
    viewerOffsetMinutes === provider.offsetMinutes
      ? providerText
      : `${providerText} (${viewerText})`;
  return { providerText, viewerText, combined };
}
