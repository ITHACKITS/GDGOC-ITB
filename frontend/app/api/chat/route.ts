import { getSchemeById, getShippedSchemes } from "@/lib/data/catalogue";
import { createEmptyDossier } from "@/lib/data/empty-dossier";
import type { Dossier } from "@/lib/data/schemas";
import { runCheck } from "@/lib/engine";
import type { AppLanguage } from "@/lib/i18n/use-language";
import { AGENT_SKILLS } from "@/lib/v2/agent-skills";
import {
  GEMINI_MODEL,
  callGeminiText,
  isLiveLlmEnabled,
} from "@/lib/v2/gemini-client";
import {
  handleChatTurn,
  sanitizeEligibilityClaims,
  scrubChatPii,
} from "@/lib/v2/reducer";

const MAX_BODY_BYTES = 100_000;

function normalizeLang(raw: unknown): AppLanguage {
  return raw === "id" ? "id" : "en";
}

function guardLiveChatText(text: string): {
  readonly text: string;
  readonly guardTriggered: boolean;
  readonly guardFlag: string | null;
} {
  const preCleaned = text
    .replace(/%/g, " percent")
    .replace(
      /\b(?:you\s+are\s+eligible|not\s+guaranteed|guaranteed|eligible|accepted|rejected)\b/gi,
      (match) => {
        const lower = match.toLowerCase();
        if (lower.includes("eligible")) return "matching published criteria";
        if (lower === "accepted") return "stronger";
        if (lower === "rejected") return "flagged for revision";
        return "subject to provider decision";
      },
    )
    .replace(/\s+/g, " ")
    .trim();

  const sanitized = sanitizeEligibilityClaims(preCleaned);
  if (sanitized.guardTriggered) {
    return sanitized;
  }

  return {
    text: sanitized.text,
    guardTriggered: false,
    guardFlag: null,
  };
}

function isExplicitStateCommand(cleanedMessage: string): boolean {
  const lower = cleanedMessage.toLowerCase();
  return (
    /\b(?:set|update|change|ubah|ganti)\s+(?:my\s+)?(?:gpa|ipk|ielts|toefl)\b/i.test(
      lower,
    ) ||
    /\b(?:gpa|ipk)\s*(?:to|ke|=|:)?\s*[23]\.\d{1,2}\b/i.test(lower) ||
    /\b(?:ielts|toefl)\s*(?:to|ke|=|:)?\s*(?:[5-9](?:\.[05])?|1[01]\d|[6-9]\d|120)\b/i.test(
      lower,
    ) ||
    /\b(?:remove|drop)\s+(?:scheme|stamp)\b/i.test(lower) ||
    /\b(?:focus|add|mount)\s+(?:scheme|stamp|chevening|lpdp|fulbright|mext|daad)\b/i.test(
      lower,
    ) ||
    /\b(?:move|reschedule)\b.*\b\d{1,3}\s*days?\b/i.test(lower) ||
    /\b(?:remove|delete)\s+(?:stop|timeline|step)\b/i.test(lower)
  );
}

function summarizeDossierForChat(dossier: Dossier): Record<string, unknown> {
  return {
    citizenship: dossier.citizenship ?? null,
    residenceCountry: dossier.residenceCountry ?? null,
    birthDate: dossier.birthDate ?? null,
    level: dossier.plan?.level ?? null,
    studyLocation: dossier.plan?.studyLocation ?? null,
    priorDegree: dossier.degree?.level ?? null,
    gpa: dossier.degree?.gpa?.value ?? null,
    tests: (dossier.tests ?? []).map((t) => `${t.test} ${t.score}`),
    workPeriodsCount: dossier.work?.length ?? 0,
  };
}

