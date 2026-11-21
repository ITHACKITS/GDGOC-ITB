"use client";

import { useMemo, useRef, type RefObject } from "react";
import {
  getReferenceCycle,
  getRulesForScheme,
  getSourceById,
  getSourceChangeStatus,
  isRuleHumanVerified,
  isRuleSourceChanged,
  type CheckResult,
  type Dossier,
  type Scheme,
} from "@/lib/data";
import {
  formatExplainSummary,
  formatReasonLine,
  groupVerdictsByArea,
  isCheckOutOfDate,
  staleDays,
} from "@/lib/engine";
import { t } from "@/lib/i18n";
import { formatStaleDays } from "./copy";
import { ExplainPanel } from "./ExplainPanel";
import { Postmark } from "./Postmark";
import { VerdictChip } from "./VerdictChip";
import {
  formatSourceCheckLabel,
  formatUserAnswerForExplain,
  getCycleBannerCopy,
  getPartlyDetail,
  summaryTagHeading,
  summaryToPostmarkStatus,
} from "./hall-helpers";

export interface VerdictsViewProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  scheme: Scheme;
  dossier: Dossier;
  check: CheckResult | undefined;
  whyRuleId?: string;
  nowIso: string;
  isMounted: boolean;
  sourceChanged?: boolean;
  onOpenDeclare: () => void;
  onRecheck: () => void;
  onSelectWhy: (ruleId: string) => void;
  onCloseWhy: () => void;
  onToggleMount: () => void;
  onOpenPackingList: () => void;
}

/**
 * Step 2 — Verdicts & Explain (/hall?station=inspector&scheme=<id>&step=verdicts & &why=<ruleId>).
 * Renders Cycle banner, Luggage tag summary, Sorting Rack with native <details> and one real <table>
 * per area (responsive stacked rows < 768px), and Inspector's notes ExplainPanel.
 */
