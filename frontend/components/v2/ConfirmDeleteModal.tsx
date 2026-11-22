"use client";

import React, { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useTimeTheme } from "@/lib/v2/time-theme";

export interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  dialogTestId?: string;
  confirmTestId?: string;
  cancelTestId?: string;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  dialogTestId,
  confirmTestId,
  cancelTestId,
}: ConfirmDeleteModalProps) {
  const activeTheme = useTimeTheme();
  const titleId = useId();
  const descId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);
  const onCancelRef = useRef(onCancel);
  useEffect(() => {
    onCancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    if (!open) return;

    cancelBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancelRef.current();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const modalNode = (
    <div
      className="pc-confirm-backdrop"
      data-time-theme={activeTheme}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onCancel();
        }
      }}
    >
      <div
        className="pc-confirm-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        data-time-theme={activeTheme}
        data-testid={dialogTestId}
      >
        <div className="pc-confirm-modal__icon" aria-hidden="true">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>

        <h2 id={titleId} className="pc-confirm-modal__title">
          {title}
        </h2>

        <p id={descId} className="pc-confirm-modal__desc">
          {description}
        </p>

        <div className="pc-confirm-modal__actions">
          <button
            ref={cancelBtnRef}
            type="button"
            className="btn btn--secondary pc-confirm-modal__btn"
            onClick={onCancel}
            data-testid={cancelTestId}
          >
            {cancelLabel}
          </button>

          <button
            type="button"
            className="btn btn--primary pc-confirm-modal__btn pc-confirm-modal__btn--danger"
            onClick={onConfirm}
            data-testid={confirmTestId}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document !== "undefined") {
    return createPortal(modalNode, document.body);
  }

  return modalNode;
}