function sanitizeOptionalContext(raw: unknown, maxChars: number): string | undefined {
  if (typeof raw === "string" && raw.trim().length > 0) {
    return scrubChatPii(raw.slice(0, maxChars)).cleaned;
  }
  if (Array.isArray(raw)) {
    const joined = raw
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .slice(0, 6)
      .map((v) => scrubChatPii(v).cleaned)
      .join(" | ");
    return joined ? joined.slice(0, maxChars) : undefined;
  }
  if (raw && typeof raw === "object") {
    try {
      const entries = Object.entries(raw as Record<string, unknown>)
        .filter(([, val]) => val !== null && val !== undefined && val !== "")
        .map(([key, val]) => {
          const rendered = Array.isArray(val)
            ? val.filter((x) => typeof x === "string" || typeof x === "number").slice(0, 4).join(", ")
            : typeof val === "object"
              ? JSON.stringify(val)
              : String(val);
          return rendered ? `${key}: ${rendered}` : "";
        })
        .filter(Boolean);
      if (entries.length === 0) return undefined;
      return scrubChatPii(entries.join(" | ").slice(0, maxChars)).cleaned;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function POST(request: Request): Promise<Response> {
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

  if (typeof body.cvText === "string" && body.cvText.trim().length > 0) {
    return Response.json(
      {
        ok: false,
        error: "CV_TEXT_FORBIDDEN_IN_CHAT",
        message: "Chat requests must never carry raw CV text.",
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const message =
    typeof body.message === "string"
      ? body.message
      : Array.isArray(body.messages) && body.messages.length > 0
        ? String(
            (body.messages[body.messages.length - 1] as { content?: unknown })
              ?.content ?? "",
          )
        : "";

  const lang = normalizeLang(body.lang);
  const tabId = typeof body.tabId === "string" ? body.tabId : "inspector";
  const tabSummary =
    typeof body.tabSummary === "string"
      ? scrubChatPii(body.tabSummary.slice(0, 700)).cleaned
      : typeof body.pageContext === "string"
        ? scrubChatPii(body.pageContext.slice(0, 700)).cleaned
        : "";
  const liveSummary = sanitizeOptionalContext(body.liveSummary, 900);
  const profileHighlights = sanitizeOptionalContext(
    body.profileHighlights ?? body.extractedProfile,
    600,
  );
  const focusSchemeId =
    typeof body.focusSchemeId === "string" ? body.focusSchemeId : "chevening";
  const dossier = (body.dossier as Dossier | undefined) ?? createEmptyDossier();
  const planSchemeIds = Array.isArray(body.planSchemeIds)
    ? (body.planSchemeIds as string[])
    : [focusSchemeId];
  const chosenActionIds = Array.isArray(body.chosenActionIds)
    ? (body.chosenActionIds as string[])
    : [];
  const baseHash =
    typeof body.baseHash === "string"
      ? body.baseHash
      : typeof body.snapshotHash === "string"
        ? body.snapshotHash
        : undefined;

  const result = handleChatTurn({
    message,
    tabId,
    dossier,
    focusSchemeId,
    planSchemeIds,
    chosenActionIds,
    baseHash,
  });

  const enrichedProposals = result.proposals.map((p) => {
    const isGpa = p.target === "degree.gpa";
    const isRoute =
      p.op === "add_route_stop" ||
      p.op === "move_route_stop" ||
      p.op === "remove_route_stop";
    const gpaVal =
      isGpa && p.to && typeof p.to === "object" && "value" in p.to
        ? String((p.to as { value: unknown }).value)
        : "3.60";
    return {
      ...p,
      id: p.proposalId,
      targetSwarmId: isRoute
        ? `row-timeline-${p.target}`
        : `row-check-${focusSchemeId}`,
      payload: isGpa
        ? { field: "degree.gpa", value: gpaVal, scale: "4.0" }
        : isRoute
          ? { stopId: p.target }
          : { field: p.target, value: p.to, schemeId: p.target },
    };
  });

  // Live Gemini 2.5 Flash grounded reply (when API key active, outside Vitest, and not blocked by eligibility guard)
  if (isLiveLlmEnabled() && !result.guardTriggered && message.trim().length > 0) {
    const { cleaned } = scrubChatPii(message);
    const hasExplicitCommand = isExplicitStateCommand(cleaned);
    const scheme = getSchemeById(focusSchemeId) ?? getShippedSchemes()[0];
    const check = runCheck(scheme.id, dossier, { asOfDate: "2026-11-20" });
    const metCount = check.verdicts.filter((v) => v.status === "met").length;
    const unmetCount = check.verdicts.filter(
      (v) => v.status === "not_met" || v.status === "partly",
    ).length;
    const unknownCount = check.verdicts.filter((v) => v.status === "unknown").length;

    const systemPrompt = [
      AGENT_SKILLS.postmaster.systemPrompt(lang),
      "You are the live Overseas scholarship assistant chatting with the user.",
      "Keep replies crisp (2-4 short sentences), specific to the user's profile, active tab, and live team findings.",
      hasExplicitCommand
        ? "A validated state-change proposal card is attached below your reply; invite the user to click Apply."
        : "Do not invent fake scores or promise admission.",
    ].join(" ");

    const userPrompt = JSON.stringify({
      userMessage: cleaned,
      activeTab: tabId,
      pageContext: tabSummary || undefined,
      liveOfficeSummary: liveSummary,
      profileHighlights,
      focusScheme: {
        id: scheme.id,
        name: scheme.name,
        officialUrl: scheme.officialUrl,
        rulesSummary: {
          met: metCount,
          unmetOrPartly: unmetCount,
          unknown: unknownCount,
        },
      },
      dossierSummary: summarizeDossierForChat(dossier),
      attachedProposal: hasExplicitCommand ? enrichedProposals[0]?.label : null,
    });

    const liveRaw = await callGeminiText({
      systemPrompt,
      userPrompt,
      maxOutputTokens: 300,
      temperature: 0.35,
      timeoutMs: 6500,
    });

    if (liveRaw) {
      const guarded = guardLiveChatText(liveRaw);

      return Response.json(
        {
          ...result,
          mode: "live",
          simulated: false,
          model: GEMINI_MODEL,
          replyText: guarded.text,
          text: guarded.text,
          reply: guarded.text,
          guardTriggered: guarded.guardTriggered,
          guardFlag: guarded.guardFlag,
          guardReplaced: guarded.guardTriggered,
          proposals: hasExplicitCommand ? enrichedProposals : [],
        },
        {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        },
      );
    }
  }

  return Response.json(
    {
      ...result,
      text: result.replyText,
      reply: result.replyText,
      guardReplaced: result.guardTriggered,
      simulated: result.mode === "simulated",
      proposals: enrichedProposals,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
