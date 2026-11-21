import { activeLocale, pseudo, type Locale } from "@/lib/i18n";
import type { SortingArea, StampCondition, VerdictStatus } from "./types";

/**
 * Centralized Step 1 component strings (English only; spec §0.1, §0.9, desain.md §9 & §14).
 * Ready for fullstack-dev to fold into lib/i18n/messages.en.ts in Step 2.
 * Automatically respects NEXT_PUBLIC_LOCALE=pseudo via lib/i18n pseudo().
 */
export const COMPONENT_STRINGS = {
  "verdict.met": "Met",
  "verdict.partly": "Partly met",
  "verdict.not_met": "Missing",
  "verdict.unknown": "Unknown",
  "verdict.not_applicable": "N/A",

  "condition.open": "Open",
  "condition.closing_soon": "Closing soon",
  "condition.expected": "Expected",
  "condition.closed": "Closed",
  "condition.unconfirmed": "Unconfirmed",

  "condition.defaultLine.open": "Applications open",
  "condition.defaultLine.closing_soon": "Closing soon",
  "condition.defaultLine.expected": "Expected cycle",
  "condition.defaultLine.closed": "Cycle closed",
  "condition.defaultLine.unconfirmed": "Dates not confirmed",

  "stamp.listingOnlyCaption": "Listing only, no rules encoded",
  "stamp.listingOnlyA11y": "listing only",
  "stamp.rulesCaption": "encoded rules",
  "stamp.sourceChanged": "Source changed, re-verify pending",
  "stamp.outOfDate": "Out of date",
  "stamp.unverifiedWatermark": "Unverified",
  "stamp.postmarkFieldHint": "Postmark field",

  "area.eligibility": "Eligibility",
  "area.academic_standing": "Academic standing",
  "area.tests": "Tests",
  "area.experience": "Experience",
  "area.documents": "Documents",
  "area.commitments": "Commitments",
  "area.selection_stages": "Selection stages",

  "explain.title": "Inspector's notes",
  "explain.close": "Close",
  "explain.closeLabel": "Close Inspector's notes",
  "explain.unverified": "Unverified",
  "explain.verified": "Verified",
  "explain.wouldBlockOnceVerified": "Would block once verified",
  "explain.inShort": "In short",
  "explain.youEntered": "You entered",
  "explain.nothingEntered": "Nothing entered",
  "explain.ruleRequirement": "Rule requirement",
  "explain.area": "Area",
  "explain.referenceDate": "Reference date",
  "explain.ruleVersion": "Rule version",
  "explain.status": "Status",
  "explain.source": "Official source",
  "explain.opensInNewTab": "(opens in a new tab)",
  "explain.notYetVerified": "Not yet verified by a person",
  "explain.whatChanges": "What would change this verdict",
  "explain.disclaimer": "Decision support only. The provider decides.",

  "landing.h1": "Know what each scholarship asks, before you apply.",
  "landing.lede":
    "Overseas checks your profile against each scholarship's published requirements and shows what you still lack.",
  "landing.footnote":
    "Built for Indonesian students comparing international scholarships. No account required; answers stay in your browser.",
  "landing.stampsLabel": "Sample stamps from the 15-scheme catalogue",
  "landing.howTitle": "How the Harbour Sorting Hall works",
  "landing.howSub":
    "Three deterministic Rules Engine desks run locally in your browser with zero model guesswork. Four planned desks remain shuttered until built.",
  "landing.honestTitle": "Honest status and data transparency",

  "hall.heading": "Harbour Sorting Hall",
  "hall.headingList": "Harbour Sorting Hall — List view",
  "hints.title": "Welcome to the Harbour Sorting Hall",
  "hints.step": "Step {n}",
  "hints.s1.title": "Pick a stamp",
  "hints.s1.body": "Open the Stamp Drawer and choose one of the 15 shipped scholarship stamps.",
  "hints.s2.title": "Fill the Declaration slip",
  "hints.s2.body": "Answer only what that stamp's rules ask. You can always choose I do not know.",
  "hints.s3.title": "Check verdicts and plan your route",
  "hints.s3.body":
    "Inspect every rule verdict with its official source, build your Packing list, and add stops to your Postal route.",

  "toast.undo": "Undo",
  "toast.dismiss": "Dismiss",
  "toast.dismissLabel": "Dismiss notification",
} as const;

export type ComponentStringKey = keyof typeof COMPONENT_STRINGS;

export function c(key: ComponentStringKey, locale: Locale = activeLocale()): string {
  const raw = COMPONENT_STRINGS[key];
  return locale === "pseudo" ? pseudo(raw) : raw;
}

/** Like c(), for messages with {name} placeholders (placeholders survive the pseudo-locale untouched). */
export function cv(
  key: ComponentStringKey,
  vars: Record<string, string | number>,
  locale: Locale = activeLocale(),
): string {
  let text = c(key, locale);
  for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

export function verdictLabel(status: VerdictStatus, locale: Locale = activeLocale()): string {
  return c(`verdict.${status}`, locale);
}

/** Exact English label for SVG postmarks (language-neutral per desain.md §13 and Step 1 render gate). */
export function postmarkVerdictText(status: VerdictStatus): string {
  return COMPONENT_STRINGS[`verdict.${status}`];
}

export function conditionLabel(condition: StampCondition, locale: Locale = activeLocale()): string {
  return c(`condition.${condition}`, locale);
}

export function areaLabel(area: SortingArea, locale: Locale = activeLocale()): string {
  return c(`area.${area}`, locale);
}

export function formatStaleDays(days: number, locale: Locale = activeLocale()): string {
  const plural = new Intl.PluralRules("en").select(days);
  const formatted = new Intl.NumberFormat("en").format(days);
  const raw = plural === "one" ? `Not re-read for ${formatted} day` : `Not re-read for ${formatted} days`;
  return locale === "pseudo" ? pseudo(raw) : raw;
}

export function formatVerifiedOn(date: string, sourceChanged: boolean, locale: Locale = activeLocale()): string {
  const raw = sourceChanged ? `Verified on ${date}, source changed since` : `Verified on ${date}`;
  return locale === "pseudo" ? pseudo(raw) : raw;
}
