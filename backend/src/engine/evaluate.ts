import {
  AREAS,
  ENGINE_VERSION,
  type CheckResult,
  type CheckSummary,
  type Cycle,
  type Dossier,
  type DossierTest,
  type IsoDate,
  type NextAction,
  type Rule,
  type Scheme,
  type Severity,
  type Source,
  type Status,
  type Verdict,
} from "@/lib/data/schemas";
import {
  getDatasetMeta,
  getReferenceCycle,
  getRulesForScheme,
  getSchemeById,
  getSourceById,
} from "@/lib/data/catalogue";
import { isRuleHumanVerified } from "@/lib/data/stamp";
import {
  ageOnDate,
  isValidIsoDate,
  shiftYears,
  yearsCompletedBetween,
} from "./dates";
import { compareParsedDecimals, gpaScaleMax, parseDecimal } from "./decimals";
import { calculateWorkHours } from "./hours";
import { dossierInputFingerprint } from "./inputs";
import { humanizeInputField } from "./reasons";

export interface EvaluateOptions {
  readonly asOfDate: IsoDate;
  readonly sources?: readonly Source[] | ReadonlyMap<string, Source>;
  readonly dataVersion?: string;
  readonly dataHash?: string;
}

export interface RuleEvalContext {
  readonly scheme: Scheme;
  readonly cycle: Cycle;
  readonly dossier: Dossier;
  readonly asOfDate: IsoDate;
  readonly allRules: readonly Rule[];
  readonly sourcesById: ReadonlyMap<string, Source>;
  readonly waivedByFlag: ReadonlyMap<string, string>;
  readonly waiverUnknownIds: ReadonlySet<string>;
  readonly qualifyingTestsByArea: Map<string, DossierTest[]>;
  readonly testRuleStatusByArea: Map<string, Status>;
}

const AREA_INDEX = new Map<string, number>(AREAS.map((a, idx) => [a, idx]));

export function effectiveSeverity(rule: Rule): Severity {
  if (isRuleHumanVerified(rule)) return rule.severity;
  return rule.severity === "blocker" ? "required" : rule.severity;
}

function getDossierField(dossier: Dossier, path: string): unknown {
  const parts = path.split(".");
  let cur: unknown = dossier;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") {
      return undefined;
    }
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function resolveSource(
  rule: Rule,
  sourcesById: ReadonlyMap<string, Source>,
): Verdict["source"] {
  const src = sourcesById.get(rule.sourceId);
  return {
    id: rule.sourceId,
    url: src?.url ?? "https://example.invalid/source-unavailable",
    ...(rule.verifiedAt ? { verifiedAt: rule.verifiedAt } : {}),
    confidence: rule.confidence,
  };
}

function buildVerdict(
  rule: Rule,
  sourcesById: ReadonlyMap<string, Source>,
  partial: {
    status: Status;
    reasonCode: string;
    inputsUsed: Record<string, unknown>;
    inputsNeeded?: string[];
    referenceDate?: IsoDate;
  },
): Verdict {
  const verified = isRuleHumanVerified(rule);
  const verdict: Verdict = {
    ruleId: rule.id,
    ruleVersion: rule.version,
    area: rule.area,
    status: partial.status,
    reasonCode: partial.reasonCode,
    inputsUsed: partial.inputsUsed,
    declaredSeverity: rule.severity,
    effectiveSeverity: effectiveSeverity(rule),
    verified,
    source: resolveSource(rule, sourcesById),
  };
  if (partial.inputsNeeded && partial.inputsNeeded.length > 0) {
    verdict.inputsNeeded = partial.inputsNeeded;
  }
  if (partial.referenceDate) {
    verdict.referenceDate = partial.referenceDate;
  }
  if (rule.overseasEstimate) {
    verdict.overseasEstimate = true;
  }
  return verdict;
}

function evaluateAppliesWhen(
  rule: Rule,
  dossier: Dossier,
): "applies" | "not_applicable" | "missing" | "dont_know" {
  const aw = rule.appliesWhen;
  if (!aw) return "applies";
  const val = getDossierField(dossier, aw.field);
  if (val === undefined) return "missing";
  if (val === null) return "dont_know";
  if ("equals" in aw) return val === aw.equals ? "applies" : "not_applicable";
  if ("in" in aw) return typeof val === "string" && aw.in.includes(val) ? "applies" : "not_applicable";
  if ("notIn" in aw) {
    return typeof val === "string" && !aw.notIn.includes(val) ? "applies" : "not_applicable";
  }
  return "applies";
}

function matchesNotEncoded(
  scheme: Scheme,
  rule: Rule,
  dossier: Dossier,
): { matched: true; note: string; criterion: string } | { matched: false } {
  if (!scheme.notEncoded || scheme.notEncoded.length === 0) return { matched: false };
  const criterion = dossier.plan?.criterion;
  if (typeof criterion !== "string" || !criterion) return { matched: false };
  // Only rules gated on criterion (not e.g. LoA manual_check) represent unencoded criterion gaps.
  if (rule.appliesWhen?.field !== "plan.criterion") return { matched: false };

  const entry = scheme.notEncoded.find(
    (item) => item.area === rule.area && item.criteria.includes(criterion),
  );
  if (!entry) return { matched: false };
  return { matched: true, note: entry.note, criterion };
}

function resolveLookupContext(
  keys: readonly string[],
  dossier: Dossier,
):
  | { ok: true; key: string; values: Record<string, string> }
  | { ok: false; reasonCode: "INPUT_MISSING" | "DONT_KNOW"; missing: string[] } {
  if (keys.length === 0) {
    return { ok: true, key: "default", values: {} };
  }
  const parts: string[] = [];
  const values: Record<string, string> = {};
  const missing: string[] = [];
  let hasDontKnow = false;

  for (const k of keys) {
    const field = `plan.${k}`;
    const v = getDossierField(dossier, field);
    if (v === undefined) {
      missing.push(field);
    } else if (v === null) {
      hasDontKnow = true;
      missing.push(field);
    } else {
      parts.push(String(v));
      values[k] = String(v);
    }
  }

  if (missing.length > 0) {
    return {
      ok: false,
      reasonCode: hasDontKnow ? "DONT_KNOW" : "INPUT_MISSING",
      missing,
    };
  }
  return { ok: true, key: parts.join(":"), values };
}

