import { describe, expect, it } from "vitest";
import { DEMO_DOSSIER_D1 } from "@/lib/data";
import { runCheck } from "@/lib/engine";
import {
  PERSONAL_STORAGE_KEY,
  PREFS_STORAGE_KEY,
  containsDossierDataInUrl,
  deleteAllLocalData,
  loadPersonalState,
  loadPrefs,
  sanitizeHallQuery,
  saveAlbum,
  saveCheckResult,
  saveDossier,
  saveHintsDismissed,
  saveMotionMode,
  saveRouteState,
  subscribeStorage,
  type StorageLike,
} from "@/lib/storage";

function createMemoryStorage(): StorageLike & { dump(): Record<string, string> } {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

describe("Local storage & privacy (lib/storage/local.ts)", () => {
  it("persists dossier, checks, album, route actions/estimates, and hints under overseas.v1", () => {
    const store = createMemoryStorage();
    const check = runCheck("lpdp-share", DEMO_DOSSIER_D1, { asOfDate: "2026-11-20" });

    expect(saveDossier(DEMO_DOSSIER_D1, { storage: store, savedOn: "2026-11-20" }).ok).toBe(true);
    expect(saveCheckResult(check, { storage: store, savedOn: "2026-11-20" }).ok).toBe(true);
    expect(
      saveAlbum(
        [{ schemeId: "lpdp-share", mountedAt: "2026-11-20", checkedOn: "2026-11-20", check }],
        { storage: store },
      ).ok,
    ).toBe(true);
    expect(
      saveRouteState(
        {
          chosenRouteActions: { "lpdp-share": ["lpdp-share-retake-test"] },
          doneStopIds: ["stop-1"],
          actionEstimates: { "lpdp-share-retake-test": 21 },
        },
        { storage: store },
      ).ok,
    ).toBe(true);
    expect(saveHintsDismissed(true, { storage: store }).ok).toBe(true);

    const loaded = loadPersonalState(store);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.existed).toBe(true);
      expect(loaded.state.dossier.birthDate).toBe("1996-04-10");
      expect(loaded.state.dossier.actionEstimates?.["lpdp-share-retake-test"]).toBe(21);
      expect(loaded.state.checks["lpdp-share"]?.schemeId).toBe("lpdp-share");
      expect(loaded.state.album).toHaveLength(1);
      expect(loaded.state.chosenRouteActions["lpdp-share"]).toEqual(["lpdp-share-retake-test"]);
      expect(loaded.state.doneStopIds).toEqual(["stop-1"]);
      expect(loaded.state.hintsDismissed).toBe(true);
    }
  });

  it("never deletes corrupted storage silently and returns STORAGE_UNREADABLE", () => {
    const store = createMemoryStorage();
    store.setItem(PERSONAL_STORAGE_KEY, "{not valid json");
    const res = loadPersonalState(store);
    expect(res).toEqual({ ok: false, error: "STORAGE_UNREADABLE" });
    // Raw value preserved for user choice [Start fresh] [Keep and try later]
    expect(store.getItem(PERSONAL_STORAGE_KEY)).toBe("{not valid json");
  });

  it("deleteAllLocalData wipes overseas.v1 and session keys, preserves motion preference, and notifies subscribers", () => {
    const store = createMemoryStorage();
    const session = createMemoryStorage();
    const events: string[] = [];
    const unsubscribe = subscribeStorage((kind) => events.push(kind));

    try {
      saveDossier(DEMO_DOSSIER_D1, { storage: store });
      saveMotionMode("reduced", store);
      session.setItem("overseas.modelConsent", "allowed");

      expect(deleteAllLocalData({ storage: store, session }).ok).toBe(true);
      expect(store.getItem(PERSONAL_STORAGE_KEY)).toBeNull();
      expect(session.getItem("overseas.modelConsent")).toBeNull();
      // Motion preference is non-personal and must be kept (§0.2 item 8)
      expect(store.getItem(PREFS_STORAGE_KEY)).not.toBeNull();
      expect(loadPrefs(store).motionMode).toBe("reduced");
      expect(events).toContain("delete_all");
    } finally {
      unsubscribe();
    }
  });

  it("sanitizes Hall URL queries and detects any dossier data leak into URLs", () => {
    const clean = sanitizeHallQuery({
      station: "inspector",
      scheme: "lpdp-share",
      step: "verdicts",
      why: "lpdp-age-umum",
      birthDate: "1996-04-10",
      gpa: "3.45",
    });
    expect(clean.toString()).toBe(
      "station=inspector&scheme=lpdp-share&step=verdicts&why=lpdp-age-umum",
    );
    expect(containsDossierDataInUrl(`/hall?${clean.toString()}`, DEMO_DOSSIER_D1)).toBe(false);
    expect(
      containsDossierDataInUrl("/hall?station=inspector&dob=1996-04-10", DEMO_DOSSIER_D1),
    ).toBe(true);
    expect(
      containsDossierDataInUrl("/hall#gpa=3.45", DEMO_DOSSIER_D1),
    ).toBe(true);
  });
});
