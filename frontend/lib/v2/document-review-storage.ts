/**
 * Browser-safe localStorage persistence for Examiner document review summaries.
 *
 * UU PDP Privacy Invariant:
 * Stores ONLY structured review verdicts and metadata (criteria, strengths,
 * revisions, word count, file name). Raw uploaded document text or file bytes
 * are NEVER persisted to localStorage.
 */

export const DOC_REVIEW_STORAGE_PREFIX = "overseas.v2.doc_reviews.";

export type StoredCriterionStatus = "met" | "partly" | "missing";

export interface StoredDocumentCriterion {
  readonly id: string;
  readonly label: string;
  readonly status: StoredCriterionStatus;
  readonly note: string;
}

export interface StoredDocumentReview {
  readonly mode: "live" | "deterministic";
  readonly schemeId: string;
  readonly docKey: string;
  readonly docLabel: string;
  readonly fileName: string | null;
  readonly scrubbed: boolean;
  readonly scrubbedPiiCount?: number;
  readonly wordCount: number;
  readonly expectedRange: readonly [number, number];
  readonly criteria: readonly StoredDocumentCriterion[];
  readonly strengths: readonly string[];
  readonly revisions: readonly string[];
  readonly summary?: string;
  readonly suggestedStatus: "in_progress" | "ready";
  readonly reviewedAt: string;
  readonly disclosure: string;
}

function isBrowserStorageAvailable(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function buildStorageKey(planKey: string): string {
  const safePlan = planKey.trim() || "default";
  return `${DOC_REVIEW_STORAGE_PREFIX}${safePlan}`;
}

function sanitizeForStorage(review: StoredDocumentReview): StoredDocumentReview {
  return {
    mode: review.mode === "live" ? "live" : "deterministic",
    schemeId: String(review.schemeId ?? ""),
    docKey: String(review.docKey ?? ""),
    docLabel: String(review.docLabel ?? ""),
    fileName: typeof review.fileName === "string" ? review.fileName : null,
    scrubbed: Boolean(review.scrubbed),
    scrubbedPiiCount:
      typeof review.scrubbedPiiCount === "number" ? review.scrubbedPiiCount : undefined,
    wordCount: Number.isFinite(review.wordCount) ? Math.max(0, Math.round(review.wordCount)) : 0,
    expectedRange: [
      Number(review.expectedRange?.[0] ?? 400),
      Number(review.expectedRange?.[1] ?? 1200),
    ],
    criteria: Array.isArray(review.criteria)
      ? review.criteria.map((c) => ({
          id: String(c.id ?? ""),
          label: String(c.label ?? ""),
          status:
            c.status === "met" || c.status === "partly" || c.status === "missing"
              ? c.status
              : "partly",
          note: String(c.note ?? ""),
        }))
      : [],
    strengths: Array.isArray(review.strengths)
      ? review.strengths.filter((s): s is string => typeof s === "string")
      : [],
    revisions: Array.isArray(review.revisions)
      ? review.revisions.filter((r): r is string => typeof r === "string")
      : [],
    summary: typeof review.summary === "string" ? review.summary : undefined,
    suggestedStatus: review.suggestedStatus === "ready" ? "ready" : "in_progress",
    reviewedAt:
      typeof review.reviewedAt === "string" && review.reviewedAt
        ? review.reviewedAt
        : new Date().toISOString(),
    disclosure:
      typeof review.disclosure === "string" && review.disclosure
        ? review.disclosure
        : "AI-made · Unverified",
  };
}

export function loadPlanDocReviews(
  planKey: string,
): Record<string, StoredDocumentReview> {
  if (!isBrowserStorageAvailable()) return {};
  try {
    const raw = window.localStorage.getItem(buildStorageKey(planKey));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const entries: Record<string, StoredDocumentReview> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (v && typeof v === "object") {
        entries[k] = sanitizeForStorage(v as StoredDocumentReview);
      }
    }
    return entries;
  } catch {
    return {};
  }
}

export function savePlanDocReview(
  planKey: string,
  docKey: string,
  review: StoredDocumentReview,
): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    const existing = loadPlanDocReviews(planKey);
    existing[docKey] = sanitizeForStorage(review);
    window.localStorage.setItem(buildStorageKey(planKey), JSON.stringify(existing));
  } catch {
    // Ignore quota or private-mode errors gracefully
  }
}

export function deletePlanDocReview(planKey: string, docKey: string): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    const existing = loadPlanDocReviews(planKey);
    if (!(docKey in existing)) return;
    delete existing[docKey];
    if (Object.keys(existing).length === 0) {
      window.localStorage.removeItem(buildStorageKey(planKey));
    } else {
      window.localStorage.setItem(buildStorageKey(planKey), JSON.stringify(existing));
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearAllDocumentReviews(): void {
  if (!isBrowserStorageAvailable()) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(DOC_REVIEW_STORAGE_PREFIX)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}