function getOrdinalScale(accepted: { scale: string; ordinal?: string[] }): readonly string[] | null {
  if (accepted.ordinal && accepted.ordinal.length > 0) return accepted.ordinal;
  if (accepted.scale === "N5-N1") return ["N5", "N4", "N3", "N2", "N1"];
  return null;
}

/**
 * Picks the accepted scale a score without `scale` must belong to, by range containment.
 * Returns null unless exactly one candidate range holds the score (unparseable ranges never match).
 */
function inferScaleByMagnitude<T extends { scale: string }>(
  candidates: readonly T[],
  rawScore: string,
): T | null {
  const trimmed = rawScore.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const score = Number(trimmed);
  const holding = candidates.filter((c) => {
    const m = /^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/.exec(c.scale);
    return m !== null && score >= Number(m[1]) && score <= Number(m[2]);
  });
  return holding.length === 1 ? holding[0] : null;
}

/**
 * "At least N years" and "no more than N years" use exact date arithmetic, not completed years:
 * a degree finished 6y11m ago is more than 6 years old. 29 Feb rolls to 28 Feb (see `shiftYears`).
 * Fractional limits keep the completed-years comparison.
 */
function belowMinYears(from: IsoDate, anchor: IsoDate, years: number, minYears: number): boolean {
  if (!Number.isInteger(minYears)) return years < minYears;
  return anchor < shiftYears(from, minYears);
}

function aboveMaxYears(from: IsoDate, anchor: IsoDate, years: number, maxYears: number): boolean {
  if (!Number.isInteger(maxYears)) return years > maxYears;
  return anchor > shiftYears(from, maxYears);
}

