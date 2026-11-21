"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getRuleById } from "@/lib/data";
import { formatReasonLine } from "@/lib/engine/reasons";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import {
  AgentCharacter,
  DriftingKoi,
  PostcardPaletteDots,
  PostcardTabEmblem,
  SortingCrewOverlay,
  useIsReducedMotion,
  type SortingCrewRun,
} from "./PostcardArt";
import { FlyingChatbot } from "./FlyingChatbot";
import {
  AGENT_ROSTER,
  TAB_AGENTS,
  computeAgentOutputs,
  countVerdictsByStatus,
  formatAutoPlanName,
  removePlanSnapshot,
  savePlanSnapshot,
  type AgentOutputsBundle,
  type Dossier,
  type PlanSnapshot,
  type QuestionDescriptor,
  type StartAnswers,
  type TabAgentId,
  type Verdict,
} from "./v2-runtime";

export interface AgentDetailViewProps {
  mode: "office" | "plan";
  initialTab: TabAgentId;
  answers: StartAnswers;
  initialDossier: Dossier;
  initialFocusSchemeId?: string;
  initialRouteState?: { chosenActionIds: string[]; doneStopIds: string[] };
  cvText?: string;
  cvPageCount?: number;
  planSnapshot?: PlanSnapshot | null;
  onTabChangeUrl?: (nextTab: TabAgentId) => void;
  onDeletePlan?: () => void;
}

interface ExplainTarget {
  schemeName: string;
  officialUrl: string;
  verdict: Verdict;
}

interface LiveInspectorHighlight {
  schemeName: string;
  statusNote: string;
  nextStep: string;
}

interface LivePlannerAction {
  title: string;
  priority: "High" | "Medium" | "Low";
  timeframe: string;
  reason: string;
}

interface LiveTelegraphistMilestone {
  window: string;
  title: string;
  detail: string;
  basis: "reference_cycle" | "prep_milestone" | "confirmed";
}

interface LiveCartographerBudgetItem {
  category: string;
  coverage: string;
  estimate: string;
  note: string;
}

interface LiveAgentOutputs {
  postmaster?: {
    aiBriefing?: string;
    mode?: "live" | "simulated";
    model?: string;
  };
  inspector?: {
    aiSummary?: string;
    aiHighlights?: LiveInspectorHighlight[];
    model?: string;
  };
  planner?: {
    aiSummary?: string;
    aiActions?: LivePlannerAction[];
    model?: string;
  };
  telegraphist?: {
    aiSummary?: string;
    aiMilestones?: LiveTelegraphistMilestone[];
    model?: string;
  };
  cartographer?: {
    aiSummary?: string;
    aiBudgetItems?: LiveCartographerBudgetItem[];
    model?: string;
  };
  examiner?: {
    aiSummary?: string;
    aiStrengths?: string[];
    aiImprovements?: string[];
    aiChecklist?: string[];
    model?: string;
  };
  community?: {
    aiBriefing?: string;
    aiTips?: string[];
    model?: string;
  };
}

interface ExtractedProfileMeta {
  university?: string | null;
  major?: string | null;
  gpa?: string | null;
  englishScore?: string | null;
  highlights?: string[];
}

const LIVE_OUTPUTS_SESSION_KEY = "overseas.v2.live_outputs";
const EXTRACTED_PROFILE_SESSION_KEY = "overseas.v2.extracted_profile";

const DETAIL_COPY: Record<
  AppLanguage,
  {
    tabs: Record<TabAgentId, string>;
    ariaPlanSummary: string;
    ariaTabList: string;
    back: string;
    backToPond: string;
    savePlan: string;
    saved: string;
    deletePlan: string;
    notEligibility: string;
    saveLimitError: string;
    planSavedToast: string;
    viewPlans: string;
    undo: string;
    deleteDialogTitle: string;
    deleteBtn: string;
    keepBtn: string;
    aiMade: string;
    aiPlusRules: string;
    rulesEngine: string;
    unverified: string;
    zeroVerified: string;
    focus: string;
    explain: string;
    showMore: string;
    dismiss: string;
    changed: string;
    restored: string;
    notOpenYet: string;
    verdictCounts: (met: number, notMet: number, unknown: number) => string;
    sourceChangedOn: (date: string) => string;
    needsYourAnswer: string;
    setId: string;
    setGpa: string;
    answerBtn: string;
    inspectorSummaryTitle: string;
    nextStepPrefix: string;
    plannerSummaryTitle: string;
    priorityLabels: Record<"High" | "Medium" | "Low", string>;
    leadTimeNotVerified: string;
    timelineSummaryTitle: string;
    dateNotSet: string;
    userEstimateNote: string;
    basisLabels: Record<"reference_cycle" | "prep_milestone" | "confirmed", string>;
    costsSummaryTitle: string;
    sourceAsOf: (date: string) => string;
    docSummaryTitle: string;
    docStrengthsTitle: string;
    docImprovementsTitle: string;
    docChecklistTitle: string;
    docCountsLine: (pages: number, words: number, referees: number) => string;
    docStateChecked: string;
    docStateCannotVerify: string;
    consulBriefingTitle: string;
    communityTipTitle: (n: number) => string;
    ruleExplanationTitle: string;
    ruleIdLabel: string;
    detailLabel: string;
    officialSourceLink: string;
    verifiedOn: (date: string) => string;
    notYetVerifiedByPerson: string;
    gpaChip: (gpa: string) => string;
  }
