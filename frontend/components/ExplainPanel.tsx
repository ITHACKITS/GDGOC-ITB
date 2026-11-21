"use client";

import { useEffect, useId, useRef } from "react";
import { areaLabel, c, formatStaleDays, formatVerifiedOn } from "./copy";
import { Postmark } from "./Postmark";
import { VerdictChip } from "./VerdictChip";
import type { SortingArea, VerdictStatus } from "./types";

export interface ExplainPanelProps {
  /** Derived one-sentence summary leading the panel (spec §0.2 item 12, desain.md §9.3). */
  summary: string;
  status: VerdictStatus;
  /** Optional count text when status === "partly" (e.g. "2 of 3 documents"). */
  partlyDetail?: string;
  /** Human-readable requirement name. */
  requirementName: string;
  /** User's entered value, or null/undefined to display "Nothing entered". */
  userAnswer?: string | null;
  /** Quoted rule statement from the dataset. */
  ruleStatement: string;
  /** Sorting Rack area (e.g. "tests", "eligibility"). */
  area: SortingArea;
  /** Reference date used for evaluation (ISO date, e.g. "2026-09-22"). */
  referenceDate?: string;
  /** Rule id and version shown for auditability. */
  ruleId?: string;
  ruleVersion: number | string;
  /** Official source link and publisher label. */
  sourceUrl: string;
  sourceLabel: string;
  /** True only when a person has re-read the official page and recorded verifiedAt. */
  verified: boolean;
  /** ISO date when a person last verified the rule. */
  verifiedAt?: string;
  /** Date of the check shown on the postmark (ISO date). */
  checkedDate?: string;
  /** Shown for rules whose declared severity is blocker but capped due to unverified status (spec §0.5). */
  wouldBlockOnceVerified?: boolean;
  /** Step 5b: true when source hash changed since verification. */
  sourceChanged?: boolean;
  /** Step 5b: explicit source-check status from data/changes.json (never assume unchecked is unchanged). */
  sourceCheckStatus?: "changed" | "unchanged" | "unchecked";
  /** Step 5b: days since rule was last re-read; displays "Not re-read for N days" when > 0. */
  staleDays?: number | null;
  /** Optional guidance on what changes this verdict (link to Planner action). */
  whatChangesVerdict?: string;
  actionHref?: string;
  actionLabel?: string;
  onActionClick?: () => void;
  /** Optional data version + short hash string, e.g. "Data 2026.11.20-seed (a1b2c3d4)". */
  dataVersionLabel?: string;
  /** Optional dev-only banner noting a fixture preview (never claims real dataset verification). */
  devFixtureNotice?: string;
  /** Heading level to fit surrounding document outline cleanly. */
  headingLevel?: "h2" | "h3" | "h4";
  /** Optional close callback; binds Esc key and Close button (>= 44x44px). */
  onClose?: () => void;
  /** Moves focus to the panel heading on mount when opened dynamically. */
  autoFocusHeading?: boolean;
  className?: string;
  testId?: string;
}

/**
 * ExplainPanel — Inspector's notes (desain.md §9.3; spec §0.2 items 10 & 12, §0.5):
 * Led by derived one-sentence summary, VerdictChip + decorative Postmark on gum-white field,
 * what was checked, official source link, verification status, optional Step 5b alerts,
 * and mandatory footer "Decision support only. The provider decides."
 */
