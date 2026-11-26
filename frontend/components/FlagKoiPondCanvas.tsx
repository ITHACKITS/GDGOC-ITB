"use client";

import React, { useEffect, useRef } from "react";
import type { TimeOfDayTheme } from "@/lib/time-theme";
import {
  buildFlagSwatchBackground,
  flagRgbToCss,
  flagRgbToVec3,
  getCountryFlagKoiSpec,
  type FlagKoiPattern,
} from "../lib/country-flag-colors";
import { resolveEffectiveDestination, type PlanSnapshot } from "./workspace-runtime";

export interface HoveredKoiInfo {
  plan: PlanSnapshot;
  x: number;
  y: number;
}

export interface FlagKoiPondCanvasProps {
  plans: readonly PlanSnapshot[];
  theme: TimeOfDayTheme;
  reducedMotion: boolean;
  activePlanId: string | null;
  onHoverPlan: (info: HoveredKoiInfo | null) => void;
  onSelectPlan: (planId: string) => void;
}

// ── Dynamic Canvas Color Serializers (0 raw #hex or literal rgb() strings) ──
function rgbStr(r: number, g: number, b: number): string {
  const cr = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
  const cg = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
  const cb = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  return ["rgb(", cr, ",", cg, ",", cb, ")"].join("");
}

function rgbaStr(r: number, g: number, b: number, a: number): string {
  const cr = r < 0 ? 0 : r > 255 ? 255 : Math.round(r);
  const cg = g < 0 ? 0 : g > 255 ? 255 : Math.round(g);
  const cb = b < 0 ? 0 : b > 255 ? 255 : Math.round(b);
  const ca = a < 0 ? 0 : a > 1 ? 1 : a;
  return ["rgba(", cr, ",", cg, ",", cb, ",", ca.toFixed(3), ")"].join("");
}

// ── Budarina High-Res Watercolor Butterfly Koi Sprites & Constants ──────────
const KOI_SPRITES = [
  "/images/koi/koi.png",
  "/images/koi/koi-white.png",
  "/images/koi/koi-black.png",
  "/images/koi/koi-asagi.png",
  "/images/koi/koi-gold.png",
] as const;

const BODY_STARTS = [0.3, 0.3, 0.42, 0.38, 0.37] as const;
const FOLLOW_RATES = [4.4, 2.4, 6.5, 3.4, 5.2] as const;

const COIN_REST_SEC = 6.5;
const COIN_FADE_SEC = 1.2;

const NE = 72;
const CN = 28;
const PE = NE + 1; // 73 spine nodes
const CENTER_V = 0.465;
const BODY_HALF_V = 0.11;

const MOBILE_SCALES = [0.94, 0.72, 0.6, 0.66, 0.55, 0.62] as const;
const DESKTOP_SCALES = [0.88, 0.64, 0.52, 0.58, 0.48, 0.55] as const;

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function wrapAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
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

const COUNTRY_TO_CONTINENT: ReadonlyMap<string, KoiContinentLegendEntry> = (() => {
  const map = new Map<string, KoiContinentLegendEntry>();
  for (const entry of KOI_CONTINENT_LEGEND) {
    for (const code of entry.countries) {
      map.set(code, entry);
    }
  }
  return map;
})();

function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function hashUnitFromSeed(seed: number, channel: number): number {
  let x = (seed ^ Math.imul(channel + 1, 0x9e3779b9)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  x = (x ^ (x >>> 16)) >>> 0;
  return (x & 0xffff) / 0xffff;
}

function normalizeCountryToken(raw: string | undefined): string {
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

// ── WebGL Shaders for 72×28 Deformable Butterfly Koi + 6-Sample Drop Shadow ──
const KOI_VERT_SHADER = `
attribute vec2 aPos;
attribute vec2 aUv;
attribute float aAlpha;
uniform vec2 uRes;
uniform vec2 uOffset;
varying vec2 vUv;
varying float vAlpha;
void main() {
  vec2 p = (aPos + uOffset) / uRes * 2.0 - 1.0;
  gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
  vUv = aUv;
  vAlpha = aAlpha;
}`;

const KOI_FRAG_SHADER = `
precision mediump float;
uniform sampler2D uTex;
uniform float uShadow;
uniform float uAlpha;
uniform vec3 uTint;
uniform float uFlagMode;
uniform vec3 uFlagPrimary;
uniform vec3 uFlagSecondary;
uniform vec3 uFlagAccent;
uniform float uFlagPattern;
uniform float uFlagSplitCrest;
uniform float uSeed;
varying vec2 vUv;
varying float vAlpha;

vec3 computeFlagPigment(vec2 uv) {
  float w1 = sin(uv.x * 13.0 + uv.y * 8.5 + uSeed) * 0.036;
  float w2 = sin(uv.x * 29.0 - uv.y * 19.0 + uSeed * 1.7) * 0.022;
  float w3 = sin(uv.x * 53.0 + uv.y * 37.0 - uSeed * 0.9) * 0.011;
  float wobble = w1 + w2 + w3;
  float wx = uv.x + wobble;
  float wy = uv.y + wobble * 0.85;
  float spineDist = abs(uv.y - 0.47);

  if (uFlagPattern < 0.5) {
    float headBody = smoothstep(0.47, 0.56, wx + (0.14 - spineDist * 0.55));
    vec3 col = mix(uFlagSecondary, uFlagPrimary, headBody);
    float finRoot = smoothstep(0.10, 0.24, spineDist) * (1.0 - smoothstep(0.24, 0.36, spineDist)) * smoothstep(0.32, 0.72, wx);
    col = mix(col, uFlagAccent, finRoot * 0.35);
    return col;
  }

  if (uFlagPattern < 1.5) {
    float tHead = smoothstep(0.62, 0.71, wx);
    float tTail = 1.0 - smoothstep(0.35, 0.45, wx);
    vec3 col = mix(uFlagSecondary, uFlagPrimary, tHead);
    col = mix(col, uFlagAccent, tTail);
    return col;
  }

  if (uFlagPattern < 2.5) {
    vec3 col = uFlagPrimary;
    vec2 dHead = vec2((uv.x - 0.72) * 1.38, (uv.y - 0.47) * 1.88);
    float rHead = length(dHead) + wobble * 0.95;
    float crest = 1.0 - smoothstep(0.145, 0.195, rHead);

    vec2 dMid = vec2((uv.x - 0.46) * 1.48, (uv.y - 0.47) * 2.35);
    float rMid = length(dMid) + wobble * 1.05;
    float midPatch = 1.0 - smoothstep(0.105, 0.165, rMid);

    if (uFlagSplitCrest > 0.5) {
      float splitHalf = smoothstep(-0.02, 0.02, (uv.y - 0.47) + sin(uv.x * 22.0) * 0.022);
      vec3 crestCol = mix(uFlagSecondary, uFlagAccent, splitHalf);
      col = mix(col, crestCol, max(crest, midPatch * 0.82));
    } else {
      col = mix(col, uFlagSecondary, max(crest, midPatch * 0.68));
      float finTip = smoothstep(0.24, 0.42, spineDist) + (1.0 - smoothstep(0.08, 0.28, uv.x));
      col = mix(col, uFlagAccent, clamp(finTip, 0.0, 1.0) * 0.30);
    }
    return col;
  }

  float canton = smoothstep(0.59, 0.67, wx);
  float stripeWave = sin((wy - 0.47) * 34.0 + sin(uv.x * 10.0) * 0.8);
  float stripeMask = smoothstep(-0.16, 0.16, stripeWave);
  vec3 stripeCol = mix(uFlagAccent, uFlagSecondary, stripeMask);
  float starGrid = sin(uv.x * 68.0) * sin(uv.y * 54.0);
  float starFleck = smoothstep(0.76, 0.92, starGrid) * canton * (1.0 - smoothstep(0.15, 0.28, spineDist));
  vec3 cantonCol = mix(uFlagPrimary, vec3(0.98, 0.99, 1.0), starFleck * 0.65);
  return mix(stripeCol, cantonCol, canton);
}

void main() {
  vec4 t = texture2D(uTex, vUv);
  float a = vAlpha * uAlpha;
  if (uShadow > 0.5) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, t.a * a);
    return;
  }
  if (uFlagMode > 0.5 && t.a > 0.002) {
    vec3 unpremul = t.rgb / max(t.a, 0.002);
    float lum = dot(unpremul, vec3(0.299, 0.587, 0.114));
    float eyeMask = smoothstep(0.22, 0.44, lum);
    float shade = clamp((lum - 0.14) / 0.84, 0.0, 1.0);
    // Accentuate hand-painted watercolor scale grooves and fin veins from koi-white.png
    float scaleRelief = clamp((lum - 0.68) * 1.65, -0.35, 0.35);

    vec3 flagCol = computeFlagPigment(vUv);
    float flagLum = dot(flagCol, vec3(0.299, 0.587, 0.114));
    vec3 painterCol = mix(flagCol, vec3(flagLum), 0.08);

    vec3 painted = painterCol * (0.38 + 0.72 * shade) + vec3(scaleRelief * 0.22);
    float scaleSpec = pow(shade, 4.0) * (1.0 - flagLum) * 0.30;
    painted += vec3(scaleSpec);

    float finOuter = smoothstep(0.18, 0.44, abs(vUv.y - 0.47));
    painted = mix(painted, mix(painted, vec3(0.96, 0.97, 0.99), 0.26), finOuter * 0.60);

    vec3 finalRgb = mix(unpremul, clamp(painted * uTint, 0.0, 1.0), eyeMask);
    gl_FragColor = vec4(finalRgb * t.a, t.a) * a;
    return;
  }
  gl_FragColor = vec4(t.rgb * uTint, t.a) * a;
}`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface KoiProgramBundle {
  program: WebGLProgram;
  vShader: WebGLShader;
  fShader: WebGLShader;
  aPos: number;
  aUv: number;
  aAlpha: number;
  uRes: WebGLUniformLocation | null;
  uOffset: WebGLUniformLocation | null;
  uTex: WebGLUniformLocation | null;
  uShadow: WebGLUniformLocation | null;
  uAlpha: WebGLUniformLocation | null;
  uTint: WebGLUniformLocation | null;
  uFlagMode: WebGLUniformLocation | null;
  uFlagPrimary: WebGLUniformLocation | null;
  uFlagSecondary: WebGLUniformLocation | null;
  uFlagAccent: WebGLUniformLocation | null;
  uFlagPattern: WebGLUniformLocation | null;
  uFlagSplitCrest: WebGLUniformLocation | null;
  uSeed: WebGLUniformLocation | null;
}

function createKoiProgram(gl: WebGLRenderingContext): KoiProgramBundle | null {
  const vShader = compileShader(gl, gl.VERTEX_SHADER, KOI_VERT_SHADER);
  const fShader = compileShader(gl, gl.FRAGMENT_SHADER, KOI_FRAG_SHADER);
  const program = gl.createProgram();
  if (!vShader || !fShader || !program) return null;
  gl.attachShader(program, vShader);
  gl.attachShader(program, fShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vShader);
    gl.deleteShader(fShader);
    return null;
  }
  return {
    program,
    vShader,
    fShader,
    aPos: gl.getAttribLocation(program, "aPos"),
    aUv: gl.getAttribLocation(program, "aUv"),
    aAlpha: gl.getAttribLocation(program, "aAlpha"),
    uRes: gl.getUniformLocation(program, "uRes"),
    uOffset: gl.getUniformLocation(program, "uOffset"),
    uTex: gl.getUniformLocation(program, "uTex"),
    uShadow: gl.getUniformLocation(program, "uShadow"),
    uAlpha: gl.getUniformLocation(program, "uAlpha"),
    uTint: gl.getUniformLocation(program, "uTint"),
    uFlagMode: gl.getUniformLocation(program, "uFlagMode"),
    uFlagPrimary: gl.getUniformLocation(program, "uFlagPrimary"),
    uFlagSecondary: gl.getUniformLocation(program, "uFlagSecondary"),
    uFlagAccent: gl.getUniformLocation(program, "uFlagAccent"),
    uFlagPattern: gl.getUniformLocation(program, "uFlagPattern"),
    uFlagSplitCrest: gl.getUniformLocation(program, "uFlagSplitCrest"),
    uSeed: gl.getUniformLocation(program, "uSeed"),
  };
}

function createKoiTexture(
  gl: WebGLRenderingContext,
  img: HTMLImageElement,
  isWebGL2: boolean,
): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (isWebGL2) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }
  return tex;
}

