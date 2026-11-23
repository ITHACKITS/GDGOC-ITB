import { describe, expect, it } from "vitest";
import {
  COUNTRY_FLAG_KOI_DATA,
  buildFlagSwatchBackground,
  flagRgbToCss,
  flagRgbToVec3,
  getCountryFlagKoiSpec,
} from "../../frontend/lib/country-flag-colors";
import { COUNTRY_OPTIONS } from "../../frontend/components/workspace-runtime";
import { getKoiVarietyMeta } from "../../frontend/components/FlagKoiPondCanvas";

describe("Country flag koi color dataset & shader mapping", () => {
  it("provides authentic, visually distinct flag palettes for every selectable country in COUNTRY_OPTIONS", () => {
    const signatures = new Set<string>();
    const countryCodes = COUNTRY_OPTIONS.map((c) => c.code).filter((c) => c !== "ANY");

    expect(countryCodes.length).toBeGreaterThanOrEqual(11);

    for (const code of countryCodes) {
      const spec = getCountryFlagKoiSpec(code);
      expect(spec, `Missing flag color spec for ${code}`).not.toBeNull();

      const meta = getKoiVarietyMeta(code);
      expect(meta.flagEnabled).toBe(true);
      expect(meta.countryCode).toBe(code);
      expect(meta.flagSwatchCss).toContain("linear-gradient");

      const sig = JSON.stringify({
        p: meta.flagPrimary,
        s: meta.flagSecondary,
        a: meta.flagAccent,
        pat: meta.flagPattern,
        split: meta.flagSplitCrest,
      });
      expect(
        signatures.has(sig),
        `Duplicate koi flag signature detected for country ${code}`,
      ).toBe(false);
      signatures.add(sig);
    }
  });

  it("maps scheme-only destinations (ANY + focusSchemeId) to the exact country flag koi", () => {
    const jp = getKoiVarietyMeta("ANY", "mext-research");
    const de = getKoiVarietyMeta("ANY", "daad-epos");
    const hu = getKoiVarietyMeta("ANY", "stipendium-hungaricum");
    const kr = getKoiVarietyMeta("ANY", "gks-undergraduate");

    expect(jp.countryCode).toBe("JP");
    expect(de.countryCode).toBe("DE");
    expect(hu.countryCode).toBe("HU");
    expect(kr.countryCode).toBe("KR");
    expect(jp.flagPrimary).not.toEqual(de.flagPrimary);
    expect(de.flagAccent).not.toEqual(hu.flagAccent);
  });

  it("curates at least 50 countries and deterministically generates unique flag palettes for unlisted codes", () => {
    expect(Object.keys(COUNTRY_FLAG_KOI_DATA).length).toBeGreaterThanOrEqual(50);

    const is1 = getCountryFlagKoiSpec("IS");
    const mv = getCountryFlagKoiSpec("MV");
    expect(is1).not.toBeNull();
    expect(mv).not.toBeNull();
    expect(is1!.colors).not.toEqual(mv!.colors);

    const css = flagRgbToCss([214, 24, 38]);
    const vec = flagRgbToVec3([255, 0, 128]);
    expect(css).toBe("rgb(214,24,38)");
    expect(vec[0]).toBe(1);
    expect(vec[1]).toBe(0);
    expect(vec[2]).toBeCloseTo(128 / 255, 3);
    expect(buildFlagSwatchBackground(COUNTRY_FLAG_KOI_DATA.DE)).toContain("linear-gradient");
  });

  it("keeps global / ANY plans without a scheme on natural non-flag koi sprites", () => {
    const anyMeta = getKoiVarietyMeta("ANY");
    expect(anyMeta.flagEnabled).toBe(false);
    expect(anyMeta.countryCode).toBe("ANY");
  });
});
