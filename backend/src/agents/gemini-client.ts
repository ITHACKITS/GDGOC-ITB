/**
 * Live Google Gemini server client with an env-overridable model cascade, per-model cooldowns
 * (429 retryDelay honoured, 404 long cooldown, 503 one jittered retry) and a global
 * "all models cooling down" short-circuit that exposes an offline flag.
 * Web requests run inside `runWithGeminiKey`, which carries the signed-in user's own key (or
 * none, so the AI stays off until they add one in their profile). Outside such a scope
 * (scripts, the standalone backend, tests) it falls back to `process.env.GEMINI_API_KEY`.
 * Never hardcodes credentials.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";

/** Default chain (verified against Google docs 2026-11-25). Override with GEMINI_MODELS="a,b,c". */
// Lite models first: live evals (accuracy-final.md B1) showed gemini-3.6-flash spending the output
// budget on thinking tokens (truncated, reasoning-leaking replies) while the lite models answered
// completely and grounded, with lower latency.
export const DEFAULT_GEMINI_MODEL_CASCADE: readonly string[] = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
];

function parseModelList(raw: string | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const id = part.trim();
    if (/^[a-z0-9][a-z0-9._-]{2,63}$/i.test(id) && !out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * Resolved at call time so tests and operators can change the env without a rebuild.
 * GEMINI_MODELS replaces the whole chain; GEMINI_MODEL only replaces the primary.
 */
export function getGeminiModelCascade(): readonly string[] {
  const full = parseModelList(process.env.GEMINI_MODELS);
  if (full.length > 0) return full;
  const primary = parseModelList(process.env.GEMINI_MODEL)[0];
  if (!primary) return DEFAULT_GEMINI_MODEL_CASCADE;
  return [primary, ...DEFAULT_GEMINI_MODEL_CASCADE.filter((m) => m !== primary)];
}

export const GEMINI_MODEL_CASCADE: readonly string[] = getGeminiModelCascade();
export const GEMINI_MODEL: string = GEMINI_MODEL_CASCADE[0];

export type GeminiCascadeModel = string;

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_COOLDOWN_MS = 60_000;
const MIN_COOLDOWN_MS = 5_000;
const MAX_COOLDOWN_MS = 10 * 60_000;
const TRANSIENT_COOLDOWN_MS = 30_000;
const NOT_FOUND_COOLDOWN_MS = 60 * 60_000;
/** Network failure or a non-429/503 server error: the whole chain rests briefly. */
const FAILURE_COOLDOWN_MS = 30_000;
/** 401/403: the key is wrong or revoked, so every model would fail the same way. */
const AUTH_COOLDOWN_MS = 10 * 60_000;
const SHORT_RETRY_HINT_MS = 3_000;
const BACKOFF_BASE_MS = 600;
const BACKOFF_CAP_MS = 8_000;
const DEFAULT_TOTAL_BUDGET_MS = 40_000;

type CooldownReason = "rate_limited" | "not_found" | "unavailable";
interface Cooldown {
  readonly until: number;
  readonly reason: CooldownReason;
}

/** The key a web request brings: the user's own, or null when they have not added one. */
const keyScope = new AsyncLocalStorage<{ key: string | null; tag: string }>();

/** Runs `fn` with this request's Gemini key; every call inside uses it (and only it). */
export function runWithGeminiKey<T>(key: string | null, fn: () => T): T {
  const clean = key?.trim() || null;
  const tag = clean ? createHash("sha256").update(clean).digest("hex").slice(0, 12) : "none";
  return keyScope.run({ key: clean, tag }, fn);
}

/** Cooldowns are per key: one user's exhausted quota must not switch the AI off for others. */
function slot(model: string): string {
  return `${keyScope.getStore()?.tag ?? "env"}|${model}`;
}

const cooldowns = new Map<string, Cooldown>();
/** Consecutive timeout / network / 5xx failures per model (a single blip must not take a model out). */
const failures = new Map<string, { count: number; last: number }>();
/** Models that rejected thinkingConfig with a 400: they are called without it from then on. */
const noThinkingConfig = new Set<string>();
let lastSuccessfulModel: string = GEMINI_MODEL;

/** Test seam: replace the sleep/random sources. */
const runtime = {
  sleep: (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms)),
  random: (): number => Math.random(),
};

export function __setGeminiRuntimeForTests(
  hooks: Partial<{ sleep: (ms: number) => Promise<void>; random: () => number }>,
): void {
  if (hooks.sleep) runtime.sleep = hooks.sleep;
  if (hooks.random) runtime.random = hooks.random;
}

export function __resetGeminiStateForTests(): void {
  cooldowns.clear();
  failures.clear();
  noThinkingConfig.clear();
  lastSuccessfulModel = getGeminiModelCascade()[0];
  runtime.sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  runtime.random = () => Math.random();
}

export interface GeminiInlineData {
  readonly mimeType: string;
  readonly data: string;
}

export interface CallGeminiJsonOptions {
  readonly systemPrompt?: string;
  readonly userPrompt: string;
  readonly inlineData?: GeminiInlineData;
  readonly responseSchema?: Record<string, unknown>;
  readonly thinkingBudget?: number;
  readonly maxOutputTokens?: number;
  readonly temperature?: number;
  readonly timeoutMs?: number;
}

export interface CallGeminiTextOptions {
  readonly systemPrompt?: string;
  readonly userPrompt: string;
  readonly thinkingBudget?: number;
  readonly maxOutputTokens?: number;
  readonly temperature?: number;
  readonly timeoutMs?: number;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

/** Operator kill switch: OVERSEAS_LLM=off blocks every model call regardless of keys. */
export function isLlmKillSwitchOn(): boolean {
  return process.env.OVERSEAS_LLM?.trim().toLowerCase() === "off";
}

export function getGeminiApiKey(): string | null {
  if (isLlmKillSwitchOn()) return null;
  const scoped = keyScope.getStore();
  if (scoped) return scoped.key;
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function hasLiveGeminiKey(): boolean {
  return getGeminiApiKey() !== null;
}

/**
 * True when a live Gemini key is configured and we are outside deterministic Vitest unit runs.
 */
export function isLiveLlmEnabled(): boolean {
  return hasLiveGeminiKey() && process.env.VITEST !== "true";
}

export function getLastSuccessfulGeminiModel(): string {
  return lastSuccessfulModel;
}

function activeCooldown(model: string, now: number): Cooldown | null {
  const entry = cooldowns.get(slot(model));
  if (!entry) return null;
  if (now >= entry.until) {
    cooldowns.delete(slot(model));
    return null;
  }
  return entry;
}

function setCooldown(model: string, ms: number, reason: CooldownReason): void {
  const prev = cooldowns.get(slot(model));
  const until = Date.now() + ms;
  if (prev && prev.until > until) return;
  cooldowns.set(slot(model), { until, reason });
}

const FAILURE_WINDOW_MS = 60_000;
const FAILURES_BEFORE_LONG_COOLDOWN = 3;
const SHORT_FAILURE_COOLDOWN_MS = 5_000;

/** Counts a transient failure: first ones cool the model only briefly, repeated ones for longer. */
function noteTransientFailure(model: string): void {
  const now = Date.now();
  const prev = failures.get(slot(model));
  const count = prev && now - prev.last < FAILURE_WINDOW_MS ? prev.count + 1 : 1;
  failures.set(slot(model), { count, last: now });
  setCooldown(
    model,
    count >= FAILURES_BEFORE_LONG_COOLDOWN ? FAILURE_COOLDOWN_MS : SHORT_FAILURE_COOLDOWN_MS,
    "unavailable",
  );
}

function getCandidateModels(): readonly string[] {
  const now = Date.now();
  return getGeminiModelCascade().filter((model) => activeCooldown(model, now) === null);
}

export interface GeminiHealth {
  /** A key is configured and the kill switch is off. */
  readonly configured: boolean;
  /** Every model in the chain is cooling down: calls return null instantly. */
  readonly offline: boolean;
  readonly retryAfterMs: number;
  readonly models: ReadonlyArray<{
    readonly model: string;
    readonly coolingDown: boolean;
    readonly reason: CooldownReason | null;
    readonly retryAfterMs: number;
  }>;
}

export function getGeminiHealth(): GeminiHealth {
  const now = Date.now();
  const models = getGeminiModelCascade().map((model) => {
    const c = activeCooldown(model, now);
    return {
      model,
      coolingDown: c !== null,
      reason: c?.reason ?? null,
      retryAfterMs: c ? c.until - now : 0,
    };
  });
  const configured = hasLiveGeminiKey();
  const offline = configured && models.length > 0 && models.every((m) => m.coolingDown);
  const retryAfterMs = offline ? Math.min(...models.map((m) => m.retryAfterMs)) : 0;
  return { configured, offline, retryAfterMs, models };
}

/** True when a key exists but every cascade model is cooling down. */
export function isGeminiOffline(): boolean {
  return getGeminiHealth().offline;
}

/** Parses `google.rpc.RetryInfo.retryDelay` ("20s", "20.5s") or "retry in 20.3s" prose. */
export function parseRetryDelayMs(body: unknown): number | null {
  const parseSeconds = (raw: unknown): number | null => {
    if (typeof raw !== "string") return null;
    const m = raw.trim().match(/^(\d+(?:\.\d+)?)s$/i);
    return m ? Math.round(Number(m[1]) * 1000) : null;
  };
  if (!body || typeof body !== "object") return null;
  const err = (body as { error?: { details?: unknown; message?: unknown } }).error;
  if (!err || typeof err !== "object") return null;
  if (Array.isArray(err.details)) {
    for (const d of err.details) {
      if (d && typeof d === "object") {
        const ms = parseSeconds((d as { retryDelay?: unknown }).retryDelay);
        if (ms !== null) return ms;
      }
    }
  }
  if (typeof err.message === "string") {
    const m = err.message.match(/retry in (\d+(?:\.\d+)?)\s*s/i);
    if (m) return Math.round(Number(m[1]) * 1000);
  }
  return null;
}

/** Full jitter: random(0, min(cap, base * 2^attempt)). */
export function fullJitterDelayMs(attempt: number, random: () => number = runtime.random): number {
  const ceiling = Math.min(BACKOFF_CAP_MS, BACKOFF_BASE_MS * 2 ** attempt);
  return Math.floor(random() * ceiling);
}

function normalizeInlineMimeType(mimeType: string): string {
  const lower = mimeType.trim().toLowerCase();
  if (lower === "image/jpg") return "image/jpeg";
  return lower || "application/octet-stream";
}

function stripDataUrlPrefix(raw: string): string {
  const trimmed = raw.trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

function extractTextFromResponse(data: GeminiGenerateResponse): string {
  const parts = data.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return "";
  return parts
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

function parseJsonPayload<T>(rawText: string): T | null {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return null;

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // Fallback: extract outermost JSON object or array
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[0]) as T;
      } catch {
        // continue
      }
    }
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) {
      try {
        return JSON.parse(arrMatch[0]) as T;
      } catch {
        // continue
      }
    }
    return null;
  }
}

