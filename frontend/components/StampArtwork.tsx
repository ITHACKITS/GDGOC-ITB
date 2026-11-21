import { useId } from "react";
import type { StoredStampMotif, StoredStampPalette, V1StampMotif, V1StampPalette } from "./types";
import { c } from "./copy";

/** Deterministic FNV-1a 32-bit hash matching spec §0.12 deriveStamp(id). */
export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

const V1_PALETTES: readonly V1StampPalette[] = ["sage", "rose", "navy"];
const V1_MOTIFS: readonly V1StampMotif[] = ["sea", "mountain", "skyline", "plain"];

/** Clamp table from desain.md §11.2 (cut line A: 3 palettes). */
export function clampPalette(palette: StoredStampPalette): V1StampPalette {
  switch (palette) {
    case "sage":
    case "mustard":
      return "sage";
    case "rose":
    case "plum":
      return "rose";
    case "navy":
    case "teal":
      return "navy";
  }
}

/** Clamp table from desain.md §11.2 (cut line A: 4 motifs). */
export function clampMotif(motif: StoredStampMotif): V1StampMotif {
  switch (motif) {
    case "sea":
    case "island":
    case "coast":
      return "sea";
    case "mountain":
    case "forest":
      return "mountain";
    case "skyline":
    case "river":
    case "campus":
      return "skyline";
    case "plain":
    case "desert":
      return "plain";
  }
}

export interface DerivedStampVisual {
  palette: V1StampPalette;
  motif: V1StampMotif;
  frameStyle: 1;
  seed: number;
  hatchAngle: 45 | -45;
  hatchStep: 5 | 7;
  sunX: number;
  horizonShift: number;
}

export function deriveStampVisual(
  schemeId: string,
  overrides?: {
    palette?: StoredStampPalette;
    motif?: StoredStampMotif;
    seed?: number;
  },
): DerivedStampVisual {
  const seed = overrides?.seed ?? fnv1a32(schemeId);
  const palette = overrides?.palette
    ? clampPalette(overrides.palette)
    : V1_PALETTES[seed % V1_PALETTES.length];
  const motif = overrides?.motif
    ? clampMotif(overrides.motif)
    : V1_MOTIFS[(seed >>> 4) % V1_MOTIFS.length];
  const hatchAngle: 45 | -45 = (seed & 1) === 0 ? 45 : -45;
  const hatchStep: 5 | 7 = ((seed >>> 1) & 1) === 0 ? 5 : 7;
  const sunX = 34 + ((seed >>> 8) % 92);
  const horizonShift = (((seed >>> 12) % 5) - 2) * 2;

  return {
    palette,
    motif,
    frameStyle: 1,
    seed,
    hatchAngle,
    hatchStep,
    sunX,
    horizonShift,
  };
}

interface PaletteTokens {
  sky: string;
  band: string;
  deep: string;
  accent: string;
  line: string;
}

const PALETTE_MAP: Record<V1StampPalette, PaletteTokens> = {
  sage: {
    sky: "var(--parch)",
    band: "var(--sage-fill)",
    deep: "var(--harbour-deep)",
    accent: "var(--mustard)",
    line: "var(--ink)",
  },
  rose: {
    sky: "var(--paper)",
    band: "var(--rose-fill)",
    deep: "var(--cancel-ink)",
    accent: "var(--parch)",
    line: "var(--ink)",
  },
  navy: {
    sky: "var(--parch)",
    band: "var(--harbour)",
    deep: "var(--harbour-deep)",
    accent: "var(--mustard)",
    line: "var(--ink)",
  },
};

export interface StampArtworkProps {
  schemeId: string;
  palette?: StoredStampPalette;
  motif?: StoredStampMotif;
  seed?: number;
  /** Draws wavy killer bars clipped strictly inside the vignette (desain.md §8.5, closed cycles only). */
  showKillerBars?: boolean;
  /** Draws a subtle engraved "Unverified" diagonal watermark band inside the vignette (unconfirmed cycles). */
  showUnverifiedWatermark?: boolean;
  className?: string;
}

/**
 * Minimal procedural stamp generator v1 (desain.md §11.2):
 * 1 engraved frame style, 3 palettes (sage, rose, navy), 4 original motifs (sea, mountain, skyline, plain),
 * 2 visual layers + pattern-based engraved hatching (zero individual hatch lines), deterministic by schemeId/seed.
 */
