"use client";

import { useState } from "react";
import type { Dossier } from "@/lib/data";
import { t } from "@/lib/i18n";
import { ThemedSelect } from "@/components/v2/ThemedSelect";
import { SELECT_OPTION_LABELS } from "./hall-helpers";

export interface DossierDrawerProps {
  open: boolean;
  dossier: Dossier;
  outOfDateCount: number;
  savedOn?: string;
  onUpdateDossier: (next: Dossier) => void;
  onLoadDemoD1: () => void;
  onLoadDemoD2: () => void;
  onClearDossier: () => void;
  onClose: () => void;
}

const GPA_SCALES = ["4.0", "5.0", "10", "100", "other"] as const;

/**
 * Dossier Drawer (Step 3, desain.md §4.1 & §6.2 S3):
 * Inspects and edits the synthetic student dossier from any Hall screen.
 * Any edit persists to localStorage and immediately marks affected saved checks "Out of date".
 */
export function DossierDrawer({
  open,
  dossier,
  outOfDateCount,
  savedOn,
  onUpdateDossier,
  onLoadDemoD1,
  onLoadDemoD2,
  onClearDossier,
  onClose,
}: DossierDrawerProps) {
  const [editing, setEditing] = useState(false);

  if (!open) return null;

  const gpaText = dossier.degree?.gpa
    ? `${dossier.degree.gpa.value} / ${dossier.degree.gpa.scale}`
    : dossier.degree?.gpa === null
      ? t("declare.dontKnow")
      : "Not set";

  const testsText =
    dossier.tests.length > 0
      ? dossier.tests.map((item) => `${item.test} ${item.score}`).join(", ")
      : "None entered";

  function handleBirthDateChange(value: string) {
    onUpdateDossier({
      ...dossier,
      birthDate: value.trim() === "" ? null : value.trim(),
    });
  }

  function handleCitizenshipChange(value: string) {
    onUpdateDossier({
      ...dossier,
      citizenship: value === "unknown" ? null : value,
    });
  }

  function handleLevelChange(value: string) {
    const nextPlan = { ...(dossier.plan ?? {}) };
    nextPlan.level = value === "unknown" ? null : (value as "S2" | "S3");
    onUpdateDossier({ ...dossier, plan: nextPlan });
  }

  function handleStudyLocationChange(value: string) {
    const nextPlan = { ...(dossier.plan ?? {}) };
    nextPlan.studyLocation = value === "unknown" ? null : (value as "domestic" | "overseas");
    onUpdateDossier({ ...dossier, plan: nextPlan });
  }

  function handleGpaChange(value: string, scale: (typeof GPA_SCALES)[number]) {
    const nextDegree = { ...(dossier.degree ?? {}) };
    if (value.trim() === "") {
      nextDegree.gpa = null;
    } else {
      nextDegree.gpa = { value: value.trim(), scale };
    }
    onUpdateDossier({ ...dossier, degree: nextDegree });
  }

  function handleLoaChange(value: string) {
    const nextFlags = { ...dossier.flags };
    if (value === "yes") nextFlags.hasUnconditionalLoA = true;
    else if (value === "no") nextFlags.hasUnconditionalLoA = false;
    else nextFlags.hasUnconditionalLoA = null;
    onUpdateDossier({ ...dossier, flags: nextFlags });
  }

  return (
    <aside
      id="dossier-drawer"
      className="dossier-drawer"
      aria-labelledby="dossier-drawer-heading"
      data-testid="dossier-drawer"
    >
      <div className="dossier-drawer__header">
        <h2 id="dossier-drawer-heading" className="dossier-drawer__title">
          Dossier drawer
        </h2>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={onClose}
          aria-label="Close Dossier drawer"
        >
          {t("cta.close")}
        </button>
      </div>

      <p className="dossier-drawer__tag">
        <strong>{dossier.label}</strong>
        {savedOn ? <span>{` · ${t("privacy.savedOn", { date: savedOn })}`}</span> : null}
      </p>

      {outOfDateCount > 0 ? (
        <p className="slip-question__error" role="status">
          {`${t("banner.outOfDate")}: ${outOfDateCount} saved ${outOfDateCount === 1 ? "check needs" : "checks need"} re-checking with your current dossier.`}
        </p>
      ) : null}

      {!editing ? (
        <dl className="dossier-drawer__summary-list">
          <div className="dossier-drawer__summary-row">
            <dt>Date of birth</dt>
            <dd>
              {dossier.birthDate
                ? dossier.birthDate
                : dossier.birthDate === null
                  ? t("declare.dontKnow")
                  : "Not set"}
            </dd>
          </div>
          <div className="dossier-drawer__summary-row">
            <dt>Citizenship</dt>
            <dd>
              {dossier.citizenship
                ? (SELECT_OPTION_LABELS[dossier.citizenship] ?? dossier.citizenship)
                : dossier.citizenship === null
                  ? t("declare.dontKnow")
                  : "Not set"}
            </dd>
          </div>
          <div className="dossier-drawer__summary-row">
            <dt>Target level</dt>
            <dd>
              {dossier.plan?.level
                ? (SELECT_OPTION_LABELS[dossier.plan.level] ?? dossier.plan.level)
                : "Not set"}
            </dd>
          </div>
          <div className="dossier-drawer__summary-row">
            <dt>Study location</dt>
            <dd>
              {dossier.plan?.studyLocation
                ? (SELECT_OPTION_LABELS[dossier.plan.studyLocation] ?? dossier.plan.studyLocation)
                : "Not set"}
            </dd>
          </div>
          <div className="dossier-drawer__summary-row">
            <dt>GPA</dt>
            <dd>{gpaText}</dd>
          </div>
          <div className="dossier-drawer__summary-row">
            <dt>Tests</dt>
            <dd>{testsText}</dd>
          </div>
          <div className="dossier-drawer__summary-row">
            <dt>Work periods</dt>
            <dd>{String(dossier.work.length)}</dd>
          </div>
        </dl>
      ) : (
        <div className="dossier-drawer__fields">
          <div className="slip-field">
            <label htmlFor="drawer-dob" className="slip-label">
              Date of birth (YYYY-MM-DD)
            </label>
            <input
              id="drawer-dob"
              type="text"
              className="slip-input"
              placeholder="1996-04-10"
              value={dossier.birthDate ?? ""}
              onChange={(e) => handleBirthDateChange(e.target.value)}
            />
          </div>

          <div className="slip-field">
            <label htmlFor="drawer-citizenship" className="slip-label">
              Citizenship
            </label>
            <ThemedSelect
              id="drawer-citizenship"
              variant="field"
              ariaLabel="Citizenship"
              value={dossier.citizenship ?? "unknown"}
              onChange={handleCitizenshipChange}
              options={[
                { value: "unknown", label: t("declare.dontKnow") },
                { value: "ID", label: "Indonesia (WNI)" },
                { value: "OTHER", label: "Other country" },
              ]}
            />
          </div>

          <div className="slip-field">
            <label htmlFor="drawer-level" className="slip-label">
              Target degree level
            </label>
            <ThemedSelect
              id="drawer-level"
              variant="field"
              ariaLabel="Target degree level"
              value={dossier.plan?.level ?? "unknown"}
              onChange={handleLevelChange}
              options={[
                { value: "unknown", label: t("declare.dontKnow") },
                { value: "S2", label: "S2 / Master's" },
                { value: "S3", label: "S3 / Doctoral (PhD)" },
              ]}
            />
          </div>

          <div className="slip-field">
            <label htmlFor="drawer-location" className="slip-label">
              Study location
            </label>
            <ThemedSelect
              id="drawer-location"
              variant="field"
              ariaLabel="Study location"
              value={dossier.plan?.studyLocation ?? "unknown"}
              onChange={handleStudyLocationChange}
              options={[
                { value: "unknown", label: t("declare.dontKnow") },
                { value: "domestic", label: "Domestic (Indonesia)" },
                { value: "overseas", label: "Overseas" },
              ]}
            />
          </div>

          <div className="slip-field-row">
            <div className="slip-field slip-field--wide">
              <label htmlFor="drawer-gpa" className="slip-label">
                GPA value
              </label>
              <input
                id="drawer-gpa"
                type="text"
                inputMode="decimal"
                className="slip-input"
                placeholder="3.45"
                value={dossier.degree?.gpa?.value ?? ""}
                onChange={(e) =>
                  handleGpaChange(e.target.value, dossier.degree?.gpa?.scale ?? "4.0")
                }
              />
            </div>

            <div className="slip-field">
              <label htmlFor="drawer-gpa-scale" className="slip-label">
                Scale
              </label>
              <ThemedSelect
                id="drawer-gpa-scale"
                variant="field"
                ariaLabel="Scale"
                value={dossier.degree?.gpa?.scale ?? "4.0"}
                onChange={(val) =>
                  handleGpaChange(
                    dossier.degree?.gpa?.value ?? "",
                    val as (typeof GPA_SCALES)[number],
                  )
                }
                options={GPA_SCALES.map((sc) => ({ value: sc, label: sc }))}
              />
            </div>
          </div>

          <div className="slip-field">
            <label htmlFor="drawer-loa" className="slip-label">
              Unconditional LoA
            </label>
            <ThemedSelect
              id="drawer-loa"
              variant="field"
              ariaLabel="Unconditional LoA"
              value={
                dossier.flags?.hasUnconditionalLoA === true
                  ? "yes"
                  : dossier.flags?.hasUnconditionalLoA === false
                    ? "no"
                    : "unknown"
              }
              onChange={handleLoaChange}
              options={[
                { value: "unknown", label: t("declare.dontKnow") },
                { value: "yes", label: "Yes" },
                { value: "no", label: "No" },
              ]}
            />
          </div>
        </div>
      )}

      <div className="dossier-drawer__actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setEditing((v) => !v)}
          data-testid="dossier-edit-toggle"
        >
          {editing ? "Done editing" : "Quick edit dossier"}
        </button>
        <button type="button" className="btn btn--secondary" onClick={onLoadDemoD1}>
          Demo D1
        </button>
        <button type="button" className="btn btn--secondary" onClick={onLoadDemoD2}>
          Demo D2
        </button>
        <button type="button" className="btn btn--ghost" onClick={onClearDossier}>
          Clear
        </button>
      </div>
    </aside>
  );
}
