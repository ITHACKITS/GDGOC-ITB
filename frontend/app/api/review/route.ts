import { withRequestGeminiKey } from "@/frontend/lib/gemini-key";
import {
  enforceRateLimit,
  requireUserSession,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import type { AppLanguage } from "@/lib/i18n/use-language";
import { AGENT_SKILLS } from "@/lib/agents/agent-skills";
import {
  GEMINI_MODEL,
  callGeminiText,
  isLiveLlmEnabled,
} from "@/lib/agents/gemini-client";
import { reviewSavedPlan } from "@/lib/agents/reducer";
import { PlanSnapshotSchema, type OfficeEvent } from "@/lib/agents/types";

export const maxDuration = 60;

const MAX_BODY_BYTES = 100_000;

function normalizeLang(raw: unknown): AppLanguage {
  return raw === "id" ? "id" : "en";
}

function sanitizeReviewNarrative(text: string): string {
  return text
    .replace(/%/g, " percent")
    .replace(/\beligible\b/gi, "qualified")
    .replace(/\b(?:guaranteed|accepted|rejected)\b/gi, "reviewed")
    .replace(/\s+/g, " ")
    .trim();
}

// AI runs on the caller's own Gemini key (set in their profile); without one it stays offline.
export async function POST(request: Request): Promise<Response> {
  return withRequestGeminiKey(request, () => handlePost(request));
}

async function handlePost(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireUserSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "api-review", 30, 60_000);
  if (rateErr) return rateErr;

  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_BODY" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (rawText.length > MAX_BODY_BYTES) {
    return Response.json(
      { ok: false, error: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers: { "Cache-Control": "no-store" } },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return Response.json(
      { ok: false, error: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const rawPlan = body.plan ?? body;
  const parsedPlan = PlanSnapshotSchema.safeParse(rawPlan);
  if (!parsedPlan.success) {
    return Response.json(
      { ok: false, error: "INVALID_PLAN_SNAPSHOT" },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const lang = normalizeLang(body.lang);
  const today =
    typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
      ? body.today
      : new Date().toISOString().slice(0, 10);

  const { events, report } = reviewSavedPlan(parsedPlan.data, today);
  const liveGemini = isLiveLlmEnabled();
  const encoder = new TextEncoder();

  if (!liveGemini) {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(": ping\n\n"));
        for (const ev of events) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
        }
        controller.close();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store",
        Connection: "keep-alive",
      },
    });
  }

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendEvent = (ev: OfficeEvent) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(ev)}\n\n`));
      };

      try {
        controller.enqueue(encoder.encode(": ping\n\n"));

        for (const ev of events) {
          if (ev.type === "task") {
            sendEvent({ ...ev, mode: "live" });
          } else if (ev.type !== "done") {
            sendEvent(ev);
          }
        }

        const startMs = Date.now();
        const aiRaw = await callGeminiText({
          systemPrompt: [
            AGENT_SKILLS.postmaster.systemPrompt(lang),
            "Give a crisp 1-2 sentence action recommendation based strictly on the saved plan review.",
          ].join(" "),
          userPrompt: JSON.stringify({
            planName: parsedPlan.data.name,
            focusSchemeId: parsedPlan.data.focusSchemeId,
            changedCount: report.changed.length,
            changedSources: report.changed.map((c) => c.sourceId),
            topMissing: report.missing.slice(0, 4).map((m) => ({
              kind: m.kind,
              label: m.label,
              date: m.date,
            })),
            nextStep: report.next,
          }),
          maxOutputTokens: 160,
          temperature: 0.25,
          timeoutMs: 5500,
        });

        const safeAiRec = aiRaw ? sanitizeReviewNarrative(aiRaw) : null;
        const enrichedReport = {
          ...report,
          ...(safeAiRec
            ? {
                aiRecommendation: safeAiRec,
                summaryText: sanitizeReviewNarrative(
                  `${report.summaryText} ${safeAiRec}`,
                ),
              }
            : {}),
          mode: "live" as const,
          model: GEMINI_MODEL,
        };

        sendEvent({
          type: "done",
          agent: "postmaster",
          ms: Math.max(25, Date.now() - startMs),
          result: enrichedReport,
        });
      } catch {
        const finalDone = events.at(-1);
        if (finalDone) sendEvent(finalDone);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store",
      Connection: "keep-alive",
    },
  });
}
