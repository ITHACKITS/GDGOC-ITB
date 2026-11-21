import { useId } from "react";
import { postmarkVerdictText, verdictLabel } from "./copy";
import type { VerdictStatus } from "./types";

export interface PostmarkProps {
  status: VerdictStatus;
  /** ISO date string, e.g. "2026-08-28". Rendered on the ring/top bar. */
  date?: string;
  /** Size of the postmark SVG inside its >= 56x56px postmark field. */
  size?: "sm" | "md" | "lg";
  /** Postmark field surface: gum-white (--gum, contrast >= 7.22) or parchment slip (--parch, >= 5.17). Never a vignette! */
  surface?: "gum" | "parch";
  /** When paired with a VerdictChip, mark decorative=true so the verdict is announced once (desain.md §8.5). */
  decorative?: boolean;
  /** Disable subtle deterministic rotation angle (optional, e.g. in tight measurements). */
  flat?: boolean;
  /** Optional data-testid placed on the outer postmark field wrapper. */
  testId?: string;
  className?: string;
}

/**
 * Five postmark templates (desain.md §8.5 & §9.2):
 * - met: circle, double ring ("Met")
 * - partly: circle, dashed outer ring ("Partly" / "met" two-line)
 * - not_met: rounded-square frame ("Missing", straight date along top edge)
 * - unknown: circle, dotted ring ("Unknown")
 * - not_applicable: single thin ring ("N/A")
 *
 * Cross-engine safety (Chromium, Firefox, WebKit):
 * Uses explicit per-template font-size + letter-spacing and local SVG <defs> top/bottom semicircular paths
 * (no fragile textLength, no cross-SVG textPath hrefs). Always wrapped in a >= 56x56px gum-white/parchment field.
 */
export function Postmark({
  status,
  date = "2026-08-28",
  size = "md",
  surface = "gum",
  decorative = false,
  flat = false,
  testId,
  className,
}: PostmarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const topArcId = `pm-top-${uid}`;
  const bottomArcId = `pm-bot-${uid}`;

  const svgLabel = postmarkVerdictText(status);
  const accessibleVerdict = verdictLabel(status);
  const ariaLabel = date
    ? `Postmark: ${accessibleVerdict}, checked ${date}`
    : `Postmark: ${accessibleVerdict}`;

  const fieldClasses = [
    "postmark-field",
    surface === "parch" ? "postmark-field--parch" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const svgClasses = [
    "postmark",
    `postmark--${size}`,
    `postmark--${status}`,
    flat ? "postmark--flat" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span className={fieldClasses} data-testid={testId} data-postmark-field={surface}>
      <svg
        viewBox="0 0 100 100"
        className={svgClasses}
        role={decorative ? undefined : "img"}
        aria-label={decorative ? undefined : ariaLabel}
        aria-hidden={decorative ? true : undefined}
        focusable="false"
        data-postmark-status={status}
      >
        {status === "not_met" ? (
          /* Rounded-square template for Missing (desain.md §8.5) */
          <g>
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              rx="12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              data-postmark-ring="outer"
            />
            <rect
              x="10"
              y="10"
              width="80"
              height="80"
              rx="8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              data-postmark-ring="inner"
            />
            <line x1="12" y1="31" x2="88" y2="31" stroke="currentColor" strokeWidth="1.2" />
            <line x1="12" y1="69" x2="88" y2="69" stroke="currentColor" strokeWidth="1.2" />
            <text
              x="50"
              y="24"
              textAnchor="middle"
              fontSize="8.4"
              letterSpacing="0.4"
              fill="currentColor"
              className="postmark__ring-text"
              data-postmark-text="date"
            >
              {date}
            </text>
            <text
              x="50"
              y="55"
              textAnchor="middle"
              fontSize="13.5"
              letterSpacing="0.2"
              fill="currentColor"
              className="postmark__centre-text"
              data-postmark-text="label"
            >
              {svgLabel}
            </text>
            <text
              x="50"
              y="81"
              textAnchor="middle"
              fontSize="8"
              letterSpacing="1.1"
              fill="currentColor"
              className="postmark__ring-text"
              data-postmark-text="brand"
            >
              OVERSEAS
            </text>
          </g>
        ) : (
          /* Circular templates: met (double ring), partly (dashed outer), unknown (dotted), not_applicable (thin) */
          <g>
            <defs>
              {/* Top semicircle left->right (baseline at r=35, text sits inside r=28..45) */}
              <path id={topArcId} d="M 15 50 A 35 35 0 0 1 85 50" />
              {/* Bottom semicircle left->right, right-side-up (baseline at r=41, cap rises inward to r=34) */}
              <path id={bottomArcId} d="M 9 50 A 41 41 0 0 0 91 50" />
            </defs>

            {/* Outer ring by verdict template */}
            {status === "met" ? (
              <>
                <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="2.8" data-postmark-ring="outer" />
                <circle cx="50" cy="50" r="42.5" fill="none" stroke="currentColor" strokeWidth="1" />
                <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="1.5" data-postmark-ring="inner" />
              </>
            ) : null}

            {status === "partly" ? (
              <>
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeDasharray="6 3.5"
                  data-postmark-ring="outer"
                />
                <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="1.4" data-postmark-ring="inner" />
              </>
            ) : null}

            {status === "unknown" ? (
              <>
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeDasharray="2.2 3.8"
                  strokeLinecap="round"
                  data-postmark-ring="outer"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="28"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeDasharray="2 3"
                  strokeLinecap="round"
                  data-postmark-ring="inner"
                />
              </>
            ) : null}

            {status === "not_applicable" ? (
              <>
                <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.5" data-postmark-ring="outer" />
                <circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" strokeWidth="1" data-postmark-ring="inner" />
              </>
            ) : null}

            {/* Divider dots at 9 and 3 o'clock */}
            <circle cx="13" cy="50" r="1.4" fill="currentColor" />
            <circle cx="87" cy="50" r="1.4" fill="currentColor" />

            {/* Top arc: OVERSEAS */}
            <text
              fontSize="7.4"
              letterSpacing="1.1"
              fill="currentColor"
              className="postmark__ring-text"
              data-postmark-text="brand"
            >
              <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
                OVERSEAS
              </textPath>
            </text>

            {/* Bottom arc: ISO date with wide digits */}
            <text
              fontSize="7.2"
              letterSpacing="0.55"
              fill="currentColor"
              className="postmark__ring-text"
              data-postmark-text="date"
            >
              <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
                {date}
              </textPath>
            </text>

            {/* Centre verdict label, sized cleanly per template (no textLength) */}
            {status === "partly" ? (
              <text
                x="50"
                y="47.5"
                textAnchor="middle"
                fontSize="10"
                letterSpacing="0.15"
                fill="currentColor"
                className="postmark__centre-text"
                data-postmark-text="label"
              >
                <tspan x="50" dy="0">Partly</tspan>
                <tspan x="50" dy="11.5">met</tspan>
              </text>
            ) : status === "unknown" ? (
              <text
                x="50"
                y="53.5"
                textAnchor="middle"
                fontSize="9.6"
                letterSpacing="0.1"
                fill="currentColor"
                className="postmark__centre-text"
                data-postmark-text="label"
              >
                {svgLabel}
              </text>
            ) : (
              <text
                x="50"
                y="54.5"
                textAnchor="middle"
                fontSize="13.5"
                letterSpacing="0.2"
                fill="currentColor"
                className="postmark__centre-text"
                data-postmark-text="label"
              >
                {svgLabel}
              </text>
            )}
          </g>
        )}
      </svg>
    </span>
  );
}
