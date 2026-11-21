import { t } from "@/lib/i18n";
import { c, conditionLabel, formatStaleDays, verdictLabel } from "./copy";
import { Postmark } from "./Postmark";
import { StampArtwork } from "./StampArtwork";
import type {
  StampCondition,
  StoredStampMotif,
  StoredStampPalette,
  VerdictStatus,
} from "./types";

export interface StampPostmarkData {
  status: VerdictStatus;
  date?: string;
}

export interface StampCardProps {
  schemeId: string;
  /** Scheme short title rendered in Source Serif 4 (never Pixelify Sans). */
  title: string;
  /** Optional BCP-47 lang tag for non-English scheme names (e.g. "tr" for Türkiye Scholarships). */
  titleLang?: string;
  /** Plain country text rendered in IM Fell English Regular (min 17px). */
  countryText: string;
  /** Stamp condition (open, closing_soon, expected, closed, unconfirmed). */
  condition: StampCondition;
  /** Human-readable condition line shown on --gum below the vignette (e.g. "Open until 2027-02-15"). */
  conditionText?: string;
  /** Number of encoded rules (denomination numeral). Pass 0 with listingOnly=true for Tier C. */
  encodedRulesCount: number;
  /** Number of rules verified by a person ("N verified by a person"). */
  verifiedCount: number;
  /** Tier C listing-only stamp: renders engraved em-dash "—" and "Listing only, no rules encoded". */
  listingOnly?: boolean;
  /** Optional stored palette/motif/seed overrides (clamped to v1 3 palettes x 4 motifs). */
  palette?: StoredStampPalette;
  motif?: StoredStampMotif;
  seed?: number;
  /** Optional struck postmark rendered strictly on the gum-white postmark field (>= 56x56px), never on the vignette. */
  postmark?: StampPostmarkData | null;
  /** Step 5b slot: corner slip "Source changed, re-verify pending" + dashed frame. */
  sourceChanged?: boolean;
  /** Step 5b slot: shows "Not re-read for N days" when > 180. */
  staleDays?: number | null;
  /** Step 3/5 slot: "Out of date" badge slip when dossier changed since check. */
  outOfDate?: boolean;
  /** Interactive handler: renders the entire card as a button (>= 44x44px hit target). */
  onClick?: () => void;
  /** Interactive link: renders the entire card as an anchor (>= 44x44px hit target). */
  href?: string;
  className?: string;
  testId?: string;
}

/**
 * StampCard (desain.md §8.5, §9.1; spec §0.5):
 * Perforated postage stamp with procedural v1 vignette, IM Fell country & numeral,
 * Source Serif 4 title, gum-white postmark field (>= 56x56px), and optional Steps 3 & 5b slots.
 * Place inside a --parch container (.stamp-tray) so perforations read cleanly.
 */
