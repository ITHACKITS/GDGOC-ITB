// Zero-dependency read of the persisted motion preference. `loadPrefs` in ./local validates with
// zod, which would put the whole schema bundle into the landing page's first-load JavaScript; the
// landing hero only needs the single enum value, so it reads it here with a tolerant parse.
const PREFS_STORAGE_KEY = "overseas.prefs.v1";

export function loadMotionModeFast(): "full" | "reduced" {
  try {
    if (typeof window === "undefined") return "full";
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return "full";
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed === "object" &&
      (parsed as { schemaVersion?: unknown }).schemaVersion === 1 &&
      (parsed as { motionMode?: unknown }).motionMode === "reduced"
    ) {
      return "reduced";
    }
  } catch {
    // Unreadable storage falls back to full motion, matching loadPrefs.
  }
  return "full";
}
