/**
 * Live Google Gemini / Gemma server client with automatic model fallback cascade
 * and 60-second per-model rate-limit cooldown.
 * Reads `process.env.GEMINI_API_KEY` at runtime — never hardcodes credentials.
 */

export const GEMINI_MODEL = "gemini-2.5-flash";

export const GEMINI_MODEL_CASCADE = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemma-4-26b-a4b-it",
] as const;

export type GeminiCascadeModel = (typeof GEMINI_MODEL_CASCADE)[number];

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const RATE_LIMIT_COOLDOWN_MS = 60_000;

const rateLimitedUntil = new Map<string, number>();
let lastSuccessfulModel: string = GEMINI_MODEL;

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

export function getGeminiApiKey(): string | null {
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

function isModelCoolingDown(model: string, now: number): boolean {
  const until = rateLimitedUntil.get(model);
  if (until === undefined) return false;
  if (now >= until) {
    rateLimitedUntil.delete(model);
    return false;
  }
  return true;
}

function markModelRateLimited(model: string): void {
  rateLimitedUntil.set(model, Date.now() + RATE_LIMIT_COOLDOWN_MS);
}

function getCandidateModels(): readonly string[] {
  const now = Date.now();
  return GEMINI_MODEL_CASCADE.filter((model) => !isModelCoolingDown(model, now));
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

/**
 * Calls live Gemini/Gemma cascade with strict JSON output and automatic fallback
 * on 429/503/404/timeout (with 60-second rate-limit cooldown per model).
 * Authenticates via `x-goog-api-key` header (never leaks API key in URLs/logs).
 */
export async function callGeminiJson<T>(
  options: CallGeminiJsonOptions,
): Promise<T | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const candidates = getCandidateModels();
  if (candidates.length === 0) return null;

  const maxOutputTokens = options.maxOutputTokens ?? 450;
  const temperature = options.temperature ?? 0.2;
  const timeoutMs = options.timeoutMs ?? 8000;

  for (const model of candidates) {
    const payload = buildGeneratePayload(
      model,
      {
        systemPrompt: options.systemPrompt,
        userPrompt: options.userPrompt,
        inlineData: options.inlineData,
        responseSchema: options.responseSchema,
        thinkingBudget: options.thinkingBudget,
        maxOutputTokens,
        temperature,
      },
      "json",
    );

    try {
      const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.status === 429 || res.status === 503) {
        markModelRateLimited(model);
        continue;
      }

      if (!res.ok) {
        if (process.env.VITEST !== "true") {
          console.warn(`[gemini-client] json model=${model} status=${res.status}`);
        }
        continue;
      }

      const data = (await res.json()) as GeminiGenerateResponse;
      const rawText = extractTextFromResponse(data);
      const parsed = parseJsonPayload<T>(rawText);
      if (parsed !== null) {
        lastSuccessfulModel = model;
        return parsed;
      }
    } catch (err) {
      if (process.env.VITEST !== "true") {
        const errName = err instanceof Error ? err.name : "UnknownError";
        console.warn(`[gemini-client] json model=${model} error=${errName}`);
      }
      continue;
    }
  }

  return null;
}

/**
 * Calls live Gemini/Gemma cascade for concise natural-language synthesis with
 * automatic fallback on 429/503/404/timeout.
 */
export async function callGeminiText(
  options: CallGeminiTextOptions,
): Promise<string | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const candidates = getCandidateModels();
  if (candidates.length === 0) return null;

  const maxOutputTokens = options.maxOutputTokens ?? 320;
  const temperature = options.temperature ?? 0.35;
  const timeoutMs = options.timeoutMs ?? 8000;

  for (const model of candidates) {
    const payload = buildGeneratePayload(
      model,
      {
        systemPrompt: options.systemPrompt,
        userPrompt: options.userPrompt,
        thinkingBudget: options.thinkingBudget,
        maxOutputTokens,
        temperature,
      },
      "text",
    );

    try {
      const url = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });

      if (res.status === 429 || res.status === 503) {
        markModelRateLimited(model);
        continue;
      }

      if (!res.ok) {
        if (process.env.VITEST !== "true") {
          console.warn(`[gemini-client] text model=${model} status=${res.status}`);
        }
        continue;
      }

      const data = (await res.json()) as GeminiGenerateResponse;
      const text = extractTextFromResponse(data);
      if (text.length > 0) {
        lastSuccessfulModel = model;
        return text;
      }
    } catch (err) {
      if (process.env.VITEST !== "true") {
        const errName = err instanceof Error ? err.name : "UnknownError";
        console.warn(`[gemini-client] text model=${model} error=${errName}`);
      }
      continue;
    }
  }

  return null;
}
