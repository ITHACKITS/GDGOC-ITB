import { z } from "zod";

export const ENGINE_VERSION = "0.2.0";

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_DATETIME_OFFSET_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isValidIsoDateString(val: string): boolean {
  if (!ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isValidIsoDateTimeString(val: string): boolean {
  if (!ISO_DATETIME_OFFSET_RE.test(val)) return false;
  return !Number.isNaN(Date.parse(val));
}

export const IsoDateSchema = z.string().refine(isValidIsoDateString, {
  message: "Must be a valid ISO date (YYYY-MM-DD)",
});

export const IsoDateTimeSchema = z.string().refine(isValidIsoDateTimeString, {
  message: "Must be a valid ISO datetime with timezone offset",
});

export const AREAS = [
  "eligibility",
  "academic_standing",
  "tests",
  "experience",
  "documents",
  "commitments",
  "selection_stages",
] as const;

export const AreaSchema = z.enum(AREAS);

export const STATUSES = ["met", "partly", "not_met", "unknown", "not_applicable"] as const;
export const StatusSchema = z.enum(STATUSES);

export const SEVERITIES = ["blocker", "required", "advisory"] as const;
export const SeveritySchema = z.enum(SEVERITIES);

export const CONFIDENCES = ["high", "medium", "low", "unverified"] as const;
export const ConfidenceSchema = z.enum(CONFIDENCES);

export const CYCLE_STATUSES = ["open", "closed", "expected", "unconfirmed"] as const;
export const CycleStatusSchema = z.enum(CYCLE_STATUSES);

export const STAMP_PALETTES = ["sage", "rose", "navy", "mustard", "teal", "plum"] as const;
export const StampPaletteSchema = z.enum(STAMP_PALETTES);

export const STAMP_MOTIFS = [
  "mountain",
  "sea",
  "plain",
  "skyline",
  "forest",
  "desert",
  "island",
  "river",
  "campus",
  "coast",
] as const;
export const StampMotifSchema = z.enum(STAMP_MOTIFS);

export const StampFrameStyleSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

export const DisplayTimezoneSchema = z.enum(["Asia/Jakarta", "UTC", "Europe/London"]);

export const SchemeLevelSchema = z.enum([
  "master",
  "doctoral",
  "master_doctoral",
  "bachelor",
  "non_degree",
  "all",
]);

export const TierSchema = z.enum(["A", "B", "C"]);

export const WorkTypeSchema = z.enum(["full_time", "part_time", "voluntary", "internship"]);

export const GpaScaleSchema = z.enum(["4.0", "5.0", "10", "100", "other"]);

export const ProviderSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  country: z.string().min(1),
  officialDomains: z.array(z.string().min(1)).min(1),
  contact: z.string().optional(),
  scamWarningNote: z.string().optional(),
});

export const SourceSchema = z.strictObject({
  id: z.string().min(1),
  url: z.string().url(),
  publisher: z.string().min(1),
  type: z.enum(["official", "partner", "media"]),
  readMethod: z.enum(["raw", "rendered", "summary", "snippet", "mirror"]),
  readAt: IsoDateSchema,
  readBy: z.enum(["ai-agent", "person"]),
  checkMethod: z.enum(["fetch", "browser", "manual"]),
  contentHash: z.string().optional(),
  lastCheckedAt: IsoDateTimeSchema.optional(),
  tosNote: z.string().optional(),
});

export const StampSchema = z.strictObject({
  countryText: z.string().min(1),
  frameStyle: StampFrameStyleSchema,
  palette: StampPaletteSchema,
  motif: StampMotifSchema,
  seed: z.number().int().nonnegative(),
});

export const NotEncodedItemSchema = z.strictObject({
  area: AreaSchema,
  criteria: z.array(z.string().min(1)).min(1),
  note: z.string().min(1),
});

export const SchemeSchema = z.strictObject({
  id: z.string().min(1),
  providerId: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  level: SchemeLevelSchema,
  destinations: z.array(z.string().min(1)).min(1),
  tier: TierSchema,
  ships: z.boolean(),
  criteria: z.array(z.string().min(1)).min(1).optional(),
  currentCycleId: z.string().min(1),
  referenceCycleId: z.string().min(1),
  stamp: StampSchema,
  listingNotes: z.array(z.string()),
  notEncoded: z.array(NotEncodedItemSchema).optional(),
  officialUrl: z.string().url().optional(),
  scamNote: z.string().optional(),
});

