import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { en } from "@/lib/i18n/messages.en";
import { htmlLang, pseudo, t } from "@/lib/i18n";

describe("message catalogue", () => {
  it("every key that uses {count} has one and other forms", () => {
    for (const [key, msg] of Object.entries(en)) {
      const text = typeof msg === "string" ? msg : `${msg.one} ${msg.other}`;
      if (text.includes("{count}")) {
        expect(typeof msg, `${key} uses {count} so it must be a plural object`).toBe("object");
        const m = msg as { one: string; other: string };
        expect(m.one, `${key}.one`).toBeTruthy();
        expect(m.other, `${key}.other`).toBeTruthy();
      }
    }
  });

  it("selects plural forms through Intl.PluralRules for 0, 1 and 2", () => {
    expect(t("rules.count", { count: 0 }, "en")).toBe("0 rules");
    expect(t("rules.count", { count: 1 }, "en")).toBe("1 rule");
    expect(t("rules.count", { count: 2 }, "en")).toBe("2 rules");
  });

  it("html lang is en for English and en-XA for the pseudo-locale", () => {
    expect(htmlLang("en")).toBe("en");
    expect(htmlLang("pseudo")).toBe("en-XA");
  });
});

describe("pseudo-locale", () => {
  it("is at least 35 percent longer and accented", () => {
    const s = "Skip to main content";
    const p = pseudo(s);
    expect([...p].length).toBeGreaterThanOrEqual(Math.ceil(s.length * 1.35));
    expect(p).toMatch(/[áéíöüýçñšžÅËÎØÛ]/);
    expect(p).not.toBe(s);
  });

  it("keeps the count in pseudo output for 0, 1 and 2", () => {
    for (const n of [0, 1, 2]) expect(t("rules.count", { count: n }, "pseudo")).toContain(String(n));
  });

  it("property: growth of at least 35 percent and placeholders survive", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 80 }), (s) => {
        const p = pseudo(s);
        return [...p].length >= Math.ceil(s.length * 1.35);
      }),
      { numRuns: 200 },
    );
    expect(pseudo("{count} rules")).toContain("{count}");
  });
});
