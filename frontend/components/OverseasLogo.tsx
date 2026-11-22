import React from "react";

export interface OverseasLogoProps {
  className?: string;
  testId?: string;
}

/**
 * Geometric line-art Overseas compass + open-book emblem shared across
 * the landing page (`/`), `/login`, `/register`, and `/start`.
 */
export function OverseasCompassLogo({ className, testId }: OverseasLogoProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-testid={testId}
    >
      {/* Outer compass bezel */}
      <circle cx="50" cy="50" r="44" />
      {/* Inner compass dial arc terminating at the open book's upper pages */}
      <path d="M 18.1 65.6 A 35.5 35.5 0 1 1 81.9 65.6" />
      {/* 5 radial cardinal & intercardinal compass ticks */}
      <line x1="50" y1="6" x2="50" y2="22.5" />
      <line x1="6" y1="50" x2="22.5" y2="50" />
      <line x1="94" y1="50" x2="77.5" y2="50" />
      <line x1="18.9" y1="18.9" x2="30.6" y2="30.6" />
      <line x1="81.1" y1="18.9" x2="69.4" y2="30.6" />
      {/* Tilted diamond compass needle + central pivot ring */}
      <polygon points="66,33 55.5,54.5 34,65 44.5,43.5" />
      <line x1="44.5" y1="43.5" x2="47.5" y2="46.5" />
      <line x1="52.5" y1="51.5" x2="55.5" y2="54.5" />
      <circle cx="50" cy="49" r="3.6" />
      {/* Layered open book at the base of the compass */}
      <path d="M 11.2 66.8 Q 32.5 62.5 50 77.5 Q 67.5 62.5 88.8 66.8" />
      <path d="M 14.5 73.2 Q 33.5 69.5 50 77.5 Q 66.5 69.5 85.5 73.2" />
      <path d="M 19.2 79.2 L 43.5 82.8 Q 50 88.8 56.5 82.8 L 80.8 79.2" />
    </svg>
  );
}