export const CycleStageSchema = z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  start: IsoDateSchema.optional(),
  end: IsoDateSchema.optional(),
  resultsOn: IsoDateSchema.optional(),
});

export const CycleReferenceDatesSchema = z.strictObject({
  ageOn: IsoDateSchema.optional(),
  testValidAnchor: IsoDateSchema.optional(),
  degreeCutoffDate: IsoDateSchema.optional(),
});

export const CycleSchema = z.strictObject({
  id: z.string().min(1),
  schemeId: z.string().min(1),
  label: z.string().min(1),
  statusOverride: CycleStatusSchema.optional(),
  openAt: IsoDateTimeSchema.optional(),
  closeAt: IsoDateTimeSchema.optional(),
  closeEndOfMinute: z.boolean().optional(),
  displayTimezone: DisplayTimezoneSchema,
  referenceDates: CycleReferenceDatesSchema,
  stages: z.array(CycleStageSchema),
  note: z.string().optional(),
  sourceIds: z.array(z.string().min(1)),
  confidence: ConfidenceSchema,
  verifiedAt: IsoDateSchema.optional(),
});

const AcceptedTestSchema = z.strictObject({
  test: z.string().min(1),
  scale: z.string().min(1),
  ordinal: z.array(z.string().min(1)).min(2).optional(),
  minByContext: z.record(z.string(), z.string().min(1)),
});

export const RuleParamsSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("number_min"),
    field: z.literal("gpa"),
    scale: z.literal("4.0"),
    lookupBy: z.array(z.enum(["level", "criterion", "track"])).optional(),
    table: z.record(z.string(), z.string().min(1)),
  }),
  z.strictObject({
    type: z.literal("enum_in"),
    field: z.string().min(1),
    allowed: z.array(z.string().min(1)).min(1).optional(),
    lookupBy: z.array(z.string().min(1)).min(1).optional(),
    allowedByContext: z.record(z.string(), z.array(z.string().min(1)).min(1)).optional(),
  }),
  z.strictObject({
    type: z.literal("must_not"),
    flag: z.string().min(1),
    question: z.string().min(1),
  }),
  z.strictObject({
    type: z.literal("age_max_on_date"),
    refDateFrom: z.literal("cycle.ageOn"),
    lookupBy: z.array(z.enum(["level", "criterion"])),
    table: z.record(z.string(), z.number().int().positive()),
  }),
  z.strictObject({
    type: z.literal("born_on_or_after"),
    date: IsoDateSchema,
  }),
  z.strictObject({
    type: z.literal("date_valid_on"),
    of: z.enum(["test", "document"]),
    anchorFrom: z.enum(["cycle.testValidAnchor", "plannedSubmission"]).optional(),
    floor: IsoDateSchema.optional(),
    windowYears: z.number().positive().optional(),
    inclusive: z.boolean(),
  }),
  z.strictObject({
    type: z.literal("test_requirement"),
    accepted: z.array(AcceptedTestSchema).min(1),
    contextBy: z.array(z.enum(["studyLocation", "level", "track"])),
    minComponent: z.string().min(1).optional(),
  }),
  z.strictObject({
    type: z.literal("waiver_if"),
    when: z.strictObject({
      flag: z.literal("hasUnconditionalLoA"),
      equals: z.literal(true),
    }),
    waives: z.array(z.string().min(1)).min(1),
  }),
  z.strictObject({
    type: z.literal("document_required"),
    items: z.array(z.strictObject({ key: z.string().min(1), label: z.string().min(1) })).min(1),
    minCount: z.number().int().positive().optional(),
  }),
  z.strictObject({
    type: z.literal("commitment"),
    key: z.string().min(1),
    minYears: z.number().positive().optional(),
    noBond: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("manual_check"),
    prompt: z.string().min(1),
  }),
  z.strictObject({
    type: z.literal("years_since"),
    field: z.enum(["degreeCompletedOn", "firstDegreeCompletedOn"]),
    minYears: z.number().positive().optional(),
    maxYears: z.number().positive().optional(),
    anchorFrom: z.enum(["cycle.closeAt", "cycle.degreeCutoffDate", "plannedSubmission"]),
  }),
  z.strictObject({
    type: z.literal("hours_calculator"),
    minHours: z.number().positive(),
    minSpanMonths: z.number().positive(),
    maxPeriods: z.number().int().positive(),
    includeWindow: z.enum(["afterDegree", "any"]),
    includeTypes: z.array(WorkTypeSchema).min(1),
  }),
]);

