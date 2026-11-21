"use client";

import { useMemo, useRef, useState, type FormEvent, type RefObject } from "react";
import {
  getReferenceCycle,
  getRulesForScheme,
  type Dossier,
  type DossierTest,
  type DossierWorkPeriod,
  type Scheme,
} from "@/lib/data";
import {
  ageOnDate,
  gpaScaleMax,
  inputsNeeded,
  isValidIsoDate,
  parseDecimal,
  type QuestionDescriptor,
  type QuestionSection,
} from "@/lib/engine";
import { t } from "@/lib/i18n";
import {
  SELECT_OPTION_LABELS,
  TEST_DEFINITIONS,
  WORK_TYPE_LABELS,
} from "./hall-helpers";

export interface DeclarationSlipProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  scheme: Scheme;
  dossier: Dossier;
  todayDate: string;
  onUpdateDossier: (next: Dossier) => void;
  onSubmitCheck: (nextDossier: Dossier) => void;
  onBackToDrawer: () => void;
}

interface ValidationErrorItem {
  readonly fieldId: string;
  readonly questionId: string;
  readonly message: string;
}

interface DatePartsDraft {
  day: string;
  month: string;
  year: string;
  dontKnow: boolean;
}

const SECTION_HEADINGS: Record<QuestionSection, string> = {
  variant: "Programme choices",
  identity: "Identity and date of birth",
  academic: "Academic standing",
  tests: "Language tests",
  experience: "Work experience",
  exclusions: "Exclusion declarations",
  documents: "Documents checklist",
  commitments: "Commitments",
};

const GPA_SCALES = ["4.0", "5.0", "10", "100", "other"] as const;

/** Stable DOM key for a question: the dossier field with dots turned to hyphens (birthDate, degree-gpa, work). */
function domKey(q: { field: string }): string {
  return q.field.replaceAll(".", "-");
}

function splitIsoDate(iso: string | null | undefined): DatePartsDraft {
  if (iso === null) {
    return { day: "", month: "", year: "", dontKnow: true };
  }
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return { day: "", month: "", year: "", dontKnow: false };
  }
  const [year, month, day] = iso.split("-");
  return { day, month, year, dontKnow: false };
}

function combineDateParts(parts: DatePartsDraft): string | null | "invalid" | undefined {
  if (parts.dontKnow) return null;
  const d = parts.day.trim();
  const m = parts.month.trim();
  const y = parts.year.trim();
  if (!d && !m && !y) return undefined;
  if (!/^\d{1,2}$/.test(d) || !/^\d{1,2}$/.test(m) || !/^\d{4}$/.test(y)) {
    return "invalid";
  }
  const iso = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  if (!isValidIsoDate(iso)) return "invalid";
  return iso;
}

function getDossierSelectValue(dossier: Dossier, field: string): string | null | undefined {
  switch (field) {
    case "plan.level":
      return dossier.plan?.level;
    case "plan.criterion":
      return dossier.plan?.criterion;
    case "plan.track":
      return dossier.plan?.track;
    case "plan.studyLocation":
      return dossier.plan?.studyLocation;
    case "citizenship":
      return dossier.citizenship;
    case "residenceCountry":
      return dossier.residenceCountry;
    case "degree.level":
      return dossier.degree?.level;
    default:
      return undefined;
  }
}

function setDossierSelectValue(
  dossier: Dossier,
  field: string,
  value: string | null,
): Dossier {
  switch (field) {
    case "plan.level":
      return {
        ...dossier,
        plan: { ...(dossier.plan ?? {}), level: value as "S2" | "S3" | null },
      };
    case "plan.criterion":
      return {
        ...dossier,
        plan: { ...(dossier.plan ?? {}), criterion: value },
      };
    case "plan.track":
      return {
        ...dossier,
        plan: { ...(dossier.plan ?? {}), track: value },
      };
    case "plan.studyLocation":
      return {
        ...dossier,
        plan: {
          ...(dossier.plan ?? {}),
          studyLocation: value as "domestic" | "overseas" | null,
        },
      };
    case "citizenship":
      return { ...dossier, citizenship: value };
    case "residenceCountry":
      return { ...dossier, residenceCountry: value };
    case "degree.level":
      return {
        ...dossier,
        degree: { ...(dossier.degree ?? {}), level: value },
      };
    default:
      return dossier;
  }
}

function getDossierDateValue(dossier: Dossier, field: string): string | null | undefined {
  switch (field) {
    case "birthDate":
      return dossier.birthDate;
    case "plan.plannedSubmission":
      return dossier.plan?.plannedSubmission;
    case "degree.completedOn":
      return dossier.degree?.completedOn;
    case "degree.firstCompletedOn":
      return dossier.degree?.firstCompletedOn;
    default:
      return undefined;
  }
}

function setDossierDateValue(
  dossier: Dossier,
  field: string,
  value: string | null | undefined,
): Dossier {
  switch (field) {
    case "birthDate":
      return { ...dossier, birthDate: value };
    case "plan.plannedSubmission":
      return {
        ...dossier,
        plan: { ...(dossier.plan ?? {}), plannedSubmission: value },
      };
    case "degree.completedOn":
      return {
        ...dossier,
        degree: { ...(dossier.degree ?? {}), completedOn: value },
      };
    case "degree.firstCompletedOn":
      return {
        ...dossier,
        degree: { ...(dossier.degree ?? {}), firstCompletedOn: value },
      };
    default:
      return dossier;
  }
}

