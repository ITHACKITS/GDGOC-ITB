import { describe, expect, it } from "vitest";
import {
  FLOWER_PALETTE,
  TIME_THEME_META,
  TIME_THEME_ORDER,
  WORLD_THEME_PALETTES,
  getCurrentTimeOfDay,
  getTimeOfDayFromHour,
  nextThemePreference,
  parseThemeQueryParam,
  type TimeOfDayTheme,
} from "@/lib/v2/time-theme";

describe("real-life time-of-day landing theme logic", () => {
  it("maps every hour 0..23 to the exact morning, afternoon, evening, or night period", () => {
    const expectedByHour: Record<number, TimeOfDayTheme> = {
      0: "night",
      1: "night",
      2: "night",
      3: "night",
      4: "night",
      5: "morning",
      6: "morning",
      7: "morning",
      8: "morning",
      9: "morning",
      10: "morning",
      11: "morning",
      12: "afternoon",
      13: "afternoon",
      14: "afternoon",
      15: "afternoon",
      16: "afternoon",
      17: "evening",
      18: "evening",
      19: "evening",
      20: "night",
      21: "night",
      22: "night",
      23: "night",
    };

    for (let h = 0; h < 24; h++) {
      expect(getTimeOfDayFromHour(h)).toBe(expectedByHour[h]);
    }
    expect(getTimeOfDayFromHour(Number.NaN)).toBe("night");
    expect(getTimeOfDayFromHour(-1)).toBe("night");
    expect(getTimeOfDayFromHour(29)).toBe("morning");
  });

  it("derives theme from a Date instance via getCurrentTimeOfDay", () => {
    expect(getCurrentTimeOfDay(new Date(2026, 10, 21, 8, 15))).toBe("morning");
    expect(getCurrentTimeOfDay(new Date(2026, 10, 21, 14, 0))).toBe("afternoon");
    expect(getCurrentTimeOfDay(new Date(2026, 10, 21, 18, 30))).toBe("evening");
    expect(getCurrentTimeOfDay(new Date(2026, 10, 21, 22, 45))).toBe("night");
  });

  it("parses ?theme= query parameters cleanly and ignores invalid values", () => {
    expect(parseThemeQueryParam("?theme=morning")).toBe("morning");
    expect(parseThemeQueryParam("?foo=1&theme=AFTERNOON")).toBe("afternoon");
    expect(parseThemeQueryParam("theme=evening")).toBe("evening");
    expect(parseThemeQueryParam("?theme=night")).toBe("night");
    expect(parseThemeQueryParam("?theme=midnight")).toBeNull();
    expect(parseThemeQueryParam("")).toBeNull();
  });

  it("cycles theme preview through all 4 periods without dead clicks and returns to auto", () => {
    const live: TimeOfDayTheme = "morning";
    const step1 = nextThemePreference("auto", live);
    expect(step1).toBe("afternoon");
    const step2 = nextThemePreference(step1, live);
    expect(step2).toBe("evening");
    const step3 = nextThemePreference(step2, live);
    expect(step3).toBe("night");
    const step4 = nextThemePreference(step3, live);
    expect(step4).toBe("auto");
  });

  it("defines 8 colorful flower varieties and complete RGB palettes for all 4 time-of-day themes", () => {
    expect(FLOWER_PALETTE).toHaveLength(8);
    for (const variety of FLOWER_PALETTE) {
      expect(variety.name.length).toBeGreaterThan(2);
      for (const rgb of [variety.petal, variety.petalShadow, variety.center]) {
        expect(rgb).toHaveLength(3);
        for (const ch of rgb) {
          expect(ch).toBeGreaterThanOrEqual(0);
          expect(ch).toBeLessThanOrEqual(255);
        }
      }
    }

    expect(TIME_THEME_ORDER).toEqual(["morning", "afternoon", "evening", "night"]);
    for (const theme of TIME_THEME_ORDER) {
      expect(TIME_THEME_META[theme].label.length).toBeGreaterThan(0);
      const pal = WORLD_THEME_PALETTES[theme];
      expect(pal.zenith).toHaveLength(3);
      expect(pal.skyline).toHaveLength(3);
      expect(pal.groundLight).toHaveLength(3);
      expect(pal.asciiAlpha).toBeGreaterThan(0.3);
      expect(pal.asciiAlpha).toBeLessThanOrEqual(1);
    }
  });
});