function evaluateSingleRule(rule: Rule, ctx: RuleEvalContext): Verdict {
  const { scheme, cycle, dossier, sourcesById } = ctx;

  // 1. Check waivers resolved before waived rules (convention 7 & 16, G-TEST-9).
  const waivingFlag = ctx.waivedByFlag.get(rule.id);
  if (waivingFlag) {
    return buildVerdict(rule, sourcesById, {
      status: "not_applicable",
      reasonCode: `WAIVED_BY_${waivingFlag}`,
      inputsUsed: { [waivingFlag]: true },
    });
  }
  const waiverUnknown = ctx.waiverUnknownIds.has(rule.id);

  // 2. Check appliesWhen (G-APPLY-1, G-APPLY-2, G-AGE-9, G-NOTENC-1, G-NOTENC-2).
  const applies = evaluateAppliesWhen(rule, dossier);
  if (applies === "missing" || applies === "dont_know") {
    return buildVerdict(rule, sourcesById, {
      status: "unknown",
      reasonCode: applies === "dont_know" ? "DONT_KNOW" : "INPUT_MISSING",
      inputsUsed: { [rule.appliesWhen!.field]: applies === "dont_know" ? null : undefined },
      inputsNeeded: [rule.appliesWhen!.field],
    });
  }
  if (applies === "not_applicable") {
    const notEnc = matchesNotEncoded(scheme, rule, dossier);
    if (notEnc.matched) {
      return buildVerdict(rule, sourcesById, {
        status: "unknown",
        reasonCode: "NOT_ENCODED_FOR_CRITERION",
        inputsUsed: { criterion: notEnc.criterion, note: notEnc.note },
      });
    }
    return buildVerdict(rule, sourcesById, {
      status: "not_applicable",
      reasonCode: "RULE_NOT_APPLICABLE",
      inputsUsed: {
        [rule.appliesWhen!.field]: getDossierField(dossier, rule.appliesWhen!.field),
      },
    });
  }

  const p = rule.params;
  switch (p.type) {
    case "waiver_if": {
      const val = dossier.flags?.[p.when.flag];
      if (val === p.when.equals) {
        return buildVerdict(rule, sourcesById, {
          status: "met",
          reasonCode: "WAIVER_ACTIVE",
          inputsUsed: { [p.when.flag]: val, waives: p.waives },
        });
      }
      if (val === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { [p.when.flag]: null },
          inputsNeeded: [`flags.${p.when.flag}`],
        });
      }
      return buildVerdict(rule, sourcesById, {
        status: "not_applicable",
        reasonCode: "WAIVER_NOT_ACTIVE",
        inputsUsed: { [p.when.flag]: val ?? false },
      });
    }

    case "enum_in": {
      const val = getDossierField(dossier, p.field);
      if (p.allowedByContext && p.lookupBy) {
        const lookup = resolveLookupContext(p.lookupBy, dossier);
        if (!lookup.ok) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: lookup.reasonCode,
            inputsUsed: { [p.field]: val ?? null },
            inputsNeeded: lookup.missing,
          });
        }
        const allowed = p.allowedByContext[lookup.key];
        if (!allowed) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_MISSING",
            inputsUsed: { context: lookup.key, [p.field]: val ?? null },
            inputsNeeded: p.lookupBy.map((k) => `plan.${k}`),
          });
        }
        if (val === undefined) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_MISSING",
            inputsUsed: { context: lookup.key },
            inputsNeeded: [p.field],
          });
        }
        if (val === null) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "DONT_KNOW",
            inputsUsed: { context: lookup.key, [p.field]: null },
            inputsNeeded: [p.field],
          });
        }
        const ok = allowed.includes(String(val));
        return buildVerdict(rule, sourcesById, {
          status: ok ? "met" : "not_met",
          reasonCode: ok ? "VALUE_ALLOWED" : "VALUE_NOT_ALLOWED",
          inputsUsed: { value: val, allowed: allowed.join(", "), context: lookup.key },
        });
      }

      const allowed = p.allowed ?? [];
      if (val === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: {},
          inputsNeeded: [p.field],
        });
      }
      if (val === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { [p.field]: null },
          inputsNeeded: [p.field],
        });
      }
      const ok = allowed.includes(String(val));
      return buildVerdict(rule, sourcesById, {
        status: ok ? "met" : "not_met",
        reasonCode: ok ? "VALUE_ALLOWED" : "VALUE_NOT_ALLOWED",
        inputsUsed: { value: val, allowed: allowed.join(", ") },
      });
    }

    case "must_not": {
      const val = dossier.flags?.[p.flag];
      if (val === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { flag: p.flag },
          inputsNeeded: [`flags.${p.flag}`],
        });
      }
      if (val === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { flag: p.flag, value: null },
          inputsNeeded: [`flags.${p.flag}`],
        });
      }
      return buildVerdict(rule, sourcesById, {
        status: val === false ? "met" : "not_met",
        reasonCode: val === false ? "EXCLUSION_CLEAR" : "EXCLUSION_TRIGGERED",
        inputsUsed: { flag: p.flag, value: val },
      });
    }

    case "age_max_on_date": {
      const refDate = cycle.referenceDates.ageOn;
      const lookup = resolveLookupContext(p.lookupBy, dossier);
      if (!lookup.ok) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: lookup.reasonCode,
          inputsUsed: { birthDate: dossier.birthDate ?? null },
          inputsNeeded: lookup.missing,
          referenceDate: refDate,
        });
      }
      const maxAge = p.table[lookup.key];
      if (!refDate || maxAge === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { context: lookup.key },
          inputsNeeded: p.lookupBy.map((k) => `plan.${k}`),
          referenceDate: refDate,
        });
      }
      if (dossier.birthDate === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { maxAge },
          inputsNeeded: ["birthDate"],
          referenceDate: refDate,
        });
      }
      if (dossier.birthDate === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { birthDate: null, maxAge },
          inputsNeeded: ["birthDate"],
          referenceDate: refDate,
        });
      }
      if (!isValidIsoDate(dossier.birthDate)) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: {
            birthDate: dossier.birthDate,
            errorDetail: "Date of birth is not a valid calendar date.",
          },
          referenceDate: refDate,
        });
      }
      const age = ageOnDate(dossier.birthDate, refDate);
      const ok = age <= maxAge;
      return buildVerdict(rule, sourcesById, {
        status: ok ? "met" : "not_met",
        reasonCode: ok ? "AGE_WITHIN_MAX" : "AGE_ABOVE_MAX",
        inputsUsed: { birthDate: dossier.birthDate, age, maxAge, context: lookup.key },
        referenceDate: refDate,
      });
    }

    case "born_on_or_after": {
      if (dossier.birthDate === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { cutoffDate: p.date },
          inputsNeeded: ["birthDate"],
          referenceDate: p.date,
        });
      }
      if (dossier.birthDate === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { birthDate: null, cutoffDate: p.date },
          inputsNeeded: ["birthDate"],
          referenceDate: p.date,
        });
      }
      if (!isValidIsoDate(dossier.birthDate)) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: {
            birthDate: dossier.birthDate,
            errorDetail: "Date of birth is not a valid calendar date.",
          },
          referenceDate: p.date,
        });
      }
      const ok = dossier.birthDate >= p.date;
      return buildVerdict(rule, sourcesById, {
        status: ok ? "met" : "not_met",
        reasonCode: ok ? "BORN_ON_OR_AFTER_CUTOFF" : "BORN_BEFORE_CUTOFF",
        inputsUsed: { birthDate: dossier.birthDate, cutoffDate: p.date },
        referenceDate: p.date,
      });
    }

    case "number_min": {
      const lookup = resolveLookupContext(p.lookupBy ?? [], dossier);
      if (!lookup.ok) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: lookup.reasonCode,
          inputsUsed: { gpa: dossier.degree?.gpa ?? null },
          inputsNeeded: lookup.missing,
        });
      }
      const minStr = p.table[lookup.key];
      if (minStr === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { context: lookup.key },
          inputsNeeded: (p.lookupBy ?? []).map((k) => `plan.${k}`),
        });
      }
      const gpa = dossier.degree?.gpa;
      if (gpa === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { minGpa: minStr, requiredScale: p.scale },
          inputsNeeded: ["degree.gpa"],
        });
      }
      if (gpa === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { gpa: null, minGpa: minStr, requiredScale: p.scale },
          inputsNeeded: ["degree.gpa"],
        });
      }

      const parsedVal = parseDecimal(gpa.value);
      if (!parsedVal.ok) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: {
            gpaValue: gpa.value,
            gpaScale: gpa.scale,
            errorDetail: "Use digits only, with a point or a comma for decimals.",
          },
        });
      }

      const maxForEnteredScale = gpaScaleMax(gpa.scale);
      if (maxForEnteredScale !== null) {
        const parsedMax = parseDecimal(maxForEnteredScale);
        if (parsedMax.ok && compareParsedDecimals(parsedVal.decimal, parsedMax.decimal) > 0) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_INVALID",
            inputsUsed: {
              gpaValue: gpa.value,
              gpaScale: gpa.scale,
              errorDetail: `GPA must be between 0 and ${maxForEnteredScale} on the ${gpa.scale} scale.`,
            },
          });
        }
      }

      if (gpa.scale !== p.scale) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "SCALE_UNSUPPORTED",
          inputsUsed: {
            gpaValue: gpa.value,
            gpaScale: gpa.scale,
            requiredScale: p.scale,
            minGpa: minStr,
          },
        });
      }

      const parsedMin = parseDecimal(minStr);
      if (!parsedMin.ok) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: { gpaValue: gpa.value, minGpa: minStr },
        });
      }

      const cmp = compareParsedDecimals(parsedVal.decimal, parsedMin.decimal);
      return buildVerdict(rule, sourcesById, {
        status: cmp >= 0 ? "met" : "not_met",
        reasonCode: cmp >= 0 ? "GPA_AT_OR_ABOVE_MIN" : "GPA_BELOW_MIN",
        inputsUsed: {
          gpaValue: gpa.value,
          gpaScale: gpa.scale,
          minGpa: minStr,
          context: lookup.key,
        },
      });
    }

    case "test_requirement": {
      const lookup = resolveLookupContext(p.contextBy, dossier);
      if (!lookup.ok) {
        ctx.qualifyingTestsByArea.set(rule.area, []);
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: lookup.reasonCode,
          inputsUsed: {},
          inputsNeeded: lookup.missing,
        });
      }
      const ctxKey = lookup.key;
      const entered = dossier.tests ?? [];

      if (entered.length === 0) {
        ctx.qualifyingTestsByArea.set(rule.area, []);
        if (waiverUnknown) {
          ctx.testRuleStatusByArea.set(rule.area, "unknown");
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "WAIVER_UNKNOWN",
            inputsUsed: { hasUnconditionalLoA: null },
            inputsNeeded: ["flags.hasUnconditionalLoA", "tests"],
          });
        }
        if (dossier.flags?.noEnglishTestYet === true) {
          ctx.testRuleStatusByArea.set(rule.area, "not_met");
          const firstAcc = p.accepted.find((a) => a.minByContext[ctxKey] !== undefined) ?? p.accepted[0];
          const minExample = firstAcc?.minByContext[ctxKey] ?? "required minimum";
          return buildVerdict(rule, sourcesById, {
            status: "not_met",
            reasonCode: "SCORE_BELOW_MIN",
            inputsUsed: {
              test: "No test taken yet",
              score: "none",
              minimum: firstAcc ? `${firstAcc.test} ${minExample}` : minExample,
              context: ctxKey,
            },
          });
        }
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { context: ctxKey },
          inputsNeeded: ["tests"],
        });
      }

      const qualifying: DossierTest[] = [];
      let bestPassingDetail: { test: string; score: string; minimum: string } | null = null;
      let scaleAmbiguousDetail: { test: string; score: string } | null = null;
      let componentMissingDetail: { test: string; score: string } | null = null;
      let componentDontKnowDetail: { test: string; score: string } | null = null;
      let componentBelowDetail: { test: string; lowestBand: string; minComponent: string } | null =
        null;
      let scoreBelowDetail: { test: string; score: string; minimum: string } | null = null;
      let invalidScoreDetail: string | null = null;
      let anyAcceptedType = false;

      // Sort deterministically so shuffling `tests` never alters inputsUsed or verdicts (§0.14 invariant).
      const sortedTests = [...entered].sort((a, b) => {
        const ka = `${a.test}|${a.scale ?? ""}|${a.score}|${a.takenOn ?? ""}|${a.issuedOn ?? ""}`;
        const kb = `${b.test}|${b.scale ?? ""}|${b.score}|${b.takenOn ?? ""}|${b.issuedOn ?? ""}`;
        return ka < kb ? -1 : ka > kb ? 1 : 0;
      });

      for (const t of sortedTests) {
        const candidates = p.accepted.filter(
          (a) => a.test === t.test && a.minByContext[ctxKey] !== undefined,
        );
        if (candidates.length === 0) continue;
        anyAcceptedType = true;

        let matchedAcc = candidates[0];
        if (candidates.length > 1) {
          if (!t.scale) {
            // Infer the scale from the magnitude only when exactly one accepted scale can hold the score
            // (TOEFL iBT 105 can only be 0-120; 5.5 fits both 0-120 and 1.0-6.0, so it stays ambiguous).
            const inferred = inferScaleByMagnitude(candidates, t.score);
            if (!inferred) {
              scaleAmbiguousDetail = { test: t.test, score: t.score };
              continue;
            }
            matchedAcc = inferred;
          } else {
            const byScale = candidates.find((a) => a.scale === t.scale);
            if (!byScale) continue;
            matchedAcc = byScale;
          }
        } else if (t.scale && matchedAcc.scale !== t.scale) {
          continue;
        }

        const minStr = matchedAcc.minByContext[ctxKey];
        const ordinal = getOrdinalScale(matchedAcc);
        let overallPasses = false;

        if (ordinal) {
          const scoreIdx = ordinal.indexOf(t.score.trim().toUpperCase());
          const minIdx = ordinal.indexOf(minStr.trim().toUpperCase());
          if (scoreIdx < 0 || minIdx < 0) {
            invalidScoreDetail = `Score "${t.score}" is not on the ${matchedAcc.scale} scale.`;
            continue;
          }
          overallPasses = scoreIdx >= minIdx;
        } else {
          const parsedScore = parseDecimal(t.score);
          const parsedMin = parseDecimal(minStr);
          if (!parsedScore.ok || !parsedMin.ok) {
            invalidScoreDetail = `Score "${t.score}" for ${t.test} is not a valid number.`;
            continue;
          }
          overallPasses = compareParsedDecimals(parsedScore.decimal, parsedMin.decimal) >= 0;
        }

        if (!overallPasses) {
          scoreBelowDetail ??= { test: t.test, score: t.score, minimum: minStr };
          continue;
        }

        if (p.minComponent) {
          if (t.lowestBand === undefined) {
            componentMissingDetail ??= { test: t.test, score: t.score };
            continue;
          }
          if (t.lowestBand === null) {
            componentDontKnowDetail ??= { test: t.test, score: t.score };
            continue;
          }
          const parsedBand = parseDecimal(t.lowestBand);
          const parsedMinComp = parseDecimal(p.minComponent);
          if (!parsedBand.ok || !parsedMinComp.ok) {
            invalidScoreDetail = `Lowest band "${t.lowestBand}" for ${t.test} is not a valid number.`;
            continue;
          }
          if (compareParsedDecimals(parsedBand.decimal, parsedMinComp.decimal) < 0) {
            componentBelowDetail ??= {
              test: t.test,
              lowestBand: t.lowestBand,
              minComponent: p.minComponent,
            };
            continue;
          }
        }

        qualifying.push(t);
        bestPassingDetail ??= { test: t.test, score: t.score, minimum: minStr };
      }

      ctx.qualifyingTestsByArea.set(rule.area, qualifying);

      if (qualifying.length > 0 && bestPassingDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "met");
        return buildVerdict(rule, sourcesById, {
          status: "met",
          reasonCode: "TEST_SCORE_MET",
          inputsUsed: {
            test: bestPassingDetail.test,
            score: bestPassingDetail.score,
            minimum: bestPassingDetail.minimum,
            context: ctxKey,
            qualifyingCount: qualifying.length,
          },
        });
      }

      if (scaleAmbiguousDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "SCALE_AMBIGUOUS",
          inputsUsed: scaleAmbiguousDetail,
          inputsNeeded: ["tests"],
        });
      }

      if (componentMissingDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: componentMissingDetail,
          inputsNeeded: ["tests.lowestBand"],
        });
      }

      if (componentDontKnowDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: componentDontKnowDetail,
          inputsNeeded: ["tests.lowestBand"],
        });
      }

      if (invalidScoreDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: { errorDetail: invalidScoreDetail },
        });
      }

      if (waiverUnknown) {
        ctx.testRuleStatusByArea.set(rule.area, "unknown");
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "WAIVER_UNKNOWN",
          inputsUsed: { hasUnconditionalLoA: null },
          inputsNeeded: ["flags.hasUnconditionalLoA"],
        });
      }

      if (componentBelowDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "not_met");
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "COMPONENT_BELOW_MIN",
          inputsUsed: componentBelowDetail,
        });
      }

      if (anyAcceptedType && scoreBelowDetail) {
        ctx.testRuleStatusByArea.set(rule.area, "not_met");
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "SCORE_BELOW_MIN",
          inputsUsed: { ...scoreBelowDetail, context: ctxKey },
        });
      }

      ctx.testRuleStatusByArea.set(rule.area, "not_met");
      return buildVerdict(rule, sourcesById, {
        status: "not_met",
        reasonCode: "TEST_NOT_ACCEPTED",
        inputsUsed: {
          enteredTests: sortedTests.map((t) => t.test).join(", "),
          context: ctxKey,
        },
      });
    }

    case "date_valid_on": {
      if (p.of !== "test") {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: {},
        });
      }

      const entered = dossier.tests ?? [];
      if (entered.length === 0) {
        if (waiverUnknown) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "WAIVER_UNKNOWN",
            inputsUsed: { hasUnconditionalLoA: null },
            inputsNeeded: ["flags.hasUnconditionalLoA", "tests"],
          });
        }
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: {},
          inputsNeeded: ["tests"],
        });
      }

      // Convention 6: evaluate validity ONLY over tests that met the score rule.
      const hasScoreRule = ctx.qualifyingTestsByArea.has(rule.area);
      const pool = hasScoreRule ? (ctx.qualifyingTestsByArea.get(rule.area) ?? []) : entered;

      if (pool.length === 0) {
        if (waiverUnknown) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "WAIVER_UNKNOWN",
            inputsUsed: { hasUnconditionalLoA: null },
            inputsNeeded: ["flags.hasUnconditionalLoA"],
          });
        }
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DEPENDS_ON_SCORE",
          inputsUsed: { qualifyingCount: 0 },
        });
      }

      // Resolve earliest acceptable date (fixed floor vs anchor - windowYears).
      let earliest: IsoDate | undefined;
      let refDate: IsoDate | undefined;
      const dateField: "takenOn" | "issuedOn" = p.floor ? "issuedOn" : "takenOn";

      if (p.floor) {
        earliest = p.floor;
        refDate = p.floor;
      } else if (p.anchorFrom === "cycle.testValidAnchor") {
        refDate = cycle.referenceDates.testValidAnchor;
        if (!refDate || !p.windowYears) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_MISSING",
            inputsUsed: {},
          });
        }
        earliest = shiftYears(refDate, -p.windowYears);
      } else if (p.anchorFrom === "plannedSubmission") {
        const sub = dossier.plan?.plannedSubmission;
        if (sub === undefined) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_MISSING",
            inputsUsed: {},
            inputsNeeded: ["plan.plannedSubmission"],
          });
        }
        if (sub === null) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "DONT_KNOW",
            inputsUsed: { plannedSubmission: null },
            inputsNeeded: ["plan.plannedSubmission"],
          });
        }
        if (!isValidIsoDate(sub)) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_INVALID",
            inputsUsed: {
              plannedSubmission: sub,
              errorDetail: "Planned submission date is not a valid calendar date.",
            },
          });
        }
        refDate = sub;
        earliest = p.windowYears ? shiftYears(refDate, -p.windowYears) : refDate;
      }

      if (!earliest) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: {},
        });
      }

      let missingDate = false;
      let dontKnowDate = false;
      let invalidDate = false;
      let newestExpired: { test: string; date: IsoDate } | null = null;

      for (const t of pool) {
        const rawDate = dateField === "issuedOn" ? t.issuedOn : t.takenOn;
        if (rawDate === undefined) {
          missingDate = true;
          continue;
        }
        if (rawDate === null) {
          dontKnowDate = true;
          continue;
        }
        if (!isValidIsoDate(rawDate)) {
          invalidDate = true;
          continue;
        }
        const ok = p.inclusive ? rawDate >= earliest : rawDate > earliest;
        if (ok) {
          return buildVerdict(rule, sourcesById, {
            status: "met",
            reasonCode: "TEST_DATE_VALID",
            inputsUsed: {
              test: t.test,
              testDate: rawDate,
              dateField,
              earliest,
              ...(p.floor ? { floor: p.floor } : {}),
              ...(p.windowYears ? { windowYears: p.windowYears } : {}),
            },
            referenceDate: refDate,
          });
        }
        if (!newestExpired || rawDate > newestExpired.date) {
          newestExpired = { test: t.test, date: rawDate };
        }
      }

      if (missingDate) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { dateField },
          inputsNeeded: [`tests.${dateField}`],
          referenceDate: refDate,
        });
      }
      if (dontKnowDate) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { dateField },
          inputsNeeded: [`tests.${dateField}`],
          referenceDate: refDate,
        });
      }
      if (invalidDate) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: {
            dateField,
            errorDetail: "Test date is not a valid calendar date.",
          },
          referenceDate: refDate,
        });
      }
      if (waiverUnknown) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "WAIVER_UNKNOWN",
          inputsUsed: { hasUnconditionalLoA: null },
          inputsNeeded: ["flags.hasUnconditionalLoA"],
          referenceDate: refDate,
        });
      }

      return buildVerdict(rule, sourcesById, {
        status: "not_met",
        reasonCode: "TEST_EXPIRED",
        inputsUsed: {
          test: newestExpired?.test ?? pool[0].test,
          testDate: newestExpired?.date ?? "",
          dateField,
          earliest,
          ...(p.floor ? { floor: p.floor } : {}),
          ...(p.windowYears ? { windowYears: p.windowYears } : {}),
        },
        referenceDate: refDate,
      });
    }

    case "document_required": {
      const totalCount = p.items.length;
      const requiredCount = p.minCount ?? totalCount;
      let readyCount = 0;
      let unansweredCount = 0;
      let dontKnowCount = 0;
      const missingItems: string[] = [];
      const unansweredKeys: string[] = [];

      for (const item of p.items) {
        const val = dossier.documentsReady?.[item.key];
        if (val === true) {
          readyCount += 1;
        } else if (val === false) {
          missingItems.push(item.label);
        } else if (val === null) {
          dontKnowCount += 1;
          unansweredKeys.push(`documentsReady.${item.key}`);
        } else {
          unansweredCount += 1;
          unansweredKeys.push(`documentsReady.${item.key}`);
        }
      }

      // Convention 8: any unanswered item -> unknown; all ready -> met; none ready -> not_met; else partly.
      if (readyCount >= requiredCount) {
        return buildVerdict(rule, sourcesById, {
          status: "met",
          reasonCode: "DOCUMENTS_READY",
          inputsUsed: { readyCount, totalCount, requiredCount },
        });
      }
      if (dontKnowCount > 0) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { readyCount, totalCount, requiredCount, dontKnowCount },
          inputsNeeded: unansweredKeys,
        });
      }
      if (unansweredCount > 0) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { readyCount, totalCount, requiredCount, unansweredCount },
          inputsNeeded: unansweredKeys,
        });
      }
      if (readyCount === 0) {
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "DOCUMENTS_MISSING",
          inputsUsed: { readyCount, totalCount, requiredCount, missingItems },
        });
      }
      return buildVerdict(rule, sourcesById, {
        status: "partly",
        reasonCode: "DOCUMENTS_PARTIAL",
        inputsUsed: { readyCount, totalCount, requiredCount, missingItems },
      });
    }

    case "commitment": {
      if (p.noBond === true) {
        return buildVerdict(rule, sourcesById, {
          status: "not_applicable",
          reasonCode: "NO_SERVICE_BOND",
          inputsUsed: { noBond: true },
        });
      }
      const val = dossier.commitments?.[p.key];
      if (val === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { key: p.key },
          inputsNeeded: [`commitments.${p.key}`],
        });
      }
      if (val === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { key: p.key, value: null },
          inputsNeeded: [`commitments.${p.key}`],
        });
      }
      return buildVerdict(rule, sourcesById, {
        status: val ? "met" : "not_met",
        reasonCode: val ? "COMMITMENT_AFFIRMED" : "COMMITMENT_DECLINED",
        inputsUsed: { key: p.key, value: val, ...(p.minYears ? { minYears: p.minYears } : {}) },
      });
    }

    case "manual_check": {
      const manualKey = `manual_${rule.id}`;
      const manualVal = dossier.flags?.[manualKey];
      if (manualVal === true) {
        return buildVerdict(rule, sourcesById, {
          status: "met",
          reasonCode: "COMMITMENT_AFFIRMED",
          inputsUsed: { prompt: p.prompt, confirmed: true },
        });
      }
      if (manualVal === false) {
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "COMMITMENT_DECLINED",
          inputsUsed: { prompt: p.prompt, confirmed: false },
        });
      }
      return buildVerdict(rule, sourcesById, {
        status: "unknown",
        reasonCode: "MANUAL_REVIEW",
        inputsUsed: { prompt: p.prompt },
      });
    }

    case "years_since": {
      const fieldPath =
        p.field === "degreeCompletedOn" ? "degree.completedOn" : "degree.firstCompletedOn";
      const dateVal =
        p.field === "degreeCompletedOn"
          ? dossier.degree?.completedOn
          : dossier.degree?.firstCompletedOn;

      if (dateVal === undefined) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: {},
          inputsNeeded: [fieldPath],
        });
      }
      if (dateVal === null) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "DONT_KNOW",
          inputsUsed: { [fieldPath]: null },
          inputsNeeded: [fieldPath],
        });
      }
      if (!isValidIsoDate(dateVal)) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_INVALID",
          inputsUsed: {
            date: dateVal,
            errorDetail: "Degree completion date is not a valid calendar date.",
          },
        });
      }

      if (p.anchorFrom === "cycle.degreeCutoffDate") {
        const cutoff = cycle.referenceDates.degreeCutoffDate;
        if (!cutoff) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_MISSING",
            inputsUsed: { date: dateVal },
          });
        }
        // Convention 14: passes when degreeCompletedOn <= cutoff (inclusive).
        const ok = dateVal <= cutoff;
        return buildVerdict(rule, sourcesById, {
          status: ok ? "met" : "not_met",
          reasonCode: ok ? "DEGREE_BEFORE_CUTOFF" : "DEGREE_AFTER_CUTOFF",
          inputsUsed: { date: dateVal, cutoffDate: cutoff },
          referenceDate: cutoff,
        });
      }

      let anchor: IsoDate | undefined;
      if (p.anchorFrom === "plannedSubmission") {
        const sub = dossier.plan?.plannedSubmission;
        if (sub === undefined) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_MISSING",
            inputsUsed: { date: dateVal },
            inputsNeeded: ["plan.plannedSubmission"],
          });
        }
        if (sub === null) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "DONT_KNOW",
            inputsUsed: { date: dateVal, plannedSubmission: null },
            inputsNeeded: ["plan.plannedSubmission"],
          });
        }
        if (!isValidIsoDate(sub)) {
          return buildVerdict(rule, sourcesById, {
            status: "unknown",
            reasonCode: "INPUT_INVALID",
            inputsUsed: {
              plannedSubmission: sub,
              errorDetail: "Planned submission date is not a valid calendar date.",
            },
          });
        }
        anchor = sub;
      } else {
        anchor = cycle.closeAt?.slice(0, 10);
      }

      if (!anchor) {
        return buildVerdict(rule, sourcesById, {
          status: "unknown",
          reasonCode: "INPUT_MISSING",
          inputsUsed: { date: dateVal },
        });
      }

      const years = yearsCompletedBetween(dateVal, anchor);
      if (
        rule.area === "experience" &&
        p.minYears !== undefined &&
        (dossier.work ?? []).length === 0 &&
        dossier.flags?.noPostGradWorkExperience === true
      ) {
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "YEARS_BELOW_MIN",
          inputsUsed: { date: dateVal, years: 0, minYears: p.minYears },
          referenceDate: anchor,
        });
      }
      if (p.minYears !== undefined && belowMinYears(dateVal, anchor, years, p.minYears)) {
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "YEARS_BELOW_MIN",
          inputsUsed: { date: dateVal, years, minYears: p.minYears },
          referenceDate: anchor,
        });
      }
      if (p.maxYears !== undefined && aboveMaxYears(dateVal, anchor, years, p.maxYears)) {
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "YEARS_ABOVE_MAX",
          inputsUsed: { date: dateVal, years, maxYears: p.maxYears },
          referenceDate: anchor,
        });
      }
      return buildVerdict(rule, sourcesById, {
        status: "met",
        reasonCode: "YEARS_WITHIN_RANGE",
        inputsUsed: {
          date: dateVal,
          years,
          ...(p.minYears !== undefined ? { minYears: p.minYears } : {}),
          ...(p.maxYears !== undefined ? { maxYears: p.maxYears } : {}),
        },
        referenceDate: anchor,
      });
    }

    case "hours_calculator": {
      const refDate = cycle.closeAt ? cycle.closeAt.slice(0, 10) : ctx.asOfDate;
      if ((dossier.work ?? []).length === 0 && dossier.flags?.noPostGradWorkExperience === true) {
        return buildVerdict(rule, sourcesById, {
          status: "not_met",
          reasonCode: "HOURS_BELOW_MIN",
          inputsUsed: {
            totalHours: 0,
            excludedBeforeDegreeHours: 0,
            spanMonths: 0,
            shortfallHours: p.minHours,
            countedPeriods: 0,
            minHours: p.minHours,
            minSpanMonths: p.minSpanMonths,
          },
          referenceDate: refDate,
        });
      }
      const calc = calculateWorkHours(
        dossier.work ?? [],
        p,
        dossier.degree?.completedOn,
        refDate,
      );
      return buildVerdict(rule, sourcesById, {
        status: calc.status,
        reasonCode: calc.reasonCode,
        inputsUsed: {
          totalHours: calc.totalHours,
          excludedBeforeDegreeHours: calc.excludedBeforeDegreeHours,
          spanMonths: calc.spanMonths,
          shortfallHours: calc.shortfallHours,
          countedPeriods: calc.countedPeriods,
          minHours: p.minHours,
          minSpanMonths: p.minSpanMonths,
          ...(calc.errorDetail ? { errorDetail: calc.errorDetail } : {}),
        },
        inputsNeeded: calc.inputsNeeded,
        referenceDate: refDate,
      });
    }
  }
}

