"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/styles/auth.css";
import { AsciiAuthCanvas } from "@/components/v2/AsciiAuthCanvas";
import { OverseasCompassLogo } from "@/components/v2/OverseasLogo";
import { PageTransition } from "@/components/v2/PageTransition";
import { loadPrefs } from "@/components/v2/v2-runtime";
import {
  resolveActiveTheme,
  SKY_THEME_STORAGE_KEY,
  type TimeOfDayTheme,
} from "@/lib/v2/time-theme";

const ACCOUNT_STORAGE_KEY = "overseas.v2.account";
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

export default function RegisterPage() {
  const router = useRouter();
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

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setErrorField("fullName");
      setErrorMessage("Enter your full name.");
      fullNameRef.current?.focus();
      return;
    }
    if (!trimmedEmail) {
      setErrorField("email");
      setErrorMessage("Enter your email address.");
      emailRef.current?.focus();
      return;
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setErrorField("email");
      setErrorMessage("Enter a valid email address.");
      emailRef.current?.focus();
      return;
    }
    if (password.length < 6) {
      setErrorField("password");
      setErrorMessage("Password must be at least 6 characters.");
      passwordRef.current?.focus();
      return;
    }
    if (confirmPassword !== password) {
      setErrorField("confirmPassword");
      setErrorMessage("Passwords do not match.");
      confirmRef.current?.focus();
      return;
    }

    setErrorField(null);
    setErrorMessage(null);

    try {
      window.localStorage.setItem(
        ACCOUNT_STORAGE_KEY,
        JSON.stringify({
          displayName: trimmedName,
          email: trimmedEmail,
          signedInAt: new Date().toISOString(),
        }),
      );
    } catch {
      // Continue navigation even if localStorage is unavailable
    }

    router.push("/start", { transitionTypes: ["nav-forward"] });
  };

  return (
    <PageTransition>
      <div
        className="pc-auth-page pc-auth-page--reversed"
        data-time-theme={activeTheme}
        data-testid="register-page"
      >
        <aside className="pc-auth-art-pane" aria-label="Interactive ASCII butterflies">
          <AsciiAuthCanvas mode="butterflies" theme={activeTheme} />
        </aside>

        <div className="pc-auth-form-pane">
          <header className="pc-auth-topbar" role="banner">
            <Link
              href="/"
              transitionTypes={["nav-back"]}
              className="pc-auth-home-btn"
              aria-label="Back to home"
              title="Home"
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
                <h1 className="pc-auth-title">Sign Up to Overseas</h1>
                <p className="pc-auth-subtitle">
                  Join today to unlock your future abroad.
                </p>
              </div>

              <form className="pc-auth-form" onSubmit={handleSubmit} noValidate>
                <div className="pc-auth-field">
                  <label htmlFor="register-name" className="pc-auth-label">
                    <span>Full Name</span>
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
                    placeholder="e.g. Maya Sari"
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
                    <span>Email</span>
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
                    placeholder="you@example.com"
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
                    <span>Password</span>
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
                      placeholder="Create a password"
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
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      data-testid="register-password-toggle"
                    >
                      <EyeIcon open={showPassword} />
                    </button>
                  </div>
                </div>

                <div className="pc-auth-field">
                  <label htmlFor="register-confirm" className="pc-auth-label">
                    <span>Confirm Password</span>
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
                      placeholder="Confirm your password"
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
                      aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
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
                  data-testid="register-submit-button"
                >
                  Register
                </button>
              </form>

              <p className="pc-auth-switch">
                Already have an account?{" "}
                <Link
                  href="/login"
                  transitionTypes={["nav-back"]}
                  className="pc-auth-link"
                  data-testid="register-to-login-link"
                >
                  Log in here
                </Link>
              </p>

              <p className="pc-auth-privacy">
                Local browser session only. Passwords never leave your device.
              </p>
            </div>
          </main>
        </div>
      </div>
    </PageTransition>
  );
}
