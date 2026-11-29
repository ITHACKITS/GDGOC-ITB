/**
 * W5 eval 6: other decision/"AI-ish" features that are deterministic:
 *  - cycle status / deadline logic (cycleStatus incl. timezone + end-of-minute boundaries) vs hand labels from cycles.json
 *  - living-cost comparison table (/map, cost comparison): arithmetic invariants, FX consistency, scheme/destination consistency,
 *    honesty flags (estimated/verified)
 *  - mascot bubbles: static bilingual copy; completeness and banned phrases
 *  - Cartographer rows (cost rows in /api/run): must carry no invented amounts
 *  - plan route: dated stop placement = closeAt - estimate days, status labels
 * Output: .claude/handoff/release-readiness/eval-misc.json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { cycleStatus } from "../backend/src/engine/dates";
import { getShippedSchemes, getCycleById } from "../backend/src/data/light";
import { LIVING_COSTS, FX_IDR_PER_USD, formatMoney } from "../frontend/lib/living-costs";
import { getMascotBubbleCopy } from "../frontend/lib/mascot-bubbles";
import { buildPostalRoute } from "../backend/src/plan";
import { createEmptyDossier } from "../backend/src/data/empty-dossier";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");
const NOW = "2026-11-25T00:00:00Z";

const out: Record<string, unknown> = { generatedAt: new Date().toISOString() };

// ---- 1. cycle status
const HAND: Record<string, string> = {
  "lpdp-share-2026-t2": "closed", "lpdp-stem-2026-t2": "closed", "chevening-2027-28": "closed", "fulbright-masters-2027": "open",
  "australia-awards-2028": "expected", "mext-research-fy2027": "closed", "daad-epos-2026-27": "unconfirmed", "lpdp-australia-awards-current": "unconfirmed",
  "fulbright-phd-current": "unconfirmed", "manaaki-nz-2027": "closed", "stipendium-hungaricum-2026": "unconfirmed", "turkiye-burslari-2026": "closed",
  "erasmus-mundus-2026-27": "open", "gks-undergraduate-2026": "unconfirmed", "humphrey-fellowship-current": "unconfirmed",
};
const statusRows = Object.entries(HAND).map(([id, exp]) => {
  const c = getCycleById(id);
  const got = c ? cycleStatus(c, NOW) : "MISSING";
  return { id, expected: exp, got, ok: got === exp };
});
// boundary instants (hand computed): LPDP closes 2026-07-31 23:59 WIB end-of-minute => open until 17:00:00Z; Chevening 11:00:00Z instant
const lpdp = getCycleById("lpdp-share-2026-t2")!;
const chev = getCycleById("chevening-2027-28")!;
const aas = getCycleById("australia-awards-2028")!;
const bnd: Array<[string, string, string, string]> = [
  ["lpdp 2026-06-29T16:59:59Z (before open 06-30 00:00 WIB)", "lpdp-share-2026-t2", "2026-06-29T16:59:59Z", "unconfirmed|expected"],
  ["lpdp 2026-06-29T17:00:00Z (open instant)", "lpdp-share-2026-t2", "2026-06-29T17:00:00Z", "open"],
  ["lpdp 2026-07-31T16:59:30Z (23:59:30 WIB, end of minute)", "lpdp-share-2026-t2", "2026-07-31T16:59:30Z", "open"],
  ["lpdp 2026-07-31T17:00:00Z (00:00 WIB next day)", "lpdp-share-2026-t2", "2026-07-31T17:00:00Z", "closed"],
  ["chevening 2026-10-06T10:59:59Z", "chevening-2027-28", "2026-10-06T10:59:59Z", "open"],
  ["chevening 2026-10-06T11:00:00Z", "chevening-2027-28", "2026-10-06T11:00:00Z", "closed"],
  ["aas 2027-01-31T16:59:59Z (before 02-01 00:00 WIB)", "australia-awards-2028", "2027-01-31T16:59:59Z", "expected"],
  ["aas 2027-04-28T03:59:59Z (before 11:00 WIB close)", "australia-awards-2028", "2027-04-28T03:59:59Z", "open"],
  ["aas 2027-04-28T04:00:00Z (close instant, no end-of-minute)", "australia-awards-2028", "2027-04-28T04:00:00Z", "closed"],
  ["date-only 2026-07-31 (treated 00:00Z)", "lpdp-share-2026-t2", "2026-07-31", "open"],
  ["date-only 2026-08-01", "lpdp-share-2026-t2", "2026-08-01", "closed"],
];
void lpdp; void chev; void aas;
const boundaryRows = bnd.map(([name, id, now, exp]) => {
  const got = cycleStatus(getCycleById(id)!, now);
  return { name, expected: exp, got, ok: exp.split("|").includes(got) };
});
out.cycleStatus = { today: NOW, rows: statusRows, accuracyPct: Math.round((statusRows.filter((r) => r.ok).length / statusRows.length) * 1000) / 10, boundary: boundaryRows, boundaryAccuracyPct: Math.round((boundaryRows.filter((r) => r.ok).length / boundaryRows.length) * 1000) / 10 };

// ---- 2. living-cost table invariants
const schemes = new Map(getShippedSchemes().map((s) => [s.id, s]));
const costIssues: Array<{ id: string; issue: string }> = [];
const impliedFx: Record<string, number[]> = {};
for (const c of LIVING_COSTS) {
  const sum = c.costsUsd.rent + c.costsUsd.food + c.costsUsd.transit + c.costsUsd.healthAndUtilities + c.costsUsd.booksAndMisc;
  if (sum !== c.totalCostUsdMonthly) costIssues.push({ id: c.schemeId, issue: `total ${c.totalCostUsdMonthly} != sum ${sum}` });
  if (c.stipendUsdMonthly - c.totalCostUsdMonthly !== c.netMonthlyUsd) costIssues.push({ id: c.schemeId, issue: `net ${c.netMonthlyUsd} != stipend-total ${c.stipendUsdMonthly - c.totalCostUsdMonthly}` });
  const tier = c.netMonthlyUsd >= 100 ? "surplus" : c.netMonthlyUsd >= 0 ? "tight" : "gap";
  if (tier !== c.balanceTier) costIssues.push({ id: c.schemeId, issue: `tier ${c.balanceTier} != ${tier}` });
  if (c.estimated !== true || c.verified !== false) costIssues.push({ id: c.schemeId, issue: "honesty flags missing" });
  const sch = schemes.get(c.schemeId);
  if (!sch) costIssues.push({ id: c.schemeId, issue: "scheme not in dataset" });
  else if (!sch.destinations.includes(c.countryCode) && !(sch.destinations.includes("GLOBAL") && c.countryCode === "ID"))
    costIssues.push({ id: c.schemeId, issue: `countryCode ${c.countryCode} not in scheme destinations ${JSON.stringify(sch.destinations)}` });
  const m = /^([A-Z]{3})\s+([\d,\.]+)/.exec(c.localStipendMonthly);
  if (m) {
    const local = Number(m[2].replace(/,/g, ""));
    if (local > 0 && c.stipendUsdMonthly > 0) (impliedFx[m[1]] ??= []).push(local / c.stipendUsdMonthly);
  } else costIssues.push({ id: c.schemeId, issue: `localStipendMonthly not parseable: ${c.localStipendMonthly}` });
  if (!c.tuitionNote.id || !c.housingNote.id || !c.tuitionNote.en || !c.housingNote.en) costIssues.push({ id: c.schemeId, issue: "missing bilingual note" });
}
const fxSpread = Object.fromEntries(Object.entries(impliedFx).map(([cur, xs]) => [cur, { n: xs.length, min: Math.round(Math.min(...xs) * 1000) / 1000, max: Math.round(Math.max(...xs) * 1000) / 1000, spreadPct: Math.round(((Math.max(...xs) - Math.min(...xs)) / Math.min(...xs)) * 1000) / 10 }]));
const fxFmt = [formatMoney(1000, "IDR"), formatMoney(1, "IDR"), formatMoney(-50, "USD", { signed: true }), formatMoney(0, "USD", { signed: true })];
out.livingCosts = { entries: LIVING_COSTS.length, issues: costIssues, impliedLocalPerUsdByCurrency: fxSpread, fxIdrPerUsd: FX_IDR_PER_USD, formatSamples: fxFmt, shippedSchemesWithoutCostRow: [...schemes.keys()].filter((id) => !LIVING_COSTS.some((c) => c.schemeId === id)) };

// ---- 3. mascot bubbles
const paths = ["/", "/start", "/office", "/plans", "/map", "/about", "/admin", "/login", "/register", "/nonexistent"];
const bubbleRows: Array<Record<string, unknown>> = [];
for (const p of paths) for (const lang of ["en", "id"] as const) for (const hasPlans of [false, true]) {
  const b = getMascotBubbleCopy({ pathname: p, hasPlans, lang });
  bubbleRows.push({ path: p, lang, hasPlans, text: b?.text ?? null, banned: b ? /%|\beligible\b|guarantee|pasti lolos/i.test(b.text) : false });
}
out.mascotBubbles = { cases: bubbleRows.length, missing: bubbleRows.filter((r) => !r.text).length, bannedPhrases: bubbleRows.filter((r) => r.banned).length, aiGenerated: false, note: "static bilingual copy table, no model call" };

// ---- 4. plan route (Telegraphist)
const dossier = { ...createEmptyDossier("route-eval"), actionEstimates: { "lpdp-share-check-citizenship": 10 } };
const entriesIds = ["fulbright-masters", "australia-awards", "chevening", "daad-epos"];
const routeRows: Array<Record<string, unknown>> = [];
for (const id of entriesIds) {
  const sc = schemes.get(id)!;
  const cy = getCycleById(sc.currentCycleId)!;
  const r = buildPostalRoute({ entries: [{ scheme: sc, cycle: cy }], dossier, nowIso: NOW });
  const st = cycleStatus(cy, NOW);
  const dated = r.datedStops.map((s) => `${s.kind}:${s.date}`);
  const refs = r.referenceStops.length;
  const hasDeadlineStop = r.datedStops.some((s) => s.kind === "deadline");
  const closeDate = cy.closeAt?.slice(0, 10) ?? null;
  routeRows.push({ id, cycleStatus: st, datedStops: dated, referenceStops: refs, feasibility: r.feasibilityStatus, slackDays: r.slackDays, hasDeadlineStop, closeDate, deadlineMatchesCycle: !hasDeadlineStop || r.datedStops.find((s) => s.kind === "deadline")?.date?.slice(0, 10) === closeDate, closedCycleLeaksDeadline: st === "closed" && hasDeadlineStop });
}
out.planRoute = { rows: routeRows, closedLeaks: routeRows.filter((r) => r.closedCycleLeaksDeadline).length, deadlineMismatches: routeRows.filter((r) => !r.deadlineMatchesCycle).length };

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, "eval-misc.json"), JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 1).slice(0, 6000));
void readFileSync;
