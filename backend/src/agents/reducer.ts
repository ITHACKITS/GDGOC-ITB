import {
  getCommunityLinksForScheme,
  getDatasetMeta,
  getReferenceCycle,
  getRulesForScheme,
  getSchemeById,
  getShippedSchemes,
  getSourceById,
} from "@/lib/data";
import {
  getChangedSourcesForScheme,
  getSourceChanges,
} from "@/lib/data/changes";
import { DEMO_DOSSIERS, createEmptyDossier } from "@/lib/data/demo-dossiers";
import { fnv1a32 } from "@/lib/data/stamp";
import {
  dossierInputFingerprint,
  inputsNeeded,
  isCheckOutOfDate,
  runCheck,
} from "@/lib/engine";
import { buildPackingList, buildPostalRoute } from "@/lib/plan";
import {
  ChatProposalDiffSchema,
  createInitialOfficeState,
  reduceOfficeEvent,
  skipOfficeAnimations,
  type AgentOutputsBundle,
  type CartographerCostRow,
  type CartographerOutput,
  type ChatProposalDiff,
  type CheckResult,
  type CommunityOutput,
  type Dossier,
  type InspectorOutput,
  type InspectorSchemeRow,
  type NeedsAnswerQuestion,
  type OfficeEvent,
  type OfficeRunState,
  type PlanReviewChangedItem,
  type PlanReviewMissingItem,
  type PlanReviewNextStep,
  type PlanReviewReport,
  type PlanSnapshot,
  type PlannerOutput,
  type PostmasterOutput,
  type Scheme,
  type StartAnswers,
  type TelegraphistOutput,
  HONESTY_STRINGS,
} from "./types";
import { inspectCvText, parseCvPrefill } from "./cv-extract";
import { replaceEmails } from "./pii-safe";

export {
  createInitialOfficeState,
  reduceOfficeEvent,
  reduceOfficeEvent as reduce,
  skipOfficeAnimations,
};