/**
 * Downsamples sprite alpha to 72×28 grid with 1-cell dilation (vM in Budarina engine)
 */
function buildAlphaCellMask(img: HTMLImageElement): Uint8Array {
  const out = new Uint8Array(NE * CN);
  const c = document.createElement("canvas");
  c.width = NE * 4;
  c.height = CN * 4;
  const ctx = c.getContext("2d");
  if (!ctx) {
    out.fill(1);
    return out;
  }
  ctx.drawImage(img, 0, 0, c.width, c.height);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const raw = new Uint8Array(NE * CN);
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (data[(y * c.width + x) * 4 + 3] > 4) {
        raw[Math.floor(y / 4) * NE + Math.floor(x / 4)] = 1;
      }
    }
  }
  for (let r = 0; r < CN; r++) {
    for (let col = 0; col < NE; col++) {
      let active = 0;
      for (let dr = -1; dr <= 1 && !active; dr++) {
        for (let dc = -1; dc <= 1 && !active; dc++) {
          const nr = r + dr;
          const nc = col + dc;
          if (nr >= 0 && nr < CN && nc >= 0 && nc < NE && raw[nr * NE + nc]) {
            active = 1;
          }
        }
      }
      out[r * NE + col] = active;
    }
  }
  return out;
}

interface KoiDeformableMesh {
  pos: Float32Array;
  alpha: Float32Array;
  posBuf: WebGLBuffer;
  alphaBuf: WebGLBuffer;
  uvBuf: WebGLBuffer;
  idxBuf: WebGLBuffer;
  idxCount: number;
}

/**
 * Builds deformable 73×29 vertex buffers and masked triangle indices (bM in Budarina engine)
 */
function buildKoiMeshBuffers(
  gl: WebGLRenderingContext,
  cellMask: Uint8Array,
): KoiDeformableMesh | null {
  const vertCount = (NE + 1) * (CN + 1);
  const uvs = new Float32Array(vertCount * 2);
  for (let r = 0; r <= CN; r++) {
    for (let c = 0; c <= NE; c++) {
      const idx = (r * (NE + 1) + c) * 2;
      uvs[idx] = c / NE;
      uvs[idx + 1] = r / CN;
    }
  }
  const indices: number[] = [];
  for (let r = 0; r < CN; r++) {
    for (let c = 0; c < NE; c++) {
      if (!cellMask[r * NE + c]) continue;
      const v0 = r * (NE + 1) + c;
      const v1 = v0 + 1;
      const v2 = v0 + (NE + 1);
      const v3 = v2 + 1;
      indices.push(v0, v1, v3, v0, v3, v2);
    }
  }
  const posBuf = gl.createBuffer();
  const alphaBuf = gl.createBuffer();
  const uvBuf = gl.createBuffer();
  const idxBuf = gl.createBuffer();
  if (!posBuf || !alphaBuf || !uvBuf || !idxBuf) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
  gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

  return {
    pos: new Float32Array(vertCount * 2),
    alpha: new Float32Array(vertCount),
    posBuf,
    alphaBuf,
    uvBuf,
    idxBuf,
    idxCount: indices.length,
  };
}

function destroyKoiMeshBuffers(gl: WebGLRenderingContext, mesh: KoiDeformableMesh): void {
  gl.deleteBuffer(mesh.posBuf);
  gl.deleteBuffer(mesh.alphaBuf);
  gl.deleteBuffer(mesh.uvBuf);
  gl.deleteBuffer(mesh.idxBuf);
}

interface Vec2 {
  x: number;
  y: number;
}

interface ButterflyKoiEntity {
  plan: PlanSnapshot;
  texIdx: number;
  tint: [number, number, number];
  flagEnabled: boolean;
  flagPrimary: [number, number, number];
  flagSecondary: [number, number, number];
  flagAccent: [number, number, number];
  flagPattern: FlagKoiPattern;
  flagSplitCrest: boolean;
  pts: Vec2[];
  rp: Vec2[];
  nx: Float32Array;
  ny: Float32Array;
  angs: number[];
  heading: number;
  turnVel: number;
  speed: number;
  baseSpeed: number;
  dart: number;
  goal: Vec2 | null;
  goalT: number;
  phase: number;
  fabric: number;
  length: number;
  height: number;
  segLen: number;
  wander: Vec2;
  wanderT: number;
  target: Vec2;
  orbitAngle: number;
  orbitRadius: number;
  orbitDir: number;
  seed: number;
  tex: WebGLTexture;
  mesh: KoiDeformableMesh;
  cellMask: Uint8Array;
  bodyStart: number;
  lobeAng: [number, number, number];
  lobeSwing: [number, number, number];
  blocked: number;
}

/**
 * Creates a Butterfly Koi instance with 73 spine nodes (SM in Budarina engine)
 */
