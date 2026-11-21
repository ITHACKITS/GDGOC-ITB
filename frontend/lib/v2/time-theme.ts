import { useEffect, useLayoutEffect, useState } from "react";

export type TimeOfDayTheme = "morning" | "afternoon" | "evening" | "night";
export type ThemePreference = "auto" | TimeOfDayTheme;
export type Rgb = readonly [number, number, number];

export const TIME_THEME_ORDER: readonly TimeOfDayTheme[] = [
  "morning",
  "afternoon",
  "evening",
  "night",
] as const;

export interface TimeThemeMeta {
  readonly label: string;
  readonly timeRange: string;
  readonly description: string;
}

export const TIME_THEME_META: Readonly<Record<TimeOfDayTheme, TimeThemeMeta>> = {
  morning: {
    label: "Morning",
    timeRange: "05:00–11:59",
    description: "Eastern sunrise sky, true-color world skyline, and golden dawn ocean reflection",
  },
  afternoon: {
    label: "Afternoon",
    timeRange: "12:00–16:59",
    description: "Zenith azure sky, true-color world monuments, and sunlit cerulean ocean swells",
  },
  evening: {
    label: "Evening",
    timeRange: "17:00–19:59",
    description: "Western golden-violet sunset, glowing monuments, and amber-reflected twilight sea",
  },
  night: {
    label: "Night",
    timeRange: "20:00–04:59",
    description: "Moonlit cobalt sky, illuminated world landmarks, and rippling silver-cyan ocean",
  },
};

export interface FlowerVariety {
  readonly name: string;
  readonly petal: Rgb;
  readonly petalShadow: Rgb;
  readonly center: Rgb;
}

/**
 * 8 botanical wildflower varieties distributed naturally across the perspective meadow.
 * Tuned so flowers remain unmistakably colorful across Morning, Afternoon, Evening, and Night.
 */
export const FLOWER_PALETTE: readonly FlowerVariety[] = [
  {
    name: "Poppy Coral-Red",
    petal: [244, 92, 76],
    petalShadow: [186, 44, 42],
    center: [252, 224, 96],
  },
  {
    name: "Marigold Sunshine Gold",
    petal: [252, 188, 52],
    petalShadow: [212, 126, 22],
    center: [148, 66, 20],
  },
  {
    name: "Wild Rose Cosmos Pink",
    petal: [246, 132, 184],
    petalShadow: [194, 72, 132],
    center: [255, 226, 110],
  },
  {
    name: "Lavender Violet",
    petal: [186, 146, 248],
    petalShadow: [124, 82, 198],
    center: [252, 226, 118],
  },
  {
    name: "Cornflower Sky Blue",
    petal: [104, 178, 252],
    petalShadow: [54, 112, 210],
    center: [248, 234, 148],
  },
  {
    name: "Apricot Tangerine",
    petal: [252, 142, 74],
    petalShadow: [204, 84, 34],
    center: [255, 238, 142],
  },
  {
    name: "Buttercup Warm Yellow",
    petal: [254, 230, 88],
    petalShadow: [214, 168, 28],
    center: [184, 102, 20],
  },
  {
    name: "Creamy White Daisy",
    petal: [250, 246, 236],
    petalShadow: [196, 206, 220],
    center: [244, 190, 50],
  },
] as const;

export interface WorldThemePalette {
  readonly zenith: Rgb;
  readonly skyline: Rgb;
  readonly haze: Rgb;
  readonly cloudDark: Rgb;
  readonly cloudLit: Rgb;
  readonly celestialCore: Rgb;
  readonly celestialHalo: Rgb;
  readonly celestialX: number; // 0..1 viewport width
  readonly celestialY: number; // 0..1 viewport height (within sky)
  readonly celestialScale: number;
  readonly treeFar: Rgb;
  readonly treeNear: Rgb;
  readonly groundDark: Rgb;
  readonly groundLight: Rgb;
  readonly gustLight: Rgb;
  readonly bladeDark: Rgb;
  readonly bladeMid: Rgb;
  readonly bladeLight: Rgb;
  readonly stalkColor: Rgb;
  readonly flowerMul: Rgb;
  readonly flowerLift: Rgb;
  readonly sparkColor: Rgb;
  readonly starStrength: number; // 0..1
  readonly shootingStarStrength: number; // 0..1
  readonly bloomStrength: number; // 0..1
  readonly cloudDimRange: number; // subtle light modulation when clouds pass
  readonly asciiBrightDarken: number; // >0 darkens bright daylight clouds so ASCII stays legible
  readonly asciiLift: number; // brightness lift for dark sky/meadow ASCII characters
  readonly asciiAlpha: number;
}

