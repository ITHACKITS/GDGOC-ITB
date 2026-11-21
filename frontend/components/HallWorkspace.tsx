"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DEMO_DOSSIER_D1, DEMO_DOSSIER_D2 } from "@/lib/data/demo-core";
import { createEmptyDossier } from "@/lib/data/empty-dossier";
import type { HallIndex } from "@/lib/data/hall-index";
import { getDatasetMeta, getSchemeById } from "@/lib/data/light";
import type { AlbumEntry, CheckResult, Dossier, Scheme, StoredPersonalState } from "@/lib/data/schemas";
import { t } from "@/lib/i18n";
import {
  createDefaultPersonalState,
  deleteAllLocalData,
  loadPersonalState,
  loadPrefs,
  PERSONAL_STORAGE_KEY,
  PREFS_STORAGE_KEY,
  sanitizeHallQuery,
  saveAlbum,
  saveCheckResult,
  saveDossier,
  saveHintsDismissed,
  saveMotionMode,
  saveRouteState,
  subscribeStorage,
} from "@/lib/storage";
import { DeleteDataDialog } from "./DeleteDataDialog";
import { DossierDrawer } from "./DossierDrawer";
import { c } from "./copy";
import { FirstVisitHints } from "./FirstVisitHints";
import { HallScene } from "./HallScene";
import { StaffRoster } from "./StaffRoster";
import { StampDrawer } from "./StampDrawer";
import { ToastRegion, type ToastItem } from "./Toast";
import { TopBar } from "./TopBar";
import {
  clearViewFocusPending,
  loadHallEngine,
  markViewFocusPending,
  peekHallEngine,
  useHallEngine,
} from "./hall-lazy";
import { DeclarationSlip, PackingListView, PostalRouteView, StampAlbum, VerdictsView } from "./hall-views";
import {
  getDocketLine,
  getHallPageTitle,
  KNOWN_PLACES,
  KNOWN_STATIONS,
  ROSTER_AGENTS,
  type HallQueryState,
  type RosterStationId,
} from "./hall-helpers";

export interface HallWorkspaceProps {
  /** Build-time index from the /hall server page: rule counts, changed schemes, source-change summary. */
  index: HallIndex;
  /** Optional Step 5b slot for source-change corner slips on affected stamps. */
  changedSchemeIds?: ReadonlySet<string>;
}

interface ClientStoreSnapshot {
  readonly personalState: StoredPersonalState;
  readonly storageUnreadable: boolean;
  readonly motionMode: "full" | "reduced";
  readonly osPrefersReduced: boolean;
  readonly isOffline: boolean;
  readonly nowIso: string;
}

const META = getDatasetMeta();

const SERVER_SNAPSHOT: ClientStoreSnapshot = {
  personalState: createDefaultPersonalState(),
  storageUnreadable: false,
  motionMode: "full",
  osPrefersReduced: false,
  isOffline: false,
  nowIso: `${META.asOf}T12:00:00Z`,
};

let cachedKey = "";
let cachedSnapshot: ClientStoreSnapshot = SERVER_SNAPSHOT;
let cachedClientNowIso: string | null = null;

function getClientNowIso(): string {
  if (!cachedClientNowIso) {
    const iso = new Date().toISOString();
    cachedClientNowIso = iso.slice(0, 10) >= META.asOf ? iso : `${META.asOf}T12:00:00Z`;
  }
  return cachedClientNowIso;
}

function getClientStoreSnapshot(): ClientStoreSnapshot {
  let rawPersonal = "";
  let rawPrefs = "";
  try {
    rawPersonal = window.localStorage.getItem(PERSONAL_STORAGE_KEY) ?? "";
    rawPrefs = window.localStorage.getItem(PREFS_STORAGE_KEY) ?? "";
  } catch {
    rawPersonal = "__unavailable__";
  }
  const osReduced =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false;
  const offline = typeof navigator !== "undefined" ? !navigator.onLine : false;
  const nowIso = getClientNowIso();
  const nextKey = `${rawPersonal}::${rawPrefs}::${osReduced}::${offline}::${nowIso}`;

  if (nextKey === cachedKey) {
    return cachedSnapshot;
  }

  const read = loadPersonalState();
  const prefs = loadPrefs();
  cachedKey = nextKey;
  cachedSnapshot = {
    personalState: read.ok ? read.state : createDefaultPersonalState(),
    storageUnreadable: !read.ok && read.error === "STORAGE_UNREADABLE",
    motionMode: prefs.motionMode,
    osPrefersReduced: osReduced,
    isOffline: offline,
    nowIso,
  };
  return cachedSnapshot;
}

