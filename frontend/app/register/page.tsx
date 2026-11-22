"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/styles/auth.css";
import { AsciiAuthCanvas } from "@/components/AsciiAuthCanvas";
import { OverseasCompassLogo } from "@/components/OverseasLogo";
import { PageTransition } from "@/components/PageTransition";
import { useLanguage } from "@/lib/i18n/use-language";
import {
  ACCOUNT_STORAGE_KEY,
  DEMO_ACCOUNT_EMAIL,
  EXTRACTED_PROFILE_SESSION_KEY,
  clearActiveRunSession,
  loadActiveRunSession,
  loadPrefs,
} from "@/components/workspace-runtime";
import {
  resolveActiveTheme,
  SKY_THEME_STORAGE_KEY,
  type TimeOfDayTheme,
} from "@/lib/time-theme";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function HomeIcon() {
  return (
    <svg
      className="pc-auth-home-svg"
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        className="pc-auth-home-fill"
        d="M5 9.1L12 3.2L19 9.1V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9.1Z"
        stroke="none"
      />
      <path
        className="pc-auth-home-body"
        d="M3 10.5L12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"
      />
      <path
        className="pc-auth-home-door"
        d="M9.5 21v-6.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V21"
      />
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {open ? (
        <>
          <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C7 20 2.73 16.89 1 12c.74-2.1 2.02-3.96 3.68-5.38" />
          <path d="M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.11 11 8a11.05 11.05 0 0 1-2.16 3.19" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      ) : (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  );
}

type RegisterErrorField = "fullName" | "email" | "password" | "confirmPassword" | null;

const REGISTER_COPY = {
  en: {
    artLabel: "Interactive ASCII butterflies",
    backHome: "Back to home",
    homeTitle: "Home",
    title: "Sign Up to Overseas",
    subtitle: "Join today to unlock your future abroad.",
    nameLabel: "Full Name",
    namePlaceholder: "e.g. Maya Sari",
    emailLabel: "Email",
    emailPlaceholder: "you@example.com",
    passwordLabel: "Password",
    passwordPlaceholder: "Create a password",
    confirmLabel: "Confirm Password",
    confirmPlaceholder: "Confirm your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    showConfirm: "Show confirm password",
    hideConfirm: "Hide confirm password",
    submit: "Register",
    submitting: "Creating account...",
    haveAccount: "Already have an account?",
    loginHere: "Log in here",
    privacy: "Passwords are scrypt-hashed server-side with signed HttpOnly session cookies.",
    errNameMin: "Enter your full name.",
    errEmailRequired: "Enter your email address.",
    errEmailInvalid: "Enter a valid email address.",
    errPasswordMin: "Password must be at least 8 characters with letters and numbers.",
    errConfirmMismatch: "Passwords do not match.",
    errNetwork: "Could not reach the registration server. Try again.",
  },
  id: {
    artLabel: "Kanvas ASCII kupu-kupu interaktif",
    backHome: "Kembali ke beranda",
    homeTitle: "Beranda",
    title: "Daftar ke Overseas",
    subtitle: "Bergabung hari ini untuk memulai langkah kuliah ke luar negeri.",
    nameLabel: "Nama Lengkap",
    namePlaceholder: "cth. Maya Sari",
    emailLabel: "Email",
    emailPlaceholder: "nama@contoh.com",
    passwordLabel: "Kata Sandi",
    passwordPlaceholder: "Buat kata sandi",
    confirmLabel: "Konfirmasi Kata Sandi",
    confirmPlaceholder: "Ulangi kata sandi Anda",
    showPassword: "Tampilkan kata sandi",
    hidePassword: "Sembunyikan kata sandi",
    showConfirm: "Tampilkan konfirmasi kata sandi",
    hideConfirm: "Sembunyikan konfirmasi kata sandi",
    submit: "Daftar",
    submitting: "Membuat akun...",
    haveAccount: "Sudah punya akun?",
    loginHere: "Masuk di sini",
    privacy: "Kata sandi di-hash dengan scrypt di server menggunakan cookie sesi HttpOnly.",
    errNameMin: "Masukkan nama lengkap Anda.",
    errEmailRequired: "Masukkan alamat email Anda.",
    errEmailInvalid: "Masukkan alamat email yang valid.",
    errPasswordMin: "Kata sandi minimal 8 karakter berisi huruf dan angka.",
    errConfirmMismatch: "Konfirmasi kata sandi tidak cocok.",
    errNetwork: "Gagal menghubungi server pendaftaran. Coba lagi.",
  },
} as const;

export default function RegisterPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = REGISTER_COPY[lang];
  const fullNameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const confirmRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorField, setErrorField] = useState<RegisterErrorField>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeTheme, setActiveTheme] = useState<TimeOfDayTheme>("night");
  const [isHomePressed, setIsHomePressed] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const prefs = loadPrefs();
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", prefs.motionMode);
    }

    const syncTheme = () => {
      setActiveTheme(resolveActiveTheme(window.location.search));
    };
    syncTheme();

    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === SKY_THEME_STORAGE_KEY) {
        syncTheme();
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const clearFieldError = (field: Exclude<RegisterErrorField, null>) => {
    if (errorField === field) {
      setErrorField(null);
      setErrorMessage(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorField("fullName");
      setErrorMessage(copy.errNameMin);
      fullNameRef.current?.focus();
      return;
    }
    if (!trimmedEmail) {
      setErrorField("email");
      setErrorMessage(copy.errEmailRequired);
      emailRef.current?.focus();
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setErrorField("email");
      setErrorMessage(copy.errEmailInvalid);
      emailRef.current?.focus();
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setErrorField("password");
      setErrorMessage(copy.errPasswordMin);
      passwordRef.current?.focus();
      return;
    }
    if (confirmPassword !== password) {
      setErrorField("confirmPassword");
      setErrorMessage(copy.errConfirmMismatch);
      confirmRef.current?.focus();
      return;
    }

    setErrorField(null);
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          password,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        message?: string;
        user?: { email: string; displayName: string };
      };

      if (!res.ok || !data.ok || !data.user) {
        setErrorField("email");
        setErrorMessage(data.message ?? copy.errEmailInvalid);
        setSubmitting(false);
        return;
      }

      try {
        window.localStorage.setItem(
          ACCOUNT_STORAGE_KEY,
          JSON.stringify({
            displayName: data.user.displayName,
            email: data.user.email,
            signedInAt: new Date().toISOString(),
          }),
        );
      } catch {
        // Continue navigation even if localStorage is unavailable
      }

      if (data.user.email.toLowerCase() !== DEMO_ACCOUNT_EMAIL) {
        if (loadActiveRunSession()?.dossier?.id?.startsWith("demo-arya-")) {
          clearActiveRunSession();
          try {
            window.sessionStorage.removeItem(EXTRACTED_PROFILE_SESSION_KEY);
          } catch {
            // Ignore sessionStorage errors
          }
        }
      }

      router.push("/start", { transitionTypes: ["nav-forward"] });
      router.refresh();
    } catch {
      setErrorField("email");
      setErrorMessage(copy.errNetwork);
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div
        className="pc-auth-page pc-auth-page--reversed"
        data-time-theme={activeTheme}
        data-testid="register-page"
      >
        <aside className="pc-auth-art-pane" aria-label={copy.artLabel}>
          <AsciiAuthCanvas mode="butterflies" theme={activeTheme} />
        </aside>

        <div className="pc-auth-form-pane">
          <header className="pc-auth-topbar" role="banner">
            <Link
              href="/"
              transitionTypes={["nav-back"]}
              className="pc-auth-home-btn"
              aria-label={copy.backHome}
              title={copy.homeTitle}
              data-pressed={isHomePressed ? "true" : undefined}
              onClick={() => setIsHomePressed(true)}
              data-testid="auth-home-link"
            >
              <HomeIcon />
            </Link>
          </header>

          <main id="main" tabIndex={-1} className="pc-auth-main">
            <div className="pc-auth-card">
              <div className="pc-auth-head">
                <OverseasCompassLogo
                  className="pc-auth-logo"
                  testId="auth-overseas-logo"
                />
                <h1 className="pc-auth-title">{copy.title}</h1>
                <p className="pc-auth-subtitle">
                  {copy.subtitle}
                </p>
              </div>

              <form className="pc-auth-form" onSubmit={handleSubmit} noValidate>
                <div className="pc-auth-field">
                  <label htmlFor="register-name" className="pc-auth-label">
                    <span>{copy.nameLabel}</span>
                    <span className="pc-auth-req" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    ref={fullNameRef}
                    id="register-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    className="pc-auth-input"
                    placeholder={copy.namePlaceholder}
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      clearFieldError("fullName");
                    }}
                    aria-invalid={errorField === "fullName"}
                    aria-describedby={errorField === "fullName" ? "register-error" : undefined}
                    data-testid="register-name-input"
                  />
                </div>

                <div className="pc-auth-field">
                  <label htmlFor="register-email" className="pc-auth-label">
                    <span>{copy.emailLabel}</span>
                    <span className="pc-auth-req" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    ref={emailRef}
                    id="register-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="pc-auth-input"
                    placeholder={copy.emailPlaceholder}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    aria-invalid={errorField === "email"}
                    aria-describedby={errorField === "email" ? "register-error" : undefined}
                    data-testid="register-email-input"
                  />
                </div>

                <div className="pc-auth-field">
                  <label htmlFor="register-password" className="pc-auth-label">
                    <span>{copy.passwordLabel}</span>
                    <span className="pc-auth-req" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div className="pc-auth-input-wrap">
                    <input
                      ref={passwordRef}
                      id="register-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      className="pc-auth-input pc-auth-input--with-action"
                      placeholder={copy.passwordPlaceholder}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        clearFieldError("password");
                      }}
                      aria-invalid={errorField === "password"}
                      aria-describedby={errorField === "password" ? "register-error" : undefined}
                      data-testid="register-password-input"
                    />
                    <button
                      type="button"
                      className="pc-auth-eye-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                      aria-pressed={showPassword}
                      data-testid="register-password-toggle"
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                </div>

                <div className="pc-auth-field">
                  <label htmlFor="register-confirm" className="pc-auth-label">
                    <span>{copy.confirmLabel}</span>
                    <span className="pc-auth-req" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div className="pc-auth-input-wrap">
                    <input
                      ref={confirmRef}
                      id="register-confirm"
                      name="confirmPassword"
                      type={showConfirm ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      className="pc-auth-input pc-auth-input--with-action"
                      placeholder={copy.confirmPlaceholder}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError("confirmPassword");
                      }}
                      aria-invalid={errorField === "confirmPassword"}
                      aria-describedby={errorField === "confirmPassword" ? "register-error" : undefined}
                      data-testid="register-confirm-input"
                    />
                    <button
                      type="button"
                      className="pc-auth-eye-btn"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={showConfirm ? copy.hideConfirm : copy.showConfirm}
                      aria-pressed={showConfirm}
                      data-testid="register-confirm-toggle"
                    >
                      <EyeIcon open={showConfirm} />
                    </button>
                  </div>
                </div>

                {errorMessage && (
                  <p
                    id="register-error"
                    role="alert"
                    className="pc-auth-error"
                    data-testid="register-error"
                  >
                    {errorMessage}
                  </p>
                )}

                <button
                  type="submit"
                  className="pc-auth-submit"
                  disabled={submitting}
                  data-testid="register-submit-button"
                >
                  {submitting ? copy.submitting : copy.submit}
                </button>
              </form>

              <p className="pc-auth-switch">
                {copy.haveAccount}{" "}
                <Link
                  href="/login"
                  transitionTypes={["nav-back"]}
                  className="pc-auth-link"
                  data-testid="register-to-login-link"
                >
                  {copy.loginHere}
                </Link>
              </p>

              <p className="pc-auth-privacy">
                {copy.privacy}
              </p>
            </div>
          </main>
        </div>
      </div>
    </PageTransition>
  );
}