> = {
  en: {
    tabs: {
      inspector: "Check",
      planner: "To do",
      telegraphist: "Timeline",
      cartographer: "Costs",
      examiner: "Documents",
      community: "Community",
    },
    ariaPlanSummary: "Plan postcard summary",
    ariaTabList: "Agent output tabs",
    back: "Back",
    backToPond: "Back to pond",
    savePlan: "Save plan",
    saved: "Saved",
    deletePlan: "Delete plan",
    notEligibility: "Not an eligibility decision.",
    saveLimitError: "20 plans saved. Delete one first.",
    planSavedToast: "Plan saved.",
    viewPlans: "View plans",
    undo: "Undo",
    deleteDialogTitle: "Delete this plan?",
    deleteBtn: "Delete",
    keepBtn: "Keep",
    aiMade: "AI-made",
    aiPlusRules: "AI + Rules",
    rulesEngine: "Rules engine",
    unverified: "Unverified",
    zeroVerified: "0 Verified",
    focus: "Focus",
    explain: "Explain",
    showMore: "Show more",
    dismiss: "Dismiss",
    changed: "Changed",
    restored: "Restored",
    notOpenYet: "Not open yet",
    verdictCounts: (met, notMet, unknown) =>
      `${met} met, ${notMet} not met, ${unknown} unknown`,
    sourceChangedOn: (date) => `Source changed on ${date}`,
    needsYourAnswer: "Needs your answer:",
    setId: "Set ID",
    setGpa: "Set 3.60",
    answerBtn: "Answer",
    inspectorSummaryTitle: "Scheme readiness brief:",
    nextStepPrefix: "Next step:",
    plannerSummaryTitle: "Action roadmap:",
    priorityLabels: {
      High: "High",
      Medium: "Medium",
      Low: "Low",
    },
    leadTimeNotVerified: "Lead time not verified",
    timelineSummaryTitle: "Cycle & milestone overview:",
    dateNotSet: "Date not set",
    userEstimateNote: "(Your estimate, not from a source)",
    basisLabels: {
      reference_cycle: "Reference cycle",
      prep_milestone: "Prep milestone",
      confirmed: "Confirmed",
    },
    costsSummaryTitle: "Funding & cost overview:",
    sourceAsOf: (date) => `Source (as of ${date})`,
    docSummaryTitle: "Document summary:",
    docStrengthsTitle: "Strengths:",
    docImprovementsTitle: "Next improvements:",
    docChecklistTitle: "Document checklist:",
    docCountsLine: (pages, words, referees) =>
      `${pages} pages, ${words} words, ${referees} referees mentioned`,
    docStateChecked: "Checked",
    docStateCannotVerify: "cannot verify",
    consulBriefingTitle: "Consul briefing:",
    communityTipTitle: (n) => `Community tip ${n}:`,
    ruleExplanationTitle: "Rule explanation",
    ruleIdLabel: "Rule ID:",
    detailLabel: "Detail:",
    officialSourceLink: "Official source link",
    verifiedOn: (date) => `Verified on ${date}`,
    notYetVerifiedByPerson: "Not yet verified by a person",
    gpaChip: (gpa) => `GPA ${gpa}`,
  },
  id: {
    tabs: {
      inspector: "Cek",
      planner: "Tugas",
      telegraphist: "Linimasa",
      cartographer: "Biaya",
      examiner: "Dokumen",
      community: "Komunitas",
    },
    ariaPlanSummary: "Ringkasan rencana beasiswa",
    ariaTabList: "Tab hasil agen",
    back: "Kembali",
    backToPond: "Kembali ke rencana",
    savePlan: "Simpan rencana",
    saved: "Tersimpan",
    deletePlan: "Hapus rencana",
    notEligibility: "Bukan keputusan resmi penyelenggara.",
    saveLimitError: "20 rencana tersimpan. Hapus satu terlebih dahulu.",
    planSavedToast: "Rencana tersimpan.",
    viewPlans: "Lihat rencana",
    undo: "Urungkan",
    deleteDialogTitle: "Hapus rencana ini?",
    deleteBtn: "Hapus",
    keepBtn: "Simpan",
    aiMade: "Analisis AI",
    aiPlusRules: "AI + Aturan",
    rulesEngine: "Mesin aturan",
    unverified: "Belum diverifikasi",
    zeroVerified: "0 Terverifikasi",
    focus: "Fokus",
    explain: "Jelaskan",
    showMore: "Lihat lainnya",
    dismiss: "Tutup",
    changed: "Diubah",
    restored: "Dipulihkan",
    notOpenYet: "Belum dibuka",
    verdictCounts: (met, notMet, unknown) =>
      `${met} terpenuhi, ${notMet} belum terpenuhi, ${unknown} perlu dicek`,
    sourceChangedOn: (date) => `Sumber berubah pada ${date}`,
    needsYourAnswer: "Perlu jawaban kamu:",
    setId: "Atur ID",
    setGpa: "Atur 3.60",
    answerBtn: "Jawab",
    inspectorSummaryTitle: "Ringkasan kesiapan skema:",
    nextStepPrefix: "Langkah berikutnya:",
    plannerSummaryTitle: "Peta jalan tugas:",
    priorityLabels: {
      High: "Tinggi",
      Medium: "Sedang",
      Low: "Rendah",
    },
    leadTimeNotVerified: "Estimasi waktu belum terverifikasi",
    timelineSummaryTitle: "Ringkasan siklus & linimasa:",
    dateNotSet: "Tanggal belum ditetapkan",
    userEstimateNote: "(Perkiraan kamu, bukan dari sumber resmi)",
    basisLabels: {
      reference_cycle: "Siklus referensi",
      prep_milestone: "Target persiapan",
      confirmed: "Terkonfirmasi",
    },
    costsSummaryTitle: "Ringkasan pendanaan & biaya:",
    sourceAsOf: (date) => `Sumber (per ${date})`,
    docSummaryTitle: "Ringkasan dokumen:",
    docStrengthsTitle: "Kekuatan utama:",
    docImprovementsTitle: "Saran perbaikan:",
    docChecklistTitle: "Daftar periksa dokumen:",
    docCountsLine: (pages, words, referees) =>
      `${pages} halaman, ${words} kata, ${referees} referensi terdeteksi`,
    docStateChecked: "Terperiksa",
    docStateCannotVerify: "belum dapat diverifikasi",
    consulBriefingTitle: "Catatan Consul:",
    communityTipTitle: (n) => `Tips komunitas ${n}:`,
    ruleExplanationTitle: "Penjelasan aturan",
    ruleIdLabel: "ID Aturan:",
    detailLabel: "Detail:",
    officialSourceLink: "Tautan sumber resmi",
    verifiedOn: (date) => `Diverifikasi pada ${date}`,
    notYetVerifiedByPerson: "Belum diverifikasi secara manual",
    gpaChip: (gpa) => `IPK ${gpa}`,
  },
};

function isQuestionAlreadyAnswered(q: QuestionDescriptor, dossier: Dossier): boolean {
  switch (q.field) {
    case "citizenship":
      return Boolean(dossier.citizenship);
    case "residenceCountry":
      return Boolean(dossier.residenceCountry);
    case "birthDate":
      return Boolean(dossier.birthDate);
    case "degree.gpa":
      return Boolean(dossier.degree?.gpa?.value);
    case "degree.level":
      return Boolean(dossier.degree?.level);
    case "flags.hasUnconditionalLoA":
      return typeof dossier.flags?.hasUnconditionalLoA === "boolean";
    case "tests":
      return dossier.tests.length > 0;
    case "work":
      return dossier.work.length > 0;
    default:
      return false;
  }
}

