"use client";

import React from "react";
import { useIsReducedMotion } from "./PostcardArt";
import {
  TAB_AGENTS,
  type AgentId,
  type AgentStatusWord,
  type OfficeState,
  type TabAgentId,
} from "./v2-runtime";

export interface IsometricOfficeSceneProps {
  officeState: OfficeState;
  onDeskClick: (agentId: TabAgentId) => void;
}

const AGENT_ISO_COLORS: Record<
  AgentId,
  { body: string; shade: string; top: string; accent: string }
> = {
  postmaster: {
    body: "#175066",
    shade: "#0F3848",
    top: "#64B5D6",
    accent: "#E8B84B",
  },
  inspector: {
    body: "#E0531F",
    shade: "#A63518",
    top: "#EE6B46",
    accent: "#F4ECE0",
  },
  planner: {
    body: "#379C95",
    shade: "#25706B",
    top: "#55B8B1",
    accent: "#E8B84B",
  },
  telegraphist: {
    body: "#E8B84B",
    shade: "#99722B",
    top: "#FDE68A",
    accent: "#090A0D",
  },
  cartographer: {
    body: "#8E3B46",
    shade: "#662730",
    top: "#AE5460",
    accent: "#F4ECE0",
  },
  examiner: {
    body: "#4A6B5D",
    shade: "#334C41",
    top: "#678A7B",
    accent: "#E8B84B",
  },
  community: {
    body: "#6B538C",
    shade: "#4C3A66",
    top: "#896FAC",
    accent: "#F4ECE0",
  },
};

const DESK_LAYOUT: Record<
  TabAgentId,
  {
    deskX: number;
    deskY: number;
    agentX: number;
    agentY: number;
    meetX: number;
    meetY: number;
  }
> = {
  inspector: {
    deskX: 255,
    deskY: 325,
    agentX: 280,
    agentY: 300,
    meetX: 430,
    meetY: 235,
  },
  planner: {
    deskX: 465,
    deskY: 345,
    agentX: 492,
    agentY: 318,
    meetX: 525,
    meetY: 245,
  },
  telegraphist: {
    deskX: 678,
    deskY: 372,
    agentX: 705,
    agentY: 345,
    meetX: 635,
    meetY: 262,
  },
  cartographer: {
    deskX: 205,
    deskY: 455,
    agentX: 232,
    agentY: 428,
    meetX: 465,
    meetY: 278,
  },
  examiner: {
    deskX: 445,
    deskY: 485,
    agentX: 472,
    agentY: 458,
    meetX: 570,
    meetY: 290,
  },
  community: {
    deskX: 705,
    deskY: 502,
    agentX: 735,
    agentY: 476,
    meetX: 695,
    meetY: 292,
  },
};

const POSTMASTER_POS = { x: 965, y: 274 };

function statusLampColor(status: AgentStatusWord): string {
  switch (status) {
    case "Done":
      return "#379C95";
    case "Working":
      return "#64B5D6";
    case "Error":
      return "#E0531F";
    default:
      return "#2F3852";
  }
}

