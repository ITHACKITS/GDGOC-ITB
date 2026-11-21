"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { t } from "@/lib/i18n";
import { ROSTER_AGENTS, type RosterStationId } from "./hall-helpers";

export type HallHotspotId = RosterStationId | "drawer" | "album";

export interface HallSceneProps {
  /** Number of saved checks in this browser (updates Inspector/Planner live desk state). */
  checksCount: number;
  /** Number of stamps mounted in the album. */
  albumCount: number;
  /** Number of shipped stamps (15). */
  totalStampsCount: number;
  /** Number of simulated changed schemes (5). */
  changedSchemesCount: number;
  /** Verified rule count (0) and total rules (68) for Lighthouse plaque. */
  verifiedRuleCount: number;
  totalRuleCount: number;
  /** Number of unchecked sources (20). */
  uncheckedSourcesCount: number;
  /** Active station/place id if any. */
  activeTarget?: string;
  onSelectStation: (stationId: RosterStationId) => void;
  onOpenDrawer: () => void;
  onOpenAlbum: () => void;
}

interface HotspotMeta {
  readonly id: HallHotspotId;
  readonly name: string;
  readonly place: string;
  readonly capability: "Rules engine" | "AI assistant" | null;
  readonly stateText: string;
  readonly shuttered: boolean;
  readonly onActivate: () => void;
}

/**
 * Step 6 — Static Harbour Sorting Hall (desain.md §3, §4.1–§4.4; spec §0.15 Step 6).
 *
 * Original engraved-style isometric SVG room (strictly on-palette tokens, <pattern> fills,
 * single recoloured clerk <symbol>, well under the 1,500 rendered SVG element cap) paired with
 * 9 real semantic <button> hotspots in desain.md §4.4 roster-then-places order with roving
 * tabindex and >= 44x44 CSS px hit areas at 1100, 1280 and 1440 px.
 */