export function ExplainPanel({
  summary,
  status,
  partlyDetail,
  requirementName,
  userAnswer,
  ruleStatement,
  area,
  referenceDate,
  ruleId,
  ruleVersion,
  sourceUrl,
  sourceLabel,
  verified,
  verifiedAt,
  checkedDate,
  wouldBlockOnceVerified = false,
  sourceChanged = false,
  sourceCheckStatus,
  staleDays = null,
  whatChangesVerdict,
  actionHref,
  actionLabel,
  onActionClick,
  dataVersionLabel,
  devFixtureNotice,
  headingLevel = "h2",
  onClose,
  autoFocusHeading = false,
  className,
  testId,
}: ExplainPanelProps) {
  const headingId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (autoFocusHeading) {
      headingRef.current?.focus();
    }
  }, [autoFocusHeading]);

  useEffect(() => {
    if (!onClose) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose?.();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const showStale = typeof staleDays === "number" && staleDays > 0;
  const sourceCheckLine =
    sourceCheckStatus === "changed"
      ? "Source check: changed (simulated)"
      : sourceCheckStatus === "unchanged"
        ? "Source check: unchanged (fixture control)"
        : sourceCheckStatus === "unchecked"
          ? "Source check: unchecked"
          : null;
  const HeadingTag = headingLevel;
  const panelClasses = [
    "explain-panel",
    !verified ? "explain-panel--unverified" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const verifiedLine =
    verified && verifiedAt
      ? formatVerifiedOn(verifiedAt, sourceChanged)
      : c("explain.notYetVerified");

  return (
    <aside
      className={panelClasses}
      aria-label={`${c("explain.title")}: ${requirementName}`}
      data-testid={testId}
      data-verified={verified ? "true" : "false"}
    >
      {devFixtureNotice ? (
        <p className="explain-panel__fixture-note">{devFixtureNotice}</p>
      ) : null}

      {!verified ? (
        <div className="explain-panel__status-strip" data-testid="explain-unverified-banner">
          <span>{c("explain.unverified")}</span>
          {wouldBlockOnceVerified ? (
            <span>— {c("explain.wouldBlockOnceVerified")}</span>
          ) : null}
        </div>
      ) : null}

      <div className="explain-panel__header">
        <HeadingTag
          id={headingId}
          ref={headingRef}
          tabIndex={autoFocusHeading ? -1 : undefined}
          className="explain-panel__heading"
        >
          {c("explain.title")}
        </HeadingTag>

        {onClose ? (
          <button
            type="button"
            className="explain-panel__close"
            onClick={onClose}
            aria-label={c("explain.closeLabel")}
          >
            {c("explain.close")}
          </button>
        ) : null}
      </div>

      {/* 1. Derived one-sentence summary leads Explain */}
      <p className="explain-panel__summary" data-testid="explain-summary">
        <span className="sr-only">{c("explain.inShort")}: </span>
        {summary}
      </p>

      {/* 2. Verdict chip + requirement name + decorative postmark on gum-white field */}
      <div className="explain-panel__verdict-row">
        <div className="explain-panel__verdict-meta">
          <div>
            <VerdictChip status={status} detail={partlyDetail} />
          </div>
          <p className="explain-panel__requirement">{requirementName}</p>
          {wouldBlockOnceVerified && verified ? (
            <p className="explain-panel__severity-note">{c("explain.wouldBlockOnceVerified")}</p>
          ) : null}
        </div>

        <Postmark
          status={status}
          date={checkedDate ?? referenceDate}
          size="sm"
          surface="gum"
          decorative
        />
      </div>

      {/* Optional Step 5b warning lines (text first, colour second) */}
      {sourceChanged || showStale ? (
        <ul className="explain-panel__alerts">
          {sourceChanged ? (
            <li className="explain-panel__alert-item" data-testid="source-changed-slip">
              {c("stamp.sourceChanged")}
            </li>
          ) : null}
          {showStale ? (
            <li className="explain-panel__alert-item" data-testid="explain-stale-days">
              {formatStaleDays(staleDays)}
            </li>
          ) : null}
        </ul>
      ) : null}

      {/* 3. Audit fields in desain.md §9.3 order */}
      <dl className="explain-panel__fields">
        <div className="explain-panel__field">
          <dt className="explain-panel__term">{c("explain.youEntered")}</dt>
          <dd className="explain-panel__value">
            {userAnswer && userAnswer.trim().length > 0
              ? userAnswer
              : c("explain.nothingEntered")}
          </dd>
        </div>

        <div className="explain-panel__field">
          <dt className="explain-panel__term">{c("explain.ruleRequirement")}</dt>
          <dd className="explain-panel__value">
            <blockquote className="explain-panel__quote">{ruleStatement}</blockquote>
          </dd>
        </div>

        <div className="explain-panel__field">
          <dt className="explain-panel__term">{c("explain.area")}</dt>
          <dd className="explain-panel__value">{areaLabel(area)}</dd>
        </div>

        {referenceDate ? (
          <div className="explain-panel__field">
            <dt className="explain-panel__term">{c("explain.referenceDate")}</dt>
            <dd className="explain-panel__value">{referenceDate}</dd>
          </div>
        ) : null}

        <div className="explain-panel__field">
          <dt className="explain-panel__term">{c("explain.ruleVersion")}</dt>
          <dd className="explain-panel__value">
            {ruleId ? `${ruleId} (v${ruleVersion})` : `v${ruleVersion}`}
          </dd>
        </div>

        <div className="explain-panel__field">
          <dt className="explain-panel__term">{c("explain.status")}</dt>
          <dd className="explain-panel__value">
            {verified ? c("explain.verified") : c("explain.unverified")}
          </dd>
        </div>

        <div className="explain-panel__field">
          <dt className="explain-panel__term">{c("explain.source")}</dt>
          <dd className="explain-panel__value">
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="explain-panel__source-link"
            >
              <span>{sourceLabel}</span>
              <span>{c("explain.opensInNewTab")}</span>
            </a>
            <p className="explain-panel__verified-line">{verifiedLine}</p>
            {sourceCheckLine ? (
              <p className="explain-panel__verified-line" data-testid="explain-source-check-status">
                {sourceCheckLine}
              </p>
            ) : null}
          </dd>
        </div>
      </dl>

      {/* 4. What would change this verdict */}
      {whatChangesVerdict ? (
        <div className="explain-panel__action-box">
          <p className="explain-panel__action-title">{c("explain.whatChanges")}</p>
          <p className="explain-panel__action-text">{whatChangesVerdict}</p>
          {actionHref && actionLabel ? (
            <a href={actionHref} className="btn btn--secondary">
              {actionLabel}
            </a>
          ) : onActionClick && actionLabel ? (
            <button type="button" className="btn btn--secondary" onClick={onActionClick}>
              {actionLabel}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* 5. Mandatory short disclaimer footer */}
      <footer className="explain-panel__footer">
        <p className="explain-panel__disclaimer">{c("explain.disclaimer")}</p>
        {dataVersionLabel ? (
          <p className="explain-panel__data-version">{dataVersionLabel}</p>
        ) : null}
      </footer>
    </aside>
  );
}
