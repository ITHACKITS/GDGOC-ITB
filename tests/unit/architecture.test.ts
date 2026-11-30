import { describe, expect, it } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { POST as runPost } from "@/app/api/run/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { POST as reviewPost } from "@/app/api/review/route";
import { handleBackendRequest } from "@/backend/src/app";
import { DEMO_DOSSIER_D1 } from "@/lib/data";
import { deleteAllLocalData, type StorageLike } from "@/lib/storage";
import {
  HONESTY_STRINGS,
  PLANS_STORAGE_KEY,
  PLAN_LIMIT_ERROR,
  answersToDossier,
  applyChatProposal,
  computePlanStateHash,
  createInitialOfficeState,
  deletePlan,
  extractCvText,
  handleChatTurn,
  inspectCvText,
  loadPlans,
  parseCvPrefill,
  parseSseChunk,
  reduceOfficeEvent,
  reviewSavedPlan,
  runDeterministicAgents,
  savePlan,
  type PlanSnapshot,
  type StartAnswers,
} from "@/lib/agents";

function createMemoryStorage(): StorageLike & { dump(): Record<string, string> } {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

describe("Overseas architecture, reducer, API gates, plans storage, reviewer & chat", () => {
  it("reduceOfficeEvent is pure, tracks meeting/reports/statuses, clips text & bubbles, and ignores unknown events", () => {
    let state = createInitialOfficeState("simulated");
    expect(state.meetingActive).toBe(false);
    expect(state.agents.postmaster.statusWord).toBe("Waiting");

    // 1. task event starts meeting
    state = reduceOfficeEvent(state, {
      type: "task",
      text: "Check UK Master scholarships",
      mode: "simulated",
    });
    expect(state.meetingActive).toBe(true);
    expect(state.agents.postmaster.status).toBe("working");
    expect(state.agents.postmaster.bubble).toBe("Team, new plan.");

    // 2. spawn event
    state = reduceOfficeEvent(state, {
      type: "spawn",
      agent: "inspector",
      label: "Run rules engine",
      parent: "postmaster",
    });
    expect(state.agents.inspector.status).toBe("working");
    expect(state.agents.inspector.bubble).toBe("On it.");

    // 3. tool event
    state = reduceOfficeEvent(state, {
      type: "tool",
      agent: "inspector",
      tool: "rules.evaluate",
    });
    expect(state.agents.inspector.activeTool).toBe("rules.evaluate");

    // 4. message with >5 words and >200 chars is clipped cleanly
    const longText =
      "One two three four five six seven eight nine ten. " + "x".repeat(220);
    state = reduceOfficeEvent(state, {
      type: "message",
      from: "inspector",
      to: "postmaster",
      text: longText,
    });
    expect(state.agents.inspector.bubble).toBe("One two three four five");
    expect(state.reportQueue).toHaveLength(1);
    expect(state.reportQueue[0].text.length).toBeLessThanOrEqual(200);

    // 5. done event
    state = reduceOfficeEvent(state, {
      type: "done",
      agent: "inspector",
      ms: 15,
      result: { summaryLine: "Checked." },
    });
    expect(state.hasFirstDone).toBe(true);
    expect(state.agents.inspector.status).toBe("done");
    expect(state.agents.inspector.statusWord).toBe("Done");
    expect(state.outputs.inspector).toEqual({ summaryLine: "Checked." });

    // 6. unknown event is ignored and counted without throwing
    state = reduceOfficeEvent(state, {
      type: "unexpected_event_kind",
      foo: "bar",
    });
    expect(state.unknownEventCount).toBe(1);
  });

  it("answersToDossier and runDeterministicAgents map /start answers and emit a full deterministic event stream", () => {
    const answers: StartAnswers = {
      destination: "GB",
      degree: "Master",
      startYear: 2027,
      demoDossierId: DEMO_DOSSIER_D1.id,
    };
    const cvSample =
      "Bachelor of Science in Computer Science, GPA: 3.78/4.0. IELTS Academic 7.5 (lowest band 6.5). 3 years full-time work experience as Software Engineer. Referee: Prof. R. Santoso.";

    const dossier = answersToDossier(answers, DEMO_DOSSIER_D1, parseCvPrefill(cvSample).patch);
    expect(dossier.plan?.level).toBe("S2");
    expect(dossier.plan?.studyLocation).toBe("overseas");
    expect(dossier.degree?.gpa?.value).toBe("3.78");
    expect(dossier.synthetic).toBe(true);

    const run = runDeterministicAgents(answers, dossier, cvSample, "2026-11-20");
    expect(run.focusSchemeId).toBe("chevening");
    expect(run.state.allDone).toBe(true);
    expect(run.state.unknownEventCount).toBe(0);
    expect(run.outputs.inspector?.schemes.length).toBeGreaterThan(0);
    expect(run.outputs.cartographer?.rows.every((r) => r.sourceUrl.startsWith("http"))).toBe(
      true,
    );
    expect(run.outputs.community?.status).toBe("Ready");
    expect(run.outputs.community?.items.length).toBeGreaterThan(0);

    // Examiner honesty rules: never "accepted" or "rejected"
    const examinerJson = JSON.stringify(run.outputs.examiner);
    expect(examinerJson).not.toMatch(/\b(?:accepted|rejected)\b/i);
    expect(run.outputs.examiner?.wordCount).toBeGreaterThan(10);
    expect(
      run.outputs.examiner?.sections.some((s) => s.status === "Checked" && s.exactQuote),
    ).toBe(true);
  });

  it("POST /api/run enforces the CV consent gate (HTTP 400 without consent: true) and streams SSE when consent: true", async () => {
    const badReq = new Request("http://localhost:3005/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: { destination: "GB", degree: "Master", startYear: 2027 },
        cvText: "Confidential CV text with GPA 3.80/4.0",
        consent: false,
      }),
    });

    const badRes = await runPost(badReq);
    expect(badRes.status).toBe(400);
    expect(badRes.headers.get("Cache-Control")).toBe("no-store");
    const badBody = (await badRes.json()) as { ok: boolean; error: string };
    expect(badBody.ok).toBe(false);
    expect(badBody.error).toBe("CONSENT_REQUIRED");

    const goodReq = new Request("http://localhost:3005/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: { destination: "GB", degree: "Master", startYear: 2027 },
        cvText: "Bachelor GPA 3.80/4.0 IELTS 7.5",
        consent: true,
        today: "2026-11-20",
      }),
    });

    const goodRes = await runPost(goodReq);
    expect(goodRes.status).toBe(200);
    expect(goodRes.headers.get("Cache-Control")).toBe("no-store");
    expect(goodRes.headers.get("Content-Type")).toContain("text/event-stream");
    const rawSse = await goodRes.text();
    const { events } = parseSseChunk(rawSse);
    expect(events.length).toBeGreaterThan(10);
    expect(events[0]?.type).toBe("task");
  });

  it("plans-storage persists overseas.plans, supports Undo/delete, caps at 20 plans, and strips CV text", () => {
    const store = createMemoryStorage();
    const answers: StartAnswers = {
      destination: "DE",
      degree: "Master",
      startYear: 2027,
    };
    const run = runDeterministicAgents(answers, DEMO_DOSSIER_D1, undefined, "2026-11-20");

    const makePlan = (id: string, focusSchemeId = "daad-epos"): PlanSnapshot => ({
      id,
      name: `Germany MSc ${id}`,
      pattern: "vermilion",
      createdAt: "2026-11-20T10:00:00Z",
      answers,
      dossier: run.effectiveDossier,
      focusSchemeId,
      agentOutputs: run.outputs as Record<string, unknown>,
      routeState: { chosenActionIds: [], doneStopIds: [] },
      sourcesAsOf: "2026-11-20",
      outOfDate: false,
    });

    // Save 1 plan with an injected cvText marker to verify stripping
    const planWithSecret = {
      ...makePlan("plan-1"),
      cvText: "SECRET_CV_MARKER_DO_NOT_STORE",
      agentOutputs: {
        ...run.outputs,
        cvText: "SECRET_CV_MARKER_DO_NOT_STORE",
      },
    };

    const firstSave = savePlan(planWithSecret, store);
    expect(firstSave.ok).toBe(true);
    const rawStored = store.getItem(PLANS_STORAGE_KEY) ?? "";
    expect(rawStored).toContain("plan-1");
    expect(rawStored).not.toContain("SECRET_CV_MARKER_DO_NOT_STORE");

    // Undo removes it
    const afterUndo = deletePlan("plan-1", store);
    expect(afterUndo.ok).toBe(true);
    expect(loadPlans(store)).toHaveLength(0);

    // Save 20 plans
    for (let i = 1; i <= 20; i++) {
      const res = savePlan(makePlan(`plan-${i}`), store);
      expect(res.ok).toBe(true);
    }
    expect(loadPlans(store)).toHaveLength(20);

    // 21st distinct plan is refused with exact string
    const overflow = savePlan(makePlan("plan-21"), store);
    expect(overflow).toEqual({
      ok: false,
      error: PLAN_LIMIT_ERROR,
    });

    // deleteAllLocalData removes overseas.plans too
    deleteAllLocalData({ storage: store });
    expect(loadPlans(store)).toHaveLength(0);
  });

  it("reviewSavedPlan returns 'Nothing changed.' for unchanged plan, names changed source fixture, and never outputs % or 'eligible'", async () => {
    const answersDe: StartAnswers = {
      destination: "DE",
      degree: "Master",
      startYear: 2027,
    };
    const runDe = runDeterministicAgents(answersDe, DEMO_DOSSIER_D1, undefined, "2026-11-20");

    // DAAD EPOS has status "unchanged" in data/changes.json
    const unchangedPlan: PlanSnapshot = {
      id: "plan-daad",
      name: "Germany MSc 2027",
      pattern: "vermilion",
      createdAt: "2026-11-20T10:00:00Z",
      answers: answersDe,
      dossier: runDe.effectiveDossier,
      focusSchemeId: "daad-epos",
      agentOutputs: runDe.outputs as Record<string, unknown>,
      routeState: { chosenActionIds: [], doneStopIds: [] },
      sourcesAsOf: "2026-11-20",
      outOfDate: false,
    };

    const reviewUnchanged = reviewSavedPlan(unchangedPlan, "2026-11-20");
    expect(reviewUnchanged.report.changed).toHaveLength(0);
    expect(reviewUnchanged.report.summaryText.startsWith("Nothing changed.")).toBe(true);
    expect(JSON.stringify(reviewUnchanged.report)).not.toContain("%");
    expect(JSON.stringify(reviewUnchanged.report).toLowerCase()).not.toContain("eligible");

    // Chevening has changed fixture source `src-chevening-eligibility` in data/changes.json
    const changedPlan: PlanSnapshot = {
      ...unchangedPlan,
      id: "plan-chev",
      name: "UK MSc 2027",
      focusSchemeId: "chevening",
      outOfDate: true,
    };
    const reviewChanged = reviewSavedPlan(changedPlan, "2026-11-20");
    expect(reviewChanged.report.changed.length).toBeGreaterThan(0);
    expect(reviewChanged.report.changed[0].sourceId).toBe("src-chevening-eligibility");
    expect(JSON.stringify(reviewChanged.report)).not.toContain("%");
    expect(JSON.stringify(reviewChanged.report).toLowerCase()).not.toContain("eligible");

    // Also verify POST /api/review endpoint streams events ending with the report
    const revReq = new Request("http://localhost:3005/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan: changedPlan, today: "2026-11-20" }),
    });
    const revRes = await reviewPost(revReq);
    expect(revRes.status).toBe(200);
    const revSse = await revRes.text();
    const { events } = parseSseChunk(revSse);
    expect(events.at(-1)?.type).toBe("done");
  });

  it("handleChatTurn scrubs PII, enforces eligibility guard, validates baseHash, and supports Apply/Undo", async () => {
    const initialState = {
      dossier: DEMO_DOSSIER_D1,
      focusSchemeId: "chevening",
      planSchemeIds: ["chevening"],
      chosenActionIds: [] as string[],
    };

    // 1. PII scrub + eligibility guard
    const turnGuard = handleChatTurn({
      message:
        "My email is budi@example.com, NIK 3273012345678901, phone +6281234567890. Am I eligible for a 100% match?",
      tabId: "inspector",
      dossier: initialState.dossier,
      focusSchemeId: initialState.focusSchemeId,
    });
    expect(turnGuard.scrubbed).toBe(true);
    expect(turnGuard.scrubNotice).toBe(HONESTY_STRINGS["chat.scrub"]);
    expect(turnGuard.guardTriggered).toBe(true);
    expect(turnGuard.replyText).toBe(HONESTY_STRINGS["elig.guard"]);

    // 2. Valid proposal + Apply + Undo
    const turnGpa = handleChatTurn({
      message: "Update my GPA to 3.85",
      tabId: "inspector",
      dossier: initialState.dossier,
      focusSchemeId: initialState.focusSchemeId,
    });
    expect(turnGpa.proposals).toHaveLength(1);
    const proposal = turnGpa.proposals[0];
    expect(proposal.op).toBe("set_dossier_field");
    expect(proposal.baseHash).toBe(computePlanStateHash(initialState));

    const applied = applyChatProposal(proposal, initialState);
    expect(applied.ok).toBe(true);
    if (applied.ok) {
      expect(applied.nextState.dossier.degree?.gpa?.value).toBe("3.85");
      // Original state is preserved in undoState
      expect(applied.undoState.dossier.degree?.gpa?.value).toBe(
        DEMO_DOSSIER_D1.degree?.gpa?.value,
      );

      // 3. Re-applying the same proposal against the mutated state fails with STALE_HASH
      const staleTry = applyChatProposal(proposal, applied.nextState);
      expect(staleTry).toEqual({
        ok: false,
        error: "STALE_HASH",
        message: HONESTY_STRINGS["chat.stale"],
      });
    }

    // 4. POST /api/chat rejects requests containing raw cvText
    const badChatReq = new Request("http://localhost:3005/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: "Hello",
        tabId: "inspector",
        cvText: "Raw CV text should not be accepted on /api/chat",
      }),
    });
    const badChatRes = await chatPost(badChatReq);
    expect(badChatRes.status).toBe(400);
  });

  it("extractCvText extracts PDF text and returns NO_TEXT paste fallback for scanned/empty PDFs", async () => {
    const fakePdfWithText = `%PDF-1.4
1 0 obj << /Type /Page >> endobj
2 0 obj << /Length 64 >>
stream
BT /F1 12 Tf 72 712 Td (Master of Science GPA 3.75/4.0 IELTS 7.5) Tj ET
endstream
endobj
%%EOF`;

    const extracted = await extractCvText(fakePdfWithText);
    expect(extracted.ok).toBe(true);
    if (extracted.ok) {
      expect(extracted.pageCount).toBe(1);
      expect(extracted.wordCount).toBeGreaterThan(4);
      expect(extracted.prefill.detected.gpa?.value).toBe("3.75");
      expect(extracted.prefill.detected.tests[0]?.score).toBe("7.5");
    }

    const scannedPdfNoText = `%PDF-1.4
1 0 obj << /Type /Page >> endobj
%%EOF`;
    const scanFail = await extractCvText(scannedPdfNoText);
    expect(scanFail).toEqual({
      ok: false,
      reason: "NO_TEXT",
      message: "No text found. Paste it here.",
    });

    const examinerNoCv = inspectCvText("");
    expect(examinerNoCv.hasCvText).toBe(false);
    expect(examinerNoCv.sections.every((s) => s.status === "cannot verify")).toBe(true);
  });

  it("standalone backend handleBackendRequest serves GET /health with CORS allowlist and Cache-Control: no-store", async () => {
    const headers = new Map<string, string>();
    let statusCode = 200;
    let bodyText = "";

    const mockReq = {
      method: "GET",
      url: "/health",
      headers: { origin: "http://localhost:3005" },
    } as unknown as IncomingMessage;

    const mockRes = {
      set statusCode(code: number) {
        statusCode = code;
      },
      get statusCode() {
        return statusCode;
      },
      setHeader(name: string, value: string) {
        headers.set(name, value);
      },
      end(chunk?: string) {
        if (chunk) bodyText += chunk;
      },
    } as unknown as ServerResponse;

    await handleBackendRequest(mockReq, mockRes);
    expect(statusCode).toBe(200);
    expect(headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:3005");
    expect(headers.get("Cache-Control")).toBe("no-store");
    const parsed = JSON.parse(bodyText) as { ok: boolean; service: string };
    expect(parsed.ok).toBe(true);
    expect(parsed.service).toBe("@overseas/backend");
  });
});
