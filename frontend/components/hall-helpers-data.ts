import { getSourceById, type Rule } from "@/lib/data";
import { staleDays } from "@/lib/engine/dates";

/** Needs the full rule catalogue; only lazily loaded views use it. The Stamp Drawer uses the build-time index instead. */
export function getSchemeMaxStaleDays(
  rules: readonly Rule[],
  todayDate: string,
): number | null {
  let maxDays: number | null = null;
  for (const rule of rules) {
    const source = getSourceById(rule.sourceId);
    const days = staleDays(rule.verifiedAt ?? source?.readAt, todayDate);
    if (days !== null && (maxDays === null || days > maxDays)) {
      maxDays = days;
    }
  }
  return maxDays;
}