function getDossierFieldByPath(dossier: Dossier, fieldPath: string): unknown {
  const parts = fieldPath.split(".");
  let cur: unknown = dossier;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function setDossierFieldByPath(dossier: Dossier, fieldPath: string, value: unknown): Dossier {
  const clone: Dossier = JSON.parse(JSON.stringify(dossier));
  const parts = fieldPath.split(".");
  let cur: Record<string, unknown> = clone as unknown as Record<string, unknown>;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (cur[key] === null || cur[key] === undefined || typeof cur[key] !== "object") {
      cur[key] = {};
    }
    cur = cur[key] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
  return clone;
}

/**
 * Maps the 3 `/start` answers (`destination`, `degree`, `startYear`) + optional demo dossier
 * and optional CV prefill into a schema-valid `Dossier` (`review-critic.md` §3.1).
 * - Q1 `destination` -> `dossier.plan.studyLocation` (`"domestic"` when `"ID"`, `"overseas"` otherwise).
 * - Q2 `degree` (`"Master"` -> `"S2"`, `"PhD"` -> `"S3"`) -> `dossier.plan.level`.
 * - Q3 `startYear` stays on `StartAnswers`; leaves `plan.plannedSubmission` as existing or null.
 * - Preserves `synthetic: true` for `DossierSchema` compatibility.
 */
export function answersToDossier(
  answers: StartAnswers,
  baseDossier?: Dossier,
  cvPrefill?: Partial<Dossier>,
): Dossier {
  const demoMatch = answers.demoDossierId
    ? DEMO_DOSSIERS.find((d) => d.id === answers.demoDossierId)
    : undefined;
  const seed = baseDossier ?? demoMatch ?? createEmptyDossier();

  const targetLevel: "S2" | "S3" = answers.degree === "PhD" ? "S3" : "S2";
  const destUpper = (answers.destination || "").toUpperCase();
  const isWildcardDest =
    !destUpper || destUpper === "ANY" || destUpper === "ALL" || destUpper === "GLOBAL";
  const studyLocation: "domestic" | "overseas" =
    isWildcardDest &&
    (seed.plan?.studyLocation === "domestic" ||
      seed.plan?.studyLocation === "overseas")
      ? seed.plan.studyLocation
      : destUpper === "ID"
        ? "domestic"
        : "overseas";

  const mergedDegree =
    cvPrefill?.degree || seed.degree
      ? {
        ...(seed.degree ?? {}),
        ...(cvPrefill?.degree ?? {}),
        gpa: cvPrefill?.degree?.gpa ?? seed.degree?.gpa ?? null,
      }
      : undefined;

  const mergedTests =
    cvPrefill?.tests && cvPrefill.tests.length > 0
      ? cvPrefill.tests
      : [...(seed.tests ?? [])];

  const mergedWork =
    cvPrefill?.work && cvPrefill.work.length > 0
      ? cvPrefill.work
      : [...(seed.work ?? [])];

  return {
    ...seed,
    schemaVersion: 1,
    synthetic: true,
    // Never default citizenship or residence: absent stays absent so the engine returns `unknown`.
    ...(cvPrefill?.citizenship ?? seed.citizenship
      ? { citizenship: cvPrefill?.citizenship ?? seed.citizenship }
      : {}),
    ...(cvPrefill?.residenceCountry ?? seed.residenceCountry
      ? { residenceCountry: cvPrefill?.residenceCountry ?? seed.residenceCountry }
      : {}),
    plan: {
      ...(seed.plan ?? {}),
      level: targetLevel,
      studyLocation,
    },
    ...(mergedDegree ? { degree: mergedDegree } : {}),
    tests: mergedTests,
    work: mergedWork,
    flags: { ...(seed.flags ?? {}), ...(cvPrefill?.flags ?? {}) },
    documentsReady: {
      ...(seed.documentsReady ?? {}),
      ...(cvPrefill?.documentsReady ?? {}),
    },
    commitments: { ...(seed.commitments ?? {}), ...(cvPrefill?.commitments ?? {}) },
  };
}

export function filterSchemesByAnswers(answers: StartAnswers): Scheme[] {
  const all = getShippedSchemes();
  const dest = answers.destination.toUpperCase();

  const filtered = all.filter((scheme) => {
    const levelMatches =
      answers.degree === "Master"
        ? scheme.level === "master" ||
        scheme.level === "master_doctoral" ||
        scheme.level === "all"
        : scheme.level === "doctoral" ||
        scheme.level === "master_doctoral" ||
        scheme.level === "all";
    if (!levelMatches) return false;

    if (dest === "ANY" || dest === "ALL" || dest === "GLOBAL") {
      return true;
    }
    return (
      scheme.destinations.includes(dest) || scheme.destinations.includes("GLOBAL")
    );
  });

  if (filtered.length === 0) {
    return [...all];
  }

  // Sort destination-specific schemes ahead of GLOBAL schemes so focusSchemeId matches the chosen country first.
  return [...filtered].sort((a, b) => {
    const aExact = a.destinations.includes(dest) ? 0 : 1;
    const bExact = b.destinations.includes(dest) ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    const tierOrder = { A: 0, B: 1, C: 2 };
    return tierOrder[a.tier] - tierOrder[b.tier];
  });
}

function buildCartographerRowsForScheme(
  scheme: Scheme,
  asOfDate: string,
): CartographerCostRow[] {
  const rules = getRulesForScheme(scheme.id);
  const firstSourceId = rules[0]?.sourceId ?? `src-${scheme.id}`;
  const source = getSourceById(firstSourceId);
  const sourceUrl =
    source?.url ?? scheme.officialUrl ?? "https://example.invalid/source-unavailable";
  const verifiedDate = source?.readAt ?? asOfDate;

  return [
    {
      id: `cost-${scheme.id}-tuition`,
      schemeId: scheme.id,
      schemeShortName: scheme.shortName,
      costType: "Tuition & programme fees",
      scope: `Published ${scheme.shortName} tuition scope (check official call for field limits)`,
      sourceId: firstSourceId,
      sourceUrl,
      asOfDate: verifiedDate,
      verified: false,
    },
    {
      id: `cost-${scheme.id}-stipend`,
      schemeId: scheme.id,
      schemeShortName: scheme.shortName,
      costType: "Living allowance / monthly stipend",
      scope: `Published ${scheme.shortName} living allowance rules on official provider page`,
      sourceId: firstSourceId,
      sourceUrl,
      asOfDate: verifiedDate,
      verified: false,
    },
    {
      id: `cost-${scheme.id}-travel`,
      schemeId: scheme.id,
      schemeShortName: scheme.shortName,
      costType: "Return airfare & visa support",
      scope: `Check ${scheme.shortName} official handbook for travel class and visa fee coverage`,
      sourceId: firstSourceId,
      sourceUrl,
      asOfDate: verifiedDate,
      verified: false,
    },
  ];
}

function deriveNeedsAnswerQuestions(
  scheme: Scheme,
  dossier: Dossier,
): NeedsAnswerQuestion[] {
  const rules = getRulesForScheme(scheme.id);
  const descriptors = inputsNeeded(scheme, rules);
  const needed: NeedsAnswerQuestion[] = [];

  for (const q of descriptors) {
    if (q.field === "plan.level" || q.field === "plan.studyLocation") {
      continue;
    }
    if (q.field === "tests") {
      // A test without a date, or an IELTS without its lowest band, is still an open question.
      const testIncomplete = (dossier.tests ?? []).some(
        (t) =>
          t.takenOn === undefined ||
          t.issuedOn === undefined ||
          (t.test === "IELTS" && t.lowestBand === undefined),
      );
      if (
        (((!dossier.tests || dossier.tests.length === 0) &&
          dossier.flags?.noEnglishTestYet !== true) ||
          testIncomplete)
      ) {
        needed.push({
          id: q.id,
          field: q.field,
          label: q.label,
          kind: q.kind,
          options: q.options,
          ruleId: q.ruleIds[0] ?? scheme.id,
        });
      }
      continue;
    }
    if (q.field === "work") {
      if (
        (!dossier.work || dossier.work.length === 0) &&
        dossier.flags?.noPostGradWorkExperience !== true
      ) {
        needed.push({
          id: q.id,
          field: q.field,
          label: q.label,
          kind: q.kind,
          options: q.options,
          ruleId: q.ruleIds[0] ?? scheme.id,
        });
      }
      continue;
    }
    if (q.kind === "documents" && q.documentItems) {
      const anyMissing = q.documentItems.some(
        (item) =>
          dossier.documentsReady?.[item.key] === undefined ||
          dossier.documentsReady?.[item.key] === null,
      );
      if (anyMissing) {
        needed.push({
          id: q.id,
          field: q.field,
          label: q.label,
          kind: q.kind,
          ruleId: q.ruleIds[0] ?? scheme.id,
        });
      }
      continue;
    }
    const val = getDossierFieldByPath(dossier, q.field);
    if (val === undefined || val === null) {
      needed.push({
        id: q.id,
        field: q.field,
        label: q.label,
        kind: q.kind,
        options: q.options,
        ruleId: q.ruleIds[0] ?? scheme.id,
      });
    }
  }
  return needed;
}

/**
 * Runs all deterministic agents (Inspector, Planner, Telegraphist, Cartographer, Examiner, Community)
 * and emits the complete ordered `OfficeEvent[]` stream (`task` -> `spawn` -> `tool` -> `message` -> `done`).
 */
export function runDeterministicAgents(
  answers: StartAnswers,
  dossier?: Dossier,
  cvText?: string,
  today = new Date().toISOString().slice(0, 10),
  options: {
    mode?: "live" | "simulated";
    chosenActionIds?: readonly string[];
    doneStopIds?: readonly string[];
    focusSchemeId?: string;
  } = {},
): {
  events: OfficeEvent[];
  state: OfficeRunState;
  outputs: AgentOutputsBundle;
  focusSchemeId: string;
  summaryLine: string;
  effectiveDossier: Dossier;
} {
  const mode = options.mode ?? "simulated";
  const rawCvPatch = cvText ? parseCvPrefill(cvText).patch : undefined;

  // When an explicit dossier is already supplied by the caller (/start or /office),
  // NEVER let regex CV guesses overwrite explicit user-provided values (GPA, degree level,
  // tests, work, citizenship, flags). Only fill missing fields.
  const cvPrefill: Partial<Dossier> | undefined =
    rawCvPatch && dossier
      ? {
        ...(rawCvPatch.citizenship && !dossier.citizenship
          ? { citizenship: rawCvPatch.citizenship }
          : {}),
        ...(rawCvPatch.residenceCountry && !dossier.residenceCountry
          ? { residenceCountry: rawCvPatch.residenceCountry }
          : {}),
        ...(rawCvPatch.degree
          ? {
            degree: {
              ...rawCvPatch.degree,
              ...(dossier.degree?.level ? { level: dossier.degree.level } : {}),
              ...(dossier.degree?.completedOn
                ? { completedOn: dossier.degree.completedOn }
                : {}),
              ...(dossier.degree?.firstCompletedOn
                ? { firstCompletedOn: dossier.degree.firstCompletedOn }
                : {}),
              ...(dossier.degree?.gpa?.value ? { gpa: dossier.degree.gpa } : {}),
            },
          }
          : {}),
        ...(rawCvPatch.tests &&
          rawCvPatch.tests.length > 0 &&
          (!dossier.tests || dossier.tests.length === 0) &&
          dossier.flags?.noEnglishTestYet !== true
          ? { tests: rawCvPatch.tests }
          : {}),
        ...(rawCvPatch.work &&
          rawCvPatch.work.length > 0 &&
          (!dossier.work || dossier.work.length === 0) &&
          dossier.flags?.noPostGradWorkExperience !== true
          ? { work: rawCvPatch.work }
          : {}),
        ...(rawCvPatch.flags
          ? {
            flags: {
              ...rawCvPatch.flags,
              ...(dossier.flags ?? {}),
            },
          }
          : {}),
      }
      : rawCvPatch;

  const effectiveDossier = answersToDossier(answers, dossier, cvPrefill);
  const matchingSchemes = filterSchemesByAnswers(answers);
  const meta = getDatasetMeta();
  const sourceChangesReport = getSourceChanges();
  const changedDate = sourceChangesReport.checkedAt.slice(0, 10);

  const requestedFocus = options.focusSchemeId;
  const focusScheme =
    (requestedFocus
      ? matchingSchemes.find((s) => s.id === requestedFocus)
      : undefined) ?? matchingSchemes[0];
  const focusSchemeId = focusScheme.id;

  const checksBySchemeId: Record<string, CheckResult> = {};
  const schemeRows: InspectorSchemeRow[] = [];
  const packingBySchemeId: Record<string, ReturnType<typeof buildPackingList>> = {};
  const routeBySchemeId: Record<string, ReturnType<typeof buildPostalRoute>> = {};
  const costsBySchemeId: Record<string, readonly CartographerCostRow[]> = {};

  let noUnmetCount = 0;
  let unknownSchemeCount = 0;

  for (const scheme of matchingSchemes) {
    const check = runCheck(scheme.id, effectiveDossier, { asOfDate: today });
    checksBySchemeId[scheme.id] = check;

    let metCount = 0;
    let notMetCount = 0;
    let unknownCount = 0;
    for (const v of check.verdicts) {
      if (v.status === "met") metCount++;
      else if (v.status === "not_met" || v.status === "partly") notMetCount++;
      else if (v.status === "unknown") unknownCount++;
    }

    if (notMetCount === 0) noUnmetCount++;
    if (unknownCount > 0) unknownSchemeCount++;

    const changedSources = getChangedSourcesForScheme(scheme.id);
    const sourceChangedOn = changedSources.length > 0 ? changedDate : null;

    schemeRows.push({
      schemeId: scheme.id,
      schemeName: scheme.name,
      shortName: scheme.shortName,
      countryText: scheme.stamp.countryText,
      destinations: scheme.destinations,
      level: scheme.level,
      officialUrl: scheme.officialUrl,
      check,
      metCount,
      notMetCount,
      unknownCount,
      needsAnswerQuestions: deriveNeedsAnswerQuestions(scheme, effectiveDossier),
      sourceChangedOn,
    });

    const rules = getRulesForScheme(scheme.id);
    const packing = buildPackingList(check, scheme, rules, effectiveDossier);
    packingBySchemeId[scheme.id] = packing;

    const cycle = getReferenceCycle(scheme.id);
    if (cycle) {
      const defaultChosen =
        options.chosenActionIds ??
        packing.items.slice(0, 3).map((item) => item.actionId);
      const route = buildPostalRoute({
        entries: [
          {
            scheme,
            cycle,
            packingItems: packing.items,
            chosenActionIds: defaultChosen,
          },
        ],
        dossier: effectiveDossier,
        doneStopIds: options.doneStopIds ?? [],
        nowIso: `${today}T09:00:00Z`,
      });
      routeBySchemeId[scheme.id] = route;
    }

    costsBySchemeId[scheme.id] = buildCartographerRowsForScheme(scheme, meta.asOf);
  }

  // Sort candidate rows so best-fitting schemes appear first:
  // 1. Fewer unmet/gap rules (`notMetCount` ascending)
  // 2. Exact destination match ahead of GLOBAL schemes (unless blocked)
  // 3. STEM-profile boost (`lpdp-stem` ahead of `lpdp-share` for STEM CVs)
  // 4. More met published rules (`metCount` descending)
  const targetDestUpper = answers.destination.toUpperCase();
  const isStemProfile = Boolean(
    cvText &&
    /\b(?:computer|software|informatics|informatika|teknologi\s+informasi|information\s+technology|engineering|teknik|data\s+science|ai|nlp|machine\s+learning|cyber\s*security|cloud|stem|python|pytorch)\b/i.test(
      cvText,
    ),
  );
  schemeRows.sort((a, b) => {
    if (a.notMetCount !== b.notMetCount) return a.notMetCount - b.notMetCount;
    const aExact =
      targetDestUpper !== "ANY" && a.destinations.includes(targetDestUpper) ? 0 : 1;
    const bExact =
      targetDestUpper !== "ANY" && b.destinations.includes(targetDestUpper) ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    if (isStemProfile) {
      const aStem = a.schemeId === "lpdp-stem" ? 0 : a.schemeId === "lpdp-share" ? 1 : 0;
      const bStem = b.schemeId === "lpdp-stem" ? 0 : b.schemeId === "lpdp-share" ? 1 : 0;
      if (aStem !== bStem) return aStem - bStem;
    }
    if (a.metCount !== b.metCount) return b.metCount - a.metCount;
    return 0;
  });

  const resolvedFocusSchemeId =
    (requestedFocus && schemeRows.some((r) => r.schemeId === requestedFocus)
      ? requestedFocus
      : undefined) ??
    schemeRows[0]?.schemeId ??
    focusSchemeId;

  const summaryLine = `${noUnmetCount} ${noUnmetCount === 1 ? "scheme has" : "schemes have"
    } no unmet rule. ${unknownSchemeCount} have unknown rules.`;

  const inspectorOutput: InspectorOutput = {
    focusSchemeId: resolvedFocusSchemeId,
    summaryLine,
    schemes: schemeRows,
    checksBySchemeId,
    evaluatedOn: today,
  };

  const plannerOutput: PlannerOutput = {
    focusSchemeId: resolvedFocusSchemeId,
    bySchemeId: packingBySchemeId,
    items: packingBySchemeId[resolvedFocusSchemeId]?.items ?? [],
  };

  const focusRoute = routeBySchemeId[resolvedFocusSchemeId];
  const telegraphistOutput: TelegraphistOutput = {
    focusSchemeId: resolvedFocusSchemeId,
    bySchemeId: routeBySchemeId,
    stops: focusRoute?.allStops ?? [],
    asOfDate: today,
    feasibilityStatus: focusRoute?.feasibilityStatus,
    slackDays: focusRoute?.slackDays ?? null,
  };

  const cartographerOutput: CartographerOutput = {
    focusSchemeId: resolvedFocusSchemeId,
    bySchemeId: costsBySchemeId,
    rows: [...(costsBySchemeId[resolvedFocusSchemeId] ?? [])],
  };

  const examinerOutput = inspectCvText(cvText, mode === "simulated");

  const communityItems = getCommunityLinksForScheme(resolvedFocusSchemeId);
  const communityOutput: CommunityOutput = {
    status: "Ready",
    label: "Curated PPI & Alumni",
    items: communityItems,
  };

  const postmasterOutput: PostmasterOutput = {
    summaryLine,
    focusSchemeId: resolvedFocusSchemeId,
    mode,
  };

  const events: OfficeEvent[] = [
    {
      type: "task",
      text: `Checking ${matchingSchemes.length} schemes for ${answers.degree} (${answers.destination})`,
      mode,
    },
    {
      type: "spawn",
      agent: "inspector",
      label: "Evaluate scholarship rules",
      parent: "postmaster",
    },
    {
      type: "tool",
      agent: "inspector",
      tool: "rules.evaluate",
    },
    {
      type: "message",
      from: "inspector",
      to: "postmaster",
      text: "Done. Sending.",
    },
    {
      type: "done",
      agent: "inspector",
      ms: 18,
      result: inspectorOutput,
    },
    {
      type: "spawn",
      agent: "planner",
      label: "Build to-do items",
      parent: "postmaster",
    },
    {
      type: "tool",
      agent: "planner",
      tool: "packing.build",
    },
    {
      type: "message",
      from: "planner",
      to: "postmaster",
      text: "Done. Sending.",
    },
    {
      type: "done",
      agent: "planner",
      ms: 12,
      result: plannerOutput,
    },
    {
      type: "spawn",
      agent: "telegraphist",
      label: "Order timeline dates",
      parent: "postmaster",
    },
    {
      type: "tool",
      agent: "telegraphist",
      tool: "route.build",
    },
    {
      type: "message",
      from: "telegraphist",
      to: "postmaster",
      text: "Done. Sending.",
    },
    {
      type: "done",
      agent: "telegraphist",
      ms: 14,
      result: telegraphistOutput,
    },
    {
      type: "spawn",
      agent: "cartographer",
      label: "Compile sourced costs",
      parent: "postmaster",
    },
    {
      type: "tool",
      agent: "cartographer",
      tool: "costs.lookup",
    },
    {
      type: "message",
      from: "cartographer",
      to: "postmaster",
      text: "Done. Sending.",
    },
    {
      type: "done",
      agent: "cartographer",
      ms: 11,
      result: cartographerOutput,
    },
    {
      type: "spawn",
      agent: "examiner",
      label: "Check CV sections",
      parent: "postmaster",
    },
    {
      type: "think",
      agent: "examiner",
    },
    {
      type: "tool",
      agent: "examiner",
      tool: "cv.inspect",
    },
    {
      type: "message",
      from: "examiner",
      to: "postmaster",
      text: "Done. Sending.",
    },
    {
      type: "done",
      agent: "examiner",
      ms: 21,
      result: examinerOutput,
    },
    {
      type: "spawn",
      agent: "community",
      label: "Check community desk",
      parent: "postmaster",
    },
    {
      type: "message",
      from: "community",
      to: "postmaster",
      text: `Curated ${communityItems.length} PPI & alumni links.`,
    },
    {
      type: "done",
      agent: "community",
      ms: 4,
      result: communityOutput,
    },
    {
      type: "done",
      agent: "postmaster",
      ms: 90,
      result: postmasterOutput,
    },
  ];

  let state = createInitialOfficeState(mode);
  for (const ev of events) {
    state = reduceOfficeEvent(state, ev);
  }

  const outputs: AgentOutputsBundle = {
    postmaster: postmasterOutput,
    inspector: inspectorOutput,
    planner: plannerOutput,
    telegraphist: telegraphistOutput,
    cartographer: cartographerOutput,
    examiner: examinerOutput,
    community: communityOutput,
  };

  return {
    events,
    state,
    outputs,
    focusSchemeId: resolvedFocusSchemeId,
    summaryLine,
    effectiveDossier,
  };
}

export function sanitizeEligibilityClaims(text: string): {
  readonly text: string;
  readonly guardTriggered: boolean;
  readonly guardFlag: string | null;
} {
  const forbiddenRe =
    /\b(?:you\s+are\s+eligible|guaranteed|100%\s*eligible|\d{1,3}%\s*(?:match|chance|eligible))\b/i;
  if (forbiddenRe.test(text)) {
    return {
      text: HONESTY_STRINGS["elig.guard"],
      guardTriggered: true,
      guardFlag: HONESTY_STRINGS["elig.guard.flag"],
    };
  }
  return {
    text,
    guardTriggered: false,
    guardFlag: null,
  };
}

export function scrubChatPii(message: string): {
  readonly cleaned: string;
  readonly scrubbed: boolean;
  readonly notice: string | null;
} {
  let cleaned = message;
  let scrubbed = false;

  const emails = replaceEmails(cleaned, "[REDACTED_EMAIL]");
  if (emails.count > 0) {
    cleaned = emails.text;
    scrubbed = true;
  }

  const nikRe = /\b\d{16}\b/g;
  if (nikRe.test(cleaned)) {
    cleaned = cleaned.replace(nikRe, "[REDACTED_ID]");
    scrubbed = true;
  }

  const phoneRe = /(?:\+62|62|08)\d[\d\s-]{7,13}\d/g;
  if (phoneRe.test(cleaned)) {
    cleaned = cleaned.replace(phoneRe, "[REDACTED_PHONE]");
    scrubbed = true;
  }

  return {
    cleaned,
    scrubbed,
    notice: scrubbed ? HONESTY_STRINGS["chat.scrub"] : null,
  };
}

export function computePlanStateHash(state: {
  dossier: Dossier;
  focusSchemeId: string;
  planSchemeIds?: readonly string[];
  chosenActionIds?: readonly string[];
}): string {
  const scheme = getSchemeById(state.focusSchemeId);
  const rules = getRulesForScheme(state.focusSchemeId);
  const fp = scheme
    ? dossierInputFingerprint(scheme, rules, state.dossier)
    : "no-scheme";
  const payload = JSON.stringify({
    fp,
    focusSchemeId: state.focusSchemeId,
    planSchemeIds: [...(state.planSchemeIds ?? [state.focusSchemeId])].sort(),
    chosenActionIds: [...(state.chosenActionIds ?? [])].sort(),
    gpa: state.dossier.degree?.gpa ?? null,
    level: state.dossier.plan?.level ?? null,
    studyLocation: state.dossier.plan?.studyLocation ?? null,
    testsCount: state.dossier.tests?.length ?? 0,
  });
  return fnv1a32(payload).toString(16).padStart(8, "0");
}

/**
 * Deterministic 3-part Plan Reviewer (`my critic.md` §c Screen 9):
 * 1. `changed`: sources or cycle dates that changed since save (from `getSourceChanges()` / `isCheckOutOfDate`).
 * 2. `missing`: unmet or unknown rules and undone packing items, ordered by route date.
 * 3. `next`: the nearest upcoming dated step.
 * Never outputs a percent sign (`%`) or the word `"eligible"`.
 */
export function reviewSavedPlan(
  plan: PlanSnapshot,
  today = new Date().toISOString().slice(0, 10),
  options: { includeSimulatedChanges?: boolean } = {},
): {
  events: OfficeEvent[];
  report: PlanReviewReport;
} {
  const scheme =
    getSchemeById(plan.focusSchemeId) ?? getShippedSchemes()[0];
  const rules = getRulesForScheme(scheme.id);
  const cycle = getReferenceCycle(scheme.id);
  const currentCheck = runCheck(scheme.id, plan.dossier, { asOfDate: today });
  const packing = buildPackingList(currentCheck, scheme, rules, plan.dossier);
  const route = cycle
    ? buildPostalRoute({
      entries: [
        {
          scheme,
          cycle,
          packingItems: packing.items,
          chosenActionIds: plan.routeState.chosenActionIds,
        },
      ],
      dossier: plan.dossier,
      doneStopIds: plan.routeState.doneStopIds,
      nowIso: `${today}T09:00:00Z`,
    })
    : null;

  const changed: PlanReviewChangedItem[] = [];
  const sourceChanges = getChangedSourcesForScheme(scheme.id);
  const checkReport = getSourceChanges();

  // Include source changes when the plan is marked outOfDate, or sourcesAsOf differs, or includeSimulatedChanges is enabled, or when reviewing a scheme with changed sources unless explicitly marked outOfDate === false.
  const shouldIncludeSchemeChanges =
    options.includeSimulatedChanges === true ||
    plan.outOfDate === true ||
    (plan.outOfDate !== false && sourceChanges.length > 0);

  if (shouldIncludeSchemeChanges) {
    for (const entry of sourceChanges) {
      changed.push({
        sourceId: entry.sourceId,
        schemeId: scheme.id,
        publisher: entry.publisher,
        url: entry.url,
        diffSummary: (entry.diffSummary ?? "Source updated since snapshot.")
          .replace(/%/g, " percent")
          .replace(/eligible/gi, "qualified"),
        checkedAt: checkReport.checkedAt.slice(0, 10),
      });
    }
  }

  const savedInspector = plan.agentOutputs?.inspector as InspectorOutput | undefined;
  const savedCheck = savedInspector?.checksBySchemeId?.[scheme.id];
  if (savedCheck && isCheckOutOfDate(savedCheck, scheme, rules, plan.dossier)) {
    changed.push({
      sourceId: `fingerprint-${scheme.id}`,
      schemeId: scheme.id,
      publisher: "Plan answers",
      url: scheme.officialUrl ?? "https://overseas.local",
      diffSummary: "Plan answers changed since the last check.",
      checkedAt: today,
    });
  }

  // Build lookup of actionId -> date from route stops
  const dateByActionId = new Map<string, string | null>();
  const dateByRuleId = new Map<string, string | null>();
  for (const stop of route?.allStops ?? []) {
    if (stop.actionId) dateByActionId.set(stop.actionId, stop.date);
    if (stop.ruleId) dateByRuleId.set(stop.ruleId, stop.date);
  }

  const doneSet = new Set(plan.routeState.doneStopIds);
  const missingRaw: PlanReviewMissingItem[] = [];

  for (const verdict of currentCheck.verdicts) {
    if (verdict.status === "met" || verdict.status === "not_applicable") continue;
    const rule = rules.find((r) => r.id === verdict.ruleId);
    const cleanStatement = (rule?.statement ?? verdict.ruleId)
      .replace(/%/g, " percent")
      .replace(/eligible/gi, "qualified");
    missingRaw.push({
      id: `rule-${verdict.ruleId}`,
      schemeId: scheme.id,
      kind: "rule",
      label: cleanStatement,
      status: verdict.status,
      date: dateByRuleId.get(verdict.ruleId) ?? cycle?.closeAt?.slice(0, 10) ?? null,
      officialUrl: verdict.source.url,
    });
  }

  for (const item of packing.items) {
    const stopId = `action-${scheme.id}-${item.actionId}`;
    if (doneSet.has(stopId)) continue;
    const cleanLabel = item.label
      .replace(/%/g, " percent")
      .replace(/eligible/gi, "qualified");
    missingRaw.push({
      id: `todo-${item.actionId}`,
      schemeId: scheme.id,
      kind: "todo",
      label: cleanLabel,
      status: item.verdictStatus,
      date: dateByActionId.get(item.actionId) ?? null,
      officialUrl: item.officialUrl,
    });
  }

  // Order missing items by route date (dated chronologically first, then undated)
  const missing = [...missingRaw].sort((a, b) => {
    const da = a.date ?? "9999-99-99";
    const db = b.date ?? "9999-99-99";
    if (da !== db) return da < db ? -1 : 1;
    return a.id.localeCompare(b.id, "en");
  });

  const upcomingStops = (route?.datedStops ?? []).filter(
    (s) => s.state === "upcoming" && s.date !== null && s.date >= today,
  );
  const nearestStop = upcomingStops[0] ?? route?.datedStops[0] ?? null;

  const next: PlanReviewNextStep | null =
    nearestStop && nearestStop.date
      ? {
        stopId: nearestStop.id,
        schemeId: nearestStop.schemeId,
        label: nearestStop.label
          .replace(/%/g, " percent")
          .replace(/eligible/gi, "qualified"),
        date: nearestStop.date,
        state: nearestStop.state,
      }
      : null;

  const baseHash = computePlanStateHash({
    dossier: plan.dossier,
    focusSchemeId: plan.focusSchemeId,
    chosenActionIds: plan.routeState.chosenActionIds,
  });

  const proposals: ChatProposalDiff[] = [];
  if (packing.items[0]) {
    const firstAction = packing.items[0];
    proposals.push({
      proposalId: `rev-prop-${firstAction.actionId}`,
      op: "add_route_stop",
      target: firstAction.actionId,
      to: 30,
      baseHash,
      label: `Schedule "${firstAction.label}" 30 days before deadline`,
      beforeText: "Timeline: Date not set",
      afterText: "Timeline: 30 days before deadline (Your estimate)",
    });
  }

  const changedPart =
    changed.length === 0
      ? "Nothing changed."
      : `Changed: ${changed.map((c) => c.sourceId).join(", ")}.`;
  const missingPart = `Missing: ${missing.length} ${missing.length === 1 ? "item needs" : "items need"
    } attention.`;
  const nextPart = next
    ? `Next: ${next.label} on ${next.date}.`
    : "Next: No confirmed deadline date.";

  const summaryText = `${changedPart} ${missingPart} ${nextPart}`
    .replace(/%/g, " percent")
    .replace(/eligible/gi, "qualified");

  const report: PlanReviewReport = {
    changed,
    missing,
    next,
    summaryText,
    proposals,
  };

  const events: OfficeEvent[] = [
    {
      type: "task",
      text: `Reviewing saved plan ${plan.name}`,
      mode: "simulated",
    },
    {
      type: "spawn",
      agent: "inspector",
      label: "Compare saved plan with current dataset",
      parent: "postmaster",
    },
    {
      type: "tool",
      agent: "inspector",
      tool: "plan.review",
    },
    {
      type: "message",
      from: "inspector",
      to: "postmaster",
      text: "Review complete.",
    },
    {
      type: "done",
      agent: "postmaster",
      ms: 25,
      result: report,
    },
  ];

  return { events, report };
}

export interface HandleChatTurnInput {
  readonly message: string;
  readonly tabId: string;
  readonly dossier: Dossier;
  readonly focusSchemeId: string;
  readonly planSchemeIds?: readonly string[];
  readonly chosenActionIds?: readonly string[];
  readonly baseHash?: string;
  readonly lang?: "en" | "id";
}

export interface HandleChatTurnOutput {
  readonly replyText: string;
  readonly scrubbed: boolean;
  readonly scrubNotice: string | null;
  readonly guardTriggered: boolean;
  readonly guardFlag: string | null;
  readonly proposals: readonly ChatProposalDiff[];
  readonly sources: readonly { id: string; url: string }[];
  readonly mode: "live" | "simulated";
  readonly baseHash: string;
}

/**
 * Deterministic / Replay-mode Postmaster chat turn handler (`my critic.md` §c Screen 6).
 * - Scrubs emails, phone numbers, and 16-digit IDs before processing.
 * - Replaces any unsupported eligibility claim (`"you are eligible"`, `"guaranteed"`, `% match`)
 *   with `"I cannot determine eligibility without running the Inspector."`.
 * - Produces validated `ChatProposalDiff` proposals with `baseHash`.
 */
export function handleChatTurn(input: HandleChatTurnInput): HandleChatTurnOutput {
  const isId = input.lang === "id";
  const { cleaned, scrubbed, notice } = scrubChatPii(input.message);
  const currentHash =
    input.baseHash ??
    computePlanStateHash({
      dossier: input.dossier,
      focusSchemeId: input.focusSchemeId,
      planSchemeIds: input.planSchemeIds,
      chosenActionIds: input.chosenActionIds,
    });

  const scheme =
    getSchemeById(input.focusSchemeId) ?? getShippedSchemes()[0];
  const rules = getRulesForScheme(scheme.id);
  const firstSourceId = rules[0]?.sourceId ?? `src-${scheme.id}`;
  const firstSourceUrl =
    getSourceById(firstSourceId)?.url ??
    scheme.officialUrl ??
    "https://overseas.local";

  const lower = cleaned.toLowerCase();
  const proposals: ChatProposalDiff[] = [];
  let rawReply = "";

  // Check if user is asking for an eligibility guarantee or testing the guard
  if (
    /\b(?:am i eligible|guarantee|you are eligible|100%\s*match|apakah saya eligible|dijamin lolos|pasti lolos|pasti diterima)\b/i.test(
      cleaned,
    )
  ) {
    rawReply = "Based on your profile, you are eligible and guaranteed a 100% match.";
  } else if (/\b(?:gpa|ipk)\b/i.test(lower)) {
    const numMatch = cleaned.match(/\b([23]\.\d{1,2}|4\.0{1,2})\b/);
    const nextGpa = numMatch ? numMatch[1] : "3.75";
    const prevGpa = input.dossier.degree?.gpa?.value ?? (isId ? "Belum diisi" : "Not set");
    proposals.push({
      proposalId: `prop-gpa-${nextGpa}`,
      op: "set_dossier_field",
      target: "degree.gpa",
      to: { value: nextGpa, scale: "4.0" },
      baseHash: currentHash,
      label: isId ? `Ubah IPK ke ${nextGpa} / 4.0` : `Set GPA to ${nextGpa} / 4.0`,
      beforeText: isId ? `IPK: ${prevGpa}` : `GPA: ${prevGpa}`,
      afterText: isId ? `IPK: ${nextGpa} (skala 4.0)` : `GPA: ${nextGpa} (4.0 scale)`,
    });
    rawReply = isId
      ? `Usulan pembaruan input IPK untuk ${scheme.shortName} sudah siap. Tekan Terapkan untuk menjalankan ulang mesin aturan.`
      : `Proposed updating your GPA input for ${scheme.shortName}. Press Apply to re-run the rules engine.`;
  } else if (/\b(?:ielts|toefl|pte|duolingo|det|jlpt|english|bahasa(?:\s+inggris)?|test|skor)\b/i.test(lower)) {
    const prevTests =
      input.dossier.tests.length > 0
        ? `${input.dossier.tests[0].test} ${input.dossier.tests[0].score}`
        : isId
          ? "Belum ada tes"
          : "No test recorded";

    const toeflItpM = cleaned.match(/\bTOEFL[\s_-]*ITP\s*(?:score|skor)?\s*(?:to|ke|=|:)?\s*([3456]\d{2})\b/i);
    const toeflIbtM = cleaned.match(/\bTOEFL(?:[\s_-]*iBT)?\s*(?:score|skor)?\s*(?:to|ke|=|:)?\s*(1[01]\d|[1-9]\d|120)\b/i);
    const pteM = cleaned.match(/\bPTE(?:\s*Academic)?\s*(?:score|skor)?\s*(?:to|ke|=|:)?\s*([1-9]\d)\b/i);
    const detM = cleaned.match(/\b(?:Duolingo|DET)\s*(?:score|skor)?\s*(?:to|ke|=|:)?\s*(1[0-5]\d|[1-9]\d|160)\b/i);
    const jlptM = cleaned.match(/\bJLPT\s*(?:level|score|skor)?\s*(?:to|ke|=|:)?\s*(N[1-5])\b/i);
    const ieltsM = cleaned.match(/\b([1-9](?:\.[05])?)\b/);

    let testObj: Dossier["tests"][number] | null;
    let displayScore: string;
    if (toeflItpM) {
      testObj = { test: "TOEFL_ITP", score: toeflItpM[1], scale: "310-677" };
      displayScore = `TOEFL ITP ${toeflItpM[1]}`;
    } else if (toeflIbtM) {
      testObj = { test: "TOEFL_IBT", score: toeflIbtM[1], scale: "0-120" };
      displayScore = `TOEFL iBT ${toeflIbtM[1]}`;
    } else if (pteM) {
      testObj = { test: "PTE_ACADEMIC", score: pteM[1], scale: "10-90" };
      displayScore = `PTE Academic ${pteM[1]}`;
    } else if (detM) {
      testObj = { test: "DUOLINGO", score: detM[1], scale: "10-160" };
      displayScore = `Duolingo ${detM[1]}`;
    } else if (jlptM) {
      const lvl = jlptM[1].toUpperCase();
      testObj = { test: "JLPT", score: lvl, scale: "N5-N1" };
      displayScore = `JLPT ${lvl}`;
    } else if (ieltsM) {
      testObj = { test: "IELTS", score: ieltsM[1], scale: "0-9" };
      displayScore = `IELTS ${ieltsM[1]}`;
    } else {
      testObj = null;
      displayScore = "";
    }

    if (testObj) proposals.push({
      proposalId: `prop-test-${testObj.test.toLowerCase()}-${testObj.score}`,
      op: "set_dossier_field",
      target: "tests",
      to: [testObj],
      baseHash: currentHash,
      label: isId ? `Atur skor ${displayScore}` : `Set ${displayScore} score`,
      beforeText: isId ? `Tes: ${prevTests}` : `Tests: ${prevTests}`,
      afterText: isId ? `Tes: ${displayScore}` : `Tests: ${displayScore}`,
    });
    rawReply = !testObj
      ? isId
        ? "Sebutkan skor tesnya (misalnya IELTS 7.0) agar saya bisa mengusulkan perubahan. Saya tidak menebak skor."
        : "Tell me the test score (for example IELTS 7.0) and I can propose the change. I do not guess scores."
      : isId
        ? `Usulan pencatatan skor ${displayScore} di datamu sudah siap. Tekan Terapkan untuk memperbarui tab ${input.tabId}.`
        : `Proposed recording ${displayScore} in your inputs. Press Apply to update the ${input.tabId} tab.`;
  } else if (/\b(?:remove|drop|hapus)\s+(?:scheme|stamp|skema)\b/i.test(lower)) {
    proposals.push({
      proposalId: `prop-remove-${scheme.id}`,
      op: "remove_stamp",
      target: scheme.id,
      baseHash: currentHash,
      label: isId
        ? `Hapus ${scheme.shortName} dari rencana tersimpan`
        : `Remove ${scheme.shortName} from saved plan`,
      beforeText: isId ? `Termasuk: ${scheme.shortName}` : `Included: ${scheme.shortName}`,
      afterText: isId ? `Dihapus: ${scheme.shortName}` : `Removed: ${scheme.shortName}`,
    });
    rawReply = isId
      ? `Usulan untuk menghapus ${scheme.shortName} dari pilihan rencanamu sudah siap.`
      : `Proposed removing ${scheme.shortName} from your plan selection.`;
  } else if (
    /\b(?:focus|add|mount|fokus|pilih|tambah)\s+(?:scheme|stamp|skema|chevening|lpdp|fulbright|mext|daad|australia|aas|erasmus|manaaki|turkiye|stipendium|hungaricum|gks|humphrey)\b/i.test(
      lower,
    )
  ) {
    const targetId =
      lower.includes("lpdp") && (lower.includes("australia") || lower.includes("aas"))
        ? "lpdp-australia-awards"
        : lower.includes("lpdp") && lower.includes("stem")
          ? "lpdp-stem"
          : lower.includes("lpdp")
            ? "lpdp-share"
            : lower.includes("chevening")
              ? "chevening"
              : lower.includes("fulbright") && lower.includes("phd")
                ? "fulbright-phd"
                : lower.includes("fulbright")
                  ? "fulbright-masters"
                  : lower.includes("australia") || lower.includes("aas")
                    ? "australia-awards"
                    : lower.includes("mext")
                      ? "mext-research"
                      : lower.includes("daad")
                        ? "daad-epos"
                        : lower.includes("erasmus")
                          ? "erasmus-mundus"
                          : lower.includes("manaaki")
                            ? "manaaki-nz"
                            : lower.includes("turkiye") || lower.includes("turkey")
                              ? "turkiye-burslari"
                              : lower.includes("hungaricum") || lower.includes("stipendium")
                                ? "stipendium-hungaricum"
                                : lower.includes("gks")
                                  ? "gks-undergraduate"
                                  : lower.includes("humphrey")
                                    ? "humphrey-fellowship"
                                    : "lpdp-share";
    const targetScheme = getSchemeById(targetId) ?? scheme;
    proposals.push({
      proposalId: `prop-mount-${targetScheme.id}`,
      op: "mount_stamp",
      target: targetScheme.id,
      baseHash: currentHash,
      label: isId
        ? `Fokuskan rencana ke ${targetScheme.shortName}`
        : `Focus plan on ${targetScheme.shortName}`,
      beforeText: isId ? `Fokus: ${scheme.shortName}` : `Focus: ${scheme.shortName}`,
      afterText: isId ? `Fokus: ${targetScheme.shortName}` : `Focus: ${targetScheme.shortName}`,
    });
    rawReply = isId
      ? `Usulan untuk mengalihkan fokus ke ${targetScheme.shortName} sudah siap.`
      : `Proposed switching focus to ${targetScheme.shortName}.`;
  } else if (/\b(?:move|reschedule|geser|ubah\s+jadwal)\b/i.test(lower)) {
    const daysMatch = cleaned.match(/\b(\d{1,3})\s*(?:days?|hari)\b/i);
    const days = daysMatch ? Number(daysMatch[1]) : 45;
    const actionTarget = input.chosenActionIds?.[0] ?? `find-out-${rules[0]?.id ?? scheme.id}`;
    proposals.push({
      proposalId: `prop-move-${actionTarget}`,
      op: "move_route_stop",
      target: actionTarget,
      to: days,
      baseHash: currentHash,
      label: isId
        ? `Geser tahap linimasa ke ${days} hari sebelum tenggat`
        : `Move timeline stop to ${days} days before deadline`,
      beforeText: isId ? "Perkiraan linimasa: Bawaan" : "Timeline estimate: Default",
      afterText: isId
        ? `Perkiraan linimasa: ${days} hari sebelum tutup`
        : `Timeline estimate: ${days} days before close`,
    });
    rawReply = isId
      ? `Usulan menggeser langkah linimasa ke ${days} hari sebelum tenggat sudah siap.`
      : `Proposed moving the timeline step to ${days} days before the deadline.`;
  } else if (/\b(?:remove|delete|hapus)\s+(?:stop|timeline|step|tahap|jadwal)\b/i.test(lower)) {
    const actionTarget = input.chosenActionIds?.[0] ?? `find-out-${rules[0]?.id ?? scheme.id}`;
    proposals.push({
      proposalId: `prop-rm-stop-${actionTarget}`,
      op: "remove_route_stop",
      target: actionTarget,
      baseHash: currentHash,
      label: isId
        ? `Hapus "${actionTarget}" dari linimasa`
        : `Remove "${actionTarget}" from timeline`,
      beforeText: isId ? `Tahap linimasa: ${actionTarget}` : `Timeline stop: ${actionTarget}`,
      afterText: isId ? "Tahap linimasa: Dihapus" : "Timeline stop: Removed",
    });
    rawReply = isId
      ? `Usulan menghapus ${actionTarget} dari linimasamu sudah siap.`
      : `Proposed removing ${actionTarget} from your timeline.`;
  } else {
    // Default helpful proposal based on active tab
    const defaultAction =
      input.chosenActionIds?.[0] ?? `find-out-${rules[0]?.id ?? scheme.id}`;
    if (input.tabId === "telegraphist" || input.tabId === "planner") {
      proposals.push({
        proposalId: `prop-add-stop-${defaultAction}`,
        op: "add_route_stop",
        target: defaultAction,
        to: 30,
        baseHash: currentHash,
        label: isId
          ? `Tambahkan "${defaultAction}" ke linimasa (30 hari sebelum tenggat)`
          : `Add "${defaultAction}" to timeline (30 days before deadline)`,
        beforeText: isId ? "Linimasa: Belum dijadwalkan" : "Timeline: Not scheduled",
        afterText: isId
          ? "Linimasa: 30 hari sebelum tutup (Perkiraanmu)"
          : "Timeline: 30 days before close (Your estimate)",
      });
      rawReply = isId
        ? `Berikut usulan linimasa untuk ${scheme.shortName}. Tekan Terapkan untuk menyimpan perubahan.`
        : `Here is a timeline proposal for ${scheme.shortName}. Press Apply to commit the change.`;
    } else {
      const prevGpa = input.dossier.degree?.gpa?.value ?? (isId ? "Belum diisi" : "Not set");
      proposals.push({
        proposalId: "prop-set-gpa-default",
        op: "set_dossier_field",
        target: "degree.gpa",
        to: { value: "3.60", scale: "4.0" },
        baseHash: currentHash,
        label: isId ? "Ubah IPK ke 3.60 / 4.0" : "Set GPA to 3.60 / 4.0",
        beforeText: isId ? `IPK: ${prevGpa}` : `GPA: ${prevGpa}`,
        afterText: isId ? "IPK: 3.60 (skala 4.0)" : "GPA: 3.60 (4.0 scale)",
      });
      rawReply = isId
        ? `Memeriksa ${scheme.shortName} (${rules.length} aturan tercatat). Kamu bisa menerapkan perubahan input di bawah untuk menjalankan ulang mesin aturan.`
        : `Checked ${scheme.shortName} (${rules.length} encoded rules). You can apply the input change below to re-run the rules engine.`;
    }
  }

  const guarded = sanitizeEligibilityClaims(rawReply);

  const replyText =
    guarded.guardTriggered && isId
      ? "Saya tidak dapat menentukan kelayakan tanpa menjalankan Inspector."
      : guarded.text;
  const guardFlag =
    guarded.guardTriggered && isId
      ? "Diganti: klaim kelayakan tidak didukung"
      : guarded.guardFlag;
  const scrubNotice =
    scrubbed && isId
      ? "Beberapa detail pribadi dihapus sebelum dikirim."
      : notice;

  return {
    replyText,
    scrubbed,
    scrubNotice,
    guardTriggered: guarded.guardTriggered,
    guardFlag,
    proposals,
    sources: [{ id: firstSourceId, url: firstSourceUrl }],
    mode: "simulated",
    baseHash: currentHash,
  };
}

export interface MutablePlanState {
  readonly dossier: Dossier;
  readonly focusSchemeId: string;
  readonly planSchemeIds: readonly string[];
  readonly chosenActionIds: readonly string[];
}

export type ApplyProposalResult =
  | {
    readonly ok: true;
    readonly nextState: MutablePlanState;
    readonly undoState: MutablePlanState;
    readonly nextHash: string;
    readonly slipLabel: "Changed";
  }
  | {
    readonly ok: false;
    readonly error: "STALE_HASH" | "INVALID_PROPOSAL";
    readonly message: string;
  };

/**
 * Applies a validated `ChatProposalDiff` to the plan input state after verifying `baseHash`.
 * Never mutates `state`; returns `undoState` for the in-memory Undo stack (max depth 10).
 */
export function applyChatProposal(
  proposal: unknown,
  state: MutablePlanState,
): ApplyProposalResult {
  const parsed = ChatProposalDiffSchema.safeParse(proposal);
  if (!parsed.success) {
    return {
      ok: false,
      error: "INVALID_PROPOSAL",
      message: HONESTY_STRINGS["chat.invalid"],
    };
  }

  const valid = parsed.data;
  const currentHash = computePlanStateHash(state);
  if (valid.baseHash !== currentHash) {
    return {
      ok: false,
      error: "STALE_HASH",
      message: HONESTY_STRINGS["chat.stale"],
    };
  }

  let nextDossier: Dossier = JSON.parse(JSON.stringify(state.dossier));
  let nextFocus = state.focusSchemeId;
  let nextSchemes = [...state.planSchemeIds];
  let nextActions = [...state.chosenActionIds];

  switch (valid.op) {
    case "set_dossier_field": {
      nextDossier = setDossierFieldByPath(nextDossier, valid.target, valid.to);
      break;
    }
    case "mount_stamp": {
      nextFocus = valid.target;
      if (!nextSchemes.includes(valid.target)) {
        nextSchemes.push(valid.target);
      }
      break;
    }
    case "remove_stamp": {
      nextSchemes = nextSchemes.filter((id) => id !== valid.target);
      if (nextFocus === valid.target && nextSchemes.length > 0) {
        nextFocus = nextSchemes[0];
      }
      break;
    }
    case "add_route_stop": {
      if (!nextActions.includes(valid.target)) {
        nextActions.push(valid.target);
      }
      if (typeof valid.to === "number" && valid.to >= 0) {
        nextDossier = {
          ...nextDossier,
          actionEstimates: {
            ...(nextDossier.actionEstimates ?? {}),
            [valid.target]: Math.floor(valid.to),
          },
        };
      }
      break;
    }
    case "move_route_stop": {
      if (!nextActions.includes(valid.target)) {
        nextActions.push(valid.target);
      }
      const days = typeof valid.to === "number" && valid.to >= 0 ? Math.floor(valid.to) : 14;
      nextDossier = {
        ...nextDossier,
        actionEstimates: {
          ...(nextDossier.actionEstimates ?? {}),
          [valid.target]: days,
        },
      };
      break;
    }
    case "remove_route_stop": {
      nextActions = nextActions.filter((id) => id !== valid.target);
      if (nextDossier.actionEstimates && valid.target in nextDossier.actionEstimates) {
        const nextEst = { ...nextDossier.actionEstimates };
        delete nextEst[valid.target];
        nextDossier = {
          ...nextDossier,
          actionEstimates: nextEst,
        };
      }
      break;
    }
  }

  const nextState: MutablePlanState = {
    dossier: nextDossier,
    focusSchemeId: nextFocus,
    planSchemeIds: nextSchemes,
    chosenActionIds: nextActions,
  };

  return {
    ok: true,
    nextState,
    undoState: state,
    nextHash: computePlanStateHash(nextState),
    slipLabel: "Changed",
  };
}
