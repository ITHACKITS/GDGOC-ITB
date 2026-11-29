// Koi variety metadata and country resolution for the plans pond. Pure data and functions with no
// WebGL or React, so pages that only need the legend or a plan's koi colours do not load the canvas.
import {
  buildFlagSwatchBackground,
  flagRgbToCss,
  flagRgbToVec3,
  getCountryFlagKoiSpec,
  type FlagKoiPattern,
} from "./country-flag-colors";
import { resolveEffectiveDestination } from "@/components/workspace-static";

// ── Dynamic Canvas Color Serializers (0 raw #hex or literal rgb() strings) ──
export function rgbStr(r: number, g: number, b: number): string {
  const cr = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
  const cg = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
  const cb = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  return ["rgb(", cr, ",", cg, ",", cb, ")"].join("");
}

export function rgbaStr(r: number, g: number, b: number, a: number): string {
  const cr = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
  const cg = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
  const cb = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  const ca = a < 0 ? 0 : a > 1 ? 1 : a;
  return ["rgba(", cr, ",", cg, ",", cb, ",", ca.toFixed(3), ")"].join("");
}

// ── Budarina High-Res Watercolor Butterfly Koi Sprites & Constants ──────────
export const KOI_SPRITES = [
  "/images/koi/koi.webp",
  "/images/koi/koi-white.webp",
  "/images/koi/koi-black.webp",
  "/images/koi/koi-asagi.webp",
  "/images/koi/koi-gold.webp",
] as const;

export const BODY_STARTS = [0.3, 0.3, 0.42, 0.38, 0.37] as const;
export const FOLLOW_RATES = [4.4, 2.4, 6.5, 3.4, 5.2] as const;

export const COIN_REST_SEC = 6.5;
export const COIN_FADE_SEC = 1.2;

export const NE = 72;
export const CN = 28;
export const PE = NE + 1; // 73 spine nodes
export const CENTER_V = 0.465;
export const BODY_HALF_V = 0.11;

export const MOBILE_SCALES = [0.94, 0.72, 0.6, 0.66, 0.55, 0.62] as const;
export const DESKTOP_SCALES = [0.88, 0.64, 0.52, 0.58, 0.48, 0.55] as const;

export function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export type KoiContinentKey =
  | "east_asia"
  | "southeast_asia"
  | "europe"
  | "north_america"
  | "oceania"
  | "middle_east"
  | "global";

export interface KoiVarietyMeta {
  texIdx: number;
  continent: KoiContinentKey;
  continentLabel: { en: string; id: string };
  varietyLabel: { en: string; id: string };
  tint: [number, number, number];
  swatchHex: string;
  countryCode: string;
  flagEnabled: boolean;
  flagPrimary: [number, number, number];
  flagSecondary: [number, number, number];
  flagAccent: [number, number, number];
  flagPattern: FlagKoiPattern;
  flagSplitCrest: boolean;
  flagSwatchCss: string;
}

export interface KoiContinentLegendEntry {
  continent: Exclude<KoiContinentKey, "global">;
  texIdx: number;
  continentLabel: { en: string; id: string };
  varietyLabel: { en: string; id: string };
  baseTint: readonly [number, number, number];
  swatchHex: string;
  countries: readonly string[];
}

