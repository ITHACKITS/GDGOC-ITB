"use client";

import { useMemo, type RefObject } from "react";
import {
  getRulesForScheme,
  getSchemeById,
  type CheckResult,
  type Dossier,
  type Scheme,
} from "@/lib/data";
import { AREA_LABELS, isCheckOutOfDate } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { buildPackingList } from "@/lib/plan";
import { VerdictChip } from "./VerdictChip";
import { statusWord } from "./hall-helpers";

export interface PackingListViewProps {
  headingRef: RefObject<HTMLHeadingElement | null>;
  scheme: Scheme | undefined;
  dossier: Dossier;
  checks: Record<string, CheckResult>;
  chosenRouteActions: Record<string, string[]>;
  onSelectScheme: (schemeId: string) => void;
  onOpenDrawer: () => void;
  onOpenDeclare: (schemeId: string) => void;
  onOpenVerdicts: (schemeId: string) => void;
  onOpenRoute: () => void;
  onRecheck: (schemeId: string) => void;
  onEstimateChange: (actionId: string, days: number | null) => void;
  onToggleRouteAction: (schemeId: string, actionId: string, label: string) => void;
}

/**
 * Step 4 — Packing List (/hall?station=planner&scheme=<id>).
 * Deterministic Planner: builds one action per not_met, partly, or fixable unknown verdict.
 * Never invents lead times: prints "Lead time not verified" when leadTimeDays === null.
 */
