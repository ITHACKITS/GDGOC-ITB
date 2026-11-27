"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/lib/i18n/use-language";
import {
  SWARM_CREW,
  normalizeSwarmField,
  planCursorSwarm,
  sampleCursor,
  selectionLabel,
  swarmAreasForField,
  swarmCursorCount,
  swarmTiming,
  type SwarmCursor,
  type SwarmRect,
} from "@/lib/cursor-swarm";
import { useIsReducedMotion, type SortingCrewRun } from "./PostcardArt";
import "@/styles/cursor-swarm.css";

// Plays the cursor swarm over whatever the chatbot just changed: cursors fly in from
// the chatbot, select the element (blue box, size label, guides), work on it, and
// scatter, with a small status pill at the bottom. Only the changed element is touched.

const toRect = (el: Element): SwarmRect => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width, height: r.height };
};

const isVisibleTarget = (el: HTMLElement): boolean => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
};

// Resolve the exact DOM elements a run modified:
// 1. Specific data-swarm-id (timeline stop, document row, specific rule row — never generic row-check-* for field edits)
// 2. Exact data-swarm-field matches (matching rule rows + inline confirm rows + visible masthead profile chip)
// 3. Area matches ONLY if no exact field element exists
// 4. Focused profile/title fallback — never boxing the entire tabpanel of unrelated rules.
export function resolveSwarmTargets(run: SortingCrewRun): HTMLElement[] {
  const found: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  const add = (el: HTMLElement | null) => {
    if (!el || seen.has(el) || !isVisibleTarget(el) || found.length >= 3) return;
    seen.add(el);
    found.push(el);
  };

  const canonicalField = normalizeSwarmField(run.field);

  // 1. Explicit element IDs (skip generic row-check-* when a finer field edit like GPA/tests was requested)
  for (const id of run.targetSwarmIds) {
    if (canonicalField && canonicalField !== "focusScheme" && id.startsWith("row-check-")) {
      continue;
    }
    add(document.querySelector<HTMLElement>(`[data-swarm-id="${CSS.escape(id)}"]`));
  }

  // 2. Exact field-level elements: rule rows, inline confirm rows, and visible masthead profile chips
  if (found.length === 0 && canonicalField) {
    const escaped = CSS.escape(canonicalField);
    document
      .querySelectorAll<HTMLElement>(
        `.ws-req-row[data-swarm-field="${escaped}"], .ws-rule-row[data-swarm-field="${escaped}"]`,
      )
      .forEach((el) => add(el));
    document
      .querySelectorAll<HTMLElement>(`.ws-confirm-row[data-swarm-field="${escaped}"]`)
      .forEach((el) => add(el));
    document
      .querySelectorAll<HTMLElement>(`[data-swarm-chip="${escaped}"], [data-swarm-field="${escaped}"]`)
      .forEach((el) => add(el));
  }

  // 3. Rule area fallback (only when no exact field-tagged element exists)
  if (found.length === 0) {
    for (const area of swarmAreasForField(canonicalField ?? run.field)) {
      document
        .querySelectorAll<HTMLElement>(`[data-swarm-area="${CSS.escape(area)}"]`)
        .forEach((el) => add(el));
    }
  }

  // 4. Tight fallback to profile chips or plan title (never the entire tabpanel)
  if (found.length === 0) {
    add(document.querySelector<HTMLElement>('[data-testid="detail-profile-chips"]'));
    if (found.length === 0) {
      add(document.querySelector<HTMLElement>('[data-testid="detail-plan-name"]'));
    }
    if (found.length === 0) {
      add(document.querySelector<HTMLElement>('[role="tabpanel"]'));
    }
  }

  return found.slice(0, 3);
}

const EDITING = "swarm-target--editing";
const EDITED = "swarm-target--edited";

interface Active {
  runId: string;
  count: number;
  targets: number;
  layers: number;
  label: string;
}