export const KOI_CONTINENT_LEGEND: readonly KoiContinentLegendEntry[] = [
  {
    continent: "east_asia",
    texIdx: 0,
    continentLabel: { en: "East Asia", id: "Asia Timur" },
    varietyLabel: { en: "Kohaku", id: "Kohaku Merah-Putih" },
    baseTint: [1.0, 1.0, 1.0],
    swatchHex: "#E83E18",
    countries: ["JP", "KR", "CN", "TW", "HK", "IN"],
  },
  {
    continent: "southeast_asia",
    texIdx: 1,
    continentLabel: { en: "Southeast Asia & Indonesia", id: "Asia Tenggara & Indonesia" },
    varietyLabel: { en: "Pearl Ogon", id: "Ogon Mutiara" },
    baseTint: [1.0, 0.99, 0.96],
    swatchHex: "#F8F8F5",
    countries: ["ID", "SG", "MY", "TH", "VN", "PH", "BN"],
  },
  {
    continent: "europe",
    texIdx: 3,
    continentLabel: { en: "Europe", id: "Eropa" },
    varietyLabel: { en: "Asagi", id: "Asagi Biru-Batu" },
    baseTint: [1.0, 1.0, 1.0],
    swatchHex: "#64B5D6",
    countries: ["GB", "UK", "DE", "NL", "HU", "EU", "FR", "SE", "CH", "IT", "ES", "AT", "BE", "NO", "DK", "FI"],
  },
  {
    continent: "north_america",
    texIdx: 4,
    continentLabel: { en: "North America", id: "Amerika Utara" },
    varietyLabel: { en: "Yamabuki Ogon", id: "Yamabuki Emas" },
    baseTint: [1.0, 1.0, 1.0],
    swatchHex: "#FFD84A",
    countries: ["US", "CA", "MX"],
  },
  {
    continent: "oceania",
    texIdx: 1,
    continentLabel: { en: "Oceania", id: "Oseania" },
    varietyLabel: { en: "Tasman Aqua Ogon", id: "Ogon Biru-Samudra" },
    baseTint: [0.78, 1.04, 1.08],
    swatchHex: "#55B8B1",
    countries: ["AU", "NZ"],
  },
  {
    continent: "middle_east",
    texIdx: 2,
    continentLabel: { en: "Middle East & Türkiye", id: "Timur Tengah & Türkiye" },
    varietyLabel: { en: "Ki-Utsuri", id: "Ki-Utsuri Hitam-Emas" },
    baseTint: [1.05, 0.96, 0.9],
    swatchHex: "#1C2029",
    countries: ["TR", "AE", "SA", "QA", "JO", "EG"],
  },
] as const;

export const COUNTRY_TO_CONTINENT: ReadonlyMap<string, KoiContinentLegendEntry> = (() => {
  const map = new Map<string, KoiContinentLegendEntry>();
  for (const entry of KOI_CONTINENT_LEGEND) {
    for (const code of entry.countries) {
      map.set(code, entry);
    }
  }
  return map;
})();

export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function hashUnitFromSeed(seed: number, channel: number): number {
  let x = (seed ^ Math.imul(channel + 1, 0x9e3779b9)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x & 0xffff) / 0xffff;
}

export function normalizeCountryToken(raw: string | undefined): string {
  const upper = (raw ?? "").trim().toUpperCase();
  if (!upper || upper === "ANY" || upper === "ALL" || upper === "GLOBAL") {
    return "ANY";
  }
  if (upper === "UK") return "GB";
  if (upper === "USA") return "US";
  return upper;
}

/**
 * Resolves a plan's effective country code from its destination or focusSchemeId.
 */
export function resolvePlanCountryCode(
  destination: string | undefined,
  focusSchemeId?: string,
): string {
  const normalized = normalizeCountryToken(destination);
  if (normalized !== "ANY") {
    return normalized;
  }

  if (focusSchemeId) {
    const scheme = focusSchemeId.trim().toLowerCase();
    if (scheme.includes("australia") || scheme.startsWith("aas")) return "AU";
    if (scheme.includes("manaaki")) return "NZ";
    if (scheme.includes("mext") || scheme.includes("monbukagakusho")) return "JP";
    if (scheme.includes("gks") || scheme.includes("kgsp")) return "KR";
    if (scheme.includes("daad")) return "DE";
    if (
      scheme.includes("chevening") ||
      scheme.includes("marshall") ||
      scheme.includes("commonwealth")
    ) {
      return "GB";
    }
    if (scheme.includes("erasmus")) return "EU";
    if (scheme.includes("stipendium")) return "HU";
    if (scheme.includes("fulbright") || scheme.includes("humphrey")) return "US";
    if (scheme.includes("turkiye")) return "TR";
    if (scheme.includes("lpdp")) return "ID";
    if (scheme.includes("stuned") || scheme.includes("orange")) return "NL";
    if (scheme.includes("eiffel")) return "FR";
    if (scheme.includes("singa")) return "SG";

    const fallback = normalizeCountryToken(resolveEffectiveDestination("ANY", focusSchemeId));
    if (fallback !== "ANY") return fallback;
  }

  return "ANY";
}

