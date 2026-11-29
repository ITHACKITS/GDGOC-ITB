import {
  createInitialOfficeState,
  handleChatTurn,
  reduceOfficeEvent,
  reviewSavedPlan,
  runDeterministicAgents,
  type HandleChatTurnInput,
  type HandleChatTurnOutput,
} from "@/lib/agents/reducer";
import type {
  AgentOutputsBundle,
  Dossier,
  OfficeEvent,
  OfficeRunState,
  PlanReviewReport,
  PlanSnapshot,
  StartAnswers,
} from "@/lib/agents/types";

export interface InMemoryOfficeSession {
  answers: StartAnswers;
  dossier: Dossier;
  cvText?: string;
  consent: boolean;
  focusSchemeId: string;
  state: OfficeRunState;
  outputs: AgentOutputsBundle;
  chosenActionIds: string[];
  doneStopIds: string[];
  savedPlanId?: string | null;
}

let activeMemorySession: InMemoryOfficeSession | null = null;

export function getActiveOfficeSession(): InMemoryOfficeSession | null {
  return activeMemorySession;
}

export function setActiveOfficeSession(
  session: InMemoryOfficeSession | null,
): void {
  activeMemorySession = session;
}

export function clearInMemoryCv(): void {
  if (activeMemorySession) {
    activeMemorySession = {
      ...activeMemorySession,
      cvText: undefined,
    };
  }
}

function getApiBaseUrl(): string {
  if (
    typeof process !== "undefined" &&
    process.env &&
    process.env.NEXT_PUBLIC_API_URL
  ) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "");
  }
  return "";
}

export function parseSseChunk(buffer: string): {
  events: OfficeEvent[];
  remaining: string;
} {
  const events: OfficeEvent[] = [];
  const blocks = buffer.split(/\r?\n\r?\n/);
  const remaining = blocks.pop() ?? "";

  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(":")) {
        // SSE comment / heartbeat `: ping`
        continue;
      }
      if (trimmed.startsWith("data:")) {
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr) as OfficeEvent;
          events.push(parsed);
        } catch {
          // Ignore malformed frame
        }
      }
    }
  }

  return { events, remaining };
}

export interface StreamRunOptions {
  readonly answers: StartAnswers;
  readonly dossier?: Dossier;
  readonly cvText?: string;
  readonly consent?: boolean;
  readonly today?: string;
  readonly signal?: AbortSignal;
  readonly beatMs?: number;
  readonly onEvent?: (event: OfficeEvent, nextState: OfficeRunState) => void;
}

/**
 * Streams Agent Office events from `POST /api/run` over fetch SSE (`my critic.md` §c Screen 4 & §f2).
 * Automatically falls back to local deterministic replay (`mode: "simulated"`) if the server is unreachable.
 */
export async function streamOfficeRun(
  options: StreamRunOptions,
): Promise<{
  ok: true;
  state: OfficeRunState;
  events: OfficeEvent[];
  fallbackUsed: boolean;
}> {
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}/api/run`;

  let state = createInitialOfficeState("simulated");
  const collected: OfficeEvent[] = [];

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: options.answers,
        dossier: options.dossier,
        ...(options.cvText ? { cvText: options.cvText } : {}),
        consent: options.consent ?? true,
        today,
      }),
      signal: options.signal,
    });

    if (!res.ok || !res.body) {
      throw new Error(`HTTP_${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, remaining } = parseSseChunk(buffer);
      buffer = remaining;
      for (const ev of events) {
        collected.push(ev);
        state = reduceOfficeEvent(state, ev);
        options.onEvent?.(ev, state);
        if (options.beatMs && options.beatMs > 0) {
          await new Promise((r) => setTimeout(r, options.beatMs));
        }
      }
    }

    if (buffer.trim()) {
      const { events } = parseSseChunk(buffer + "\n\n");
      for (const ev of events) {
        collected.push(ev);
        state = reduceOfficeEvent(state, ev);
        options.onEvent?.(ev, state);
      }
    }

    if (collected.length > 0) {
      return { ok: true, state, events: collected, fallbackUsed: false };
    }
  } catch (err) {
    if (options.signal?.aborted) {
      throw err;
    }
  }

  // Fallback to local deterministic replay stream
  const local = runDeterministicAgents(
    options.answers,
    options.dossier,
    options.cvText,
    today,
    { mode: "simulated" },
  );

  for (const ev of local.events) {
    collected.push(ev);
    state = reduceOfficeEvent(state, ev);
    options.onEvent?.(ev, state);
  }

  return {
    ok: true,
    state,
    events: collected,
    fallbackUsed: true,
  };
}

export async function requestPlanReview(
  plan: PlanSnapshot,
  options: {
    today?: string;
    signal?: AbortSignal;
    onEvent?: (event: OfficeEvent) => void;
  } = {},
): Promise<{
  events: OfficeEvent[];
  report: PlanReviewReport;
  fallbackUsed: boolean;
}> {
  const today = options.today ?? new Date().toISOString().slice(0, 10);
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}/api/review`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan, today }),
      signal: options.signal,
    });

    if (res.ok && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const collected: OfficeEvent[] = [];
      let finalReport: PlanReviewReport | null = null;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const { events, remaining } = parseSseChunk(buffer);
        buffer = remaining;
        for (const ev of events) {
          collected.push(ev);
          options.onEvent?.(ev);
          if (ev.type === "done" && ev.agent === "postmaster" && ev.result) {
            finalReport = ev.result as PlanReviewReport;
          }
        }
      }

      if (finalReport) {
        return {
          events: collected,
          report: finalReport,
          fallbackUsed: false,
        };
      }
    }
  } catch {
    // Fallback to local deterministic review below
  }

  const local = reviewSavedPlan(plan, today);
  for (const ev of local.events) {
    options.onEvent?.(ev);
  }
  return {
    events: local.events,
    report: local.report,
    fallbackUsed: true,
  };
}

export async function requestChatTurn(
  input: HandleChatTurnInput,
): Promise<HandleChatTurnOutput> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}/api/chat`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.ok) {
      return (await res.json()) as HandleChatTurnOutput;
    }
  } catch {
    // Fallback to local deterministic replay turn
  }
  return handleChatTurn(input);
}
