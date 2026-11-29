"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import "@/styles/profile-menu.css";

// The profile button in the navbar pill and its popup: who is signed in, and the user's own
// Gemini API key. The AI features only run once a key is saved; the server picks the model.
// Other parts of the app can open it with: window.dispatchEvent(new Event(OPEN_PROFILE_EVENT)).

export const OPEN_PROFILE_EVENT = "overseas-open-profile";
/** Fired after the key is saved or removed, so chat panels can update their notice. */
export const GEMINI_KEY_CHANGED_EVENT = "overseas-gemini-key-changed";

interface Identity {
  displayName: string;
  email: string;
  role: "user" | "admin";
  expiresAt: string;
}

interface KeyStatus {
  hasKey: boolean;
  masked: string | null;
}

type Lang = "en" | "id";

const COPY = {
  en: {
    open: "Profile",
    title: "Profile",
    close: "Close",
    scholar: "Scholar",
    admin: "Administrator",
    sessionUntil: "Signed in until",
    keyTitle: "Gemini API key",
    keyOn: "AI on",
    keyOff: "AI off",
    keySaved: "Saved key",
    keyPlaceholder: "Paste your Gemini API key",
    save: "Save key",
    saving: "Checking with Google…",
    replace: "Replace key",
    remove: "Remove",
    show: "Show",
    hide: "Hide",
    getKey: "Get a free key at Google AI Studio",
    ok: "Key saved. The AI is on.",
    removed: "Key removed. The AI is off.",
    errFormat: "That doesn't look like a Gemini API key.",
    errRejected: "Google rejected this key. Check it in AI Studio and try again.",
    errUnreachable: "Couldn't reach Google to check the key. Try again in a moment.",
    errRate: "Too many tries. Wait a minute and try again.",
    errGeneric: "Something went wrong. Try again.",
  },
  id: {
    open: "Profil",
    title: "Profil",
    close: "Tutup",
    scholar: "Pelamar",
    admin: "Administrator",
    sessionUntil: "Masuk sampai",
    keyTitle: "API key Gemini",
    keyOn: "AI aktif",
    keyOff: "AI mati",
    keySaved: "Key tersimpan",
    keyPlaceholder: "Tempel API key Gemini-mu",
    save: "Simpan key",
    saving: "Mengecek ke Google…",
    replace: "Ganti key",
    remove: "Hapus",
    show: "Lihat",
    hide: "Sembunyikan",
    getKey: "Dapatkan key gratis di Google AI Studio",
    ok: "Key tersimpan. AI aktif.",
    removed: "Key dihapus. AI mati.",
    errFormat: "Itu tidak terlihat seperti API key Gemini.",
    errRejected: "Google menolak key ini. Cek lagi di AI Studio lalu coba lagi.",
    errUnreachable: "Tidak bisa menghubungi Google untuk mengecek key. Coba lagi sebentar lagi.",
    errRate: "Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.",
    errGeneric: "Terjadi kesalahan. Coba lagi.",
  },
} as const;

const ERRORS: Record<string, keyof (typeof COPY)["en"]> = {
  INVALID_FORMAT: "errFormat",
  REJECTED_BY_GOOGLE: "errRejected",
  GOOGLE_UNREACHABLE: "errUnreachable",
  RATE_LIMITED: "errRate",
};

function UserIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}