/**
 * Deterministic Country-Flag Butterfly Koi Mapping:
 * Maps each destination country to its authentic national flag palette and watercolor pattern
 * so every country swims with a visually distinct koi coloration.
 */
export function getKoiVarietyMeta(
  destination: string | undefined,
  focusSchemeId?: string,
  planId?: string,
  index?: number,
): KoiVarietyMeta {
  const countryCode = resolvePlanCountryCode(destination, focusSchemeId);
  const entry = countryCode !== "ANY" ? COUNTRY_TO_CONTINENT.get(countryCode) : undefined;
  const flagSpec = countryCode !== "ANY" ? getCountryFlagKoiSpec(countryCode) : null;

  if (!flagSpec) {
    const fallbackSeed = planId ? hashString(planId) : 0;
    const texIdx =
      index !== undefined
        ? Math.abs(index) % KOI_SPRITES.length
        : fallbackSeed % KOI_SPRITES.length;
    const tint: [number, number, number] = planId
      ? [
          clamp(1 + (hashUnitFromSeed(fallbackSeed, 0) - 0.5) * 0.06, 0.94, 1.06),
          clamp(1 + (hashUnitFromSeed(fallbackSeed, 1) - 0.5) * 0.06, 0.94, 1.06),
          clamp(1 + (hashUnitFromSeed(fallbackSeed, 2) - 0.5) * 0.06, 0.94, 1.06),
        ]
      : [1.0, 1.0, 1.0];
    return {
      texIdx,
      continent: "global",
      continentLabel: { en: "Global", id: "Global" },
      varietyLabel: { en: "Pond Wanderer", id: "Koi Penjelajah" },
      tint,
      swatchHex: "#B4BCC8",
      countryCode: "ANY",
      flagEnabled: false,
      flagPrimary: [0.95, 0.95, 0.95],
      flagSecondary: [0.85, 0.85, 0.85],
      flagAccent: [0.75, 0.75, 0.75],
      flagPattern: 0,
      flagSplitCrest: false,
      flagSwatchCss: rgbStr(180, 188, 200),
    };
  }

  let r = 1.0;
  let g = 1.0;
  let b = 1.0;
  if (planId) {
    const pSeed = hashString(`${countryCode}:${planId}`);
    const brightness = (hashUnitFromSeed(pSeed, 3) - 0.5) * 0.04;
    r = clamp(1.0 + (hashUnitFromSeed(pSeed, 0) - 0.5) * 0.03 + brightness, 0.95, 1.05);
    g = clamp(1.0 + (hashUnitFromSeed(pSeed, 1) - 0.5) * 0.03 + brightness, 0.95, 1.05);
    b = clamp(1.0 + (hashUnitFromSeed(pSeed, 2) - 0.5) * 0.03 + brightness, 0.95, 1.05);
  }

  return {
    // Use the neutral pearl-white watercolor butterfly koi sprite (texIdx = 1) as our
    // high-resolution scale canvas so every country's flag pigment paints purely and vibrantly.
    texIdx: 1,
    continent: entry?.continent ?? "global",
    continentLabel: entry?.continentLabel ?? flagSpec.countryName,
    varietyLabel: flagSpec.varietyName,
    tint: [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3))],
    swatchHex: flagRgbToCss(flagSpec.colors[0]),
    countryCode: flagSpec.code,
    flagEnabled: true,
    flagPrimary: flagRgbToVec3(flagSpec.colors[0]),
    flagSecondary: flagRgbToVec3(flagSpec.colors[1]),
    flagAccent: flagRgbToVec3(flagSpec.colors[2]),
    flagPattern: flagSpec.pattern,
    flagSplitCrest: Boolean(flagSpec.splitCrest),
    flagSwatchCss: buildFlagSwatchBackground(flagSpec),
  };
}

/**
 * Deterministic Country-to-Koi Variety Mapping (1 Saved Plan = 1 Butterfly Koi)
 */
export function getKoiSpriteIndex(destination: string | undefined, index: number): number {
  return getKoiVarietyMeta(destination, undefined, undefined, index).texIdx;
}