function buildGeneratePayload(
  model: string,
  options: {
    systemPrompt?: string;
    userPrompt: string;
    inlineData?: GeminiInlineData;
    responseSchema?: Record<string, unknown>;
    thinkingBudget?: number;
    maxOutputTokens: number;
    temperature: number;
  },
  mode: "json" | "text",
): Record<string, unknown> {
  const isGemma = model.startsWith("gemma-");
  const isGemini25 = model.startsWith("gemini-2.5-");
  const systemText = options.systemPrompt?.trim() ?? "";

  const parts: Array<Record<string, unknown>> = [];
  if (options.inlineData && options.inlineData.data.trim().length > 0) {
    const cleanData = stripDataUrlPrefix(options.inlineData.data);
    if (cleanData.length > 0 && cleanData.length < 7_500_000) {
      parts.push({
        inlineData: {
          mimeType: normalizeInlineMimeType(options.inlineData.mimeType),
          data: cleanData,
        },
      });
    }
  }

  let effectiveUserPrompt = options.userPrompt;
  if (isGemma) {
    const blocks: string[] = [];
    if (systemText) {
      blocks.push(`Instructions:\n${systemText}`);
    }
    blocks.push(options.userPrompt);
    if (mode === "json") {
      blocks.push("Output ONLY a single valid JSON object with no markdown fences or commentary.");
    }
    effectiveUserPrompt = blocks.join("\n\n");
  }
  parts.push({ text: effectiveUserPrompt });

  const generationConfig: Record<string, unknown> = {
    temperature: options.temperature,
    maxOutputTokens: options.maxOutputTokens,
  };

  if (mode === "json" && !isGemma) {
    generationConfig.responseMimeType = "application/json";
    if (options.responseSchema) {
      generationConfig.responseSchema = options.responseSchema;
    }
  }

  if (isGemini25) {
    generationConfig.thinkingConfig = {
      thinkingBudget: options.thinkingBudget ?? 0,
    };
  } else if (/^gemini-3/.test(model) && !isGemma && !noThinkingConfig.has(model)) {
    // 3.x thinking tokens count toward maxOutputTokens, so the default level can eat the whole
    // reply budget. "minimal" is the lowest documented level (not supported on gemini-3.8-flash: "low").
    generationConfig.thinkingConfig = {
      thinkingLevel: model.startsWith("gemini-3.8") ? "low" : "minimal",
    };
  }

  const payload: Record<string, unknown> = {
    contents: [{ role: "user", parts }],
    generationConfig,
  };

  if (!isGemma && systemText.length > 0) {
    payload.systemInstruction = {
      parts: [{ text: systemText }],
    };
  }

  return payload;
}

