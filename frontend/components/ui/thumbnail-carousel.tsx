"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/**
 * Coverflow photo carousel: the current photo sits in the middle, the previous and
 * next photos lean back in perspective on either side, and it advances on its own in
 * a loop every few seconds. Tap a side photo, swipe, or use the arrow keys to move. Adapts to however
 * many images it is given (0 renders nothing, 1 renders a single photo).
 *
 * Styling lives in styles/workspace-overhaul.css (`.ws-carousel*`).
 */

export interface CarouselImage {
  src: string;
  alt: string;
}

export interface ThumbnailCarouselProps {
  images: readonly CarouselImage[];
  /** Accessible name of the whole carousel. */
  label: string;
  /** Accessible name of a side photo button, e.g. "Show photo 2 of 3". */
  thumbLabel: (position: number, total: number) => string;
  /** Called when an image fails to load so the parent can drop it. */
  onImageError?: (src: string) => void;
  /** Time between automatic slide changes. Set 0 to turn autoplay off. */
  autoAdvanceMs?: number;
  className?: string;
}

const SWIPE_BUFFER = 40; // px a swipe must travel to change slide

type SlidePosition = "center" | "left" | "right" | "hidden";

const positionOf = (idx: number, current: number, total: number): SlidePosition => {
  if (idx === current) return "center";
  if (total === 2) return "right";
  if (idx === (current - 1 + total) % total) return "left";
  if (idx === (current + 1) % total) return "right";
  return "hidden";
};

export function ThumbnailCarousel({
  images,
  label,
  thumbLabel,
  onImageError,
  autoAdvanceMs = 3500,
  className,
}: ThumbnailCarouselProps) {
  const total = images.length;
  const [index, setIndex] = useState(0);
  const swipeStartX = useRef<number | null>(null);

  // Keep the index valid when images are removed (for example after a load error).
  const current = total === 0 ? 0 : Math.min(index, total - 1);

  const go = useCallback(
    (next: number) => {
      if (total === 0) return;
      setIndex(((next % total) + total) % total);
    },
    [total],
  );

  // Each photo stays autoAdvanceMs, then the next one slides in; looping, and the
  // count restarts after a manual change so a photo is never cut short.
  useEffect(() => {
    if (total < 2 || autoAdvanceMs <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      setIndex((prev) => (Math.min(prev, total - 1) + 1) % total);
    }, autoAdvanceMs);
    return () => window.clearTimeout(timer);
  }, [autoAdvanceMs, total, current]);

  if (total === 0) return null;

  const interactive = total > 1;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(current + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(current - 1);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    swipeStartX.current = event.clientX;
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = swipeStartX.current;
    swipeStartX.current = null;
    if (start === null) return;
    const dx = event.clientX - start;
    if (dx <= -SWIPE_BUFFER) go(current + 1);
    else if (dx >= SWIPE_BUFFER) go(current - 1);
  };

  return (
    <div
      className={["ws-carousel", className].filter(Boolean).join(" ")}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={interactive ? onKeyDown : undefined}
    >
      <div
        className="ws-carousel__stage"
        onPointerDown={interactive ? onPointerDown : undefined}
        onPointerUp={interactive ? onPointerUp : undefined}
        onPointerCancel={() => {
          swipeStartX.current = null;
        }}
      >
        {images.map((image, idx) => {
          const position = interactive ? positionOf(idx, current, total) : "center";
          const isSide = position === "left" || position === "right";
          return (
            <div
              key={image.src}
              className="ws-carousel__slide"
              data-position={position}
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} / ${total}`}
              aria-hidden={position === "center" ? undefined : true}
            >
              <img
                src={image.src}
                alt={image.alt}
                className="ws-carousel__img"
                width={640}
                height={480}
                draggable={false}
                onError={() => onImageError?.(image.src)}
              />
              {isSide && (
                <button
                  type="button"
                  className="ws-carousel__side-btn"
                  tabIndex={-1}
                  aria-label={thumbLabel(idx + 1, total)}
                  onClick={() => go(idx)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ThumbnailCarousel;