function cleanRepeatedListLabel(rawLabel: string): string {
  const findOutMatch = /^(Find out:\s*)(.+)$/i.exec(rawLabel.trim());
  if (!findOutMatch) return rawLabel.trim();

  const parts = findOutMatch[2]
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(part);
    }
  }
  return `${findOutMatch[1]}${unique.join(", ")}`;
}

function normalizePriority(val: unknown): "High" | "Medium" | "Low" {
  if (val === "High" || val === "Medium" || val === "Low") return val;
  if (typeof val === "string") {
    const lower = val.toLowerCase();
    if (lower === "high" || lower === "tinggi") return "High";
    if (lower === "low" || lower === "rendah") return "Low";
  }
  return "Medium";
}

function normalizeMilestoneBasis(
  val: unknown,
): "reference_cycle" | "prep_milestone" | "confirmed" {
  if (val === "reference_cycle" || val === "prep_milestone" || val === "confirmed") {
    return val;
  }
  return "prep_milestone";
}

function nonEmptyStrings(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
}

export function AgentDetailView({
  mode,
  initialTab,
  answers,
  initialDossier,
  initialFocusSchemeId,
  initialRouteState,
  cvText = "",
  cvPageCount = 0,
  planSnapshot = null,
  onTabChangeUrl,
  onDeletePlan,
}: AgentDetailViewProps) {
  const reducedMotion = useIsReducedMotion();
  const { lang } = useLanguage();
  const copy = DETAIL_COPY[lang];

  const [activeTab, setActiveTab] = useState<TabAgentId>(initialTab);
  const [dossier, setDossier] = useState<Dossier>(initialDossier);
  const [focusSchemeId, setFocusSchemeId] = useState<string | undefined>(
    initialFocusSchemeId,
  );
  const [routeState, setRouteState] = useState<{
    chosenActionIds: string[];
    doneStopIds: string[];
  }>(
    initialRouteState ?? {
      chosenActionIds: [],
      doneStopIds: [],
    },
  );
  const [showAllRows, setShowAllRows] = useState(false);
  const [explainTarget, setExplainTarget] = useState<ExplainTarget | null>(null);

  // Save plan state (Screen 7)
  const [savedPlanId, setSavedPlanId] = useState<string | null>(
    planSnapshot?.id ?? null,
  );
  const [saveToastVisible, setSaveToastVisible] = useState(false);
  const [saveLimitReached, setSaveLimitReached] = useState(false);
  const [flyingSaveKoi, setFlyingSaveKoi] = useState(false);

  // Delete plan confirm dialog (Screen 9)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Sorting Crew & changed row slips (Screen 6)
  const [crewRun, setCrewRun] = useState<SortingCrewRun | null>(null);
  const [slipsByRow, setSlipsByRow] = useState<Record<string, "Changed" | "Restored">>({});

  // Live Gemini 2.5 Flash outputs persisted by /office SSE stream + extracted CV metadata
  const [liveOutputs, setLiveOutputs] = useState<LiveAgentOutputs | null>(null);
  const [extractedProfile, setExtractedProfile] = useState<ExtractedProfileMeta | null>(null);

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.sessionStorage) return;
    try {
      const raw = window.sessionStorage.getItem(LIVE_OUTPUTS_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LiveAgentOutputs | null;
        if (parsed && typeof parsed === "object") {
          setLiveOutputs(parsed);
        }
      }
    } catch {
      // Ignore malformed live outputs storage
    }

    try {
      const rawProfile = window.sessionStorage.getItem(EXTRACTED_PROFILE_SESSION_KEY);
      if (rawProfile) {
        const parsedProfile = JSON.parse(rawProfile) as ExtractedProfileMeta | null;
        if (parsedProfile && typeof parsedProfile === "object") {
          setExtractedProfile(parsedProfile);
        }
      }
    } catch {
      // Ignore malformed extracted profile storage
    }
  }, []);

  // Escape key skips the Save Plan koi animation and closes Explain drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFlyingSaveKoi(false);
        setExplainTarget(null);
        setConfirmDeleteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const bundle: AgentOutputsBundle = computeAgentOutputs({
    answers,
    dossier,
    focusSchemeId,
    routeState,
    cvText,
    cvPageCount,
  });

  const activeFocusSchemeId = bundle.focusSchemeId;
  const planName = planSnapshot?.name ?? formatAutoPlanName(answers);
  const activeTabIndex = Math.max(
    0,
    TAB_AGENTS.findIndex((a) => a.id === activeTab),
  );
  const activeAgentMeta = TAB_AGENTS[activeTabIndex] ?? TAB_AGENTS[0];
  const seriesNum = String(activeTabIndex + 1).padStart(2, "0");

  const handleSelectTab = (tabId: TabAgentId) => {
    setActiveTab(tabId);
    setShowAllRows(false);
    setExplainTarget(null);
    onTabChangeUrl?.(tabId);
  };

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") {
      return;
    }
    e.preventDefault();
    let nextIdx = idx;
    if (e.key === "ArrowRight") {
      nextIdx = (idx + 1) % TAB_AGENTS.length;
    } else if (e.key === "ArrowLeft") {
      nextIdx = (idx - 1 + TAB_AGENTS.length) % TAB_AGENTS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = TAB_AGENTS.length - 1;
    }
    const nextAgent = TAB_AGENTS[nextIdx];
    handleSelectTab(nextAgent.id);
    tabRefs.current[nextAgent.id]?.focus();
  };

  const handleSavePlan = () => {
    // Acceptance 4: Second click on "Saved" does nothing
    if (savedPlanId) return;
    setSaveLimitReached(false);

    const res = savePlanSnapshot({
      name: planName,
      answers,
      dossier,
      focusSchemeId: activeFocusSchemeId,
      agentOutputs: {
        summaryLine: bundle.summaryLine,
        focusSchemeId: activeFocusSchemeId,
      },
      routeState,
    });

    if (!res.ok) {
      if (res.reason === "LIMIT_REACHED") {
        setSaveLimitReached(true);
      }
      return;
    }

    setSavedPlanId(res.plan.id);
    setSaveToastVisible(true);
    if (!reducedMotion) {
      setFlyingSaveKoi(true);
      window.setTimeout(() => setFlyingSaveKoi(false), 1150);
    }
  };

  const handleUndoSavePlan = () => {
    if (!savedPlanId) return;
    removePlanSnapshot(savedPlanId);
    setSavedPlanId(null);
    setSaveToastVisible(false);
  };

  const handleInlineAnswer = (q: QuestionDescriptor, rawVal: string) => {
    const next = structuredClone(dossier);
    if (q.field === "citizenship") {
      next.citizenship = rawVal === "OTHER" ? "OTHER" : "ID";
    } else if (q.field === "residenceCountry") {
      next.residenceCountry = rawVal === "OTHER" ? "OTHER" : "ID";
    } else if (q.field === "birthDate") {
      next.birthDate = rawVal;
    } else if (q.field === "degree.gpa") {
      next.degree = {
        ...(next.degree ?? {}),
        level: next.degree?.level ?? "S1",
        gpa: { value: rawVal, scale: "4.0" },
      };
    } else if (q.field === "degree.level") {
      next.degree = {
        ...(next.degree ?? {}),
        level: rawVal,
      };
    } else if (q.field === "flags.hasUnconditionalLoA") {
      next.flags = {
        ...next.flags,
        hasUnconditionalLoA: rawVal === "yes",
      };
    }
    setDossier(next);
  };

  const formatSlipLabel = (slip: "Changed" | "Restored"): string =>
    slip === "Restored" ? copy.restored : copy.changed;

  // Normalized live outputs per agent
  const liveInspectorSummary = liveOutputs?.inspector?.aiSummary?.trim() || "";
  const liveInspectorHighlights: LiveInspectorHighlight[] = Array.isArray(
    liveOutputs?.inspector?.aiHighlights,
  )
    ? liveOutputs.inspector.aiHighlights.filter(
        (h): h is LiveInspectorHighlight =>
          Boolean(
            h &&
              typeof h === "object" &&
              typeof h.schemeName === "string" &&
              h.schemeName.trim().length > 0 &&
              typeof h.statusNote === "string" &&
              h.statusNote.trim().length > 0,
          ),
      )
    : [];
  const hasLiveInspector = Boolean(
    liveInspectorSummary || liveInspectorHighlights.length > 0,
  );

  const livePlannerSummary = liveOutputs?.planner?.aiSummary?.trim() || "";
  const livePlannerActions: LivePlannerAction[] = Array.isArray(
    liveOutputs?.planner?.aiActions,
  )
    ? liveOutputs.planner.aiActions.filter(
        (a): a is LivePlannerAction =>
          Boolean(
            a &&
              typeof a === "object" &&
              typeof a.title === "string" &&
              a.title.trim().length > 0,
          ),
      )
    : [];
  const hasLivePlanner = Boolean(livePlannerSummary || livePlannerActions.length > 0);

  const liveTelegraphistSummary = liveOutputs?.telegraphist?.aiSummary?.trim() || "";
  const liveTelegraphistMilestones: LiveTelegraphistMilestone[] = Array.isArray(
    liveOutputs?.telegraphist?.aiMilestones,
  )
    ? liveOutputs.telegraphist.aiMilestones.filter(
        (m): m is LiveTelegraphistMilestone =>
          Boolean(
            m &&
              typeof m === "object" &&
              typeof m.title === "string" &&
              m.title.trim().length > 0,
          ),
      )
    : [];
  const hasLiveTelegraphist = Boolean(
    liveTelegraphistSummary || liveTelegraphistMilestones.length > 0,
  );

  const liveCartographerSummary = liveOutputs?.cartographer?.aiSummary?.trim() || "";
  const liveCartographerItems: LiveCartographerBudgetItem[] = Array.isArray(
    liveOutputs?.cartographer?.aiBudgetItems,
  )
    ? liveOutputs.cartographer.aiBudgetItems.filter(
        (item): item is LiveCartographerBudgetItem =>
          Boolean(
            item &&
              typeof item === "object" &&
              typeof item.category === "string" &&
              item.category.trim().length > 0,
          ),
      )
    : [];
  const hasLiveCartographer = Boolean(
    liveCartographerSummary || liveCartographerItems.length > 0,
  );

  const liveExaminerSummary = liveOutputs?.examiner?.aiSummary?.trim() || "";
  const liveExaminerStrengths = nonEmptyStrings(liveOutputs?.examiner?.aiStrengths);
  const liveExaminerImprovements = nonEmptyStrings(liveOutputs?.examiner?.aiImprovements);
  const liveExaminerChecklist = nonEmptyStrings(liveOutputs?.examiner?.aiChecklist);
  const hasLiveExaminer = Boolean(
    liveExaminerSummary ||
      liveExaminerStrengths.length > 0 ||
      liveExaminerImprovements.length > 0 ||
      liveExaminerChecklist.length > 0,
  );

  const liveCommunityBriefing = liveOutputs?.community?.aiBriefing?.trim() || "";
  const liveCommunityTips = nonEmptyStrings(liveOutputs?.community?.aiTips);
  const hasLiveCommunity = Boolean(liveCommunityBriefing || liveCommunityTips.length > 0);

  const hasLiveForActiveTab =
    (activeTab === "inspector" && hasLiveInspector) ||
    (activeTab === "planner" && hasLivePlanner) ||
    (activeTab === "telegraphist" && hasLiveTelegraphist) ||
    (activeTab === "cartographer" && hasLiveCartographer) ||
    (activeTab === "examiner" && hasLiveExaminer) ||
    (activeTab === "community" && hasLiveCommunity);

  // Build rows for the active tab
  const allRowsForActiveTab = () => {
    switch (activeTab) {
      case "inspector": {
        const aiRows: Array<{
          key: string;
          swarmId: string;
          isFocus: boolean;
          content: React.ReactNode;
        }> = [];

        if (liveInspectorSummary) {
          aiRows.push({
            key: "row-inspector-ai-summary",
            swarmId: "row-inspector-ai-summary",
            isFocus: true,
            content: (
              <>
                <div className="pc-row__main" data-testid="inspector-live-summary">
                  <div>
                    <strong>{copy.inspectorSummaryTitle}</strong>{" "}
                    <span>{liveInspectorSummary}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        liveInspectorHighlights.forEach((highlight, idx) => {
          const swarmId = `row-inspector-ai-highlight-${idx}`;
          aiRows.push({
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{highlight.schemeName}</strong> —{" "}
                    <span>{highlight.statusNote}</span>
                  </div>
                  {highlight.nextStep && (
                    <span className="pc-row__sub">
                      {copy.nextStepPrefix} {highlight.nextStep}
                    </span>
                  )}
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        });

        const schemeRows = bundle.schemeChecks.map((entry) => {
          const isFocus = entry.scheme.id === activeFocusSchemeId;
          const firstVerdict = entry.check.verdicts[0];
          const counts = countVerdictsByStatus(entry.check.verdicts);
          const swarmId = `row-check-${entry.scheme.id}`;
          return {
            key: swarmId,
            swarmId,
            isFocus: !hasLiveInspector && isFocus,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{entry.scheme.name}</strong> —{" "}
                    <span>
                      {copy.verdictCounts(counts.met, counts.not_met, counts.unknown)}
                    </span>
                  </div>
                  {entry.sourceChangedDate && (
                    <span className="pc-row__sub">
                      {copy.sourceChangedOn(entry.sourceChangedDate)}
                    </span>
                  )}
                </div>
                <div className="pc-row__actions">
                  {slipsByRow[swarmId] && (
                    <span className="pc-slip-badge" data-testid="row-slip-badge">
                      {formatSlipLabel(slipsByRow[swarmId])}
                    </span>
                  )}
                  <span className="pc-chip">{copy.unverified}</span>
                  <button
                    type="button"
                    className="btn btn--quiet"
                    onClick={() => setFocusSchemeId(entry.scheme.id)}
                    aria-pressed={isFocus}
                  >
                    {copy.focus}
                  </button>
                  {firstVerdict && (
                    <button
                      type="button"
                      className="btn btn--quiet"
                      onClick={() =>
                        setExplainTarget({
                          schemeName: entry.scheme.name,
                          officialUrl: entry.scheme.officialUrl ?? "https://example.org",
                          verdict: firstVerdict,
                        })
                      }
                    >
                      {copy.explain}
                    </button>
                  )}
                </div>
              </>
            ),
          };
        });

        const remainingNeeds = bundle.needsAnswerQuestions
          .filter((q) => !isQuestionAlreadyAnswered(q, dossier))
          .slice(0, 3);

        const needRows = remainingNeeds.map((q) => {
          const swarmId = `row-need-${q.id}`;
          return {
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{copy.needsYourAnswer}</strong> {q.label}
                  </div>
                </div>
                <div className="pc-row__actions">
                  {slipsByRow[swarmId] && (
                    <span className="pc-slip-badge" data-testid="row-slip-badge">
                      {formatSlipLabel(slipsByRow[swarmId])}
                    </span>
                  )}
                  <span className="pc-chip">{copy.unverified}</span>
                  {q.field === "citizenship" || q.field === "residenceCountry" ? (
                    <button
                      type="button"
                      className="btn btn--quiet"
                      onClick={() => handleInlineAnswer(q, "ID")}
                    >
                      {copy.setId}
                    </button>
                  ) : q.field === "degree.gpa" ? (
                    <button
                      type="button"
                      className="btn btn--quiet"
                      onClick={() => handleInlineAnswer(q, "3.60")}
                    >
                      {copy.setGpa}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn--quiet"
                      onClick={() => handleInlineAnswer(q, "yes")}
                    >
                      {copy.answerBtn}
                    </button>
                  )}
                </div>
              </>
            ),
          };
        });

        return hasLiveInspector
          ? [...aiRows, ...schemeRows, ...needRows]
          : [...needRows, ...schemeRows];
      }

      case "planner": {
        const aiRows: Array<{
          key: string;
          swarmId: string;
          isFocus: boolean;
          content: React.ReactNode;
        }> = [];

        if (livePlannerSummary) {
          aiRows.push({
            key: "row-planner-ai-summary",
            swarmId: "row-planner-ai-summary",
            isFocus: true,
            content: (
              <>
                <div className="pc-row__main" data-testid="planner-live-summary">
                  <div>
                    <strong>{copy.plannerSummaryTitle}</strong>{" "}
                    <span>{livePlannerSummary}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        livePlannerActions.forEach((action, idx) => {
          const priority = normalizePriority(action.priority);
          const swarmId = `row-planner-ai-action-${idx}`;
          aiRows.push({
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{action.title}</strong>
                    {action.timeframe && (
                      <span style={{ color: "var(--pc-muted)" }}>
                        {" "}
                        — {action.timeframe}
                      </span>
                    )}
                  </div>
                  {action.reason && <span className="pc-row__sub">{action.reason}</span>}
                </div>
                <div className="pc-row__actions">
                  <span
                    className={`pc-chip ${priority === "High" ? "pc-chip--warning" : ""}`}
                  >
                    {copy.priorityLabels[priority]}
                  </span>
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        });

        const seenLabels = new Set<string>();
        const deterministicRows = bundle.packingItems
          .map((item) => {
            const cleanedLabel = cleanRepeatedListLabel(item.label);
            return { item, cleanedLabel };
          })
          .filter(({ cleanedLabel }) => {
            const key = cleanedLabel.toLowerCase();
            if (seenLabels.has(key)) return false;
            seenLabels.add(key);
            return true;
          })
          .map(({ item, cleanedLabel }) => {
            const swarmId = `row-todo-${item.actionId}`;
            const leadTime =
              item.leadTimeLabel === "Lead time not verified"
                ? copy.leadTimeNotVerified
                : item.leadTimeLabel;
            return {
              key: swarmId,
              swarmId,
              isFocus: false,
              content: (
                <>
                  <div className="pc-row__main">
                    <div>
                      <strong>{cleanedLabel}</strong>
                    </div>
                    <span className="pc-row__sub">{leadTime}</span>
                  </div>
                  <div className="pc-row__actions">
                    {slipsByRow[swarmId] && (
                      <span className="pc-slip-badge" data-testid="row-slip-badge">
                        {formatSlipLabel(slipsByRow[swarmId])}
                      </span>
                    )}
                    <span className="pc-chip">{copy.unverified}</span>
                  </div>
                </>
              ),
            };
          });

        return [...aiRows, ...deterministicRows];
      }

      case "telegraphist": {
        const aiRows: Array<{
          key: string;
          swarmId: string;
          isFocus: boolean;
          content: React.ReactNode;
        }> = [];

        if (liveTelegraphistSummary) {
          aiRows.push({
            key: "row-telegraphist-ai-summary",
            swarmId: "row-telegraphist-ai-summary",
            isFocus: true,
            content: (
              <>
                <div className="pc-row__main" data-testid="telegraphist-live-summary">
                  <div>
                    <strong>{copy.timelineSummaryTitle}</strong>{" "}
                    <span>{liveTelegraphistSummary}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        liveTelegraphistMilestones.forEach((milestone, idx) => {
          const basis = normalizeMilestoneBasis(milestone.basis);
          const swarmId = `row-telegraphist-ai-milestone-${idx}`;
          aiRows.push({
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{milestone.window || copy.dateNotSet}</strong> —{" "}
                    <span>{milestone.title}</span>
                  </div>
                  {milestone.detail && (
                    <span className="pc-row__sub">{milestone.detail}</span>
                  )}
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.basisLabels[basis]}</span>
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        });

        const filteredStops = bundle.routeStops.filter((stop) => {
          if (hasLiveTelegraphist) {
            // Suppress noisy undated "Find out: ..." rows when live milestones cover the full roadmap
            if (!stop.date && (stop.kind === "action" || /find out:/i.test(stop.label))) {
              return false;
            }
          }
          return true;
        });

        const stopRows = filteredStops.map((stop) => {
          const swarmId = `row-timeline-${stop.id}`;
          const cleanedLabel = cleanRepeatedListLabel(stop.label);
          return {
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{stop.date ?? copy.dateNotSet}</strong> —{" "}
                    <span>{cleanedLabel}</span>{" "}
                    {stop.isUserEstimate && (
                      <span className="pc-row__sub">{copy.userEstimateNote}</span>
                    )}
                  </div>
                </div>
                <div className="pc-row__actions">
                  {slipsByRow[swarmId] && (
                    <span className="pc-slip-badge" data-testid="row-slip-badge">
                      {formatSlipLabel(slipsByRow[swarmId])}
                    </span>
                  )}
                  <span className="pc-chip">{copy.unverified}</span>
                </div>
              </>
            ),
          };
        });

        return [...aiRows, ...stopRows];
      }

      case "cartographer": {
        const aiRows: Array<{
          key: string;
          swarmId: string;
          isFocus: boolean;
          content: React.ReactNode;
        }> = [];

        if (liveCartographerSummary) {
          aiRows.push({
            key: "row-cartographer-ai-summary",
            swarmId: "row-cartographer-ai-summary",
            isFocus: true,
            content: (
              <>
                <div className="pc-row__main" data-testid="cartographer-live-summary">
                  <div>
                    <strong>{copy.costsSummaryTitle}</strong>{" "}
                    <span>{liveCartographerSummary}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        liveCartographerItems.forEach((item, idx) => {
          const swarmId = `row-cartographer-ai-item-${idx}`;
          aiRows.push({
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{item.category}</strong>
                    {item.coverage && <span> — {item.coverage}</span>}
                    {item.estimate && (
                      <span style={{ color: "var(--pc-gold)" }}>
                        {" "}
                        ({item.estimate})
                      </span>
                    )}
                  </div>
                  {item.note && <span className="pc-row__sub">{item.note}</span>}
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        });

        const costRows = bundle.costRows.map((cost) => {
          const swarmId = `row-cost-${cost.id}`;
          return {
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{cost.type}</strong> — <span>{cost.scope}</span>{" "}
                    <a
                      href={cost.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {copy.sourceAsOf(cost.asOfDate)}
                    </a>
                  </div>
                  {cost.sourceChangedDate && (
                    <span className="pc-row__sub">
                      {copy.sourceChangedOn(cost.sourceChangedDate)}
                    </span>
                  )}
                </div>
                <div className="pc-row__actions">
                  {slipsByRow[swarmId] && (
                    <span className="pc-slip-badge" data-testid="row-slip-badge">
                      {formatSlipLabel(slipsByRow[swarmId])}
                    </span>
                  )}
                  <span className="pc-chip">{copy.unverified}</span>
                </div>
              </>
            ),
          };
        });

        return [...aiRows, ...costRows];
      }

      case "examiner": {
        const aiRows: Array<{
          key: string;
          swarmId: string;
          isFocus: boolean;
          content: React.ReactNode;
        }> = [];

        if (liveExaminerSummary) {
          aiRows.push({
            key: "row-doc-ai-summary",
            swarmId: "row-doc-ai-summary",
            isFocus: true,
            content: (
              <>
                <div className="pc-row__main" data-testid="examiner-live-summary">
                  <div>
                    <strong>{copy.docSummaryTitle}</strong>{" "}
                    <span>{liveExaminerSummary}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        if (liveExaminerStrengths.length > 0) {
          aiRows.push({
            key: "row-doc-ai-strengths",
            swarmId: "row-doc-ai-strengths",
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{copy.docStrengthsTitle}</strong>{" "}
                    <span>{liveExaminerStrengths.join(" · ")}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        if (liveExaminerImprovements.length > 0) {
          aiRows.push({
            key: "row-doc-ai-improvements",
            swarmId: "row-doc-ai-improvements",
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{copy.docImprovementsTitle}</strong>{" "}
                    <span>{liveExaminerImprovements.join(" · ")}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        if (liveExaminerChecklist.length > 0) {
          aiRows.push({
            key: "row-doc-ai-checklist",
            swarmId: "row-doc-ai-checklist",
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{copy.docChecklistTitle}</strong>{" "}
                    <span>{liveExaminerChecklist.join(" · ")}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  <span className="pc-chip">{copy.aiMade}</span>
                </div>
              </>
            ),
          });
        }

        const countRow = {
          key: "row-doc-counts",
          swarmId: "row-doc-counts",
          isFocus: false,
          content: (
            <>
              <div className="pc-row__main">
                <div>
                  <strong>
                    {copy.docCountsLine(
                      bundle.examiner.pageCount,
                      bundle.examiner.wordCount,
                      bundle.examiner.refereeCount,
                    )}
                  </strong>
                </div>
              </div>
              <div className="pc-row__actions">
                <span className="pc-chip">{copy.unverified}</span>
              </div>
            </>
          ),
        };

        const sectionRows = bundle.examiner.sections.map((sec) => {
          const swarmId = `row-doc-${sec.id}`;
          const stateLabel =
            sec.state === "Checked" ? copy.docStateChecked : copy.docStateCannotVerify;
          return {
            key: swarmId,
            swarmId,
            isFocus: false,
            content: (
              <>
                <div className="pc-row__main">
                  <div>
                    <strong>{sec.section}:</strong> <span>{stateLabel}</span> —{" "}
                    <span>{sec.quote}</span>
                  </div>
                </div>
                <div className="pc-row__actions">
                  {slipsByRow[swarmId] && (
                    <span className="pc-slip-badge" data-testid="row-slip-badge">
                      {formatSlipLabel(slipsByRow[swarmId])}
                    </span>
                  )}
                  <span className="pc-chip">{copy.unverified}</span>
                </div>
              </>
            ),
          };
        });

        return [...aiRows, countRow, ...sectionRows];
      }

      case "community":
      default:
        return [];
    }
  };

  const rows = allRowsForActiveTab();
  const rowCap = hasLiveForActiveTab ? 8 : 5;
  const visibleRows = showAllRows ? rows : rows.slice(0, rowCap);
  const hasMoreRows = rows.length > rowCap && !showAllRows;

  // Compact profile highlight chips from extracted CV metadata
  const profileChips: string[] = [];
  if (extractedProfile?.university) profileChips.push(extractedProfile.university);
  if (extractedProfile?.major) profileChips.push(extractedProfile.major);
  if (extractedProfile?.gpa) profileChips.push(copy.gpaChip(extractedProfile.gpa));
  if (extractedProfile?.englishScore) profileChips.push(extractedProfile.englishScore);

  const capabilityChipLabel =
    activeTab === "examiner" || activeTab === "community"
      ? hasLiveForActiveTab || activeAgentMeta.capability === "AI assistant"
        ? copy.aiMade
        : copy.rulesEngine
      : hasLiveForActiveTab
        ? copy.aiPlusRules
        : copy.rulesEngine;

  return (
    <div className="pc-detail-workspace">
      {flyingSaveKoi && (
        <div className="pc-save-koi-flight" data-testid="save-plan-koi-flight">
          <DriftingKoi pattern="vermilion" size={72} interactive={false} />
        </div>
      )}

      {/* Digital Postcard Print Header Sheet */}
      <section className="pc-postcard-sheet pc-frame" aria-label={copy.ariaPlanSummary}>
        <span className="pc-crosshair pc-crosshair--tl" aria-hidden="true" />
        <span className="pc-crosshair pc-crosshair--tr" aria-hidden="true" />
        <span className="pc-crosshair pc-crosshair--br" aria-hidden="true" />

        {/* Tracked monospace top corner metadata */}
        <div className="pc-postcard-meta pc-postcard-meta--top" aria-hidden="true">
          <span>{`SERIES / ${seriesNum} — ${activeAgentMeta.displayName.toUpperCase()}`}</span>
          <span>PIXEL POSTCARD · DARK GRID</span>
        </div>

        {/* Main header row: Back / Plan Name / Emblem / Palette Swatches / Save or Delete */}
        <div className="pc-postcard-sheet__body">
          <div className="pc-postcard-sheet__lead">
            <PostcardTabEmblem tabId={activeTab} />
            <div className="pc-postcard-sheet__titles">
              <div className="pc-detail-header" style={{ marginBottom: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  {mode === "office" ? (
                    <Link href="/office" className="btn btn--quiet">
                      {copy.back}
                    </Link>
                  ) : (
                    <Link href="/plans" className="btn btn--quiet">
                      {copy.backToPond}
                    </Link>
                  )}
                  <h1 style={{ fontSize: "var(--type-28)" }} data-testid="detail-plan-name">
                    {planName}
                  </h1>
                </div>
              </div>
              <p
                style={{ margin: 0, fontWeight: 600 }}
                data-testid="postmaster-summary-line"
              >
                {bundle.summaryLine}
              </p>
              {liveOutputs?.postmaster?.aiBriefing?.trim() && (
                <p
                  style={{ margin: "6px 0 0", fontSize: "var(--type-14)", color: "var(--pc-muted)" }}
                  data-testid="postmaster-live-briefing"
                >
                  {liveOutputs.postmaster.aiBriefing.trim()}
                </p>
              )}
              {profileChips.length > 0 && (
                <div
                  className="pc-chip-row"
                  style={{ marginTop: "10px" }}
                  data-testid="detail-profile-chips"
                >
                  {profileChips.map((chip) => (
                    <span key={chip} className="pc-chip">
                      {chip}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pc-postcard-sheet__aside">
            <div className="pc-button-row">
              {mode === "office" && (
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={handleSavePlan}
                  data-testid="save-plan-button"
                >
                  {savedPlanId ? copy.saved : copy.savePlan}
                </button>
              )}
              {mode === "plan" && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => setConfirmDeleteOpen(true)}
                  data-testid="delete-plan-trigger"
                >
                  {copy.deletePlan}
                </button>
              )}
            </div>
            <PostcardPaletteDots orientation="vertical" />
          </div>
        </div>

        {/* Tracked monospace bottom corner metadata */}
        <div className="pc-postcard-meta pc-postcard-meta--bottom" data-testid="postmaster-summary-bar">
          <span aria-hidden="true">06.8915° S / 107.6107° E</span>
          <span>{copy.notEligibility}</span>
        </div>
      </section>

      {/* Screen 7 Save Plan Toast & Limit Error */}
      {saveLimitReached && (
        <p
          role="alert"
          style={{ margin: "0 0 12px", fontWeight: 600 }}
          data-testid="save-plan-limit-alert"
        >
          {copy.saveLimitError}
        </p>
      )}

      {saveToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="pc-card"
          style={{
            marginBottom: "16px",
            padding: "12px 16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
          data-testid="save-plan-toast"
        >
          <span>{copy.planSavedToast}</span>
          <div className="pc-button-row">
            <Link href="/plans" className="btn btn--quiet">
              {copy.viewPlans}
            </Link>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={handleUndoSavePlan}
              data-testid="save-plan-undo"
            >
              {copy.undo}
            </button>
          </div>
        </div>
      )}

      {/* Screen 9 Delete Plan Confirm Dialog */}
      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={copy.deleteDialogTitle}
          className="pc-card"
          style={{
            marginBottom: "16px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
          data-testid="delete-plan-dialog"
        >
          <strong>{copy.deleteDialogTitle}</strong>
          <div className="pc-button-row">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => {
                setConfirmDeleteOpen(false);
                onDeletePlan?.();
              }}
              data-testid="confirm-delete-plan-btn"
            >
              {copy.deleteBtn}
            </button>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => setConfirmDeleteOpen(false)}
              data-testid="keep-plan-btn"
            >
              {copy.keepBtn}
            </button>
          </div>
        </div>
      )}

      {/* Screen 9 Compact Isometric Studio Agent Strip of 7 Characters */}
      {mode === "plan" && (
        <div className="pc-crew-strip" data-testid="plan-static-crew-row">
          {AGENT_ROSTER.map((agent) => (
            <AgentCharacter
              key={agent.id}
              agentId={agent.id}
              status="Done"
              showCapability={false}
              compact
            />
          ))}
        </div>
      )}

      {/* 6 Accessible Tabs (role="tablist", role="tab", ArrowLeft/ArrowRight navigation) */}
      <div
        role="tablist"
        aria-label={copy.ariaTabList}
        className="pc-tablist"
        data-testid="agent-tablist"
      >
        {TAB_AGENTS.map((tab, idx) => {
          const selected = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className="pc-tab"
              onClick={() => handleSelectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              data-testid={`tab-${tab.id}`}
            >
              {copy.tabs[tab.id]}
            </button>
          );
        })}
      </div>

      {/* Active Tab Panel */}
      <section
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
        data-testid={`tabpanel-${activeTab}`}
      >
        <div
          className="pc-chip-row"
          style={{ marginBottom: "12px" }}
          data-testid="tab-header-chips"
        >
          <span className="pc-chip">{capabilityChipLabel}</span>
          <span className="pc-chip">{copy.zeroVerified}</span>
        </div>

        {activeTab === "community" ? (
          hasLiveCommunity ? (
            <ul className="pc-row-list" data-testid="consul-live-briefing">
              {liveCommunityBriefing && (
                <li
                  className="pc-row pc-row--focused"
                  data-swarm-id="row-community-briefing"
                  data-testid="tab-output-row"
                >
                  <div className="pc-row__main">
                    <div>
                      <strong>{copy.consulBriefingTitle}</strong>{" "}
                      <span>{liveCommunityBriefing}</span>
                    </div>
                  </div>
                  <div className="pc-row__actions">
                    <span className="pc-chip">{copy.aiMade}</span>
                  </div>
                </li>
              )}
              {liveCommunityTips.map((tip, idx) => (
                <li
                  key={`consul-tip-${idx}`}
                  className="pc-row"
                  data-swarm-id={`row-community-tip-${idx}`}
                  data-testid="tab-output-row"
                >
                  <div className="pc-row__main">
                    <div>
                      <strong>{copy.communityTipTitle(idx + 1)}</strong>{" "}
                      <span>{tip}</span>
                    </div>
                  </div>
                  <div className="pc-row__actions">
                    <span className="pc-chip">{copy.aiMade}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div
              className="pc-card"
              tabIndex={0}
              data-testid="tab-empty-state"
              data-swarm-id="row-community-empty"
            >
              <p style={{ margin: 0, fontWeight: 600 }}>{copy.notOpenYet}</p>
            </div>
          )
        ) : (
          <>
            <ul className="pc-row-list" data-testid="tab-row-list">
              {visibleRows.map((row) => (
                <li
                  key={row.key}
                  className={`pc-row ${row.isFocus ? "pc-row--focused" : ""}`}
                  data-swarm-id={row.swarmId}
                  data-testid="tab-output-row"
                >
                  {row.content}
                </li>
              ))}
            </ul>

            {hasMoreRows && (
              <div style={{ marginTop: "12px" }}>
                <button
                  type="button"
                  className="btn btn--quiet"
                  onClick={() => setShowAllRows(true)}
                  data-testid="show-more-rows-btn"
                >
                  {copy.showMore}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Explain Drawer (Check tab row action "Explain") */}
      {explainTarget && (
        <aside
          className="pc-card"
          role="dialog"
          aria-label={copy.ruleExplanationTitle}
          style={{ marginTop: "20px" }}
          data-testid="explain-drawer"
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              marginBottom: "8px",
            }}
          >
            <h2 style={{ fontSize: "var(--type-20)" }}>{explainTarget.schemeName}</h2>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => setExplainTarget(null)}
            >
              {copy.dismiss}
            </button>
          </div>
          <p style={{ margin: "0 0 6px" }}>
            <strong>{copy.ruleIdLabel}</strong> <code>{explainTarget.verdict.ruleId}</code>
          </p>
          <p style={{ margin: "0 0 6px" }}>
            <strong>{copy.detailLabel}</strong>{" "}
            {getRuleById(explainTarget.verdict.ruleId)?.statement ??
              formatReasonLine(explainTarget.verdict)}
          </p>
          <p style={{ margin: "0 0 6px" }}>
            <a
              href={explainTarget.verdict.source.url || explainTarget.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {copy.officialSourceLink}
            </a>
          </p>
          <p style={{ margin: 0, fontSize: "var(--type-14)" }}>
            {explainTarget.verdict.source.verifiedAt
              ? copy.verifiedOn(explainTarget.verdict.source.verifiedAt)
              : copy.notYetVerifiedByPerson}
          </p>
        </aside>
      )}

      {/* Screen 6 & Screen 9 Flying Chatbot + Sorting Crew Overlay */}
      <FlyingChatbot
        activeTab={activeTab}
        dossier={dossier}
        focusSchemeId={activeFocusSchemeId}
        routeState={routeState}
        bundle={bundle}
        planSnapshot={planSnapshot}
        showPlanReviewer={mode === "plan"}
        onApplyState={(next) => {
          setDossier(next.dossier);
          setFocusSchemeId(next.focusSchemeId);
          setRouteState(next.routeState);
          setSlipsByRow((prev) => ({
            ...prev,
            [next.targetSwarmId]: next.kind === "undo" ? "Restored" : "Changed",
          }));
        }}
        onTriggerCrew={(run) => setCrewRun(run)}
      />

      <SortingCrewOverlay run={crewRun} onFinish={() => setCrewRun(null)} />
    </div>
  );
}