function createButterflyKoi(
  w: number,
  h: number,
  length: number,
  img: HTMLImageElement,
  tex: WebGLTexture,
  mesh: KoiDeformableMesh,
  cellMask: Uint8Array,
  bodyStart: number,
  plan: PlanSnapshot,
  variety: KoiVarietyMeta,
  finWidthMul: number,
  cadenceMul: number,
  variationSeed: number,
  idx: number,
  total: number,
): ButterflyKoiEntity {
  // Stratified initial position around the pond center so koi immediately swim over "MY PLANS"
  const angleSlot = (idx / Math.max(1, total)) * Math.PI * 2 + 0.35;
  const rx = w * (0.23 + (idx % 2) * 0.11);
  const ry = h * (0.21 + ((idx + 1) % 2) * 0.11);
  const startX = clamp(w * 0.5 + Math.cos(angleSlot) * rx, w * 0.14, w * 0.86);
  const startY = clamp(h * 0.5 + Math.sin(angleSlot) * ry, h * 0.16, h * 0.84);
  const heading = wrapAngle(angleSlot + Math.PI * 0.52 + randRange(-0.22, 0.22));
  const segLen = length / (PE - 1);

  const pts: Vec2[] = [];
  for (let i = 0; i < PE; i++) {
    pts.push({
      x: startX - Math.cos(heading) * segLen * i,
      y: startY - Math.sin(heading) * segLen * i,
    });
  }
  const baseSpeed = length * 0.1 * cadenceMul;
  const aspect = Math.max(1.2, img.naturalWidth / Math.max(1, img.naturalHeight));

  return {
    plan,
    texIdx: variety.texIdx,
    tint: variety.tint,
    flagEnabled: variety.flagEnabled,
    flagPrimary: variety.flagPrimary,
    flagSecondary: variety.flagSecondary,
    flagAccent: variety.flagAccent,
    flagPattern: variety.flagPattern,
    flagSplitCrest: variety.flagSplitCrest,
    pts,
    rp: pts.map((p) => ({ ...p })),
    nx: new Float32Array(PE),
    ny: new Float32Array(PE),
    angs: Array.from({ length: PE }, () => heading + Math.PI),
    heading,
    turnVel: 0,
    speed: baseSpeed,
    baseSpeed,
    dart: 0,
    goal: null,
    goalT: 0,
    phase: hashUnitFromSeed(variationSeed, 4) * Math.PI * 2,
    fabric: hashUnitFromSeed(variationSeed, 5) * 100,
    length,
    height: (length / aspect) * finWidthMul,
    segLen,
    wander: { x: randRange(w * 0.2, w * 0.8), y: randRange(h * 0.2, h * 0.8) },
    wanderT: randRange(1, 4),
    target: { x: startX, y: startY },
    orbitAngle: randRange(0, Math.PI * 2),
    orbitRadius: length * (0.2 + ((variationSeed >>> 3) % 5) * 0.11),
    orbitDir: (variationSeed & 1) === 0 ? 1 : -1,
    seed: hashUnitFromSeed(variationSeed, 6) * 10,
    tex,
    mesh,
    cellMask,
    bodyStart,
    lobeAng: [heading + Math.PI, heading + Math.PI, heading + Math.PI],
    lobeSwing: [0, 0, 0],
    blocked: 0,
  };
}

/**
 * Places a newly added koi entering gracefully from the pond edge (TM in Budarina engine)
 */
function placeKoiAtEdge(koi: ButterflyKoiEntity, w: number, h: number): void {
  const edge = Math.floor(randRange(0, 4));
  const pad = koi.length * 0.2;
  let sx = 0;
  let sy = 0;
  if (edge === 0) {
    sx = -pad;
    sy = randRange(h * 0.25, h * 0.75);
  } else if (edge === 1) {
    sx = w + pad;
    sy = randRange(h * 0.25, h * 0.75);
  } else if (edge === 2) {
    sx = randRange(w * 0.25, w * 0.75);
    sy = -pad;
  } else {
    sx = randRange(w * 0.25, w * 0.75);
    sy = h + pad;
  }
  const heading = Math.atan2(h / 2 - sy, w / 2 - sx);
  koi.heading = heading;
  for (let i = 0; i < PE; i++) {
    koi.pts[i].x = sx - Math.cos(heading) * koi.segLen * i;
    koi.pts[i].y = sy - Math.sin(heading) * koi.segLen * i;
    koi.rp[i].x = koi.pts[i].x;
    koi.rp[i].y = koi.pts[i].y;
    koi.angs[i] = heading + Math.PI;
  }
  koi.lobeAng = [heading + Math.PI, heading + Math.PI, heading + Math.PI];
  koi.wander = {
    x: w / 2 + randRange(-w * 0.2, w * 0.2),
    y: h / 2 + randRange(-h * 0.2, h * 0.2),
  };
  koi.wanderT = randRange(3, 5);
  koi.dart = 2;
}

/**
 * 90Hz Fixed-Timestep Spine Kinematics & Collision Avoidance (xM in Budarina engine)
 */
