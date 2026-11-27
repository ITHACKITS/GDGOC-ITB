import React from "react";

export interface OverseasLogoProps {
  className?: string;
  testId?: string;
  src?: string;
}

/**
 * Overseas emblem shared across the landing page (`/`), `/login`, `/register`,
 * `/start`, and top-left navigation (`TopBar`).
 */
export function OverseasCompassLogo({
  className,
  testId,
  src = "/logo-maskot/logo.png",
}: OverseasLogoProps) {
  return (
    <img
      src={src}
      alt=""
      className={className}
      aria-hidden="true"
      draggable={false}
      decoding="async"
      data-testid={testId}
      style={{ objectFit: "contain" }}
    />
  );
}