export function StampArtwork({
  schemeId,
  palette,
  motif,
  seed,
  showKillerBars = false,
  showUnverifiedWatermark = false,
  className,
}: StampArtworkProps) {
  const reactId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const visual = deriveStampVisual(schemeId, { palette, motif, seed });
  const colors = PALETTE_MAP[visual.palette];
  const hatchId = `stamp-hatch-${reactId}`;
  const killerId = `stamp-killer-${reactId}`;
  const clipId = `stamp-clip-${reactId}`;
  const hy = 66 + visual.horizonShift;

  return (
    <svg
      viewBox="0 0 160 120"
      className={className ? `stamp-artwork ${className}` : "stamp-artwork"}
      aria-hidden="true"
      focusable="false"
      data-stamp-palette={visual.palette}
      data-stamp-motif={visual.motif}
      data-stamp-frame="1"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="6" y="6" width="148" height="108" />
        </clipPath>
        <pattern
          id={hatchId}
          width={visual.hatchStep}
          height={visual.hatchStep}
          patternUnits="userSpaceOnUse"
          patternTransform={`rotate(${visual.hatchAngle})`}
        >
          <line x1="0" y1="0" x2="0" y2={visual.hatchStep} stroke={colors.line} strokeWidth="0.9" opacity="0.28" />
        </pattern>
        {showKillerBars ? (
          <pattern id={killerId} width="24" height="11" patternUnits="userSpaceOnUse">
            <path d="M0 5.5 Q6 1 12 5.5 T24 5.5" fill="none" stroke="var(--cancel-ink)" strokeWidth="2" />
          </pattern>
        ) : null}
      </defs>

      {/* Outer gum backing */}
      <rect x="0" y="0" width="160" height="120" fill="var(--gum)" />

      {/* Clipped 2-layer vignette */}
      <g clipPath={`url(#${clipId})`}>
        {/* Layer 1: Sky ground + engraved sky hatching + sun/beacon disc */}
        <rect x="6" y="6" width="148" height="108" fill={colors.sky} />
        <rect x="6" y="6" width="148" height={hy - 6} fill={`url(#${hatchId})`} />
        <circle cx={visual.sunX} cy="34" r="12" fill={colors.accent} stroke={colors.line} strokeWidth="1.2" />

        {/* Layer 2: Procedural motif foreground */}
        {visual.motif === "sea" ? (
          <g>
            <path
              d={`M6 ${hy} Q38 ${hy - 7} 76 ${hy - 1} T154 ${hy - 4} L154 114 L6 114 Z`}
              fill={colors.band}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <path
              d={`M6 ${hy + 17} Q46 ${hy + 10} 86 ${hy + 17} T154 ${hy + 15} L154 114 L6 114 Z`}
              fill={colors.deep}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <path
              d={`M6 ${hy + 17} Q46 ${hy + 10} 86 ${hy + 17} T154 ${hy + 15} L154 114 L6 114 Z`}
              fill={`url(#${hatchId})`}
            />
            {/* Generic stylized maritime hull & twin sails (never a real landmark) */}
            <path
              d={`M48 ${hy + 3} L86 ${hy + 3} L80 ${hy + 10} L54 ${hy + 10} Z`}
              fill={colors.accent}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <path
              d={`M66 ${hy + 3} L66 ${hy - 22} L80 ${hy - 2} Z M63 ${hy + 3} L63 ${hy - 16} L52 ${hy - 1} Z`}
              fill="var(--gum)"
              stroke={colors.line}
              strokeWidth="1.1"
            />
          </g>
        ) : null}

        {visual.motif === "mountain" ? (
          <g>
            <path
              d={`M6 ${hy + 12} L42 ${hy - 26} L76 ${hy + 4} L112 ${hy - 30} L154 ${hy + 10} L154 114 L6 114 Z`}
              fill={colors.band}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            {/* Engraved shadow slope */}
            <path
              d={`M42 ${hy - 26} L58 ${hy + 10} L76 ${hy + 4} Z M112 ${hy - 30} L128 ${hy + 10} L154 ${hy + 10} Z`}
              fill={colors.deep}
              stroke={colors.line}
              strokeWidth="1"
            />
            <path
              d={`M6 ${hy + 16} Q54 ${hy + 6} 102 ${hy + 15} T154 ${hy + 12} L154 114 L6 114 Z`}
              fill={colors.deep}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <rect x="6" y={hy + 14} width="148" height="40" fill={`url(#${hatchId})`} />
          </g>
        ) : null}

        {visual.motif === "skyline" ? (
          <g>
            {/* Generic harbour roofs & arched viaduct (never a national landmark) */}
            <path
              d={`M6 ${hy + 8} L6 ${hy - 10} L22 ${hy - 20} L38 ${hy - 10} L38 ${hy - 4} L48 ${hy - 4} L48 ${hy - 26} L62 ${hy - 26} L62 ${hy - 8} L74 ${hy - 8} L74 ${hy - 18} L94 ${hy - 18} L94 ${hy - 6} L106 ${hy - 6} L106 ${hy - 22} L124 ${hy - 14} L124 ${hy - 8} L154 ${hy - 8} L154 114 L6 114 Z`}
              fill={colors.band}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <rect x="6" y={hy + 10} width="148" height="44" fill={colors.deep} stroke={colors.line} strokeWidth="1.2" />
            <path
              d={`M18 ${hy + 28} A10 10 0 0 1 38 ${hy + 28} M52 ${hy + 28} A10 10 0 0 1 72 ${hy + 28} M86 ${hy + 28} A10 10 0 0 1 106 ${hy + 28} M120 ${hy + 28} A10 10 0 0 1 140 ${hy + 28}`}
              fill="var(--gum)"
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <rect x="6" y={hy + 10} width="148" height="44" fill={`url(#${hatchId})`} />
          </g>
        ) : null}

        {visual.motif === "plain" ? (
          <g>
            <path
              d={`M6 ${hy + 2} Q62 ${hy - 8} 154 ${hy + 4} L154 114 L6 114 Z`}
              fill={colors.band}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            <path
              d={`M6 ${hy + 22} Q78 ${hy + 12} 154 ${hy + 20} L154 114 L6 114 Z`}
              fill={colors.deep}
              stroke={colors.line}
              strokeWidth="1.2"
            />
            {/* Winding postal road across the plain */}
            <path
              d={`M96 ${hy + 1} Q70 ${hy + 16} 88 ${hy + 32} T56 114 L36 114 Q74 ${hy + 30} 62 ${hy + 14} Q84 ${hy + 4} 92 ${hy + 1} Z`}
              fill={colors.accent}
              stroke={colors.line}
              strokeWidth="1.1"
            />
            {/* Stylized lone windbreak tree */}
            <line x1="36" y1={hy + 4} x2="36" y2={hy - 12} stroke={colors.line} strokeWidth="2" />
            <circle cx="36" cy={hy - 16} r="8" fill={colors.deep} stroke={colors.line} strokeWidth="1.2" />
            <rect x="6" y={hy + 20} width="148" height="36" fill={`url(#${hatchId})`} />
          </g>
        ) : null}

        {/* Wavy killer bars for closed cycle — clipped strictly to vignette */}
        {showKillerBars ? (
          <rect x="6" y="6" width="148" height="108" fill={`url(#${killerId})`} opacity="0.85" />
        ) : null}

        {/* Diagonal engraved watermark for unconfirmed cycle — decorative inside vignette only */}
        {showUnverifiedWatermark ? (
          <g transform="rotate(-18 80 60)">
            <rect x="-10" y="48" width="180" height="24" fill="var(--gum)" opacity="0.92" stroke="var(--ink-soft)" strokeWidth="1" strokeDasharray="4 3" />
            <text
              x="80"
              y="64"
              textAnchor="middle"
              fill="var(--ink)"
              fontSize="11"
              fontWeight="700"
              letterSpacing="1.6"
              className="postmark__centre-text"
            >
              {c("stamp.unverifiedWatermark").toUpperCase()}
            </text>
          </g>
        ) : null}
      </g>

      {/* Frame Style 1: Engraved double-rule border with corner registration ticks */}
      <rect x="3" y="3" width="154" height="114" fill="none" stroke={colors.line} strokeWidth="1.5" />
      <rect x="6" y="6" width="148" height="108" fill="none" stroke={colors.line} strokeWidth="0.9" />
      <path
        d="M3 13 L13 3 M147 3 L157 13 M3 107 L13 117 M147 117 L157 107"
        fill="none"
        stroke={colors.line}
        strokeWidth="1.1"
      />
    </svg>
  );
}
