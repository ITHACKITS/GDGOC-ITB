"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AGENT_ROSTER,
  type AgentId,
  type AgentStatusWord,
  type KoiPattern,
  type TabAgentId,
} from "./workspace-runtime";

const PATTERN_HEX: Record<
  KoiPattern,
  { primary: string; secondary: string; fin: string; body: string; outline: string }
> = {
  vermilion: {
    primary: "#E0531F",
    secondary: "#E8B84B",
    fin: "#C87A42",
    body: "#F4ECE0",
    outline: "#090A0D",
  },
  harbour: {
    primary: "#64B5D6",
    secondary: "#379C95",
    fin: "#266D88",
    body: "#F4ECE0",
    outline: "#090A0D",
  },
  teal: {
    primary: "#379C95",
    secondary: "#64B5D6",
    fin: "#55B8B1",
    body: "#F4ECE0",
    outline: "#090A0D",
  },
  gold: {
    primary: "#E8B84B",
    secondary: "#C87A42",
    fin: "#FDE68A",
    body: "#F4ECE0",
    outline: "#090A0D",
  },
};

export function useIsReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const check = () => {
      const mediaReduced =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const rootReduced =
        typeof document !== "undefined" &&
        document.documentElement.getAttribute("data-motion") === "reduced";
      setReduced(Boolean(mediaReduced || rootReduced));
    };
    check();

    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    mq?.addEventListener?.("change", check);

    const obs =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(check)
        : null;
    if (obs && typeof document !== "undefined") {
      obs.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-motion"],
      });
    }

    return () => {
      mq?.removeEventListener?.("change", check);
      obs?.disconnect();
    };
  }, []);

  return reduced;
}

/* ==========================================================================
   1. Crisp 24x24 SVG UI Icons
   ========================================================================== */

export type LucideIconName =
  | "play"
  | "pause"
  | "upload"
  | "check"
  | "close"
  | "chat"
  | "trash"
  | "undo"
  | "list";

