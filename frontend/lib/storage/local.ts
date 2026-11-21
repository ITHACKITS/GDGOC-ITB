import {
  StoredPersonalStateSchema,
  StoredPrefsSchema,
  type AlbumEntry,
  type CheckResult,
  type Dossier,
  type IsoDate,
  type StoredPersonalState,
  type StoredPrefs,
} from "@/lib/data/schemas";
import { createEmptyDossier } from "@/lib/data/empty-dossier";

export const PERSONAL_STORAGE_KEY = "overseas.v1";
export const PREFS_STORAGE_KEY = "overseas.prefs.v1";

export type StorageReadResult<T> =
  | { readonly ok: true; readonly state: T; readonly existed: boolean }
  | { readonly ok: false; readonly error: "STORAGE_UNAVAILABLE" | "STORAGE_UNREADABLE" };

export type StorageWriteResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: "STORAGE_UNAVAILABLE" | "STORAGE_WRITE_FAILED" };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly length?: number;
  key?(index: number): string | null;
}

export type StorageEventKind = "save" | "delete_all" | "prefs";
export type StorageSubscriber = (kind: StorageEventKind) => void;

const subscribers = new Set<StorageSubscriber>();

export function subscribeStorage(listener: StorageSubscriber): () => void {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

function notifySubscribers(kind: StorageEventKind): void {
  for (const fn of subscribers) {
    try {
      fn(kind);
    } catch {
      // Never let one subscriber crash storage persistence.
    }
  }
}

function getDefaultLocalStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== "undefined" && "localStorage" in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function getDefaultSessionStorage(): StorageLike | null {
  try {
    if (
      typeof globalThis !== "undefined" &&
      "sessionStorage" in globalThis &&
      globalThis.sessionStorage
    ) {
      return globalThis.sessionStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createDefaultPersonalState(savedOn?: IsoDate): StoredPersonalState {
  return {
    schemaVersion: 1,
    ...(savedOn ? { savedOn } : {}),
    hintsDismissed: false,
    dossier: createEmptyDossier(),
    checks: {},
    album: [],
    chosenRouteActions: {},
    doneStopIds: [],
  };
}

export function createDefaultPrefs(): StoredPrefs {
  return {
    schemaVersion: 1,
    motionMode: "full",
  };
}

/**
 * Reads personal state from `overseas.v1` with strict Zod validation.
 * Never deletes unreadable data silently (desain.md §9.7).
 */
export function loadPersonalState(
  storage: StorageLike | null = getDefaultLocalStorage(),
): StorageReadResult<StoredPersonalState> {
  if (!storage) {
    return { ok: false, error: "STORAGE_UNAVAILABLE" };
  }
  let raw: string | null;
  try {
    raw = storage.getItem(PERSONAL_STORAGE_KEY);
  } catch {
    return { ok: false, error: "STORAGE_UNAVAILABLE" };
  }
  if (raw === null) {
    return { ok: true, state: createDefaultPersonalState(), existed: false };
  }
  try {
    const parsedJson = JSON.parse(raw) as unknown;
    const validated = StoredPersonalStateSchema.safeParse(parsedJson);
    if (!validated.success) {
      return { ok: false, error: "STORAGE_UNREADABLE" };
    }
    return { ok: true, state: validated.data, existed: true };
  } catch {
    return { ok: false, error: "STORAGE_UNREADABLE" };
  }
}

export function savePersonalState(
  state: StoredPersonalState,
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  const storage = options.storage !== undefined ? options.storage : getDefaultLocalStorage();
  if (!storage) {
    return { ok: false, error: "STORAGE_UNAVAILABLE" };
  }
  const toSave: StoredPersonalState = options.savedOn
    ? { ...state, savedOn: options.savedOn }
    : state;
  const validated = StoredPersonalStateSchema.safeParse(toSave);
  if (!validated.success) {
    return { ok: false, error: "STORAGE_WRITE_FAILED" };
  }
  try {
    storage.setItem(PERSONAL_STORAGE_KEY, JSON.stringify(validated.data));
    notifySubscribers("save");
    return { ok: true };
  } catch {
    return { ok: false, error: "STORAGE_WRITE_FAILED" };
  }
}

function updatePersonalState(
  updater: (prev: StoredPersonalState) => StoredPersonalState,
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  const storage = options.storage !== undefined ? options.storage : getDefaultLocalStorage();
  const current = loadPersonalState(storage);
  const base = current.ok ? current.state : createDefaultPersonalState();
  return savePersonalState(updater(base), { storage, savedOn: options.savedOn });
}

export function saveDossier(
  dossier: Dossier,
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  return updatePersonalState((prev) => ({ ...prev, dossier }), options);
}

export function saveCheckResult(
  check: CheckResult,
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  return updatePersonalState(
    (prev) => ({
      ...prev,
      checks: { ...prev.checks, [check.schemeId]: check },
    }),
    options,
  );
}

export function saveAlbum(
  album: AlbumEntry[],
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  return updatePersonalState((prev) => ({ ...prev, album }), options);
}

export function saveRouteState(
  patch: {
    chosenRouteActions?: Record<string, string[]>;
    doneStopIds?: string[];
    actionEstimates?: Record<string, number>;
  },
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  return updatePersonalState(
    (prev) => ({
      ...prev,
      chosenRouteActions: patch.chosenRouteActions ?? prev.chosenRouteActions,
      doneStopIds: patch.doneStopIds ?? prev.doneStopIds,
      dossier:
        patch.actionEstimates !== undefined
          ? { ...prev.dossier, actionEstimates: patch.actionEstimates }
          : prev.dossier,
    }),
    options,
  );
}

export function saveHintsDismissed(
  hintsDismissed: boolean,
  options: { storage?: StorageLike | null; savedOn?: IsoDate } = {},
): StorageWriteResult {
  return updatePersonalState((prev) => ({ ...prev, hintsDismissed }), options);
}

export function loadPrefs(
  storage: StorageLike | null = getDefaultLocalStorage(),
): StoredPrefs {
  if (!storage) return createDefaultPrefs();
  try {
    const raw = storage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return createDefaultPrefs();
    const parsed = StoredPrefsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : createDefaultPrefs();
  } catch {
    return createDefaultPrefs();
  }
}

export function saveMotionMode(
  motionMode: "full" | "reduced",
  storage: StorageLike | null = getDefaultLocalStorage(),
): StorageWriteResult {
  if (!storage) return { ok: false, error: "STORAGE_UNAVAILABLE" };
  try {
    const next: StoredPrefs = { schemaVersion: 1, motionMode };
    storage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    notifySubscribers("prefs");
    return { ok: true };
  } catch {
    return { ok: false, error: "STORAGE_WRITE_FAILED" };
  }
}

/**
 * Deletes all Overseas personal data on this device (spec §0.2 item 8 & desain.md §9.11):
 * - Removes `overseas.v1` (dossier, checks, album, route, hints)
 * - Clears any Overseas sessionStorage entries (e.g. model consent)
 * - Keeps `overseas.prefs.v1` (motion preference is not personal data)
 * - Notifies all subscribers immediately
 */
export function deleteAllLocalData(
  options: {
    storage?: StorageLike | null;
    session?: StorageLike | null;
  } = {},
): StorageWriteResult {
  const storage = options.storage !== undefined ? options.storage : getDefaultLocalStorage();
  const session = options.session !== undefined ? options.session : getDefaultSessionStorage();

  if (!storage) {
    return { ok: false, error: "STORAGE_UNAVAILABLE" };
  }

  try {
    storage.removeItem(PERSONAL_STORAGE_KEY);
    // Clean any other overseas.* personal keys while preserving PREFS_STORAGE_KEY.
    if (typeof storage.length === "number" && typeof storage.key === "function") {
      const toRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith("overseas.") && k !== PREFS_STORAGE_KEY) {
          toRemove.push(k);
        }
      }
      for (const k of toRemove) storage.removeItem(k);
    }

    if (session) {
      try {
        if (typeof session.length === "number" && typeof session.key === "function") {
          const sessionKeys: string[] = [];
          for (let i = 0; i < session.length; i++) {
            const k = session.key(i);
            if (k && k.startsWith("overseas.")) sessionKeys.push(k);
          }
          for (const k of sessionKeys) session.removeItem(k);
        }
      } catch {
        // Ignore sessionStorage restrictions.
      }
    }

    notifySubscribers("delete_all");
    return { ok: true };
  } catch {
    return { ok: false, error: "STORAGE_WRITE_FAILED" };
  }
}

export const ALLOWED_HALL_QUERY_KEYS = [
  "view",
  "place",
  "station",
  "scheme",
  "step",
  "why",
] as const;

export type AllowedHallQueryKey = (typeof ALLOWED_HALL_QUERY_KEYS)[number];

const ALLOWED_HALL_KEY_SET = new Set<string>(ALLOWED_HALL_QUERY_KEYS);
const SAFE_QUERY_VALUE_RE = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Pure URL contract sanitizer (spec §0.7): keeps ONLY the six structural Hall query keys
 * with safe identifier tokens so zero personal dossier values can ever enter URL parameters.
 */
export function sanitizeHallQuery(
  params: URLSearchParams | Record<string, string | undefined | null>,
): URLSearchParams {
  const out = new URLSearchParams();
  const entries: [string, string][] =
    params instanceof URLSearchParams
      ? [...params.entries()]
      : Object.entries(params)
          .filter((e): e is [string, string] => typeof e[1] === "string")
          .map(([k, v]) => [k, v]);

  for (const [k, v] of entries) {
    if (!ALLOWED_HALL_KEY_SET.has(k)) continue;
    if (!SAFE_QUERY_VALUE_RE.test(v)) continue;
    out.set(k, v);
  }
  return out;
}

/**
 * Privacy audit helper (spec §0.7 & §0.14): returns true if any identifying/personal value
 * from `dossier` appears in the URL query string or hash.
 */
export function containsDossierDataInUrl(url: string, dossier: Dossier): boolean {
  let queryAndHash = "";
  try {
    const u = new URL(url, "https://overseas.local");
    queryAndHash = `${u.search}${u.hash}`;
  } catch {
    queryAndHash = url;
  }
  if (!queryAndHash) return false;
  const decoded = decodeURIComponent(queryAndHash).toLowerCase();

  const sensitiveTokens: string[] = [];
  if (dossier.birthDate) sensitiveTokens.push(dossier.birthDate);
  if (dossier.degree?.completedOn) sensitiveTokens.push(dossier.degree.completedOn);
  if (dossier.degree?.firstCompletedOn) sensitiveTokens.push(dossier.degree.firstCompletedOn);
  if (dossier.degree?.gpa?.value && dossier.degree.gpa.value.length >= 3) {
    sensitiveTokens.push(dossier.degree.gpa.value);
  }
  for (const t of dossier.tests) {
    if (t.takenOn) sensitiveTokens.push(t.takenOn);
    if (t.issuedOn) sensitiveTokens.push(t.issuedOn);
  }
  for (const w of dossier.work) {
    if (w.start) sensitiveTokens.push(w.start);
    if (w.end) sensitiveTokens.push(w.end);
  }

  return sensitiveTokens.some((tok) => tok.length >= 3 && decoded.includes(tok.toLowerCase()));
}