export const AppliesWhenSchema = z.union([
  z.strictObject({ field: z.string().min(1), equals: z.union([z.string(), z.boolean()]) }),
  z.strictObject({ field: z.string().min(1), in: z.array(z.string().min(1)).min(1) }),
  z.strictObject({ field: z.string().min(1), notIn: z.array(z.string().min(1)).min(1) }),
]);

export const GapActionSchema = z.strictObject({
  id: z.string().min(1),
  label: z.string().min(1),
  leadTimeDays: z.number().nonnegative().nullable(),
  dependsOn: z.array(z.string().min(1)).optional(),
  changesVerdictTo: StatusSchema,
});

export const RuleSchema = z.strictObject({
  id: z.string().min(1),
  schemeId: z.string().min(1),
  area: AreaSchema,
  severity: SeveritySchema,
  statement: z.string().min(1),
  params: RuleParamsSchema,
  appliesWhen: AppliesWhenSchema.optional(),
  gapAction: GapActionSchema.optional(),
  overseasEstimate: z.boolean().optional(),
  sourceId: z.string().min(1),
  sourceQuote: z.string().optional(),
  confidence: ConfidenceSchema,
  verifiedAt: IsoDateSchema.optional(),
  verifiedBy: z.array(z.string().min(1)).optional(),
  version: z.number().int().min(1),
});

export const SeedDatasetSchema = z.strictObject({
  dataVersion: z.string().min(1),
  asOf: IsoDateSchema,
  researchedBy: z.string().optional(),
  notes: z.string().optional(),
  providers: z.array(ProviderSchema),
  sources: z.array(SourceSchema),
  schemes: z.array(SchemeSchema),
  cycles: z.array(CycleSchema),
  rules: z.array(RuleSchema),
});

export const DatasetManifestSchema = z.strictObject({
  dataVersion: z.string().min(1),
  asOf: IsoDateSchema,
  dataHash: z.string().regex(/^[0-9a-f]{64}$/),
  shortHash: z.string().regex(/^[0-9a-f]{8}$/),
  shippedSchemeCount: z.number().int().nonnegative(),
  heldSchemeCount: z.number().int().nonnegative(),
  ruleCount: z.number().int().nonnegative(),
  verifiedRuleCount: z.number().int().nonnegative(),
  countsByScheme: z.record(z.string(), z.number().int().nonnegative()),
});

export const DossierTestSchema = z.strictObject({
  test: z.string().min(1),
  score: z.string().min(1),
  scale: z.string().min(1).optional(),
  lowestBand: z.string().nullable().optional(),
  takenOn: z.string().nullable().optional(),
  issuedOn: z.string().nullable().optional(),
  issuer: z.string().optional(),
});

export const DossierWorkPeriodSchema = z.strictObject({
  start: z.string(),
  end: z.string(),
  hoursPerWeek: z.number(),
  type: WorkTypeSchema,
});

export const DossierPlanSchema = z.strictObject({
  level: z.enum(["S2", "S3"]).nullable().optional(),
  studyLocation: z.enum(["domestic", "overseas"]).nullable().optional(),
  criterion: z.string().nullable().optional(),
  track: z.string().nullable().optional(),
  plannedSubmission: z.string().nullable().optional(),
});

export const DossierGpaSchema = z.strictObject({
  value: z.string(),
  scale: GpaScaleSchema,
});