type CallMode = "json" | "text";

interface CascadeInput {
  readonly systemPrompt?: string;
  readonly userPrompt: string;
  readonly inlineData?: GeminiInlineData;
  readonly responseSchema?: Record<string, unknown>;
  readonly thinkingBudget?: number;
  readonly maxOutputTokens: number;
  readonly temperature: number;
  readonly timeoutMs: number;
  readonly totalBudgetMs?: number;
}

function warn(message: string): void {
  if (process.env.VITEST !== "true") console.warn(`[gemini-client] ${message}`);
}

const loggedNotFound = new Set<string>();

async function readErrorBody(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Walks the cascade. 404 -> long cooldown; 429 -> cooldown from retryDelay (else 60 s), one same-model
 * retry only when the hint is short; 503 -> one full-jitter retry then a short cooldown. Never exceeds
 * `totalBudgetMs`. Authenticates via `x-goog-api-key` (the key never appears in URLs or logs).
 */
async function runCascade<T>(
  mode: CallMode,
  input: CascadeInput,
  parse: (rawText: string) => T | null,
): Promise<T | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const candidates = getCandidateModels();
  if (candidates.length === 0) return null;

  const startedAt = Date.now();
  const budget = input.totalBudgetMs ?? DEFAULT_TOTAL_BUDGET_MS;

  for (const model of candidates) {
    if (Date.now() - startedAt >= budget) return null;
    let payload = buildGeneratePayload(model, input, mode);
    const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      let retryDelay: number | null = null;
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(input.timeoutMs),
        });

        if (res.ok) {
          const data = (await res.json()) as GeminiGenerateResponse;
          const parsed = parse(extractTextFromResponse(data));
          if (parsed !== null) {
            failures.delete(slot(model));
            lastSuccessfulModel = model;
            return parsed;
          }
          break;
        }

        if (res.status === 404) {
          setCooldown(model, NOT_FOUND_COOLDOWN_MS, "not_found");
          if (!loggedNotFound.has(model)) {
            loggedNotFound.add(model);
            warn(`${mode} model=${model} status=404 (skipped for hours; run scripts/probe-gemini-models.ts)`);
          }
          break;
        }

        if (res.status === 429) {
          const hint = parseRetryDelayMs(await readErrorBody(res));
          if (hint !== null && hint <= SHORT_RETRY_HINT_MS && attempt === 0) {
            retryDelay = Math.max(hint, 250) + fullJitterDelayMs(0);
          } else {
            const ms =
              hint === null
                ? DEFAULT_COOLDOWN_MS
                : Math.min(MAX_COOLDOWN_MS, Math.max(MIN_COOLDOWN_MS, hint));
            setCooldown(model, ms, "rate_limited");
            break;
          }
        } else if (res.status === 503) {
          if (attempt === 0) {
            retryDelay = fullJitterDelayMs(attempt);
          } else {
            setCooldown(model, TRANSIENT_COOLDOWN_MS, "unavailable");
            break;
          }
        } else if (res.status === 401 || res.status === 403) {
          // A bad or revoked key fails every model alike: cool the whole chain for minutes so it does
          // not try each model on every request, and the offline flag trips.
          warn(`${mode} model=${model} status=${res.status} (check GEMINI_API_KEY)`);
          for (const m of candidates) setCooldown(m, AUTH_COOLDOWN_MS, "unavailable");
          return null;
        } else if (res.status === 400 && !noThinkingConfig.has(model) && "thinkingConfig" in (payload.generationConfig as Record<string, unknown>)) {
          // The model may not accept this thinkingConfig shape: retry once without it.
          noThinkingConfig.add(model);
          warn(`${mode} model=${model} status=400 (retrying without thinkingConfig)`);
          payload = buildGeneratePayload(model, input, mode);
          continue;
        } else {
          // 500 and other errors: count against this model only and move on to the next one.
          warn(`${mode} model=${model} status=${res.status}`);
          noteTransientFailure(model);
          break;
        }
      } catch (err) {
        // Timeout or network error on one model: brief cooldown for that model only, then try the next.
        warn(`${mode} model=${model} error=${err instanceof Error ? err.name : "UnknownError"}`);
        noteTransientFailure(model);
        break;
      }

      if (retryDelay === null || Date.now() - startedAt + retryDelay >= budget) {
        if (retryDelay !== null) setCooldown(model, TRANSIENT_COOLDOWN_MS, "unavailable");
        break;
      }
      await runtime.sleep(retryDelay);
    }
  }

  return null;
}

/** Strict JSON output through the cascade. Returns null when no model produced parseable JSON. */
export async function callGeminiJson<T>(options: CallGeminiJsonOptions): Promise<T | null> {
  return runCascade<T>(
    "json",
    {
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
      inlineData: options.inlineData,
      responseSchema: options.responseSchema,
      thinkingBudget: options.thinkingBudget,
      maxOutputTokens: options.maxOutputTokens ?? 450,
      temperature: options.temperature ?? 0.2,
      timeoutMs: options.timeoutMs ?? 8000,
    },
    (raw) => parseJsonPayload<T>(raw),
  );
}

/** Concise natural-language synthesis through the cascade. */
export async function callGeminiText(options: CallGeminiTextOptions): Promise<string | null> {
  return runCascade<string>(
    "text",
    {
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
      thinkingBudget: options.thinkingBudget,
      maxOutputTokens: options.maxOutputTokens ?? 320,
      temperature: options.temperature ?? 0.35,
      timeoutMs: options.timeoutMs ?? 8000,
    },
    (raw) => (raw.length > 0 ? raw : null),
  );
}
