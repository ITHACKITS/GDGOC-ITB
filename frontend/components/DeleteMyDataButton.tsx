"use client";

import React, { useState } from "react";
import { useLanguage } from "@/lib/i18n/use-language";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";

type DeleteState = "idle" | "working" | "done" | "error";

export function DeleteMyDataButton() {
  const { lang } = useLanguage();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [state, setState] = useState<DeleteState>("idle");
  const [accountRemoved, setAccountRemoved] = useState(false);

  const isId = lang === "id";
  const buttonLabel = isId ? "Hapus data saya" : "Delete my data";
  const doneMessage = accountRemoved
    ? isId
      ? "Akun di server dan data browser telah dihapus. Sesi ini sudah berakhir."
      : "Your server account and browser data are deleted. This session has ended."
    : isId
      ? "Data browser telah dihapus."
      : "Browser data cleared.";
  const errorMessage = isId
    ? "Akun belum bisa dihapus dari server. Tidak ada yang dihapus; coba lagi."
    : "Your account could not be deleted on the server. Nothing was deleted; please try again.";

  const runDelete = async () => {
    setConfirmOpen(false);
    setState("working");
    let removed = false;
    try {
      const res = await fetch("/api/auth/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ confirm: "DELETE" }),
      });
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as { removed?: boolean };
        removed = json.removed === true;
      } else if (res.status !== 401) {
        // 401 = nobody is signed in, so there is no account to erase; anything else is a real failure
        // and nothing is cleared, so the page never claims an erasure that did not happen.
        setState("error");
        return;
      }
    } catch {
      setState("error");
      return;
    }
    const runtime = await import("./workspace-runtime");
    runtime.deleteAllWorkspaceData();
    setAccountRemoved(removed);
    setState("done");
  };

  return (
    <div className="about-delete-wrap">
      <button
        type="button"
        className="about-delete-btn"
        onClick={() => setConfirmOpen(true)}
        disabled={state === "working"}
        data-testid="about-delete-my-data"
        data-cleared={state === "done" ? "true" : "false"}
      >
        {buttonLabel}
      </button>

      <span className="about-delete-feedback" role="status" aria-live="polite">
        {state === "done" ? doneMessage : state === "error" ? errorMessage : ""}
      </span>

      <ConfirmDeleteModal
        open={confirmOpen}
        title={isId ? "Hapus akun dan semua data?" : "Delete your account and all data?"}
        description={
          isId
            ? "Akunmu (nama, email, kata sandi) dihapus dari server, sesi ini berakhir, dan semua rencana tersimpan serta preferensi di browser ini dihapus permanen. Tindakan ini tidak bisa dibatalkan."
            : "Your account (name, email, password) is deleted from the server, this session ends, and all saved plans and preferences in this browser are cleared. This cannot be undone."
        }
        confirmLabel={isId ? "Hapus" : "Delete"}
        cancelLabel={isId ? "Batal" : "Cancel"}
        onConfirm={() => {
          void runDelete();
        }}
        onCancel={() => setConfirmOpen(false)}
        dialogTestId="confirm-delete-data-dialog"
        confirmTestId="confirm-delete-data-btn"
        cancelTestId="cancel-delete-data-btn"
      />
    </div>
  );
}