/**
 * Computes the luggage-tag summary per spec §0.5 and G-SUM-1..G-SUM-7.
 * Computed from effective-blocker rules only (verified blockers).
 */
export function summarizeVerdicts(verdicts: readonly Verdict[]): CheckSummary {
  const effectiveBlockers = verdicts.filter((v) => v.effectiveSeverity === "blocker");
  const unverifiedMissingOrUnknown = verdicts.filter(
    (v) => !v.verified && (v.status === "not_met" || v.status === "unknown"),
  ).length;

  if (effectiveBlockers.some((v) => v.status === "not_met")) {
    return { tag: "blocked", unverifiedMissingOrUnknown };
  }
  if (effectiveBlockers.some((v) => v.status === "unknown")) {
    return { tag: "needs_info", unverifiedMissingOrUnknown };
  }
  if (effectiveBlockers.length === 0) {
    return {
      tag: "needs_info",
      reason: "NO_VERIFIED_RULES",
      unverifiedMissingOrUnknown,
    };
  }
  return { tag: "no_blockers_found", unverifiedMissingOrUnknown };
}

function deriveNextActions(
  verdicts: readonly Verdict[],
  rulesById: ReadonlyMap<string, Rule>,
): NextAction[] {
  const actions: NextAction[] = [];
  for (const v of verdicts) {
    if (v.status === "met" || v.status === "not_applicable") continue;
    const rule = rulesById.get(v.ruleId);
    if (!rule) continue;

    if (
      v.status === "unknown" &&
      (v.reasonCode === "DONT_KNOW" || v.reasonCode === "INPUT_MISSING") &&
      v.inputsNeeded &&
      v.inputsNeeded.length > 0
    ) {
      const inputLabel = v.inputsNeeded.map(humanizeInputField).join(", ");
      actions.push({
        ruleId: v.ruleId,
        actionId: `find-out-${v.ruleId}`,
        label: `Find out: ${inputLabel}`,
        leadTimeDays: null,
        changesVerdictTo: "met",
      });
      continue;
    }

    if (rule.gapAction) {
      actions.push({
        ruleId: v.ruleId,
        actionId: rule.gapAction.id,
        label: rule.gapAction.label,
        leadTimeDays: rule.gapAction.leadTimeDays,
        changesVerdictTo: rule.gapAction.changesVerdictTo,
      });
    }
  }
  return actions;
}

