import { z } from "zod";
import {
  DossierSchema,
  ProposalOpSchema,
  ProposalSchema,
  type Dossier,
  type Proposal,
  type ProposalOp,
} from "../../backend/src/data/schemas";

export { DossierSchema, ProposalOpSchema, ProposalSchema };
export type { Dossier, Proposal, ProposalOp };

export const MAX_SAVED_PLANS = 20;

export const StartDegreeSchema = z.enum(["Master", "PhD"]);
export type StartDegree = z.infer<typeof StartDegreeSchema>;

export const StartAnswersSchema = z.strictObject({
  destination: z.string().min(1),
  degree: StartDegreeSchema,
  startYear: z.number().int().min(2025).max(2035),
  demoDossierId: z.string().nullable().optional(),
  // Enrichment the /start page adds after the CV follow-up questions (must mirror the client StartAnswers).
  studyLocation: z.enum(["overseas", "domestic"]).nullable().optional(),
  scholarshipCriterion: z.string().regex(/^[a-z_]{1,40}$/).nullable().optional(),
  scholarshipTrack: z.string().regex(/^[a-z_]{1,40}$/).nullable().optional(),
  graduationYear: z.number().int().min(1950).max(2100).nullable().optional(),
  degreeCompletedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  workYears: z.number().min(0).max(60).nullable().optional(),
  hasUnconditionalLoA: z.boolean().nullable().optional(),
});
export type StartAnswers = z.infer<typeof StartAnswersSchema>;

export const KoiPatternSchema = z.enum(["vermilion", "harbour", "teal", "gold"]);
export type KoiPattern = z.infer<typeof KoiPatternSchema>;

export const PlanRouteStateSchema = z.strictObject({
  chosenActionIds: z.array(z.string()),
  doneStopIds: z.array(z.string()),
});
export type PlanRouteState = z.infer<typeof PlanRouteStateSchema>;

export const PlanSnapshotSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  pattern: KoiPatternSchema,
  createdAt: z.string().min(1),
  answers: StartAnswersSchema,
  dossier: DossierSchema,
  focusSchemeId: z.string().min(1),
  agentOutputs: z.record(z.string(), z.unknown()),
  routeState: PlanRouteStateSchema,
  sourcesAsOf: z.string().min(1),
  outOfDate: z.boolean().optional(),
});
export type PlanSnapshot = z.infer<typeof PlanSnapshotSchema>;

export const SavedPlansArraySchema = z.array(PlanSnapshotSchema).max(MAX_SAVED_PLANS);

export const ChatProposalDiffSchema = z.strictObject({
  proposalId: z.string().min(1),
  op: ProposalOpSchema,
  target: z.string().min(1),
  to: z.unknown().optional(),
  baseHash: z.string().min(1),
  label: z.string().min(1),
  beforeText: z.string(),
  afterText: z.string(),
});
export type ChatProposalDiff = z.infer<typeof ChatProposalDiffSchema>;

export const PlanReviewChangedItemSchema = z.strictObject({
  sourceId: z.string().min(1),
  schemeId: z.string().optional(),
  publisher: z.string().min(1),
  url: z.string().min(1),
  diffSummary: z.string().min(1),
  checkedAt: z.string().min(1),
});
export type PlanReviewChangedItem = z.infer<typeof PlanReviewChangedItemSchema>;

export const PlanReviewMissingItemSchema = z.strictObject({
  id: z.string().min(1),
  schemeId: z.string().min(1),
  kind: z.enum(["rule", "todo"]),
  label: z.string().min(1),
  status: z.string().min(1),
  date: z.string().nullable(),
  officialUrl: z.string().optional(),
});
export type PlanReviewMissingItem = z.infer<typeof PlanReviewMissingItemSchema>;

export const PlanReviewNextStepSchema = z.strictObject({
  stopId: z.string().min(1),
  schemeId: z.string().min(1),
  label: z.string().min(1),
  date: z.string().min(1),
  state: z.string().min(1),
});
export type PlanReviewNextStep = z.infer<typeof PlanReviewNextStepSchema>;

export const PlanReviewReportSchema = z.strictObject({
  changed: z.array(PlanReviewChangedItemSchema),
  missing: z.array(PlanReviewMissingItemSchema),
  next: PlanReviewNextStepSchema.nullable(),
  summaryText: z.string().min(1),
  proposals: z.array(ChatProposalDiffSchema),
});
export type PlanReviewReport = z.infer<typeof PlanReviewReportSchema>;
