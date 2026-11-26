"use client";

import {
  Children,
  createContext,
  useContext,
  useState,
  type CSSProperties,
  type ComponentPropsWithoutRef,
} from "react";
import { timelineProgress } from "@/frontend/lib/workspace-tabs";
import "@/styles/timeline.css";

/**
 * Timeline primitives with the same API as the shadcn / Origin UI timeline
 * (Timeline, TimelineItem, TimelineHeader, TimelineSeparator, TimelineDate,
 * TimelineTitle, TimelineIndicator, TimelineContent).
 *
 * The original relies on Tailwind, `cn()` and `@radix-ui/react-slot`; this project
 * has none of them, so styling lives in `styles/timeline.css` and `asChild` is not
 * supported. Steps with `step <= activeStep` are marked `data-completed`.
 */

type Orientation = "horizontal" | "vertical";

interface TimelineContextValue {
  activeStep: number;
  setActiveStep: (step: number) => void;
}

const TimelineContext = createContext<TimelineContextValue | null>(null);

function useTimeline(): TimelineContextValue {
  const ctx = useContext(TimelineContext);
  if (!ctx) throw new Error("Timeline parts must be used inside <Timeline>.");
  return ctx;
}

function join(...classes: (string | undefined | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

export interface TimelineProps extends ComponentPropsWithoutRef<"div"> {
  /** Last completed step when uncontrolled (1-based; 0 = nothing completed). */
  defaultValue?: number;
  /** Last completed step when controlled. */
  value?: number;
  onValueChange?: (step: number) => void;
  orientation?: Orientation;
}

export function Timeline({
  defaultValue = 1,
  value,
  onValueChange,
  orientation = "vertical",
  className,
  style,
  children,
  ...props
}: TimelineProps) {
  const [inner, setInner] = useState(defaultValue);
  const activeStep = value ?? inner;
  const count = Children.count(children);
  const setActiveStep = (step: number) => {
    if (value === undefined) setInner(step);
    onValueChange?.(step);
  };
  return (
    <TimelineContext.Provider value={{ activeStep, setActiveStep }}>
      <div
        data-slot="timeline"
        data-orientation={orientation}
        className={join("tl", className)}
        style={
          {
            "--tl-count": Math.max(1, count),
            "--tl-progress": timelineProgress(activeStep, count),
            ...style,
          } as CSSProperties
        }
        {...props}
      >
        {children}
      </div>
    </TimelineContext.Provider>
  );
}

export interface TimelineItemProps extends ComponentPropsWithoutRef<"div"> {
  step: number;
}

export function TimelineItem({ step, className, ...props }: TimelineItemProps) {
  const { activeStep } = useTimeline();
  return (
    <div
      data-slot="timeline-item"
      data-completed={step <= activeStep || undefined}
      className={join("tl-item", className)}
      {...props}
    />
  );
}

export function TimelineHeader({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div data-slot="timeline-header" className={join("tl-header", className)} {...props} />;
}

export function TimelineSeparator({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="timeline-separator"
      aria-hidden="true"
      className={join("tl-separator", className)}
      {...props}
    />
  );
}

export function TimelineDate({ className, ...props }: ComponentPropsWithoutRef<"time">) {
  return <time data-slot="timeline-date" className={join("tl-date", className)} {...props} />;
}

export function TimelineTitle({ className, ...props }: ComponentPropsWithoutRef<"h3">) {
  return <h3 data-slot="timeline-title" className={join("tl-title", className)} {...props} />;
}

export function TimelineIndicator({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="timeline-indicator"
      aria-hidden="true"
      className={join("tl-indicator", className)}
      {...props}
    />
  );
}

export function TimelineContent({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return <div data-slot="timeline-content" className={join("tl-content", className)} {...props} />;
}
