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
  seedDemoAccountForEmail,
} from "@/components/workspace-runtime";
import {
  resolveActiveTheme,
  SKY_THEME_STORAGE_KEY,
  type TimeOfDayTheme,
} from "@/lib/time-theme";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function safeNextPath(raw: string | null): string {
  if (!raw) return "/start";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed === "/admin" ||
    trimmed.startsWith("/admin/")
  ) {
    return "/start";
  }
  return trimmed;
}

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

function deriveDisplayName(email: string): string {
  try {
    const raw = window.localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { email?: string; displayName?: string };
      if (
        typeof parsed.email === "string" &&
        parsed.email.toLowerCase() === email.toLowerCase() &&
        typeof parsed.displayName === "string" &&
        parsed.displayName.trim().length > 0
      ) {
        return parsed.displayName.trim();
      }
    }
  } catch {
    // Ignore storage read errors in private/restricted browsers
  }

  const localPart = email.split("@")[0] ?? "Scholar";
  const words = localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  return words.length > 0 ? words.join(" ") : "Scholar";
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

const LOGIN_COPY = {
  en: {
    backHome: "Back to home",
    homeTitle: "Home",
    title: "Welcome to Overseas",
    subtitle: "Take the first leap and start your journey abroad.",
    emailLabel: "Email",
    emailPlaceholder: "Enter your email address",
    passwordLabel: "Password",
    passwordPlaceholder: "Enter password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    submit: "Log In",
    submitting: "Signing in...",
    redirectNotice: "Sign in to access this workspace.",
    noAccount: "Don't have an account?",
    registerHere: "Register here",
    privacy: "Your CV stays in your browser and is never shared without your consent.",
    errEmailRequired: "Enter your email address.",
    errEmailInvalid: "Enter a valid email address.",
    errPasswordMin: "Password must be at least 6 characters.",
    errInvalidCreds: "Invalid email or password.",
    errNetwork: "Could not reach the authentication server. Try again.",
    artLabel: "Interactive ASCII swimming sharks ocean",
  },
  id: {
    backHome: "Kembali ke beranda",
    homeTitle: "Beranda",
    title: "Selamat datang di Overseas",
    subtitle: "Ambil langkah pertama dan mulai perjalanan studimu ke luar negeri.",
    emailLabel: "Email",
    emailPlaceholder: "Masukkan alamat email",
    passwordLabel: "Kata Sandi",
    passwordPlaceholder: "Masukkan kata sandi",
    showPassword: "Tampilkan kata sandi",
    hidePassword: "Sembunyikan kata sandi",
    submit: "Masuk",
    submitting: "Memverifikasi...",
    redirectNotice: "Masuk terlebih dahulu untuk mengakses ruang kerja ini.",
    noAccount: "Belum punya akun?",
    registerHere: "Daftar di sini",
    privacy: "CV kamu tetap di browser dan tidak pernah dibagikan tanpa persetujuanmu.",
    errEmailRequired: "Masukkan alamat email Anda.",
    errEmailInvalid: "Masukkan alamat email yang valid.",
    errPasswordMin: "Kata sandi minimal 6 karakter.",
    errInvalidCreds: "Email atau kata sandi tidak valid.",
    errNetwork: "Gagal menghubungi server autentikasi. Coba lagi.",
    artLabel: "Kanvas ASCII interaktif hiu berenang di lautan",
  },
} as const;

