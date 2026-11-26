import { describe, expect, it } from "vitest";
import { DEMO_DOSSIER_D1 } from "@/lib/data";
import {
  clearActiveRunSession,
  loadActiveRunSession,
  markActiveRunFocus,
  markActiveRunTab,
  saveActiveRunSession,
  type ActiveRunSession,
} from "@/frontend/components/workspace-runtime";

describe("markActiveRunTab", () => {
  it("keeps answers saved after the page first loaded the run", () => {
    clearActiveRunSession();
    const first: ActiveRunSession = {
      answers: { destination: "JP", degree: "Master", startYear: 2027 },
      dossier: { ...DEMO_DOSSIER_D1, documentsReady: {} },
      focusSchemeId: "lpdp-share",
      routeState: { chosenActionIds: [], doneStopIds: [] },
      mode: "simulated",
      cvMeta: { wordCount: 0, pageCount: 0, hasCv: false },
    };
    saveActiveRunSession(first);
    // The workspace saves an answer after the page captured `first`.
    saveActiveRunSession({ ...first, dossier: { ...first.dossier, documentsReady: { transcript: true } } });

    markActiveRunTab("examiner");

    const now = loadActiveRunSession();
    expect(now?.lastTab).toBe("examiner");
    expect(now?.stage).toBe("summary");
    expect(now?.dossier.documentsReady).toEqual({ transcript: true });
  });

  it("does nothing when there is no active run", () => {
    clearActiveRunSession();
    expect(markActiveRunTab("planner")).toBeNull();
    expect(loadActiveRunSession()).toBeNull();
  });
});

describe("markActiveRunFocus", () => {
  it("keeps the chosen scholarship across tab remounts and remembers whose AI outputs these are", () => {
    clearActiveRunSession();
    saveActiveRunSession({
      answers: { destination: "JP", degree: "Master", startYear: 2027 },
      dossier: { ...DEMO_DOSSIER_D1, documentsReady: {} },
      focusSchemeId: "lpdp-share",
      routeState: { chosenActionIds: [], doneStopIds: [] },
      mode: "simulated",
      cvMeta: { wordCount: 0, pageCount: 0, hasCv: false },
    });

    markActiveRunFocus("lpdp-stem");
    markActiveRunFocus("mext-research");

    const now = loadActiveRunSession();
    expect(now?.focusSchemeId).toBe("mext-research");
    expect(now?.liveOutputsSchemeId).toBe("lpdp-share");
  });
});
