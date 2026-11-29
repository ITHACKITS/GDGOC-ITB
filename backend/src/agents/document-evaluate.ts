/**
 * Deterministic per-criterion evaluation with gate awareness.
 * A criterion is "met" only when DISTINCT rubric keywords co-occur in one short window of natural prose
 * (see document-text.ts), the draft passed every hard gate, and it is long enough to be credited.
 */
import type { DocumentCriterionRubric } from "./document-rubrics";
import type { GateReport } from "./document-gates";
import {
  findEvidenceWindow,
  findKeywordHits,
  windowHasSpecifics,
  type DocToken,
} from "./document-text";

export type CriterionStatus = "met" | "partly" | "missing";

const RANK: Record<CriterionStatus, number> = { missing: 0, partly: 1, met: 2 };

/** The lower (more conservative) of two statuses. */
export function lowerStatus(a: CriterionStatus, b: CriterionStatus): CriterionStatus {
  return RANK[a] <= RANK[b] ? a : b;
}

export interface DeterministicCriterionResult {
  readonly status: CriterionStatus;
  /** Distinct keywords found anywhere (for note text). */
  readonly matchedKeywords: readonly string[];
  /** Distinct keywords inside the credited evidence window. */
  readonly windowKeywords: readonly string[];
  readonly hasSpecifics: boolean;
  /** True when a hard gate (not missing content) forced the verdict. */
  readonly suspicious: boolean;
}

/** Token positions covered by keywords of any criterion in the rubric. */
export function rubricKeywordTokenSet(
  tokens: readonly DocToken[],
  criteria: readonly DocumentCriterionRubric[],
): Set<number> {
  const all = [...new Set(criteria.flatMap((c) => c.keywords))];
  const covered = new Set<number>();
  for (const h of findKeywordHits(tokens, all)) {
    for (let i = h.start; i <= h.end; i++) covered.add(i);
  }
  return covered;
}

export function evaluateCriterionDeterministic(params: {
  readonly criterion: DocumentCriterionRubric;
  readonly tokens: readonly DocToken[];
  readonly gates: GateReport;
  readonly rubricKeywordTokens?: ReadonlySet<number>;
}): DeterministicCriterionResult {
  const { criterion, tokens, gates, rubricKeywordTokens } = params;
  if (gates.hardFail) {
    return { status: "missing", matchedKeywords: [], windowKeywords: [], hasSpecifics: false, suspicious: true };
  }

  const hits = findKeywordHits(tokens, criterion.keywords);
  const matched = [...new Set(hits.map((h) => criterion.keywords[h.keywordIndex]))];
  const required = criterion.minMatches ?? 2;
  const win = findEvidenceWindow(
    tokens,
    hits,
    criterion.keywords,
    required,
    undefined,
    rubricKeywordTokens,
  );
  const hasSpecifics = win ? windowHasSpecifics(tokens, win) : false;
  const specificityMet = !criterion.requiresSpecifics || hasSpecifics;

  let status: CriterionStatus;
  if (win && specificityMet && !gates.tooShort) status = "met";
  else if (matched.length >= 1) status = "partly";
  else status = "missing";

  return {
    status,
    matchedKeywords: matched,
    windowKeywords: win?.distinct ?? [],
    hasSpecifics,
    suspicious: false,
  };
}