export default function LoginPage() {
  const router = useRouter();
  const { lang } = useLanguage();
  const copy = LOGIN_COPY[lang];
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorField, setErrorField] = useState<"email" | "password" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [nextTarget, setNextTarget] = useState<string>("/start");
  const [wasRedirected, setWasRedirected] = useState(false);
  const [activeTheme, setActiveTheme] = useState<TimeOfDayTheme>("night");
  const [isHomePressed, setIsHomePressed] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const prefs = loadPrefs();
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-motion", prefs.motionMode);
    }

    const params = new URLSearchParams(window.location.search);
    const nextParam = params.get("next");
    if (nextParam) {
      setNextTarget(safeNextPath(nextParam));
      setWasRedirected(true);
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

  // Already signed in (e.g. came back via Home → Start): skip the form and carry on.
  // Signing out is only done from the navbar's logout button.
  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; isAdmin?: boolean } | null) => {
        if (!active || !data?.authenticated) return;
        const params = new URLSearchParams(window.location.search);
        router.replace(data.isAdmin && !params.get("next") ? "/admin" : safeNextPath(params.get("next")));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    const trimmedEmail = email.trim();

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
    if (password.length < 6) {
      setErrorField("password");
      setErrorMessage(copy.errPasswordMin);
      passwordRef.current?.focus();
      return;
    }

    setErrorField(null);
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        role?: "user" | "admin";
        redirectTo?: string | null;
        message?: string;
        user?: { email: string; displayName: string; role: string };
      };

      if (!res.ok || !data.ok || !data.user) {
        setErrorField("password");
        setErrorMessage(data.message ?? copy.errInvalidCreds);
        setSubmitting(false);
        return;
      }

      if (data.role === "admin" || data.redirectTo === "/admin") {
        router.push("/admin", { transitionTypes: ["nav-forward"] });
        router.refresh();
        return;
      }

      const displayName = data.user.displayName || deriveDisplayName(trimmedEmail);
      try {
        window.localStorage.setItem(
          ACCOUNT_STORAGE_KEY,
          JSON.stringify({
            displayName,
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
      } else {
        seedDemoAccountForEmail(data.user.email);
      }

      router.push(nextTarget, { transitionTypes: ["nav-forward"] });
      router.refresh();
    } catch {
      setErrorField("password");
      setErrorMessage(copy.errNetwork);
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div
        className="pc-auth-page"
        data-time-theme={activeTheme}
        data-testid="login-page"
      >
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
                  <label htmlFor="login-email" className="pc-auth-label">
                    <span>{copy.emailLabel}</span>
                    <span className="pc-auth-req" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    ref={emailRef}
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    className="pc-auth-input"
                    placeholder={copy.emailPlaceholder}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errorField === "email") {
                        setErrorField(null);
                        setErrorMessage(null);
                      }
                    }}
                    aria-invalid={errorField === "email"}
                    aria-describedby={errorField === "email" ? "login-error" : undefined}
                    data-testid="login-email-input"
                  />
                </div>

                <div className="pc-auth-field">
                  <label htmlFor="login-password" className="pc-auth-label">
                    <span>{copy.passwordLabel}</span>
                    <span className="pc-auth-req" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div className="pc-auth-input-wrap">
                    <input
                      ref={passwordRef}
                      id="login-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      className="pc-auth-input pc-auth-input--with-action"
                      placeholder={copy.passwordPlaceholder}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errorField === "password") {
                          setErrorField(null);
                          setErrorMessage(null);
                        }
                      }}
                      aria-invalid={errorField === "password"}
                      aria-describedby={errorField === "password" ? "login-error" : undefined}
                      data-testid="login-password-input"
                    />
                    <button
                      type="button"
                      className="pc-auth-eye-btn"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? copy.hidePassword : copy.showPassword}
                      aria-pressed={showPassword}
                      data-testid="login-password-toggle"
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                </div>

                {wasRedirected && !errorMessage && (
                  <p className="pc-auth-privacy" role="status" data-testid="login-redirect-notice">
                    {copy.redirectNotice}
                  </p>
                )}

                {errorMessage && (
                  <p id="login-error" role="alert" className="pc-auth-error" data-testid="login-error">
                    {errorMessage}
                  </p>
                )}

                <button
                  type="submit"
                  className="pc-auth-submit"
                  disabled={submitting}
                  data-testid="login-submit-button"
                >
                  {submitting ? copy.submitting : copy.submit}
                </button>
              </form>

              <p className="pc-auth-switch">
                {copy.noAccount}{" "}
                <Link
                  href="/register"
                  transitionTypes={["nav-forward"]}
                  className="pc-auth-link"
                  data-testid="login-to-register-link"
                >
                  {copy.registerHere}
                </Link>
              </p>

              <p className="pc-auth-privacy">
                {copy.privacy}
              </p>
            </div>
          </main>
        </div>

        <aside className="pc-auth-art-pane" aria-label={copy.artLabel}>
          <AsciiAuthCanvas mode="sharks" theme={activeTheme} />
        </aside>
      </div>
    </PageTransition>
  );
}