/** Crisp pixel-art potted plant for night-studio */
function PixelIsoPlant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`} aria-hidden="true">
      <rect x="-14" y="14" width="28" height="6" fill="#090A0D" fillOpacity="0.45" />
      {/* Pixel terracotta pot */}
      <rect x="-10" y="4" width="20" height="12" fill="#7A4E34" />
      <rect x="-12" y="0" width="24" height="4" fill="#C87A42" />
      {/* Crisp pixel foliage blocks */}
      <rect x="-14" y="-12" width="12" height="12" fill="#2E5238" />
      <rect x="2" y="-10" width="12" height="10" fill="#2E5238" />
      <rect x="-8" y="-24" width="16" height="14" fill="#437850" />
      <rect x="-4" y="-28" width="8" height="6" fill="#55B8B1" fillOpacity="0.65" />
    </g>
  );
}

/** Glowing warm-amber & cyan Venetian-blind night window */
function NightVenetianWindow({
  x,
  y,
  w,
  h,
  skewY = 0,
  tint = "amber",
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  skewY?: number;
  tint?: "amber" | "cyan";
}) {
  const slatCount = 7;
  const paneBg = tint === "amber" ? "#2B2118" : "#10131C";
  const glowHex = tint === "amber" ? "#E8B84B" : "#64B5D6";
  return (
    <g transform={`translate(${x}, ${y}) skewY(${skewY})`} aria-hidden="true">
      <rect x="0" y="0" width={w} height={h} fill={paneBg} stroke="#2F3852" strokeWidth="3" />
      <rect x="4" y="4" width={w - 8} height={h - 8} fill={glowHex} fillOpacity="0.16" />
      {Array.from({ length: slatCount }, (_, idx) => {
        const sy = 8 + Math.round((idx * (h - 14)) / slatCount);
        return (
          <rect
            key={idx}
            x="4"
            y={sy}
            width={w - 8}
            height="2"
            fill={glowHex}
            fillOpacity={idx % 2 === 0 ? "0.52" : "0.28"}
          />
        );
      })}
      <rect x={Math.round(w / 2) - 1} y="2" width="2" height={h - 4} fill="#2F3852" />
      <rect x="-3" y={h - 1} width={w + 6} height="4" fill="#4A3828" />
    </g>
  );
}

/** Chunky Pixel-Art Voxel Agent Character with Dark-Glass Name Tag & Speech Bubble */
function PixelIsoAgentSprite({
  agentId,
  status,
  name,
  capability,
  bubble,
  x,
  y,
  reducedMotion,
}: {
  agentId: AgentId;
  status: AgentStatusWord;
  name: string;
  capability: string;
  bubble: string | null;
  x: number;
  y: number;
  reducedMotion: boolean;
}) {
  const palette = AGENT_ISO_COLORS[agentId];
  const lampHex = statusLampColor(status);
  const pillW = Math.max(114, Math.max(name.length * 8 + 38, (capability.length + status.length + 3) * 5.8 + 26));

  return (
    <g
      className={`pc-iso-agent ${status === "Working" && !reducedMotion ? "pc-iso-agent--working" : ""}`}
      style={{
        transform: `translate(${x}px, ${y}px)`,
        transition: reducedMotion ? "none" : "transform 560ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      data-testid={`agent-char-${agentId}`}
      data-agent-status={status}
    >
      {/* Pixel floor shadow */}
      <rect x="-16" y="20" width="32" height="6" fill="#090A0D" fillOpacity="0.6" />

      {/* Pixel feet */}
      <rect x="-10" y="16" width="6" height="6" fill={palette.shade} />
      <rect x="4" y="16" width="6" height="6" fill={palette.shade} />

      {/* Chunky pixel body cube */}
      <rect x="-14" y="-14" width="28" height="30" fill={palette.body} stroke="#090A0D" strokeWidth="2" />
      {/* Top pixel bevel */}
      <rect x="-12" y="-12" width="24" height="5" fill={palette.top} />
      {/* Stubby pixel arms */}
      <rect x="-20" y="-2" width="6" height="12" fill={palette.shade} stroke="#090A0D" strokeWidth="1.5" />
      <rect x="14" y="-2" width="6" height="12" fill={palette.shade} stroke="#090A0D" strokeWidth="1.5" />

      {/* Crisp pixel eyes + white glint */}
      <rect x="-8" y="-3" width="4" height="5" fill="#090A0D" />
      <rect x="4" y="-3" width="4" height="5" fill="#090A0D" />
      <rect x="-7" y="-2" width="2" height="2" fill="#FFFFFF" />
      <rect x="5" y="-2" width="2" height="2" fill="#FFFFFF" />
      {/* Warm pixel cheeks */}
      <rect x="-11" y="4" width="3" height="2" fill="#E8B84B" fillOpacity="0.55" />
      <rect x="8" y="4" width="3" height="2" fill="#E8B84B" fillOpacity="0.55" />

      {/* Distinct pixel role hat / badge */}
      {agentId === "postmaster" && (
        <g>
          <rect x="-12" y="-20" width="24" height="6" fill="#232A3E" stroke="#090A0D" strokeWidth="1.5" />
          <rect x="-6" y="-18" width="12" height="2" fill="#E8B84B" />
        </g>
      )}
      {agentId === "inspector" && (
        <rect x="-4" y="-21" width="8" height="7" fill="#F4ECE0" stroke="#090A0D" strokeWidth="1.5" />
      )}
      {agentId === "planner" && (
        <rect x="-5" y="-21" width="10" height="7" fill="#E8B84B" stroke="#090A0D" strokeWidth="1.5" />
      )}
      {agentId === "telegraphist" && (
        <rect x="-3" y="-23" width="6" height="9" fill="#E0531F" stroke="#090A0D" strokeWidth="1.5" />
      )}

      {/* Glowing square pixel status LED above head */}
      <rect x="-4" y="-30" width="8" height="8" fill={lampHex} stroke="#090A0D" strokeWidth="1.5" />

      {/* Dark-glass floating Name Tag Pill */}
      <g transform="translate(0, -52)">
        <rect
          x={-pillW / 2}
          y="-14"
          width={pillW}
          height="34"
          fill="#0F1117"
          fillOpacity="0.94"
          stroke="#2F3852"
          strokeWidth="1.5"
        />
        <rect
          x={-pillW / 2 + 8}
          y="-6"
          width="8"
          height="8"
          fill={lampHex}
        />
        <text
          x={-pillW / 2 + 21}
          y="1"
          fill="#F4ECE0"
          fontSize="11.5"
          fontWeight="700"
          fontFamily="var(--font-ui), system-ui, sans-serif"
        >
          {`${name} `}
        </text>
        <text
          x={-pillW / 2 + 21}
          y="14"
          fill="#B4BCC8"
          fontSize="9"
          fontWeight="600"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {`${capability} · ${status} `}
        </text>
      </g>

      {/* Dark-glass pixel Speech Bubble floating above name tag */}
      {bubble && (
        <g
          transform="translate(0, -88)"
          data-testid={
            agentId === "postmaster"
              ? "leader-speech-bubble"
              : `desk-bubble-${agentId}`
          }
        >
          <rect
            x={-Math.max(58, bubble.length * 4.2 + 16)}
            y="-14"
            width={Math.max(116, bubble.length * 8.4 + 32)}
            height="24"
            fill="#0F1117"
            fillOpacity="0.96"
            stroke="#E8B84B"
            strokeWidth="1.5"
          />
          <rect x="-3" y="10" width="6" height="5" fill="#E8B84B" />
          <text
            x="0"
            y="2"
            textAnchor="middle"
            fill="#F4ECE0"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
          >
            {bubble}
          </text>
        </g>
      )}
    </g>
  );
}

/** Isometric pixel desk with glowing dual monitors (dim blue waiting, glowing gold/teal/vermilion working/done) */
function PixelIsoWorkstationDesk({
  x,
  y,
  status,
  accentColor,
}: {
  x: number;
  y: number;
  status: AgentStatusWord;
  accentColor: string;
}) {
  const screenGlow =
    status === "Done"
      ? "#379C95"
      : status === "Working"
        ? "#E8B84B"
        : status === "Error"
          ? "#E0531F"
          : "#1D273B";

  const secondaryGlow =
    status === "Done"
      ? "#64B5D6"
      : status === "Working"
        ? accentColor
        : "#1D273B";

  return (
    <g transform={`translate(${x}, ${y})`} aria-hidden="true">
      {/* Desk floor shadow */}
      <polygon points="-58,14 60,26 42,58 -72,44" fill="#090A0D" fillOpacity="0.52" />
      {/* Under-desk dark steel drawer & legs */}
      <rect x="-56" y="16" width="24" height="24" fill="#1A1F2E" stroke="#2F3852" strokeWidth="1.5" />
      <rect x="-52" y="21" width="16" height="3" fill="#2F3852" />
      <rect x="-52" y="29" width="16" height="3" fill="#2F3852" />
      <rect x="46" y="24" width="4" height="28" fill="#232A3E" />
      <rect x="-62" y="34" width="4" height="16" fill="#232A3E" />
      <rect x="26" y="42" width="4" height="16" fill="#232A3E" />

      {/* Dark walnut isometric tabletop */}
      <polygon points="-62,2 56,14 40,42 -76,28" fill="#4A3828" stroke="#2B2118" strokeWidth="2" />
      <polygon points="-76,28 40,42 40,48 -76,34" fill="#36291E" stroke="#2B2118" strokeWidth="1.5" />

      {/* Left pixel monitor */}
      <g transform="translate(-32, -8)">
        <rect x="6" y="18" width="6" height="8" fill="#232A3E" />
        <rect x="2" y="25" width="14" height="3" fill="#2F3852" />
        <rect x="-6" y="-4" width="32" height="23" fill="#0B0D13" stroke="#2F3852" strokeWidth="1.5" />
        <rect x="-3" y="-1" width="26" height="17" fill={screenGlow} fillOpacity="0.92" />
        {/* Crisp pixel telemetry lines on monitor */}
        <rect x="0" y="3" width="16" height="2" fill="#090A0D" fillOpacity="0.65" />
        <rect x="0" y="7" width="11" height="2" fill="#F4ECE0" fillOpacity="0.85" />
        <rect x="0" y="11" width="18" height="2" fill="#090A0D" fillOpacity="0.5" />
      </g>

      {/* Right pixel monitor */}
      <g transform="translate(8, -2)">
        <rect x="8" y="18" width="6" height="8" fill="#232A3E" />
        <rect x="4" y="25" width="14" height="3" fill="#2F3852" />
        <rect x="-4" y="-4" width="34" height="23" fill="#0B0D13" stroke="#2F3852" strokeWidth="1.5" />
        <rect x="-1" y="-1" width="28" height="17" fill="#10131C" />
        <rect x="2" y="3" width="8" height="10" fill={secondaryGlow} />
        <rect x="13" y="3" width="11" height="4" fill="#F4ECE0" fillOpacity="0.8" />
        <rect x="13" y="9" width="8" height="4" fill={screenGlow} />
      </g>

      {/* Pixel keyboard, cream note, and glowing gold mini desk lamp */}
      <polygon points="-32,21 -4,24 -8,30 -36,27" fill="#171B26" />
      <polygon points="10,25 28,27 24,33 6,31" fill="#F4ECE0" fillOpacity="0.85" />
      <rect x="38" y="14" width="8" height="8" fill="#E8B84B" />
      <rect x="40" y="16" width="4" height="4" fill="#FFFFFF" fillOpacity="0.7" />
    </g>
  );
}

export function IsometricOfficeScene({
  officeState,
  onDeskClick,
}: IsometricOfficeSceneProps) {
  const reducedMotion = useIsReducedMotion();
  const postmaster = officeState.agents.postmaster;
  const safeDoneCount = Math.min(6, officeState.doneCount);

  return (
    <div
      className="pc-iso-stage"
      data-testid="agent-office-board"
      data-meeting-active={officeState.meetingActive ? "true" : "false"}
    >
      <svg
        viewBox="0 0 1200 720"
        shapeRendering="crispEdges"
        className="pc-iso-svg"
        role="region"
        aria-label="Dark pixel-art isometric agent office"
      >
        <defs>
          {/* Dark slate pixel-tiled isometric floor (#10131C / #151A26) */}
          <pattern id="nightFloorTile" width="24" height="24" patternUnits="userSpaceOnUse">
            <rect width="24" height="24" fill="#10131C" />
            <rect width="12" height="12" fill="#151A26" />
            <rect x="12" y="12" width="12" height="12" fill="#151A26" />
          </pattern>
          {/* Coffee Lounge dark-slate & warm-amber checkerboard pixel tiles */}
          <pattern id="nightLoungeTile" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill="#151A26" />
            <rect width="8" height="8" fill="#2B2118" />
            <rect x="8" y="8" width="8" height="8" fill="#2B2118" />
          </pattern>
          {/* Postmaster Office warm dark walnut pixel floorboards (#2B2118 / #36291E) */}
          <pattern id="nightWalnutFloor" width="32" height="12" patternUnits="userSpaceOnUse">
            <rect width="32" height="12" fill="#2B2118" />
            <rect y="6" width="32" height="6" fill="#36291E" />
            <rect x="16" y="0" width="1" height="6" fill="#14161D" />
            <rect x="6" y="6" width="1" height="6" fill="#14161D" />
          </pattern>
        </defs>

        {/* === MAIN NIGHT-STUDIO FLOOR === */}
        <polygon
          points="296,192 1152,276 1112,692 38,504"
          fill="url(#nightFloorTile)"
          stroke="#2F3852"
          strokeWidth="2.5"
        />

        {/* === CHARCOAL NIGHT-STUDIO WALLS === */}
        <polygon points="38,354 296,56 296,192 38,504" fill="#1A1F2E" stroke="#2F3852" strokeWidth="2" />
        <polygon points="296,56 1152,148 1152,276 296,192" fill="#232A3E" stroke="#2F3852" strokeWidth="2" />
        {/* Architectural wall cap */}
        <polygon points="28,348 292,46 1160,140 1152,150 296,58 38,358" fill="#2F3852" stroke="#090A0D" strokeWidth="1.5" />
        {/* Baseboard trim */}
        <polyline points="38,504 296,192 1152,276" fill="none" stroke="#14161D" strokeWidth="4" />

        {/* === LEFT WALL: Framed Pixel Postcards, Night Venetian Windows & Pinboard === */}
        <g transform="translate(64, 344) skewY(-49)" aria-hidden="true">
          <rect x="0" y="0" width="24" height="34" fill="#0F1117" stroke="#64B5D6" strokeWidth="2" />
          <rect x="6" y="8" width="12" height="12" fill="#E0531F" />
          <rect x="32" y="-4" width="24" height="34" fill="#0F1117" stroke="#E8B84B" strokeWidth="2" />
          <rect x="38" y="4" width="12" height="12" fill="#379C95" />
        </g>
        <NightVenetianWindow x={136} y={258} w={46} h={74} skewY={-48} tint="amber" />
        <NightVenetianWindow x={238} y={142} w={44} h={70} skewY={-48} tint="cyan" />
        {/* Dark cork/pixel pinboard */}
        <g transform="translate(194, 214) skewY(-48)" aria-hidden="true">
          <rect x="0" y="0" width="32" height="38" fill="#36291E" stroke="#6B4E35" strokeWidth="2" />
          <rect x="5" y="6" width="8" height="8" fill="#E8B84B" />
          <rect x="17" y="10" width="9" height="9" fill="#379C95" />
          <rect x="8" y="21" width="10" height="8" fill="#E0531F" />
        </g>

        {/* === TOP-LEFT PIXEL COFFEE & MEETING LOUNGE === */}
        <g aria-hidden="true">
          <polygon points="296,192 508,214 434,300 222,274" fill="url(#nightLoungeTile)" stroke="#2F3852" strokeWidth="1.5" />
          {/* Dark slate fridge */}
          <polygon points="286,102 324,106 324,200 286,196" fill="#232A3E" stroke="#2F3852" strokeWidth="1.5" />
          <line x1="286" y1="142" x2="324" y2="146" stroke="#090A0D" strokeWidth="2" />
          <rect x="314" y="122" width="3" height="12" fill="#64B5D6" />
          {/* Espresso counter & dark walnut top */}
          <polygon points="334,158 446,170 446,214 334,202" fill="#1D3C45" stroke="#28545E" strokeWidth="1.5" />
          <polygon points="328,150 452,162 446,172 334,160" fill="#4A3828" stroke="#6B4E35" strokeWidth="1.2" />
          {/* Pixel coffee machine & warm mugs */}
          <rect x="346" y="136" width="14" height="16" fill="#0F1117" stroke="#64B5D6" strokeWidth="1" />
          <rect x="350" y="140" width="4" height="4" fill="#E0531F" />
          <rect x="366" y="144" width="8" height="8" fill="#E8B84B" />
          {/* Floating pixel shelves */}
          <line x1="340" y1="106" x2="438" y2="116" stroke="#6B4E35" strokeWidth="5" />
          <line x1="340" y1="128" x2="438" y2="138" stroke="#6B4E35" strokeWidth="5" />
          <rect x="352" y="96" width="10" height="10" fill="#E0531F" />
          <rect x="372" y="98" width="12" height="10" fill="#379C95" />
          <rect x="400" y="102" width="10" height="10" fill="#E8B84B" />
          {/* Glowing water cooler */}
          <rect x="454" y="164" width="18" height="38" fill="#1A1F2E" stroke="#2F3852" strokeWidth="1.2" />
          <rect x="457" y="142" width="12" height="22" fill="#64B5D6" fillOpacity="0.65" />
          {/* Meeting table & glowing lounge cushions */}
          <polygon points="274,228 340,234 328,258 262,250" fill="#4A3828" stroke="#6B4E35" strokeWidth="1.5" />
          <rect x="344" y="218" width="38" height="22" fill="#8C2D19" stroke="#E0531F" strokeWidth="1.2" />
          <rect x="394" y="274" width="22" height="20" fill="#1D3C45" stroke="#64B5D6" strokeWidth="1.2" />
          <rect x="418" y="278" width="22" height="20" fill="#2E5238" stroke="#437850" strokeWidth="1.2" />
        </g>

        {/* === BACK-CENTER WALL: Glowing Dark-Mode Live Pixel Whiteboard + Night Windows === */}
        <NightVenetianWindow x={508} y={102} w={60} h={72} skewY={6} tint="cyan" />
        <g transform="translate(588, 108) skewY(6)" aria-hidden="true">
          {/* Dark walnut credenza */}
          <rect x="-12" y="72" width="166" height="26" fill="#36291E" stroke="#6B4E35" strokeWidth="1.5" />
          {/* Glowing dark-mode pixel status whiteboard */}
          <rect x="2" y="0" width="138" height="68" fill="#2F3852" />
          <rect x="6" y="4" width="130" height="60" fill="#0B0D13" />
          <rect x="12" y="10" width="118" height="10" fill="#175066" />
          <text
            x="16"
            y="17"
            fill="#F4ECE0"
            fontSize="6.5"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            {officeState.mode === "live" ? "LIVE OFFICE RUN" : "NIGHT STUDIO · SIMULATED"}
          </text>
          <text
            x="14"
            y="33"
            fill="#F4ECE0"
            fontSize="9.5"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            {`${safeDoneCount} / 6 agents done`}
          </text>
          {/* Pixel progress bar in teal & cream */}
          <rect x="14" y="40" width="112" height="8" fill="#171B26" />
          <rect
            x="14"
            y="40"
            width={Math.max(12, Math.round((safeDoneCount / 6) * 112))}
            height="8"
            fill="#379C95"
          />
          <text
            x="14"
            y="57"
            fill="#B4BCC8"
            fontSize="6.8"
            fontFamily="ui-monospace, monospace"
          >
            {officeState.meetingActive ? "Briefing at Postmaster desk..." : "Click any Done desk to inspect"}
          </text>
        </g>
        <NightVenetianWindow x={748} y={128} w={60} h={72} skewY={6} tint="amber" />

        {/* === TOP-RIGHT GLASS-PARTITIONED POSTMASTER OFFICE === */}
        <g data-testid="office-leader-room" aria-label="Postmaster glass office">
          {/* Warm dark walnut pixel floorboards */}
          <polygon
            points="824,244 1152,276 1124,424 794,386"
            fill="url(#nightWalnutFloor)"
            stroke="#6B4E35"
            strokeWidth="1.5"
          />
          <NightVenetianWindow x={844} y={138} w={74} h={64} skewY={6} tint="amber" />
          <NightVenetianWindow x={1026} y={160} w={78} h={68} skewY={6} tint="cyan" />

          {/* Vermilion pixel area rug */}
          <polygon
            points="822,302 918,312 902,366 806,354"
            fill="#8C2D19"
            stroke="#E0531F"
            strokeWidth="2"
          />
          {/* Deep teal pixel sofa with gold & vermilion cushions */}
          <g transform="translate(830, 224)" aria-hidden="true">
            <rect x="0" y="14" width="96" height="44" fill="#1D3C45" stroke="#090A0D" strokeWidth="1.5" />
            <rect x="6" y="4" width="84" height="24" fill="#28545E" stroke="#090A0D" strokeWidth="1.5" />
            <rect x="14" y="14" width="22" height="18" fill="#E8B84B" stroke="#090A0D" strokeWidth="1" />
            <rect x="52" y="16" width="20" height="16" fill="#E0531F" stroke="#090A0D" strokeWidth="1" />
          </g>
          {/* Glowing gold standing pixel lamp */}
          <g transform="translate(822, 180)" aria-hidden="true">
            <rect x="-2" y="16" width="4" height="66" fill="#6B4E35" />
            <rect x="-12" y="0" width="24" height="22" fill="#E8B84B" stroke="#F4ECE0" strokeWidth="1.5" />
            <rect x="-6" y="4" width="12" height="10" fill="#FFFFFF" fillOpacity="0.55" />
          </g>
          {/* Dark walnut coffee table on rug */}
          <polygon points="834,312 894,318 886,342 826,336" fill="#4A3828" stroke="#6B4E35" strokeWidth="1.5" />

          {/* Tall pixel bookcase in Postmaster office */}
          <g transform="translate(946, 162)" aria-hidden="true">
            <rect x="0" y="0" width="66" height="92" fill="#36291E" stroke="#6B4E35" strokeWidth="1.5" />
            {[14, 36, 58, 80].map((sy, r) => (
              <g key={sy}>
                <rect x="4" y={sy + 7} width="58" height="3" fill="#2B2118" />
                {[8, 17, 26, 36, 46, 54].map((bx, c) => (
                  <rect
                    key={bx}
                    x={bx}
                    y={sy - 6}
                    width="6"
                    height="13"
                    fill={["#E0531F", "#64B5D6", "#E8B84B", "#379C95", "#F4ECE0", "#C87A42"][(r + c) % 6]}
                  />
                ))}
              </g>
            ))}
          </g>

          {/* Vermilion pixel cabinet separating lounge & executive desk */}
          <polygon points="906,246 942,250 936,368 898,364" fill="#8C2D19" stroke="#E0531F" strokeWidth="1.5" />

          {/* Executive desk inside Postmaster office */}
          <g transform="translate(1010, 294)" aria-hidden="true">
            <polygon points="-44,0 56,10 42,42 -58,30" fill="#4A3828" stroke="#6B4E35" strokeWidth="1.5" />
            <polygon points="-58,30 42,42 42,60 -58,48" fill="#36291E" stroke="#2B2118" strokeWidth="1.5" />
            <rect x="8" y="-12" width="32" height="22" fill="#0B0D13" stroke="#2F3852" strokeWidth="1.5" />
            <rect x="11" y="-9" width="26" height="16" fill="#379C95" />
            <rect x="14" y="-5" width="16" height="3" fill="#F4ECE0" />
            <rect x="-28" y="4" width="12" height="10" fill="#E8B84B" />
          </g>

          {/* Pixel-Art Postmaster Leader Character */}
          <PixelIsoAgentSprite
            agentId="postmaster"
            status={postmaster.status}
            name="Postmaster"
            capability="AI assistant"
            bubble={officeState.leaderBubble}
            x={POSTMASTER_POS.x}
            y={POSTMASTER_POS.y}
            reducedMotion={reducedMotion}
          />

          {/* Cyan-tinted glass partition walls with dark charcoal mullions */}
          <g aria-hidden="true">
            <polygon
              points="824,142 794,274 794,386 824,244"
              fill="#64B5D6"
              fillOpacity="0.12"
              stroke="#2F3852"
              strokeWidth="4"
            />
            <line x1="809" y1="208" x2="809" y2="315" stroke="#2F3852" strokeWidth="2.5" />
            <polygon
              points="938,292 1044,304 1044,412 938,400"
              fill="#64B5D6"
              fillOpacity="0.1"
              stroke="#2F3852"
              strokeWidth="4"
            />
            <line x1="991" y1="298" x2="991" y2="406" stroke="#2F3852" strokeWidth="2.5" />
            <line x1="938" y1="348" x2="1044" y2="360" stroke="#2F3852" strokeWidth="2" />

            {/* Center studio low glass partitions */}
            <polygon
              points="460,218 574,230 574,330 460,318"
              fill="#64B5D6"
              fillOpacity="0.1"
              stroke="#2F3852"
              strokeWidth="4"
            />
            <line x1="517" y1="224" x2="517" y2="324" stroke="#2F3852" strokeWidth="2" />
            <polygon
              points="674,242 786,254 786,352 674,340"
              fill="#64B5D6"
              fillOpacity="0.1"
              stroke="#2F3852"
              strokeWidth="4"
            />
            <line x1="730" y1="248" x2="730" y2="346" stroke="#2F3852" strokeWidth="2" />
          </g>
        </g>

        {/* Potted pixel plants flanking back wall */}
        <PixelIsoPlant x={520} y={196} scale={0.95} />
        <PixelIsoPlant x={796} y={224} scale={0.95} />

        {/* === 6 INTERACTIVE ISOMETRIC PIXEL WORKSTATIONS === */}
        {TAB_AGENTS.map((meta) => {
          const st = officeState.agents[meta.id];
          const layout = DESK_LAYOUT[meta.id];
          const isDone = st.status === "Done";
          const colors = AGENT_ISO_COLORS[meta.id];

          const charX = officeState.meetingActive ? layout.meetX : layout.agentX;
          const charY = officeState.meetingActive ? layout.meetY : layout.agentY;

          return (
            <g
              key={meta.id}
              role="button"
              tabIndex={isDone ? 0 : -1}
              aria-disabled={!isDone}
              className={`pc-iso-desk-group ${isDone ? "pc-iso-desk-group--done" : ""}`}
              onClick={() => onDeskClick(meta.id)}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === " ") && isDone) {
                  e.preventDefault();
                  onDeskClick(meta.id);
                }
              }}
              data-testid={`office-desk-${meta.id}`}
              data-desk-status={st.status}
            >
              {/* Glowing teal pixel floor highlight under finished desks */}
              {isDone && (
                <polygon
                  points={`${layout.deskX - 78},${layout.deskY + 18} ${layout.deskX + 66},${layout.deskY + 34} ${layout.deskX + 46},${layout.deskY + 66} ${layout.deskX - 94},${layout.deskY + 48}`}
                  fill="#379C95"
                  fillOpacity="0.14"
                  stroke="#379C95"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  className="pc-iso-done-halo"
                />
              )}

              <PixelIsoWorkstationDesk
                x={layout.deskX}
                y={layout.deskY}
                status={st.status}
                accentColor={colors.body}
              />

              <PixelIsoAgentSprite
                agentId={meta.id}
                status={st.status}
                name={meta.displayName}
                capability={meta.capability}
                bubble={st.bubble}
                x={charX}
                y={charY}
                reducedMotion={reducedMotion}
              />

              {/* Glowing pixel postcard arcing from finished desk into Postmaster's office */}
              {st.reportFlying && !reducedMotion && (
                <g
                  className="pc-iso-postcard-flight"
                  style={
                    {
                      "--pc-from-x": `${layout.deskX}px`,
                      "--pc-from-y": `${layout.deskY - 12}px`,
                      "--pc-to-x": `${POSTMASTER_POS.x}px`,
                      "--pc-to-y": `${POSTMASTER_POS.y - 10}px`,
                    } as React.CSSProperties
                  }
                  data-testid="flying-report-postcard"
                  aria-hidden="true"
                >
                  <rect x="-18" y="-12" width="36" height="24" fill="#0F1117" stroke="#E8B84B" strokeWidth="2" />
                  <rect x="6" y="-8" width="8" height="8" fill="#E0531F" />
                  <rect x="-13" y="-4" width="14" height="3" fill="#F4ECE0" />
                  <rect x="-13" y="3" width="18" height="3" fill="#64B5D6" />
                </g>
              )}
            </g>
          );
        })}

        {/* === FOREGROUND NIGHT-STUDIO PIXEL FURNITURE === */}
        <g aria-hidden="true">
          {/* Bottom-left credenza with pixel books & warm gold lamp */}
          <g transform="translate(116, 488)">
            <polygon points="0,0 212,28 202,48 -10,20" fill="#4A3828" stroke="#2B2118" strokeWidth="1.5" />
            <polygon points="-10,20 202,48 202,74 -10,46" fill="#36291E" stroke="#2B2118" strokeWidth="1.5" />
            <rect x="12" y="-14" width="8" height="22" fill="#64B5D6" />
            <rect x="21" y="-12" width="8" height="20" fill="#E0531F" />
            <rect x="30" y="-15" width="8" height="23" fill="#379C95" />
            <rect x="39" y="-11" width="8" height="19" fill="#E8B84B" />
            <rect x="120" y="-14" width="22" height="16" fill="#E8B84B" stroke="#F4ECE0" strokeWidth="1.2" />
            <rect x="129" y="2" width="4" height="12" fill="#6B4E35" />
          </g>

          {/* Bottom-center pixel bookcase */}
          <g transform="translate(418, 558)">
            <polygon points="0,0 166,22 158,36 -8,14" fill="#4A3828" stroke="#2B2118" strokeWidth="1.5" />
            <polygon points="-8,14 158,36 158,86 -8,64" fill="#36291E" stroke="#2B2118" strokeWidth="1.5" />
            {[26, 48].map((rowY, r) => (
              <g key={rowY}>
                {Array.from({ length: 14 }, (_, c) => (
                  <rect
                    key={c}
                    x={Math.round(2 + c * 10.5)}
                    y={Math.round(rowY + c * 1.3)}
                    width="7"
                    height="14"
                    fill={["#E0531F", "#E8B84B", "#379C95", "#64B5D6", "#F4ECE0", "#C87A42"][(r * 3 + c) % 6]}
                  />
                ))}
              </g>
            ))}
          </g>

          {/* Small studio craft table */}
          <g transform="translate(698, 608)">
            <polygon points="0,0 96,12 86,32 -10,20" fill="#4A3828" stroke="#6B4E35" strokeWidth="1.5" />
            <rect x="-8" y="22" width="4" height="32" fill="#232A3E" />
            <rect x="82" y="32" width="4" height="34" fill="#232A3E" />
            <rect x="14" y="4" width="20" height="12" fill="#C87A42" />
            <rect x="46" y="8" width="20" height="12" fill="#379C95" />
          </g>

          {/* Copper/vermilion pixel armchair on far right */}
          <g transform="translate(1038, 446)">
            <rect x="0" y="10" width="54" height="44" fill="#8C2D19" stroke="#090A0D" strokeWidth="1.5" />
            <rect x="8" y="0" width="38" height="22" fill="#C87A42" stroke="#090A0D" strokeWidth="1.5" />
            <rect x="16" y="16" width="22" height="16" fill="#F4ECE0" />
          </g>

          {/* Night-studio pixel printer & crates bottom-right */}
          <g transform="translate(866, 562)">
            <polygon points="0,12 72,20 72,72 0,64" fill="#1A1F2E" stroke="#2F3852" strokeWidth="1.5" />
            <polygon points="0,12 22,-4 92,4 72,20" fill="#232A3E" />
            <polygon points="10,4 62,10 54,18 4,12" fill="#F4ECE0" />
            <rect x="12" y="-1" width="6" height="4" fill="#379C95" />
          </g>
          <g transform="translate(996, 624)">
            <rect x="0" y="14" width="36" height="30" fill="#4A3828" stroke="#6B4E35" strokeWidth="1.2" />
            <rect x="34" y="0" width="38" height="44" fill="#36291E" stroke="#6B4E35" strokeWidth="1.2" />
          </g>

          {/* Foreground pixel potted plants */}
          <PixelIsoPlant x={92} y={456} scale={1.15} />
          <PixelIsoPlant x={614} y={618} scale={1.1} />
          <PixelIsoPlant x={872} y={634} scale={1.15} />
          <PixelIsoPlant x={1114} y={644} scale={1.15} />
        </g>
      </svg>
    </div>
  );
}
