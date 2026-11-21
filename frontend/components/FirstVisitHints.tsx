"use client";

import { t } from "@/lib/i18n";
import { c, cv } from "./copy";

export interface FirstVisitHintsProps {
  onShowHall: () => void;
  onOpenDrawer: () => void;
  onOpenListView: () => void;
  onDismiss: () => void;
}

/**
 * S1 First-visit hint cards (spec §0.2 C2, desain.md §6.2 S1).
 * 3 concise steps explaining how Overseas works, dismissible and persisted in localStorage.
 */
export function FirstVisitHints({
  onShowHall,
  onOpenDrawer,
  onOpenListView,
  onDismiss,
}: FirstVisitHintsProps) {
  return (
    <section
      className="hints-card"
      aria-labelledby="first-visit-hints-heading"
      data-testid="first-visit-hints"
    >
      <h2 id="first-visit-hints-heading" className="hints-card__title">
        {c("hints.title")}
      </h2>

      <ol className="hints-card__grid">
        <li className="hints-card__step">
          <span className="hints-card__num">{cv("hints.step", { n: 1 })}</span>
          <h3 className="hints-card__step-title">{c("hints.s1.title")}</h3>
          <p className="hints-card__step-body">
            {c("hints.s1.body")}
          </p>
        </li>
        <li className="hints-card__step">
          <span className="hints-card__num">{cv("hints.step", { n: 2 })}</span>
          <h3 className="hints-card__step-title">{c("hints.s2.title")}</h3>
          <p className="hints-card__step-body">
            {c("hints.s2.body")}
          </p>
        </li>
        <li className="hints-card__step">
          <span className="hints-card__num">{cv("hints.step", { n: 3 })}</span>
          <h3 className="hints-card__step-title">{c("hints.s3.title")}</h3>
          <p className="hints-card__step-body">
            {c("hints.s3.body")}
          </p>
        </li>
      </ol>

      <div className="hints-card__actions">
        <button
          type="button"
          className="btn btn--primary hints-card__desktop-only"
          onClick={onShowHall}
        >
          {t("cta.showHall")}
        </button>

        <button
          type="button"
          className="btn btn--primary hints-card__mobile-only"
          onClick={onOpenDrawer}
        >
          {t("cta.chooseStamp")}
        </button>

        <button
          type="button"
          className="btn btn--secondary hints-card__desktop-only"
          onClick={onOpenListView}
        >
          {t("cta.openListView")}
        </button>

        <button
          type="button"
          className="btn btn--ghost"
          onClick={onDismiss}
          data-testid="dismiss-hints-btn"
        >
          {t("cta.doNotShowAgain")}
        </button>
      </div>
    </section>
  );
}
