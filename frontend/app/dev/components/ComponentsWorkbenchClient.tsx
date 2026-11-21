"use client";

import { useState } from "react";
import { ExplainPanel } from "@/components/ExplainPanel";
import { Toast, ToastRegion, type ToastItem } from "@/components/Toast";

/**
 * Interactive preview slice for /dev/components so Close/Esc on ExplainPanel
 * and Undo/Dismiss + persistent live-region updates on ToastRegion are real working controls.
 */
export function ExplainInteractivePreview() {
  const [unverifiedOpen, setUnverifiedOpen] = useState(true);
  const [verifiedOpen, setVerifiedOpen] = useState(true);

  return (
    <div>
      {!unverifiedOpen || !verifiedOpen ? (
        <div className="dev-demo-controls">
          {!unverifiedOpen ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setUnverifiedOpen(true)}
            >
              Reopen unverified Explain panel
            </button>
          ) : null}
          {!verifiedOpen ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setVerifiedOpen(true)}
            >
              Reopen verified-fixture Explain panel
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="dev-explain-grid">
        {unverifiedOpen ? (
          <ExplainPanel
            testId="explain-unverified"
            headingLevel="h3"
            summary="Missing: your IELTS (taken 2024-03-02) is older than 2 years on 2026-09-22."
            status="not_met"
            requirementName="English language certificate validity"
            userAnswer="IELTS 6.0 (taken 2024-03-02)"
            ruleStatement="Certificate must be no older than 2 years, counted up to the objection-results date of the cycle (2026-09-22 for Tahap 2 2026)."
            area="tests"
            referenceDate="2026-09-22"
            ruleId="lpdp-test-valid"
            ruleVersion={1}
            sourceUrl="https://lpdp.kemenkeu.go.id/"
            sourceLabel="LPDP official requirements page"
            verified={false}
            checkedDate="2026-08-28"
            wouldBlockOnceVerified
            sourceChanged
            staleDays={194}
            whatChangesVerdict="Take an accepted English test dated on or after 2024-09-22, or hold an Unconditional Letter of Acceptance."
            actionLabel="Open packing list preview"
            actionHref="#section-toasts"
            dataVersionLabel="Data 2026.11.20-seed (dev fixture)"
            onClose={() => setUnverifiedOpen(false)}
          />
        ) : null}

        {verifiedOpen ? (
          <ExplainPanel
            testId="explain-verified-fixture"
            headingLevel="h3"
            devFixtureNotice="Dev fixture preview — real dataset has 0 verified rules."
            summary="Met: your GPA 3.45 meets the minimum 3.20 on the 4.0 scale."
            status="met"
            requirementName="Previous degree minimum GPA"
            userAnswer="3.45 on 4.0 scale"
            ruleStatement="Final GPA of the previous degree must be at least 3.2 on the 4.0 scale (Embassy of Japan in Indonesia)."
            area="academic_standing"
            referenceDate="2026-04-22"
            ruleId="mext-gpa"
            ruleVersion={1}
            sourceUrl="https://www.id.emb-japan.go.jp/"
            sourceLabel="Embassy of Japan in Indonesia — MEXT Research Students"
            verified
            verifiedAt="2026-11-20"
            checkedDate="2026-08-28"
            dataVersionLabel="Data 2026.11.20-seed (dev fixture)"
            onClose={() => setVerifiedOpen(false)}
          />
        ) : null}
      </div>
    </div>
  );
}

export function ToastInteractivePreview() {
  const [liveToasts, setLiveToasts] = useState<ToastItem[]>([]);
  const [counter, setCounter] = useState(0);
  const [lastActionNote, setLastActionNote] = useState("No toast action clicked yet.");

  function pushStatusToast() {
    const next = counter + 1;
    setCounter(next);
    setLiveToasts((prev) => [
      {
        id: `status-${next}`,
        message: "Mounted in album.",
        tone: "status",
        actionLabel: "Open album",
        onAction: () => setLastActionNote(`Opened album from toast #${next}.`),
      },
      ...prev,
    ]);
  }

  function pushUndoToast() {
    const next = counter + 1;
    setCounter(next);
    setLiveToasts((prev) => [
      {
        id: `undo-${next}`,
        message: "Removed from album.",
        tone: "status",
        actionLabel: "Undo",
        onAction: () => {
          setLastActionNote(`Undone removal from toast #${next}.`);
          setLiveToasts((curr) => curr.filter((t) => t.id !== `undo-${next}`));
        },
      },
      ...prev,
    ]);
  }

  function dismissToast(id: string) {
    setLiveToasts((prev) => prev.filter((item) => item.id !== id));
  }

  return (
    <div>
      {/* Static reference toasts (persisted so axe and visual inspection always see them) */}
      <div className="toast-region" data-testid="toast-static-showcase">
        <Toast
          testId="toast-default"
          message="Mounted in album."
          actionLabel="Open album"
          onAction={() => setLastActionNote("Opened album from static preview.")}
          onDismiss={() => setLastActionNote("Dismiss clicked on default preview.")}
          persist
        />
        <Toast
          testId="toast-undo"
          message="Removed from album."
          actionLabel="Undo"
          onAction={() => setLastActionNote("Undo clicked on static preview.")}
          onDismiss={() => setLastActionNote("Dismiss clicked on Undo preview.")}
          persist
        />
        <Toast
          testId="toast-error"
          tone="error"
          message="The rules file could not be read. Choose another stamp or reload."
          onDismiss={() => setLastActionNote("Dismiss clicked on error preview.")}
          persist
        />
      </div>

      {/* Live region trigger controls */}
      <div className="dev-demo-controls">
        <button type="button" className="btn btn--primary" onClick={pushStatusToast}>
          Trigger status toast
        </button>
        <button type="button" className="btn btn--secondary" onClick={pushUndoToast}>
          Trigger Undo toast
        </button>
      </div>

      <p className="dev-section__desc" data-testid="toast-action-log">
        {lastActionNote}
      </p>

      {/* Persistent live region (WCAG 4.1.3): always present in DOM before updates */}
      <ToastRegion
        toasts={liveToasts}
        onDismiss={dismissToast}
        testId="toast-live-region"
      />
    </div>
  );
}
