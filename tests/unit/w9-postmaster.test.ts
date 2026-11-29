import { describe, expect, it } from "vitest";
import { classifyChatIntent, detectDossierAsk } from "@/lib/agents/chat-intent";
import { POST as chatPost } from "@/app/api/chat/route";
import { evaluateDossierChat } from "../../scripts/eval-chat-dossier";

let ipCounter = 1;
const post = async (body: object) => {
  const res = await chatPost(
    new Request("http://localhost:3000/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "http://localhost:3000",
        "x-real-ip": `10.6.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`,
      },
      body: JSON.stringify(body),
    }),
  );
  return res.json();
};

describe("W9 Postmaster dossier-context answers", () => {
  it("scores at least 90% on the 52-question dossier set, EN and ID, 0 fabricated", async () => {
    const res = await evaluateDossierChat(post);
    const failing = res.rows.filter((r) => !r.ok).map((r) => `${r.id}: ${r.problems.join("; ")}`);
    expect(res.total).toBeGreaterThanOrEqual(40);
    expect(res.pct, failing.join("\n")).toBeGreaterThanOrEqual(90);
    // Nothing fabricated: no row may carry a banned-wording or foreign-number problem.
    for (const r of res.rows) {
      expect(r.problems.filter((p) => /banned wording|numbers not from data/.test(p))).toEqual([]);
    }
  }, 60_000);

  it("fact questions about a scheme are not mistaken for dossier questions", () => {
    for (const m of [
      "How many references do I need for Chevening?",
      "How many requirements does LPDP have?",
      "What is the minimum IELTS for Fulbright?",
      "Berapa IPK minimal LPDP?",
      "What should I write first in my essay?",
    ]) {
      expect(detectDossierAsk(m), m).toBeNull();
      expect(classifyChatIntent(m).kind, m).not.toBe("dossier_question");
    }
  });

  it("reads the three asks in both languages", () => {
    expect(detectDossierAsk("What am I missing?")).toBe("gaps");
    expect(detectDossierAsk("How many rules do I meet?")).toBe("counts");
    expect(detectDossierAsk("What is my next step?")).toBe("next");
    expect(detectDossierAsk("Apa yang kurang dari profil saya?")).toBe("gaps");
    expect(detectDossierAsk("Berapa syarat yang sudah saya penuhi?")).toBe("counts");
    expect(detectDossierAsk("Apa langkah selanjutnya?")).toBe("next");
  });

  it("without a dossier the reply says the profile is not loaded and abstains", async () => {
    const json = await post({ message: "What am I missing?", mode: "companion", lang: "en" });
    expect(json.intent).toBe("dossier_question");
    expect(json.abstained).toBe(true);
    expect(String(json.reply)).toMatch(/not loaded/i);
  });

  it("counts match the Inspector for the same dossier", async () => {
    const json = await post({
      message: "How many requirements do I meet?",
      mode: "workspace",
      lang: "en",
      focusSchemeId: "chevening",
      today: "2026-11-26",
      dossier: {
        schemaVersion: 1,
        id: "w9",
        label: "w9",
        synthetic: true,
        tests: [],
        work: [],
        flags: {},
        documentsReady: {},
        commitments: {},
      },
    });
    expect(String(json.reply)).toMatch(/\b0 met\b/);
    expect(String(json.reply)).not.toMatch(/%/);
  });
});