export function VerdictsView({
  headingRef,
  scheme,
  dossier,
  check,
  whyRuleId,
  nowIso,
  isMounted,
  sourceChanged = false,
  onOpenDeclare,
  onRecheck,
  onSelectWhy,
  onCloseWhy,
  onToggleMount,
  onOpenPackingList,
}: VerdictsViewProps) {
  const rules = useMemo(() => getRulesForScheme(scheme.id), [scheme.id]);
  const rulesById = useMemo(() => new Map(rules.map((r) => [r.id, r])), [rules]);
  const cycle = useMemo(() => getReferenceCycle(scheme.id), [scheme.id]);
  const whyButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const verifiedCount = useMemo(
    () => rules.filter((r) => isRuleHumanVerified(r)).length,
    [rules],
  );

  if (!check) {
    return (
      <section aria-labelledby="verdicts-heading" data-testid="verdicts-empty">
        <div className="hall-page-header">
          <h1 id="verdicts-heading" ref={headingRef} tabIndex={-1} className="hall-page-title">
            {`Verdicts for ${scheme.shortName}`}
          </h1>
        </div>
        <div className="empty-card">
          <h2 className="empty-card__title">No check yet.</h2>
          <p className="empty-card__body">{t("verdicts.empty")}</p>
          <div className="empty-card__actions">
            <button type="button" className="btn btn--primary" onClick={onOpenDeclare}>
              Open Declaration slip
            </button>
          </div>
        </div>
      </section>
    );
  }

  const outOfDate = isCheckOutOfDate(check, scheme, rules, dossier);
  const cycleBanner = getCycleBannerCopy(cycle, nowIso);
  const groups = groupVerdictsByArea(check.verdicts);

  const counts = {
    not_met: check.verdicts.filter((v) => v.status === "not_met").length,
    unknown: check.verdicts.filter((v) => v.status === "unknown").length,
    partly: check.verdicts.filter((v) => v.status === "partly").length,
    met: check.verdicts.filter((v) => v.status === "met").length,
    not_applicable: check.verdicts.filter((v) => v.status === "not_applicable").length,
  };

  const selectedVerdict = whyRuleId
    ? check.verdicts.find((v) => v.ruleId === whyRuleId)
    : undefined;
  const selectedRule = selectedVerdict ? rulesById.get(selectedVerdict.ruleId) : undefined;
  const unknownWhyRequested = Boolean(whyRuleId && !selectedVerdict);

  function handleCloseExplain() {
    const returnId = whyRuleId;
    onCloseWhy();
    if (returnId) {
      window.requestAnimationFrame(() => {
        whyButtonRefs.current.get(returnId)?.focus();
      });
    }
  }

  const luggageClasses = [
    "luggage-tag",
    check.summary.reason === "NO_VERIFIED_RULES" ? "luggage-tag--unverified" : "",
    outOfDate ? "luggage-tag--out-of-date" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const layoutClasses = selectedVerdict
    ? "verdicts-layout verdicts-layout--with-explain"
    : "verdicts-layout";

  return (
    <section aria-labelledby="verdicts-heading" data-testid="verdicts-view">
      <div className="hall-page-header">
        <div>
          <h1 id="verdicts-heading" ref={headingRef} tabIndex={-1} className="hall-page-title">
            {`Verdicts for ${scheme.shortName}`}
          </h1>
          <p className="hall-page-subtitle">
            {`${scheme.name} · ${rules.length} ${rules.length === 1 ? "rule" : "rules"} encoded, ${verifiedCount} verified by a person`}
          </p>
        </div>

        <div className="hall-page-actions">
          <button type="button" className="btn btn--secondary" onClick={onOpenDeclare}>
            Edit Declaration slip
          </button>
        </div>
      </div>

      {/* Persistent Out of date banner (spec §0.2 item 5) */}
      {outOfDate ? (
        <div
          className="hall-alert-strip"
          role="status"
          aria-live="polite"
          data-testid="verdicts-out-of-date"
        >
          <p className="hall-alert-strip__text">
            {`${t("banner.outOfDate")}: ${t("banner.outOfDateLive")}`}
          </p>
          <div className="hall-alert-strip__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onRecheck}
              data-testid="recheck-btn"
            >
              Re-check with current dossier
            </button>
          </div>
        </div>
      ) : null}

      {/* Unknown why= inline notice (keeps verdicts visible per spec §0.2 item 12) */}
      {unknownWhyRequested ? (
        <div
          className="hall-alert-strip"
          role="status"
          aria-live="polite"
          data-testid="unknown-why-notice"
        >
          <p className="hall-alert-strip__text">
            {`${t("notice.unknownRule")} (${whyRuleId})`}
          </p>
          <button type="button" className="btn btn--secondary" onClick={onCloseWhy}>
            {t("cta.close")}
          </button>
        </div>
      ) : null}

      {/* Cycle banner */}
      <div
        className={cycleBanner.dashed ? "cycle-banner cycle-banner--dashed" : "cycle-banner"}
        data-testid="cycle-banner"
      >
        <p className="cycle-banner__title">{cycleBanner.text}</p>
        {cycleBanner.note ? <p className="cycle-banner__note">{cycleBanner.note}</p> : null}
      </div>

      {/* Luggage tag summary */}
      <section className={luggageClasses} aria-labelledby="luggage-tag-heading" data-testid="luggage-tag">
        <div className="luggage-tag__top">
          <div className="luggage-tag__headline">
            <h2 id="luggage-tag-heading" className="luggage-tag__label">
              {outOfDate
                ? `${summaryTagHeading(check)} (${t("banner.outOfDate")})`
                : summaryTagHeading(check)}
            </h2>

            {check.summary.reason === "NO_VERIFIED_RULES" ? (
              <p className="luggage-tag__subline">{t("summary.noVerifiedRules")}</p>
            ) : null}

            {check.summary.unverifiedMissingOrUnknown > 0 ? (
              <p className="luggage-tag__subline">
                {t("summary.unverifiedNotice", {
                  count: check.summary.unverifiedMissingOrUnknown,
                })}
              </p>
            ) : null}
          </div>

          <Postmark
            status={summaryToPostmarkStatus(check)}
            date={check.evaluatedOn}
            size="md"
            surface="gum"
          />
        </div>

        <ul className="luggage-tag__counts" aria-label="Verdict counts">
          <li className="luggage-tag__count-item">{`${t("verdict.not_met")}: ${counts.not_met}`}</li>
          <li className="luggage-tag__count-item">{`${t("verdict.unknown")}: ${counts.unknown}`}</li>
          <li className="luggage-tag__count-item">{`${t("verdict.partly")}: ${counts.partly}`}</li>
          <li className="luggage-tag__count-item">{`${t("verdict.met")}: ${counts.met}`}</li>
          <li className="luggage-tag__count-item">{`${t("verdict.not_applicable")}: ${counts.not_applicable}`}</li>
        </ul>

        <p className="luggage-tag__meta">
          {`${verifiedCount} of ${rules.length} rules verified by a person · Evaluated ${check.evaluatedOn} · Data ${check.dataVersion} (${check.dataHash.slice(0, 8)})`}
        </p>

        <div className="luggage-tag__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={onOpenPackingList}
            data-testid="open-packing-list-btn"
          >
            {t("cta.openPackingList")}
          </button>

          <button
            type="button"
            className="btn btn--secondary"
            onClick={onToggleMount}
            data-testid="mount-album-btn"
          >
            {isMounted ? t("album.remove") : t("album.mount")}
          </button>

          {outOfDate ? (
            <button type="button" className="btn btn--secondary" onClick={onRecheck}>
              {t("verdict.sendToInspector")}
            </button>
          ) : null}
        </div>
      </section>

      {/* Sorting Rack (one real <table> per area inside native <details>) + ExplainPanel */}
      <div className={layoutClasses}>
        <div>
          {groups.map((group) => (
            <details
              key={group.area}
              className="rack-area"
              open={group.defaultOpen}
              data-testid={`rack-area-${group.area}`}
            >
              <summary className="rack-area__summary">
                <span>{group.label}</span>
                <span className="rack-area__count">{group.countSummary}</span>
              </summary>

              <table className="verdict-table">
                <caption>{`${group.label} — ${group.countSummary}`}</caption>
                <thead>
                  <tr>
                    <th scope="col">Requirement</th>
                    <th scope="col">Verdict</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {group.verdicts.map((verdict) => {
                    const rule = rulesById.get(verdict.ruleId);
                    const rowSource = rule ? getSourceById(rule.sourceId) : undefined;
                    const rowSourceStatus = rule
                      ? getSourceChangeStatus(rule.sourceId)
                      : "unchecked";
                    const rowSourceChanged = isRuleSourceChanged(verdict.ruleId);
                    const rowStale = staleDays(
                      rule?.verifiedAt ?? rowSource?.readAt,
                      nowIso.slice(0, 10),
                    );
                    const isSelected = verdict.ruleId === whyRuleId;
                    const rowClasses = [
                      !verdict.verified ? "verdict-row--unverified" : "",
                      isSelected ? "verdict-row--selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");

                    return (
                      <tr
                        key={verdict.ruleId}
                        className={rowClasses || undefined}
                        data-testid={`verdict-row-${verdict.ruleId}`}
                      >
                        <td data-label="Requirement">
                          <p className="verdict-row__statement">
                            {rule?.statement ?? verdict.ruleId}
                          </p>
                          <div className="verdict-row__badges">
                            {!verdict.verified ? (
                              <span className="verdict-row__tag">{t("verdict.unverified")}</span>
                            ) : null}
                            {!verdict.verified && verdict.declaredSeverity === "blocker" ? (
                              <span className="verdict-row__tag">
                                {t("verdict.wouldBlockOnceVerified")}
                              </span>
                            ) : null}
                            {rowSourceChanged ? (
                              <span
                                className="verdict-row__tag verdict-row__tag--changed"
                                data-testid="source-changed-slip"
                              >
                                {t("banner.sourceChanged")}
                              </span>
                            ) : null}
                            {typeof rowStale === "number" && rowStale > 0 ? (
                              <span className="verdict-row__tag">
                                {formatStaleDays(rowStale)}
                              </span>
                            ) : null}
                            <span className="verdict-row__tag">
                              {formatSourceCheckLabel(rowSourceStatus)}
                            </span>
                          </div>
                        </td>

                        <td data-label="Verdict">
                          <VerdictChip
                            status={verdict.status}
                            detail={getPartlyDetail(verdict)}
                          />
                        </td>

                        <td data-label="Reason">
                          <p className="verdict-row__reason">
                            {formatReasonLine(verdict, rule)}
                          </p>
                        </td>

                        <td className="verdict-table__action-cell">
                          <button
                            ref={(el) => {
                              if (el) {
                                whyButtonRefs.current.set(verdict.ruleId, el);
                              } else {
                                whyButtonRefs.current.delete(verdict.ruleId);
                              }
                            }}
                            type="button"
                            className="btn btn--secondary"
                            aria-expanded={isSelected}
                            onClick={() => onSelectWhy(verdict.ruleId)}
                            data-testid={`why-btn-${verdict.ruleId}`}
                          >
                            {t("verdict.why")}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </details>
          ))}
        </div>

        {selectedVerdict ? (() => {
          const source = selectedRule ? getSourceById(selectedRule.sourceId) : undefined;
          const stale = staleDays(
            selectedRule?.verifiedAt ?? source?.readAt,
            nowIso.slice(0, 10),
          );
          const ruleSourceChanged =
            isRuleSourceChanged(selectedVerdict.ruleId) ||
            (sourceChanged && selectedRule === undefined);
          const ruleSourceCheckStatus = selectedRule
            ? getSourceChangeStatus(selectedRule.sourceId)
            : "unchecked";
          const whatChanges =
            selectedRule?.gapAction?.label ??
            (selectedVerdict.status === "unknown"
              ? "Confirm the missing detail on your Declaration slip or official source page."
              : undefined);

          return (
            <ExplainPanel
              summary={formatExplainSummary(selectedVerdict, selectedRule)}
              status={selectedVerdict.status}
              partlyDetail={getPartlyDetail(selectedVerdict)}
              requirementName={selectedRule?.statement ?? selectedVerdict.ruleId}
              userAnswer={formatUserAnswerForExplain(selectedVerdict, selectedRule, dossier)}
              ruleStatement={selectedRule?.statement ?? selectedVerdict.ruleId}
              area={selectedVerdict.area}
              referenceDate={selectedVerdict.referenceDate}
              ruleId={selectedVerdict.ruleId}
              ruleVersion={selectedVerdict.ruleVersion}
              sourceUrl={selectedVerdict.source.url}
              sourceLabel={source?.publisher ?? selectedVerdict.source.id}
              verified={selectedVerdict.verified}
              verifiedAt={selectedVerdict.source.verifiedAt}
              checkedDate={check.evaluatedOn}
              wouldBlockOnceVerified={
                selectedVerdict.declaredSeverity === "blocker" && !selectedVerdict.verified
              }
              sourceChanged={ruleSourceChanged}
              sourceCheckStatus={ruleSourceCheckStatus}
              staleDays={stale}
              whatChangesVerdict={whatChanges}
              actionLabel={whatChanges ? t("cta.openPackingList") : undefined}
              onActionClick={whatChanges ? onOpenPackingList : undefined}
              dataVersionLabel={t("explain.dataFooter", {
                version: check.dataVersion,
                hash: check.dataHash.slice(0, 8),
              })}
              headingLevel="h2"
              autoFocusHeading
              onClose={handleCloseExplain}
              testId="verdicts-explain-panel"
            />
          );
        })() : null}
      </div>

      <footer className="verdicts-footer">
        <p>{t("disclaimer.short")}</p>
      </footer>
    </section>
  );
}