/**
 * Pure deterministic scheme evaluation (spec §0.13 item 1).
 * Never mutates inputs, never reads wall clock, network, storage, or randomness.
 */
export function evaluateScheme(
  scheme: Scheme,
  cycle: Cycle,
  rules: readonly Rule[],
  dossier: Dossier,
  options: EvaluateOptions,
): CheckResult {
  const schemeRules = rules.filter((r) => r.schemeId === scheme.id);
  const rulesById = new Map<string, Rule>(schemeRules.map((r) => [r.id, r]));

  let sourcesById: ReadonlyMap<string, Source>;
  if (options.sources instanceof Map) {
    sourcesById = options.sources;
  } else if (Array.isArray(options.sources)) {
    sourcesById = new Map(options.sources.map((s) => [s.id, s]));
  } else {
    const map = new Map<string, Source>();
    for (const r of schemeRules) {
      const src = getSourceById(r.sourceId);
      if (src) map.set(src.id, src);
    }
    sourcesById = map;
  }

  // Resolve waivers first (convention 7 & G-TEST-9 / G-TEST-10).
  const waivedByFlag = new Map<string, string>();
  const waiverUnknownIds = new Set<string>();
  for (const r of schemeRules) {
    if (r.params.type !== "waiver_if") continue;
    const val = dossier.flags?.[r.params.when.flag];
    if (val === r.params.when.equals) {
      for (const targetId of r.params.waives) {
        waivedByFlag.set(targetId, r.params.when.flag);
      }
    } else if (val === null) {
      for (const targetId of r.params.waives) {
        waiverUnknownIds.add(targetId);
      }
    }
  }

  // Evaluate in data order so test_requirement runs before date_valid_on in the same area.
  const ctx: RuleEvalContext = {
    scheme,
    cycle,
    dossier,
    asOfDate: options.asOfDate,
    allRules: schemeRules,
    sourcesById,
    waivedByFlag,
    waiverUnknownIds,
    qualifyingTestsByArea: new Map(),
    testRuleStatusByArea: new Map(),
  };

  // Evaluate test_requirement rules before date_valid_on rules even if data order varies.
  const evalOrder = schemeRules
    .map((rule, index) => ({ rule, index }))
    .sort((a, b) => {
      const pa = a.rule.params.type === "test_requirement" ? 0 : a.rule.params.type === "date_valid_on" ? 1 : 0;
      const pb = b.rule.params.type === "test_requirement" ? 0 : b.rule.params.type === "date_valid_on" ? 1 : 0;
      return pa !== pb ? pa - pb : a.index - b.index;
    });

  const verdictById = new Map<string, Verdict>();
  for (const { rule } of evalOrder) {
    verdictById.set(rule.id, evaluateSingleRule(rule, ctx));
  }

  // Output order is fixed: area order, then rule order in the data (spec §0.13 item 1).
  const verdicts = schemeRules
    .map((rule, index) => ({
      verdict: verdictById.get(rule.id)!,
      areaRank: AREA_INDEX.get(rule.area) ?? 99,
      index,
    }))
    .sort((a, b) => (a.areaRank !== b.areaRank ? a.areaRank - b.areaRank : a.index - b.index))
    .map((x) => x.verdict);

  const meta = getDatasetMeta();
  const summary = summarizeVerdicts(verdicts);
  const nextActions = deriveNextActions(verdicts, rulesById);

  return {
    schemeId: scheme.id,
    cycleId: cycle.id,
    dataVersion: options.dataVersion ?? meta.dataVersion,
    dataHash: options.dataHash ?? meta.dataHash,
    engineVersion: ENGINE_VERSION,
    evaluatedOn: options.asOfDate,
    inputFingerprint: dossierInputFingerprint(scheme, schemeRules, dossier),
    verdicts,
    summary,
    nextActions,
  };
}

/**
 * Convenience wrapper evaluating a shipped scheme from the bundled catalogue.
 */
export function runCheck(
  schemeId: string,
  dossier: Dossier,
  options: { asOfDate: IsoDate },
): CheckResult {
  const scheme = getSchemeById(schemeId);
  if (!scheme) {
    throw new Error(`Unknown scheme: ${schemeId}`);
  }
  const cycle = getReferenceCycle(schemeId);
  if (!cycle) {
    throw new Error(`Missing reference cycle for scheme: ${schemeId}`);
  }
  const rules = getRulesForScheme(schemeId);
  return evaluateScheme(scheme, cycle, rules, dossier, { asOfDate: options.asOfDate });
}