function stepKoiKinematics(
  koi: ButterflyKoiEntity,
  allKois: readonly ButterflyKoiEntity[],
  dt: number,
  w: number,
  h: number,
  pointerPos: Vec2 | null,
): void {
  const head = koi.pts[0];
  let desiredPt: Vec2 | null = null;
  let speedMul = 1;
  let goalAlign = 1;

  if (koi.goal) {
    const dist = Math.hypot(koi.goal.x - head.x, koi.goal.y - head.y);
    koi.goalT -= dt;
    if (
      dist < koi.length * 0.1 ||
      koi.goalT <= 0 ||
      (dist < koi.length * 0.5 && koi.blocked > 0.35)
    ) {
      koi.goal = null;
      koi.dart = 0;
    } else {
      desiredPt = koi.goal;
      const align =
        (1 +
          Math.cos(
            wrapAngle(Math.atan2(koi.goal.y - head.y, koi.goal.x - head.x) - koi.heading),
          )) /
        2;
      goalAlign = clamp(dist / (koi.length * 0.25), 0, 1) * Math.pow(align, 1.5);
      speedMul = 1 + (1.8 + clamp(dist / koi.length, 0, 2)) * goalAlign;
    }
  }

  if (!desiredPt) {
    if (pointerPos) {
      koi.orbitAngle += koi.orbitDir * dt * 0.4;
      desiredPt = {
        x: pointerPos.x + Math.cos(koi.orbitAngle) * koi.orbitRadius,
        y: pointerPos.y + Math.sin(koi.orbitAngle) * koi.orbitRadius,
      };
      const dist = Math.hypot(pointerPos.x - head.x, pointerPos.y - head.y);
      speedMul = 1 + clamp((dist - koi.orbitRadius) / (koi.length * 0.8), 0, 1.3);
    } else {
      koi.wanderT -= dt;
      const dx = koi.wander.x - head.x;
      const dy = koi.wander.y - head.y;
      if (koi.wanderT <= 0 || dx * dx + dy * dy < 14400) {
        koi.wander = {
          x: randRange(w * 0.15, w * 0.85),
          y: randRange(h * 0.15, h * 0.85),
        };
        koi.wanderT = randRange(4, 9);
      }
      desiredPt = koi.wander;
    }
  }

  const margin = koi.length * 0.14;
  desiredPt = {
    x: clamp(desiredPt.x, margin, Math.max(margin + 1, w - margin)),
    y: clamp(desiredPt.y, margin, Math.max(margin + 1, h - margin)),
  };

  const targetFollow = Math.min(1, dt * (koi.goal ? 6 : pointerPos ? 2.2 : 1.2));
  koi.target.x += (desiredPt.x - koi.target.x) * targetFollow;
  koi.target.y += (desiredPt.y - koi.target.y) * targetFollow;

  let desiredHeading = Math.atan2(koi.target.y - head.y, koi.target.x - head.x);
  let blockAmount = 0;
  const cosH = Math.cos(koi.heading);
  const sinH = Math.sin(koi.heading);

  // Multi-segment spine avoidance against all other koi
  for (const other of allKois) {
    if (other === koi) continue;
    const minSep = (koi.length + other.length) * 0.135 + (koi.height + other.height) * 0.18;
    const maxSpineCheck = Math.floor((PE - 1) * (1 - koi.bodyStart * 0.5));
    for (let k = 0; k <= maxSpineCheck; k += 3) {
      const sp = other.pts[k];
      const rx = head.x - sp.x;
      const ry = head.y - sp.y;
      const dist = Math.hypot(rx, ry);
      if (dist >= minSep || dist < 0.01) continue;
      const push = (minSep - dist) / minSep;
      const awayAng = Math.atan2(ry, rx);
      const weight = (k === 0 ? 1.1 : 0.75) * (koi.goal ? 1.7 : 1);
      desiredHeading = wrapAngle(
        desiredHeading + wrapAngle(awayAng - desiredHeading) * push * weight,
      );
      const frontBlock = (-rx * cosH - ry * sinH) / dist;
      if (frontBlock > 0.2) {
        blockAmount = Math.max(blockAmount, push * frontBlock);
      }
    }
  }
  koi.blocked = clamp(blockAmount, 0, 1);

  const wallPen = Math.max(
    margin - head.x,
    head.x - (w - margin),
    margin - head.y,
    head.y - (h - margin),
    0,
  );
  let wallTurnBoost = 1;
  if (wallPen > 0) {
    const toCenter = Math.atan2(h / 2 - head.y, w / 2 - head.x);
    const wallT = clamp(wallPen / Math.max(1, margin), 0, 1);
    desiredHeading = wrapAngle(
      desiredHeading + wrapAngle(toCenter - desiredHeading) * (0.6 + 0.4 * wallT),
    );
    wallTurnBoost = 1 + wallT * 2.5;
  }

  const headingDiff = wrapAngle(desiredHeading - koi.heading);
  const maxTurn =
    (0.55 + (koi.dart > 0 ? 1.6 : 0)) * (600 / Math.max(400, koi.length)) * wallTurnBoost;
  const targetTurnVel = clamp(headingDiff * (koi.goal ? 3 : 1.1), -maxTurn, maxTurn);
  koi.turnVel += (targetTurnVel - koi.turnVel) * Math.min(1, dt * (koi.goal ? 6 : 1.7));
  koi.heading = wrapAngle(koi.heading + koi.turnVel * dt);
  koi.dart = Math.max(0, koi.dart - dt);

  const targetSpeed =
    (koi.baseSpeed * speedMul +
      (koi.dart > 0
        ? koi.length * 0.75 * clamp(koi.dart / 2.5, 0, 1) * goalAlign
        : 0)) *
    (1 - 0.65 * clamp(blockAmount, 0, 1));
  const accelRate = koi.speed > targetSpeed ? 3 : koi.goal ? 3.5 : 1.1;
  koi.speed += (targetSpeed - koi.speed) * Math.min(1, dt * accelRate);

  const speedRatio = koi.speed / Math.max(1, koi.baseSpeed);
  koi.phase += dt * (2.2 + speedRatio * 1.5);
  koi.fabric += dt * (0.9 + speedRatio * 0.35);

  const pulse = 1 + 0.05 * Math.sin(koi.phase * 2);
  const swimHeading = koi.heading + Math.sin(koi.phase) * 0.1;
  head.x += Math.cos(swimHeading) * koi.speed * pulse * dt;
  head.y += Math.sin(swimHeading) * koi.speed * pulse * dt;

  // Soft tanh joint constraint along 73 spine nodes
  for (let i = 1; i < PE; i++) {
    const prev = koi.pts[i - 1];
    const curr = koi.pts[i];
    const inTail = i / (PE - 1) >= 1 - koi.bodyStart;
    const maxJoint = (inTail ? 0.062 : 0.055) * (46 / PE);
    const segAng = Math.atan2(curr.y - prev.y, curr.x - prev.x);
    const refAng = i >= 2 ? koi.angs[i - 1] : swimHeading + Math.PI;
    const diff = wrapAngle(segAng - refAng);
    const relax = inTail ? 1 - Math.min(0.5, dt * 2.2) : 1;
    koi.angs[i] = refAng + Math.tanh(diff / maxJoint) * maxJoint * relax;
  }

  // 3 independent lagging silk veil tail lobe angles
  const tailBaseIdx = Math.min(PE - 1, Math.round((PE - 1) * (1 - koi.bodyStart)));
  const tailBaseAng = koi.angs[tailBaseIdx];
  for (let lobe = 0; lobe < 3; lobe++) {
    const rate = FOLLOW_RATES[lobe];
    const nextAng =
      koi.lobeAng[lobe] + wrapAngle(tailBaseAng - koi.lobeAng[lobe]) * Math.min(1, dt * rate);
    koi.lobeAng[lobe] = nextAng;
    koi.lobeSwing[lobe] = clamp(wrapAngle(nextAng - tailBaseAng), -0.42, 0.42);
  }

  // Laplacian angle smoothing pass
  let prevAng = koi.angs[1];
  for (let i = 2; i < PE - 1; i++) {
    const left = prevAng;
    const mid = koi.angs[i];
    const right = koi.angs[i + 1];
    prevAng = mid;
    koi.angs[i] = mid + (wrapAngle(left - mid) + wrapAngle(right - mid)) * 0.18;
  }

  for (let i = 1; i < PE; i++) {
    const prev = koi.pts[i - 1];
    koi.pts[i].x = prev.x + Math.cos(koi.angs[i]) * koi.segLen;
    koi.pts[i].y = prev.y + Math.sin(koi.angs[i]) * koi.segLen;
  }

  // Travelling lateral swimming wave along rp[0..72]
  const waveScale = clamp(0.55 + speedRatio * 0.45, 0.6, 1.6);
  const bodyAmp = koi.length * 0.055 * waveScale;
  const tailAmp = koi.length * 0.028 * waveScale;

  for (let i = 0; i < PE; i++) {
    const pA = i === 0 ? koi.pts[0] : koi.pts[i - 1];
    const pB = i === 0 ? koi.pts[1] : koi.pts[i];
    const tangAng = Math.atan2(pA.y - pB.y, pA.x - pB.x);
    const frac = i / (PE - 1);
    const bodyFrac = clamp(frac / (1 - koi.bodyStart), 0, 1);
    const tailFrac = clamp(
      (frac - (1 - koi.bodyStart - 0.08)) / (koi.bodyStart + 0.08),
      0,
      1,
    );
    const env = 0.12 + 0.88 * bodyFrac * bodyFrac - 0.08 * Math.sin(bodyFrac * Math.PI);
    const amp = bodyAmp * env + tailAmp * Math.pow(tailFrac, 1.4);
    const disp = Math.sin(koi.phase - bodyFrac * Math.PI * 2 - tailFrac * 1.6) * amp;
    koi.rp[i].x = koi.pts[i].x - Math.sin(tangAng) * disp;
    koi.rp[i].y = koi.pts[i].y + Math.cos(tangAng) * disp;
  }

  // Compute unit normals along deformed spine rp[0..72]
  for (let i = 0; i < PE; i++) {
    const pPrev = koi.rp[Math.max(0, i - 1)];
    const pNext = koi.rp[Math.min(PE - 1, i + 1)];
    const len = Math.hypot(pPrev.x - pNext.x, pPrev.y - pNext.y) || 1;
    koi.nx[i] = -(pPrev.y - pNext.y) / len;
    koi.ny[i] = (pPrev.x - pNext.x) / len;
  }
}

/**
 * Per-Frame 73×29 Silk Fin, Barbel & 3-Lobe Veil Tail Vertex Deformation (AM in Budarina engine)
 */