export const DossierDegreeSchema = z.strictObject({
  level: z.string().nullable().optional(),
  completedOn: z.string().nullable().optional(),
  firstCompletedOn: z.string().nullable().optional(),
  gpa: DossierGpaSchema.nullable().optional(),
});

export const DossierSchema = z.strictObject({
  schemaVersion: z.literal(1),
  id: z.string().min(1),
  label: z.string().min(1),
  synthetic: z.literal(true),
  birthDate: z.string().nullable().optional(),
  citizenship: z.string().nullable().optional(),
  residenceCountry: z.string().nullable().optional(),
  plan: DossierPlanSchema.optional(),
  degree: DossierDegreeSchema.optional(),
  tests: z.array(DossierTestSchema),
  actionEstimates: z.record(z.string(), z.number().int().nonnegative()).optional(),
  work: z.array(DossierWorkPeriodSchema),
  flags: z.record(z.string(), z.boolean().nullable()),
  documentsReady: z.record(z.string(), z.boolean().nullable()),
  commitments: z.record(z.string(), z.boolean().nullable()),
});

export const VerdictSourceSchema = z.strictObject({
  id: z.string().min(1),
  url: z.string().url(),
  verifiedAt: IsoDateSchema.optional(),
  confidence: ConfidenceSchema,
});

export const VerdictSchema = z.strictObject({
  ruleId: z.string().min(1),
  ruleVersion: z.number().int().min(1),
  area: AreaSchema,
  status: StatusSchema,
  reasonCode: z.string().min(1),
  inputsUsed: z.record(z.string(), z.unknown()),
  inputsNeeded: z.array(z.string()).optional(),
  referenceDate: IsoDateSchema.optional(),
  declaredSeverity: SeveritySchema,
  effectiveSeverity: SeveritySchema,
  verified: z.boolean(),
  overseasEstimate: z.boolean().optional(),
  source: VerdictSourceSchema,
});

export const CheckSummarySchema = z.strictObject({
  tag: z.enum(["blocked", "needs_info", "no_blockers_found"]),
  reason: z.literal("NO_VERIFIED_RULES").optional(),
  unverifiedMissingOrUnknown: z.number().int().nonnegative(),
});

export const NextActionSchema = z.strictObject({
  ruleId: z.string().min(1),
  actionId: z.string().min(1),
  label: z.string().min(1),
  leadTimeDays: z.number().nonnegative().nullable(),
  changesVerdictTo: StatusSchema,
});

export const CheckResultSchema = z.strictObject({
  schemeId: z.string().min(1),
  cycleId: z.string().min(1),
  dataVersion: z.string().min(1),
  dataHash: z.string().min(1),
  engineVersion: z.string().min(1),
  evaluatedOn: IsoDateSchema,
  inputFingerprint: z.string().min(1).optional(),
  verdicts: z.array(VerdictSchema),
  summary: CheckSummarySchema,
  nextActions: z.array(NextActionSchema),
});

export const RouteStopKindSchema = z.enum([
  "open",
  "deadline",
  "stage",
  "action",
  "last_cycle_reference",
]);

export const RouteStopStateSchema = z.enum([
  "done",
  "overdue",
  "upcoming",
  "reference",
  "undated",
]);

export const RouteStopSchema = z.strictObject({
  id: z.string().min(1),
  schemeId: z.string().min(1),
  cycleId: z.string().min(1),
  kind: RouteStopKindSchema,
  label: z.string().min(1),
  date: IsoDateSchema.nullable(),
  endDate: IsoDateSchema.optional(),
  state: RouteStopStateSchema,
  dashed: z.boolean(),
  isUserEstimate: z.boolean(),
  estimateDays: z.number().int().nonnegative().nullable().optional(),
  estimateNote: z.string().optional(),
  actionId: z.string().optional(),
  ruleId: z.string().optional(),
  checkedOn: IsoDateSchema.optional(),
});

export const AlbumEntrySchema = z.strictObject({
  schemeId: z.string().min(1),
  mountedAt: IsoDateSchema,
  checkedOn: IsoDateSchema,
  check: CheckResultSchema,
});

