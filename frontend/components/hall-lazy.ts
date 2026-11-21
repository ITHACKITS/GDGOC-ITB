"use client";

import { useEffect, useState } from "react";

/**
 * Lazy loader for the rules engine and the rule catalogue (spec 11.7 Hall budget).
 * Nothing here delays a result: callers start from an already-resolved module when it is loaded and
 * otherwise wait only for the real network fetch of the chunk, with no artificial pause.
 */
export type HallEngine = typeof import("@/lib/hall-engine");

let engine: HallEngine | null = null;
let enginePending: Promise<HallEngine> | null = null;

export function peekHallEngine(): HallEngine | null {
  return engine;
}

export function loadHallEngine(): Promise<HallEngine> {
  enginePending ??= import("@/lib/hall-engine").then((m) => {
    engine = m;
    return m;
  });
  return enginePending;
}

/** Returns the engine once loaded; starts loading only when `needed` is true. */
export function useHallEngine(needed: boolean): HallEngine | null {
  const [loaded, setLoaded] = useState<HallEngine | null>(engine);
  useEffect(() => {
    if (!needed || loaded) return;
    let live = true;
    void loadHallEngine().then((m) => {
      if (live) setLoaded(m);
    });
    return () => {
      live = false;
    };
  }, [needed, loaded]);
  return loaded;
}

/** Focus handoff for lazily loaded views: the workspace marks focus pending on navigation. */
let focusPending = false;
export function markViewFocusPending(): void {
  focusPending = true;
}
export function clearViewFocusPending(): void {
  focusPending = false;
}
export function consumeViewFocusPending(): boolean {
  const was = focusPending;
  focusPending = false;
  return was;
}