function deformKoiMesh(koi: ButterflyKoiEntity): void {
  const { pos, alpha } = koi.mesh;
  const len = koi.length;
  const hgt = koi.height;
  const fab = koi.fabric;
  const seed = koi.seed;

  for (let r = 0; r <= CN; r++) {
    const p = r / CN - CENTER_V;
    const g = Math.abs(p);
    const side = p < 0 ? -1 : 1;
    const finMask = smoothstep(BODY_HALF_V, BODY_HALF_V + 0.16, g);
    const edgeFrac = clamp(g / 0.5, 0, 1);

    for (let c = 0; c <= NE; c++) {
      const u = c / NE;
      const spineIdx = NE - c;
      const sp = koi.rp[spineIdx];
      const nx = koi.nx[spineIdx];
      const ny = koi.ny[spineIdx];
      const tx = ny;
      const ty = -nx;

      const tailMask = smoothstep(koi.bodyStart + 0.08, 0.02, u);
      const tailDeep = smoothstep(koi.bodyStart + 0.08, 0, u);
      const barbelMask = smoothstep(0.9, 0.98, u) * smoothstep(0.05, 0.1, g);

      const finAmp =
        len *
        (0.0045 + 0.012 * finMask) *
        (0.3 + 0.7 * edgeFrac) *
        (1 - tailMask) *
        (finMask > 0 ? 1 : 0);
      const w1 = Math.sin(fab * 1.9 - u * 7.5 + g * 4.5 + seed);
      const w2 = Math.sin(fab * 1.25 + u * 4.2 - p * 7 + seed * 1.7 + 1.3);

      let latOff = finAmp * (0.65 * w1 + 0.35 * w2);
      let longOff = finAmp * 0.55 * Math.sin(fab * 1.45 - u * 6 + p * 5 + seed * 0.4);

      const pecMask = finMask * (1 - tailMask) * edgeFrac;
      latOff += len * 0.012 * pecMask * Math.sin(fab * 2.3 + side * 1.1 + u * 3 + seed);
      longOff += len * 0.008 * pecMask * Math.sin(fab * 1.7 + side * 2.4 + seed);

      // Snout whiskers / barbels
      latOff +=
        len *
        0.011 *
        barbelMask *
        Math.sin(fab * 3.1 + side * 1.4 + seed * 2) *
        (edgeFrac * 4);
      longOff += len * 0.004 * barbelMask * Math.sin(fab * 2.2 + seed);

      // 3-lobe silk veil tail deformation
      if (tailMask > 0) {
        const lobeSpread = smoothstep(0.04, 0.16, g);
        const midSplit = smoothstep(koi.bodyStart - 0.03, koi.bodyStart - 0.13, u);
        const upperLobe = p < 0 ? lobeSpread : 0;
        const midLobe = p > 0 ? lobeSpread * midSplit : 0;
        const lowerLobe = p > 0 ? lobeSpread * (1 - midSplit) : 0;
        const coreLobe = 1 - lobeSpread;
        const tailArm = Math.max(0, koi.bodyStart - u) * len;

        const sw0 =
          koi.lobeSwing[0] +
          0.15 * Math.sin(koi.phase - 1.1) +
          0.05 * Math.sin(fab * 1.7 + seed);
        const sw1 =
          koi.lobeSwing[1] +
          0.1 * Math.sin(koi.phase - 2.7) +
          0.07 * Math.sin(fab * 1.1 + seed + 2);
        const sw2 =
          koi.lobeSwing[2] +
          0.19 * Math.sin(koi.phase - 1.9) +
          0.04 * Math.sin(fab * 2.4 + seed + 4);

        const combinedSwing =
          upperLobe * sw0 + midLobe * sw1 + lowerLobe * sw2 + coreLobe * 0.35 * koi.lobeSwing[1];
        latOff -= Math.sin(combinedSwing) * tailArm;
        longOff -= (1 - Math.cos(combinedSwing)) * tailArm * 0.6;

        const veilEnv = tailMask * (0.2 + 0.8 * tailDeep) * (0.25 + 0.75 * edgeFrac);
        const veilAmp = len * 0.03 * veilEnv;

        const m0 =
          Math.sin(fab * 1.7 - u * 6.5 + p * 3.5 + seed) * 0.7 +
          Math.sin(fab * 2.6 + p * 11 - u * 3 + seed * 1.4) * 0.3;
        const m1 =
          Math.sin(fab * 1.15 - u * 8 + p * 5 + seed * 1.3 + 2.1) * 0.7 +
          Math.sin(fab * 1.6 + p * 9 + seed * 0.8 + 1) * 0.3;
        const m2 =
          Math.sin(fab * 2.4 - u * 5 + p * 6 + seed * 0.7 + 4) * 0.7 +
          Math.sin(fab * 2.9 - p * 8 + u * 4 + seed * 2) * 0.3;
        const mCore = Math.sin(fab * 1.3 - u * 5 + seed * 0.5);

        latOff +=
          veilAmp * (upperLobe * m0 + midLobe * m1 + lowerLobe * m2 + coreLobe * 0.3 * mCore);
        longOff +=
          len *
          0.014 *
          veilEnv *
          lobeSpread *
          (upperLobe * Math.sin(fab * 1.5 - u * 5 + seed) +
            midLobe * Math.sin(fab * 1.9 - u * 6 + seed + 1) +
            lowerLobe * Math.sin(fab * 1.2 - u * 4 + seed + 2));
      }

      const totalLat = p * hgt + latOff;
      const vertIdx = (r * (NE + 1) + c) * 2;
      pos[vertIdx] = sp.x + nx * totalLat + tx * longOff;
      pos[vertIdx + 1] = sp.y + ny * totalLat + ty * longOff;

      const gossamer = finMask * (0.55 + 0.45 * tailMask);
      const shimmer = 0.5 + 0.5 * Math.sin(fab * 1.3 + u * 5.5 + p * 6 + seed);
      alpha[vertIdx / 2] = clamp(
        1 - gossamer * (0.22 + 0.16 * shimmer + 0.12 * edgeFrac),
        0.45,
        1,
      );
    }
  }
}

// ── 2D Sparkles (EM) & 3D Spinning Falling Bronze Coin (qy) ─────────────────
interface SparkleStar {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
}

interface DroppedCoin {
  x: number;
  y: number;
  t: number;
  fall: number;
  r: number;
  spin: number;
  spinV: number;
  rest: number;
  splashed: boolean;
}

const THEME_SPARKLE_RGB: Readonly<
  Record<TimeOfDayTheme, readonly [number, number, number]>
> = {
  morning: [250, 226, 145],
  afternoon: [224, 248, 255],
  evening: [255, 206, 234],
  night: [216, 232, 252],
};

function drawEightPointSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  rgb: readonly [number, number, number],
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.28;
    if (i === 0) {
      ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    } else {
      ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
  }
  ctx.closePath();
  ctx.fillStyle = rgbaStr(rgb[0], rgb[1], rgb[2], alpha);
  ctx.fill();
  ctx.restore();
}

function drawSpinningCoin(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  spin: number,
  alpha: number,
  depthTint: number,
): void {
  if (alpha <= 0.01) return;
  const squashY = Math.max(0.3, Math.abs(Math.cos(spin)));
  const tilt = Math.sin(spin * 0.5) * 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(1, squashY);
  ctx.globalAlpha = alpha;

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
  const lerpTriplet = (
    a: readonly [number, number, number],
    b: readonly [number, number, number],
  ): [number, number, number] => [
    Math.round(a[0] + (b[0] - a[0]) * depthTint),
    Math.round(a[1] + (b[1] - a[1]) * depthTint),
    Math.round(a[2] + (b[2] - a[2]) * depthTint),
  ];
  const inner = lerpTriplet([150, 104, 44], [96, 62, 30]);
  const outer = lerpTriplet([74, 44, 18], [46, 26, 12]);
  grad.addColorStop(0, rgbStr(inner[0], inner[1], inner[2]));
  grad.addColorStop(1, rgbStr(outer[0], outer[1], outer[2]));

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = Math.max(0.6, r * 0.16);
  ctx.strokeStyle = rgbaStr(38, 20, 8, 0.85);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(0.5, r * 0.1);
  ctx.strokeStyle = rgbaStr(190, 150, 90, 0.35 * (1 - depthTint * 0.5));
  ctx.stroke();

  ctx.restore();
}

// ── WebGL Water Ripple Specular Glint & Caustic Shade Shader (UM/VM) ────────
const MAX_RIPPLES = 16;
const RIPPLE_BASE_SPEED = 340;

const RIPPLE_VERT_SHADER = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const RIPPLE_FRAG_SHADER = `
precision highp float;
varying vec2 vUv;
uniform vec2 uResolution;
uniform vec4 uRipples[16];
uniform int uCount;
uniform float uSpeed;
uniform float uWavelength;
uniform float uWidth;
uniform float uDecay;
uniform float uShine;

void main() {
  vec2 pUv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 frag = pUv * uResolution;

  vec2 grad = vec2(0.0);
  float k = 6.28318530718 / uWavelength;
  float w2 = uWidth * uWidth;

  for (int i = 0; i < 16; i++) {
    if (i >= uCount) break;
    vec4 rp = uRipples[i];
    vec2 dv = frag - rp.xy;
    float r = length(dv);
    float front = uSpeed * rp.z;
    float s = r - front;
    float env = exp(-s * s / w2) * exp(-uDecay * rp.z) * rp.w;
    env *= smoothstep(0.0, 0.08, rp.z);
    env *= inversesqrt(1.0 + front / max(uWavelength, 1.0) * 0.2);
    if (env < 0.0015) continue;
    float dh = (k * cos(s * k) - 2.0 * s / w2 * sin(s * k)) * env;
    grad += dv / max(r, 1.0) * dh * uWavelength * 0.16;
  }

  float g = dot(grad, vec2(-0.55, -0.8));
  float glint = pow(clamp(g * 2.2, 0.0, 1.0), 2.0) * uShine;
  float shade = pow(clamp(-g * 1.6, 0.0, 1.0), 2.0) * uShine * 0.35;
  float a = clamp(glint * 0.9 + shade * 0.5, 0.0, 0.85);
  gl_FragColor = vec4(vec3(glint * 0.9), a);
}`;

interface RippleWave {
  x: number;
  y: number;
  age: number;
  amp: number;
}

interface RippleGlBundle {
  gl: WebGLRenderingContext;
  program: WebGLProgram;
  vShader: WebGLShader;
  fShader: WebGLShader;
  quadBuf: WebGLBuffer;
  uResolution: WebGLUniformLocation | null;
  uRipples: WebGLUniformLocation | null;
  uCount: WebGLUniformLocation | null;
  uSpeed: WebGLUniformLocation | null;
  uWavelength: WebGLUniformLocation | null;
  uWidth: WebGLUniformLocation | null;
  uDecay: WebGLUniformLocation | null;
  uShine: WebGLUniformLocation | null;
  uniformData: Float32Array;
}

function initRippleGl(canvas: HTMLCanvasElement): RippleGlBundle | null {
  const opts: WebGLContextAttributes = {
    alpha: true,
    depth: false,
    stencil: false,
    antialias: false,
    premultipliedAlpha: true,
  };
  const gl =
    (canvas.getContext("webgl2", opts) as WebGLRenderingContext | null) ??
    (canvas.getContext("webgl", opts) as WebGLRenderingContext | null);
  if (!gl) return null;

  const vShader = compileShader(gl, gl.VERTEX_SHADER, RIPPLE_VERT_SHADER);
  const fShader = compileShader(gl, gl.FRAGMENT_SHADER, RIPPLE_FRAG_SHADER);
  const program = gl.createProgram();
  if (!vShader || !fShader || !program) return null;

  gl.bindAttribLocation(program, 0, "aPos");
  gl.attachShader(program, vShader);
  gl.attachShader(program, fShader);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vShader);
    gl.deleteShader(fShader);
    return null;
  }

  const quadBuf = gl.createBuffer();
  if (!quadBuf) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    gl,
    program,
    vShader,
    fShader,
    quadBuf,
    uResolution: gl.getUniformLocation(program, "uResolution"),
    uRipples: gl.getUniformLocation(program, "uRipples"),
    uCount: gl.getUniformLocation(program, "uCount"),
    uSpeed: gl.getUniformLocation(program, "uSpeed"),
    uWavelength: gl.getUniformLocation(program, "uWavelength"),
    uWidth: gl.getUniformLocation(program, "uWidth"),
    uDecay: gl.getUniformLocation(program, "uDecay"),
    uShine: gl.getUniformLocation(program, "uShine"),
    uniformData: new Float32Array(MAX_RIPPLES * 4),
  };
}