export const SourceChangeRecordSchema = z.strictObject({
  sourceId: z.string().min(1),
  detectedAt: IsoDateTimeSchema,
  previousHash: z.string().min(1),
  newHash: z.string().min(1),
  diffExcerpt: z.string(),
  affectedRuleIds: z.array(z.string()),
  state: z.enum(["detected", "in_review", "approved", "rejected"]),
  simulated: z.boolean(),
});

export const ProposalOpSchema = z.enum([
  "set_dossier_field",
  "mount_stamp",
  "remove_stamp",
  "add_route_stop",
  "move_route_stop",
  "remove_route_stop",
]);

export const ProposalSchema = z.strictObject({
  proposalId: z.string().min(1),
  op: ProposalOpSchema,
  target: z.string().min(1),
  to: z.unknown().optional(),
  baseHash: z.string().min(1),
});

export const StoredPersonalStateSchema = z.strictObject({
  schemaVersion: z.literal(1),
  savedOn: IsoDateSchema.optional(),
  hintsDismissed: z.boolean(),
  dossier: DossierSchema,
  checks: z.record(z.string(), CheckResultSchema),
  album: z.array(AlbumEntrySchema),
  chosenRouteActions: z.record(z.string(), z.array(z.string())),
  doneStopIds: z.array(z.string()),
});

export const StoredPrefsSchema = z.strictObject({
  schemaVersion: z.literal(1),
  motionMode: z.enum(["full", "reduced"]),
});

// Exported TypeScript types (exact §0.12 aliases + extensions)
export type IsoDate = z.infer<typeof IsoDateSchema>;
export type IsoDateTime = z.infer<typeof IsoDateTimeSchema>;
export type Area = z.infer<typeof AreaSchema>;
export type Status = z.infer<typeof StatusSchema>;
export type Severity = z.infer<typeof SeveritySchema>;
export type Confidence = z.infer<typeof ConfidenceSchema>;
export type CycleStatus = z.infer<typeof CycleStatusSchema>;
export type StampPalette = z.infer<typeof StampPaletteSchema>;
export type StampMotif = z.infer<typeof StampMotifSchema>;
export type StampFrameStyle = z.infer<typeof StampFrameStyleSchema>;
export type DisplayTimezone = z.infer<typeof DisplayTimezoneSchema>;
export type Provider = z.infer<typeof ProviderSchema>;
export type Source = z.infer<typeof SourceSchema>;
export type StampSpec = z.infer<typeof StampSchema>;
export type NotEncodedItem = z.infer<typeof NotEncodedItemSchema>;
export type Scheme = z.infer<typeof SchemeSchema>;
export type CycleStage = z.infer<typeof CycleStageSchema>;
export type Cycle = z.infer<typeof CycleSchema>;
export type RuleParams = z.infer<typeof RuleParamsSchema>;
export type AppliesWhen = z.infer<typeof AppliesWhenSchema>;
export type GapAction = z.infer<typeof GapActionSchema>;
export type Rule = z.infer<typeof RuleSchema>;
export type SeedDataset = z.infer<typeof SeedDatasetSchema>;
export type DatasetManifest = z.infer<typeof DatasetManifestSchema>;
export type DossierTest = z.infer<typeof DossierTestSchema>;
export type DossierWorkPeriod = z.infer<typeof DossierWorkPeriodSchema>;
export type Dossier = z.infer<typeof DossierSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
export type RuleVerdict = Verdict;
export type CheckSummary = z.infer<typeof CheckSummarySchema>;
export type NextAction = z.infer<typeof NextActionSchema>;
export type CheckResult = z.infer<typeof CheckResultSchema>;
export type RouteStop = z.infer<typeof RouteStopSchema>;
export type AlbumEntry = z.infer<typeof AlbumEntrySchema>;
export type ChangeRecord = z.infer<typeof SourceChangeRecordSchema>;
export type SourceChangeRecord = ChangeRecord;
export type ProposalOp = z.infer<typeof ProposalOpSchema>;
export type Proposal = z.infer<typeof ProposalSchema>;
export type StoredPersonalState = z.infer<typeof StoredPersonalStateSchema>;
export type StoredPrefs = z.infer<typeof StoredPrefsSchema>;
