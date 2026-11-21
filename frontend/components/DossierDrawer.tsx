"use client";

import { useState } from "react";
import type { Dossier } from "@/lib/data";
import { t } from "@/lib/i18n";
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
            <select
              id="drawer-citizenship"
              className="slip-select"
              value={dossier.citizenship ?? "unknown"}
              onChange={(e) => handleCitizenshipChange(e.target.value)}
            >
              <option value="unknown">{t("declare.dontKnow")}</option>
              <option value="ID">Indonesia (WNI)</option>
              <option value="OTHER">Other country</option>
            </select>
          </div>

          <div className="slip-field">
            <label htmlFor="drawer-level" className="slip-label">
              Target degree level
            </label>
            <select
              id="drawer-level"
              className="slip-select"
              value={dossier.plan?.level ?? "unknown"}
              onChange={(e) => handleLevelChange(e.target.value)}
            >
              <option value="unknown">{t("declare.dontKnow")}</option>
              <option value="S2">S2 / Master&apos;s</option>
              <option value="S3">S3 / Doctoral (PhD)</option>
            </select>
          </div>

          <div className="slip-field">
            <label htmlFor="drawer-location" className="slip-label">
              Study location
            </label>
            <select
              id="drawer-location"
              className="slip-select"
              value={dossier.plan?.studyLocation ?? "unknown"}
              onChange={(e) => handleStudyLocationChange(e.target.value)}
            >
              <option value="unknown">{t("declare.dontKnow")}</option>
              <option value="domestic">Domestic (Indonesia)</option>
              <option value="overseas">Overseas</option>
            </select>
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
              <select
                id="drawer-gpa-scale"
                className="slip-select"
                value={dossier.degree?.gpa?.scale ?? "4.0"}
                onChange={(e) =>
                  handleGpaChange(
                    dossier.degree?.gpa?.value ?? "",
                    e.target.value as (typeof GPA_SCALES)[number],
                  )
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

          <div className="slip-field">
            <label htmlFor="drawer-loa" className="slip-label">
              Unconditional LoA
            </label>
            <select
              id="drawer-loa"
              className="slip-select"
              value={
                dossier.flags?.hasUnconditionalLoA === true
                  ? "yes"
                  : dossier.flags?.hasUnconditionalLoA === false
                    ? "no"
                    : "unknown"
              }
              onChange={(e) => handleLoaChange(e.target.value)}
            >
              <option value="unknown">{t("declare.dontKnow")}</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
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
