"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const PREFS_KEY = "overseas.prefs.v1";

interface MotionSnapshot {
  readonly motionMode: "full" | "reduced";
  readonly osReduced: boolean;
}

const SERVER_MOTION_SNAPSHOT: MotionSnapshot = {
  motionMode: "full",
  osReduced: false,
};

let cachedMotionKey = "";
let cachedMotionSnapshot: MotionSnapshot = SERVER_MOTION_SNAPSHOT;
const listeners = new Set<() => void>();

function notifyMotion() {
  cachedMotionKey = "";
  for (const fn of listeners) fn();
}

function readStoredMotion(): "full" | "reduced" {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return "full";
    const parsed = JSON.parse(raw) as { motionMode?: unknown };
    return parsed?.motionMode === "reduced" ? "reduced" : "full";
  } catch {
    return "full";
  }
}

function writeStoredMotion(mode: "full" | "reduced") {
  try {
    window.localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ schemaVersion: 1, motionMode: mode }),
    );
  } catch {
    // Ignore restricted storage (private windows / blocked localStorage).
  }
}

function getClientMotionSnapshot(): MotionSnapshot {
  const mode = readStoredMotion();
  const osReduced =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;
  const key = `${mode}:${osReduced}`;
  if (key === cachedMotionKey) return cachedMotionSnapshot;
  cachedMotionKey = key;
  cachedMotionSnapshot = { motionMode: mode, osReduced };
  return cachedMotionSnapshot;
}

function subscribeMotion(onStoreChange: () => void): () => void {
  listeners.add(onStoreChange);
  const handleExternal = () => notifyMotion();
  window.addEventListener("storage", handleExternal);
  const mq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  mq?.addEventListener("change", handleExternal);
  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", handleExternal);
    mq?.removeEventListener("change", handleExternal);
  };
}

/**
 * Step 8a client island part 1: Motion: Full / Reduced switch synced to overseas.prefs.v1
 * and document.documentElement.dataset.motion. Kept dependency-free so landing JS stays tiny.
 */
export function LandingMotionToggle() {
  const { motionMode, osReduced } = useSyncExternalStore(
    subscribeMotion,
    getClientMotionSnapshot,
    () => SERVER_MOTION_SNAPSHOT,
  );

  const effective = osReduced ? "reduced" : motionMode;

  useEffect(() => {
    document.documentElement.dataset.motion = effective;
  }, [effective]);

  function handleToggle() {
    if (osReduced) return;
    const next: "full" | "reduced" = motionMode === "full" ? "reduced" : "full";
    document.documentElement.dataset.motion = next;
    writeStoredMotion(next);
    notifyMotion();
  }

  return (
    <button
      type="button"
      className="landing-nav__btn"
      aria-pressed={effective === "reduced"}
      disabled={osReduced}
      onClick={handleToggle}
      data-testid="landing-motion-switch"
    >
      {effective === "reduced" ? "Motion: Reduced" : "Motion: Full"}
    </button>
  );
}

interface ClerkPreviewDef {
  readonly id: "inspector" | "planner" | "telegraphist";
  readonly name: string;
  readonly place: string;
  readonly capability: "Rules engine";
  readonly summary: string;
  readonly output: string;
  readonly href: string;
  readonly cta: string;
}

const CORE_CLERKS: readonly ClerkPreviewDef[] = [
  {
    id: "inspector",
    name: "Inspector",
    place: "Verification Bench",
    capability: "Rules engine",
    summary:
      "Applies published scheme requirements to your Declaration slip and strikes a dated postmark on every requirement: Met, Partly met, Missing, Unknown, or N/A.",
    output:
      "Every verdict opens Inspector's notes with your entered answer, the quoted rule statement, reference date, official source link, and whether a person has re-read it.",
    href: "/hall?place=drawer",
    cta: "Pick a stamp for the Inspector",
  },
  {
    id: "planner",
    name: "Planner",
    place: "Packing Table",
    capability: "Rules engine",
    summary:
      "Turns each Missing, Partly met, or fixable Unknown verdict into one concrete Packing list item that states exactly what changes the verdict.",
    output:
      "Lead times appear only when backed by a cited source — otherwise marked Lead time not verified, with space for your own day estimate.",
    href: "/hall?station=planner",
    cta: "Open the Packing Table",
  },
  {
    id: "telegraphist",
    name: "Telegraphist",
    place: "Telegraph Booth",
    capability: "Rules engine",
    summary:
      "Places published cycle dates and the Packing list actions you choose along a single chronological Postal route.",
    output:
      "Closed and Unconfirmed cycles are drawn as dashed reference stops so last year's window is never mistaken for an open deadline.",
    href: "/hall?station=telegraphist",
    cta: "Open the Postal route",
  },
];

/**
 * Step 8a client island part 2: Interactive clerk role preview buttons for the three
 * deterministic core stations (Inspector, Planner, Telegraphist). Esc resets to Inspector.
 */
export function LandingClerkPreview() {
  const [selectedId, setSelectedId] = useState<ClerkPreviewDef["id"]>("inspector");
  const active = CORE_CLERKS.find((c) => c.id === selectedId) ?? CORE_CLERKS[0];

  return (
    <div
      className="landing-clerks"
      data-testid="landing-clerk-preview"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setSelectedId("inspector");
        }
      }}
    >
      <div className="landing-clerks__tabs" role="group" aria-label="Core Sorting Hall clerks">
        {CORE_CLERKS.map((clerk) => {
          const isSelected = clerk.id === selectedId;
          return (
            <button
              key={clerk.id}
              type="button"
              className={
                isSelected
                  ? `landing-clerk-btn landing-clerk-btn--${clerk.id} landing-clerk-btn--active`
                  : `landing-clerk-btn landing-clerk-btn--${clerk.id}`
              }
              aria-pressed={isSelected}
              onClick={() => setSelectedId(clerk.id)}
              data-testid={`landing-clerk-${clerk.id}`}
            >
              <span className="landing-clerk-btn__name">{clerk.name}</span>
              <span className="landing-clerk-btn__meta">
                {`${clerk.place} · ${clerk.capability}`}
              </span>
            </button>
          );
        })}
      </div>

      <article
        className="landing-clerk-detail"
        aria-live="polite"
        data-testid="landing-clerk-detail"
      >
        <div className="landing-clerk-detail__head">
          <h3 className="landing-clerk-detail__title">
            {`${active.name} — ${active.place}`}
          </h3>
          <span className="landing-clerk-detail__badge">{active.capability}</span>
        </div>
        <p className="landing-clerk-detail__body">{active.summary}</p>
        <p className="landing-clerk-detail__note">{active.output}</p>
        <div className="landing-clerk-detail__actions">
          <a href={active.href} className="btn btn--secondary">
            {active.cta}
          </a>
        </div>
      </article>
    </div>
  );
}