/**
 * Step 3 — Declaration Slip (/hall?station=inspector&scheme=<id>&step=declare).
 * Generates questions strictly from inputsNeeded(scheme, rules) in spec §0.2 item 2 order.
 * Every question has an explicit "I do not know" option that evaluates to Unknown, never guesses.
 */
export function DeclarationSlip({
  headingRef,
  scheme,
  dossier,
  todayDate,
  onUpdateDossier,
  onSubmitCheck,
  onBackToDrawer,
}: DeclarationSlipProps) {
  const rules = useMemo(() => getRulesForScheme(scheme.id), [scheme.id]);
  const cycle = useMemo(() => getReferenceCycle(scheme.id), [scheme.id]);
  const questions = useMemo(() => inputsNeeded(scheme, rules), [scheme, rules]);

  const [dateDrafts, setDateDrafts] = useState<Record<string, DatePartsDraft>>(() => {
    const init: Record<string, DatePartsDraft> = {};
    for (const q of questions) {
      if (q.kind === "date") {
        init[q.field] = splitIsoDate(getDossierDateValue(dossier, q.field));
      }
    }
    return init;
  });

  const [gpaDraft, setGpaDraft] = useState<{
    value: string;
    scale: (typeof GPA_SCALES)[number];
    dontKnow: boolean;
  }>(() => ({
    value: dossier.degree?.gpa?.value ?? "",
    scale: dossier.degree?.gpa?.scale ?? "4.0",
    dontKnow: dossier.degree?.gpa === null,
  }));

  const [testsDontKnow, setTestsDontKnow] = useState<boolean>(false);
  const [workDontKnow, setWorkDontKnow] = useState<boolean>(false);
  const [errors, setErrors] = useState<ValidationErrorItem[]>([]);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const groupedSections = useMemo(() => {
    const groups: { section: QuestionSection; items: { q: QuestionDescriptor; index: number }[] }[] =
      [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      const existing = groups.find((g) => g.section === q.section);
      if (existing) {
        existing.items.push({ q, index: i });
      } else {
        groups.push({ section: q.section, items: [{ q, index: i }] });
      }
    }
    return groups;
  }, [questions]);

  const errorByQuestion = useMemo(() => {
    const map = new Map<string, ValidationErrorItem>();
    for (const err of errors) {
      if (!map.has(err.questionId)) map.set(err.questionId, err);
    }
    return map;
  }, [errors]);

  function handleDatePartChange(
    field: string,
    patch: Partial<DatePartsDraft>,
  ) {
    const current = dateDrafts[field] ?? splitIsoDate(getDossierDateValue(dossier, field));
    const nextDraft: DatePartsDraft = { ...current, ...patch };
    setDateDrafts((prev) => ({ ...prev, [field]: nextDraft }));

    const combined = combineDateParts(nextDraft);
    if (combined !== "invalid") {
      onUpdateDossier(setDossierDateValue(dossier, field, combined));
    }
  }

  function handleGpaDraftChange(patch: Partial<typeof gpaDraft>) {
    const next = { ...gpaDraft, ...patch };
    setGpaDraft(next);
    if (next.dontKnow) {
      onUpdateDossier({
        ...dossier,
        degree: { ...(dossier.degree ?? {}), gpa: null },
      });
    } else if (next.value.trim() === "") {
      onUpdateDossier({
        ...dossier,
        degree: { ...(dossier.degree ?? {}), gpa: undefined },
      });
    } else {
      onUpdateDossier({
        ...dossier,
        degree: {
          ...(dossier.degree ?? {}),
          gpa: { value: next.value.trim(), scale: next.scale },
        },
      });
    }
  }

  function addTestEntry() {
    setTestsDontKnow(false);
    const nextTests: DossierTest[] = [
      ...dossier.tests,
      {
        test: "IELTS",
        score: "",
        scale: "0-9",
        takenOn: "",
      },
    ];
    onUpdateDossier({ ...dossier, tests: nextTests });
  }

  function updateTestEntry(index: number, patch: Partial<DossierTest>) {
    const nextTests = dossier.tests.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    onUpdateDossier({ ...dossier, tests: nextTests });
  }

  function removeTestEntry(index: number) {
    const nextTests = dossier.tests.filter((_, idx) => idx !== index);
    onUpdateDossier({ ...dossier, tests: nextTests });
  }

  function addWorkEntry() {
    setWorkDontKnow(false);
    const nextWork: DossierWorkPeriod[] = [
      ...dossier.work,
      {
        start: "",
        end: "",
        hoursPerWeek: 40,
        type: "full_time",
      },
    ];
    onUpdateDossier({ ...dossier, work: nextWork });
  }

  function updateWorkEntry(index: number, patch: Partial<DossierWorkPeriod>) {
    const nextWork = dossier.work.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item,
    );
    onUpdateDossier({ ...dossier, work: nextWork });
  }

  function removeWorkEntry(index: number) {
    const nextWork = dossier.work.filter((_, idx) => idx !== index);
    onUpdateDossier({ ...dossier, work: nextWork });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const foundErrors: ValidationErrorItem[] = [];
    let nextDossier: Dossier = {
      ...dossier,
      plan: dossier.plan ? { ...dossier.plan } : {},
      degree: dossier.degree ? { ...dossier.degree } : {},
      flags: { ...dossier.flags },
      documentsReady: { ...dossier.documentsReady },
      commitments: { ...dossier.commitments },
      tests: [...dossier.tests],
      work: [...dossier.work],
    };

    for (const q of questions) {
      if (q.kind === "date") {
        const draft = dateDrafts[q.field] ?? splitIsoDate(getDossierDateValue(dossier, q.field));
        const combined = combineDateParts(draft);
        if (combined === "invalid") {
          foundErrors.push({
            fieldId: `${domKey(q)}-day`,
            questionId: q.id,
            message: `${q.label}: ${t("declare.err.dateNotReal")}`,
          });
        } else if (typeof combined === "string" && q.field === "birthDate" && combined > todayDate) {
          foundErrors.push({
            fieldId: `${domKey(q)}-year`,
            questionId: q.id,
            message: `${q.label}: ${t("declare.err.dobFuture")}`,
          });
        } else {
          nextDossier = setDossierDateValue(nextDossier, q.field, combined);
        }
      } else if (q.kind === "gpa") {
        if (gpaDraft.dontKnow) {
          nextDossier.degree = { ...(nextDossier.degree ?? {}), gpa: null };
        } else if (gpaDraft.value.trim() !== "") {
          const parsed = parseDecimal(gpaDraft.value.trim());
          if (!parsed.ok) {
            foundErrors.push({
              fieldId: `${domKey(q)}-value`,
              questionId: q.id,
              message: `${q.label}: ${t("declare.err.notNumber")}`,
            });
          } else {
            const max = gpaScaleMax(gpaDraft.scale);
            const numeric = Number(gpaDraft.value.trim().replace(",", "."));
            if (numeric < 0 || (max !== null && numeric > Number(max))) {
              foundErrors.push({
                fieldId: `${domKey(q)}-value`,
                questionId: q.id,
                message: `${q.label}: ${t("declare.err.gpaRange", { max: max ?? "", scale: gpaDraft.scale })}`,
              });
            } else {
              nextDossier.degree = {
                ...(nextDossier.degree ?? {}),
                gpa: { value: gpaDraft.value.trim(), scale: gpaDraft.scale },
              };
            }
          }
        }
      } else if (q.kind === "tests" && !testsDontKnow) {
        const cleanedTests: DossierTest[] = [];
        for (let i = 0; i < nextDossier.tests.length; i++) {
          const item = nextDossier.tests[i];
          const scoreTrim = item.score.trim();
          const takenTrim = (item.takenOn ?? "").trim();
          const issuedTrim = (item.issuedOn ?? "").trim();
          if (!scoreTrim && !takenTrim && !issuedTrim) {
            continue;
          }
          if (!scoreTrim) {
            foundErrors.push({
              fieldId: `test-score-${i}`,
              questionId: q.id,
              message: `Language test ${i + 1} score: ${t("declare.err.empty")}`,
            });
          }
          if (takenTrim) {
            if (!isValidIsoDate(takenTrim)) {
              foundErrors.push({
                fieldId: `test-taken-${i}`,
                questionId: q.id,
                message: `Language test ${i + 1} date taken: ${t("declare.err.dateNotReal")}`,
              });
            } else if (takenTrim > todayDate) {
              foundErrors.push({
                fieldId: `test-taken-${i}`,
                questionId: q.id,
                message: `Language test ${i + 1} date taken: ${t("declare.err.testFuture")}`,
              });
            }
          }
          if (issuedTrim && !isValidIsoDate(issuedTrim)) {
            foundErrors.push({
              fieldId: `test-issued-${i}`,
              questionId: q.id,
              message: `Language test ${i + 1} issue date: ${t("declare.err.dateNotReal")}`,
            });
          }
          cleanedTests.push({
            ...item,
            score: scoreTrim || "0",
            takenOn: takenTrim || null,
            issuedOn: issuedTrim || null,
            lowestBand: item.lowestBand?.trim() ? item.lowestBand.trim() : null,
          });
        }
        nextDossier.tests = cleanedTests;
      } else if (q.kind === "work" && !workDontKnow) {
        const cleanedWork: DossierWorkPeriod[] = [];
        for (let i = 0; i < nextDossier.work.length; i++) {
          const w = nextDossier.work[i];
          if (!w.start.trim() && !w.end.trim()) continue;
          if (!isValidIsoDate(w.start.trim())) {
            foundErrors.push({
              fieldId: `work-start-${i}`,
              questionId: q.id,
              message: `Work period ${i + 1} start date: ${t("declare.err.dateNotReal")}`,
            });
          }
          if (!isValidIsoDate(w.end.trim())) {
            foundErrors.push({
              fieldId: `work-end-${i}`,
              questionId: q.id,
              message: `Work period ${i + 1} end date: ${t("declare.err.dateNotReal")}`,
            });
          }
          cleanedWork.push(w);
        }
        nextDossier.work = cleanedWork;
      }
    }

    if (foundErrors.length > 0) {
      setErrors(foundErrors);
      window.requestAnimationFrame(() => {
        const firstEl = document.getElementById(foundErrors[0].fieldId);
        if (firstEl) {
          firstEl.focus();
        } else {
          errorSummaryRef.current?.focus();
        }
      });
      return;
    }

    setErrors([]);
    onSubmitCheck(nextDossier);
  }

  if (rules.length === 0) {
    return (
      <section aria-labelledby="declare-heading" data-testid="declaration-slip">
        <div className="hall-page-header">
          <h1 id="declare-heading" ref={headingRef} tabIndex={-1} className="hall-page-title">
            {`${t("declare.title")}: ${scheme.shortName}`}
          </h1>
        </div>
        <div className="empty-card">
          <h2 className="empty-card__title">{t("stamp.listingOnly")}</h2>
          <p className="empty-card__body">
            This stamp is a listing-only entry and has no encoded rules to check yet. Visit the official site to confirm current requirements.
          </p>
          <div className="empty-card__actions">
            {scheme.officialUrl ? (
              <a
                href={scheme.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--primary"
              >
                Open official page (opens in a new tab)
              </a>
            ) : null}
            <button type="button" className="btn btn--secondary" onClick={onBackToDrawer}>
              {t("cta.openStampDrawer")}
            </button>
          </div>
        </div>
      </section>
    );
  }

  const refDatesList = [
    cycle?.referenceDates.ageOn ? `Age on ${cycle.referenceDates.ageOn}` : null,
    cycle?.referenceDates.testValidAnchor
      ? `Test validity anchor ${cycle.referenceDates.testValidAnchor}`
      : null,
    cycle?.referenceDates.degreeCutoffDate
      ? `Degree cutoff ${cycle.referenceDates.degreeCutoffDate}`
      : null,
  ].filter(Boolean);

  return (
    <section aria-labelledby="declare-heading" data-testid="declaration-slip">
      <div className="hall-page-header">
        <div>
          <h1 id="declare-heading" ref={headingRef} tabIndex={-1} className="hall-page-title">
            {`${t("declare.title")}: ${scheme.shortName}`}
          </h1>
          <p className="hall-page-subtitle">
            {`Showing only the ${questions.length} ${questions.length === 1 ? "question" : "questions"} that ${scheme.shortName} rules actually read. Every question allows "${t("declare.dontKnow")}" and saves on this device.`}
          </p>
        </div>
        <div className="hall-page-actions">
          <button type="button" className="btn btn--secondary" onClick={onBackToDrawer}>
            {t("cta.openStampDrawer")}
          </button>
        </div>
      </div>

      <form className="slip-card" onSubmit={handleSubmit} noValidate>
        {errors.length > 0 ? (
          <div
            ref={errorSummaryRef}
            tabIndex={-1}
            role="alert"
            className="slip-error-summary"
            data-testid="slip-error-summary"
          >
            <h2 className="slip-error-summary__title">{t("declare.errorSummary")}</h2>
            <ul className="slip-error-summary__list">
              {errors.map((err) => (
                <li key={`${err.fieldId}-${err.message}`}>
                  <a href={`#${err.fieldId}`} className="slip-error-summary__link">
                    {err.message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {groupedSections.map((group) => (
          <div key={group.section} className="slip-section">
            <h2 className="slip-section__title">{SECTION_HEADINGS[group.section]}</h2>

            {group.items.map(({ q, index }) => {
              const qError = errorByQuestion.get(q.id);
              const qClasses = qError ? "slip-question slip-question--error" : "slip-question";

              return (
                <fieldset key={q.id} className={qClasses} data-testid={`question-${domKey(q)}`}>
                  <legend className="slip-question__legend">
                    <span className="slip-question__progress">
                      {t("declare.progress", { current: index + 1, total: questions.length })}
                    </span>
                    <span>{q.label}</span>
                  </legend>

                  {qError ? (
                    <p className="slip-question__error" id={`${domKey(q)}-error`}>
                      {qError.message}
                    </p>
                  ) : null}

                  {/* SELECT question */}
                  {q.kind === "select" ? (() => {
                    const currentVal = getDossierSelectValue(dossier, q.field);
                    const opts = q.options ?? [];
                    const useSelectControl = opts.length > 4;

                    if (useSelectControl) {
                      return (
                        <div>
                          <div className="slip-field">
                            <label htmlFor={domKey(q)} className="slip-label">
                              Choose option
                            </label>
                            <select
                              id={domKey(q)}
                              className="slip-select"
                              value={currentVal === null ? "__dont_know__" : (currentVal ?? "")}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === "__dont_know__") {
                                  onUpdateDossier(setDossierSelectValue(dossier, q.field, null));
                                } else if (val === "") {
                                  onUpdateDossier(setDossierSelectValue(dossier, q.field, null));
                                } else {
                                  onUpdateDossier(setDossierSelectValue(dossier, q.field, val));
                                }
                              }}
                            >
                              <option value="">Select an option</option>
                              {opts.map((opt) => (
                                <option key={opt} value={opt}>
                                  {SELECT_OPTION_LABELS[opt] ?? opt}
                                </option>
                              ))}
                              <option value="__dont_know__">{t("declare.dontKnow")}</option>
                            </select>
                          </div>
                          <div className="slip-dont-know-row">
                            <label className="slip-choice">
                              <input
                                type="checkbox"
                                checked={currentVal === null}
                                onChange={(e) =>
                                  onUpdateDossier(
                                    setDossierSelectValue(
                                      dossier,
                                      q.field,
                                      e.target.checked ? null : (opts[0] ?? null),
                                    ),
                                  )
                                }
                              />
                              <span>{t("declare.dontKnow")}</span>
                            </label>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div className="slip-radio-row" role="radiogroup" aria-label={q.label}>
                        {opts.map((opt) => (
                          <label key={opt} className="slip-choice">
                            <input
                              type="radio"
                              name={q.id}
                              checked={currentVal === opt}
                              onChange={() =>
                                onUpdateDossier(setDossierSelectValue(dossier, q.field, opt))
                              }
                            />
                            <span>{SELECT_OPTION_LABELS[opt] ?? opt}</span>
                          </label>
                        ))}
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={currentVal === null}
                            onChange={() =>
                              onUpdateDossier(setDossierSelectValue(dossier, q.field, null))
                            }
                          />
                          <span>{t("declare.dontKnow")}</span>
                        </label>
                      </div>
                    );
                  })() : null}

                  {/* DATE question (Day / Month / Year numeric inputs, no calendar widget) */}
                  {q.kind === "date" ? (() => {
                    const draft =
                      dateDrafts[q.field] ?? splitIsoDate(getDossierDateValue(dossier, q.field));
                    const isBirth = q.field === "birthDate";
                    const combined = combineDateParts(draft);
                    const derivedAge =
                      isBirth &&
                      typeof combined === "string" &&
                      cycle?.referenceDates.ageOn
                        ? ageOnDate(combined, cycle.referenceDates.ageOn)
                        : null;

                    return (
                      <div>
                        <div className="slip-field-row">
                          <div className="slip-field">
                            <label htmlFor={`${domKey(q)}-day`} className="slip-label">
                              Day
                            </label>
                            <input
                              id={`${domKey(q)}-day`}
                              type="text"
                              inputMode="numeric"
                              autoComplete={isBirth ? "bday-day" : undefined}
                              className="slip-input slip-input--day"
                              placeholder="10"
                              disabled={draft.dontKnow}
                              value={draft.day}
                              onChange={(e) =>
                                handleDatePartChange(q.field, {
                                  day: e.target.value,
                                  dontKnow: false,
                                })
                              }
                            />
                          </div>

                          <div className="slip-field">
                            <label htmlFor={`${domKey(q)}-month`} className="slip-label">
                              Month
                            </label>
                            <input
                              id={`${domKey(q)}-month`}
                              type="text"
                              inputMode="numeric"
                              autoComplete={isBirth ? "bday-month" : undefined}
                              className="slip-input slip-input--month"
                              placeholder="04"
                              disabled={draft.dontKnow}
                              value={draft.month}
                              onChange={(e) =>
                                handleDatePartChange(q.field, {
                                  month: e.target.value,
                                  dontKnow: false,
                                })
                              }
                            />
                          </div>

                          <div className="slip-field">
                            <label htmlFor={`${domKey(q)}-year`} className="slip-label">
                              Year
                            </label>
                            <input
                              id={`${domKey(q)}-year`}
                              type="text"
                              inputMode="numeric"
                              autoComplete={isBirth ? "bday-year" : undefined}
                              className="slip-input slip-input--year"
                              placeholder="1996"
                              disabled={draft.dontKnow}
                              value={draft.year}
                              onChange={(e) =>
                                handleDatePartChange(q.field, {
                                  year: e.target.value,
                                  dontKnow: false,
                                })
                              }
                            />
                          </div>
                        </div>

                        {derivedAge !== null && !Number.isNaN(derivedAge) && cycle?.referenceDates.ageOn ? (
                          <p className="slip-question__hint" data-testid="derived-age-preview">
                            {t("declare.agePreview", {
                              date: cycle.referenceDates.ageOn,
                              age: derivedAge,
                            })}
                          </p>
                        ) : null}

                        <div className="slip-dont-know-row">
                          <label className="slip-choice">
                            <input
                              type="checkbox"
                              checked={draft.dontKnow}
                              onChange={(e) =>
                                handleDatePartChange(q.field, {
                                  dontKnow: e.target.checked,
                                  ...(e.target.checked ? { day: "", month: "", year: "" } : {}),
                                })
                              }
                            />
                            <span>{t("declare.dontKnow")}</span>
                          </label>
                        </div>
                      </div>
                    );
                  })() : null}

                  {/* GPA question */}
                  {q.kind === "gpa" ? (
                    <div>
                      <div className="slip-field-row">
                        <div className="slip-field slip-field--wide">
                          <label htmlFor={`${domKey(q)}-value`} className="slip-label">
                            GPA number (accepts . or ,)
                          </label>
                          <input
                            id={`${domKey(q)}-value`}
                            type="text"
                            inputMode="decimal"
                            className="slip-input"
                            placeholder="3.45"
                            disabled={gpaDraft.dontKnow}
                            value={gpaDraft.value}
                            onChange={(e) =>
                              handleGpaDraftChange({ value: e.target.value, dontKnow: false })
                            }
                          />
                        </div>

                        <div className="slip-field">
                          <label htmlFor={`${domKey(q)}-scale`} className="slip-label">
                            Scale
                          </label>
                          <select
                            id={`${domKey(q)}-scale`}
                            className="slip-select"
                            disabled={gpaDraft.dontKnow}
                            value={gpaDraft.scale}
                            onChange={(e) =>
                              handleGpaDraftChange({
                                scale: e.target.value as (typeof GPA_SCALES)[number],
                              })
                            }
                          >
                            {GPA_SCALES.map((sc) => (
                              <option key={sc} value={sc}>
                                {sc}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="slip-dont-know-row">
                        <label className="slip-choice">
                          <input
                            type="checkbox"
                            checked={gpaDraft.dontKnow}
                            onChange={(e) =>
                              handleGpaDraftChange({
                                dontKnow: e.target.checked,
                                ...(e.target.checked ? { value: "" } : {}),
                              })
                            }
                          />
                          <span>{t("declare.dontKnow")}</span>
                        </label>
                      </div>
                    </div>
                  ) : null}

                  {/* TESTS repeatable group */}
                  {q.kind === "tests" ? (
                    <div>
                      {!testsDontKnow ? (
                        <>
                          {dossier.tests.map((testEntry, tIdx) => {
                            const def =
                              TEST_DEFINITIONS.find((d) => d.code === testEntry.test) ??
                              TEST_DEFINITIONS[0];

                            return (
                              <div key={tIdx} className="slip-repeatable-item">
                                <div className="slip-field-row">
                                  <div className="slip-field slip-field--wide">
                                    <label htmlFor={`test-name-${tIdx}`} className="slip-label">
                                      Test name
                                    </label>
                                    <select
                                      id={`test-name-${tIdx}`}
                                      className="slip-select"
                                      value={testEntry.test}
                                      onChange={(e) => {
                                        const nextDef =
                                          TEST_DEFINITIONS.find((d) => d.code === e.target.value) ??
                                          TEST_DEFINITIONS[0];
                                        updateTestEntry(tIdx, {
                                          test: nextDef.code,
                                          scale: nextDef.scales[0],
                                        });
                                      }}
                                    >
                                      {TEST_DEFINITIONS.map((d) => (
                                        <option key={d.code} value={d.code}>
                                          {d.label}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="slip-field">
                                    <label htmlFor={`test-scale-${tIdx}`} className="slip-label">
                                      Scale
                                    </label>
                                    <select
                                      id={`test-scale-${tIdx}`}
                                      className="slip-select"
                                      value={testEntry.scale ?? def.scales[0]}
                                      onChange={(e) =>
                                        updateTestEntry(tIdx, { scale: e.target.value })
                                      }
                                    >
                                      {def.scales.map((sc) => (
                                        <option key={sc} value={sc}>
                                          {sc}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="slip-field">
                                    <label htmlFor={`test-score-${tIdx}`} className="slip-label">
                                      Overall score
                                    </label>
                                    {def.ordinalValues ? (
                                      <select
                                        id={`test-score-${tIdx}`}
                                        className="slip-select"
                                        value={testEntry.score}
                                        onChange={(e) =>
                                          updateTestEntry(tIdx, { score: e.target.value })
                                        }
                                      >
                                        <option value="">Select level</option>
                                        {def.ordinalValues.map((lvl) => (
                                          <option key={lvl} value={lvl}>
                                            {lvl}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <input
                                        id={`test-score-${tIdx}`}
                                        type="text"
                                        inputMode="decimal"
                                        className="slip-input"
                                        placeholder="6.5"
                                        value={testEntry.score}
                                        onChange={(e) =>
                                          updateTestEntry(tIdx, { score: e.target.value })
                                        }
                                      />
                                    )}
                                  </div>

                                  <div className="slip-field">
                                    <label htmlFor={`test-band-${tIdx}`} className="slip-label">
                                      Lowest band (optional)
                                    </label>
                                    <input
                                      id={`test-band-${tIdx}`}
                                      type="text"
                                      inputMode="decimal"
                                      className="slip-input"
                                      placeholder="6.0"
                                      value={testEntry.lowestBand ?? ""}
                                      onChange={(e) =>
                                        updateTestEntry(tIdx, { lowestBand: e.target.value })
                                      }
                                    />
                                  </div>
                                </div>

                                <div className="slip-field-row">
                                  <div className="slip-field slip-field--wide">
                                    <label htmlFor={`test-taken-${tIdx}`} className="slip-label">
                                      Date taken (YYYY-MM-DD)
                                    </label>
                                    <input
                                      id={`test-taken-${tIdx}`}
                                      type="text"
                                      className="slip-input"
                                      placeholder="2025-05-01"
                                      value={testEntry.takenOn ?? ""}
                                      onChange={(e) =>
                                        updateTestEntry(tIdx, { takenOn: e.target.value })
                                      }
                                    />
                                  </div>

                                  <div className="slip-field slip-field--wide">
                                    <label htmlFor={`test-issued-${tIdx}`} className="slip-label">
                                      Certificate issue date (optional, YYYY-MM-DD)
                                    </label>
                                    <input
                                      id={`test-issued-${tIdx}`}
                                      type="text"
                                      className="slip-input"
                                      placeholder="2025-05-14"
                                      value={testEntry.issuedOn ?? ""}
                                      onChange={(e) =>
                                        updateTestEntry(tIdx, { issuedOn: e.target.value })
                                      }
                                    />
                                  </div>

                                  <button
                                    type="button"
                                    className="btn btn--ghost"
                                    onClick={() => removeTestEntry(tIdx)}
                                  >
                                    Remove test
                                  </button>
                                </div>
                              </div>
                            );
                          })}

                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={addTestEntry}
                            data-testid="add-test-btn"
                          >
                            Add language test
                          </button>
                        </>
                      ) : null}

                      <div className="slip-dont-know-row">
                        <label className="slip-choice">
                          <input
                            type="checkbox"
                            checked={testsDontKnow}
                            onChange={(e) => {
                              setTestsDontKnow(e.target.checked);
                              if (e.target.checked) {
                                onUpdateDossier({ ...dossier, tests: [] });
                              }
                            }}
                          />
                          <span>{`${t("declare.dontKnow")} (leave language tests unknown)`}</span>
                        </label>
                      </div>
                    </div>
                  ) : null}

                  {/* WORK repeatable group */}
                  {q.kind === "work" ? (
                    <div>
                      {!workDontKnow ? (
                        <>
                          {dossier.work.map((wEntry, wIdx) => (
                            <div key={wIdx} className="slip-repeatable-item">
                              <div className="slip-field-row">
                                <div className="slip-field">
                                  <label htmlFor={`work-start-${wIdx}`} className="slip-label">
                                    Start (YYYY-MM-DD)
                                  </label>
                                  <input
                                    id={`work-start-${wIdx}`}
                                    type="text"
                                    className="slip-input"
                                    placeholder="2022-10-03"
                                    value={wEntry.start}
                                    onChange={(e) =>
                                      updateWorkEntry(wIdx, { start: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="slip-field">
                                  <label htmlFor={`work-end-${wIdx}`} className="slip-label">
                                    End (YYYY-MM-DD)
                                  </label>
                                  <input
                                    id={`work-end-${wIdx}`}
                                    type="text"
                                    className="slip-input"
                                    placeholder="2023-10-01"
                                    value={wEntry.end}
                                    onChange={(e) =>
                                      updateWorkEntry(wIdx, { end: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="slip-field">
                                  <label htmlFor={`work-hours-${wIdx}`} className="slip-label">
                                    Hours / week
                                  </label>
                                  <input
                                    id={`work-hours-${wIdx}`}
                                    type="number"
                                    min={1}
                                    max={80}
                                    className="slip-input"
                                    value={wEntry.hoursPerWeek}
                                    onChange={(e) =>
                                      updateWorkEntry(wIdx, {
                                        hoursPerWeek: Number(e.target.value) || 0,
                                      })
                                    }
                                  />
                                </div>
                                <div className="slip-field">
                                  <label htmlFor={`work-type-${wIdx}`} className="slip-label">
                                    Type
                                  </label>
                                  <select
                                    id={`work-type-${wIdx}`}
                                    className="slip-select"
                                    value={wEntry.type}
                                    onChange={(e) =>
                                      updateWorkEntry(wIdx, {
                                        type: e.target.value as DossierWorkPeriod["type"],
                                      })
                                    }
                                  >
                                    {(
                                      Object.keys(WORK_TYPE_LABELS) as Array<
                                        keyof typeof WORK_TYPE_LABELS
                                      >
                                    ).map((wk) => (
                                      <option key={wk} value={wk}>
                                        {WORK_TYPE_LABELS[wk]}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <button
                                  type="button"
                                  className="btn btn--ghost"
                                  onClick={() => removeWorkEntry(wIdx)}
                                >
                                  Remove period
                                </button>
                              </div>
                            </div>
                          ))}

                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={addWorkEntry}
                          >
                            Add work period
                          </button>
                        </>
                      ) : null}

                      <div className="slip-dont-know-row">
                        <label className="slip-choice">
                          <input
                            type="checkbox"
                            checked={workDontKnow}
                            onChange={(e) => {
                              setWorkDontKnow(e.target.checked);
                              if (e.target.checked) {
                                onUpdateDossier({ ...dossier, work: [] });
                              }
                            }}
                          />
                          <span>{`${t("declare.dontKnow")} (leave work experience unknown)`}</span>
                        </label>
                      </div>
                    </div>
                  ) : null}

                  {/* YES/NO FLAG (must_not & LoA waiver) */}
                  {q.kind === "yes_no_flag" ? (() => {
                    const flagKey = q.field.replace(/^flags\./, "");
                    const val = dossier.flags?.[flagKey];
                    return (
                      <div className="slip-radio-row" role="radiogroup" aria-label={q.label}>
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === true}
                            onChange={() =>
                              onUpdateDossier({
                                ...dossier,
                                flags: { ...dossier.flags, [flagKey]: true },
                              })
                            }
                          />
                          <span>Yes</span>
                        </label>
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === false}
                            onChange={() =>
                              onUpdateDossier({
                                ...dossier,
                                flags: { ...dossier.flags, [flagKey]: false },
                              })
                            }
                          />
                          <span>No</span>
                        </label>
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === null}
                            onChange={() =>
                              onUpdateDossier({
                                ...dossier,
                                flags: { ...dossier.flags, [flagKey]: null },
                              })
                            }
                          />
                          <span>{t("declare.dontKnow")}</span>
                        </label>
                      </div>
                    );
                  })() : null}

                  {/* DOCUMENTS checklist */}
                  {q.kind === "documents" && q.documentItems ? (
                    <div>
                      {q.documentItems.map((doc) => {
                        const val = dossier.documentsReady?.[doc.key];
                        const groupName = `${q.id}-${doc.key}`;
                        return (
                          <div key={doc.key} className="slip-doc-row">
                            <span className="slip-doc-row__label">{doc.label}</span>
                            <div
                              className="slip-radio-row"
                              role="radiogroup"
                              aria-label={doc.label}
                            >
                              <label className="slip-choice">
                                <input
                                  type="radio"
                                  name={groupName}
                                  checked={val === true}
                                  onChange={() =>
                                    onUpdateDossier({
                                      ...dossier,
                                      documentsReady: {
                                        ...dossier.documentsReady,
                                        [doc.key]: true,
                                      },
                                    })
                                  }
                                />
                                <span>Ready</span>
                              </label>
                              <label className="slip-choice">
                                <input
                                  type="radio"
                                  name={groupName}
                                  checked={val === false}
                                  onChange={() =>
                                    onUpdateDossier({
                                      ...dossier,
                                      documentsReady: {
                                        ...dossier.documentsReady,
                                        [doc.key]: false,
                                      },
                                    })
                                  }
                                />
                                <span>Not ready</span>
                              </label>
                              <label className="slip-choice">
                                <input
                                  type="radio"
                                  name={groupName}
                                  checked={val === null}
                                  onChange={() =>
                                    onUpdateDossier({
                                      ...dossier,
                                      documentsReady: {
                                        ...dossier.documentsReady,
                                        [doc.key]: null,
                                      },
                                    })
                                  }
                                />
                                <span>{t("declare.dontKnow")}</span>
                              </label>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : null}

                  {/* COMMITMENT */}
                  {q.kind === "commitment" ? (() => {
                    const commitKey = q.field.replace(/^commitments\./, "");
                    const val = dossier.commitments?.[commitKey];
                    return (
                      <div className="slip-radio-row" role="radiogroup" aria-label={q.label}>
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === true}
                            onChange={() =>
                              onUpdateDossier({
                                ...dossier,
                                commitments: { ...dossier.commitments, [commitKey]: true },
                              })
                            }
                          />
                          <span>Yes, I accept</span>
                        </label>
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === false}
                            onChange={() =>
                              onUpdateDossier({
                                ...dossier,
                                commitments: { ...dossier.commitments, [commitKey]: false },
                              })
                            }
                          />
                          <span>No</span>
                        </label>
                        <label className="slip-choice">
                          <input
                            type="radio"
                            name={q.id}
                            checked={val === null}
                            onChange={() =>
                              onUpdateDossier({
                                ...dossier,
                                commitments: { ...dossier.commitments, [commitKey]: null },
                              })
                            }
                          />
                          <span>{t("declare.dontKnow")}</span>
                        </label>
                      </div>
                    );
                  })() : null}
                </fieldset>
              );
            })}
          </div>
        ))}

        {/* Check your answers summary block */}
        <div className="slip-review-box">
          <h2 className="slip-review-box__title">{t("declare.checkAnswers")}</h2>
          {refDatesList.length > 0 ? (
            <p className="slip-question__hint">
              {`Checking against reference dates: ${refDatesList.join(" · ")}`}
            </p>
          ) : null}
          <dl className="slip-review-list">
            {questions.map((q) => {
              let summaryVal = "Not answered yet";
              if (q.kind === "select") {
                const v = getDossierSelectValue(dossier, q.field);
                summaryVal =
                  v === null
                    ? t("declare.answeredDontKnow")
                    : v
                      ? (SELECT_OPTION_LABELS[v] ?? v)
                      : "Not answered yet";
              } else if (q.kind === "date") {
                const draft =
                  dateDrafts[q.field] ?? splitIsoDate(getDossierDateValue(dossier, q.field));
                const combined = combineDateParts(draft);
                summaryVal =
                  combined === null
                    ? t("declare.answeredDontKnow")
                    : typeof combined === "string" && combined !== "invalid"
                      ? combined
                      : combined === "invalid"
                        ? "Incomplete or invalid date"
                        : "Not answered yet";
              } else if (q.kind === "gpa") {
                summaryVal = gpaDraft.dontKnow
                  ? t("declare.answeredDontKnow")
                  : gpaDraft.value.trim()
                    ? `${gpaDraft.value.trim()} (${gpaDraft.scale} scale)`
                    : "Not answered yet";
              } else if (q.kind === "tests") {
                summaryVal = testsDontKnow
                  ? t("declare.answeredDontKnow")
                  : dossier.tests.length > 0
                    ? dossier.tests.map((item) => `${item.test} ${item.score}`).join(", ")
                    : "None entered";
              } else if (q.kind === "work") {
                summaryVal = workDontKnow
                  ? t("declare.answeredDontKnow")
                  : dossier.work.length > 0
                    ? `${dossier.work.length} period(s) entered`
                    : "None entered";
              } else if (q.kind === "yes_no_flag") {
                const flagKey = q.field.replace(/^flags\./, "");
                const v = dossier.flags?.[flagKey];
                summaryVal =
                  v === true
                    ? "Yes"
                    : v === false
                      ? "No"
                      : v === null
                        ? t("declare.answeredDontKnow")
                        : "Not answered yet";
              } else if (q.kind === "documents" && q.documentItems) {
                const readyCount = q.documentItems.filter(
                  (d) => dossier.documentsReady?.[d.key] === true,
                ).length;
                summaryVal = `${readyCount} of ${q.documentItems.length} marked ready`;
              } else if (q.kind === "commitment") {
                const commitKey = q.field.replace(/^commitments\./, "");
                const v = dossier.commitments?.[commitKey];
                summaryVal =
                  v === true
                    ? "Yes, accepted"
                    : v === false
                      ? "No"
                      : v === null
                        ? t("declare.answeredDontKnow")
                        : "Not answered yet";
              }

              return (
                <div key={q.id} className="slip-review-row">
                  <dt>{q.label}</dt>
                  <dd>{summaryVal}</dd>
                </div>
              );
            })}
          </dl>
        </div>

        <div className="slip-submit-bar">
          <button
            type="submit"
            className="btn btn--primary"
            data-testid="send-to-inspector-btn"
          >
            {t("verdict.sendToInspector")}
          </button>
          <p className="slip-question__hint">
            Runs purely on this device via the deterministic rules engine.
          </p>
        </div>
      </form>
    </section>
  );
}
