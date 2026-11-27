import React from "react";
import type { AppLanguage } from "@/lib/i18n/use-language";

/**
 * A plain score readout for GPA / English test: label, value on its scale, a thin bar
 * filled to the score, and a tick at the scholarship's minimum when one is stated.
 */
type ScoreMeterProps = {
  label: string;
  value: string;
  scaleText: string;
  /** score / scale max, 0..1 */
  ratio: number;
  /** minimum / scale max, 0..1, or null when the scholarship states none */
  minRatio: number | null;
  minimum: number | null;
  meets: boolean | null;
  lang: AppLanguage;
  ariaLabel: string;
  /** data attributes the cursor swarm targets */
  swarmField: string;
};

export function ScoreMeter({
  label,
  value,
  scaleText,
  ratio,
  minRatio,
  minimum,
  meets,
  lang,
  ariaLabel,
  swarmField,
}: ScoreMeterProps) {
  const state = meets === null ? "neutral" : meets ? "met" : "short";
  const minText =
    minimum === null
      ? null
      : meets
        ? `Min ${minimum}`
        : lang === "id"
          ? `Min ${minimum}, kurang`
          : `Min ${minimum}, below`;

  return (
    <div
      className="ws-score"
      data-state={state}
      data-has-min={minRatio !== null ? "true" : undefined}
      data-swarm-chip={swarmField}
      data-swarm-field={swarmField}
      role="group"
      aria-label={minText ? `${ariaLabel}, ${minText}` : ariaLabel}
    >
      <span className="ws-score__label">{label}</span>
      <span className="ws-score__value">
        {value}
        {scaleText && <span className="ws-score__scale"> {scaleText}</span>}
      </span>
      <span className="ws-score__bar" aria-hidden="true">
        <span
          className="ws-score__fill"
          style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%` }}
        />
        {minRatio !== null && (
          <>
            <span className="ws-score__min" style={{ left: `${minRatio * 100}%` }} />
            <span className="ws-score__min-num" style={{ left: `${minRatio * 100}%` }}>
              {minimum}
            </span>
          </>
        )}
      </span>
    </div>
  );
}