export function StampCard({
  schemeId,
  title,
  titleLang,
  countryText,
  condition,
  conditionText,
  encodedRulesCount,
  verifiedCount,
  listingOnly = false,
  palette,
  motif,
  seed,
  postmark,
  sourceChanged = false,
  staleDays = null,
  outOfDate = false,
  onClick,
  href,
  className,
  testId,
}: StampCardProps) {
  const condLabel = conditionLabel(condition);
  const resolvedConditionText =
    conditionText ?? c(`condition.defaultLine.${condition}`);

  const isDashed =
    condition === "expected" ||
    condition === "unconfirmed" ||
    sourceChanged ||
    (!listingOnly && encodedRulesCount > 0 && verifiedCount === 0);

  const isInteractive = Boolean(onClick || href);
  const showStale = typeof staleDays === "number" && staleDays > 180;

  // Accessible name per spec §0.5 & desain.md §9.1
  const baseAccessibleName = listingOnly
    ? `${title}, ${c("stamp.listingOnlyA11y")}, condition ${condLabel}`
    : `${title}, ${countryText}, ${t("rules.count", { count: encodedRulesCount })}, ${t("stamps.verified", { count: verifiedCount })}, condition ${condLabel}`;

  const extraA11yParts: string[] = [];
  if (postmark) extraA11yParts.push(`postmark ${verdictLabel(postmark.status)}`);
  if (sourceChanged) extraA11yParts.push(c("stamp.sourceChanged"));
  if (outOfDate) extraA11yParts.push(c("stamp.outOfDate"));
  const accessibleName =
    extraA11yParts.length > 0
      ? `${baseAccessibleName}, ${extraA11yParts.join(", ")}`
      : baseAccessibleName;

  const cardClasses = [
    "stamp-card",
    `stamp-card--${condition}`,
    isDashed ? "stamp-card--dashed" : "",
    isInteractive ? "stamp-card--interactive" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const innerFace = (
    <span className="stamp-card__face" aria-hidden={isInteractive ? true : undefined}>
      {/* Optional corner slips (Steps 3 & 5b) */}
      {sourceChanged || outOfDate || showStale ? (
        <span className="stamp-card__slips">
          {sourceChanged ? (
            <span className="stamp-card__corner-slip" data-testid="source-changed-slip">
              {c("stamp.sourceChanged")}
            </span>
          ) : null}
          {showStale ? (
            <span className="stamp-card__corner-slip" data-testid="stamp-stale">
              {formatStaleDays(staleDays)}
            </span>
          ) : null}
          {outOfDate ? (
            <span className="stamp-card__out-of-date" data-testid="stamp-out-of-date">
              {c("stamp.outOfDate")}
            </span>
          ) : null}
        </span>
      ) : null}

      {/* Top line: country text in IM Fell English + condition text */}
      <span className="stamp-card__header">
        <span className="stamp-card__country">{countryText}</span>
        <span className="stamp-card__condition-tag">{condLabel}</span>
      </span>

      {/* Vignette: procedural SVG v1; killer bars & watermark clipped strictly inside */}
      <span className="stamp-card__vignette">
        <StampArtwork
          schemeId={schemeId}
          palette={palette}
          motif={motif}
          seed={seed}
          showKillerBars={condition === "closed"}
          showUnverifiedWatermark={condition === "unconfirmed"}
        />
      </span>

      {/* Written condition line always on --gum outside the vignette */}
      <span className="stamp-card__condition-line">{resolvedConditionText}</span>

      {/* Bottom line: scheme title (Source Serif 4) + denomination numeral / em-dash */}
      <span className="stamp-card__bottom">
        <span className="stamp-card__meta">
          <span className="stamp-card__title" lang={titleLang}>
            {title}
          </span>
          <span className="stamp-card__verified-caption">
            {listingOnly
              ? c("stamp.listingOnlyCaption")
              : t("stamps.verified", { count: verifiedCount })}
          </span>
        </span>
        <span className="stamp-card__numeral-block">
          <span className="stamp-card__numeral" aria-hidden="true">
            {listingOnly ? "—" : encodedRulesCount}
          </span>
          {!listingOnly ? (
            <span className="stamp-card__numeral-label">
              {t("rules.count", { count: encodedRulesCount })}
            </span>
          ) : null}
        </span>
      </span>

      {/* Dedicated gum-white postmark field (>= 56x56px), strictly separate from the vignette */}
      <span className="stamp-card__postmark-strip" data-postmark-field="gum">
        <span className="stamp-card__postmark-hint">
          {postmark
            ? `${verdictLabel(postmark.status)}${postmark.date ? ` (${postmark.date})` : ""}`
            : c("stamp.postmarkFieldHint")}
        </span>
        <span className="stamp-card__postmark-slot">
          {postmark ? (
            <Postmark
              status={postmark.status}
              date={postmark.date}
              size="sm"
              surface="gum"
              decorative={isInteractive}
            />
          ) : null}
        </span>
      </span>
    </span>
  );

  if (href) {
    return (
      <div className={cardClasses} data-testid={testId} data-stamp-condition={condition}>
        <a href={href} className="stamp-card__trigger">
          <span className="sr-only">{accessibleName}</span>
          {innerFace}
        </a>
      </div>
    );
  }

  if (onClick) {
    return (
      <div className={cardClasses} data-testid={testId} data-stamp-condition={condition}>
        <button
          type="button"
          className="stamp-card__trigger"
          onClick={onClick}
        >
          <span className="sr-only">{accessibleName}</span>
          {innerFace}
        </button>
      </div>
    );
  }

  return (
    <article
      className={cardClasses}
      aria-label={accessibleName}
      data-testid={testId}
      data-stamp-condition={condition}
    >
      {innerFace}
    </article>
  );
}
