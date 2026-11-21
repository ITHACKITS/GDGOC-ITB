"use client";

import { useEffect, useState } from "react";
import { c } from "./copy";

export type ToastTone = "status" | "error";

export interface ToastItem {
  id: string;
  message: string;
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
  /** Override auto-dismiss ms (default: 10000ms if action exists, 6000ms for status, null for error). */
  autoDismissMs?: number | null;
  /** Disable auto-dismiss (useful for static showcases). */
  persist?: boolean;
}

export interface ToastProps extends Omit<ToastItem, "id"> {
  id?: string;
  onDismiss?: () => void;
  /** When true (default), renders its own role="status" or role="alert". Set false inside ToastRegion. */
  standalone?: boolean;
  className?: string;
  testId?: string;
}

/**
 * Accessible Toast slip (desain.md §9.8; spec §0.2 item 11, WCAG 4.1.3):
 * - Auto-dismisses at 6s (status without action) or 10s (with Undo/action); never for error tone.
 * - Pauses timer while hovered or focused.
 * - Both Undo/action and Dismiss buttons enforce >= 44 x 44 CSS px hit targets.
 */
export function Toast({
  message,
  tone = "status",
  actionLabel,
  onAction,
  onDismiss,
  autoDismissMs,
  persist = false,
  standalone = true,
  className,
  testId,
}: ToastProps) {
  const [paused, setPaused] = useState(false);

  const resolvedDuration =
    persist || tone === "error"
      ? null
      : autoDismissMs !== undefined
        ? autoDismissMs
        : actionLabel
          ? 10000
          : 6000;

  useEffect(() => {
    if (paused || resolvedDuration === null || !onDismiss) return;
    const timer = window.setTimeout(() => {
      onDismiss();
    }, resolvedDuration);
    return () => window.clearTimeout(timer);
  }, [paused, resolvedDuration, onDismiss]);

  const role = standalone ? (tone === "error" ? "alert" : "status") : undefined;
  const ariaLive = standalone ? (tone === "error" ? "assertive" : "polite") : undefined;

  const classes = [
    "toast",
    tone === "error" ? "toast--error" : "",
    className ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classes}
      role={role}
      aria-live={ariaLive}
      aria-atomic={standalone ? true : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      data-testid={testId}
      data-toast-tone={tone}
    >
      <p className="toast__message">{message}</p>
      {actionLabel || onDismiss ? (
        <div className="toast__actions">
          {actionLabel && onAction ? (
            <button type="button" className="toast__action-btn" onClick={onAction}>
              {actionLabel}
            </button>
          ) : null}
          {onDismiss ? (
            <button
              type="button"
              className="toast__dismiss-btn"
              onClick={onDismiss}
              aria-label={c("toast.dismissLabel")}
            >
              {c("toast.dismiss")}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export interface ToastRegionProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  /** Maximum simultaneous visible toasts (desain.md §9.8: max 2). */
  maxVisible?: number;
  className?: string;
  testId?: string;
}

/**
 * Persistent live region wrapper (WCAG 4.1.3):
 * Stays mounted in the DOM even when `toasts` is empty so screen readers announce updates reliably.
 */
export function ToastRegion({
  toasts,
  onDismiss,
  maxVisible = 2,
  className,
  testId,
}: ToastRegionProps) {
  const visible = toasts.slice(0, maxVisible);
  const statusToasts = visible.filter((item) => (item.tone ?? "status") === "status");
  const errorToasts = visible.filter((item) => item.tone === "error");

  return (
    <div className={className ? `toast-region ${className}` : "toast-region"} data-testid={testId}>
      <div role="status" aria-live="polite" aria-atomic="true" className="toast-region">
        {statusToasts.map((item) => (
          <Toast
            key={item.id}
            {...item}
            standalone={false}
            onDismiss={() => onDismiss(item.id)}
          />
        ))}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="toast-region">
        {errorToasts.map((item) => (
          <Toast
            key={item.id}
            {...item}
            standalone={false}
            onDismiss={() => onDismiss(item.id)}
          />
        ))}
      </div>
    </div>
  );
}
