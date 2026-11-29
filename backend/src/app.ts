import type { IncomingMessage, ServerResponse } from "node:http";
import { isLiveLlmEnabled } from "./agents/gemini-client";
import { getDatasetMeta } from "./data/catalogue";
import { createEmptyDossier } from "./data/empty-dossier";
import type { Dossier } from "./data/schemas";
import {
  handleChatTurn,
  reviewSavedPlan,
  runDeterministicAgents,
} from "./agents/reducer";
import { PlanSnapshotSchema, StartAnswersSchema } from "./agents/types";

export const ALLOWED_ORIGINS = new Set<string>([
  "http://localhost:3000",
  "http://localhost:3005",
  "http://localhost:3100",
]);

const MAX_BODY_BYTES = 100_000;

function applyCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  res.setHeader("Cache-Control", "no-store");
}

function readRequestBody(req: IncomingMessage): Promise<{ ok: true; raw: string } | { ok: false; status: number; error: string }> {
  return new Promise((resolve) => {
    let raw = "";
    let tooLarge = false;
    req.setEncoding("utf-8");
    req.on("data", (chunk: string) => {
      if (tooLarge) return;
      raw += chunk;
      if (raw.length > MAX_BODY_BYTES) {
        tooLarge = true;
        resolve({ ok: false, status: 413, error: "PAYLOAD_TOO_LARGE" });
      }
    });
    req.on("end", () => {
      if (!tooLarge) {
        resolve({ ok: true, raw });
      }
    });
    req.on("error", () => {
      if (!tooLarge) {
        resolve({ ok: false, status: 400, error: "INVALID_BODY" });
      }
    });
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

export async function handleBackendRequest(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const url = new URL(req.url ?? "/", "http://localhost:4000");

  if (req.method === "GET" && (url.pathname === "/health" || url.pathname === "/api/health")) {
    const meta = getDatasetMeta();
    sendJson(res, 200, {
      ok: true,
      service: "@overseas/backend",
      dataset: meta.dataVersion,
      dataHash: meta.shortHash,
      mode: isLiveLlmEnabled() ? "live" : "simulated",
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/run") {
    const bodyRead = await readRequestBody(req);
    if (!bodyRead.ok) {
      sendJson(res, bodyRead.status, { ok: false, error: bodyRead.error });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(bodyRead.raw) as Record<string, unknown>;
    } catch {
      sendJson(res, 400, { ok: false, error: "INVALID_JSON" });
      return;
    }

    const cvText =
      typeof parsed.cvText === "string" && parsed.cvText.trim().length > 0
        ? parsed.cvText
        : undefined;
    const consent = parsed.consent === true;

    if (cvText !== undefined && !consent) {
      sendJson(res, 400, {
        ok: false,
        error: "CONSENT_REQUIRED",
        message: "Consent is required before processing CV text.",
      });
      return;
    }

    const answersParse = StartAnswersSchema.safeParse(
      parsed.answers ?? {
        destination: "ANY",
        degree: "Master",
        startYear: 2027,
      },
    );
    if (!answersParse.success) {
      sendJson(res, 400, { ok: false, error: "INVALID_ANSWERS" });
      return;
    }

    const today =
      typeof parsed.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.today)
        ? parsed.today
        : new Date().toISOString().slice(0, 10);
    const mode: "live" | "simulated" = isLiveLlmEnabled()
      ? "live"
      : "simulated";
    const dossier = parsed.dossier as Dossier | undefined;

    const { events } = runDeterministicAgents(
      answersParse.data,
      dossier,
      cvText,
      today,
      { mode },
    );

    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Connection", "keep-alive");

    res.write(": ping\n\n");
    for (const ev of events) {
      res.write(`data: ${JSON.stringify(ev)}\n\n`);
    }
    res.end();
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/chat") {
    const bodyRead = await readRequestBody(req);
    if (!bodyRead.ok) {
      sendJson(res, bodyRead.status, { ok: false, error: bodyRead.error });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(bodyRead.raw) as Record<string, unknown>;
    } catch {
      sendJson(res, 400, { ok: false, error: "INVALID_JSON" });
      return;
    }

    if (typeof parsed.cvText === "string" && parsed.cvText.trim().length > 0) {
      sendJson(res, 400, {
        ok: false,
        error: "CV_TEXT_FORBIDDEN_IN_CHAT",
      });
      return;
    }

    const message = typeof parsed.message === "string" ? parsed.message : "";
    const tabId = typeof parsed.tabId === "string" ? parsed.tabId : "inspector";
    const focusSchemeId =
      typeof parsed.focusSchemeId === "string" ? parsed.focusSchemeId : "chevening";
    const dossier = (parsed.dossier as Dossier | undefined) ?? createEmptyDossier();
    const planSchemeIds = Array.isArray(parsed.planSchemeIds)
      ? (parsed.planSchemeIds as string[])
      : [focusSchemeId];
    const chosenActionIds = Array.isArray(parsed.chosenActionIds)
      ? (parsed.chosenActionIds as string[])
      : [];
    const baseHash =
      typeof parsed.baseHash === "string" ? parsed.baseHash : undefined;

    const out = handleChatTurn({
      message,
      tabId,
      dossier,
      focusSchemeId,
      planSchemeIds,
      chosenActionIds,
      baseHash,
    });
    sendJson(res, 200, out);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/review") {
    const bodyRead = await readRequestBody(req);
    if (!bodyRead.ok) {
      sendJson(res, bodyRead.status, { ok: false, error: bodyRead.error });
      return;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(bodyRead.raw) as Record<string, unknown>;
    } catch {
      sendJson(res, 400, { ok: false, error: "INVALID_JSON" });
      return;
    }

    const planResult = PlanSnapshotSchema.safeParse(parsed.plan ?? parsed);
    if (!planResult.success) {
      sendJson(res, 400, { ok: false, error: "INVALID_PLAN_SNAPSHOT" });
      return;
    }

    const today =
      typeof parsed.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.today)
        ? parsed.today
        : new Date().toISOString().slice(0, 10);

    const { events } = reviewSavedPlan(planResult.data, today);
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Connection", "keep-alive");

    res.write(": ping\n\n");
    for (const ev of events) {
      res.write(`data: ${JSON.stringify(ev)}\n\n`);
    }
    res.end();
    return;
  }

  sendJson(res, 404, { ok: false, error: "NOT_FOUND" });
}