export const WORLD_THEME_PALETTES: Readonly<Record<TimeOfDayTheme, WorldThemePalette>> = {
  morning: {
    zenith: [58, 134, 218],
    skyline: [252, 196, 160],
    haze: [255, 228, 194],
    cloudDark: [92, 108, 148],
    cloudLit: [255, 244, 224],
    celestialCore: [255, 252, 232],
    celestialHalo: [255, 214, 146],
    celestialX: 0.16,
    celestialY: 0.30,
    celestialScale: 1.18,
    treeFar: [28, 56, 72],
    treeNear: [14, 34, 48],
    groundDark: [18, 52, 82],
    groundLight: [48, 114, 152],
    gustLight: [242, 188, 148],
    bladeDark: [16, 46, 74],
    bladeMid: [64, 132, 168],
    bladeLight: [236, 196, 156],
    stalkColor: [44, 114, 146],
    flowerMul: [1.05, 1.01, 0.95],
    flowerLift: [10, 6, 4],
    sparkColor: [255, 238, 184],
    starStrength: 0,
    shootingStarStrength: 0,
    bloomStrength: 0.38,
    cloudDimRange: 0.24,
    asciiBrightDarken: 0.28,
    asciiLift: 28,
    asciiAlpha: 0.64,
  },
  afternoon: {
    zenith: [26, 102, 212],
    skyline: [116, 186, 248],
    haze: [198, 230, 252],
    cloudDark: [82, 118, 168],
    cloudLit: [255, 255, 255],
    celestialCore: [255, 254, 240],
    celestialHalo: [255, 240, 180],
    celestialX: 0.50,
    celestialY: 0.13,
    celestialScale: 1.12,
    treeFar: [22, 58, 76],
    treeNear: [12, 34, 48],
    groundDark: [14, 54, 108],
    groundLight: [38, 118, 188],
    gustLight: [152, 218, 250],
    bladeDark: [12, 48, 96],
    bladeMid: [54, 138, 206],
    bladeLight: [176, 228, 252],
    stalkColor: [40, 116, 174],
    flowerMul: [1.06, 1.03, 1.01],
    flowerLift: [8, 8, 6],
    sparkColor: [232, 248, 255],
    starStrength: 0,
    shootingStarStrength: 0,
    bloomStrength: 0.32,
    cloudDimRange: 0.22,
    asciiBrightDarken: 0.3,
    asciiLift: 24,
    asciiAlpha: 0.62,
  },
  evening: {
    zenith: [24, 20, 68],
    skyline: [232, 108, 82],
    haze: [255, 178, 106],
    cloudDark: [44, 28, 68],
    cloudLit: [255, 188, 118],
    celestialCore: [255, 232, 158],
    celestialHalo: [252, 142, 74],
    celestialX: 0.84,
    celestialY: 0.33,
    celestialScale: 1.24,
    treeFar: [24, 22, 46],
    treeNear: [12, 12, 28],
    groundDark: [18, 22, 58],
    groundLight: [68, 52, 104],
    gustLight: [238, 148, 102],
    bladeDark: [16, 18, 50],
    bladeMid: [88, 66, 118],
    bladeLight: [244, 166, 114],
    stalkColor: [72, 56, 108],
    flowerMul: [1.06, 0.93, 0.89],
    flowerLift: [14, 6, 8],
    sparkColor: [255, 202, 112],
    starStrength: 0.48,
    shootingStarStrength: 0.45,
    bloomStrength: 0.48,
    cloudDimRange: 0.28,
    asciiBrightDarken: 0.14,
    asciiLift: 40,
    asciiAlpha: 0.7,
  },
  night: {
    zenith: [8, 16, 54],
    skyline: [44, 86, 186],
    haze: [96, 152, 232],
    cloudDark: [14, 24, 62],
    cloudLit: [195, 224, 255],
    celestialCore: [248, 253, 255],
    celestialHalo: [148, 198, 255],
    celestialX: 0.74,
    celestialY: 0.18,
    celestialScale: 1.05,
    treeFar: [10, 22, 42],
    treeNear: [5, 11, 22],
    groundDark: [8, 20, 44],
    groundLight: [24, 58, 106],
    gustLight: [118, 174, 224],
    bladeDark: [7, 18, 40],
    bladeMid: [42, 92, 152],
    bladeLight: [136, 192, 238],
    stalkColor: [32, 74, 128],
    flowerMul: [0.92, 0.94, 1.02],
    flowerLift: [12, 16, 24],
    sparkColor: [164, 228, 255],
    starStrength: 1.0,
    shootingStarStrength: 1.0,
    bloomStrength: 0.52,
    cloudDimRange: 0.42,
    asciiBrightDarken: 0.04,
    asciiLift: 52,
    asciiAlpha: 0.76,
  },
};

