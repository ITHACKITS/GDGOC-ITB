import {
  enforceRateLimit,
  requireUserSession,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import { getUserSessionFromRequest } from "@/frontend/lib/auth-server";
import { getSchemeById, getShippedSchemes } from "@/lib/data/catalogue";
import { createEmptyDossier } from "@/lib/data/empty-dossier";
import { DossierSchema, type Dossier } from "@/lib/data/schemas";
import { runCheck } from "@/lib/engine";
import type { AppLanguage } from "@/lib/i18n/use-language";
import { AGENT_SKILLS } from "@/lib/agents/agent-skills";
import {
  GEMINI_MODEL,
  callGeminiText,
  isLiveLlmEnabled,
} from "@/lib/agents/gemini-client";
import {
  handleChatTurn,
  sanitizeEligibilityClaims,
  scrubChatPii,
} from "@/lib/agents/reducer";

export const maxDuration = 60;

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
    /\b(?:set|update|change|ubah|ganti)\s+(?:my\s+)?(?:gpa|ipk|ielts|toefl|pte|duolingo|det|jlpt)\b/i.test(
      lower,
    ) ||
    /\b(?:gpa|ipk)\s*(?:score|skor)?\s*(?:to|ke|=|:)?\s*[23]\.\d{1,2}\b/i.test(lower) ||
    /\b(?:ielts|toefl|pte|duolingo|det|jlpt)(?:[\s_-]*(?:ibt|itp|academic))?\s*(?:level|score|skor)?\s*(?:to|ke|=|:)?\s*(?:[1-9](?:\.[05])?|1[0-5]\d|[1-9]\d|160|[3456]\d{2}|n[1-5])\b/i.test(
      lower,
    ) ||
    /\b(?:remove|drop|hapus)\s+(?:scheme|stamp|skema)\b/i.test(lower) ||
    /\b(?:focus|add|mount|fokus|pilih|tambah)\s+(?:scheme|stamp|skema|chevening|lpdp|fulbright|mext|daad|australia|aas|erasmus|manaaki|turkiye|stipendium|hungaricum|gks|humphrey)\b/i.test(
      lower,
    ) ||
    /\b(?:move|reschedule|geser)\b.*\b\d{1,3}\s*(?:days?|hari)\b/i.test(lower) ||
    /\b(?:remove|delete|hapus)\s+(?:stop|timeline|step|tahap|jadwal)\b/i.test(lower)
  );
}

interface HistoryTurn {
  readonly role: "user" | "assistant";
  readonly content: string;
}

function extractConversationHistory(rawMessages: unknown): HistoryTurn[] {
  if (!Array.isArray(rawMessages)) return [];
  return rawMessages
    .slice(-8)
    .map((entry): HistoryTurn | null => {
      if (!entry || typeof entry !== "object") return null;
      const rec = entry as { role?: unknown; content?: unknown };
      const role =
        rec.role === "assistant"
          ? "assistant"
          : rec.role === "user"
            ? "user"
            : null;
      const content =
        typeof rec.content === "string"
          ? scrubChatPii(rec.content.slice(0, 700)).cleaned.trim()
          : "";
      return role && content ? { role, content } : null;
    })
    .filter((t): t is HistoryTurn => t !== null);
}