export function CursorSwarmOverlay({ run, onFinish }: { run: SortingCrewRun | null; onFinish?: () => void }) {
  const reducedMotion = useIsReducedMotion();
  const { lang } = useLanguage();
  const [active, setActive] = useState<Active | null>(null);
  const cursorRefs = useRef<(HTMLDivElement | null)[]>([]);
  const boxRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sizeRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const guideHRef = useRef<HTMLDivElement | null>(null);
  const guideVRef = useRef<HTMLDivElement | null>(null);
  const doneRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    if (!run) return undefined;
    const targets = resolveSwarmTargets(run);
    const finish = () => {
      targets.forEach((el) => el.classList.remove(EDITING));
      setActive(null);
      onFinishRef.current?.();
    };
    const flash = () => {
      targets.forEach((el) => {
        el.classList.remove(EDITED);
        void el.offsetWidth; // restart the animation
        el.classList.add(EDITED);
      });
      window.setTimeout(() => targets.forEach((el) => el.classList.remove(EDITED)), 900);
    };

    if (reducedMotion || targets.length === 0) {
      flash();
      const id = window.setTimeout(finish, 120);
      return () => window.clearTimeout(id);
    }

    // Bring the change into view before the crew arrives.
    const first = targets[0].getBoundingClientRect();
    if (first.top < 80 || first.bottom > window.innerHeight - 80) {
      targets[0].scrollIntoView({ block: "center", behavior: "smooth" });
    }

    const count = swarmCursorCount(window.innerWidth);
    const panel = document.querySelector('[role="tabpanel"]');
    setActive({
      runId: run.id,
      count,
      targets: targets.length,
      layers: panel ? panel.querySelectorAll("*").length : document.querySelectorAll("main *").length,
      label: run.label ?? "",
    });

    let raf = 0;
    let plan: SwarmCursor[] = [];
    let planned: SwarmRect[] = [];
    let start = 0;
    let flashed = false;
    const tm = swarmTiming(run.kind);

    const frame = (now: number) => {
      if (!start) {
        start = now;
        planned = targets.map(toRect);
        plan = planCursorSwarm({
          targets: planned,
          origin: { x: window.innerWidth - 56, y: window.innerHeight - 56 },
          viewport: { x: window.innerWidth, y: window.innerHeight },
          count,
          kind: run.kind,
          seed: Math.floor(now),
        });
        targets.forEach((el) => el.classList.add(EDITING));
      }
      const t = now - start;
      // Follow the targets if the page is still scrolling.
      const live = targets.map(toRect);
      plan.forEach((c, i) => {
        const el = cursorRefs.current[i];
        if (!el) return;
        const s = sampleCursor(c, t);
        const dx = live[c.target].x - planned[c.target].x;
        const dy = live[c.target].y - planned[c.target].y;
        el.style.transform = `translate3d(${(s.x + dx).toFixed(1)}px, ${(s.y + dy).toFixed(1)}px, 0)`;
        el.style.opacity = String(s.opacity);
        el.dataset.mode = s.mode;
      });

      // One selection box per changed element, each with its own size, as a design
      // tool shows a multi-selection; the guides line up on the first.
      const shown = t > 200 && t < tm.total - 260;
      live.forEach((r, i) => {
        const el = boxRefs.current[i];
        if (!el) return;
        el.style.transform = `translate3d(${r.x - 4}px, ${r.y - 4}px, 0)`;
        el.style.width = `${r.width + 8}px`;
        el.style.height = `${r.height + 8}px`;
        el.style.opacity = shown ? "1" : "0";
        const size = sizeRefs.current[i];
        if (size) size.textContent = selectionLabel(r);
      });
      const box = live[0];
      if (box && guideHRef.current && guideVRef.current) {
        guideHRef.current.style.transform = `translate3d(0, ${box.y - 4}px, 0)`;
        guideVRef.current.style.transform = `translate3d(${box.x - 4}px, 0, 0)`;
        const guides = t > 380 && t < tm.flyIn + tm.work ? "1" : "0";
        guideHRef.current.style.opacity = guides;
        guideVRef.current.style.opacity = guides;
      }
      const progress = Math.min(1, t / (tm.flyIn + tm.work));
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${progress.toFixed(3)})`;
      if (doneRef.current) doneRef.current.textContent = String(Math.round(progress * count));

      if (!flashed && t >= tm.flyIn + tm.work) {
        flashed = true;
        targets.forEach((el) => el.classList.remove(EDITING));
        flash();
      }
      if (t >= tm.total) {
        finish();
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    // A beat for the scroll to settle before measuring.
    const kick = window.setTimeout(() => {
      raf = requestAnimationFrame(frame);
    }, 260);

    return () => {
      window.clearTimeout(kick);
      cancelAnimationFrame(raf);
      targets.forEach((el) => el.classList.remove(EDITING, EDITED));
    };
  }, [run, reducedMotion]);

  if (!active || typeof document === "undefined") return null;
  const isId = lang === "id";

  return createPortal(
    <div className="swarm-overlay" aria-hidden="true" data-testid="cursor-swarm-overlay" data-run={active.runId}>
      <div ref={guideHRef} className="swarm-guide swarm-guide--h" />
      <div ref={guideVRef} className="swarm-guide swarm-guide--v" />
      {Array.from({ length: active.targets }, (_, b) => (
        <div
          key={b}
          ref={(el) => {
            boxRefs.current[b] = el;
          }}
          className="swarm-select"
        >
          {["nw", "n", "ne", "e", "se", "s", "sw", "w"].map((h) => (
            <span key={h} className={`swarm-select__handle swarm-select__handle--${h}`} />
          ))}
          <span
            ref={(el) => {
              sizeRefs.current[b] = el;
            }}
            className="swarm-select__size"
          />
        </div>
      ))}
      {Array.from({ length: active.count }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            cursorRefs.current[i] = el;
          }}
          className="swarm-cursor"
          data-mode="arrow"
          style={{ color: SWARM_CREW[i % SWARM_CREW.length].color, opacity: 0 }}
        >
          <svg className="swarm-cursor__arrow" width="22" height="22" viewBox="0 0 22 22">
            <path d="M3 2.5 L3 18.5 L7.6 14.3 L10.8 20.6 L13.6 19.3 L10.5 13.1 L16.8 12.8 Z" fill="currentColor" stroke="#FFFFFF" strokeWidth="1.6" strokeLinejoin="round" />
          </svg>
          <svg className="swarm-cursor__text" width="14" height="22" viewBox="0 0 14 22">
            <path d="M3 2h8M3 20h8M7 2v18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          </svg>
        </div>
      ))}
      <div className="swarm-hud" role="status">
        <span className="swarm-hud__avatars">
          {SWARM_CREW.slice(0, 5).map((c, i) => (
            <span key={c.name} className="swarm-hud__avatar" style={{ background: c.color, zIndex: 5 - i }} title={c.name}>
              {c.initial}
            </span>
          ))}
        </span>
        <span className="swarm-hud__stat">
          <b>{active.count}</b> {isId ? "agen" : "agents"}
        </span>
        <span className="swarm-hud__divider" />
        <span className="swarm-hud__stat">
          <b ref={doneRef}>0</b> / {active.layers.toLocaleString(isId ? "id-ID" : "en-US")} {isId ? "lapisan" : "layers"}
        </span>
        <span className="swarm-hud__bar">
          <span ref={fillRef} className="swarm-hud__fill" />
        </span>
        {active.label ? <span className="swarm-hud__label">{active.label}</span> : null}
      </div>
    </div>,
    document.body,
  );
}
