import { verdictLabel } from "./copy";
import type { VerdictStatus } from "./types";

export interface VerdictChipProps {
  status: VerdictStatus;
  /** Optional count detail for `partly`, e.g. "2 of 3 documents" (desain.md §9.2). */
  detail?: string;
  className?: string;
  testId?: string;
}

/** Original 16x16 pixel-grid glyphs per desain.md §9.2 & §11.3 (never a generic third-party icon pack). */
function VerdictGlyph({ status }: { status: VerdictStatus }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      className="verdict-chip__icon"
      aria-hidden="true"
      focusable="false"
    >
      {status === "met" ? (
        /* Pixel check */
        <path
          d="M2 8.5 L4 8.5 L4 10.5 L6 10.5 L6 12.5 L8 12.5 L8 10.5 L10 10.5 L10 8.5 L12 8.5 L12 6.5 L14 6.5 L14 4 L11.5 4 L11.5 6 L9.5 6 L9.5 8 L7.5 8 L7.5 9.5 L6 9.5 L6 8 L4 8 L4 6.5 L2 6.5 Z"
          fill="currentColor"
        />
      ) : null}

      {status === "partly" ? (
        /* Half-filled circle */
        <g>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M8 2 A6 6 0 0 0 8 14 Z" fill="currentColor" />
        </g>
      ) : null}

      {status === "not_met" ? (
        /* Cross in square */
        <g>
          <rect x="1.5" y="1.5" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M5 5 L11 11 M11 5 L5 11" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
        </g>
      ) : null}

      {status === "unknown" ? (
        /* Question mark in diamond */
        <g>
          <polygon points="8,1 15,8 8,15 1,8" fill="none" stroke="currentColor" strokeWidth="1.75" />
          <path d="M6.3 6.2 C6.3 5.2 7.1 4.6 8 4.6 C9 4.6 9.6 5.2 9.6 6 C9.6 6.8 8.9 7.2 8.3 7.7 C8 7.9 7.9 8.3 7.9 8.9" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <rect x="7.1" y="10.2" width="1.8" height="1.8" fill="currentColor" />
        </g>
      ) : null}

      {status === "not_applicable" ? (
        /* Dash in circle */
        <g>
          <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="1.75" />
          <rect x="4.5" y="7" width="7" height="2" fill="currentColor" />
        </g>
      ) : null}
    </svg>
  );
}

/**
 * VerdictChip (desain.md §9.2):
 * Literal word + unique 16px pixel glyph + distinct border style + palette ink/fill.
 * Never colour alone. Uses min-height (never fixed height) so WCAG 1.4.12 text spacing passes cleanly.
 */
export function VerdictChip({ status, detail, className, testId }: VerdictChipProps) {
  const baseLabel = verdictLabel(status);
  const fullText = detail ? `${baseLabel}: ${detail}` : baseLabel;

  return (
    <span
      className={className ? `verdict-chip verdict-chip--${status} ${className}` : `verdict-chip verdict-chip--${status}`}
      data-verdict={status}
      data-testid={testId}
    >
      <VerdictGlyph status={status} />
      <span className="verdict-chip__label">{fullText}</span>
    </span>
  );
}
