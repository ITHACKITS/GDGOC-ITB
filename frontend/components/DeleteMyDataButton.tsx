"use client";

import React, { useState } from "react";
import { useLanguage } from "@/lib/i18n/use-language";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { deleteAllWorkspaceData } from "./workspace-runtime";

export function DeleteMyDataButton() {
  const { lang } = useLanguage();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cleared, setCleared] = useState(false);

  const isId = lang === "id";
  const buttonLabel = isId ? "Hapus data saya" : "Delete my data";
  const clearedMessage = isId ? "Data lokal browser telah dihapus." : "Local browser data cleared.";

  return (
    <div className="about-delete-wrap">
      <button
        type="button"
        className="about-delete-btn"
        onClick={() => setConfirmOpen(true)}
        data-testid="about-delete-my-data"
        data-cleared={cleared ? "true" : "false"}
      >
        {buttonLabel}
      </button>

      <span className="about-delete-feedback" role="status" aria-live="polite">
        {cleared ? clearedMessage : ""}
      </span>

      <ConfirmDeleteModal
        open={confirmOpen}
        title={isId ? "Hapus semua data lokal?" : "Delete all local data?"}
        description={
          isId
            ? "Semua rencana tersimpan, sesi aktif, dan preferensi di browser ini akan dihapus permanen."
            : "This permanently clears your saved plans, active session, and browser preferences from this device."
        }
        confirmLabel={isId ? "Hapus" : "Delete"}
        cancelLabel={isId ? "Batal" : "Cancel"}
        onConfirm={() => {
          setConfirmOpen(false);
          deleteAllWorkspaceData();
          setCleared(true);
        }}
        onCancel={() => setConfirmOpen(false)}
        dialogTestId="confirm-delete-data-dialog"
        confirmTestId="confirm-delete-data-btn"
        cancelTestId="cancel-delete-data-btn"
      />
    </div>
  );
}
