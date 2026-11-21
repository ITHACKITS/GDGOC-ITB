"use client";

import { useEffect, useRef } from "react";
import { t } from "@/lib/i18n";

export interface DeleteDataDialogProps {
  open: boolean;
  savedOn?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Accessible confirmation dialog for "Delete my data" (spec §0.2 item 8, desain.md §9.11).
 * Clears personal localStorage & sessionStorage while preserving motion preference.
 */
export function DeleteDataDialog({
  open,
  savedOn,
  onConfirm,
  onCancel,
}: DeleteDataDialogProps) {
  const keepBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    keepBtnRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-data-dialog-title"
        aria-describedby="delete-data-dialog-desc"
        className="dialog-panel"
        data-testid="delete-data-dialog"
      >
        <h2 id="delete-data-dialog-title" className="dialog-panel__title">
          {t("privacy.deleteMyData")}
        </h2>
        <p id="delete-data-dialog-desc" className="dialog-panel__body">
          {t("privacy.deleteConfirm")}
        </p>
        {savedOn ? (
          <p className="slip-question__hint">{t("privacy.savedOn", { date: savedOn })}</p>
        ) : null}
        <p className="slip-question__hint">{t("privacy.sharedComputerNudge")}</p>

        <div className="dialog-panel__actions">
          <button
            ref={keepBtnRef}
            type="button"
            className="btn btn--secondary"
            onClick={onCancel}
            data-testid="delete-data-keep"
          >
            {t("privacy.keepAction")}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={onConfirm}
            data-testid="delete-data-confirm"
          >
            {t("privacy.deleteAction")}
          </button>
        </div>
      </div>
    </div>
  );
}