function subscribeClientStore(onStoreChange: () => void): () => void {
  const unsubStorage = subscribeStorage(() => {
    cachedKey = "";
    onStoreChange();
  });

  const handleExternalChange = () => {
    cachedKey = "";
    onStoreChange();
  };

  window.addEventListener("storage", handleExternalChange);
  window.addEventListener("online", handleExternalChange);
  window.addEventListener("offline", handleExternalChange);

  const mq =
    typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;
  mq?.addEventListener("change", handleExternalChange);

  return () => {
    unsubStorage();
    window.removeEventListener("storage", handleExternalChange);
    window.removeEventListener("online", handleExternalChange);
    window.removeEventListener("offline", handleExternalChange);
    mq?.removeEventListener("change", handleExternalChange);
  };
}

let toastSeq = 0;
function nextToastId(): string {
  toastSeq += 1;
  return `toast-${toastSeq}`;
}

export function HallWorkspace({ index, changedSchemeIds }: HallWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const store = useSyncExternalStore(
    subscribeClientStore,
    getClientStoreSnapshot,
    () => SERVER_SNAPSHOT,
  );
  const { personalState, storageUnreadable, motionMode, osPrefersReduced, isOffline, nowIso } =
    store;

  const [dismissedUnreadableBanner, setDismissedUnreadableBanner] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // Incremented when dossier is replaced externally (Demo D1/D2, Clear, DossierDrawer edit) to reset slip drafts.
  const [slipResetKey, setSlipResetKey] = useState(0);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const hasMountedNavRef = useRef(false);
  const pushedWhyRef = useRef(false);

  const query: HallQueryState = useMemo(() => {
    const clean = sanitizeHallQuery(new URLSearchParams(searchParams.toString()));
    return {
      view: clean.get("view") === "list" ? "list" : "hall",
      place: clean.get("place") ?? undefined,
      station: clean.get("station") ?? undefined,
      scheme: clean.get("scheme") ?? undefined,
      step: clean.get("step") ?? undefined,
      why: clean.get("why") ?? undefined,
    };
  }, [searchParams]);

  const activeScheme = useMemo(
    () => (query.scheme ? getSchemeById(query.scheme) : undefined),
    [query.scheme],
  );

  // Sync motion attribute on <html> whenever user or OS motion preference changes.
  useEffect(() => {
    const effective = osPrefersReduced ? "reduced" : motionMode;
    document.documentElement.dataset.motion = effective;
  }, [motionMode, osPrefersReduced]);

  // Document title per active URL state (WCAG 2.4.2, spec §0.7). The route is static, so Next.js writes the
  // generic metadata title again once it has hydrated; the observer puts the state title back for as long as
  // this workspace is mounted.
  useLayoutEffect(() => {
    const wanted = getHallPageTitle(query, activeScheme);
    const apply = () => {
      if (document.title !== wanted) document.title = wanted;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [query, activeScheme]);

  // Move focus to the active panel heading on station / step / place changes after initial mount.
  const navFocusKey = `${query.place ?? ""}::${query.station ?? ""}::${query.scheme ?? ""}::${query.step ?? ""}`;
  useEffect(() => {
    if (!hasMountedNavRef.current) {
      hasMountedNavRef.current = true;
      return;
    }
    // A lazily loaded view may not have mounted yet: leave the handoff pending for it (hall-views.tsx).
    markViewFocusPending();
    window.requestAnimationFrame(() => {
      if (headingRef.current) {
        clearViewFocusPending();
        headingRef.current.focus();
      }
    });
  }, [navFocusKey]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = nextToastId();
    setToasts((prev) => [{ id, ...item }, ...prev].slice(0, 2));
  }, []);

  const navigate = useCallback(
    (patch: Partial<HallQueryState>, options: { replace?: boolean } = {}) => {
      const merged: Record<string, string | undefined> = {
        view:
          patch.view !== undefined
            ? patch.view === "list"
              ? "list"
              : undefined
            : query.view === "list"
              ? "list"
              : undefined,
        place: "place" in patch ? patch.place : query.place,
        station: "station" in patch ? patch.station : query.station,
        scheme: "scheme" in patch ? patch.scheme : query.scheme,
        step: "step" in patch ? patch.step : query.step,
        why: "why" in patch ? patch.why : query.why,
      };
      const clean = sanitizeHallQuery(merged);
      const qs = clean.toString();
      const targetUrl = qs ? `/hall?${qs}` : "/hall";
      if (options.replace) {
        router.replace(targetUrl);
      } else {
        router.push(targetUrl);
      }
    },
    [query, router],
  );

  const todayDate = nowIso.slice(0, 10);

  const handleToggleMotion = useCallback(() => {
    if (osPrefersReduced) return;
    const next = motionMode === "full" ? "reduced" : "full";
    document.documentElement.dataset.motion = next;
    saveMotionMode(next);
    pushToast({
      message: next === "reduced" ? t("docket.motionReduced") : t("docket.motionFull"),
    });
  }, [motionMode, osPrefersReduced, pushToast]);

  const handleUpdateDossier = useCallback(
    (nextDossier: Dossier, resetSlipDrafts = false) => {
      saveDossier(nextDossier, { savedOn: todayDate });
      if (resetSlipDrafts) {
        setSlipResetKey((n) => n + 1);
      }
    },
    [todayDate],
  );

  const handleLoadDemo = useCallback(
    (demo: Dossier, name: string) => {
      const cloned: Dossier = JSON.parse(JSON.stringify(demo)) as Dossier;
      handleUpdateDossier(cloned, true);
      pushToast({ message: `Loaded ${name} (synthetic data).` });
    },
    [handleUpdateDossier, pushToast],
  );

  const handleClearDossier = useCallback(() => {
    const empty = createEmptyDossier();
    handleUpdateDossier(empty, true);
    pushToast({ message: "Dossier cleared on this device." });
  }, [handleUpdateDossier, pushToast]);

  const handleDismissHints = useCallback(() => {
    saveHintsDismissed(true, { savedOn: todayDate });
  }, [todayDate]);

  const handleRunCheck = useCallback(
    async (schemeId: string, dossierToCheck: Dossier, pushToVerdicts = true) => {
      const { runCheck } = peekHallEngine() ?? (await loadHallEngine());
      const result = runCheck(schemeId, dossierToCheck, { asOfDate: todayDate });
      saveDossier(dossierToCheck, { savedOn: todayDate });
      saveCheckResult(result, { savedOn: todayDate });

      if (personalState.album.some((e) => e.schemeId === schemeId)) {
        const nextAlbum = personalState.album.map((entry) =>
          entry.schemeId === schemeId
            ? { ...entry, checkedOn: result.evaluatedOn, check: result }
            : entry,
        );
        saveAlbum(nextAlbum, { savedOn: todayDate });
      }

      if (pushToVerdicts) {
        navigate({
          place: undefined,
          station: "inspector",
          scheme: schemeId,
          step: "verdicts",
          why: undefined,
        });
      }
      pushToast({
        message: `Inspector checked ${getSchemeById(schemeId)?.shortName ?? schemeId}.`,
      });
    },
    [navigate, personalState.album, pushToast, todayDate],
  );

  const handleMountScheme = useCallback(
    async (schemeId: string) => {
      if (personalState.album.some((e) => e.schemeId === schemeId)) return;
      const existingCheck = personalState.checks[schemeId];
      let checkToStore: CheckResult;
      if (existingCheck) {
        checkToStore = existingCheck;
      } else {
        const { runCheck } = peekHallEngine() ?? (await loadHallEngine());
        checkToStore = runCheck(schemeId, personalState.dossier, { asOfDate: todayDate });
      }

      const newEntry: AlbumEntry = {
        schemeId,
        mountedAt: todayDate,
        checkedOn: checkToStore.evaluatedOn,
        check: checkToStore,
      };
      if (!existingCheck) {
        saveCheckResult(checkToStore, { savedOn: todayDate });
      }
      saveAlbum([...personalState.album, newEntry], { savedOn: todayDate });
      pushToast({
        message: t("album.mountedToast"),
        actionLabel: t("cta.openAlbum"),
        onAction: () =>
          navigate({
            place: "album",
            station: undefined,
            step: undefined,
            why: undefined,
          }),
      });
    },
    [navigate, personalState.album, personalState.checks, personalState.dossier, pushToast, todayDate],
  );

  const handleRemoveScheme = useCallback(
    (schemeId: string) => {
      const removedEntry = personalState.album.find((e) => e.schemeId === schemeId);
      if (!removedEntry) return;
      const nextAlbum = personalState.album.filter((e) => e.schemeId !== schemeId);
      saveAlbum(nextAlbum, { savedOn: todayDate });

      pushToast({
        message: t("album.removedToast"),
        actionLabel: t("cta.undo"),
        onAction: () => {
          const latest = loadPersonalState();
          const curAlbum = latest.ok ? latest.state.album : [];
          if (!curAlbum.some((e) => e.schemeId === removedEntry.schemeId)) {
            saveAlbum([...curAlbum, removedEntry], { savedOn: todayDate });
          }
          pushToast({ message: "Restored stamp in album." });
        },
      });
    },
    [personalState.album, pushToast, todayDate],
  );

  const handleEstimateChange = useCallback(
    (actionId: string, days: number | null) => {
      const nextEstimates: Record<string, number> = {
        ...(personalState.dossier.actionEstimates ?? {}),
      };
      if (days === null) {
        delete nextEstimates[actionId];
      } else {
        nextEstimates[actionId] = days;
      }
      saveRouteState({ actionEstimates: nextEstimates }, { savedOn: todayDate });
    },
    [personalState.dossier.actionEstimates, todayDate],
  );

  const handleToggleRouteAction = useCallback(
    (schemeId: string, actionId: string, label: string) => {
      const prevList = personalState.chosenRouteActions[schemeId] ?? [];
      const exists = prevList.includes(actionId);
      const nextList = exists
        ? prevList.filter((id) => id !== actionId)
        : [...prevList, actionId];
      const nextMap = { ...personalState.chosenRouteActions, [schemeId]: nextList };
      saveRouteState({ chosenRouteActions: nextMap }, { savedOn: todayDate });

      if (exists) {
        pushToast({
          message: `Removed "${label}" from Postal route.`,
          actionLabel: t("cta.undo"),
          onAction: () => {
            const latest = loadPersonalState();
            const curMap = latest.ok ? latest.state.chosenRouteActions : {};
            const cur = curMap[schemeId] ?? [];
            const restored = cur.includes(actionId) ? cur : [...cur, actionId];
            saveRouteState(
              { chosenRouteActions: { ...curMap, [schemeId]: restored } },
              { savedOn: todayDate },
            );
            pushToast({ message: "Stop restored to Postal route." });
          },
        });
      } else {
        pushToast({
          message: `Added "${label}" to Postal route.`,
          actionLabel: t("route.title"),
          onAction: () =>
            navigate({
              place: undefined,
              station: "telegraphist",
              step: undefined,
              why: undefined,
            }),
        });
      }
    },
    [navigate, personalState.chosenRouteActions, pushToast, todayDate],
  );

  const handleDeleteRouteActionStop = useCallback(
    (schemeId: string, actionId: string, label: string) => {
      const prevList = personalState.chosenRouteActions[schemeId] ?? [];
      const nextList = prevList.filter((id) => id !== actionId);
      const nextMap = { ...personalState.chosenRouteActions, [schemeId]: nextList };
      saveRouteState({ chosenRouteActions: nextMap }, { savedOn: todayDate });

      pushToast({
        message: `${t("route.stopDeleted")} (${label})`,
        actionLabel: t("cta.undo"),
        onAction: () => {
          const latest = loadPersonalState();
          const curMap = latest.ok ? latest.state.chosenRouteActions : {};
          const cur = curMap[schemeId] ?? [];
          const restored = cur.includes(actionId) ? cur : [...cur, actionId];
          saveRouteState(
            { chosenRouteActions: { ...curMap, [schemeId]: restored } },
            { savedOn: todayDate },
          );
          pushToast({ message: "Stop restored." });
        },
      });
    },
    [personalState.chosenRouteActions, pushToast, todayDate],
  );

  const handleToggleDoneStop = useCallback(
    (stopId: string) => {
      const exists = personalState.doneStopIds.includes(stopId);
      const nextDone = exists
        ? personalState.doneStopIds.filter((id) => id !== stopId)
        : [...personalState.doneStopIds, stopId];
      saveRouteState({ doneStopIds: nextDone }, { savedOn: todayDate });
    },
    [personalState.doneStopIds, todayDate],
  );

  const handleDeleteAllConfirm = useCallback(() => {
    const res = deleteAllLocalData();
    setDeleteDialogOpen(false);
    setSlipResetKey((n) => n + 1);
    if (res.ok) {
      setDismissedUnreadableBanner(false);
      pushToast({ message: t("privacy.deletedToast") });
    } else {
      pushToast({ message: t("privacy.deleteError"), tone: "error" });
    }
  }, [pushToast]);

  const handleSelectStation = useCallback(
    (stationId: RosterStationId) => {
      if (stationId === "inspector") {
        const targetScheme = query.scheme ?? Object.keys(personalState.checks)[0];
        if (targetScheme && getSchemeById(targetScheme)) {
          const hasCheck = Boolean(personalState.checks[targetScheme]);
          navigate({
            place: undefined,
            station: "inspector",
            scheme: targetScheme,
            step: hasCheck ? "verdicts" : "declare",
            why: undefined,
          });
        } else {
          navigate({
            place: "drawer",
            station: undefined,
            step: undefined,
            why: undefined,
          });
        }
        return;
      }
      if (stationId === "planner") {
        const targetScheme = query.scheme ?? Object.keys(personalState.checks)[0];
        navigate({
          place: undefined,
          station: "planner",
          scheme: targetScheme,
          step: undefined,
          why: undefined,
        });
        return;
      }
      if (stationId === "telegraphist") {
        navigate({
          place: undefined,
          station: "telegraphist",
          step: undefined,
          why: undefined,
        });
        return;
      }
      navigate({
        place: undefined,
        station: stationId,
        step: undefined,
        why: undefined,
      });
    },
    [navigate, personalState.checks, query.scheme],
  );

  // The rules engine loads on demand: only when a saved check has to be compared with the dossier.
  const engine = useHallEngine(Object.keys(personalState.checks).length > 0);
  const isSavedCheckOutOfDate = useMemo(
    () =>
      engine
        ? (scheme: Scheme, check: CheckResult, dossier: Dossier) =>
            engine.isCheckOutOfDate(check, scheme, engine.getRulesForScheme(scheme.id), dossier)
        : undefined,
    [engine],
  );
  const outOfDateCount = useMemo(() => {
    if (!isSavedCheckOutOfDate) return 0;
    let count = 0;
    for (const [schemeId, check] of Object.entries(personalState.checks)) {
      const s = getSchemeById(schemeId);
      if (!s) continue;
      if (isSavedCheckOutOfDate(s, check, personalState.dossier)) {
        count += 1;
      }
    }
    return count;
  }, [isSavedCheckOutOfDate, personalState.checks, personalState.dossier]);

  const docketLine = getDocketLine(query, activeScheme);

  const isUnknownPlace = Boolean(query.place && !KNOWN_PLACES.has(query.place));
  const isUnknownStation = Boolean(query.station && !KNOWN_STATIONS.has(query.station));
  const isUnknownScheme = Boolean(query.scheme && !activeScheme);

  const shutteredAgent =
    query.station && KNOWN_STATIONS.has(query.station)
      ? ROSTER_AGENTS.find((a) => a.id === query.station && a.shuttered)
      : undefined;

  const showHints = !personalState.hintsDismissed && !query.place && !query.station;
  const effectiveChangedSchemeIds = useMemo<ReadonlySet<string>>(
    () => changedSchemeIds ?? new Set(index.changedSchemeIds),
    [changedSchemeIds, index.changedSchemeIds],
  );
  const sourceChangeSummary = `${index.sourceChangeSummary.changed} simulated source changes pending re-verify · ${index.sourceChangeSummary.unchecked} sources unchecked`;
  const checksCount = Object.keys(personalState.checks).length;

  const openDrawer = () =>
    navigate({
      place: "drawer",
      station: undefined,
      scheme: undefined,
      step: undefined,
      why: undefined,
    });

  const openAlbum = () =>
    navigate({
      place: "album",
      station: undefined,
      step: undefined,
      why: undefined,
    });

  return (
    <div className="hall-shell">
      <TopBar
        query={query}
        docketLine={docketLine}
        verifiedCount={META.verifiedRuleCount}
        totalRulesCount={META.ruleCount}
        dataVersion={META.dataVersion}
        shortHash={META.shortHash}
        sourceChangeSummary={sourceChangeSummary}
        motionMode={motionMode}
        osPrefersReduced={osPrefersReduced}
        dossierOpen={dossierOpen}
        albumCount={personalState.album.length}
        onNavigate={navigate}
        onToggleMotion={handleToggleMotion}
        onToggleDossier={() => setDossierOpen((v) => !v)}
        onOpenDeleteDialog={() => setDeleteDialogOpen(true)}
        onLoadDemoD1={() => handleLoadDemo(DEMO_DOSSIER_D1, "Demo D1")}
        onLoadDemoD2={() => handleLoadDemo(DEMO_DOSSIER_D2, "Demo D2")}
        onClearDossier={handleClearDossier}
      />

      {isOffline ? (
        <div
          className="hall-alert-strip"
          role="status"
          aria-live="polite"
          data-testid="offline-banner"
        >
          <p className="hall-alert-strip__text">{t("banner.offline")}</p>
        </div>
      ) : null}

      {storageUnreadable && !dismissedUnreadableBanner ? (
        <div
          className="hall-alert-strip hall-alert-strip--error"
          role="alert"
          data-testid="storage-unreadable-banner"
        >
          <p className="hall-alert-strip__text">{t("storage.unreadable")}</p>
          <div className="hall-alert-strip__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => {
                deleteAllLocalData();
                setSlipResetKey((n) => n + 1);
                pushToast({ message: "Started fresh on this device." });
              }}
            >
              {t("storage.startFresh")}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setDismissedUnreadableBanner(true)}
            >
              {t("storage.keepLater")}
            </button>
          </div>
        </div>
      ) : null}

      <div className="hall-body">
        <div
          className={
            dossierOpen
              ? "hall-workspace-layout hall-workspace-layout--with-drawer"
              : "hall-workspace-layout"
          }
        >
          <DossierDrawer
            open={dossierOpen}
            dossier={personalState.dossier}
            outOfDateCount={outOfDateCount}
            savedOn={personalState.savedOn}
            onUpdateDossier={(next) => handleUpdateDossier(next, true)}
            onLoadDemoD1={() => handleLoadDemo(DEMO_DOSSIER_D1, "Demo D1")}
            onLoadDemoD2={() => handleLoadDemo(DEMO_DOSSIER_D2, "Demo D2")}
            onClearDossier={handleClearDossier}
            onClose={() => setDossierOpen(false)}
          />

          <main id="main" tabIndex={-1} className="hall-main">
            <div id="main-content">
              {showHints ? (
                <FirstVisitHints
                  onShowHall={handleDismissHints}
                  onOpenDrawer={() => {
                    handleDismissHints();
                    openDrawer();
                  }}
                  onOpenListView={() => {
                    handleDismissHints();
                    navigate({ view: "list" });
                  }}
                  onDismiss={handleDismissHints}
                />
              ) : null}

              {/* Unknown route / stamp / place inline notice (spec §0.7, never a blank page) */}
              {isUnknownPlace || isUnknownStation || isUnknownScheme ? (
                <section
                  className="empty-card"
                  role="status"
                  aria-live="polite"
                  data-testid="unknown-route-notice"
                >
                  <h1 ref={headingRef} tabIndex={-1} className="empty-card__title">
                    That stamp or rule was not found.
                  </h1>
                  <p className="empty-card__body">
                    {isUnknownScheme
                      ? t("notice.unknownStamp", { id: query.scheme ?? "" })
                      : t("notice.unknownPlace")}
                  </p>
                  <div className="empty-card__actions">
                    <button type="button" className="btn btn--primary" onClick={openDrawer}>
                      {t("cta.openStampDrawer")}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() =>
                        navigate({
                          place: undefined,
                          station: undefined,
                          scheme: undefined,
                          step: undefined,
                          why: undefined,
                        })
                      }
                    >
                      Back to Harbour Sorting Hall
                    </button>
                  </div>
                </section>
              ) : query.place === "drawer" ? (
                <StampDrawer
                  headingRef={headingRef}
                  nowIso={nowIso}
                  dossier={personalState.dossier}
                  checks={personalState.checks}
                  album={personalState.album}
                  changedSchemeIds={effectiveChangedSchemeIds}
                  ruleStats={index.ruleStats}
                  isCheckOutOfDate={isSavedCheckOutOfDate}
                  onOpenDeclare={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "inspector",
                      scheme: schemeId,
                      step: "declare",
                      why: undefined,
                    })
                  }
                  onOpenVerdicts={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "inspector",
                      scheme: schemeId,
                      step: "verdicts",
                      why: undefined,
                    })
                  }
                  onMountScheme={handleMountScheme}
                  onRemoveScheme={handleRemoveScheme}
                />
              ) : query.place === "album" ? (
                <StampAlbum
                  headingRef={headingRef}
                  nowIso={nowIso}
                  dossier={personalState.dossier}
                  album={personalState.album}
                  changedSchemeIds={effectiveChangedSchemeIds}
                  onOpenDrawer={openDrawer}
                  onOpenVerdicts={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "inspector",
                      scheme: schemeId,
                      step: "verdicts",
                      why: undefined,
                    })
                  }
                  onOpenPackingList={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "planner",
                      scheme: schemeId,
                      step: undefined,
                      why: undefined,
                    })
                  }
                  onRecheckScheme={(schemeId) =>
                    handleRunCheck(schemeId, personalState.dossier, false)
                  }
                  onRemoveScheme={handleRemoveScheme}
                />
              ) : query.station === "inspector" && activeScheme ? (
                query.step === "verdicts" ? (
                  <VerdictsView
                    headingRef={headingRef}
                    scheme={activeScheme}
                    dossier={personalState.dossier}
                    check={personalState.checks[activeScheme.id]}
                    whyRuleId={query.why}
                    nowIso={nowIso}
                    isMounted={personalState.album.some((e) => e.schemeId === activeScheme.id)}
                    sourceChanged={effectiveChangedSchemeIds.has(activeScheme.id)}
                    onOpenDeclare={() =>
                      navigate({
                        place: undefined,
                        station: "inspector",
                        scheme: activeScheme.id,
                        step: "declare",
                        why: undefined,
                      })
                    }
                    onRecheck={() => handleRunCheck(activeScheme.id, personalState.dossier, false)}
                    onSelectWhy={(ruleId) => {
                      pushedWhyRef.current = true;
                      navigate({ why: ruleId });
                    }}
                    onCloseWhy={() => {
                      if (pushedWhyRef.current) {
                        pushedWhyRef.current = false;
                        window.history.back();
                      } else {
                        navigate({ why: undefined }, { replace: true });
                      }
                    }}
                    onToggleMount={() => {
                      if (personalState.album.some((e) => e.schemeId === activeScheme.id)) {
                        handleRemoveScheme(activeScheme.id);
                      } else {
                        handleMountScheme(activeScheme.id);
                      }
                    }}
                    onOpenPackingList={() =>
                      navigate({
                        place: undefined,
                        station: "planner",
                        scheme: activeScheme.id,
                        step: undefined,
                        why: undefined,
                      })
                    }
                  />
                ) : (
                  <DeclarationSlip
                    key={`${activeScheme.id}-${slipResetKey}`}
                    headingRef={headingRef}
                    scheme={activeScheme}
                    dossier={personalState.dossier}
                    todayDate={todayDate}
                    onUpdateDossier={(next) => handleUpdateDossier(next, false)}
                    onSubmitCheck={(nextDossier) =>
                      handleRunCheck(activeScheme.id, nextDossier, true)
                    }
                    onBackToDrawer={openDrawer}
                  />
                )
              ) : query.station === "inspector" && !activeScheme ? (
                <section className="empty-card" aria-labelledby="inspector-pick-heading">
                  <h1
                    id="inspector-pick-heading"
                    ref={headingRef}
                    tabIndex={-1}
                    className="empty-card__title"
                  >
                    Verification Bench — Choose a stamp
                  </h1>
                  <p className="empty-card__body">
                    Pick a stamp from the Stamp Drawer to open its Declaration slip and check its rules.
                  </p>
                  <button type="button" className="btn btn--primary" onClick={openDrawer}>
                    {t("cta.openStampDrawer")}
                  </button>
                </section>
              ) : query.station === "planner" ? (
                <PackingListView
                  headingRef={headingRef}
                  scheme={activeScheme}
                  dossier={personalState.dossier}
                  checks={personalState.checks}
                  chosenRouteActions={personalState.chosenRouteActions}
                  onSelectScheme={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "planner",
                      scheme: schemeId,
                      step: undefined,
                      why: undefined,
                    })
                  }
                  onOpenDrawer={openDrawer}
                  onOpenDeclare={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "inspector",
                      scheme: schemeId,
                      step: "declare",
                      why: undefined,
                    })
                  }
                  onOpenVerdicts={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "inspector",
                      scheme: schemeId,
                      step: "verdicts",
                      why: undefined,
                    })
                  }
                  onOpenRoute={() =>
                    navigate({
                      place: undefined,
                      station: "telegraphist",
                      step: undefined,
                      why: undefined,
                    })
                  }
                  onRecheck={(schemeId) => handleRunCheck(schemeId, personalState.dossier, false)}
                  onEstimateChange={handleEstimateChange}
                  onToggleRouteAction={handleToggleRouteAction}
                />
              ) : query.station === "telegraphist" ? (
                <PostalRouteView
                  headingRef={headingRef}
                  nowIso={nowIso}
                  dossier={personalState.dossier}
                  checks={personalState.checks}
                  album={personalState.album}
                  chosenRouteActions={personalState.chosenRouteActions}
                  doneStopIds={personalState.doneStopIds}
                  onOpenDrawer={openDrawer}
                  onOpenAlbum={() =>
                    navigate({
                      place: "album",
                      station: undefined,
                      step: undefined,
                      why: undefined,
                    })
                  }
                  onOpenPackingList={(schemeId) =>
                    navigate({
                      place: undefined,
                      station: "planner",
                      scheme: schemeId,
                      step: undefined,
                      why: undefined,
                    })
                  }
                  onToggleDoneStop={handleToggleDoneStop}
                  onMoveActionStop={handleEstimateChange}
                  onDeleteActionStop={handleDeleteRouteActionStop}
                />
              ) : shutteredAgent ? (
                <section
                  className="empty-card"
                  aria-labelledby="shuttered-station-heading"
                  data-testid={`shuttered-station-${shutteredAgent.id}`}
                >
                  <h1
                    id="shuttered-station-heading"
                    ref={headingRef}
                    tabIndex={-1}
                    className="empty-card__title"
                  >
                    {`${shutteredAgent.place} — ${shutteredAgent.name}`}
                  </h1>
                  {shutteredAgent.capability ? (
                    <p className="desk-card__capability">{shutteredAgent.capability}</p>
                  ) : null}
                  <p className="empty-card__body" role="status">
                    {t("roster.notOpenYet")}
                  </p>
                  <p className="empty-card__body">{shutteredAgent.description}</p>
                  <div className="empty-card__actions">
                    <button type="button" className="btn btn--primary" onClick={openDrawer}>
                      {t("cta.openStampDrawer")}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() =>
                        navigate({
                          place: undefined,
                          station: undefined,
                          step: undefined,
                          why: undefined,
                        })
                      }
                    >
                      Back to Harbour Sorting Hall
                    </button>
                  </div>
                </section>
              ) : (
                /* Default /hall Static Harbour Sorting Hall (Step 6) & /hall?view=list List View */
                <section aria-labelledby="hall-directory-heading" data-testid="hall-directory">
                  <div className="hall-page-header">
                    <div>
                      <h1
                        id="hall-directory-heading"
                        ref={headingRef}
                        tabIndex={-1}
                        className="hall-page-title"
                      >
                        {query.view === "list" ? c("hall.headingList") : c("hall.heading")}
                      </h1>
                      <p className="hall-page-subtitle">
                        Choose a stamp in the Stamp Drawer, check published rules with the Inspector, build your Packing list, and trace your Postal route.
                      </p>
                    </div>

                    <div className="hall-page-actions">
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={openDrawer}
                        data-testid="hall-open-drawer-btn"
                      >
                        {t("cta.openStampDrawer")}
                      </button>
                      <button
                        type="button"
                        className="btn btn--secondary"
                        onClick={openAlbum}
                      >
                        {`${t("album.title")} (${personalState.album.length})`}
                      </button>
                    </div>
                  </div>

                  {query.view !== "list" ? (
                    <HallScene
                      checksCount={checksCount}
                      albumCount={personalState.album.length}
                      totalStampsCount={META.shippedSchemeCount}
                      changedSchemesCount={effectiveChangedSchemeIds.size}
                      verifiedRuleCount={META.verifiedRuleCount}
                      totalRuleCount={META.ruleCount}
                      uncheckedSourcesCount={index.sourceChangeSummary.unchecked}
                      activeTarget={query.station ?? query.place}
                      onSelectStation={handleSelectStation}
                      onOpenDrawer={openDrawer}
                      onOpenAlbum={openAlbum}
                    />
                  ) : (
                    <>
                      {/* List view plain-text roster states & freshness summary (Step 6 parity) */}
                      <section
                        className="list-roster-summary"
                        aria-labelledby="list-roster-summary-heading"
                        data-testid="list-roster-summary"
                      >
                        <h2 id="list-roster-summary-heading" className="list-roster-summary__heading">
                          Station status &amp; data freshness
                        </h2>
                        <ul className="list-roster-summary__items">
                          {ROSTER_AGENTS.map((agent) => {
                            const statusText = agent.shuttered
                              ? t("roster.state.shuttered")
                              : agent.id === "inspector" && checksCount > 0
                                ? `checked (${checksCount})`
                                : agent.id === "planner" && checksCount === 0
                                  ? t("roster.state.waiting")
                                  : "ready";
                            return (
                              <li key={agent.id}>
                                <strong>{agent.name}:</strong> {statusText}
                              </li>
                            );
                          })}
                          <li>
                            <strong>Data freshness:</strong>{" "}
                            {`${META.verifiedRuleCount} of ${META.ruleCount} rules verified by a person`}
                          </li>
                          <li>
                            <strong>Source monitor:</strong> {sourceChangeSummary}
                          </li>
                        </ul>
                      </section>

                      <div className="desk-grid">
                        {ROSTER_AGENTS.map((agent) => (
                          <article
                            key={agent.id}
                            className={
                              agent.shuttered ? "desk-card desk-card--shuttered" : "desk-card"
                            }
                            data-testid={`desk-card-${agent.id}`}
                          >
                            <div>
                              <div className="desk-card__top">
                                <h2 className="desk-card__name">{agent.name}</h2>
                                {agent.capability ? (
                                  <span className="desk-card__capability">{agent.capability}</span>
                                ) : null}
                              </div>
                              <p className="desk-card__place">{agent.place}</p>
                              <p className="desk-card__desc">{agent.description}</p>
                            </div>

                            {agent.shuttered ? (
                              <div>
                                <p className="desk-card__shutter-note">{t("roster.notOpenYet")}</p>
                                <button
                                  type="button"
                                  className="btn btn--secondary"
                                  onClick={() => handleSelectStation(agent.id)}
                                >
                                  {`Inspect ${agent.name} status`}
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="btn btn--primary"
                                onClick={() => handleSelectStation(agent.id)}
                              >
                                {`Open ${agent.place}`}
                              </button>
                            )}
                          </article>
                        ))}

                        {/* List view parity cards for the two Hall places: Stamp Drawer & Stamp Album */}
                        <article className="desk-card" data-testid="desk-card-drawer">
                          <div>
                            <div className="desk-card__top">
                              <h2 className="desk-card__name">{t("drawer.title")}</h2>
                              <span className="desk-card__capability">
                                {`${META.shippedSchemeCount} stamps (${effectiveChangedSchemeIds.size} source changed)`}
                              </span>
                            </div>
                            <p className="desk-card__place">Stamp Cabinet</p>
                            <p className="desk-card__desc">
                              Browse, filter, and open all {META.shippedSchemeCount} shipped scholarship stamps.
                            </p>
                          </div>
                          <button type="button" className="btn btn--primary" onClick={openDrawer}>
                            {t("cta.openStampDrawer")}
                          </button>
                        </article>

                        <article className="desk-card" data-testid="desk-card-album">
                          <div>
                            <div className="desk-card__top">
                              <h2 className="desk-card__name">{t("album.title")}</h2>
                              <span className="desk-card__capability">
                                {`${personalState.album.length} mounted`}
                              </span>
                            </div>
                            <p className="desk-card__place">Album Lectern</p>
                            <p className="desk-card__desc">
                              Review stamps mounted on this device along with their saved check postmarks.
                            </p>
                          </div>
                          <button type="button" className="btn btn--primary" onClick={openAlbum}>
                            {t("cta.openAlbum")}
                          </button>
                        </article>
                      </div>
                    </>
                  )}

                  <div className="hall-intro-band">
                    <p className="hall-intro-band__copy">{t("disclaimer.long")}</p>
                    <button
                      type="button"
                      className="btn btn--secondary"
                      onClick={() => setDossierOpen((v) => !v)}
                    >
                      {dossierOpen ? "Hide Dossier drawer" : "Open Dossier drawer"}
                    </button>
                  </div>
                </section>
              )}
            </div>
          </main>
        </div>
      </div>

      <StaffRoster
        activeStation={query.station}
        hasChecks={Object.keys(personalState.checks).length > 0}
        onSelectStation={handleSelectStation}
      />

      <DeleteDataDialog
        open={deleteDialogOpen}
        savedOn={personalState.savedOn}
        onConfirm={handleDeleteAllConfirm}
        onCancel={() => setDeleteDialogOpen(false)}
      />

      {/* Persistent live region wrapper mounted at root (WCAG 4.1.3) */}
      <div className="hall-toast-anchor">
        <ToastRegion toasts={toasts} onDismiss={dismissToast} testId="hall-toast-region" />
      </div>
    </div>
  );
}