function buildCompanionFallbackReply(params: {
  message: string;
  lang: AppLanguage;
  pathname?: string;
  routeContext?: string;
  schemeName: string;
  rulesSummary: { met: number; unmetOrPartly: number; unknown: number };
  dossier: Dossier;
  profileHighlights?: string;
  history: readonly HistoryTurn[];
}): string {
  const q = params.message.toLowerCase();
  const isId = params.lang === "id";
  const path = params.pathname || "/";
  const gpa = params.dossier.degree?.gpa?.value;
  const testLine = params.dossier.tests?.[0]
    ? `${params.dossier.tests[0].test} ${params.dossier.tests[0].score}`
    : null;

  if (isId) {
    if (q.includes("halaman") || q.includes("page") || q.includes("ini apa") || q.includes("fungsi")) {
      if (params.routeContext) {
        return `${params.routeContext} Kamu bisa menanyakan beasiswa ${params.schemeName}, ringkasan profilmu, atau langkah berikutnya di Overseas.`;
      }
    }
    if (q.includes("profil") || q.includes("cv") || q.includes("ipk") || q.includes("gpa")) {
      const parts = [
        gpa ? `IPK ${gpa}` : null,
        testLine,
        params.profileHighlights ?? null,
      ].filter(Boolean);
      if (parts.length > 0) {
        return `Data profilmu saat ini mencatat: ${parts.join(" · ")}. Untuk ${params.schemeName}, terdapat ${params.rulesSummary.met} kriteria terpenuhi dan ${params.rulesSummary.unknown} perlu dilengkapi di /office/inspector.`;
      }
      return "Belum ada profil CV atau IPK yang termuat. Unggah CV kamu di /start atau isi manual agar 7 agen spesialis bisa memetakan beasiswa yang sesuai.";
    }
    if (q.includes("cara kerja") || q.includes("overseas") || q.includes("agent") || q.includes("office")) {
      return "Overseas membaca CV secara lokal di browser (/start), lalu 7 agen spesialis di /office mengevaluasi aturan beasiswa, daftar tugas, linimasa, biaya hidup, dan kelengkapan dokumen tanpa mengirim teks CV mentah.";
    }
    if (q.includes("tip") || q.includes("beasiswa") || q.includes("scholarship")) {
      return `Untuk ${params.schemeName} dan skema lainnya: pastikan IPK dan skor bahasa Inggris terbaru tercatat jelas, siapkan 2 pemberi rekomendasi sejak awal, dan bandingkan biaya hidup bulanan di halaman /map.`;
    }
    if (path === "/map") {
      return "Di halaman Peta Biaya Hidup (/map), klik pin kota untuk melihat perbandingan uang saku dan estimasi pengeluaran bulanan, atau pilih dua beasiswa untuk dibandingkan berdampingan.";
    }
    if (path === "/start") {
      return "Di halaman /start, centang persetujuan privasi lalu unggah CV (PDF, DOCX, gambar, atau TXT) atau klik 'Atau isi manual' untuk mulai memeriksa beasiswa.";
    }
    if (path === "/plans") {
      return "Di halaman Rencana Tersimpan (/plans), kamu dapat membuka kembali rencana beasiswa yang tersimpan di browser atau membuat rencana baru.";
    }
    return `Saya Koi, pendamping studimu (halaman ${path}). Saat ini fokus skema mengarah ke ${params.schemeName} (${params.rulesSummary.met} kriteria terpenuhi, ${params.rulesSummary.unknown} perlu info). Tanyakan apa saja soal beasiswa, biaya hidup, atau cara menggunakan Overseas.`;
  }

  if (q.includes("this page") || q.includes("what does") || q.includes("where am i")) {
    if (params.routeContext) {
      return `${params.routeContext} Ask me about ${params.schemeName}, your loaded profile, or how to use Overseas.`;
    }
  }
  if (q.includes("profile") || q.includes("cv") || q.includes("gpa")) {
    const parts = [
      gpa ? `GPA ${gpa}` : null,
      testLine,
      params.profileHighlights ?? null,
    ].filter(Boolean);
    if (parts.length > 0) {
      return `Your current profile notes: ${parts.join(" · ")}. Against ${params.schemeName}, ${params.rulesSummary.met} published criteria match and ${params.rulesSummary.unknown} need confirmation in /office/inspector.`;
    }
    return "No CV profile or GPA is loaded yet. Upload your CV on /start or answer manually so the 7 specialist stations can check matching scholarships.";
  }
  if (q.includes("how") || q.includes("work") || q.includes("agent") || q.includes("office")) {
    return "Overseas reads your CV locally in your browser (/start), then 7 specialist stations in /office check scholarship rules, to-dos, timelines, living costs, and documents without storing raw CV text.";
  }
  if (q.includes("tip") || q.includes("scholarship")) {
    return `For ${params.schemeName} and peer awards: keep your GPA and language score current, line up two referees early, and compare monthly stipends vs. living costs on /map.`;
  }
  if (path === "/map") {
    return "On the Living Cost Map (/map), click any city pin to compare monthly stipends against local living expenses, or select scholarships to compare side by side.";
  }
  if (path === "/start") {
    return "On /start, check the local privacy consent box and drop your CV (PDF, DOCX, image, or TXT), or choose 'Or answer manually' to begin.";
  }
  if (path === "/plans") {
    return "On Saved Plans (/plans), open any saved browser plan to review updates or start a new scholarship check.";
  }
  return `I'm Koi, your study-abroad companion (currently on ${path}). Focus scheme is ${params.schemeName} (${params.rulesSummary.met} criteria met, ${params.rulesSummary.unknown} needing details). Ask me about scholarships, living costs, or your next steps.`;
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
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const rateErr = enforceRateLimit(request, "api-chat", 40, 60_000);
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

  const conversationHistory = extractConversationHistory(body.messages);
  const lastUserTurn = [...conversationHistory]
    .reverse()
    .find((t) => t.role === "user");

  const message =
    typeof body.message === "string"
      ? body.message
      : lastUserTurn?.content ??
        (conversationHistory.length > 0
          ? conversationHistory[conversationHistory.length - 1].content
          : "");

  const lang = normalizeLang(body.lang);
  const chatMode: "companion" | "workspace" =
    body.mode === "companion" ? "companion" : "workspace";

  // Workspace mode strictly requires authentication; companion mode only invokes live Gemini
  // for authenticated sessions (anonymous visitors get deterministic grounded guidance, preventing LLM wallet drain).
  let allowLiveLlmForRequest = false;
  if (chatMode === "workspace") {
    const auth = await requireUserSession(request);
    if (!auth.ok) return auth.response;
    allowLiveLlmForRequest = true;
  } else {
    const companionSession = await getUserSessionFromRequest(request);
    allowLiveLlmForRequest = Boolean(companionSession);
  }
  const pathname =
    typeof body.pathname === "string"
      ? scrubChatPii(body.pathname.slice(0, 120)).cleaned
      : undefined;
  const routeContext =
    typeof body.routeContext === "string"
      ? scrubChatPii(body.routeContext.slice(0, 400)).cleaned
      : undefined;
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
  const parsedDossier = body.dossier
    ? DossierSchema.safeParse(body.dossier)
    : null;
  const dossier: Dossier = parsedDossier?.success
    ? parsedDossier.data
    : createEmptyDossier();
  const planSchemeIds = Array.isArray(body.planSchemeIds)
    ? (body.planSchemeIds as string[])
    : [focusSchemeId];
  const rawRouteState =
    body.routeState && typeof body.routeState === "object"
      ? (body.routeState as Record<string, unknown>)
      : null;
  const rawChosenActionIds =
    rawRouteState?.chosenActionIds ?? body.chosenActionIds;
  const chosenActionIds = Array.isArray(rawChosenActionIds)
    ? rawChosenActionIds.filter((v): v is string => typeof v === "string")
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
    lang,
  });

  const enrichedProposals =
    chatMode === "companion"
      ? []
      : result.proposals.map((p) => {
          const isGpa = p.target === "degree.gpa";
          const isRoute =
            p.op === "add_route_stop" ||
            p.op === "move_route_stop" ||
            p.op === "remove_route_stop";
          const gpaVal =
            isGpa && p.to && typeof p.to === "object" && "value" in p.to
              ? String((p.to as { value: unknown }).value)
              : "3.60";
          const isFocusScheme = p.op === "mount_stamp" || p.op === "remove_stamp";
          const targetSwarmId = isRoute
            ? `row-timeline-${p.target}`
            : isFocusScheme
              ? `row-check-${String(p.target || focusSchemeId)}`
              : `field-${p.target}`;
          return {
            ...p,
            id: p.proposalId,
            targetSwarmId,
            payload: isGpa
              ? { field: "degree.gpa", value: gpaVal, scale: "4.0" }
              : isRoute
                ? { stopId: p.target }
                : isFocusScheme
                  ? { field: "focusScheme", value: p.to, schemeId: p.target }
                  : { field: p.target, value: p.to, schemeId: p.target },
          };
        });

  const scheme = getSchemeById(focusSchemeId) ?? getShippedSchemes()[0];
  const todayIso =
    typeof body.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.today)
      ? body.today
      : new Date().toISOString().slice(0, 10);
  const check = runCheck(scheme.id, dossier, { asOfDate: todayIso });
  const metCount = check.verdicts.filter((v) => v.status === "met").length;
  const unmetCount = check.verdicts.filter(
    (v) => v.status === "not_met" || v.status === "partly",
  ).length;
  const unknownCount = check.verdicts.filter((v) => v.status === "unknown").length;

  // Live Gemini 2.5 Flash grounded reply (only when authenticated, API key active, outside Vitest, and not blocked by eligibility guard)
  if (allowLiveLlmForRequest && isLiveLlmEnabled() && !result.guardTriggered && message.trim().length > 0) {
    const { cleaned } = scrubChatPii(message);
    const hasExplicitCommand =
      chatMode === "workspace" && isExplicitStateCommand(cleaned);
    const langInstruction =
      lang === "id"
        ? "Always reply in natural, clear Indonesian (Bahasa Indonesia)."
        : "Always reply in clear, concise English.";

    const systemPrompt =
      chatMode === "companion"
        ? [
            AGENT_SKILLS.postmaster.systemPrompt(lang),
            "You are Koi, the friendly study-abroad companion in Overseas.",
            langInstruction,
            "Keep replies crisp (2-4 short sentences), aware of the active page (pathname and routeContext), prior conversation turns, and the user's loaded profile.",
            "This companion chat is read-only guidance: NEVER tell the user to click an Apply button or mention a state-change card. Plain prose only; never output HTML, XML, or JSX tags.",
            "Do not invent fake scores or promise admission.",
          ].join(" ")
        : [
            AGENT_SKILLS.postmaster.systemPrompt(lang),
            "You are the live Overseas scholarship assistant chatting with the user.",
            langInstruction,
            "Keep replies crisp (2-4 short sentences), specific to the user's profile, active tab, prior conversation turns, and live team findings. Plain prose only; never output HTML, XML, or JSX tags.",
            hasExplicitCommand
              ? lang === "id"
                ? "Kartu usulan perubahan tervalidasi terlampir di bawah balasanmu; ajak pengguna menekan Terapkan."
                : "A validated state-change proposal card is attached below your reply; invite the user to click Apply."
              : "Do not invent fake scores or promise admission.",
          ].join(" ");

    const userPrompt = JSON.stringify({
      userMessage: cleaned,
      conversationHistory: conversationHistory.slice(-8),
      chatMode,
      pathname,
      routeContext,
      activeTab: chatMode === "companion" ? undefined : tabId,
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
      maxOutputTokens: 320,
      temperature: 0.35,
      timeoutMs: 12000,
    });

    if (liveRaw) {
      const sanitizedLive = liveRaw
        .replace(/<[^>]{1,240}>/g, "")
        .replace(/\s{2,}/g, " ")
        .trim();
      const guarded = guardLiveChatText(sanitizedLive || liveRaw);
      const guardedText =
        guarded.guardTriggered && lang === "id"
          ? "Saya tidak dapat menentukan kelayakan tanpa menjalankan Inspector."
          : guarded.text;

      return Response.json(
        {
          ...result,
          mode: "live",
          simulated: false,
          model: GEMINI_MODEL,
          replyText: guardedText,
          text: guardedText,
          reply: guardedText,
          guardTriggered: guarded.guardTriggered,
          guardFlag:
            guarded.guardTriggered && lang === "id"
              ? "Diganti: klaim kelayakan tidak didukung"
              : guarded.guardFlag,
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

  if (chatMode === "companion" && !result.guardTriggered) {
    const companionReply = buildCompanionFallbackReply({
      message,
      lang,
      pathname,
      routeContext,
      schemeName: scheme.shortName,
      rulesSummary: {
        met: metCount,
        unmetOrPartly: unmetCount,
        unknown: unknownCount,
      },
      dossier,
      profileHighlights,
      history: conversationHistory,
    });
    return Response.json(
      {
        ...result,
        replyText: companionReply,
        text: companionReply,
        reply: companionReply,
        guardReplaced: false,
        simulated: result.mode === "simulated",
        proposals: [],
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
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