export function ProfileMenu({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const [open, setOpen] = useState(false);
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [draft, setDraft] = useState("");
  const [reveal, setReveal] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const titleId = useId();

  const refresh = useCallback(async () => {
    try {
      const [sessionRes, keyRes] = await Promise.all([
        fetch("/api/auth/session", { credentials: "same-origin" }),
        fetch("/api/profile/gemini-key", { credentials: "same-origin" }),
      ]);
      const session = sessionRes.ok ? ((await sessionRes.json()) as { user?: Identity | null }) : null;
      setIdentity(session?.user ?? null);
      setStatus(keyRes.ok ? ((await keyRes.json()) as KeyStatus) : null);
    } catch {
      // leave the last known state
    }
  }, []);

  // Know the key status from the start, so the button can show a dot when the AI is off.
  useEffect(() => {
    void refresh();
    const openFromElsewhere = () => setOpen(true);
    window.addEventListener(OPEN_PROFILE_EVENT, openFromElsewhere);
    return () => window.removeEventListener(OPEN_PROFILE_EVENT, openFromElsewhere);
  }, [refresh]);

  useEffect(() => {
    if (!open) return undefined;
    void refresh();
    setMessage(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (panelRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    const focus = window.setTimeout(() => panelRef.current?.focus(), 0);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
      window.clearTimeout(focus);
    };
  }, [open, refresh]);

  const showEditor = !status?.hasKey || editing;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profile/gemini-key", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: draft.trim() }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<KeyStatus> & { error?: string };
      if (res.ok && body.hasKey) {
        setStatus({ hasKey: true, masked: body.masked ?? null });
        setDraft("");
        setEditing(false);
        setReveal(false);
        setMessage({ kind: "ok", text: t.ok });
        window.dispatchEvent(new Event(GEMINI_KEY_CHANGED_EVENT));
      } else {
        setMessage({ kind: "error", text: t[ERRORS[body.error ?? ""] ?? "errGeneric"] });
        inputRef.current?.focus();
      }
    } catch {
      setMessage({ kind: "error", text: t.errGeneric });
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profile/gemini-key", { method: "DELETE", credentials: "same-origin" });
      if (res.ok) {
        setStatus({ hasKey: false, masked: null });
        setEditing(false);
        setMessage({ kind: "ok", text: t.removed });
        window.dispatchEvent(new Event(GEMINI_KEY_CHANGED_EVENT));
      } else {
        setMessage({ kind: "error", text: t.errGeneric });
      }
    } catch {
      setMessage({ kind: "error", text: t.errGeneric });
    } finally {
      setBusy(false);
    }
  };

  const initial = (identity?.displayName || identity?.email || "?").trim().charAt(0).toUpperCase();
  const until = identity?.expiresAt
    ? new Date(identity.expiresAt).toLocaleString(lang === "id" ? "id-ID" : "en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="pc-nav-icon-btn pc-profile-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={status && !status.hasKey ? `${t.open} · ${t.keyOff}` : t.open}
        title={t.open}
        data-active={open ? "true" : "false"}
        data-testid="topbar-profile-btn"
      >
        <UserIcon />
        {status && !status.hasKey ? <span className="pc-profile-btn__dot" aria-hidden="true" /> : null}
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              className="pc-profile-pop"
              role="dialog"
              aria-modal="false"
              aria-labelledby={titleId}
              tabIndex={-1}
              data-testid="profile-popup"
            >
              <div className="pc-profile-pop__head">
                <h2 id={titleId} className="pc-profile-pop__title">
                  {t.title}
                </h2>
                <button type="button" className="pc-profile-pop__close" onClick={() => setOpen(false)} aria-label={t.close}>
                  ×
                </button>
              </div>

              <section className="pc-profile-pop__identity" data-testid="profile-identity">
                <span className="pc-profile-pop__avatar" aria-hidden="true">
                  {initial}
                </span>
                <div className="pc-profile-pop__who">
                  <strong>{identity?.displayName || "—"}</strong>
                  <span>{identity?.email || "—"}</span>
                  <span className="pc-profile-pop__meta">
                    {identity?.role === "admin" ? t.admin : t.scholar}
                    {until ? ` · ${t.sessionUntil} ${until}` : ""}
                  </span>
                </div>
              </section>

              <section className="pc-profile-pop__key" aria-label={t.keyTitle}>
                <div className="pc-profile-pop__key-head">
                  <h3>{t.keyTitle}</h3>
                  <span className="pc-profile-pop__chip" data-on={status?.hasKey ? "true" : "false"} data-testid="profile-ai-status">
                    {status?.hasKey ? t.keyOn : t.keyOff}
                  </span>
                </div>

                {status?.hasKey && !editing ? (
                  <div className="pc-profile-pop__saved">
                    <span>
                      {t.keySaved}: <code data-testid="profile-key-masked">{status.masked}</code>
                    </span>
                    <span className="pc-profile-pop__actions">
                      <button type="button" className="pc-profile-pop__link" onClick={() => setEditing(true)} disabled={busy}>
                        {t.replace}
                      </button>
                      <button type="button" className="pc-profile-pop__link pc-profile-pop__link--danger" onClick={remove} disabled={busy} data-testid="profile-key-remove">
                        {t.remove}
                      </button>
                    </span>
                  </div>
                ) : null}

                {showEditor ? (
                  <form className="pc-profile-pop__form" onSubmit={save}>
                    <div className="pc-profile-pop__field">
                      <input
                        ref={inputRef}
                        type={reveal ? "text" : "password"}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        placeholder={t.keyPlaceholder}
                        aria-label={t.keyTitle}
                        autoComplete="off"
                        spellCheck={false}
                        data-testid="profile-key-input"
                      />
                      <button type="button" className="pc-profile-pop__link" onClick={() => setReveal((v) => !v)}>
                        {reveal ? t.hide : t.show}
                      </button>
                    </div>
                    <button type="submit" className="pc-profile-pop__save" disabled={busy || draft.trim().length === 0} data-testid="profile-key-save">
                      {busy ? t.saving : t.save}
                    </button>
                  </form>
                ) : null}

                {message ? (
                  <p className="pc-profile-pop__message" data-kind={message.kind} role={message.kind === "error" ? "alert" : "status"} data-testid="profile-key-message">
                    {message.text}
                  </p>
                ) : null}

                <a className="pc-profile-pop__help" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">
                  {t.getKey} ↗
                </a>
              </section>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
