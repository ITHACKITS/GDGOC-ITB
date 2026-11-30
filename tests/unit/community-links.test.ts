import { describe, expect, it } from "vitest";
import { getCommunityLinksForScheme, getShippedSchemes } from "@/lib/data";
import { answerChatDeterministically } from "@/lib/agents/chat-facts";
import { classifyChatIntent } from "@/lib/agents/chat-intent";
import { AGENT_ROSTER as SHARED_ROSTER } from "@/shared/src/events";
import { AGENT_ROSTER as UI_ROSTER } from "@/components/workspace-static";

describe("Stage 7 curated PPI and alumni community links", () => {
  it("opens Consul (community) across both shared and UI rosters", () => {
    const sharedConsul = SHARED_ROSTER.find((a) => a.id === "community");
    const uiConsul = UI_ROSTER.find((a) => a.id === "community");
    expect(sharedConsul?.capabilityLabel).toBe("Rules engine");
    expect(uiConsul?.shuttered).toBeUndefined();
  });

  it("provides >= 1 valid HTTPS community/alumni link for every shipped scheme", () => {
    const schemes = getShippedSchemes();
    expect(schemes.length).toBe(15);
    for (const scheme of schemes) {
      const links = getCommunityLinksForScheme(scheme.id);
      expect(links.length).toBeGreaterThanOrEqual(2);
      for (const link of links) {
        expect(link.url).toMatch(/^https:\/\//);
        expect(link.title.length).toBeGreaterThan(3);
      }
    }
  });

  it("answers bilingual PPI/alumni questions deterministically with cited URLs", () => {
    const qEn = "What PPI community links exist for Chevening?";
    const en = answerChatDeterministically({
      message: qEn,
      intent: classifyChatIntent(qEn),
      lang: "en",
      focusSchemeId: "chevening",
      todayIso: "2026-11-30",
    });
    expect(en?.abstained).toBe(false);
    expect(en?.text).toContain("https://ppiuk.id");
    expect(en?.citations.some((c) => c.url === "https://ppiuk.id")).toBe(true);

    const qId = "Mana komunitas PPI dan alumni untuk DAAD EPOS?";
    const id = answerChatDeterministically({
      message: qId,
      intent: classifyChatIntent(qId),
      lang: "id",
      focusSchemeId: "daad-epos",
      todayIso: "2026-11-30",
    });
    expect(id?.abstained).toBe(false);
    expect(id?.text).toContain("https://ppijerman.org");
  });
});
