"use client";

import { motion, useMotionValue, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";

/**
 * Thumbnail carousel: drag or tap to change slide, active slide scales up,
 * thumbnail row underneath. Adapts to however many images it is given
 * (0 renders nothing, 1 renders a single slide with no controls).
 *
 * Styling lives in styles/workspace-overhaul.css (`.ws-carousel*`); the project
 * has no Tailwind, so the original utility classes were translated to plain CSS.
 */

export interface CarouselImage {
  src: string;
  alt: string;
}

export interface ThumbnailCarouselProps {
  images: readonly CarouselImage[];
  /** Accessible name of the whole carousel. */
  label: string;
  /** Accessible name of a thumbnail button, e.g. "Show photo 2 of 3". */
  thumbLabel: (position: number, total: number) => string;
  /** Called when an image fails to load so the parent can drop it. */
  onImageError?: (src: string) => void;
  /** Time between automatic slide changes. Set 0 to turn autoplay off. */
  autoAdvanceMs?: number;
  className?: string;
}

const DRAG_BUFFER = 50; // px a drag must travel to change slide
const ACTIVE_SCALE = 0.95;
const INACTIVE_SCALE = 0.85;

const SPRING = { type: "spring" as const, mass: 1.4, stiffness: 380, damping: 42 };
const NO_MOTION = { duration: 0 };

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
  const [paused, setPaused] = useState(false);
  const dragX = useMotionValue(0);
  const reduceMotion = useReducedMotion();
  const transition = reduceMotion ? NO_MOTION : SPRING;

  // Keep the index valid when images are removed (for example after a load error).
  const safeIndex = total === 0 ? 0 : Math.min(index, total - 1);

  const go = useCallback(
    (next: number) => {
      if (total === 0) return;
      setIndex(Math.max(0, Math.min(total - 1, next)));
    },
    [total],
  );

  useEffect(() => {
    if (total < 2 || autoAdvanceMs <= 0 || reduceMotion || paused) return;
    const timer = setInterval(() => {
      // Never advance under the user's finger.
      if (dragX.get() !== 0) return;
      setIndex((prev) => (Math.min(prev, total - 1) + 1) % total);
    }, autoAdvanceMs);
    return () => clearInterval(timer);
  }, [autoAdvanceMs, dragX, paused, reduceMotion, total]);

  if (total === 0) return null;

  const onDragEnd = () => {
    const x = dragX.get();
    if (x <= -DRAG_BUFFER) go(safeIndex + 1);
    else if (x >= DRAG_BUFFER) go(safeIndex - 1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(safeIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(safeIndex - 1);
    }
  };

  const interactive = total > 1;

  return (
    <div
      className={["ws-carousel", className].filter(Boolean).join(" ")}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={interactive ? onKeyDown : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="ws-carousel__viewport">
        <motion.div
          className="ws-carousel__track"
          drag={interactive ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          style={{ x: dragX }}
          animate={{ translateX: `-${safeIndex * 100}%` }}
          transition={transition}
          onDragEnd={onDragEnd}
        >
          {images.map((image, idx) => (
            <motion.div
              key={image.src}
              className="ws-carousel__slide"
              role="group"
              aria-roledescription="slide"
              aria-label={`${idx + 1} / ${total}`}
              aria-hidden={idx === safeIndex ? undefined : true}
              animate={{ scale: !interactive || idx === safeIndex ? ACTIVE_SCALE : INACTIVE_SCALE }}
              transition={transition}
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
            </motion.div>
          ))}
        </motion.div>
      </div>

      {interactive && (
        <div className="ws-carousel__thumbs">
          {images.map((image, idx) => (
            <button
              key={image.src}
              type="button"
              className="ws-carousel__thumb"
              aria-label={thumbLabel(idx + 1, total)}
              aria-current={idx === safeIndex ? "true" : undefined}
              onClick={() => go(idx)}
            >
              <img src={image.src} alt="" width={104} height={88} draggable={false} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default ThumbnailCarousel;