export function HallScene({
  checksCount,
  albumCount,
  totalStampsCount,
  changedSchemesCount,
  verifiedRuleCount,
  totalRuleCount,
  uncheckedSourcesCount,
  activeTarget,
  onSelectStation,
  onOpenDrawer,
  onOpenAlbum,
}: HallSceneProps) {
  const [focusedIndex, setFocusedIndex] = useState(0);
  const hotspotRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Build hotspots in exact desain.md §4.4 order:
  // Postmaster, Inspector, Planner, Telegraphist, Examiner, Cartographer, Consul, then Drawer, Album.
  const hotspots: HotspotMeta[] = [
    ...ROSTER_AGENTS.map((agent): HotspotMeta => {
      let stateText: string;
      if (agent.shuttered) {
        stateText = t("roster.notOpenYet");
      } else if (agent.id === "inspector") {
        stateText = checksCount > 0 ? `Checked (${checksCount})` : "Ready";
      } else if (agent.id === "planner") {
        stateText = checksCount > 0 ? "Ready" : t("roster.state.waiting");
      } else {
        stateText = "Ready";
      }

      return {
        id: agent.id,
        name: agent.name,
        place: agent.place,
        capability: agent.capability,
        stateText,
        shuttered: agent.shuttered,
        onActivate: () => onSelectStation(agent.id),
      };
    }),
    {
      id: "drawer",
      name: t("drawer.title"),
      place: "Stamp Cabinet",
      capability: null,
      stateText:
        changedSchemesCount > 0
          ? `${totalStampsCount} stamps (${changedSchemesCount} source changed)`
          : `${totalStampsCount} stamps`,
      shuttered: false,
      onActivate: onOpenDrawer,
    },
    {
      id: "album",
      name: t("album.title"),
      place: "Album Lectern",
      capability: null,
      stateText: `${albumCount} mounted`,
      shuttered: false,
      onActivate: onOpenAlbum,
    },
  ];

  function handleHotspotKeyDown(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % hotspots.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + hotspots.length) % hotspots.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = hotspots.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setFocusedIndex(nextIndex);
      hotspotRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div className="hall-scene-shell" data-testid="hall-scene">
      {/* Live Lighthouse data-freshness plaque above the stage */}
      <div className="hall-scene-plaque" data-testid="hall-lighthouse-plaque">
        <p className="hall-scene-plaque__item">
          <span className="hall-scene-plaque__beacon" aria-hidden="true" />
          <strong>Lighthouse freshness:</strong>{" "}
          {`${verifiedRuleCount} of ${totalRuleCount} rules verified by a person`}
        </p>
        <p className="hall-scene-plaque__item">
          {`${changedSchemesCount} simulated source changes pending re-verify · ${uncheckedSourcesCount} sources unchecked`}
        </p>
      </div>

      {/* Single aspect-ratio stage wrapper containing SVG art + semantic HTML hotspot overlay */}
      <div className="hall-stage">
        <div className="hall-stage__canvas">
          <svg
            viewBox="0 0 1100 760"
            className="hall-scene-svg"
            aria-hidden="true"
            focusable="false"
            data-testid="hall-scene-svg"
          >
            <defs>
              {/* Engraved parquet & sorting-hall tile floor pattern (replaces hundreds of rects) */}
              <pattern
                id="hall-floor-tiles"
                width="48"
                height="24"
                patternUnits="userSpaceOnUse"
              >
                <rect width="48" height="24" fill="var(--parch-2)" />
                <path
                  d="M0 12 L24 0 L48 12 L24 24 Z"
                  fill="var(--parch)"
                  fillOpacity="0.45"
                  stroke="var(--ink-soft)"
                  strokeWidth="0.7"
                  strokeOpacity="0.35"
                />
                <line
                  x1="24"
                  y1="0"
                  x2="24"
                  y2="24"
                  stroke="var(--ink-soft)"
                  strokeWidth="0.5"
                  strokeOpacity="0.22"
                />
              </pattern>

              {/* 45-degree engraved intaglio hatching for wall shading */}
              <pattern
                id="hall-wall-hatch"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--ink-soft)"
                  strokeWidth="0.9"
                  strokeOpacity="0.18"
                />
              </pattern>

              {/* Harbour water engraved wave lines */}
              <pattern
                id="hall-sea-waves"
                width="28"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <rect width="28" height="10" fill="var(--harbour)" />
                <path
                  d="M0 5 Q7 2 14 5 T28 5"
                  fill="none"
                  stroke="var(--parch)"
                  strokeWidth="1"
                  strokeOpacity="0.35"
                />
              </pattern>

              {/* Wooden roll-down shutter slats for inactive/planned desks */}
              <pattern
                id="hall-shutter-slats"
                width="16"
                height="7"
                patternUnits="userSpaceOnUse"
              >
                <rect width="16" height="7" fill="var(--parch-2)" />
                <line
                  x1="0"
                  y1="3.5"
                  x2="16"
                  y2="3.5"
                  stroke="var(--ink-soft)"
                  strokeWidth="1.2"
                />
              </pattern>

              {/* Single original clerk silhouette template (recoloured per role via currentColor; never implies human reviewer) */}
              <symbol id="hall-clerk-body" viewBox="0 0 44 52">
                <path
                  d="M8 48 C8 34 14 29 22 29 C30 29 36 34 36 48 Z"
                  fill="currentColor"
                  stroke="var(--ink)"
                  strokeWidth="1.8"
                />
                <path
                  d="M17 30 L22 37 L27 30"
                  fill="var(--gum)"
                  stroke="var(--ink)"
                  strokeWidth="1.2"
                />
                <circle
                  cx="22"
                  cy="20"
                  r="8"
                  fill="var(--parch)"
                  stroke="var(--ink)"
                  strokeWidth="1.8"
                />
                <path
                  d="M13 17 C13 11 31 11 31 17 Z"
                  fill="currentColor"
                  stroke="var(--ink)"
                  strokeWidth="1.6"
                />
                <path
                  d="M12 17 L33 17 L35 20 L14 19 Z"
                  fill="var(--harbour-deep)"
                  stroke="var(--ink)"
                  strokeWidth="1.2"
                />
              </symbol>

              {/* Reusable ceiling pendant brass lamp */}
              <symbol id="hall-pendant-lamp" viewBox="0 0 40 44">
                <line x1="20" y1="0" x2="20" y2="20" stroke="var(--ink)" strokeWidth="2" />
                <path
                  d="M6 32 C8 22 32 22 34 32 Z"
                  fill="var(--mustard)"
                  stroke="var(--ink)"
                  strokeWidth="1.8"
                />
                <ellipse
                  cx="20"
                  cy="33"
                  rx="10"
                  ry="3.5"
                  fill="var(--partly-fill)"
                  stroke="var(--ink)"
                  strokeWidth="1.2"
                />
              </symbol>
            </defs>

            {/* ---------- LAYER 1: Architectural Room Shell & Floor ---------- */}
            <g className="hall-layer-shell">
              {/* Outer background ground */}
              <rect x="0" y="0" width="1100" height="760" fill="var(--harbour-deep)" />

              {/* Back sorting-hall wall */}
              <polygon
                points="150,36 1054,36 1054,232 150,232"
                fill="var(--parch)"
                stroke="var(--ink)"
                strokeWidth="2.5"
              />
              <rect x="150" y="36" width="904" height="114" fill="url(#hall-wall-hatch)" />
              {/* Lower timber wainscot along back wall */}
              <rect
                x="150"
                y="150"
                width="904"
                height="82"
                fill="var(--parch-2)"
                stroke="var(--ink-soft)"
                strokeWidth="2"
              />
              <line x1="150" y1="150" x2="1054" y2="150" stroke="var(--ink)" strokeWidth="3" />

              {/* Left angled harbour window wall */}
              <polygon
                points="36,112 150,36 150,232 36,650"
                fill="var(--parch)"
                stroke="var(--ink)"
                strokeWidth="2.5"
              />
              <polygon
                points="36,420 150,150 150,232 36,650"
                fill="var(--parch-2)"
                stroke="var(--ink-soft)"
                strokeWidth="1.5"
              />

              {/* Sorting hall tiled parquet floor (trapezoidal isometric deck) */}
              <polygon
                points="150,232 1054,232 1054,724 36,724 36,650"
                fill="url(#hall-floor-tiles)"
                stroke="var(--ink)"
                strokeWidth="2.5"
              />

              {/* Subtle central floor carpet runner guiding from door to counter */}
              <polygon
                points="430,275 670,275 730,685 370,685"
                fill="var(--harbour)"
                fillOpacity="0.14"
                stroke="var(--harbour)"
                strokeWidth="1.5"
                strokeDasharray="6 4"
              />

              {/* Right architectural molding & entrance doorway */}
              <line x1="1054" y1="36" x2="1054" y2="724" stroke="var(--ink)" strokeWidth="3" />
              <g transform="translate(972, 650)">
                <rect
                  x="0"
                  y="0"
                  width="74"
                  height="64"
                  fill="var(--harbour)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <rect
                  x="8"
                  y="8"
                  width="26"
                  height="54"
                  fill="var(--mustard)"
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                />
                <rect
                  x="40"
                  y="8"
                  width="26"
                  height="54"
                  fill="var(--mustard)"
                  stroke="var(--ink)"
                  strokeWidth="1.5"
                />
                <circle cx="30" cy="36" r="2.2" fill="var(--ink)" />
                <circle cx="44" cy="36" r="2.2" fill="var(--ink)" />
              </g>

              {/* Potted coastal plant beside entrance */}
              <g transform="translate(1004, 578)">
                <path
                  d="M8 38 L32 38 L28 56 L12 56 Z"
                  fill="var(--rose-fill)"
                  stroke="var(--ink)"
                  strokeWidth="1.6"
                />
                <path
                  d="M20 38 C10 28 6 18 14 14 C18 22 20 28 20 38 Z M20 38 C30 28 36 18 28 12 C23 20 21 28 20 38 Z M20 38 C18 24 18 12 20 6 C23 14 22 26 20 38 Z"
                  fill="var(--sage-fill)"
                  stroke="var(--ink)"
                  strokeWidth="1.4"
                />
              </g>
            </g>

            {/* ---------- LAYER 2: Three Arched Harbour Windows (Sea, Ships, Plane, Lighthouse) ---------- */}
            <g className="hall-layer-windows">
              {/* Window 1 (Upper-left: Sky, Airmail Plane, Lighthouse headland) */}
              <path
                d="M112 100 C112 78 136 68 136 90 L136 226 L112 256 Z"
                fill="var(--paper)"
                stroke="var(--ink)"
                strokeWidth="2.2"
              />
              <path d="M112 178 L136 164 L136 226 L112 256 Z" fill="url(#hall-sea-waves)" />
              {/* Lighthouse silhouette & warm beacon lamp */}
              <path d="M121 158 L127 158 L128 176 L120 176 Z" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
              <circle cx="124" cy="155" r="4" fill="var(--partly-fill)" stroke="var(--partly-ink)" strokeWidth="1.1" />
              <line x1="112" y1="158" x2="136" y2="146" stroke="var(--ink)" strokeWidth="1.4" />

              {/* Window 2 (Mid-left: Sea & Distant Harbour Ship) */}
              <path
                d="M78 158 C78 132 104 120 104 144 L104 334 L78 378 Z"
                fill="var(--paper)"
                stroke="var(--ink)"
                strokeWidth="2.2"
              />
              <path d="M78 260 L104 242 L104 334 L78 378 Z" fill="url(#hall-sea-waves)" />
              {/* Distant airmail plane silhouette */}
              <path d="M84 186 L98 180 L94 186 L99 189 L89 188 Z" fill="var(--harbour)" />
              {/* Distant ship silhouette */}
              <path d="M82 268 L100 264 L97 272 L84 274 Z" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1" />
              <line x1="78" y1="226" x2="104" y2="210" stroke="var(--ink)" strokeWidth="1.4" />

              {/* Window 3 (Lower-left: Harbour Quay & Second Ship) */}
              <path
                d="M46 232 C46 202 70 190 70 216 L70 448 L46 504 Z"
                fill="var(--paper)"
                stroke="var(--ink)"
                strokeWidth="2.2"
              />
              <path d="M46 350 L70 330 L70 448 L46 504 Z" fill="url(#hall-sea-waves)" />
              <path d="M50 368 L66 362 L64 372 L52 374 Z" fill="var(--rose-fill)" stroke="var(--ink)" strokeWidth="1" />
              <line x1="46" y1="312" x2="70" y2="294" stroke="var(--ink)" strokeWidth="1.4" />
            </g>

            {/* ---------- LAYER 3: Back Wall Fixtures (Route Board, Clock, Stamp Cabinet, Sorting Rack) ---------- */}
            <g className="hall-layer-wall-fixtures">
              {/* Route Board behind Telegraph Booth */}
              <g transform="translate(178, 56)">
                <rect
                  x="0"
                  y="0"
                  width="148"
                  height="84"
                  fill="var(--gum)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <rect x="6" y="6" width="136" height="72" fill="var(--paper)" stroke="var(--ink-soft)" strokeWidth="1" />
                <path
                  d="M18 56 Q48 26 78 46 T132 24"
                  fill="none"
                  stroke="var(--airmail-blue)"
                  strokeWidth="2.2"
                  strokeDasharray="5 4"
                />
                <circle cx="18" cy="56" r="4.5" fill="var(--airmail-red)" stroke="var(--ink)" strokeWidth="1.2" />
                <circle cx="58" cy="36" r="4" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.2" />
                <circle cx="98" cy="42" r="4" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.2" />
                <circle cx="132" cy="24" r="4.5" fill="var(--met-ink)" stroke="var(--ink)" strokeWidth="1.2" />
              </g>

              {/* Static post-office wall clock (never auto-updates, WCAG 2.2.2) */}
              <g transform="translate(384, 54)">
                <circle cx="24" cy="24" r="22" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="2.2" />
                <circle cx="24" cy="24" r="17" fill="var(--gum)" stroke="var(--ink-soft)" strokeWidth="1.2" />
                <line x1="24" y1="24" x2="17" y2="17" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="24" y1="24" x2="32" y2="16" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="24" cy="24" r="2" fill="var(--ink)" />
              </g>

              {/* Stamp Drawer Cabinet (back-center, Station: drawer) */}
              <g transform="translate(466, 52)">
                <rect
                  x="0"
                  y="0"
                  width="172"
                  height="118"
                  fill="var(--agent-planner)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                <rect x="8" y="8" width="156" height="102" fill="var(--parch-2)" stroke="var(--ink)" strokeWidth="1.5" />
                {/* 3x3 philatelic apothecary drawers */}
                <rect x="14" y="14" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="64" y="14" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="114" y="14" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="14" y="45" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="64" y="45" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="114" y="45" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="14" y="76" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="64" y="76" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="114" y="76" width="44" height="26" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.2" />
                {/* Brass drawer pulls */}
                <line x1="30" y1="27" x2="42" y2="27" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="80" y1="27" x2="92" y2="27" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="130" y1="27" x2="142" y2="27" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="30" y1="58" x2="42" y2="58" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="80" y1="58" x2="92" y2="58" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="130" y1="58" x2="142" y2="58" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="30" y1="89" x2="42" y2="89" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="80" y1="89" x2="92" y2="89" stroke="var(--partly-ink)" strokeWidth="2.5" />
                <line x1="130" y1="89" x2="142" y2="89" stroke="var(--partly-ink)" strokeWidth="2.5" />
              </g>

              {/* 7-Pigeonhole Sorting Rack behind Verification Bench (Inspector) */}
              <g transform="translate(768, 54)">
                <rect
                  x="0"
                  y="0"
                  width="240"
                  height="94"
                  fill="var(--harbour)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                {/* Top row: 4 cubbies */}
                <rect x="10" y="10" width="50" height="32" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="66" y="10" width="50" height="32" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="122" y="10" width="50" height="32" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="178" y="10" width="52" height="32" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                {/* Bottom row: 3 wide cubbies (total = 7 Sorting Rack areas) */}
                <rect x="10" y="50" width="70" height="34" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="86" y="50" width="70" height="34" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                <rect x="162" y="50" width="68" height="34" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                {/* Paper slips tucked inside pigeonholes */}
                <rect x="16" y="22" width="24" height="16" fill="var(--met-fill)" stroke="var(--met-ink)" strokeWidth="1" />
                <rect x="74" y="20" width="26" height="18" fill="var(--missing-fill)" stroke="var(--missing-ink)" strokeWidth="1" />
                <rect x="130" y="22" width="22" height="16" fill="var(--partly-fill)" stroke="var(--partly-ink)" strokeWidth="1" />
                <rect x="186" y="21" width="24" height="17" fill="var(--unknown-fill)" stroke="var(--unknown-ink)" strokeWidth="1" />
                <rect x="20" y="62" width="32" height="18" fill="var(--paper)" stroke="var(--ink-soft)" strokeWidth="1" />
                <rect x="96" y="62" width="30" height="18" fill="var(--paper)" stroke="var(--ink-soft)" strokeWidth="1" />
                <rect x="172" y="62" width="30" height="18" fill="var(--paper)" stroke="var(--ink-soft)" strokeWidth="1" />
              </g>

              {/* Two hanging brass ceiling pendant lamps */}
              <use href="#hall-pendant-lamp" x="320" y="36" width="40" height="44" />
              <use href="#hall-pendant-lamp" x="686" y="36" width="40" height="44" />
            </g>

            {/* ---------- LAYER 4: Overhead Brass Pneumatic Tubes & Hub ---------- */}
            <g className="hall-layer-tubes">
              {/* Main ceiling tube polylines to active core desks (Inspector, Planner, Telegraphist) */}
              <polyline
                points="550,214 252,214 252,248"
                fill="none"
                stroke="var(--ink)"
                strokeWidth="10"
                strokeLinejoin="round"
              />
              <polyline
                points="550,214 252,214 252,248"
                fill="none"
                stroke="var(--mustard)"
                strokeWidth="5"
                strokeLinejoin="round"
              />

              <polyline
                points="550,214 872,214 872,262"
                fill="none"
                stroke="var(--ink)"
                strokeWidth="10"
                strokeLinejoin="round"
              />
              <polyline
                points="550,214 872,214 872,262"
                fill="none"
                stroke="var(--mustard)"
                strokeWidth="5"
                strokeLinejoin="round"
              />

              <polyline
                points="550,214 724,214 724,412 786,412"
                fill="none"
                stroke="var(--ink)"
                strokeWidth="10"
                strokeLinejoin="round"
              />
              <polyline
                points="550,214 724,214 724,412 786,412"
                fill="none"
                stroke="var(--mustard)"
                strokeWidth="5"
                strokeLinejoin="round"
              />

              {/* Central brass pneumatic tube hub above Postmaster's Counter */}
              <line x1="550" y1="214" x2="550" y2="332" stroke="var(--ink)" strokeWidth="10" />
              <line x1="550" y1="214" x2="550" y2="332" stroke="var(--mustard)" strokeWidth="5" />
              <circle cx="550" cy="214" r="18" fill="var(--harbour)" stroke="var(--ink)" strokeWidth="2.5" />
              <circle cx="550" cy="214" r="9" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.5" />
              {/* Resting brass dossier canister */}
              <rect
                x="541"
                y="264"
                width="18"
                height="28"
                rx="7"
                fill="var(--airmail-red)"
                stroke="var(--ink)"
                strokeWidth="1.8"
              />
              <line x1="542" y1="278" x2="558" y2="278" stroke="var(--gum)" strokeWidth="2.5" />
            </g>

            {/* ---------- LAYER 5: Desk Stations & Props (Aligned with the 9 Hotspots) ---------- */}
            <g className="hall-layer-desks">
              {/* 1. TELEGRAPH BOOTH (Telegraphist — Active, top-left) */}
              <g transform="translate(172, 232)">
                <use
                  href="#hall-clerk-body"
                  x="54"
                  y="-30"
                  width="44"
                  height="52"
                  color="var(--agent-telegraphist)"
                />
                <polygon
                  points="0,20 144,20 156,56 12,56"
                  fill="var(--parch)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <polygon
                  points="12,56 156,56 156,92 12,92"
                  fill="var(--agent-telegraphist)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                {/* Brass telegraph key & coiled paper tape */}
                <rect x="28" y="30" width="32" height="12" fill="var(--harbour)" stroke="var(--ink)" strokeWidth="1.4" />
                <circle cx="44" cy="34" r="4" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.2" />
                <circle cx="108" cy="36" r="11" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.5" />
                <circle cx="108" cy="36" r="4" fill="var(--parch-2)" stroke="var(--ink)" strokeWidth="1" />
              </g>

              {/* 2. VERIFICATION BENCH (Inspector — Active, top-right) */}
              <g transform="translate(788, 246)">
                <use
                  href="#hall-clerk-body"
                  x="64"
                  y="-30"
                  width="44"
                  height="52"
                  color="var(--agent-inspector)"
                />
                <polygon
                  points="0,20 172,20 184,58 12,58"
                  fill="var(--gum)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <polygon
                  points="12,58 184,58 184,96 12,96"
                  fill="var(--agent-inspector)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                {/* Stacked requirement slips, brass loupe & postmark stamp handle */}
                <rect x="26" y="28" width="44" height="22" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.3" />
                <circle cx="96" cy="38" r="9" fill="var(--partly-fill)" stroke="var(--ink)" strokeWidth="1.6" />
                <line x1="103" y1="44" x2="112" y2="51" stroke="var(--ink)" strokeWidth="2.5" />
                <rect x="134" y="26" width="24" height="22" fill="var(--cancel-ink)" stroke="var(--ink)" strokeWidth="1.4" />
              </g>

              {/* 3. DOCUMENT DESK (Examiner — Shuttered, mid-left) */}
              <g transform="translate(140, 386)">
                <polygon
                  points="0,16 148,16 158,48 10,48"
                  fill="var(--parch-2)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                <rect
                  x="10"
                  y="48"
                  width="148"
                  height="48"
                  fill="url(#hall-shutter-slats)"
                  stroke="var(--ink-soft)"
                  strokeWidth="2"
                />
                <rect x="10" y="42" width="148" height="10" fill="var(--agent-examiner)" stroke="var(--ink)" strokeWidth="1.5" />
              </g>

              {/* 4. POSTMASTER'S COUNTER (Postmaster — Shuttered, center) */}
              <g transform="translate(454, 368)">
                <polygon
                  points="0,18 192,18 206,56 14,56"
                  fill="var(--parch)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <rect
                  x="14"
                  y="56"
                  width="192"
                  height="56"
                  fill="url(#hall-shutter-slats)"
                  stroke="var(--ink-soft)"
                  strokeWidth="2"
                />
                <rect x="14" y="48" width="192" height="12" fill="var(--agent-postmaster)" stroke="var(--ink)" strokeWidth="1.6" />
                {/* Brass service bell sitting on closed counter */}
                <path d="M96 36 C96 24 114 24 114 36 Z" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.5" />
                <rect x="92" y="36" width="26" height="5" fill="var(--harbour-deep)" />
              </g>

              {/* 5. PACKING TABLE (Planner — Active, mid-right) */}
              <g transform="translate(788, 412)">
                <use
                  href="#hall-clerk-body"
                  x="64"
                  y="-30"
                  width="44"
                  height="52"
                  color="var(--agent-planner)"
                />
                <polygon
                  points="0,20 172,20 184,58 12,58"
                  fill="var(--parch)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <polygon
                  points="12,58 184,58 184,96 12,96"
                  fill="var(--agent-planner)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                {/* Wrapped airmail parcel with red/blue border stripes + ball of twine */}
                <rect x="28" y="25" width="54" height="26" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.6" />
                <line x1="28" y1="38" x2="82" y2="38" stroke="var(--airmail-red)" strokeWidth="2.5" />
                <line x1="55" y1="25" x2="55" y2="51" stroke="var(--airmail-blue)" strokeWidth="2.5" />
                <circle cx="116" cy="40" r="10" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.5" />
                <rect x="138" y="28" width="26" height="22" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.3" />
              </g>

              {/* 6. CONSULAR WINDOW (Consul — Shuttered, bottom-left) */}
              <g transform="translate(116, 566)">
                <rect
                  x="0"
                  y="0"
                  width="156"
                  height="78"
                  fill="url(#hall-shutter-slats)"
                  stroke="var(--ink-soft)"
                  strokeWidth="2"
                />
                <rect x="0" y="0" width="156" height="14" fill="var(--agent-consul)" stroke="var(--ink)" strokeWidth="1.6" />
                <rect x="-8" y="72" width="172" height="14" fill="var(--parch)" stroke="var(--ink)" strokeWidth="1.8" />
              </g>

              {/* 7. CHART TABLE + GLOBE (Cartographer — Shuttered, bottom-center) */}
              <g transform="translate(446, 564)">
                <polygon
                  points="0,16 176,16 188,50 12,50"
                  fill="var(--parch-2)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                <rect
                  x="12"
                  y="50"
                  width="176"
                  height="46"
                  fill="url(#hall-shutter-slats)"
                  stroke="var(--ink-soft)"
                  strokeWidth="2"
                />
                <rect x="12" y="42" width="176" height="10" fill="var(--agent-cartographer)" stroke="var(--ink)" strokeWidth="1.5" />
                {/* Brass globe silhouette on corner of shuttered table */}
                <circle cx="44" cy="24" r="15" fill="var(--teal-fill)" stroke="var(--ink)" strokeWidth="1.6" />
                <path d="M33 18 Q44 24 55 18 M32 29 Q44 25 56 29" fill="none" stroke="var(--mustard)" strokeWidth="1.3" />
                <line x1="44" y1="39" x2="44" y2="46" stroke="var(--ink)" strokeWidth="2.4" />
              </g>

              {/* 8. STAMP ALBUM LECTERN (Place: album — Active, bottom-right) */}
              <g transform="translate(768, 562)">
                <polygon
                  points="10,20 174,20 186,62 2,62"
                  fill="var(--harbour)"
                  stroke="var(--ink)"
                  strokeWidth="2.2"
                />
                <rect
                  x="22"
                  y="62"
                  width="144"
                  height="38"
                  fill="var(--harbour-deep)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                {/* Open two-page hinged album with miniature mounted stamps */}
                <rect x="26" y="26" width="64" height="30" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.4" />
                <rect x="94" y="26" width="64" height="30" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.4" />
                <rect x="34" y="32" width="18" height="18" fill="var(--sage-fill)" stroke="var(--ink)" strokeWidth="1" />
                <rect x="60" y="32" width="18" height="18" fill="var(--rose-fill)" stroke="var(--ink)" strokeWidth="1" />
                <rect x="104" y="32" width="18" height="18" fill="var(--harbour)" stroke="var(--ink)" strokeWidth="1" />
                <rect x="130" y="32" width="18" height="18" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1" />
              </g>
            </g>
          </svg>
        </div>

        {/* Semantic HTML Hotspot Buttons (NEVER role="application"; roving tabindex in §4.4 order) */}
        <div
          className="hall-hotspot-layer"
          role="group"
          aria-label="Harbour Sorting Hall stations"
          data-testid="hall-stations-group"
        >
          {hotspots.map((spot, index) => {
            const isSelected = activeTarget === spot.id;
            const classes = [
              "hall-hotspot",
              `hall-hotspot--${spot.id}`,
              spot.shuttered ? "hall-hotspot--shuttered" : "hall-hotspot--active",
              isSelected ? "hall-hotspot--selected" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={spot.id}
                ref={(el) => {
                  hotspotRefs.current[index] = el;
                }}
                type="button"
                className={classes}
                tabIndex={focusedIndex === index ? 0 : -1}
                aria-pressed={isSelected}
                onFocus={() => setFocusedIndex(index)}
                onKeyDown={(e) => handleHotspotKeyDown(index, e)}
                onClick={spot.onActivate}
                data-testid={`hall-hotspot-${spot.id}`}
              >
                <span className="hall-hotspot__head">
                  <span className="hall-hotspot__name">{spot.name}</span>
                  <span className="hall-hotspot__badge" aria-hidden="true">
                    {spot.shuttered ? "×" : "•"}
                  </span>
                </span>
                <span className="hall-hotspot__place">
                  {spot.capability ? `${spot.place} · ${spot.capability}` : spot.place}
                </span>
                <span className="hall-hotspot__state">{spot.stateText}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="hall-scene-hint">
        Keyboard: Tab into the hall stations, then use Arrow keys, Home, or End to move between all nine desks and places. Press Enter or Space to open.
      </p>
    </div>
  );
}
