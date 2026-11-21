/**
 * Shared UI domain types matching overseas_enterprise_spec.md §0.12 and desain.md §9, §11.2.
 * Kept self-contained inside components/ so Step 1 can compile cleanly in parallel with lib/ work.
 */

export type VerdictStatus = "met" | "partly" | "not_met" | "unknown" | "not_applicable";

export type StampCondition = "open" | "closing_soon" | "expected" | "closed" | "unconfirmed";

export type StoredStampPalette = "sage" | "rose" | "navy" | "mustard" | "teal" | "plum";
export type V1StampPalette = "sage" | "rose" | "navy";

export type StoredStampMotif =
  | "mountain"
  | "sea"
  | "plain"
  | "skyline"
  | "forest"
  | "desert"
  | "island"
  | "river"
  | "campus"
  | "coast";

export type V1StampMotif = "sea" | "mountain" | "skyline" | "plain";

export type SortingArea =
  | "eligibility"
  | "academic_standing"
  | "tests"
  | "experience"
  | "documents"
  | "commitments"
  | "selection_stages";
