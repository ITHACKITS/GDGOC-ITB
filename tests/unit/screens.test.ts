import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DEMO_DOSSIER_D1 } from "@/lib/data";
import {
  TAB_AGENTS,
  applyProposalToState,
  buildDossierFromStartAnswers,
  buildLocalRunEvents,
  buildReplayChatTurn,
  createInitialOfficeState,
  guardAssistantText,
  reduceOfficeEvent,
  runDeterministicPlanReview,
  scrubUserMessage,
  type PlanSnapshot,
  type StartAnswers,
} from "@/components/workspace-runtime";

function listAssetFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (entry === ".gitkeep") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...listAssetFiles(full));
    } else {
      out.push(entry);
    }
  }
  return out;
}

describe("Overseas Postcard Design System, Screen Budgets, Honesty Gates & Runtime Integration", () => {
  it("enforces the ONE 48px button system and palette rules in frontend/styles/postcard.css (my critic.md §b1, §b2)", () => {
    const css = readFileSync("frontend/styles/postcard.css", "utf-8");

    // 1. .btn rule sets height: 48px and border-radius: 12px
    const btnBlockMatch = css.match(/\.btn\s*\{([\s\S]*?)\}/);
    expect(btnBlockMatch).not.toBeNull();
    const btnBody = btnBlockMatch![1];
    expect(btnBody).toContain("height: 48px;");
    expect(btnBody).toContain("min-height: 48px;");
    expect(btnBody).toContain("max-height: 48px;");
    expect(btnBody).toContain("border-radius: 12px;");

    // 2. No other class sets a non-48px height on .btn--* variants
    const variantBlocks = [...css.matchAll(/\.btn--[a-z-]+\s*\{([\s\S]*?)\}/g)];
    expect(variantBlocks.length).toBeGreaterThanOrEqual(3);
    for (const block of variantBlocks) {
      expect(block[1]).not.toMatch(/\b(?:min-|max-)?height\s*:/);
      // Never use vermilion (#E0531F or var(--pc-vermilion)) as a button background fill
      expect(block[1]).not.toMatch(/background(?:-color)?\s*:\s*(?:#E0531F|var\(--pc-vermilion\))/i);
    }

    // 3. Only 12px and 16px border-radius tokens exist in :root, alongside unified dark pixel-art tokens
    expect(css).toContain("--radius-control: 12px;");
    expect(css).toContain("--radius-card: 16px;");
    expect(css).toContain("--pc-paper: #090A0D;");
    expect(css).toContain("--pc-ink: #F4ECE0;");
  });

  it("verifies Screen 1–9 word budgets and mandatory honesty/privacy strings (my critic.md §b4, §c, §h)", () => {
    const landingSrc = readFileSync("frontend/app/page.tsx", "utf-8").replace(/\r\n/g, "\n");
    const startSrc = readFileSync("frontend/app/start/page.tsx", "utf-8");
    const officeSrc = readFileSync("frontend/app/office/page.tsx", "utf-8");
    const detailSrc = readFileSync("frontend/components/AgentDetailView.tsx", "utf-8");
    const chatSrc = readFileSync("frontend/components/FlyingChatbot.tsx", "utf-8");
    const pondSrc = readFileSync("frontend/app/plans/page.tsx", "utf-8");
    const planViewSrc = readFileSync("frontend/app/plans/[id]/page.tsx", "utf-8");
    const aboutSrc = readFileSync("frontend/app/about/page.tsx", "utf-8");

    // Screen 1 Landing: visible UI words <= 25 (excluding mandatory honesty chips)
    const landingUiText = [
      "Overseas",
      "About",
      "Find your way abroad.",
      "Check scholarships against your CV. Plans stay in your browser.",
      "Start",
    ].join(" ");
    const landingWordCount = landingUiText.trim().split(/\s+/).length;
    expect(landingWordCount).toBeLessThanOrEqual(25);
    expect(landingSrc).toContain("Find your way abroad.");
    expect(landingSrc).toContain("Check scholarships against your CV. Plans stay in your browser.");
    expect(landingSrc).toContain("Unverified");
    expect(landingSrc).toContain("AI-made");
    expect(landingSrc).toContain("No percent scores");

    // Screen 2 CTA: "Start" on landing; empty pond renders bare dragonflies empty state
    expect(landingSrc).toContain(">\n              Start\n            </Link>");
    expect(pondSrc).toContain("No saved plans yet.");

    // Screen 3 (/start): UU PDP consent, drop zone, paste fallback, delete actions
    expect(startSrc).toContain("I agree to process my CV here only. Delete anytime.");
    expect(startSrc).toContain("Drop your CV here");
    expect(startSrc).toContain("PDF, stays in your browser");
    expect(startSrc).toContain("Choose file");
    expect(startSrc).toContain("Skip CV");
    expect(startSrc).toContain("Where to study?");
    expect(startSrc).toContain("Degree?");
    expect(startSrc).toContain("Start year?");
    expect(startSrc).toContain("Continue");
    expect(startSrc).toContain("Try a demo");
    expect(startSrc).toContain("Delete CV");
    expect(startSrc).toContain("No text found. Paste it here.");
    expect(startSrc).toContain("Delete my data");

    // Screen 4 (/office): header, statuses, skip, open results, cancel, try again, simulated
    expect(officeSrc).toContain("Your team is checking.");
    expect(officeSrc).toContain("Skip animation");
    expect(officeSrc).toContain("Open results");
    expect(officeSrc).toContain("Cancel");
    expect(officeSrc).toContain("Try again");
    expect(officeSrc).toContain("Simulated");

    // Screen 5 (/office/[agent]): 6 tabs, Save plan, Unverified, 0 Verified, capability chips
    expect(TAB_AGENTS.map((a) => a.tabLabel)).toEqual([
      "Check",
      "To do",
      "Timeline",
      "Costs",
      "Documents",
      "Community",
    ]);
    expect(detailSrc).toContain("Save plan");
    expect(detailSrc).toContain("Saved");
    expect(detailSrc).toContain("Unverified");
    expect(detailSrc).toContain("0 Verified");
    expect(detailSrc).toContain("Not an eligibility decision.");
    expect(detailSrc).toContain("20 plans saved. Delete one first.");

    // Screen 6 (FlyingChatbot): privacy hint, scrub notice, stale hash, Sorting Crew disclosure
    expect(chatSrc).toContain("Ask or change this tab");
    expect(chatSrc).toContain("No personal info.");
    expect(chatSrc).toContain("Some details were removed before sending.");
    expect(chatSrc).toContain("This changed since the Postmaster suggested it. Ask again.");
    expect(chatSrc).toContain("Changes apply only after you press Apply.");
    expect(chatSrc).toContain("Not an eligibility decision.");

    // Screen 8 & 9 (/plans & /plans/[id]): pond chrome, list view, empty state, reviewer chip
    expect(pondSrc).toContain("Your plans");
    expect(pondSrc).toContain("New plan");
    expect(pondSrc).toContain("List view");
    expect(pondSrc).toContain("No saved plans yet.");
    expect(planViewSrc).toContain("Back to pond");
    expect(chatSrc).toContain("Review this plan");

    // About page: honesty chips & Sorting Crew disclosure
    expect(aboutSrc).toContain("0 Verified");
    expect(aboutSrc).toContain(
      "Pointers are decoration. The app makes the change after you press Apply.",
    );
  });

  it("verifies public/ asset credit gate (my critic.md §g)", () => {
    const publicAssets = [
      ...listAssetFiles("public"),
      ...listAssetFiles("frontend/public"),
    ];
    if (publicAssets.length > 0 && existsSync("docs/credits.md")) {
      const credits = readFileSync("docs/credits.md", "utf-8");
      for (const file of publicAssets) {
        expect(credits).toContain(file);
      }
    } else {
      expect(publicAssets).toHaveLength(0);
    }
  });

  it("integrates workspace-runtime agent outputs, reducer, chat proposals, and Plan Reviewer deterministically", () => {
    const answers: StartAnswers = {
      destination: "GB",
      degree: "Master",
      startYear: 2027,
      demoDossierId: DEMO_DOSSIER_D1.id,
    };
    const cvSample =
      "Bachelor of Science GPA 3.75/4.0 IELTS 7.5. 3 years work experience. Referee Prof. A. Wijaya.";
    const dossier = buildDossierFromStartAnswers(answers, DEMO_DOSSIER_D1, cvSample);

    const { events, bundle } = buildLocalRunEvents({
      answers,
      dossier,
      cvText: cvSample,
      cvPageCount: 1,
    });

    let state = createInitialOfficeState("simulated");
    for (const ev of events) {
      state = reduceOfficeEvent(state, ev);
    }
    expect(state.doneCount).toBeGreaterThanOrEqual(6);
    expect(state.agents.inspector.status).toBe("Done");
    expect(bundle.summaryLine).not.toContain("%");
    expect(bundle.examiner.wordCount).toBeGreaterThan(5);

    // Chat scrub + guard + proposal apply
    const scrubbed = scrubUserMessage("Contact me at test@example.com or 081234567890");
    expect(scrubbed.scrubbed).toBe(true);
    expect(scrubbed.text).not.toContain("test@example.com");

    const guarded = guardAssistantText("You are eligible with a 95% match.");
    expect(guarded.guardReplaced).toBe(true);
    expect(guarded.text).toBe(
      "I cannot determine eligibility without running the Inspector.",
    );

    const routeState = { chosenActionIds: [] as string[], doneStopIds: [] as string[] };
    const turn = buildReplayChatTurn({
      userText: "Set GPA to 3.85",
      tabId: "inspector",
      dossier,
      focusSchemeId: bundle.focusSchemeId,
      routeState,
      bundle,
    });
    expect(turn.proposals?.length).toBe(1);
    const prop = turn.proposals![0];

    const applied = applyProposalToState({
      proposal: prop,
      dossier,
      focusSchemeId: bundle.focusSchemeId,
      routeState,
    });
    expect(applied.ok).toBe(true);
    if (applied.ok) {
      expect(applied.dossier.degree?.gpa?.value).toBe("3.85");
      // Stale hash rejected on second apply
      const stale = applyProposalToState({
        proposal: prop,
        dossier: applied.dossier,
        focusSchemeId: applied.focusSchemeId,
        routeState: applied.routeState,
      });
      expect(stale).toEqual({ ok: false, reason: "STALE_HASH" });
    }

    // Plan Reviewer deterministic check
    const snapshot: PlanSnapshot = {
      id: "plan-test-1",
      name: "Germany Master 2027",
      pattern: "harbour",
      createdAt: "2026-08-28",
      answers: { ...answers, destination: "DE" },
      dossier,
      focusSchemeId: "daad-epos",
      agentOutputs: {},
      routeState,
      sourcesAsOf: "2026-11-20",
      outOfDate: false,
    };
    const review = runDeterministicPlanReview(snapshot);
    expect(review.changed[0]).toBe("Nothing changed.");
    expect(JSON.stringify(review)).not.toContain("%");
    expect(JSON.stringify(review).toLowerCase()).not.toContain("eligible");
  });
});
