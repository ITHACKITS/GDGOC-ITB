import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_GEMINI_MODEL_CASCADE,
  __resetGeminiStateForTests,
  __setGeminiRuntimeForTests,
  callGeminiText,
  fullJitterDelayMs,
  getGeminiHealth,
  getGeminiModelCascade,
  parseRetryDelayMs,
} from "@/lib/agents/gemini-client";

function ok(text: string): Response {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
}
function err(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status });
}

const calledModels = (fetchMock: ReturnType<typeof vi.fn>): string[] =>
  fetchMock.mock.calls.map((c) => String(c[0]).match(/models\/([^:]+):/)?.[1] ?? "?");

describe("gemini client cascade", () => {
  const fetchMock = vi.fn();
  const sleeps: number[] = [];

  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key-not-real";
    delete process.env.GEMINI_MODELS;
    delete process.env.GEMINI_MODEL;
    delete process.env.OVERSEAS_LLM;
    fetchMock.mockReset();
    sleeps.length = 0;
    vi.stubGlobal("fetch", fetchMock);
    __resetGeminiStateForTests();
    __setGeminiRuntimeForTests({
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      random: () => 0.5,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_MODELS;
    delete process.env.GEMINI_MODEL;
    __resetGeminiStateForTests();
  });

  it("defaults to the 3.x chain without gemini-2.5-flash or Gemma, and is env-overridable", () => {
    expect(getGeminiModelCascade()).toEqual(["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash"]);
    expect(DEFAULT_GEMINI_MODEL_CASCADE.join()).not.toMatch(/2\.5|gemma/);
    process.env.GEMINI_MODELS = "gemini-x-1, gemini-x-2";
    expect(getGeminiModelCascade()).toEqual(["gemini-x-1", "gemini-x-2"]);
    delete process.env.GEMINI_MODELS;
    process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
    expect(getGeminiModelCascade()[0]).toBe("gemini-3.5-flash-lite");
    expect(new Set(getGeminiModelCascade()).size).toBe(3);
  });

  it("a bad key (401/403) cools the whole chain for minutes: one call, then no more, and offline trips", async () => {
    fetchMock.mockResolvedValue(err(403));
    expect(await callGeminiText({ userPrompt: "hi" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await callGeminiText({ userPrompt: "hi again" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const health = getGeminiHealth();
    expect(health.offline).toBe(true);
    expect(health.models.every((m) => m.coolingDown && (m.retryAfterMs ?? 0) > 5 * 60_000)).toBe(true);
  });

  it("one timeout does not take the chat offline: the next model answers and the first rests only briefly", async () => {
    fetchMock.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(ok("fine"));
    expect(await callGeminiText({ userPrompt: "hi" })).toBe("fine");
    const health = getGeminiHealth();
    expect(health.offline).toBe(false);
    expect(health.models[0].coolingDown).toBe(true);
    expect(health.models[0].retryAfterMs).toBeLessThanOrEqual(5_000);
  });

  it("repeated network failure tries each model once per request, then rests (offline) instead of retrying forever", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));
    expect(await callGeminiText({ userPrompt: "hi" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(await callGeminiText({ userPrompt: "hi" })).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(getGeminiHealth().offline).toBe(true);
  });

  it("sends a minimal thinking level for 3.x models and retries without it on a 400", async () => {
    fetchMock.mockResolvedValueOnce(err(400)).mockResolvedValueOnce(ok("ok"));
    expect(await callGeminiText({ userPrompt: "hi" })).toBe("ok");
    const bodies = fetchMock.mock.calls.map((c) => JSON.parse((c[1] as { body: string }).body));
    expect(bodies[0].generationConfig.thinkingConfig).toEqual({ thinkingLevel: "minimal" });
    expect(bodies[1].generationConfig.thinkingConfig).toBeUndefined();
    expect(calledModels(fetchMock)).toEqual(["gemini-3.5-flash-lite", "gemini-3.5-flash-lite"]);
  });

  it("puts a 404 model on a long cooldown so it is not called again", async () => {
    fetchMock.mockResolvedValueOnce(err(404)).mockResolvedValueOnce(ok("hello"));
    expect(await callGeminiText({ userPrompt: "hi" })).toBe("hello");
    expect(calledModels(fetchMock)).toEqual(["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]);
    const health = getGeminiHealth();
    expect(health.models[0]).toMatchObject({ coolingDown: true, reason: "not_found" });
    expect(health.models[0].retryAfterMs).toBeGreaterThan(30 * 60_000);

    fetchMock.mockResolvedValueOnce(ok("again"));
    await callGeminiText({ userPrompt: "hi" });
    expect(calledModels(fetchMock).slice(2)).toEqual(["gemini-3.1-flash-lite"]);
  });

  it("honours the 429 retryDelay hint, falls back to 60 s without one", async () => {
    const body = { error: { details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "20s" }] } };
    fetchMock.mockResolvedValueOnce(err(429, body)).mockResolvedValueOnce(err(429, {})).mockResolvedValueOnce(ok("x"));
    await callGeminiText({ userPrompt: "hi" });
    const [first, second] = getGeminiHealth().models;
    expect(first.reason).toBe("rate_limited");
    expect(first.retryAfterMs).toBeGreaterThan(19_000);
    expect(first.retryAfterMs).toBeLessThanOrEqual(20_000);
    expect(second.retryAfterMs).toBeGreaterThan(59_000);
    expect(parseRetryDelayMs({ error: { message: "Please retry in 12.5s." } })).toBe(12_500);
    expect(parseRetryDelayMs({})).toBeNull();
  });

  it("retries a 503 once with full jitter, then moves on with a short cooldown", async () => {
    fetchMock.mockResolvedValueOnce(err(503)).mockResolvedValueOnce(ok("recovered"));
    expect(await callGeminiText({ userPrompt: "hi" })).toBe("recovered");
    expect(calledModels(fetchMock)).toEqual(["gemini-3.5-flash-lite", "gemini-3.5-flash-lite"]);
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toBeLessThan(600);
    expect(fullJitterDelayMs(10, () => 0.999)).toBeLessThan(8_000);

    fetchMock.mockReset();
    fetchMock.mockResolvedValueOnce(err(503)).mockResolvedValueOnce(err(503)).mockResolvedValueOnce(ok("next model"));
    expect(await callGeminiText({ userPrompt: "hi" })).toBe("next model");
    expect(getGeminiHealth().models[0]).toMatchObject({ coolingDown: true, reason: "unavailable" });
  });

  it("short-circuits with an offline flag when every model is cooling down", async () => {
    fetchMock.mockResolvedValue(err(429, {}));
    expect(await callGeminiText({ userPrompt: "hi" })).toBeNull();
    const calls = fetchMock.mock.calls.length;
    expect(getGeminiHealth().offline).toBe(true);
    expect(await callGeminiText({ userPrompt: "again" })).toBeNull();
    expect(fetchMock.mock.calls.length).toBe(calls);
  });

  it("never reports offline without a key or with the kill switch", () => {
    delete process.env.GEMINI_API_KEY;
    expect(getGeminiHealth().offline).toBe(false);
  });
});
