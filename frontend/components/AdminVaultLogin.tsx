"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/styles/admin-broadsheet.css";
import { AsciiCreatureBackdropCanvas } from "./AsciiCreatureBackdropCanvas";
import { OverseasCompassLogo } from "./OverseasLogo";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";

export function AdminVaultLogin() {
  const router = useRouter();
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg(
        isId
          ? "Masukkan email dan sandi administrator."
          : "Enter both administrator email and passphrase.",
      );
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setErrorMsg(
          data.message ??
            (isId
              ? "Kredensial administrator ditolak."
              : "Administrator credentials were rejected."),
        );
        setSubmitting(false);
        return;
      }

      router.refresh();
    } catch {
      setErrorMsg(
        isId
          ? "Gagal menghubungi server autentikasi admin."
          : "Could not reach the administrator auth endpoint.",
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="pc-shell admin-shell admin-vault-shell"
      data-time-theme={activeTheme}
      data-testid="admin-vault-login-page"
    >
      <AsciiCreatureBackdropCanvas species="dolphins" />

      <main id="main" tabIndex={-1} className="admin-vault">
        <section className="admin-vault__folio" aria-labelledby="admin-vault-title">
          <div className="admin-vault__editorial">
            <div className="admin-vault__seal-row">
              <OverseasCompassLogo className="admin-vault__logo" />
              <span className="admin-tabular admin-vault__tag">
                {isId ? "AKSES KURATOR TERBATAS" : "RESTRICTED CURATOR ACCESS"}
              </span>
            </div>

            <h1 id="admin-vault-title" className="admin-vault__title">
              {isId ? "Ruang Verifikasi Sumber" : "Source Verification Vault"}
            </h1>

            <p className="admin-vault__lead">
              {isId
                ? "Registri sumber beasiswa Overseas dilindungi oleh sesi administrator terpisah. Hanya kurator terautentikasi yang dapat memeriksa URL resmi, memperbarui status verifikasi, atau menerbitkan sumber katalog."
                : "The Overseas scholarship registry is isolated behind a dedicated administrator session. Only authenticated curators may inspect official portals, update human verification state, or publish catalog sources."}
            </p>

            <dl className="admin-vault__posture">
              <div>
                <dt>{isId ? "Isolasi Sesi" : "Session Isolation"}</dt>
                <dd>HttpOnly · SameSite=Strict · HMAC-SHA256</dd>
              </div>
              <div>
                <dt>{isId ? "Perlindungan Sandi" : "Credential Verification"}</dt>
                <dd>Salted scrypt · timingSafeEqual · Rate-limited</dd>
              </div>
              <div>
                <dt>{isId ? "Perlindungan SSRF" : "Discovery Guard"}</dt>
                <dd>Public HTTPS only · DNS private-IP block</dd>
              </div>
            </dl>

            <div className="admin-vault__back">
              <Link href="/" className="admin-pill-btn admin-pill-btn--secondary">
                {isId ? "Kembali ke beranda" : "Return to landing"}
              </Link>
              <Link href="/about" className="admin-ext-link">
                {isId ? "Lihat atlas publik" : "View public source atlas"}
              </Link>
            </div>
          </div>

          <div className="admin-vault__panel">
            <h2 className="admin-vault__panel-heading">
              {isId ? "Masuk sebagai Administrator" : "Administrator Sign In"}
            </h2>
            <p className="admin-vault__panel-sub">
              {isId
                ? "Gunakan kredensial kurator yang dikonfigurasi pada server."
                : "Authenticate with server-provisioned curator credentials."}
            </p>

            <form onSubmit={handleSubmit} className="admin-vault__form" noValidate>
              <label className="admin-field">
                <span>{isId ? "Email Administrator" : "Administrator Email"}</span>
                <input
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@overseas.id"
                  className="admin-input"
                  disabled={submitting}
                  data-testid="admin-login-email"
                  required
                />
              </label>

              <label className="admin-field">
                <span>{isId ? "Sandi Administrator" : "Administrator Passphrase"}</span>
                <div className="admin-vault__pw-wrap">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isId ? "Masukkan sandi admin" : "Enter admin passphrase"}
                    className="admin-input admin-vault__pw-input"
                    disabled={submitting}
                    data-testid="admin-login-password"
                    required
                  />
                  <button
                    type="button"
                    className="admin-vault__pw-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide passphrase" : "Show passphrase"}
                  >
                    {showPassword ? (isId ? "Sembunyi" : "Hide") : isId ? "Lihat" : "Show"}
                  </button>
                </div>
              </label>

              {errorMsg && (
                <div role="alert" className="admin-alert admin-alert--error" data-testid="admin-login-error">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                className="admin-pill-btn admin-pill-btn--primary admin-vault__submit"
                disabled={submitting}
                data-testid="admin-login-submit"
              >
                {submitting
                  ? isId
                    ? "Memverifikasi..."
                    : "Verifying credentials..."
                  : isId
                    ? "Buka Registri Admin"
                    : "Unlock Admin Registry"}
              </button>
            </form>
          </div>
        </section>
      </main>
    </div>
  );
}