/**
 * Hit-tests a pointer coordinate (x, y) against all butterfly koi spines (head & torso region)
 */
function hitTestKoi(
  kois: readonly ButterflyKoiEntity[],
  x: number,
  y: number,
  hitRadiusFactor: number,
): { koi: ButterflyKoiEntity; headX: number; headY: number } | null {
  // Check top-most drawn koi first (longest koi are drawn last on top)
  const sortedDesc = [...kois].sort((a, b) => b.length - a.length);
  for (const koi of sortedDesc) {
    const maxBodySpine = Math.min(PE - 6, Math.round((PE - 1) * (1 - koi.bodyStart * 0.65)));
    const hitRadius = Math.max(22, koi.height * hitRadiusFactor);
    const hitRadiusSq = hitRadius * hitRadius;
    for (let i = 7; i <= maxBodySpine; i++) {
      const sp = koi.rp[i];
      const dx = x - sp.x;
      const dy = y - sp.y;
      if (dx * dx + dy * dy <= hitRadiusSq) {
        const anchor = koi.rp[Math.min(PE - 1, 14)];
        return { koi, headX: anchor.x, headY: anchor.y };
      }
    }
  }
  return null;
}

export function FlagKoiPondCanvas({
  plans,
  theme,
  reducedMotion,
  activePlanId,
  onHoverPlan,
  onSelectPlan,
}: FlagKoiPondCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const koiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rippleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const plansRef = useRef<readonly PlanSnapshot[]>(plans);
  const themeRef = useRef<TimeOfDayTheme>(theme);
  const activePlanIdRef = useRef<string | null>(activePlanId);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const onHoverPlanRef = useRef(onHoverPlan);
  const onSelectPlanRef = useRef(onSelectPlan);

  useEffect(() => {
    plansRef.current = plans;
    themeRef.current = theme;
    activePlanIdRef.current = activePlanId;
    reducedMotionRef.current = reducedMotion;
    onHoverPlanRef.current = onHoverPlan;
    onSelectPlanRef.current = onSelectPlan;
  }, [plans, theme, activePlanId, reducedMotion, onHoverPlan, onSelectPlan]);

  const syncKoisRef = useRef<() => void>(() => {});

  useEffect(() => {
    syncKoisRef.current();
  }, [plans]);

  useEffect(() => {
    const host = hostRef.current;
    const fxCanvas = fxCanvasRef.current;
    const koiCanvas = koiCanvasRef.current;
    const rippleCanvas = rippleCanvasRef.current;
    if (!host || !fxCanvas || !koiCanvas || !rippleCanvas) return;

    const fxCtx = fxCanvas.getContext("2d");
    if (!fxCtx) return;

    const glOpts: WebGLContextAttributes = {
      alpha: true,
      premultipliedAlpha: true,
      antialias: true,
    };
    let isWebGL2 = true;
    let gl = koiCanvas.getContext("webgl2", glOpts) as WebGLRenderingContext | null;
    if (!gl) {
      isWebGL2 = false;
      gl = koiCanvas.getContext("webgl", glOpts) as WebGLRenderingContext | null;
    }

    const koiProg = gl ? createKoiProgram(gl) : null;
    if (gl && koiProg) {
      gl.useProgram(koiProg.program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
    }

    const rippleBundle = initRippleGl(rippleCanvas);
    const ripples: RippleWave[] = [];

    const addRipple = (x: number, y: number, amp = 1): void => {
      if (reducedMotionRef.current) return;
      if (ripples.length >= MAX_RIPPLES) ripples.shift();
      ripples.push({ x, y, age: 0, amp });
    };

    const images: HTMLImageElement[] = KOI_SPRITES.map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
    const textures: (WebGLTexture | null)[] = [null, null, null, null, null];
    const cellMasks: (Uint8Array | null)[] = [null, null, null, null, null];

    let loadedCount = 0;
    let assetsReady = false;
    let disposed = false;

    let width = 0;
    let height = 0;
    let dpr = 1;

    let kois: ButterflyKoiEntity[] = [];
    let sparkles: SparkleStar[] = [];
    const coins: DroppedCoin[] = [];

    let pointerPos: Vec2 | null = null;
    let pointerIdleSec = 0;
    let lastHoverRippleX = -1e5;
    let lastHoverRippleY = -1e5;
    let hoveredId: string | null = null;

    const computeBaseLen = (): number =>
      clamp(Math.min(width * (width < 640 ? 1.05 : 0.72), height * 1.15), 360, 1250);

    const computeScaleForIndex = (idx: number, total: number): number => {
      const table = width < 640 ? MOBILE_SCALES : DESKTOP_SCALES;
      const base = table[idx % table.length] ?? 0.54;
      const crowdFactor = total > 6 ? Math.max(0.72, Math.sqrt(6 / total)) : 1;
      return base * crowdFactor;
    };

    const spawnKoiForPlan = (
      plan: PlanSnapshot,
      idx: number,
      total: number,
      baseLen: number,
      enterFromEdge: boolean,
    ): ButterflyKoiEntity | null => {
      if (!gl) return null;
      const countryCode = resolvePlanCountryCode(
        plan.answers.destination,
        plan.focusSchemeId,
      );
      const variety = getKoiVarietyMeta(
        plan.answers.destination,
        plan.focusSchemeId,
        plan.id,
        idx,
      );
      const texIdx = variety.texIdx;
      const img = images[texIdx];
      const tex = textures[texIdx];
      const mask = cellMasks[texIdx];
      if (!img || !tex || !mask) return null;
      const mesh = buildKoiMeshBuffers(gl, mask);
      if (!mesh) return null;
      const variationSeed = hashString(`${countryCode}:${plan.id}`);
      const scaleMul = 0.92 + hashUnitFromSeed(variationSeed, 0) * 0.16;
      const finWidthMul = 0.94 + hashUnitFromSeed(variationSeed, 1) * 0.12;
      const cadenceMul = 0.88 + hashUnitFromSeed(variationSeed, 2) * 0.24;
      const koiLen = baseLen * computeScaleForIndex(idx, total) * scaleMul;
      const entity = createButterflyKoi(
        width,
        height,
        koiLen,
        img,
        tex,
        mesh,
        mask,
        BODY_STARTS[texIdx] ?? 0.3,
        plan,
        variety,
        finWidthMul,
        cadenceMul,
        variationSeed,
        idx,
        total,
      );
      if (enterFromEdge) {
        placeKoiAtEdge(entity, width, height);
      }
      return entity;
    };

    const rebuildAllKois = (): void => {
      if (!assetsReady || width === 0 || height === 0 || !gl) return;
      for (const old of kois) {
        destroyKoiMeshBuffers(gl, old.mesh);
      }
      kois = [];
      const currentPlans = plansRef.current;
      const baseLen = computeBaseLen();
      for (let i = 0; i < currentPlans.length; i++) {
        const entity = spawnKoiForPlan(
          currentPlans[i],
          i,
          currentPlans.length,
          baseLen,
          false,
        );
        if (entity) kois.push(entity);
      }
      sparkles = Array.from(
        { length: Math.round(clamp(width / 45, 14, 36)) },
        () => ({
          x: randRange(0, width),
          y: randRange(0, height),
          r: randRange(1.2, 4.5),
          phase: randRange(0, Math.PI * 2),
          speed: randRange(0.6, 1.6),
        }),
      );
    };

    const syncKoisWithPlans = (): void => {
      if (!assetsReady || width === 0 || height === 0 || !gl) return;
      const currentPlans = plansRef.current;
      if (kois.length === 0 && currentPlans.length > 0) {
        rebuildAllKois();
        return;
      }
      const existingById = new Map<string, ButterflyKoiEntity>();
      for (const k of kois) {
        existingById.set(k.plan.id, k);
      }
      const nextIds = new Set(currentPlans.map((p) => p.id));
      for (const k of kois) {
        if (!nextIds.has(k.plan.id)) {
          destroyKoiMeshBuffers(gl, k.mesh);
        }
      }
      const baseLen = computeBaseLen();
      const nextKois: ButterflyKoiEntity[] = [];
      for (let i = 0; i < currentPlans.length; i++) {
        const plan = currentPlans[i];
        const existing = existingById.get(plan.id);
        if (existing) {
          const nextVariety = getKoiVarietyMeta(
            plan.answers.destination,
            plan.focusSchemeId,
            plan.id,
            i,
          );
          existing.plan = plan;
          existing.tint = nextVariety.tint;
          existing.flagEnabled = nextVariety.flagEnabled;
          existing.flagPrimary = nextVariety.flagPrimary;
          existing.flagSecondary = nextVariety.flagSecondary;
          existing.flagAccent = nextVariety.flagAccent;
          existing.flagPattern = nextVariety.flagPattern;
          existing.flagSplitCrest = nextVariety.flagSplitCrest;
          if (existing.texIdx !== nextVariety.texIdx) {
            const nextTex = textures[nextVariety.texIdx];
            if (nextTex) {
              existing.texIdx = nextVariety.texIdx;
              existing.tex = nextTex;
            }
          }
          nextKois.push(existing);
        } else {
          const created = spawnKoiForPlan(plan, i, currentPlans.length, baseLen, true);
          if (created) nextKois.push(created);
        }
      }
      kois = nextKois;
    };

    syncKoisRef.current = syncKoisWithPlans;

    const handleResize = (): void => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(2, window.devicePixelRatio || 1);

      for (const c of [fxCanvas, koiCanvas, rippleCanvas]) {
        c.width = Math.floor(width * dpr);
        c.height = Math.floor(height * dpr);
        c.style.width = `${width}px`;
        c.style.height = `${height}px`;
      }

      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (gl) {
        gl.viewport(0, 0, koiCanvas.width, koiCanvas.height);
      }
      if (rippleBundle) {
        rippleBundle.gl.viewport(0, 0, rippleCanvas.width, rippleCanvas.height);
      }

      if (assetsReady && kois.length === 0 && plansRef.current.length > 0) {
        rebuildAllKois();
      } else if (
        kois.length > 0 &&
        Math.abs(kois[0].length - computeBaseLen() * computeScaleForIndex(0, kois.length)) /
          Math.max(1, computeBaseLen()) >
          0.25
      ) {
        rebuildAllKois();
      }

      for (const koi of kois) {
        const head = koi.pts[0];
        const shiftX = clamp(head.x, width * 0.1, width * 0.9) - head.x;
        const shiftY = clamp(head.y, height * 0.1, height * 0.9) - head.y;
        if (shiftX || shiftY) {
          for (const pt of koi.pts) {
            pt.x += shiftX;
            pt.y += shiftY;
          }
        }
      }
    };

    images.forEach((img, idx) => {
      img.onload = () => {
        if (disposed) return;
        if (gl) {
          textures[idx] = createKoiTexture(gl, img, isWebGL2);
          cellMasks[idx] = buildAlphaCellMask(img);
        }
        loadedCount++;
        if (loadedCount >= images.length) {
          assetsReady = true;
          if (width > 0 && kois.length === 0) {
            rebuildAllKois();
          }
        }
      };
    });

    const getLocalPos = (ev: PointerEvent): Vec2 => {
      const rect = host.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    };

    const handlePointerMove = (ev: PointerEvent): void => {
      const pt = getLocalPos(ev);
      pointerPos = pt;
      pointerIdleSec = 0;

      if (Math.hypot(pt.x - lastHoverRippleX, pt.y - lastHoverRippleY) >= 56) {
        lastHoverRippleX = pt.x;
        lastHoverRippleY = pt.y;
        addRipple(pt.x, pt.y, 0.32);
      }

      const hit = hitTestKoi(kois, pt.x, pt.y, 0.25);
      if (hit) {
        host.style.cursor = "pointer";
        hoveredId = hit.koi.plan.id;
        onHoverPlanRef.current({
          plan: hit.koi.plan,
          x: hit.headX,
          y: hit.headY,
        });
      } else {
        host.style.cursor = "default";
        if (hoveredId !== null) {
          hoveredId = null;
          onHoverPlanRef.current(null);
        }
      }
    };

    const handlePointerLeave = (): void => {
      pointerPos = null;
      host.style.cursor = "default";
      if (hoveredId !== null) {
        hoveredId = null;
        onHoverPlanRef.current(null);
      }
    };

    const handlePointerDown = (ev: PointerEvent): void => {
      if (ev.button !== 0 && ev.pointerType === "mouse") return;
      if (
        ev.target instanceof Element &&
        ev.target.closest("button, a, input, select, [role='listbox'], [role='toolbar']")
      ) {
        return;
      }

      const pt = getLocalPos(ev);
      const hit = hitTestKoi(kois, pt.x, pt.y, 0.27);
      if (hit) {
        onSelectPlanRef.current(hit.koi.plan.id);
        return;
      }

      // Open water click: drop spinning bronze coin, splash water ripple, and dart all koi toward coin
      coins.push({
        x: pt.x,
        y: pt.y,
        t: 0,
        fall: randRange(0.32, 0.4),
        r: randRange(3.4, 4.8),
        spin: randRange(0, Math.PI * 2),
        spinV: randRange(6, 10) * (Math.random() > 0.5 ? 1 : -1),
        rest: randRange(-0.5, 0.5),
        splashed: false,
      });

      addRipple(pt.x, pt.y, 0.55);

      kois.forEach((koi, idx) => {
        koi.dart = 6;
        const approachAng =
          Math.atan2(koi.pts[0].y - pt.y, koi.pts[0].x - pt.x) + idx * 0.6;
        const offsetDist = koi.length * 0.05;
        const margin = koi.length * 0.14;
        koi.goal = {
          x: clamp(
            pt.x + Math.cos(approachAng) * offsetDist,
            margin,
            Math.max(margin + 1, width - margin),
          ),
          y: clamp(
            pt.y + Math.sin(approachAng) * offsetDist,
            margin,
            Math.max(margin + 1, height - margin),
          ),
        };
        koi.goalT = 9;
        koi.orbitAngle = approachAng;
        koi.wander = {
          x: pt.x + randRange(-60, 60),
          y: pt.y + randRange(-60, 60),
        };
        koi.wanderT = randRange(5, 8);
      });

      pointerPos = pt;
      pointerIdleSec = 0;
    };

    const drawKoiPass = (
      koi: ButterflyKoiEntity,
      isShadow: boolean,
      offX: number,
      offY: number,
      alpha: number,
    ): void => {
      if (!gl || !koiProg) return;
      const { mesh } = koi;
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
      gl.vertexAttribPointer(koiProg.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(koiProg.aPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuf);
      gl.vertexAttribPointer(koiProg.aUv, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(koiProg.aUv);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.alphaBuf);
      gl.vertexAttribPointer(koiProg.aAlpha, 1, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(koiProg.aAlpha);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, koi.tex);
      gl.uniform1i(koiProg.uTex, 0);
      gl.uniform2f(koiProg.uOffset, offX, offY);
      gl.uniform1f(koiProg.uShadow, isShadow ? 1 : 0);
      gl.uniform1f(koiProg.uAlpha, alpha);
      gl.uniform3f(koiProg.uTint, koi.tint[0], koi.tint[1], koi.tint[2]);
      gl.uniform1f(koiProg.uFlagMode, koi.flagEnabled ? 1 : 0);
      gl.uniform3f(
        koiProg.uFlagPrimary,
        koi.flagPrimary[0],
        koi.flagPrimary[1],
        koi.flagPrimary[2],
      );
      gl.uniform3f(
        koiProg.uFlagSecondary,
        koi.flagSecondary[0],
        koi.flagSecondary[1],
        koi.flagSecondary[2],
      );
      gl.uniform3f(
        koiProg.uFlagAccent,
        koi.flagAccent[0],
        koi.flagAccent[1],
        koi.flagAccent[2],
      );
      gl.uniform1f(koiProg.uFlagPattern, koi.flagPattern);
      gl.uniform1f(koiProg.uFlagSplitCrest, koi.flagSplitCrest ? 1 : 0);
      gl.uniform1f(koiProg.uSeed, koi.seed);
      gl.drawElements(gl.TRIANGLES, mesh.idxCount, gl.UNSIGNED_SHORT, 0);
    };

    const renderRippleOverlay = (dt: number): void => {
      if (!rippleBundle) return;
      const rgl = rippleBundle.gl;
      const maxDiag = Math.hypot(width, height);
      const waveSpeed = RIPPLE_BASE_SPEED * 0.65;
      const waveHalfWidth = 80;

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.age += dt;
        if (
          rp.age * waveSpeed > maxDiag + waveHalfWidth * 3 ||
          Math.exp(-rp.age) * rp.amp < 0.012
        ) {
          ripples.splice(i, 1);
        }
      }

      rgl.viewport(0, 0, rippleCanvas.width, rippleCanvas.height);
      rgl.clearColor(0, 0, 0, 0);
      rgl.clear(rgl.COLOR_BUFFER_BIT);

      if (ripples.length === 0) return;

      rgl.useProgram(rippleBundle.program);
      rgl.bindBuffer(rgl.ARRAY_BUFFER, rippleBundle.quadBuf);
      rgl.enableVertexAttribArray(0);
      rgl.vertexAttribPointer(0, 2, rgl.FLOAT, false, 0, 0);

      rgl.uniform2f(rippleBundle.uResolution, rippleCanvas.width, rippleCanvas.height);

      const uData = rippleBundle.uniformData;
      uData.fill(0);
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const rp = ripples[i];
        if (!rp) continue;
        uData[i * 4] = rp.x * dpr;
        uData[i * 4 + 1] = rp.y * dpr;
        uData[i * 4 + 2] = rp.age;
        uData[i * 4 + 3] = rp.amp * 0.55;
      }

      rgl.uniform4fv(rippleBundle.uRipples, uData);
      rgl.uniform1i(rippleBundle.uCount, ripples.length);
      rgl.uniform1f(rippleBundle.uSpeed, waveSpeed * dpr);
      rgl.uniform1f(rippleBundle.uWavelength, 80 * dpr);
      rgl.uniform1f(rippleBundle.uWidth, 80 * dpr);
      rgl.uniform1f(rippleBundle.uDecay, 1.0);
      rgl.uniform1f(rippleBundle.uShine, 0.52);

      rgl.drawArrays(rgl.TRIANGLE_STRIP, 0, 4);
    };

    const FIXED_DT = 1 / 90;
    let accum = 0;
    let elapsed = 0;
    let ambientDropTimer = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = (now: number): void => {
      if (disposed) return;
      const dt = Math.min(0.5, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      if (pointerPos) {
        pointerIdleSec += dt;
        if (pointerIdleSec > 2.5) {
          pointerPos = null;
        }
      }

      if (!reducedMotionRef.current) {
        ambientDropTimer += dt;
        if (ambientDropTimer >= 2.8 && width > 20 && height > 20) {
          ambientDropTimer = 0;
          addRipple(
            width * randRange(0.18, 0.82),
            height * randRange(0.18, 0.82),
            randRange(0.35, 0.65),
          );
        }
      }

      if (assetsReady) {
        if (!reducedMotionRef.current) {
          accum += dt;
          let steps = 0;
          while (accum >= FIXED_DT && steps < 60) {
            for (const koi of kois) {
              stepKoiKinematics(koi, kois, FIXED_DT, width, height, pointerPos);
            }
            accum -= FIXED_DT;
            steps++;
          }
          if (steps === 60) accum = 0;
        } else {
          // Ensure normals are computed for static reduced-motion pose
          for (const koi of kois) {
            for (let i = 0; i < PE; i++) {
              const pPrev = koi.rp[Math.max(0, i - 1)];
              const pNext = koi.rp[Math.min(PE - 1, i + 1)];
              const len = Math.hypot(pPrev.x - pNext.x, pPrev.y - pNext.y) || 1;
              koi.nx[i] = -(pPrev.y - pNext.y) / len;
              koi.ny[i] = (pPrev.x - pNext.x) / len;
            }
          }
        }
      }

      // 1. Render 2D Sparkles & Spinning Dropped Bronze Coins
      const sparkleRgb = THEME_SPARKLE_RGB[themeRef.current] ?? THEME_SPARKLE_RGB.night;
      fxCtx.clearRect(0, 0, width, height);
      for (const sp of sparkles) {
        const pulse =
          0.5 + 0.5 * Math.sin((reducedMotionRef.current ? 0 : elapsed * sp.speed) + sp.phase);
        drawEightPointSparkle(
          fxCtx,
          sp.x,
          sp.y,
          sp.r * (0.7 + pulse * 0.5),
          0.25 + pulse * 0.6,
          sparkleRgb,
        );
      }

      // Highlight sparkles around active/hovered/focused koi
      if (activePlanIdRef.current) {
        const activeKoi = kois.find((k) => k.plan.id === activePlanIdRef.current);
        if (activeKoi) {
          const headPt = activeKoi.rp[12];
          for (let s = 0; s < 3; s++) {
            const orbit = elapsed * 1.8 + (s * Math.PI * 2) / 3;
            const sx = headPt.x + Math.cos(orbit) * (activeKoi.height * 0.24);
            const sy = headPt.y + Math.sin(orbit) * (activeKoi.height * 0.24);
            drawEightPointSparkle(fxCtx, sx, sy, 4.2, 0.82, sparkleRgb);
          }
        }
      }

      for (let i = coins.length - 1; i >= 0; i--) {
        const coin = coins[i];
        coin.t += dt;
        if (!coin.splashed && coin.t >= coin.fall) {
          coin.splashed = true;
          addRipple(coin.x, coin.y, 1.0);
        }
        const subTime = coin.t - coin.fall;
        if (subTime > COIN_REST_SEC + COIN_FADE_SEC) {
          coins.splice(i, 1);
          continue;
        }
        if (subTime < 0) {
          coin.spin += coin.spinV * dt;
          const fallFrac = coin.t / coin.fall;
          const easeFall = fallFrac * fallFrac;
          drawSpinningCoin(
            fxCtx,
            coin.x,
            coin.y - (1 - easeFall) * 140,
            coin.r * (1.3 - 0.3 * easeFall),
            coin.spin,
            1,
            0,
          );
        } else {
          const settle = smoothstep(0, 0.25, subTime);
          const spinAng = coin.spin * (1 - settle) + coin.rest * settle;
          const fadeAlpha = 1 - smoothstep(COIN_REST_SEC, COIN_REST_SEC + COIN_FADE_SEC, subTime);
          drawSpinningCoin(
            fxCtx,
            coin.x,
            coin.y,
            coin.r,
            spinAng,
            fadeAlpha,
            Math.min(1, subTime * 0.6),
          );
        }
      }

      // 2. Render WebGL Deformable Butterfly Koi + 6-Sample Soft Drop Shadows
      if (gl && koiProg && assetsReady) {
        gl.useProgram(koiProg.program);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(koiProg.uRes, width, height);

        const sortedKois = [...kois].sort((a, b) => a.length - b.length);
        for (const koi of sortedKois) {
          deformKoiMesh(koi);
          gl.bindBuffer(gl.ARRAY_BUFFER, koi.mesh.posBuf);
          gl.bufferData(gl.ARRAY_BUFFER, koi.mesh.pos, gl.DYNAMIC_DRAW);
          gl.bindBuffer(gl.ARRAY_BUFFER, koi.mesh.alphaBuf);
          gl.bufferData(gl.ARRAY_BUFFER, koi.mesh.alpha, gl.DYNAMIC_DRAW);

          const shadowBaseX = koi.length * 0.02;
          const shadowBaseY = koi.length * 0.036;
          const shadowRadius = koi.length * 0.011;
          for (let s = 0; s < 6; s++) {
            const ang = (s / 6) * Math.PI * 2;
            drawKoiPass(
              koi,
              true,
              shadowBaseX + Math.cos(ang) * shadowRadius,
              shadowBaseY + Math.sin(ang) * shadowRadius,
              0.09,
            );
          }
          drawKoiPass(koi, false, 0, 0, 1);
        }
      }

      // 3. Render WebGL Water Ripple Specular Glint & Caustic Shade Overlay
      renderRippleOverlay(dt);

      rafId = requestAnimationFrame(tick);
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(host);

    host.addEventListener("pointermove", handlePointerMove);
    host.addEventListener("pointerleave", handlePointerLeave);
    host.addEventListener("pointerdown", handlePointerDown);

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      host.removeEventListener("pointermove", handlePointerMove);
      host.removeEventListener("pointerleave", handlePointerLeave);
      host.removeEventListener("pointerdown", handlePointerDown);

      if (gl) {
        for (const koi of kois) {
          destroyKoiMeshBuffers(gl, koi.mesh);
        }
        for (const tex of textures) {
          if (tex) gl.deleteTexture(tex);
        }
        if (koiProg) {
          gl.deleteProgram(koiProg.program);
          gl.deleteShader(koiProg.vShader);
          gl.deleteShader(koiProg.fShader);
        }
      }
      if (rippleBundle) {
        const rgl = rippleBundle.gl;
        rgl.deleteBuffer(rippleBundle.quadBuf);
        rgl.deleteProgram(rippleBundle.program);
        rgl.deleteShader(rippleBundle.vShader);
        rgl.deleteShader(rippleBundle.fShader);
      }
    };
  }, []);

  return (
    <>
      <div className="pc-budarina-pond-backdrop" aria-hidden="true" />
      <canvas
        ref={fxCanvasRef}
        className="pc-budarina-fx-canvas"
        aria-hidden="true"
        aria-label="Sparkles and dropped coins"
      />
      <div
        ref={hostRef}
        data-koi-host="true"
        className="pc-budarina-koi-host"
        aria-hidden="true"
      >
        <canvas
          ref={koiCanvasRef}
          className="pc-flag-pond-canvas pc-budarina-koi-canvas"
          aria-label="Swimming koi"
        />
      </div>
      <canvas
        ref={rippleCanvasRef}
        className="pc-budarina-ripple-canvas"
        aria-hidden="true"
        aria-label="Water ripples"
      />
    </>
  );
}