/**
 * Maps a 24-hour local hour (0..23) to its real-life time-of-day theme:
 * - 05:00–11:59 -> morning
 * - 12:00–16:59 -> afternoon
 * - 17:00–19:59 -> evening
 * - 20:00–04:59 -> night
 */
export function getTimeOfDayFromHour(hour: number): TimeOfDayTheme {
  if (!Number.isFinite(hour)) return "night";
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized <= 11) return "morning";
  if (normalized >= 12 && normalized <= 16) return "afternoon";
  if (normalized >= 17 && normalized <= 19) return "evening";
  return "night";
}

export function getCurrentTimeOfDay(now: Date = new Date()): TimeOfDayTheme {
  return getTimeOfDayFromHour(now.getHours());
}

export function parseThemeQueryParam(search: string): TimeOfDayTheme | null {
  if (!search) return null;
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const raw = params.get("theme")?.trim().toLowerCase();
  if (raw === "morning" || raw === "afternoon" || raw === "evening" || raw === "night") {
    return raw;
  }
  return null;
}

/**
 * Cycles preview themes starting from the current live clock period so every click
 * produces an immediate visual change and returns cleanly to "auto" after visiting all 4 periods.
 */
export function nextThemePreference(
  current: ThemePreference,
  liveTheme: TimeOfDayTheme,
): ThemePreference {
  const effective = current === "auto" ? liveTheme : current;
  const idx = TIME_THEME_ORDER.indexOf(effective);
  const next = TIME_THEME_ORDER[(idx + 1) % TIME_THEME_ORDER.length];
  return next === liveTheme ? "auto" : next;
}

export const SKY_THEME_STORAGE_KEY = "overseas.v2.skyTheme";

export function loadSavedThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "auto";
  try {
    const raw = window.localStorage.getItem(SKY_THEME_STORAGE_KEY);
    if (
      raw === "auto" ||
      raw === "morning" ||
      raw === "afternoon" ||
      raw === "evening" ||
      raw === "night"
    ) {
      return raw;
    }
  } catch {
    // Ignore storage restriction errors
  }
  return "auto";
}

export function isTimeOfDayTheme(
  value: string | null | undefined,
): value is TimeOfDayTheme {
  return (
    value === "morning" ||
    value === "afternoon" ||
    value === "evening" ||
    value === "night"
  );
}

export function saveThemePreference(pref: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SKY_THEME_STORAGE_KEY, pref);
  } catch {
    // Ignore storage restriction errors
  }
  try {
    const resolved = resolveActiveTheme(window.location.search);
    document.documentElement.setAttribute("data-time-theme", resolved);
    window.dispatchEvent(
      new CustomEvent("overseas-theme-change", { detail: { theme: resolved, pref } }),
    );
  } catch {
    // Ignore DOM/event errors in non-browser environments
  }
}

export function resolveActiveTheme(search: string, now: Date = new Date()): TimeOfDayTheme {
  const fromQuery = parseThemeQueryParam(search);
  if (fromQuery) return fromQuery;
  const saved = loadSavedThemePreference();
  if (saved !== "auto") return saved;
  return getCurrentTimeOfDay(now);
}

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Client-safe hook that synchronizes the active landing page time-of-day theme
 * (`morning` | `afternoon` | `evening` | `night`) across every route and component.
 */
export function useTimeTheme(): TimeOfDayTheme {
  const [activeTheme, setActiveTheme] = useState<TimeOfDayTheme>("night");

  useIsomorphicLayoutEffect(() => {
    if (typeof window === "undefined") return;

    const syncTheme = () => {
      const resolved = resolveActiveTheme(window.location.search);
      setActiveTheme(resolved);
      if (document.documentElement.getAttribute("data-time-theme") !== resolved) {
        document.documentElement.setAttribute("data-time-theme", resolved);
      }
    };

    syncTheme();

    const observer =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => {
            const attr = document.documentElement.getAttribute("data-time-theme");
            if (isTimeOfDayTheme(attr)) {
              setActiveTheme(attr);
            }
          })
        : null;

    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-time-theme"],
    });

    window.addEventListener("storage", syncTheme);
    window.addEventListener("overseas-theme-change", syncTheme);

    return () => {
      observer?.disconnect();
      window.removeEventListener("storage", syncTheme);
      window.removeEventListener("overseas-theme-change", syncTheme);
    };
  }, []);

  return activeTheme;
}
