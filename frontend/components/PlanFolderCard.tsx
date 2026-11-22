"use client";

import React, { useId, useState } from "react";
import Link from "next/link";
import type { PlanSnapshot } from "@/components/workspace-runtime";

export interface PlanFolderCardProps {
  plan: PlanSnapshot;
  countryLabel: string;
  flagCode: string;
  images: readonly string[];
  isId: boolean;
  onRequestDelete: (plan: PlanSnapshot) => void;
}

const SLOT_POSITIONS = ["left", "center", "right"] as const;

export function PlanFolderCard({
  plan,
  countryLabel,
  flagCode,
  images,
  isId,
  onRequestDelete,
}: PlanFolderCardProps) {
  const rawId = useId();
  const clipId = `pc-folder-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [failedIdx, setFailedIdx] = useState<Record<number, boolean>>({});

  return (
    <article
      className="pc-folder-card"
      data-testid={`plan-folder-${plan.id}`}
    >
      <svg
        width="0"
        height="0"
        className="pc-folder-card__clip-defs"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d="M 0,0.14 Q 0,0 0.085,0 L 0.355,0 C 0.435,0 0.45,0.205 0.54,0.205 L 0.915,0.205 Q 1,0.205 1,0.345 L 1,0.86 Q 1,1 0.915,1 L 0.085,1 Q 0,1 0,0.86 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className="pc-folder-card__stage">
        <Link
          href={`/plans/${plan.id}`}
          transitionTypes={["nav-forward"]}
          className="pc-folder-card__link"
          aria-label={
            isId
              ? `Buka rencana ${plan.name} (${countryLabel}, ${plan.answers.degree} ${plan.answers.startYear})`
              : `Open plan ${plan.name} (${countryLabel}, ${plan.answers.degree} ${plan.answers.startYear})`
          }
        >
          {/* 1. Folder Back Plate */}
          <div className="pc-folder-card__back" aria-hidden="true" />

          {/* 2. Three Fanned-Out Scholarship / Country Image Cards */}
          <div className="pc-folder-card__stack" aria-hidden="true">
            {SLOT_POSITIONS.map((slot, idx) => {
              const imgUrl = images[idx];
              const canShowImage = Boolean(imgUrl) && !failedIdx[idx];

              return (
                <div
                  key={slot}
                  className={`pc-folder-card__photo pc-folder-card__photo--${slot}`}
                >
                  {canShowImage ? (
                    <img
                      src={imgUrl}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="pc-folder-card__img"
                      onError={() =>
                        setFailedIdx((prev) =>
                          prev[idx] ? prev : { ...prev, [idx]: true },
                        )
                      }
                    />
                  ) : (
                    <div
                      className={`pc-folder-card__poster pc-folder-card__poster--${slot}`}
                    >
                      <span className="pc-folder-card__poster-code">
                        {flagCode}
                      </span>
                      <strong className="pc-folder-card__poster-label">
                        {idx === 0
                          ? plan.answers.degree
                          : idx === 1
                            ? countryLabel
                            : String(plan.answers.startYear)}
                      </strong>
                      <span className="pc-folder-card__poster-year">
                        {idx === 2 ? countryLabel : String(plan.answers.startYear)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3. Translucent Frosted-Glass Front Pocket with Curved Top-Left Tab */}
          <div
            className="pc-folder-card__front"
            style={{
              clipPath: `url(#${clipId})`,
              WebkitClipPath: `url(#${clipId})`,
            }}
          >
            <svg
              className="pc-folder-card__front-rim"
              viewBox="0 0 320 196"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M 1,28 Q 1,1 27,1 L 114,1 C 139,1 144,40 173,40 L 293,40 Q 319,40 319,68 L 319,168 Q 319,195 293,195 L 27,195 Q 1,195 1,168 Z"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.34"
                strokeWidth="1.5"
                vectorEffect="non-scaling-stroke"
              />
            </svg>

            <div className="pc-folder-card__tab">
              <span className="pc-folder-card__tab-badge">{flagCode}</span>
            </div>

            <div className="pc-folder-card__status-slot">
              <span
                className={`pc-folder-card__status-pill ${
                  plan.outOfDate
                    ? "pc-folder-card__status-pill--warn"
                    : "pc-folder-card__status-pill--ok"
                }`}
              >
                <span className="pc-folder-card__status-dot" aria-hidden="true" />
                <span>
                  {plan.outOfDate
                    ? isId
                      ? "Cek lagi"
                      : "Check again"
                    : isId
                      ? "Tersimpan"
                      : "Saved"}
                </span>
              </span>
            </div>

            <div className="pc-folder-card__footer">
              <div className="pc-folder-card__meta-col">
                <span className="pc-folder-card__kicker">
                  {`${countryLabel} · ${plan.answers.degree} · ${plan.answers.startYear}`}
                </span>
                <h2 className="pc-folder-card__title">{plan.name}</h2>
              </div>
              <span className="pc-folder-card__arrow" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="m13 6 6 6-6 6" />
                </svg>
              </span>
            </div>
          </div>
        </Link>

        {/* Circular half-circle delete button above the link (never triggers navigation) */}
        <button
          type="button"
          className="pc-folder-card__delete"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRequestDelete(plan);
          }}
          aria-label={isId ? `Hapus ${plan.name}` : `Delete ${plan.name}`}
          title={isId ? `Hapus ${plan.name}` : `Delete ${plan.name}`}
          data-testid={`folder-delete-${plan.id}`}
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
          </svg>
        </button>
      </div>

      {/* 4. Soft Ambient Floor Shadow */}
      <div className="pc-folder-card__shadow" aria-hidden="true" />
    </article>
  );
}