export function PackingListView({
  headingRef,
  scheme,
  dossier,
  checks,
  chosenRouteActions,
  onSelectScheme,
  onOpenDrawer,
  onOpenDeclare,
  onOpenVerdicts,
  onOpenRoute,
  onRecheck,
  onEstimateChange,
  onToggleRouteAction,
}: PackingListViewProps) {
  const checkedSchemeIds = useMemo(() => Object.keys(checks), [checks]);
  const activeScheme = useMemo(() => {
    if (scheme) return scheme;
    if (checkedSchemeIds.length > 0) return getSchemeById(checkedSchemeIds[0]);
    return undefined;
  }, [scheme, checkedSchemeIds]);

  const check = activeScheme ? checks[activeScheme.id] : undefined;
  const rules = useMemo(
    () => (activeScheme ? getRulesForScheme(activeScheme.id) : []),
    [activeScheme],
  );

  const packing = useMemo(() => {
    if (!activeScheme || !check) return null;
    return buildPackingList(check, activeScheme, rules, dossier);
  }, [activeScheme, check, rules, dossier]);

  const outOfDate =
    activeScheme && check ? isCheckOutOfDate(check, activeScheme, rules, dossier) : false;

  const chosenSet = useMemo(() => {
    if (!activeScheme) return new Set<string>();
    return new Set(chosenRouteActions[activeScheme.id] ?? []);
  }, [activeScheme, chosenRouteActions]);

  return (
    <section aria-labelledby="packing-list-heading" data-testid="packing-list-view">
      <div className="hall-page-header">
        <div>
          <h1
            id="packing-list-heading"
            ref={headingRef}
            tabIndex={-1}
            className="hall-page-title"
          >
            {activeScheme
              ? `${t("packing.title")}: ${activeScheme.shortName}`
              : t("packing.title")}
          </h1>
          <p className="hall-page-subtitle">
            {packing
              ? t("packing.count", { count: packing.items.length })
              : "Every Missing, Partly met, or fixable Unknown verdict turns into a concrete action here."}
          </p>
        </div>

        <div className="hall-page-actions">
          {checkedSchemeIds.length > 1 ? (
            <label className="slip-field">
              <span className="sr-only">Switch checked stamp</span>
              <select
                className="slip-select"
                value={activeScheme?.id ?? ""}
                onChange={(e) => onSelectScheme(e.target.value)}
              >
                {checkedSchemeIds.map((id) => {
                  const s = getSchemeById(id);
                  return (
                    <option key={id} value={id}>
                      {s?.shortName ?? id}
                    </option>
                  );
                })}
              </select>
            </label>
          ) : null}

          <button type="button" className="btn btn--secondary" onClick={onOpenRoute}>
            {t("route.title")}
          </button>
        </div>
      </div>

      {/* Empty state (a): no check run yet */}
      {!activeScheme || !check || !packing ? (
        <div className="empty-card" data-testid="packing-empty-no-check">
          <h2 className="empty-card__title">No check yet.</h2>
          <p className="empty-card__body">{t("packing.emptyNoCheck")}</p>
          <div className="empty-card__actions">
            {activeScheme ? (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onOpenDeclare(activeScheme.id)}
              >
                Open Declaration slip
              </button>
            ) : null}
            <button type="button" className="btn btn--secondary" onClick={onOpenDrawer}>
              {t("cta.openStampDrawer")}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div
            className={
              outOfDate ? "built-from-line built-from-line--out-of-date" : "built-from-line"
            }
          >
            <span>
              {outOfDate
                ? t("banner.builtFromCheckOutOfDate", { date: check.evaluatedOn })
                : t("banner.builtFromCheck", { date: check.evaluatedOn })}
            </span>
            {outOfDate ? (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onRecheck(activeScheme.id)}
              >
                {t("verdict.sendToInspector")}
              </button>
            ) : null}
          </div>

          {/* Empty state (b): no gaps found */}
          {packing.items.length === 0 ? (
            <div className="empty-card" data-testid="packing-empty-no-gaps">
              <h2 className="empty-card__title">Nothing to pack.</h2>
              <p className="empty-card__body">{t("packing.emptyNoGaps")}</p>
              <div className="empty-card__actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => onOpenVerdicts(activeScheme.id)}
                >
                  {t("cta.openVerdicts")}
                </button>
              </div>
            </div>
          ) : (
            <ol className="packing-list">
              {packing.items.map((item) => {
                const inRoute = chosenSet.has(item.actionId);
                const estVal =
                  item.userEstimateDays !== null ? String(item.userEstimateDays) : "";

                return (
                  <li
                    key={item.actionId}
                    className="packing-item"
                    data-testid={`packing-item-${item.actionId}`}
                  >
                    <div className="packing-item__top">
                      <div>
                        <h2 className="packing-item__title">{item.label}</h2>
                        <div className="packing-item__meta">
                          <span>{AREA_LABELS[item.area]}</span>
                          <span className="packing-item__badge">
                            {t("packing.changesTo", {
                              status: statusWord(item.changesVerdictTo),
                            })}
                          </span>
                          <span className="packing-item__badge">
                            {item.leadTimeDays === null
                              ? t("packing.leadTimeNotVerified")
                              : `Lead time: ${item.leadTimeLabel}`}
                          </span>
                        </div>
                      </div>
                      <VerdictChip status={item.verdictStatus} />
                    </div>

                    <div className="packing-item__controls">
                      <div className="slip-field">
                        <label htmlFor={`est-${item.actionId}`} className="slip-label">
                          Your estimate (days before close)
                        </label>
                        <input
                          id={`est-${item.actionId}`}
                          type="number"
                          min={0}
                          max={730}
                          className="slip-input"
                          placeholder="e.g. 30"
                          value={estVal}
                          onChange={(e) => {
                            const raw = e.target.value.trim();
                            if (raw === "") {
                              onEstimateChange(item.actionId, null);
                            } else {
                              const num = Number.parseInt(raw, 10);
                              if (!Number.isNaN(num) && num >= 0) {
                                onEstimateChange(item.actionId, num);
                              }
                            }
                          }}
                        />
                        <span className="slip-question__hint">{t("packing.estimateNote")}</span>
                      </div>

                      <div className="empty-card__actions">
                        {item.linkTarget === "declaration" ? (
                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={() => onOpenDeclare(activeScheme.id)}
                          >
                            Update Declaration slip
                          </button>
                        ) : item.officialUrl ? (
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn--secondary"
                          >
                            Official page (opens in a new tab)
                          </a>
                        ) : null}

                        <button
                          type="button"
                          className={inRoute ? "btn btn--ghost" : "btn btn--primary"}
                          onClick={() =>
                            onToggleRouteAction(activeScheme.id, item.actionId, item.label)
                          }
                          data-testid={`route-toggle-${item.actionId}`}
                        >
                          {inRoute ? "Remove from route" : t("packing.addToRoute")}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
