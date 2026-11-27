"use client";

import React from "react";
import { useIsReducedMotion } from "./PostcardArt";

export interface AsciiMascotCanvasProps {
  /** CSS display width in px (default 76). Height scales automatically with aspect ratio. */
  size?: number;
  /** When the chatbot popover is open, the mascot bobs slightly livelier. */
  isOpen?: boolean;
  /** Optional hover response (default true). */
  interactive?: boolean;
  className?: string;
}

/**
 * Renders the 3D Overseas Mascot (`/logo-maskot/mascot-overseas.png`) with a gentle
 * floating hover-bob animation, natural silhouette drop-shadow, and rising water bubbles.
 */
export function AsciiMascotCanvas({
  size = 76,
  isOpen = false,
  interactive = true,
  className,
}: AsciiMascotCanvasProps) {
  const reducedMotion = useIsReducedMotion();
  const displayW = Math.max(28, Math.round(size));
  const displayH = Math.max(28, Math.round(size * 1.12));

  const classes = [
    "pc-3d-mascot",
    isOpen ? "pc-3d-mascot--open" : "",
    reducedMotion ? "pc-3d-mascot--static" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <span
      className={classes}
      aria-hidden="true"
      data-testid="ascii-mascot-canvas"
      data-open={isOpen ? "true" : "false"}
      style={{
        width: `${displayW}px`,
        height: `${displayH}px`,
        pointerEvents: interactive ? "auto" : "none",
      }}
    >
      {!reducedMotion && size >= 64 && (
        <>
          <span className="pc-3d-mascot__bubble pc-3d-mascot__bubble--1" />
          <span className="pc-3d-mascot__bubble pc-3d-mascot__bubble--2" />
          <span className="pc-3d-mascot__bubble pc-3d-mascot__bubble--3" />
        </>
      )}
      <img
        src="/logo-maskot/mascot-overseas.png"
        alt=""
        width={displayW}
        height={displayH}
        className="pc-3d-mascot__img"
        draggable={false}
        decoding="async"
      />
    </span>
  );
}