export function LucideIcon({
  name,
  size = 20,
}: {
  name: LucideIconName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
    >
      {name === "play" && <polygon points="6 4 20 12 6 20 6 4" />}
      {name === "pause" && (
        <>
          <rect x="6" y="4" width="4" height="16" />
          <rect x="14" y="4" width="4" height="16" />
        </>
      )}
      {name === "upload" && (
        <>
          <path d="M21 15v4H3v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </>
      )}
      {name === "check" && <polyline points="20 6 9 17 4 12" />}
      {name === "close" && (
        <>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </>
      )}
      {name === "chat" && (
        <path d="M21 15H7l-4 4V5h18z" />
      )}
      {name === "trash" && (
        <>
          <polyline points="3 6 5 6 21 6" />
          <path d="M19 6v14H5V6" />
        </>
      )}
      {name === "undo" && (
        <>
          <path d="M3 7v6h6" />
          <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
        </>
      )}
      {name === "list" && (
        <>
          <line x1="8" y1="6" x2="21" y2="6" />
          <line x1="8" y1="12" x2="21" y2="12" />
          <line x1="8" y1="18" x2="21" y2="18" />
          <rect x="3" y="5" width="2" height="2" fill="currentColor" stroke="none" />
          <rect x="3" y="11" width="2" height="2" fill="currentColor" stroke="none" />
          <rect x="3" y="17" width="2" height="2" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}

/* ==========================================================================
   2. 4-Square Pixel Palette Swatch (Dark Pixel-Art Signature)
   ========================================================================== */

export function PostcardPaletteDots({
  orientation = "vertical",
}: {
  orientation?: "vertical" | "horizontal";
}) {
  const swatches = ["#E0531F", "#F4ECE0", "#64B5D6", "#E8B84B"];
  return (
    <span
      className={`pc-palette-dots pc-palette-dots--${orientation}`}
      aria-hidden="true"
    >
      {swatches.map((hex) => (
        <span
          key={hex}
          className="pc-palette-dots__swatch"
          style={{ backgroundColor: hex }}
        />
      ))}
    </span>
  );
}

/* ==========================================================================
   3. Crisp Pixel-Art Mosaic Koi Sprite (Screen 8 Pond, Screen 6 Trigger, Save Flight)
   ========================================================================== */

// 22x13 mosaic koi pixel matrix (P=primary, S=secondary, B=cream body, F=fin, E=eye, .=empty)
const PIXEL_KOI_GRID: readonly string[] = [
  "..........FF..........",
  ".........FFF..........",
  "..FF.....FF...........",
  ".FFF....BBPPBB........",
  "..FF..BBPPPPBBBBBB....",
  "...FFBBPPPSSBBPPPEB...",
  "....FBBPPSSSBBPPPBBW..",
  "...FFBBPPPSSBBPPPEB...",
  "..FF..BBPPPPBBBBBB....",
  ".FFF....BBPPBB........",
  "..FF.....FF...........",
  ".........FFF..........",
  "..........FF..........",
];

export function DriftingKoi({
  pattern = "vermilion",
  size = 156,
  paused = false,
  interactive = true,
  testId = "drifting-koi",
}: {
  pattern?: KoiPattern;
  size?: number;
  paused?: boolean;
  interactive?: boolean;
  testId?: string;
}) {
  const reducedMotion = useIsReducedMotion();
  const wrapRef = useRef<SVGSVGElement | null>(null);
  const [pose, setPose] = useState<{ x: number; y: number; angle: number }>({
    x: 0,
    y: 0,
    angle: -8,
  });

  useEffect(() => {
    if (!interactive || reducedMotion || paused) {
      return;
    }

    const onPointerMove = (e: MouseEvent) => {
      if (typeof document !== "undefined" && document.hidden) return;
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const angle = Math.max(-32, Math.min(32, ((Math.atan2(dy, dx) * 180) / Math.PI) * 0.28));
      const shiftX = Math.max(-14, Math.min(14, dx * 0.032));
      const shiftY = Math.max(-10, Math.min(10, dy * 0.032));
      setPose({ x: shiftX, y: shiftY, angle });
    };

    window.addEventListener("mousemove", onPointerMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onPointerMove);
    };
  }, [interactive, reducedMotion, paused]);

  const colors = PATTERN_HEX[pattern];
  const isStatic = reducedMotion || paused || !interactive;

  const cell = 8;
  const ox = 16;
  const oy = 12;

  return (
    <svg
      ref={wrapRef}
      data-testid={testId}
      data-pattern={pattern}
      data-static={isStatic ? "true" : "false"}
      width={size}
      height={Math.round(size * 0.62)}
      viewBox="0 0 210 130"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Pixel koi (${pattern} pattern)`}
      style={
        isStatic
          ? undefined
          : {
              transform: `translate(${pose.x.toFixed(1)}px, ${pose.y.toFixed(1)}px) rotate(${pose.angle.toFixed(1)}deg)`,
              transition: "transform 280ms ease-out",
            }
      }
    >
      {/* Subtle pixel-stepped water ripple bracket accents */}
      <rect x="28" y="6" width="16" height="2" fill="#64B5D6" fillOpacity="0.35" />
      <rect x="52" y="4" width="24" height="2" fill="#64B5D6" fillOpacity="0.25" />
      <rect x="140" y="6" width="18" height="2" fill="#379C95" fillOpacity="0.35" />
      <rect x="36" y="120" width="22" height="2" fill="#379C95" fillOpacity="0.3" />
      <rect x="132" y="122" width="26" height="2" fill="#64B5D6" fillOpacity="0.28" />

      {/* Pixel-art mosaic koi blocks */}
      {PIXEL_KOI_GRID.map((row, ry) =>
        [...row].map((ch, rx) => {
          if (ch === ".") return null;
          const fill =
            ch === "P"
              ? colors.primary
              : ch === "S"
                ? colors.secondary
                : ch === "F"
                  ? colors.fin
                  : ch === "E"
                    ? "#090A0D"
                    : ch === "W"
                      ? "#E8B84B"
                      : colors.body;
          const opacity = ch === "F" ? 0.72 : 0.96;
          return (
            <rect
              key={`${rx}-${ry}`}
              x={ox + rx * cell}
              y={oy + ry * cell}
              width={cell - 1}
              height={cell - 1}
              fill={fill}
              fillOpacity={opacity}
            />
          );
        }),
      )}
    </svg>
  );
}

/** Tiny inline pixel-art koi sprite used beside "Your plans" title & plan cards */
export function PostcardMiniKoi({
  pattern = "vermilion",
  size = 28,
}: {
  pattern?: KoiPattern;
  size?: number;
}) {
  const colors = PATTERN_HEX[pattern];
  return (
    <svg
      width={size}
      height={Math.round(size * 0.65)}
      viewBox="0 0 40 26"
      shapeRendering="crispEdges"
      aria-hidden="true"
      style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0 }}
    >
      {/* Tail fin pixels */}
      <rect x="2" y="6" width="4" height="4" fill={colors.fin} fillOpacity="0.78" />
      <rect x="6" y="10" width="4" height="6" fill={colors.fin} fillOpacity="0.88" />
      <rect x="2" y="16" width="4" height="4" fill={colors.fin} fillOpacity="0.78" />
      {/* Pectoral fins */}
      <rect x="20" y="2" width="4" height="4" fill={colors.fin} fillOpacity="0.72" />
      <rect x="20" y="20" width="4" height="4" fill={colors.fin} fillOpacity="0.72" />
      {/* Body mosaic */}
      <rect x="10" y="8" width="22" height="10" fill={colors.body} />
      <rect x="32" y="10" width="4" height="6" fill={colors.body} />
      {/* Pattern patches */}
      <rect x="14" y="8" width="6" height="6" fill={colors.secondary} />
      <rect x="22" y="8" width="8" height="10" fill={colors.primary} />
      {/* Eye */}
      <rect x="30" y="10" width="2" height="2" fill="#090A0D" />
    </svg>
  );
}

/* ==========================================================================
   4. Six Crisp 24x24 Pixel-Art Geometric Block Tab Emblems
   ========================================================================== */

export function PostcardTabEmblem({ tabId }: { tabId: TabAgentId }) {
  return (
    <svg
      width="84"
      height="84"
      viewBox="0 0 24 24"
      shapeRendering="crispEdges"
      className="pc-tab-emblem"
      aria-hidden="true"
    >
      {/* Dark obsidian pixel grid backdrop + corner ticks */}
      <rect width="24" height="24" fill="#0B0D13" />
      <rect x="2" y="2" width="2" height="1" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="2" y="2" width="1" height="2" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="20" y="2" width="2" height="1" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="21" y="2" width="1" height="2" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="2" y="21" width="2" height="1" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="2" y="20" width="1" height="2" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="20" y="21" width="2" height="1" fill="#F4ECE0" fillOpacity="0.3" />
      <rect x="21" y="20" width="1" height="2" fill="#F4ECE0" fillOpacity="0.3" />

      {tabId === "inspector" && (
        /* Pixel magnifying lens + vermilion koi stamp */
        <g>
          <rect x="7" y="5" width="8" height="2" fill="#64B5D6" />
          <rect x="5" y="7" width="2" height="8" fill="#64B5D6" />
          <rect x="15" y="7" width="2" height="8" fill="#64B5D6" />
          <rect x="7" y="15" width="8" height="2" fill="#64B5D6" />
          <rect x="7" y="7" width="8" height="8" fill="#171B26" />
          <rect x="9" y="9" width="4" height="4" fill="#E0531F" />
          <rect x="10" y="10" width="2" height="2" fill="#F4ECE0" />
          <rect x="15" y="15" width="2" height="2" fill="#E8B84B" />
          <rect x="17" y="17" width="2" height="2" fill="#E8B84B" />
          <rect x="19" y="19" width="2" height="2" fill="#C87A42" />
        </g>
      )}

      {tabId === "planner" && (
        /* Pixel stacked golden pyramid / checklist blocks */
        <g>
          <rect x="10" y="4" width="4" height="2" fill="#E8B84B" />
          <rect x="8" y="7" width="8" height="2" fill="#E8B84B" />
          <rect x="6" y="10" width="12" height="2" fill="#C87A42" />
          <rect x="4" y="13" width="16" height="2" fill="#E8B84B" />
          <rect x="4" y="16" width="16" height="3" fill="#379C95" />
          <rect x="10" y="13" width="4" height="6" fill="#090A0D" />
          <rect x="11" y="15" width="2" height="2" fill="#64B5D6" />
        </g>
      )}

      {tabId === "telegraphist" && (
        /* Pixel signal tower / radial calendar fan + vermilion sun */
        <g>
          <rect x="16" y="4" width="3" height="3" fill="#E0531F" />
          <rect x="5" y="16" width="14" height="2" fill="#F4ECE0" />
          <rect x="7" y="13" width="10" height="2" fill="#E0531F" />
          <rect x="9" y="10" width="6" height="2" fill="#E8B84B" />
          <rect x="11" y="6" width="2" height="12" fill="#64B5D6" />
          <rect x="6" y="8" width="2" height="2" fill="#379C95" />
        </g>
      )}

      {tabId === "cartographer" && (
        /* Pixel coin / signal pillar in teal + vermilion + gold */
        <g>
          <rect x="6" y="4" width="4" height="16" fill="#F4ECE0" />
          <rect x="10" y="5" width="6" height="5" fill="#379C95" />
          <rect x="12" y="7" width="2" height="2" fill="#F4ECE0" />
          <rect x="10" y="12" width="8" height="6" fill="#E0531F" />
          <rect x="12" y="14" width="4" height="2" fill="#E8B84B" />
        </g>
      )}

      {tabId === "examiner" && (
        /* Pixel document sheet + vermilion seal bloom */
        <g>
          <rect x="6" y="4" width="10" height="16" fill="#F4ECE0" />
          <rect x="14" y="4" width="2" height="2" fill="#0B0D13" />
          <rect x="8" y="7" width="6" height="1" fill="#090A0D" />
          <rect x="8" y="10" width="6" height="1" fill="#090A0D" />
          <rect x="8" y="13" width="4" height="1" fill="#090A0D" />
          <rect x="14" y="13" width="5" height="5" fill="#E0531F" />
          <rect x="15" y="14" width="3" height="3" fill="#E8B84B" />
        </g>
      )}

      {tabId === "community" && (
        /* Pixel harbour arch & horizon lantern */
        <g>
          <rect x="10" y="5" width="4" height="3" fill="#E0531F" />
          <rect x="5" y="10" width="14" height="2" fill="#64B5D6" />
          <rect x="5" y="12" width="3" height="6" fill="#64B5D6" />
          <rect x="16" y="12" width="3" height="6" fill="#64B5D6" />
          <rect x="9" y="13" width="6" height="5" fill="#379C95" />
          <rect x="4" y="18" width="16" height="2" fill="#F4ECE0" />
        </g>
      )}
    </svg>
  );
}

/* ==========================================================================
   5. Pixel Status Lamp with LED + High-Contrast Text Word
   ========================================================================== */

export function StatusLamp({
  status,
  labelOverride,
}: {
  status: AgentStatusWord | "Check again" | "Saved";
  labelOverride?: string;
}) {
  const dotMod =
    status === "Done" || status === "Saved"
      ? "pc-lamp__dot--done"
      : status === "Working"
        ? "pc-lamp__dot--working"
        : status === "Error" || status === "Check again"
          ? "pc-lamp__dot--attention"
          : "pc-lamp__dot--waiting";

  return (
    <span className="pc-lamp" data-testid={`status-lamp-${status.toLowerCase().replace(/\s+/g, "-")}`}>
      <span className={`pc-lamp__dot ${dotMod}`} aria-hidden="true" />
      <span>{labelOverride ?? status}</span>
    </span>
  );
}

/* ==========================================================================
   6. Seven Pixel-Art Agent Characters (used in Screen 9 Crew Strip & List View)
   ========================================================================== */

export function AgentCharacter({
  agentId,
  status = "Waiting",
  showCapability = true,
  compact = false,
}: {
  agentId: AgentId;
  status?: AgentStatusWord;
  showCapability?: boolean;
  compact?: boolean;
}) {
  const meta = AGENT_ROSTER.find((a) => a.id === agentId) ?? AGENT_ROSTER[0];
  const fillHex = PATTERN_HEX[meta.color].primary;
  const accentHex = PATTERN_HEX[meta.color].secondary;

  return (
    <div
      className={`pc-agent-char ${compact ? "pc-agent-char--compact" : ""}`}
      data-testid={`agent-char-${agentId}`}
      data-agent-status={status}
    >
      <svg
        width={compact ? 44 : 64}
        height={compact ? 44 : 64}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Dark obsidian pixel frame */}
        <rect x="0" y="0" width="16" height="16" fill="#0B0D13" />
        <rect x="0" y="0" width="16" height="1" fill="#171B26" />
        <rect x="0" y="15" width="16" height="1" fill="#171B26" />
        <rect x="0" y="0" width="1" height="16" fill="#171B26" />
        <rect x="15" y="0" width="1" height="16" fill="#171B26" />

        {/* Postmaster cap / role badge */}
        {agentId === "postmaster" && (
          <>
            <rect x="4" y="2" width="8" height="2" fill="#232A3E" />
            <rect x="6" y="2" width="4" height="1" fill="#E8B84B" />
          </>
        )}
        {agentId === "inspector" && <rect x="6" y="2" width="4" height="2" fill="#F4ECE0" />}
        {agentId === "planner" && <rect x="6" y="2" width="4" height="2" fill="#E8B84B" />}
        {agentId === "telegraphist" && <rect x="7" y="1" width="2" height="3" fill="#E0531F" />}

        {/* Pixel body cube */}
        <rect x="4" y="4" width="8" height="8" fill={fillHex} />
        <rect x="4" y="4" width="8" height="2" fill={accentHex} fillOpacity="0.6" />
        {/* Stubby pixel arms & feet */}
        <rect x="2" y="7" width="2" height="3" fill={fillHex} fillOpacity="0.8" />
        <rect x="12" y="7" width="2" height="3" fill={fillHex} fillOpacity="0.8" />
        <rect x="5" y="12" width="2" height="2" fill="#232A3E" />
        <rect x="9" y="12" width="2" height="2" fill="#232A3E" />

        {/* Crisp pixel eyes */}
        <rect x="5" y="7" width="2" height="2" fill="#090A0D" />
        <rect x="9" y="7" width="2" height="2" fill="#090A0D" />
        <rect x="5" y="7" width="1" height="1" fill="#FFFFFF" />
        <rect x="9" y="7" width="1" height="1" fill="#FFFFFF" />
      </svg>

      <div className="pc-agent-char__meta">
        <strong style={{ display: "block", fontSize: compact ? "var(--type-14)" : "var(--type-16)" }}>
          {meta.displayName}
        </strong>
        {showCapability && (
          <span style={{ display: "block", fontSize: "var(--type-14)", color: "var(--pc-muted)" }}>
            {meta.capability}
          </span>
        )}
      </div>

      <StatusLamp status={status} />
    </div>
  );
}

/* ==========================================================================
   7. Flying Pixel Postcard (fallback for list view)
   ========================================================================== */

export function FlyingPostcard() {
  const reducedMotion = useIsReducedMotion();
  if (reducedMotion) return null;

  return (
    <div className="pc-flying-postcard" data-testid="flying-report-postcard" aria-hidden="true">
      <svg width="36" height="26" viewBox="0 0 18 13" shapeRendering="crispEdges">
        <rect x="0" y="0" width="18" height="13" fill="#F4ECE0" />
        <rect x="1" y="1" width="16" height="11" fill="#0F1117" />
        <rect x="12" y="2" width="4" height="4" fill="#E0531F" />
        <rect x="2" y="4" width="8" height="1" fill="#F4ECE0" />
        <rect x="2" y="7" width="10" height="1" fill="#64B5D6" />
        <rect x="2" y="9" width="7" height="1" fill="#E8B84B" />
      </svg>
    </div>
  );
}

/* ==========================================================================
   8. Pixel-Art Sorting Crew Overlay (Screen 6)
   ========================================================================== */

export interface SortingCrewRun {
  id: string;
  kind: "apply" | "undo";
  targetSwarmIds: string[];
  /** The dossier field the change touches (e.g. "degree.gpa"), to find its rule rows. */
  field?: string;
  /** What the change says, shown in the swarm's status pill. */
  label?: string;
}

export function SortingCrewOverlay({
  run,
  onFinish,
}: {
  run: SortingCrewRun | null;
  onFinish?: () => void;
}) {
  const reducedMotion = useIsReducedMotion();
  const [targets, setTargets] = useState<
    { id: string; x: number; y: number; width: number; height: number; role: string }[]
  >([]);

  useEffect(() => {
    if (!run) {
      setTargets([]);
      return;
    }

    const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
    const maxRunners = isMobile ? 4 : 8;
    const maxTargets = Math.min(4, maxRunners);
    const roles = ["Inspector", "Planner", "Telegraphist", "Cartographer"];

    const located: {
      id: string;
      x: number;
      y: number;
      width: number;
      height: number;
      role: string;
    }[] = [];

    const uniqueIds = Array.from(new Set(run.targetSwarmIds)).slice(0, maxTargets);
    uniqueIds.forEach((swarmId, idx) => {
      const el =
        typeof document !== "undefined"
          ? (document.querySelector(`[data-swarm-id="${swarmId}"]`) as HTMLElement | null)
          : null;
      if (el) {
        const rect = el.getBoundingClientRect();
        located.push({
          id: swarmId,
          x: Math.max(16, rect.left + 16),
          y: Math.max(16, rect.top + 8),
          width: Math.max(120, rect.width - 16),
          height: Math.max(36, rect.height - 8),
          role: roles[idx % roles.length],
        });
      } else {
        located.push({
          id: swarmId,
          x: 64 + idx * 32,
          y: 160 + idx * 48,
          width: 240,
          height: 44,
          role: roles[idx % roles.length],
        });
      }
    });

    setTargets(located);

    const capMs = reducedMotion ? 120 : run.kind === "undo" ? 850 : 1450;
    const timer = window.setTimeout(() => {
      setTargets([]);
      onFinish?.();
    }, capMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [run, reducedMotion, onFinish]);

  if (!run || targets.length === 0) return null;

  const slipWord = run.kind === "undo" ? "Restored" : "Changed";

  return (
    <div
      className="pc-crew-overlay"
      data-testid="sorting-crew-overlay"
      data-crew-kind={run.kind}
      aria-hidden="true"
    >
      {targets.map((t) => (
        <React.Fragment key={t.id}>
          <div
            style={{
              position: "fixed",
              left: `${t.x - 8}px`,
              top: `${t.y - 4}px`,
              width: `${t.width}px`,
              height: `${t.height}px`,
              border: "2px dashed #E0531F",
              borderRadius: "12px",
              boxShadow: "0 0 18px rgba(224, 83, 31, 0.35)",
              pointerEvents: "none",
            }}
          />
          {!reducedMotion && (
            <div
              className="pc-crew-runner"
              data-testid="sorting-crew-runner"
              style={{
                left: `${t.x + 12}px`,
                top: `${t.y}px`,
                transform: run.kind === "undo" ? "scale(0.6)" : "scale(1)",
              }}
            >
              {/* Crisp pixel-art manicule cursor sprite */}
              <svg width="18" height="14" viewBox="0 0 9 7" shapeRendering="crispEdges">
                <rect x="0" y="3" width="6" height="1" fill="#E8B84B" />
                <rect x="4" y="1" width="1" height="1" fill="#F4ECE0" />
                <rect x="5" y="2" width="1" height="1" fill="#F4ECE0" />
                <rect x="6" y="3" width="2" height="1" fill="#E0531F" />
                <rect x="5" y="4" width="1" height="1" fill="#F4ECE0" />
                <rect x="4" y="5" width="1" height="1" fill="#F4ECE0" />
              </svg>
              <span>{t.role}</span>
              <span className="pc-slip-badge">{slipWord}</span>
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}
