import {
  STAMP_MOTIFS,
  STAMP_PALETTES,
  type CycleStatus,
  type Rule,
  type Scheme,
  type StampFrameStyle,
  type StampMotif,
  type StampPalette,
  type StampSpec,
} from "./schemas";

export type CutLineAPalette = "sage" | "rose" | "navy";
export type CutLineAMotif = "sea" | "mountain" | "skyline" | "plain";

export interface DerivedStamp {
  seed: number;
  frameStyle: StampFrameStyle;
  palette: StampPalette;
  motif: StampMotif;
}

export interface ClampedStamp {
  frameStyle: 1;
  palette: CutLineAPalette;
  motif: CutLineAMotif;
  seed: number;
}

export interface StampFaceInfo {
  numeral: number | null;
  displayNumeral: string;
  encodedCount: number;
  verifiedCount: number;
  caption: string;
  accessibleName: string;
  isUnverifiedFrame: boolean;
  isListingOnly: boolean;
}

const PALETTE_CLAMP: Record<StampPalette, CutLineAPalette> = {
  sage: "sage",
  rose: "rose",
  navy: "navy",
  mustard: "sage",
  teal: "navy",
  plum: "rose",
};

const MOTIF_CLAMP: Record<StampMotif, CutLineAMotif> = {
  sea: "sea",
  mountain: "mountain",
  skyline: "skyline",
  plain: "plain",
  forest: "mountain",
  desert: "plain",
  island: "sea",
  river: "skyline",
  campus: "skyline",
  coast: "sea",
};

const CONDITION_LABELS: Record<CycleStatus, string> = {
  open: "Open",
  closed: "Closed",
  expected: "Expected",
  unconfirmed: "Unconfirmed",
};

export function fnv1a32(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function deriveStamp(id: string): DerivedStamp {
  const seed = fnv1a32(id);
  return {
    seed,
    frameStyle: ((seed % 4) + 1) as StampFrameStyle,
    palette: STAMP_PALETTES[(seed >>> 2) % STAMP_PALETTES.length],
    motif: STAMP_MOTIFS[(seed >>> 5) % STAMP_MOTIFS.length],
  };
}

export function clampStampForCutLineA(stamp: Pick<StampSpec, "palette" | "motif" | "seed">): ClampedStamp {
  return {
    frameStyle: 1,
    palette: PALETTE_CLAMP[stamp.palette],
    motif: MOTIF_CLAMP[stamp.motif],
    seed: stamp.seed,
  };
}

export function isRuleHumanVerified(rule: Pick<Rule, "confidence" | "verifiedAt" | "verifiedBy">): boolean {
  return (
    rule.confidence === "high" &&
    typeof rule.verifiedAt === "string" &&
    Array.isArray(rule.verifiedBy) &&
    rule.verifiedBy.length > 0
  );
}

/**
 * Derives the stamp face presentation and accessible name per spec §0.5, §0.12, and G-STAMP-1..G-STAMP-4.
 * The denomination numeral is the count of encoded rules (never a score or percentage).
 */
export function stampFace(
  scheme: Pick<Scheme, "id" | "shortName" | "name" | "tier" | "stamp">,
  rules: readonly Pick<Rule, "schemeId" | "confidence" | "verifiedAt" | "verifiedBy">[],
  condition: CycleStatus,
): StampFaceInfo {
  const schemeRules = rules.filter((r) => r.schemeId === scheme.id);
  const encodedCount = schemeRules.length;
  const verifiedCount = schemeRules.filter((r) => isRuleHumanVerified(r)).length;
  const conditionLabel = CONDITION_LABELS[condition];

  if (scheme.tier === "C" || encodedCount === 0) {
    return {
      numeral: null,
      displayNumeral: "—",
      encodedCount: 0,
      verifiedCount: 0,
      caption: "Listing only, no rules encoded",
      accessibleName: `${scheme.shortName}, listing only, condition ${conditionLabel}`,
      isUnverifiedFrame: condition === "unconfirmed",
      isListingOnly: true,
    };
  }

  const ruleWord = encodedCount === 1 ? "rule" : "rules";
  return {
    numeral: encodedCount,
    displayNumeral: String(encodedCount),
    encodedCount,
    verifiedCount,
    caption: `${verifiedCount} verified by a person`,
    accessibleName: `${scheme.shortName}, ${scheme.stamp.countryText}, ${encodedCount} ${ruleWord}, ${verifiedCount} verified by a person, condition ${conditionLabel}`,
    isUnverifiedFrame: verifiedCount === 0,
    isListingOnly: false,
  };
}
