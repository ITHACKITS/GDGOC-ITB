"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  getCommunityLinksForScheme,
  getCurrentCycle,
  getProviderById,
  getRuleById,
  getRulesForScheme,
  getSchemeById,
  getSourceById,
} from "@/lib/data";
import { formatReasonLine } from "@/lib/engine/reasons";
import {
  buildDossierTestFromAnswer,
  extractLabeledTestDates,
} from "@/lib/agents/english-test";
import { useLanguage, type AppLanguage } from "@/lib/i18n/use-language";
import { inferRuleSwarmField, normalizeSwarmField } from "@/lib/cursor-swarm";
import { getFallbackMediaForPlan, getSchemePortalScreenshot } from "@/lib/scheme-media";
import {
  formatMoney,
  getLivingCostByScheme,
  getSiblingSchemesForComparison,
  localizeCountryName,
  localizeDegree,
} from "@/lib/living-costs";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { DocumentReviewWorkbench } from "./DocumentReviewWorkbench";
import { ScoreMeter } from "./ScoreMeter";
import { LivingCostComparisonCard } from "./LivingCostComparisonCard";
import { ThemedDatePicker } from "./ThemedDatePicker";
import { ThemedSelect } from "./ThemedSelect";
import {
  DriftingKoi,
  useIsReducedMotion,
  type SortingCrewRun,
} from "./PostcardArt";
import { CursorSwarmOverlay } from "./CursorSwarmOverlay";
import { FlyingChatbot } from "./FlyingChatbot";
import {
  TAB_AGENTS,
  computeAgentOutputs,
  countVerdictsByStatus,
  formatAutoPlanName,
  getToday,
  loadActiveRunSession,
  removePlanSnapshot,
  resolveEffectiveDestination,
  saveActiveRunSession,
  savePlanSnapshot,
  type AgentOutputsBundle,
  type Dossier,
  type PlanSnapshot,
  type QuestionDescriptor,
  type StartAnswers,
  type TabAgentId,
  type Verdict,
} from "./workspace-runtime";
import { DEFAULT_TODAY } from "./workspace-runtime";
import { ThumbnailCarousel } from "@/components/ui/thumbnail-carousel";
import { AsciiArcSea } from "@/components/ui/AsciiArcSea";
import { AsciiKoiProgress } from "@/components/ui/AsciiKoiProgress";
import {
  Timeline,
  TimelineContent,
  TimelineDate,
  TimelineHeader,
  TimelineIndicator,
  TimelineItem,
  TimelineSeparator,
  TimelineTitle,
} from "@/components/ui/c-timeline-8-utils/timeline";
import {
  TEST_SCALES,
  docChoiceFromDossier,
  clockTimeLabel,
  dossierValueFromDocChoice,
  formatDayMonth,
  mergeDocumentKit,
  isUserActionMilestone,
  scopeLiveOutputs,
  splitTitleTime,
  stageAnchorDate,
  testEntryFromAnswer,
  timelineActiveStep,
  todoProgress,
  userFacingNotes,
  workEntryFromYears,
  type DocChoice,
  type TypedTestName,
} from "@/frontend/lib/workspace-tabs";
import "@/styles/workspace-overhaul.css";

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

type TaskHorizon = "week" | "month" | "deadline";

interface LedgerEntry {
  name: string;
  figure: string;
  note: string;
}

interface SchemeFundingProfile {
  summary: { en: string; id: string };
  covered: { en: readonly LedgerEntry[]; id: readonly LedgerEntry[] };
  outOfPocket: { en: readonly LedgerEntry[]; id: readonly LedgerEntry[] };
}

interface SchemePitfall {
  title: string;
  detail: string;
}

const LIVE_OUTPUTS_SESSION_KEY = "overseas.live_outputs";
const EXTRACTED_PROFILE_SESSION_KEY = "overseas.extracted_profile";

const DEFAULT_OUT_OF_POCKET: { en: readonly LedgerEntry[]; id: readonly LedgerEntry[] } = {
  en: [
    {
      name: "English test fee (IELTS / TOEFL iBT)",
      figure: "IDR 3.1M to 3.6M",
      note: "Paid upfront when booking an accredited test center.",
    },
    {
      name: "Certified document translations",
      figure: "IDR 400k to 1.0M",
      note: "Sworn translations for transcripts, diploma, and birth record.",
    },
    {
      name: "Visa, medical check & police clearance",
      figure: "IDR 1.0M to 2.5M",
      note: "Some schemes reimburse after arrival; confirm current local fee.",
    },
    {
      name: "Initial arrival living buffer",
      figure: "1 month living cost",
      note: "Bridge cash before your first scholarship stipend is disbursed.",
    },
  ],
  id: [
    {
      name: "Biaya tes bahasa Inggris (IELTS / TOEFL iBT)",
      figure: "IDR 3,1jt hingga 3,6jt",
      note: "Dibayar di awal saat mendaftar di pusat tes resmi.",
    },
    {
      name: "Terjemahan tersumpah dokumen",
      figure: "IDR 400rb hingga 1,0jt",
      note: "Untuk ijazah, transkrip, dan akta atau dokumen pendukung.",
    },
    {
      name: "Visa, tes kesehatan & SKCK",
      figure: "IDR 1,0jt hingga 2,5jt",
      note: "Sebagian skema mengganti biaya setelah tiba; cek tarif terbaru.",
    },
    {
      name: "Dana cadangan bulan pertama",
      figure: "1 bulan biaya hidup",
      note: "Cadangan pribadi sebelum uang saku pertama dicairkan.",
    },
  ],
};

function convertOutOfPocketFigure(
  rawFigure: string,
  currency: "IDR" | "USD",
  lang: AppLanguage,
  schemeId?: string,
): string {
  const f = rawFigure.trim();
  const toLabel = lang === "id" ? "hingga" : "to";

  if (/3[.,]1\s*(?:M|jt)/i.test(f) && /3[.,]6\s*(?:M|jt)/i.test(f)) {
    return currency === "USD"
      ? `$195 ${toLabel} $230`
      : lang === "id"
        ? "Rp 3,1 jt hingga 3,6 jt"
        : "Rp 3.1M to 3.6M";
  }
  if (/400\s*(?:k|rb)/i.test(f) && /1[.,]0\s*(?:M|jt)/i.test(f)) {
    return currency === "USD"
      ? `$25 ${toLabel} $65`
      : lang === "id"
        ? "Rp 400 rb hingga 1,0 jt"
        : "Rp 400k to 1.0M";
  }
  if (/1[.,]0\s*(?:M|jt)/i.test(f) && /2[.,]5\s*(?:M|jt)/i.test(f)) {
    return currency === "USD"
      ? `$65 ${toLabel} $160`
      : lang === "id"
        ? "Rp 1,0 jt hingga 2,5 jt"
        : "Rp 1.0M to 2.5M";
  }
  if (/1\s*(?:month|bulan)\s*(?:living|biaya)/i.test(f)) {
    const schemeCost = schemeId ? getLivingCostByScheme(schemeId) : undefined;
    if (schemeCost) {
      return `~${formatMoney(schemeCost.totalCostUsdMonthly, currency)}`;
    }
  }

  if (currency === "USD" && /\b(?:IDR|Rp)\b/i.test(f)) {
    return f.replace(
      /(?:IDR|Rp)\.?\s*(\d+(?:[.,]\d+)?)\s*(M|jt|juta|k|rb|ribu)?/gi,
      (_match, numStr: string, unit?: string) => {
        const val = Number.parseFloat(numStr.replace(",", "."));
        if (!Number.isFinite(val)) return _match;
        const u = (unit ?? "").toLowerCase();
        const mult =
          u === "m" || u === "jt" || u === "juta"
            ? 1_000_000
            : u === "k" || u === "rb" || u === "ribu"
              ? 1_000
              : val < 100
                ? 1_000_000
                : 1;
        const usd = Math.max(5, Math.round((val * mult) / 15800 / 5) * 5);
        return `$${usd.toLocaleString("en-US")}`;
      },
    );
  }

  if (currency === "IDR" && /(?:\bUSD\b|\$)/i.test(f)) {
    return f.replace(
      /(?:USD\s*|\$)(\d+(?:,\d{3})*(?:\.\d+)?)/gi,
      (_match, numStr: string) => {
        const val = Number.parseFloat(numStr.replace(/,/g, ""));
        if (!Number.isFinite(val)) return _match;
        const idr = val * 15800;
        if (idr >= 1_000_000) {
          const m = (idr / 1_000_000).toFixed(1).replace(/\.0$/, "");
          return lang === "id" ? `IDR ${m.replace(".", ",")}jt` : `IDR ${m}M`;
        }
        const k = Math.round(idr / 10_000) * 10;
        return lang === "id" ? `IDR ${k}rb` : `IDR ${k}k`;
      },
    );
  }

  return f;
}

const SCHEME_FUNDING_PROFILES: Readonly<Record<string, SchemeFundingProfile>> = {
  "lpdp-share": {
    summary: {
      en: "Full government scholarship covering tuition, monthly living allowance, flights, and thesis support. Budget upfront for English testing and certified scans.",
      id: "Beasiswa penuh pemerintah mencakup SPP, biaya hidup bulanan, tiket pesawat, dan dana tesis. Siapkan biaya awal untuk tes bahasa Inggris dan legalisasi dokumen.",
    },
    covered: {
      en: [
        { name: "Tuition & registration fees", figure: "Full coverage", note: "Paid directly to the host university." },
        { name: "Monthly living allowance", figure: "City-tiered rate", note: "Adjusted by destination city living index." },
        { name: "Return airfare & visa", figure: "Economy return", note: "Includes arrival settlement allowance." },
        { name: "Health insurance & thesis grant", figure: "Included", note: "Plus international seminar & book allowance." },
      ],
      id: [
        { name: "SPP & biaya pendaftaran", figure: "Ditanggung penuh", note: "Dibayarkan langsung ke kampus tujuan." },
        { name: "Biaya hidup bulanan", figure: "Sesuai indeks kota", note: "Besaran mengikuti standar kota tujuan." },
        { name: "Tiket pesawat PP & visa", figure: "Ekonomi PP", note: "Termasuk dana kedatangan awal." },
        { name: "Asuransi kesehatan & dana tesis", figure: "Termasuk", note: "Ditambah tunjangan buku & seminar." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
  "lpdp-stem": {
    summary: {
      en: "Full STEM industry scholarship covering tuition, monthly living stipend, flights, and research grant. Plan upfront for English test booking and translations.",
      id: "Beasiswa penuh STEM industri mencakup SPP, biaya hidup bulanan, tiket PP, dan dana riset. Siapkan anggaran awal untuk tes bahasa dan terjemahan dokumen.",
    },
    covered: {
      en: [
        { name: "Tuition & academic fees", figure: "Full coverage", note: "Full degree duration per LPDP rules." },
        { name: "Monthly living stipend", figure: "City-tiered rate", note: "Published per destination country." },
        { name: "Return flights & arrival grant", figure: "Included", note: "Economy return plus visa fee reimbursement." },
        { name: "Research, book & seminar funds", figure: "Included", note: "Supports thesis and publication costs." },
      ],
      id: [
        { name: "SPP & biaya akademik", figure: "Ditanggung penuh", note: "Sepanjang masa studi sesuai ketentuan LPDP." },
        { name: "Tunjangan hidup bulanan", figure: "Sesuai negara tujuan", note: "Mengikuti daftar resmi LPDP." },
        { name: "Tiket PP & dana kedatangan", figure: "Termasuk", note: "Tiket ekonomi pulang pergi dan pengurusan visa." },
        { name: "Dana riset, buku & seminar", figure: "Termasuk", note: "Mendukung penelitian tesis atau disertasi." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
  chevening: {
    summary: {
      en: "Fully funded one-year UK Master award covering tuition (MBA cap applies), monthly living stipend, and flights. Budget for university application fees and English tests if required by courses.",
      id: "Beasiswa penuh S2 satu tahun di Inggris mencakup SPP (batas khusus MBA), biaya hidup bulanan, dan tiket pesawat. Siapkan biaya pendaftaran kampus bila ada.",
    },
    covered: {
      en: [
        { name: "UK Master tuition fees", figure: "Full (MBA cap)", note: "Standard one-year taught Master programs." },
        { name: "Monthly living stipend", figure: "London / outside rate", note: "Set annually by UK FCDO for single scholar." },
        { name: "Return economy airfare", figure: "Included", note: "Approved route from Indonesia to the UK." },
        { name: "Visa & arrival allowance", figure: "Included", note: "Covers one Student visa and excess baggage grant." },
      ],
      id: [
        { name: "SPP S2 di Inggris", figure: "Penuh (batas MBA)", note: "Program Master satu tahun penuh." },
        { name: "Biaya hidup bulanan", figure: "Tarif London / luar", note: "Ditetapkan setiap tahun oleh UK FCDO." },
        { name: "Tiket pesawat pulang pergi", figure: "Termasuk", note: "Rute resmi dari Indonesia ke Inggris." },
        { name: "Visa & tunjangan kedatangan", figure: "Termasuk", note: "Mencakup visa pelajar dan bantuan bagasi." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
  "mext-research": {
    summary: {
      en: "Japanese Government MEXT scholarship covers national university tuition, monthly stipend, and return airfare with no post-study bond. Budget upfront for document printing, courier, and medical exam.",
      id: "Beasiswa MEXT Jepang menanggung SPP kampus negeri, uang saku bulanan, dan tiket PP tanpa ikatan dinas. Siapkan biaya cetak berkas, pos, dan pemeriksaan kesehatan.",
    },
    covered: {
      en: [
        { name: "Entrance & tuition fees", figure: "Full exemption", note: "Waived at Japanese national universities." },
        { name: "Monthly MEXT stipend", figure: "JPY 143,000 / 144,000 / 145,000 per month", note: "Research student / Master / Doctoral tier." },
        { name: "Round-trip airfare", figure: "Economy return", note: "International ticket to and from Japan." },
        { name: "Post-study return bond", figure: "None required", note: "MEXT does not impose a mandatory return bond." },
      ],
      id: [
        { name: "Biaya masuk & SPP", figure: "Bebas penuh", note: "Dibebaskan di universitas negeri Jepang." },
        { name: "Uang saku bulanan MEXT", figure: "JPY 143.000 / 144.000 / 145.000 per bulan", note: "Mahasiswa riset / S2 / S3." },
        { name: "Tiket pesawat PP", figure: "Ekonomi PP", note: "Tiket internasional keberangkatan dan kepulangan." },
        { name: "Ikatan dinas wajib", figure: "Tidak ada", note: "MEXT tidak mewajibkan ikatan dinas." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
  "fulbright-masters": {
    summary: {
      en: "Fulbright Master's via AMINEF covers US tuition, monthly living stipend, round-trip flights, and J-1 health coverage. Budget upfront for TOEFL/IELTS and GRE if required by target departments.",
      id: "Fulbright Master melalui AMINEF menanggung SPP AS, biaya hidup bulanan, tiket PP, dan asuransi J-1. Siapkan biaya tes bahasa dan GRE bila diminta jurusan.",
    },
    covered: {
      en: [
        { name: "US graduate tuition & fees", figure: "Covered per award", note: "Combined with university cost-sharing." },
        { name: "Monthly living allowance", figure: "US city rate", note: "Covers housing, meals, and local transit." },
        { name: "Round-trip international airfare", figure: "Included", note: "Arranged through AMINEF and IIE." },
        { name: "J-1 visa & ASPE health plan", figure: "Included", note: "Two-year home residency rule applies after study." },
      ],
      id: [
        { name: "SPP pascasarjana AS", figure: "Ditanggung skema", note: "Kombinasi dana Fulbright dan kampus tujuan." },
        { name: "Biaya hidup bulanan", figure: "Tarif kota AS", note: "Mencakup tempat tinggal, makan, dan transportasi." },
        { name: "Tiket pesawat internasional PP", figure: "Termasuk", note: "Diatur melalui AMINEF dan IIE." },
        { name: "Visa J-1 & asuransi ASPE", figure: "Termasuk", note: "Berlaku ketentuan kembali ke Indonesia 2 tahun." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
  "australia-awards": {
    summary: {
      en: "Australia Awards covers full tuition, living allowance, return airfare, OSHC health cover, and Pre-Departure Training in Indonesia.",
      id: "Australia Awards menanggung SPP penuh, tunjangan hidup, tiket PP, asuransi OSHC, dan Pelatihan Pra-Keberangkatan di Indonesia.",
    },
    covered: {
      en: [
        { name: "Full Australian tuition", figure: "Full coverage", note: "Paid directly to your Australian university." },
        { name: "Contribution to Living Expenses", figure: "DFAT fortnightly rate", note: "Plus one-off establishment allowance." },
        { name: "Return airfare & OSHC", figure: "Included", note: "Covers Overseas Student Health Cover." },
        { name: "Pre-Departure Training (PDT)", figure: "Included", note: "Academic English and readiness course in Indonesia." },
      ],
      id: [
        { name: "SPP penuh Australia", figure: "Ditanggung penuh", note: "Dibayar langsung ke universitas di Australia." },
        { name: "Tunjangan biaya hidup (CLE)", figure: "Tarif 2-mingguan DFAT", note: "Ditambah dana persiapan awal." },
        { name: "Tiket PP & asuransi OSHC", figure: "Termasuk", note: "Mencakup asuransi kesehatan pelajar Australia." },
        { name: "Pelatihan Pra-Keberangkatan", figure: "Termasuk", note: "Kursus bahasa Inggris akademik di Indonesia." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
  "daad-epos": {
    summary: {
      en: "DAAD EPOS funds development-related postgraduate degrees in Germany with monthly stipend, travel allowance, and insurance. Most public German degrees charge zero tuition.",
      id: "DAAD EPOS mendanai studi pascasarjana bidang pembangunan di Jerman berupa uang saku bulanan, perjalanan, dan asuransi. Sebagian besar kampus negeri Jerman bebas SPP.",
    },
    covered: {
      en: [
        { name: "Monthly DAAD stipend", figure: "EUR 934 / 1,300 mo", note: "Master (934) or Doctoral (1,300) monthly rate." },
        { name: "Travel & insurance", figure: "Included", note: "Health, accident, and personal liability cover." },
        { name: "University tuition", figure: "Mostly tuition-free", note: "German public universities charge small semester fees." },
        { name: "Preparatory German course", figure: "Included", note: "Usually 2 to 6 months before study begins." },
      ],
      id: [
        { name: "Uang saku bulanan DAAD", figure: "EUR 934 / 1.300 bln", note: "Tarif bulanan S2 (934) atau S3 (1.300)." },
        { name: "Perjalanan & asuransi", figure: "Termasuk", note: "Asuransi kesehatan, kecelakaan, dan tanggung gugat." },
        { name: "SPP universitas", figure: "Umumnya gratis", note: "Kampus negeri Jerman hanya menarik iuran semester." },
        { name: "Kursus bahasa Jerman", figure: "Termasuk", note: "Biasanya 2 hingga 6 bulan sebelum kuliah dimulai." },
      ],
    },
    outOfPocket: DEFAULT_OUT_OF_POCKET,
  },
};

function getFundingProfile(schemeId: string): SchemeFundingProfile {
  return (
    SCHEME_FUNDING_PROFILES[schemeId] ?? {
      summary: {
        en: "Check the official scholarship handbook for exact stipend rates and tuition caps. Budget upfront for English tests, translations, and arrival buffer.",
        id: "Periksa buku panduan resmi beasiswa untuk nominal uang saku dan batas SPP terbaru. Siapkan anggaran awal untuk tes bahasa, terjemahan, dan dana kedatangan.",
      },
      covered: {
        en: [
          { name: "Tuition & academic fees", figure: "Per official handbook", note: "Verify full vs partial tuition terms on the portal." },
          { name: "Monthly living allowance", figure: "Published rate", note: "Confirm currency and disbursement schedule." },
          { name: "Travel & health insurance", figure: "Check official scope", note: "Confirm airfare and mandatory health coverage." },
        ],
        id: [
          { name: "SPP & biaya akademik", figure: "Sesuai panduan resmi", note: "Pastikan cakupan penuh atau parsial di portal." },
          { name: "Tunjangan hidup bulanan", figure: "Tarif resmi", note: "Periksa mata uang dan jadwal pencairan." },
          { name: "Perjalanan & asuransi", figure: "Cek cakupan resmi", note: "Pastikan tiket pesawat dan asuransi kesehatan." },
        ],
      },
      outOfPocket: DEFAULT_OUT_OF_POCKET,
    }
  );
}

const SCHEME_PITFALLS: Readonly<
  Record<string, { en: readonly SchemePitfall[]; id: readonly SchemePitfall[] }>
> = {
  "lpdp-share": {
    en: [
      { title: "Using TOEFL ITP for overseas tracks", detail: "Overseas LPDP tracks require IELTS, TOEFL iBT, or PTE Academic. TOEFL ITP is only accepted on select domestic tracks." },
      { title: "Expired language certificates", detail: "LPDP checks certificate validity on the administrative announcement anchor date, not only on registration day." },
      { title: "Choosing the wrong criterion track", detail: "Age limits, minimum GPA, and language scores differ across Umum, PNS/TNI/POLRI, and Afirmasi criteria." },
    ],
    id: [
      { title: "Memakai TOEFL ITP untuk tujuan luar negeri", detail: "Jalur luar negeri LPDP mewajibkan IELTS, TOEFL iBT, atau PTE Academic. TOEFL ITP hanya berlaku pada jalur dalam negeri tertentu." },
      { title: "Sertifikat bahasa kedaluwarsa", detail: "LPDP memeriksa masa berlaku sertifikat pada tanggal acuan pengumuman administrasi, bukan sekadar hari unggah." },
      { title: "Salah memilih jalur kriteria", detail: "Batas usia, IPK minimum, dan skor bahasa berbeda antara jalur Umum, PNS/TNI/POLRI, dan Afirmasi." },
    ],
  },
  "lpdp-stem": {
    en: [
      { title: "Unaligned study major vs priority STEM list", detail: "Confirm your target Master or PhD department maps cleanly to LPDP's strategic industry STEM priority areas." },
      { title: "Missing sworn translations or equivalence", detail: "Graduates of foreign degrees must attach Kemendiktisaintek or Kemenag diploma equivalence early." },
      { title: "Waiting until final week to upload", detail: "Portal traffic spikes heavily during the last 48 hours of registration; finalize PDFs at least 3 days early." },
    ],
    id: [
      { title: "Jurusan kurang selaras dengan daftar STEM prioritas", detail: "Pastikan program S2 atau S3 tujuan selaras dengan sektor industri strategis yang ditetapkan LPDP." },
      { title: "Belum mengurus penyetaraan ijazah luar negeri", detail: "Lulusan kampus luar negeri wajib menyiapkan surat penyetaraan Kemendiktisaintek atau Kemenag lebih awal." },
      { title: "Mengunggah berkas di hari terakhir", detail: "Trafik portal meningkat tajam 48 jam menjelang tutup; selesaikan unggahan minimal 3 hari sebelumnya." },
    ],
  },
  chevening: {
    en: [
      { title: "Counting pre-graduation internships as work hours", detail: "Chevening requires 2,800 hours (roughly 2 years) of eligible work experience completed after your undergraduate degree." },
      { title: "Not applying to 3 eligible UK courses early", detail: "You must list 3 different eligible one-year UK Master courses and obtain at least one unconditional offer by July." },
      { title: "Generic leadership essays", detail: "Chevening panels evaluate concrete examples across Leadership, Networking, Study in the UK, and Career Plan using clear outcomes." },
    ],
    id: [
      { title: "Menghitung magang sebelum lulus sebagai jam kerja", detail: "Chevening mensyaratkan 2.800 jam kerja (sekitar 2 tahun) yang ditempuh setelah menyelesaikan studi S1." },
      { title: "Terlambat mendaftar ke 3 program S2 Inggris", detail: "Kamu wajib memilih 3 program Master satu tahun di Inggris dan meraih minimal satu unconditional offer sebelum Juli." },
      { title: "Esai kepemimpinan terlalu umum", detail: "Panel Chevening menilai bukti nyata pada empat topik: Leadership, Networking, Study in the UK, dan Career Plan." },
    ],
  },
  "mext-research": {
    en: [
      { title: "Weak or vague research plan", detail: "Embassy screening heavily weighs a clear, feasible Field of Study and Research Program Plan grounded in Japanese host labs." },
      { title: "Missing the Embassy paper/form formatting rules", detail: "Embassy of Japan in Indonesia enforces strict application form layouts, sealed transcripts, and exact photo sizes." },
      { title: "Overlooking the written exam preparation", detail: "Shortlisted Embassy track candidates sit English and/or Japanese written exams soon after document screening." },
    ],
    id: [
      { title: "Rencana riset terlalu umum", detail: "Seleksi Kedutaan sangat menilai kejelasan Field of Study and Research Program Plan yang relevan dengan laboratorium di Jepang." },
      { title: "Format formulir Kedutaan tidak sesuai ketentuan", detail: "Kedutaan Besar Jepang di Indonesia menerapkan aturan ketat untuk formulir resmi, amplop tertutup, dan ukuran pasfoto." },
      { title: "Kurang menyiapkan ujian tulis", detail: "Kandidat lolos seleksi berkas jalur Kedutaan akan mengikuti ujian tulis bahasa Inggris dan/atau Jepang." },
    ],
  },
  "fulbright-masters": {
    en: [
      { title: "Late referee submissions", detail: "Three reference letters are required; brief your referees at least 3 weeks ahead with your CV and study objectives." },
      { title: "Confusing Study Objective and Personal Statement", detail: "Keep the Study Objective focused on academic and research goals, and reserve Personal Statement for your life trajectory and impact." },
      { title: "Overlooking the J-1 two-year home residency rule", detail: "Fulbright J-1 scholars commit to returning to Indonesia for two years after finishing their US degree." },
    ],
    id: [
      { title: "Surat rekomendasi terlambat dikirim", detail: "Diperlukan tiga surat rekomendasi; hubungi pemberi rekomendasi minimal 3 minggu sebelumnya beserta CV dan draf tujuan studi." },
      { title: "Mencampur Study Objective dan Personal Statement", detail: "Fokuskan Study Objective pada rencana akademik, sedangkan Personal Statement pada perjalanan hidup dan kontribusi." },
      { title: "Melewatkan syarat tinggal kembali 2 tahun (J-1)", detail: "Penerima Fulbright dengan visa J-1 berkomitmen kembali ke Indonesia selama dua tahun setelah menyelesaikan studi." },
    ],
  },
  "australia-awards": {
    en: [
      { title: "Not aligning study field to priority development areas", detail: "Connect your proposed Australian degree directly to Indonesia's priority development sectors and your post-study reintegration plan." },
      { title: "Uploading uncertified copies", detail: "Check Oasis portal certification rules carefully for academic diplomas, transcripts, and KTP/passport scans." },
      { title: "Ignoring Equity Target Group or GoI eligibility proof", detail: "If applying under ETG or Government of Indonesia tracks, attach the required supporting letters early." },
    ],
    id: [
      { title: "Bidang studi tidak dikaitkan dengan sektor prioritas", detail: "Hubungkan jurusan pilihan di Australia secara jelas dengan sektor pembangunan prioritas Indonesia dan rencana kontribusi." },
      { title: "Mengunggah salinan tanpa legalisasi", detail: "Periksa syarat legalisasi portal Oasis untuk ijazah, transkrip, serta pindaian KTP atau paspor." },
      { title: "Lupa melampirkan bukti jalur ETG atau PNS", detail: "Bila mendaftar jalur Equity Target Group atau instansi pemerintah, siapkan surat keterangan pendukung sejak awal." },
    ],
  },
  "daad-epos": {
    en: [
      { title: "Degree older than 6 years at submission", detail: "DAAD EPOS generally requires your last academic degree to be no older than 6 years when you apply." },
      { title: "Missing 2 years of relevant professional experience", detail: "Provide official employment reference letters on company letterhead confirming at least 24 months of relevant work." },
      { title: "Assuming one universal DAAD deadline", detail: "Each EPOS university course has its own deadline between August and December; verify your chosen course brochure directly." },
    ],
    id: [
      { title: "Masa kelulusan lebih dari 6 tahun", detail: "DAAD EPOS umumnya mensyaratkan ijazah terakhir tidak lebih dari 6 tahun saat tanggal pendaftaran." },
      { title: "Surat pengalaman kerja kurang dari 2 tahun", detail: "Siapkan surat keterangan kerja berkop resmi perusahaan yang membuktikan minimal 24 bulan pengalaman relevan." },
      { title: "Mengira semua jurusan DAAD punya satu tenggat", detail: "Setiap program EPOS di universitas Jerman memiliki tenggat masing-masing antara Agustus hingga Desember." },
    ],
  },
};

function getSchemePitfalls(schemeId: string, lang: AppLanguage): readonly SchemePitfall[] {
  const found = SCHEME_PITFALLS[schemeId];
  if (found) return found[lang];
  return lang === "id"
    ? [
        { title: "Mengandalkan ringkasan tidak resmi", detail: "Selalu cocokkan syarat terbaru, batas usia, dan tenggat langsung di portal resmi penyelenggara." },
        { title: "Menunda tes bahasa dan surat rekomendasi", detail: "Pesan jadwal tes bahasa minimal 6 minggu sebelum tutup dan hubungi dosen atau atasan sejak awal." },
        { title: "Mengunggah PDF buram atau terpotong", detail: "Pastikan seluruh sudut ijazah, transkrip, dan terjemahan tersumpah terbaca jelas sebelum dikirim." },
      ]
    : [
        { title: "Relying on unofficial summaries", detail: "Always verify current eligibility rules, age cutoffs, and closing timestamps on the official provider portal." },
        { title: "Leaving language tests and referees too late", detail: "Book accredited language tests at least 6 weeks ahead and brief referees early with your CV and goals." },
        { title: "Uploading cropped or illegible scans", detail: "Check every PDF for full corners, clear university stamps, and complete sworn translations before submitting." },
      ];
}

const DETAIL_COPY: Record<
  AppLanguage,
  {
    tabs: Record<TabAgentId, string>;
    ariaPlanSummary: string;
    ariaTabList: string;
    backToStart: string;
    backToPond: string;
    savePlan: string;
    saved: string;
    deletePlan: string;
    officialPortal: string;
    notEligibility: string;
    honestyNote: (verified: number, total: number) => string;
    profileLead: string;
    statOther: string;
    verdictLead: (met: number, total: number) => string;
    verdictLeadLabel: string;
    newTabHint: string;
    chooseOption: string;
    testTypeLabel: string;
    scoreLabel: string;
    takenOnLabel: string;
    yearsLabel: string;
    statPartly: string;
    naHeading: string;
    colRequirement: string;
    colAnswer: string;
    colStatus: string;
    docReadyOption: string;
    docNotYetOption: string;
    docUnsureOption: string;
    certIssuedLabel: (test: string) => string;
    testTakenLabel: (test: string) => string;
    lowestBandLabel: string;
    exclusionCaption: string;
    exclusionNone: string;
    exclusionSome: string;
    commitCaption: string;
    commitYes: string;
    noTestYet: string;
    noWorkHint: string;
    docScanTip: string;
    reviewDraftLink: string;
    openQuestionsRow: (n: number) => string;
    costsNote: string;
    livingCostsLink: string;
    photosLabel: string;
    goToPhoto: (position: number, total: number) => string;
    campusViewAlt: (country: string, position: number) => string;
    saveLimitError: string;
    planSavedToast: string;
    viewPlans: string;
    undo: string;
    deleteDialogTitle: string;
    deleteDialogDescription: (name: string) => string;
    deleteBtn: string;
    keepBtn: string;
    aiMade: string;
    aiPlusRules: string;
    rulesEngine: string;
    unverified: string;
    zeroVerified: string;
    dismiss: string;
    changed: string;
    restored: string;
    gpaChip: (gpa: string) => string;
    // Check tab
    checkTitle: string;
    checkLead: string;
    statMet: string;
    statConfirm: string;
    statMissing: string;
    confirmBoxTitle: string;
    gapsHeading: string;
    confirmHeading: string;
    metHeading: string;
    sourceBtn: string;
    hideSourceBtn: string;
    officialSourceLink: string;
    verifiedOn: (date: string) => string;
    notYetVerifiedByPerson: string;
    ruleIdCaption: string;
    switchScholarshipLabel: string;
    noRulesListingNote: string;
    answerBtn: string;
    yesBtn: string;
    noBtn: string;
    applyBtn: string;
    // Todo tab
    todoTitle: string;
    todoLead: string;
    tasksDoneLabel: (done: number, total: number) => string;
    todoProgressOf: (total: number) => string;
    todoJumpTo: (title: string, done: boolean) => string;
    filterAll: string;
    filterOpen: string;
    filterDone: string;
    horizonWeek: string;
    horizonMonth: string;
    horizonDeadline: string;
    completedTag: string;
    leadTimeUnverified: string;
    // Timeline tab
    timelineTitle: string;
    timelineLead: string;
    timezoneLabel: string;
    referenceNotice: string;
    confirmedNotice: string;
    markDone: string;
    markedDone: string;
    basisLabels: Record<"reference_cycle" | "prep_milestone" | "confirmed", string>;
    // Costs tab
    costsTitle: string;
    coveredLegend: (n: number) => string;
    oopLegend: (n: number) => string;
    coveredColTitle: string;
    oopColTitle: string;
    sourceAsOf: (date: string) => string;
    viewFundingPage: string;
    // Documents tab
    docsTitle: string;
    docsLead: string;
    docsReadyCount: (ready: number, total: number) => string;
    cvStrengthsHeading: string;
    cvImprovementsHeading: string;
    cvLocalPrivacyNote: string;
    docCountsLine: (pages: number, words: number, referees: number) => string;
    docRequired: string;
    docConditional: string;
    stateMissing: string;
    stateProgress: string;
    stateReady: string;
    outreachTitle: string;
    copyTemplate: string;
    copiedLabel: string;
    // Community tab
    communityTitle: string;
    communityLead: string;
    channelsHeading: string;
    officialDomainLabel: (domain: string) => string;
    pitfallsHeading: string;
    consulNotesHeading: string;
    scamDefaultWarning: string;
    ruleExplanationTitle: string;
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
    ariaPlanSummary: "Scholarship workspace summary",
    ariaTabList: "Scholarship workspace tabs",
    backToStart: "Use a different CV",
    backToPond: "Back to pond",
    savePlan: "Save plan",
    saved: "Saved",
    deletePlan: "Delete plan",
    officialPortal: "Official website",
    notEligibility: "Not an eligibility decision.",
    honestyNote: (verified, total) =>
      verified === 0
        ? "Unverified: no reviewer has confirmed these rules yet."
        : verified === total
          ? `All ${total} rules were confirmed by a reviewer.`
          : `${verified} of ${total} rules were confirmed by a reviewer. The rest are unverified.`,
    profileLead: "From your CV:",
    statOther: "Not applicable",
    verdictLead: (met, total) => `${met} of ${total} requirements met`,
    verdictLeadLabel: "requirements met",
    newTabHint: "(opens in a new tab)",
    chooseOption: "Choose",
    testTypeLabel: "Test",
    scoreLabel: "Score",
    takenOnLabel: "Test date",
    yearsLabel: "Years",
    statPartly: "Partly met",
    naHeading: "Not applicable to you",
    colRequirement: "What the scholarship asks",
    colAnswer: "Your answer",
    colStatus: "Status",
    docReadyOption: "Ready",
    docNotYetOption: "Not yet",
    docUnsureOption: "Not sure",
    certIssuedLabel: (test) => `${test} certificate issue date`,
    testTakenLabel: (test) => `${test} test date`,
    lowestBandLabel: "Lowest IELTS band",
    exclusionCaption: "Does any of this apply to you?",
    exclusionNone: "None of these apply",
    exclusionSome: "One of these applies",
    commitCaption: "Do you agree to this commitment?",
    commitYes: "Yes, I agree",
    noTestYet: "Not taken yet",
    noWorkHint: "Enter 0 if you have no work experience yet.",
    docScanTip: "Scan each document as a clear PDF with all four corners visible, and add a sworn English translation where the portal asks for one.",
    reviewDraftLink: "Review a draft",
    openQuestionsRow: (n) => `Answer ${n} open question${n === 1 ? "" : "s"} in Check`,
    costsNote: "Summary of published terms, not official figures. Check current amounts, test and visa fees before paying.",
    livingCostsLink: "Open the full map",
    photosLabel: "Destination photos",
    goToPhoto: (position, total) => `Show photo ${position} of ${total}`,
    campusViewAlt: (country, position) => `${country} campus view ${position}`,
    saveLimitError: "20 plans saved. Delete one first.",
    planSavedToast: "Plan saved.",
    viewPlans: "View plans",
    undo: "Undo",
    deleteDialogTitle: "Delete this plan?",
    deleteDialogDescription: (name) =>
      `"${name}" will be permanently removed from your saved plans in this browser.`,
    deleteBtn: "Delete",
    keepBtn: "Keep",
    aiMade: "AI-made",
    aiPlusRules: "AI + Rules",
    rulesEngine: "Rules engine",
    unverified: "Unverified",
    zeroVerified: "0 Verified",
    dismiss: "Dismiss",
    changed: "Changed",
    restored: "Restored",
    gpaChip: (gpa) => `GPA ${gpa}`,
    checkTitle: "Requirements",
    checkLead: "Each published rule next to what you told us. Answer the open ones here and the check updates right away.",
    statMet: "Met",
    statConfirm: "To confirm",
    statMissing: "Missing",
    confirmBoxTitle: "Confirm missing details to update this check",
    gapsHeading: "Gaps to Address",
    confirmHeading: "Items to Confirm",
    metHeading: "Requirements You Meet",
    sourceBtn: "Source",
    hideSourceBtn: "Hide source",
    officialSourceLink: "Official source",
    verifiedOn: (date) => `Verified on ${date}`,
    notYetVerifiedByPerson: "Not yet verified by a human reviewer",
    ruleIdCaption: "Reference ID:",
    switchScholarshipLabel: "Switch scholarship",
    noRulesListingNote:
      "This scholarship is currently listing-only in our dataset. Use the official portal link above to check detailed eligibility criteria.",
    answerBtn: "Answer",
    yesBtn: "Yes",
    noBtn: "No",
    applyBtn: "Apply",
    todoTitle: "Action Plan by Horizon",
    todoLead: "What to do next, most urgent first.",
    tasksDoneLabel: (done, total) => `${done} of ${total} tasks done`,
    todoProgressOf: (total) => `of ${total} done`,
    todoJumpTo: (title, done) => `${title}${done ? " (done)" : ""}`,
    filterAll: "All",
    filterOpen: "Remaining",
    filterDone: "Done",
    horizonWeek: "This Week",
    horizonMonth: "Next 30 Days",
    horizonDeadline: "Before Deadline",
    completedTag: "Done",
    leadTimeUnverified: "Lead time unverified",
    timelineTitle: "Phased Application Timeline",
    timelineLead: "Dates from the last published cycle. The next cycle may move them.",
    timezoneLabel: "Timezone:",
    referenceNotice:
      "Next official cycle dates are not fully confirmed yet. Milestones below use the latest published reference cycle.",
    confirmedNotice: "Cycle dates reflect the latest published schedule on the official portal.",
    markDone: "Mark done",
    markedDone: "Completed",
    basisLabels: {
      reference_cycle: "Reference cycle",
      prep_milestone: "Prep milestone",
      confirmed: "Confirmed",
    },
    costsTitle: "Funding Coverage & Estimated Costs",
    coveredLegend: (n) => `Covered by scholarship (${n} items)`,
    oopLegend: (n) => `Estimated prep & out-of-pocket (${n} items)`,
    coveredColTitle: "The Scholarship Pays",
    oopColTitle: "You Pay",
    sourceAsOf: (date) => `Dataset checked ${date}`,
    viewFundingPage: "Official funding page",
    docsTitle: "Interactive Document Kit",
    docsLead: "Every document this scholarship asks for.",
    docsReadyCount: (ready, total) => `${ready} of ${total} ready`,
    cvStrengthsHeading: "Detected CV Strengths",
    cvImprovementsHeading: "Suggested CV Improvements",
    cvLocalPrivacyNote:
      "Raw CV text is never saved to browser storage for privacy. Re-upload your CV on Stage 1 if you want a fresh text audit.",
    docCountsLine: (pages, words, referees) =>
      `${pages} pages, ${words} words, ${referees} referees mentioned`,
    docRequired: "Required",
    docConditional: "Conditional",
    stateMissing: "Missing",
    stateProgress: "In progress",
    stateReady: "Ready",
    outreachTitle: "Copyable Professor or Referee Outreach Snippet",
    copyTemplate: "Copy template",
    copiedLabel: "Copied",
    communityTitle: "Official Channels and Common Mistakes",
    communityLead: "Where to get official answers, and the mistakes applicants make most.",
    channelsHeading: "Verified Official Channels",
    officialDomainLabel: (domain) => `Official domain: ${domain}`,
    pitfallsHeading: "Common Mistakes to Avoid",
    consulNotesHeading: "Practical Preparation Notes",
    scamDefaultWarning:
      "Official scholarship portals never charge broker or placement fees. Always submit directly through the official domain listed above.",
    ruleExplanationTitle: "Rule explanation",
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
    ariaPlanSummary: "Ringkasan ruang kerja beasiswa",
    ariaTabList: "Tab ruang kerja beasiswa",
    backToStart: "Pakai CV lain",
    backToPond: "Kembali ke rencana",
    savePlan: "Simpan rencana",
    saved: "Tersimpan",
    deletePlan: "Hapus rencana",
    officialPortal: "Situs resmi",
    notEligibility: "Bukan keputusan resmi penyelenggara.",
    honestyNote: (verified, total) =>
      verified === 0
        ? "Belum diverifikasi: belum ada peninjau yang mengonfirmasi aturan ini."
        : verified === total
          ? `Semua ${total} aturan sudah dikonfirmasi peninjau.`
          : `${verified} dari ${total} aturan sudah dikonfirmasi peninjau. Sisanya belum diverifikasi.`,
    profileLead: "Dari CV kamu:",
    statOther: "Tidak berlaku",
    verdictLead: (met, total) => `${met} dari ${total} syarat terpenuhi`,
    verdictLeadLabel: "syarat terpenuhi",
    newTabHint: "(terbuka di tab baru)",
    chooseOption: "Pilih",
    testTypeLabel: "Jenis tes",
    scoreLabel: "Skor",
    takenOnLabel: "Tanggal tes",
    yearsLabel: "Tahun",
    statPartly: "Sebagian terpenuhi",
    naHeading: "Tidak berlaku untukmu",
    colRequirement: "Yang diminta beasiswa",
    colAnswer: "Jawabanmu",
    colStatus: "Status",
    docReadyOption: "Siap",
    docNotYetOption: "Belum ada",
    docUnsureOption: "Belum tahu",
    certIssuedLabel: (test) => `Tanggal terbit sertifikat ${test}`,
    testTakenLabel: (test) => `Tanggal tes ${test}`,
    lowestBandLabel: "Band IELTS terendah",
    exclusionCaption: "Apakah salah satunya berlaku untukmu?",
    exclusionNone: "Tidak ada yang berlaku",
    exclusionSome: "Ada yang berlaku",
    commitCaption: "Apakah kamu menyanggupi komitmen ini?",
    commitYes: "Ya, saya sanggup",
    noTestYet: "Belum tes",
    noWorkHint: "Isi 0 bila belum punya pengalaman kerja.",
    docScanTip: "Pindai setiap dokumen jadi PDF yang jelas dengan keempat sudutnya terlihat, dan sertakan terjemahan tersumpah bila portal memintanya.",
    reviewDraftLink: "Tinjau draf",
    openQuestionsRow: (n) => `Jawab ${n} pertanyaan terbuka di Check`,
    costsNote: "Ringkasan dari ketentuan resmi, bukan angka final. Cek nominal, tarif tes, dan visa terbaru sebelum membayar.",
    livingCostsLink: "Buka peta lengkap",
    photosLabel: "Foto tujuan",
    goToPhoto: (position, total) => `Tampilkan foto ${position} dari ${total}`,
    campusViewAlt: (country, position) => `${country} tampilan kampus ${position}`,
    saveLimitError: "20 rencana tersimpan. Hapus satu terlebih dahulu.",
    planSavedToast: "Rencana tersimpan.",
    viewPlans: "Lihat rencana",
    undo: "Urungkan",
    deleteDialogTitle: "Hapus rencana ini?",
    deleteDialogDescription: (name) =>
      `"${name}" akan dihapus permanen dari daftar rencana tersimpan di browser ini.`,
    deleteBtn: "Hapus",
    keepBtn: "Simpan",
    aiMade: "Analisis AI",
    aiPlusRules: "AI + Aturan",
    rulesEngine: "Mesin aturan",
    unverified: "Belum diverifikasi",
    zeroVerified: "0 Terverifikasi",
    dismiss: "Tutup",
    changed: "Diubah",
    restored: "Dipulihkan",
    gpaChip: (gpa) => `IPK ${gpa}`,
    checkTitle: "Persyaratan",
    checkLead: "Setiap syarat resmi di samping data yang kamu berikan. Jawab yang masih terbuka di sini, hasil cek langsung diperbarui.",
    statMet: "Terpenuhi",
    statConfirm: "Perlu konfirmasi",
    statMissing: "Belum terpenuhi",
    confirmBoxTitle: "Lengkapi data yang belum terisi untuk memperbarui hasil cek",
    gapsHeading: "Celah yang Perlu Ditangani",
    confirmHeading: "Poin yang Perlu Dikonfirmasi",
    metHeading: "Syarat yang Sudah Terpenuhi",
    sourceBtn: "Sumber",
    hideSourceBtn: "Tutup sumber",
    officialSourceLink: "Sumber resmi",
    verifiedOn: (date) => `Diverifikasi pada ${date}`,
    notYetVerifiedByPerson: "Belum diverifikasi oleh peninjau manusia",
    ruleIdCaption: "ID Referensi:",
    switchScholarshipLabel: "Ganti beasiswa",
    noRulesListingNote:
      "Skema beasiswa ini saat ini berupa daftar ringkas. Buka tautan portal resmi di atas untuk memeriksa kriteria rinci.",
    answerBtn: "Jawab",
    yesBtn: "Ya",
    noBtn: "Tidak",
    applyBtn: "Simpan",
    todoTitle: "Daftar Tugas Bertahap",
    todoLead: "Yang perlu dikerjakan berikutnya, dari yang paling mendesak.",
    tasksDoneLabel: (done, total) => `${done} dari ${total} tugas selesai`,
    todoProgressOf: (total) => `dari ${total} selesai`,
    todoJumpTo: (title, done) => `${title}${done ? " (selesai)" : ""}`,
    filterAll: "Semua",
    filterOpen: "Tersisa",
    filterDone: "Selesai",
    horizonWeek: "Minggu Ini",
    horizonMonth: "30 Hari ke Depan",
    horizonDeadline: "Sebelum Tenggat",
    completedTag: "Selesai",
    leadTimeUnverified: "Estimasi waktu belum terverifikasi",
    timelineTitle: "Linimasa Tahapan Pendaftaran",
    timelineLead: "Tanggal dari siklus terakhir yang dipublikasikan. Siklus berikutnya bisa bergeser.",
    timezoneLabel: "Zona waktu:",
    referenceNotice:
      "Tanggal resmi siklus berikutnya belum sepenuhnya diumumkan. Tahapan di bawah mengikuti siklus referensi terakhir.",
    confirmedNotice: "Jadwal mengikuti kalender terbaru yang dipublikasikan di portal resmi.",
    markDone: "Tandai selesai",
    markedDone: "Selesai",
    basisLabels: {
      reference_cycle: "Siklus referensi",
      prep_milestone: "Target persiapan",
      confirmed: "Terkonfirmasi",
    },
    costsTitle: "Cakupan Pendanaan & Estimasi Biaya",
    coveredLegend: (n) => `Ditanggung beasiswa (${n} komponen)`,
    oopLegend: (n) => `Estimasi biaya persiapan pribadi (${n} komponen)`,
    coveredColTitle: "Ditanggung Beasiswa",
    oopColTitle: "Kamu Bayar",
    sourceAsOf: (date) => `Dataset diperiksa ${date}`,
    viewFundingPage: "Halaman pendanaan resmi",
    docsTitle: "Kit Dokumen Interaktif",
    docsLead: "Semua dokumen yang diminta beasiswa ini.",
    docsReadyCount: (ready, total) => `${ready} dari ${total} siap`,
    cvStrengthsHeading: "Kekuatan CV Terdeteksi",
    cvImprovementsHeading: "Saran Perbaikan CV",
    cvLocalPrivacyNote:
      "Teks CV mentah tidak pernah disimpan ke penyimpanan browser demi privasi. Unggah ulang CV di Tahap 1 bila ingin audit teks baru.",
    docCountsLine: (pages, words, referees) =>
      `${pages} halaman, ${words} kata, ${referees} referensi terdeteksi`,
    docRequired: "Wajib",
    docConditional: "Kondisional",
    stateMissing: "Belum ada",
    stateProgress: "Diproses",
    stateReady: "Siap",
    outreachTitle: "Draf Surel Permintaan Rekomendasi atau Kontak Profesor",
    copyTemplate: "Salin draf",
    copiedLabel: "Tersalin",
    communityTitle: "Kanal Resmi dan Kesalahan Umum",
    communityLead: "Tempat mendapat jawaban resmi, dan kesalahan yang paling sering dibuat pelamar.",
    channelsHeading: "Kanal Resmi Terverifikasi",
    officialDomainLabel: (domain) => `Domain resmi: ${domain}`,
    pitfallsHeading: "Kesalahan Umum yang Perlu Dihindari",
    consulNotesHeading: "Catatan Persiapan Praktis",
    scamDefaultWarning:
      "Portal beasiswa resmi tidak pernah memungut biaya perantara atau agen. Selalu daftar langsung melalui domain resmi di atas.",
    ruleExplanationTitle: "Penjelasan aturan",
  },
};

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

/** Last number in a string such as "6.5" or "IELTS 6.5"; null when there is none. */
function lastNumberIn(raw: unknown): number | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const matches = String(raw).match(/\d+(?:[.,]\d+)?/g);
  if (!matches) return null;
  const n = Number.parseFloat(matches[matches.length - 1].replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * The scholarship's minimum for a profile dial, taken from the verdict inputs the
 * engine records (`minGpa` for the GPA rule, `minimum` for the English test rule).
 * Returns null when the rules don't state one, or when it can't sit on this dial's
 * scale (e.g. a minimum for a different test).
 */
function findDialMinimum(
  dialId: string,
  dialLabel: string,
  max: number,
  verdicts: readonly Verdict[],
): number | null {
  for (const v of verdicts) {
    const inputs = (v as { inputsUsed?: Record<string, unknown> }).inputsUsed ?? {};
    let min: number | null = null;
    if (dialId === "gpa") {
      min = lastNumberIn(inputs.minGpa);
    } else if (dialId === "english" && inputs.minimum !== undefined) {
      const test = typeof inputs.test === "string" ? inputs.test : String(inputs.minimum);
      const sameTest = test
        .toLowerCase()
        .replace(/[^a-z]/g, "")
        .includes(dialLabel.toLowerCase().split(" ")[0].replace(/[^a-z]/g, ""));
      if (sameTest) min = lastNumberIn(inputs.minimum);
    }
    if (min !== null && min > 0 && min <= max) return min;
  }
  return null;
}

function nonEmptyStrings(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    .map((item) => item.trim());
}

function sanitizeOutputsForSnapshot(outputs: LiveAgentOutputs | null): Record<string, unknown> | undefined {
  if (!outputs) return undefined;
  try {
    const clone = JSON.parse(JSON.stringify(outputs)) as Record<string, unknown>;
    delete clone.cvText;
    delete clone.rawPdf;
    return clone;
  } catch {
    return undefined;
  }
}

function extractPlanLiveOutputs(plan: PlanSnapshot | null): LiveAgentOutputs | null {
  if (!plan) return null;
  const extended = plan as PlanSnapshot & { liveOutputs?: unknown };
  if (extended.liveOutputs && typeof extended.liveOutputs === "object") {
    return extended.liveOutputs as LiveAgentOutputs;
  }
  const nested = (plan.agentOutputs as { liveOutputs?: unknown } | undefined)?.liveOutputs;
  if (nested && typeof nested === "object") {
    return nested as LiveAgentOutputs;
  }
  return null;
}

function classifyTaskHorizon(priority: "High" | "Medium" | "Low", timeframe: string): TaskHorizon {
  const lower = timeframe.toLowerCase();
  if (
    priority === "High" ||
    lower.includes("week") ||
    lower.includes("minggu") ||
    lower.includes("now") ||
    lower.includes("segera") ||
    lower.includes("day") ||
    lower.includes("hari")
  ) {
    return "week";
  }
  if (
    priority === "Low" ||
    lower.includes("deadline") ||
    lower.includes("tenggat") ||
    lower.includes("submit") ||
    lower.includes("kirim") ||
    lower.includes("final")
  ) {
    return "deadline";
  }
  return "month";
}

function formatStageAnchor(start?: string, end?: string, lang: AppLanguage = "en"): string {
  const formatMonthYear = (iso: string) => {
    const parts = iso.split("-");
    if (parts.length < 2) return iso;
    const monthsEn = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthsId = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const mIdx = Number.parseInt(parts[1], 10) - 1;
    const label = (lang === "id" ? monthsId : monthsEn)[mIdx] ?? parts[1];
    return `${label} ${parts[0]}`;
  };
  if (start && end) {
    const a = formatMonthYear(start);
    const b = formatMonthYear(end);
    return a === b ? a : `${a} to ${b}`;
  }
  if (end) return formatMonthYear(end);
  if (start) return formatMonthYear(start);
  return lang === "id" ? "Persiapan" : "Prep phase";
}

function formatCriterionOptionLabel(opt: string, lang: AppLanguage = "en"): string {
  if (lang === "id") {
    const map: Record<string, string> = {
      yes: "Ya",
      no: "Tidak",
      overseas: "Luar negeri",
      domestic: "Dalam negeri",
      umum: "Umum",
      afirmasi: "Afirmasi",
      pns: "PNS / ASN",
      dosen: "Dosen / Pendidik",
      master: "Magister (S2)",
      phd: "Doktor (S3)",
      bachelor: "Sarjana (S1)",
    };
    const lower = opt.trim().toLowerCase();
    if (map[lower]) return map[lower];
  }
  return opt
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const INPUT_LABEL_ID_MAP: Readonly<Record<string, string>> = {
  "Target degree level": "Jenjang studi tujuan",
  "Scholarship criterion": "Jalur / kriteria beasiswa",
  "Application track": "Jalur pendaftaran",
  "Study location": "Lokasi studi",
  "Planned application submission date": "Rencana tanggal pendaftaran",
  Citizenship: "Kewarganegaraan",
  "Country of residence": "Negara domisili",
  "Date of birth": "Tanggal lahir",
  "Highest completed degree": "Gelar terakhir yang diselesaikan",
  "Degree completion date": "Tanggal kelulusan gelar",
  "First academic degree completion date": "Tanggal lulus gelar sarjana pertama",
  "Grade point average (GPA / IPK)": "Indeks Prestasi Kumulatif (IPK)",
  "Do you hold an Unconditional Letter of Acceptance?":
    "Apakah kamu sudah memegang LoA Unconditional?",
  "Work experience periods": "Periode pengalaman kerja",
  "Language test score (e.g. IELTS / TOEFL)":
    "Skor tes bahasa (mis. IELTS / TOEFL)",
  "Language test score and lowest band (e.g. IELTS 7.0, min band 6.5)":
    "Skor tes bahasa dan sub-skor terendah (mis. IELTS 7.0, min 6.5)",
};

function localizeInputLabel(label: string, lang: AppLanguage): string {
  if (lang !== "id") return label;
  const trimmed = label.trim();
  if (INPUT_LABEL_ID_MAP[trimmed]) return INPUT_LABEL_ID_MAP[trimmed];

  if (/^Find out:\s*/i.test(trimmed)) {
    const rest = trimmed.replace(/^Find out:\s*/i, "");
    return `Cari tahu: ${localizeInputLabel(rest, lang)}`;
  }

  return trimmed
    .replace(/\bAcademic transcripts?\b/gi, "Transkrip nilai akademik")
    .replace(/\bOfficial transcripts?\b/gi, "Transkrip nilai resmi")
    .replace(/\bTranscripts?\b/gi, "Transkrip nilai")
    .replace(/\bRecommendation letters?\b/gi, "Surat rekomendasi")
    .replace(/\bReference letters?\b/gi, "Surat referensi / rekomendasi")
    .replace(/\bReferee reports?\b/gi, "Laporan pemberi referensi")
    .replace(/\bStatement of purpose\b/gi, "Esai tujuan studi (Statement of Purpose)")
    .replace(/\bPersonal statement\b/gi, "Esai pribadi (Personal Statement)")
    .replace(/\bStudy plan\b/gi, "Rencana studi")
    .replace(/\bResearch proposal\b/gi, "Proposal riset")
    .replace(/\bDegree certificate\b/gi, "Ijazah kelulusan")
    .replace(/\bDiploma\b/gi, "Ijazah")
    .replace(/\bPassport\b/gi, "Paspor")
    .replace(/\bMedical check(?:up)?\b/gi, "Pemeriksaan medis")
    .replace(/\bHealth certificate\b/gi, "Surat keterangan sehat")
    .replace(/\bLanguage certificate\b/gi, "Sertifikat tes bahasa")
    .replace(/\bWork experience\b/gi, "Pengalaman kerja")
    .replace(/\bNationality\b/gi, "Kewarganegaraan")
    .replace(/\bCitizenship\b/gi, "Kewarganegaraan")
    .replace(/\bApplication form\b/gi, "Formulir pendaftaran")
    .replace(/\bLetter of Acceptance\b/gi, "Surat Penerimaan (LoA)")
    .replace(/\bGPA\b/g, "IPK");
}

function localizeReasonLine(reason: string, lang: AppLanguage): string {
  if (lang !== "id" || !reason) return reason;
  if (reason.startsWith("Needs: ")) {
    const body = reason
      .slice(7)
      .replace(/\.$/, "")
      .split(/\s*,\s*/)
      .map((part) => localizeFieldPhraseId(part))
      .join(", ");
    return `Perlu: ${body}.`;
  }
  return reason
    .replace(/^You entered (.+), age (.+) on (.+)\. Limit: (.+)\.$/, "Kamu mengisi $1, usia $2 pada $3. Batas: $4.")
    .replace(/^You entered (.+)\. Cutoff: born on or after (.+)\.$/, "Kamu mengisi $1. Batas: lahir pada atau setelah $2.")
    .replace(/^You entered (.+), which is before the cutoff (.+)\.$/, "Kamu mengisi $1, sebelum batas tanggal $2.")
    .replace(/^You entered GPA (.+) on the (.+) scale\. Minimum: (.+)\.$/, "Kamu mengisi IPK $1 pada skala $2. Minimum: $3.")
    .replace(/^You entered (.+) (.+), meeting the minimum (.+)\.$/, "Kamu mengisi $1 $2, memenuhi minimum $3.")
    .replace(/^You entered (.+) (.+)\. Minimum required: (.+)\.$/, "Kamu mengisi $1 $2. Minimum yang dibutuhkan: $3.")
    .replace(/^Your (.+) lowest band is (.+)\. Minimum per band: (.+)\.$/, "Sub-skor terendah $1 kamu adalah $2. Minimum per bagian: $3.")
    .replace(/^No Unconditional Letter of Acceptance waiver is active for this check\.$/, "Tidak ada pembebasan LoA Unconditional yang aktif untuk pemeriksaan ini.")
    .replace(/^You declared an Unconditional Letter of Acceptance, which waives the language certificate checks\.$/, "Kamu menyatakan memiliki LoA Unconditional sehingga cek sertifikat bahasa dibebaskan.")
    .replace(/^Waived because you declared an Unconditional Letter of Acceptance\.$/, "Dibebaskan karena kamu memiliki LoA Unconditional.")
    .replace(/^Validity cannot be checked until an entered language test meets the minimum score\.$/, "Masa berlaku belum dapat diperiksa sebelum skor tes bahasa memenuhi nilai minimum.")
    .replace(/^All (\d+) of (\d+) listed documents are marked ready\.$/, "Seluruh $1 dari $2 dokumen terdaftar sudah ditandai siap.")
    .replace(/^Partly met: (\d+) of (\d+) documents ready\.$/, "Terpenuhi sebagian: $1 dari $2 dokumen siap.")
    .replace(/^0 of (\d+) listed documents are marked ready\.$/, "0 dari $1 dokumen terdaftar sudah ditandai siap.")
    .replace(/^You confirmed this post-study commitment\.$/, "Kamu mengonfirmasi komitmen pascastudi ini.")
    .replace(/^You indicated you cannot accept this post-study commitment\.$/, "Kamu menyatakan tidak dapat memenuhi komitmen pascastudi ini.")
    .replace(/^No service bond applies to this programme\.$/, "Tidak ada ikatan dinas untuk program ini.")
    .replace(/^You answered No to this exclusion condition\.$/, "Kamu menjawab Tidak pada kondisi pengecualian ini.")
    .replace(/^You answered Yes to this exclusion condition\.$/, "Kamu menjawab Ya pada kondisi pengecualian ini.")
    .replace(/^You entered (.+), which matches the requirement\.$/, "Kamu mengisi $1, sesuai dengan persyaratan.")
    .replace(/^You entered (.+), which does not match the accepted values \((.+)\)\.$/, "Kamu mengisi $1, belum sesuai nilai yang diterima ($2).")
    .replace(/^You answered I do not know\.$/, "Kamu memilih belum tahu / tidak yakin.")
    .replace(/^Does not apply to the selected option or criterion\.$/, "Tidak berlaku untuk jalur atau pilihan yang dipilih.")
    .replace(/^Not checked by Overseas for this criterion\. See the official page\.$/, "Belum diperiksa otomatis oleh Overseas untuk jalur ini. Periksa halaman resmi.")
    .replace(/^Requires a manual check against the official provider guidelines\.$/, "Memerlukan pemeriksaan manual pada panduan resmi penyelenggara.")
    .replace(/^Status:\s*/i, "Status: ");
}

function localizeFieldPhraseId(phrase: string): string {
  const lower = phrase.trim().toLowerCase();
  const map: Record<string, string> = {
    "date of birth": "tanggal lahir",
    citizenship: "kewarganegaraan",
    "country of residence": "negara domisili",
    "target degree level": "jenjang studi tujuan",
    "study location": "lokasi studi",
    criterion: "jalur beasiswa",
    track: "jalur pendaftaran",
    "planned submission date": "rencana tanggal pendaftaran",
    "prior degree level": "jenjang gelar sebelumnya",
    "degree completion date": "tanggal kelulusan gelar",
    "first degree completion date": "tanggal lulus gelar pertama",
    gpa: "IPK",
    "language test": "tes bahasa",
    "language test date": "tanggal tes bahasa",
    "language certificate issue date": "tanggal terbit sertifikat bahasa",
    "lowest test band score": "sub-skor tes terendah",
    "work experience periods": "periode pengalaman kerja",
    "unconditional letter of acceptance status": "status LoA Unconditional",
    "academic transcript": "transkrip nilai akademik",
    "academic transcripts": "transkrip nilai akademik",
    "degree certificate": "ijazah kelulusan",
    "reference letters": "surat rekomendasi",
    "personal statement": "esai pribadi",
    passport: "paspor",
    "national id (ktp)": "KTP",
    "letter of acceptance (loa)": "LoA",
    "research proposal": "proposal riset",
    "application form": "formulir pendaftaran",
    "language test certificate": "sertifikat tes bahasa",
    "health certificate": "surat keterangan sehat",
  };
  return map[lower] ?? localizeInputLabel(phrase, "id");
}

function localizeRuleStatement(statement: string, lang: AppLanguage): string {
  if (lang !== "id" || !statement) return statement;
  return localizeInputLabel(statement, "id")
    .replace(/\bMaximum age\b/gi, "Batas usia maksimum")
    .replace(/\bMinimum GPA\b/gi, "IPK minimum")
    .replace(/\bMinimum work experience\b/gi, "Pengalaman kerja minimum")
    .replace(/\bEnglish proficiency\b/gi, "Kemampuan bahasa Inggris")
    .replace(/\bReturn to home country\b/gi, "Kewajiban kembali ke negara asal")
    .replace(/\bEligible nationality\b/gi, "Kewarganegaraan yang memenuhi syarat")
    .replace(/\bRequired documents\b/gi, "Dokumen yang dipersyaratkan");
}

/** Timeline horizon arc in its SVG viewBox (760 x 184); shared by the nodes and the ASCII sea. */
const TIMELINE_ARC = { p0: [48, 148], p1: [380, 28], p2: [712, 148] } as const;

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
  const tablistId = useId();
  const { lang } = useLanguage();
  const copy = DETAIL_COPY[lang];

  const [activeTab, setActiveTab] = useState<TabAgentId>(initialTab);
  const [tabDirection, setTabDirection] = useState<1 | -1>(1);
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
  const [explainTarget, setExplainTarget] = useState<ExplainTarget | null>(null);
  const [expandedRuleIds, setExpandedRuleIds] = useState<Record<string, boolean>>({});
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, string>>({});
  const [editingRuleIds, setEditingRuleIds] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [copiedOutreach, setCopiedOutreach] = useState(false);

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

  // Live outputs: strict separation between office session and saved plan snapshot!
  const [rawLiveOutputs, setLiveOutputs] = useState<LiveAgentOutputs | null>(() =>
    mode === "plan" ? extractPlanLiveOutputs(planSnapshot) : null,
  );
  const [extractedProfile, setExtractedProfile] = useState<ExtractedProfileMeta | null>(null);
  const [sessionMediaImages, setSessionMediaImages] = useState<string[] | undefined>(
    planSnapshot?.mediaImages,
  );

  // Per-scheme document 3-state tracking

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const hasOpenEditor = Object.values(editingRuleIds).some(Boolean);
    if (!hasOpenEditor) return;

    const handlePointerDown = (e: MouseEvent | PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest(".ws-req-answered--open")) {
        setEditingRuleIds({});
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setEditingRuleIds({});
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [editingRuleIds]);

  // Cross-plan contamination fix: mode="plan" reads ONLY from planSnapshot, never sessionStorage
  useEffect(() => {
    if (mode === "plan") {
      setLiveOutputs(extractPlanLiveOutputs(planSnapshot));
      setExtractedProfile(null);
      setSessionMediaImages(planSnapshot?.mediaImages);
      return;
    }

    if (typeof window === "undefined" || !window.sessionStorage) return;

    const activeRun = loadActiveRunSession();
    if (activeRun?.mediaImages && activeRun.mediaImages.length > 0) {
      setSessionMediaImages(activeRun.mediaImages);
    }

    let loadedLive: LiveAgentOutputs | null = null;
    try {
      const raw = window.sessionStorage.getItem(LIVE_OUTPUTS_SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LiveAgentOutputs | null;
        if (parsed && typeof parsed === "object") {
          loadedLive = parsed;
        }
      }
    } catch {
      // Ignore malformed live outputs storage
    }

    if (!loadedLive && activeRun?.agentOutputs && typeof activeRun.agentOutputs === "object") {
      loadedLive = activeRun.agentOutputs as LiveAgentOutputs;
    }
    setLiveOutputs(loadedLive);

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
  }, [mode, planSnapshot]);

  // Escape key closes dialogs/drawers and skips Save Plan koi flight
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
  const liveOwnerSchemeId =
    mode === "plan"
      ? planSnapshot?.focusSchemeId
      : (loadActiveRunSession()?.liveOutputsSchemeId ?? initialFocusSchemeId);
  const liveOutputs = scopeLiveOutputs(rawLiveOutputs, liveOwnerSchemeId, activeFocusSchemeId);
  const focusEntry =
    bundle.schemeChecks.find((e) => e.scheme.id === activeFocusSchemeId) ??
    bundle.schemeChecks[0];
  const focusScheme = focusEntry?.scheme ?? getSchemeById(activeFocusSchemeId);
  const focusProvider = focusScheme ? getProviderById(focusScheme.providerId) : undefined;
  const focusCycle = focusScheme ? getCurrentCycle(focusScheme.id) : undefined;

  const effectiveDestination = resolveEffectiveDestination(
    answers.destination,
    activeFocusSchemeId,
  );
  const effectiveAnswers: StartAnswers = {
    ...answers,
    destination: effectiveDestination,
  };
  const planName =
    planSnapshot?.name ??
    focusScheme?.name ??
    formatAutoPlanName(effectiveAnswers, activeFocusSchemeId);

  const toggleDoneStop = (stopId: string) => {
    setRouteState((prev) => {
      const exists = prev.doneStopIds.includes(stopId);
      const nextDone = exists
        ? prev.doneStopIds.filter((id) => id !== stopId)
        : [...prev.doneStopIds, stopId];
      const nextState = { ...prev, doneStopIds: nextDone };
      if (mode === "office") {
        const activeRun = loadActiveRunSession();
        if (activeRun) {
          saveActiveRunSession({ ...activeRun, routeState: nextState });
        }
      }
      return nextState;
    });
  };

  // Destination photos (distinct per-scheme official portal screenshot first, followed by country campus/landmark shots)
  const resolvedPhotos = useMemo(() => {
    const portalShot = getSchemePortalScreenshot(activeFocusSchemeId);
    const fallbacks = getFallbackMediaForPlan(activeFocusSchemeId, effectiveDestination);
    const primary =
      mode === "plan"
        ? planSnapshot?.mediaImages && planSnapshot.mediaImages.length > 0
          ? planSnapshot.mediaImages
          : fallbacks
        : sessionMediaImages && sessionMediaImages.length > 0
          ? sessionMediaImages
          : fallbacks;
    // Destination photos first; the portal screenshot (if any) goes last, since the hero already
    // links to the official website. Fallbacks and session media may both list it first.
    const ordered = [...primary, ...fallbacks].filter((u) => u !== portalShot);
    if (portalShot) ordered.push(portalShot);
    const merged: string[] = [];
    const seen = new Set<string>();
    for (const url of ordered) {
      if (!url || seen.has(url)) continue;
      seen.add(url);
      merged.push(url);
      if (merged.length === 6) break;
    }
    return merged;
  }, [activeFocusSchemeId, effectiveDestination, mode, planSnapshot?.mediaImages, sessionMediaImages]);


  // Costs tab: living-cost map and side-by-side comparison
  const [costCurrency, setCostCurrency] = useState<"IDR" | "USD">("IDR");
  const [costCompareIds, setCostCompareIds] = useState<string[]>([]);
  const effectiveCompareIds = useMemo(() => {
    const clean = costCompareIds.filter((id) => id !== activeFocusSchemeId);
    if (clean.length > 0) return clean.slice(0, 2);
    return getSiblingSchemesForComparison(activeFocusSchemeId).map((s) => s.schemeId);
  }, [costCompareIds, activeFocusSchemeId]);
  const toggleCostCompare = (schemeId: string) => {
    if (schemeId === activeFocusSchemeId) return;
    setCostCompareIds((prev) => {
      const base =
        prev.length > 0
          ? prev
          : getSiblingSchemesForComparison(activeFocusSchemeId).map((s) => s.schemeId);
      if (base.includes(schemeId)) return base.filter((id) => id !== schemeId);
      return [...base.filter((id) => id !== activeFocusSchemeId).slice(0, 1), schemeId];
    });
  };

  const [flashTaskId, setFlashTaskId] = useState<string | null>(null);
  const [popTaskId, setPopTaskId] = useState<string | null>(null);
  const [selectedTimelineIdx, setSelectedTimelineIdx] = useState<number>(0);
  const [timelineSlideDir, setTimelineSlideDir] = useState<1 | -1>(1);
  const toggleTask = (taskId: string) => {
    toggleDoneStop(taskId);
    setPopTaskId(taskId);
    window.setTimeout(() => setPopTaskId((cur) => (cur === taskId ? null : cur)), 600);
  };
  const jumpToTask = (taskId: string) => {
    const row = document.getElementById(`todo-${taskId}`);
    if (!row) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
    row.querySelector<HTMLInputElement>("input[type=checkbox]")?.focus({ preventScroll: true });
    setFlashTaskId(taskId);
    window.setTimeout(() => setFlashTaskId((cur) => (cur === taskId ? null : cur)), 1400);
  };

  const handleSelectTab = (tabId: TabAgentId) => {
    if (tabId !== activeTab) {
      const prevIdx = TAB_AGENTS.findIndex((t) => t.id === activeTab);
      const nextIdx = TAB_AGENTS.findIndex((t) => t.id === tabId);
      if (prevIdx !== -1 && nextIdx !== -1) {
        setTabDirection(nextIdx >= prevIdx ? 1 : -1);
      }
    }
    setActiveTab(tabId);
    setExplainTarget(null);
    onTabChangeUrl?.(tabId);
    tabRefs.current[tabId]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: reducedMotion ? "auto" : "smooth",
    });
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
    if (savedPlanId) return;
    setSaveLimitReached(false);

    const cleanLive = sanitizeOutputsForSnapshot(liveOutputs);
    const payload = {
      name: planName,
      answers: effectiveAnswers,
      dossier,
      focusSchemeId: activeFocusSchemeId,
      agentOutputs: {
        summaryLine: bundle.summaryLine,
        focusSchemeId: activeFocusSchemeId,
        ...(cleanLive ? { liveOutputs: cleanLive } : {}),
      },
      ...(cleanLive ? { liveOutputs: cleanLive } : {}),
      routeState,
      mediaImages: resolvedPhotos,
    };

    const res = savePlanSnapshot(
      payload as Parameters<typeof savePlanSnapshot>[0] & {
        liveOutputs?: Record<string, unknown>;
      },
    );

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

  // Bug 3 fix: handle EVERY missing dossier field cleanly so Answer buttons always work
  const handleInlineAnswer = (q: QuestionDescriptor, rawVal: string) => {
    const next = structuredClone(dossier);
    const val = rawVal.trim();

    if (q.field.startsWith("flags.")) {
      const flagKey = q.field.slice("flags.".length);
      next.flags = { ...next.flags, [flagKey]: val === "yes" || val === "true" };
    } else if (q.field.startsWith("commitments.")) {
      const commitKey = q.field.slice("commitments.".length);
      next.commitments = { ...next.commitments, [commitKey]: val === "yes" || val === "true" };
    } else if (q.kind === "documents" && q.documentItems && q.documentItems.length > 0) {
      const boolVal = val === "yes" || val === "true";
      const docPatch: Record<string, boolean | null> = { ...next.documentsReady };
      for (const item of q.documentItems) {
        docPatch[item.key] = boolVal;
      }
      next.documentsReady = docPatch;
    } else if (q.field.startsWith("documentsReady.")) {
      const docKey = q.field.slice("documentsReady.".length);
      next.documentsReady = { ...next.documentsReady, [docKey]: val === "yes" || val === "true" };
    } else if (q.field === "plan.level") {
      next.plan = {
        ...next.plan,
        level: val === "S3" ? "S3" : "S2",
      };
    } else if (q.field === "plan.studyLocation") {
      next.plan = {
        ...next.plan,
        studyLocation: val === "domestic" ? "domestic" : "overseas",
      };
    } else if (q.field === "plan.criterion") {
      next.plan = {
        ...next.plan,
        criterion: val || q.options?.[0] || "umum",
      };
    } else if (q.field === "plan.track") {
      next.plan = {
        ...next.plan,
        track: val || q.options?.[0] || "non_targeted",
      };
    } else if (q.field === "plan.plannedSubmission") {
      if (!val) return;
      next.plan = {
        ...next.plan,
        plannedSubmission: val,
      };
    } else if (q.field === "citizenship") {
      next.citizenship = val === "OTHER" ? "OTHER" : "ID";
    } else if (q.field === "residenceCountry") {
      next.residenceCountry = val === "OTHER" ? "OTHER" : "ID";
    } else if (q.field === "birthDate") {
      if (!val) return;
      next.birthDate = val;
    } else if (q.field === "degree.gpa") {
      if (!val) return;
      next.degree = {
        ...(next.degree ?? {}),
        gpa: { value: val, scale: "4.0" },
      };
    } else if (q.field === "degree.level") {
      if (!val) return;
      next.degree = {
        ...(next.degree ?? {}),
        level: val,
      };
    } else if (q.field === "degree.completedOn") {
      if (!val) return;
      const completedDate = val;
      next.degree = {
        ...(next.degree ?? {}),
        completedOn: completedDate,
        firstCompletedOn: next.degree?.firstCompletedOn ?? completedDate,
      };
    } else if (q.field === "degree.firstCompletedOn") {
      if (!val) return;
      next.degree = {
        ...(next.degree ?? {}),
        firstCompletedOn: val,
      };
    } else if (q.field === "tests") {
      if (val === "none") {
        next.tests = [];
        next.flags = { ...(next.flags ?? {}), noEnglishTestYet: true };
      } else {
        // Dates and the IELTS lowest band are stored only when the student typed/picked them.
        let entry: Dossier["tests"][number] | null = buildDossierTestFromAnswer(
          val,
          extractLabeledTestDates(val),
        );
        if (!entry) {
          const parsedStructured = testEntryFromAnswer(val);
          if (parsedStructured) {
            entry = {
              test: parsedStructured.test,
              score: parsedStructured.score,
              scale: parsedStructured.scale,
              ...(parsedStructured.takenOn
                ? { takenOn: parsedStructured.takenOn, issuedOn: parsedStructured.takenOn }
                : {}),
            };
          }
        }
        if (!entry) {
          const bareNumM = /^\s*(\d+(?:\.\d+)?)\s*$/.exec(val);
          const scoreNum = bareNumM ? Number.parseFloat(bareNumM[1]) : Number.NaN;
          if (Number.isFinite(scoreNum) && scoreNum >= 310 && scoreNum <= 677) {
            entry = { test: "TOEFL_ITP", score: String(Math.round(scoreNum)), scale: "310-677" };
          } else if (Number.isFinite(scoreNum) && scoreNum > 9 && scoreNum <= 120) {
            entry = { test: "TOEFL_IBT", score: String(Math.round(scoreNum)), scale: "0-120" };
          } else if (Number.isFinite(scoreNum) && scoreNum >= 1 && scoreNum <= 9) {
            entry = { test: "IELTS", score: String(scoreNum), scale: "0-9" };
          }
        }
        if (!entry) {
          return;
        }
        next.tests = [
          ...next.tests.filter((t) => t.test !== entry.test),
          entry,
        ];
        if (next.flags?.noEnglishTestYet) {
          next.flags = { ...next.flags, noEnglishTestYet: false };
        }
      }
    } else if (q.field === "work") {
      const years = Number.parseFloat(val);
      if (years === 0) {
        next.work = [];
        next.flags = { ...(next.flags ?? {}), noPostGradWorkExperience: true };
      } else if (Number.isFinite(years) && years > 0) {
        const clampedYears = Math.min(30, years);
        // The question asks for full-time years, counted back from the real current date.
        const endIso = getToday();
        const endMs = Date.parse(`${endIso}T00:00:00Z`);
        const days = Math.max(30, Math.round(clampedYears * 365));
        const startIso = new Date(endMs - days * 86_400_000).toISOString().slice(0, 10);
        next.work = [
          {
            start: startIso,
            end: endIso,
            hoursPerWeek: 40,
            type: "full_time",
          },
        ];
        if (next.flags?.noPostGradWorkExperience) {
          next.flags = { ...next.flags, noPostGradWorkExperience: false };
        }
      }
    }

    setDossier(next);
    if (mode === "office") {
      const activeRun = loadActiveRunSession();
      if (activeRun) {
        saveActiveRunSession({ ...activeRun, dossier: next });
      }
    }
  };

  // Normalized live outputs per agent
  const liveInspectorSummary = liveOutputs?.inspector?.aiSummary?.trim() || "";
  const livePlannerSummary = liveOutputs?.planner?.aiSummary?.trim() || "";
  const livePlannerActions = useMemo<LivePlannerAction[]>(
    () =>
      Array.isArray(liveOutputs?.planner?.aiActions)
        ? liveOutputs.planner.aiActions.filter(
            (a): a is LivePlannerAction =>
              Boolean(
                a &&
                  typeof a === "object" &&
                  typeof a.title === "string" &&
                  a.title.trim().length > 0,
              ),
          )
        : [],
    [liveOutputs?.planner?.aiActions],
  );
  const hasLivePlanner = Boolean(livePlannerSummary || livePlannerActions.length > 0);

  const liveTelegraphistSummary = liveOutputs?.telegraphist?.aiSummary?.trim() || "";
  const liveTelegraphistMilestones = useMemo<LiveTelegraphistMilestone[]>(
    () =>
      Array.isArray(liveOutputs?.telegraphist?.aiMilestones)
        ? liveOutputs.telegraphist.aiMilestones.filter(
            (m): m is LiveTelegraphistMilestone =>
              Boolean(
                m &&
                  typeof m === "object" &&
                  typeof m.title === "string" &&
                  m.title.trim().length > 0,
              ),
          )
        : [],
    [liveOutputs?.telegraphist?.aiMilestones],
  );
  const hasLiveTelegraphist = Boolean(liveTelegraphistSummary || liveTelegraphistMilestones.length > 0);

  const liveCartographerSummary = liveOutputs?.cartographer?.aiSummary?.trim() || "";
  const liveCartographerItems = useMemo<LiveCartographerBudgetItem[]>(
    () =>
      Array.isArray(liveOutputs?.cartographer?.aiBudgetItems)
        ? liveOutputs.cartographer.aiBudgetItems.filter(
            (item): item is LiveCartographerBudgetItem =>
              Boolean(
                item &&
                  typeof item === "object" &&
                  typeof item.category === "string" &&
                  item.category.trim().length > 0,
              ),
          )
        : [],
    [liveOutputs?.cartographer?.aiBudgetItems],
  );
  const hasLiveCartographer = Boolean(liveCartographerSummary || liveCartographerItems.length > 0);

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
    (activeTab === "inspector" && Boolean(liveInspectorSummary)) ||
    (activeTab === "planner" && hasLivePlanner) ||
    (activeTab === "telegraphist" && hasLiveTelegraphist) ||
    (activeTab === "cartographer" && hasLiveCartographer) ||
    (activeTab === "examiner" && hasLiveExaminer) ||
    (activeTab === "community" && hasLiveCommunity);

  // Single-scholarship Check verdicts & counts
  const isRuleNotMetByNoTestFlag = (v: Verdict): boolean => {
    if (v.status !== "unknown") return false;
    if (dossier.flags?.noEnglishTestYet !== true || dossier.tests.length > 0) return false;
    const needed = v.inputsNeeded ?? [];
    return needed.length > 0 && needed.every((f) => f === "tests" || f.startsWith("tests."));
  };

  const focusVerdicts = useMemo<Verdict[]>(() => {
    const raw = focusEntry?.check.verdicts ?? [];
    if (dossier.flags?.noEnglishTestYet !== true || dossier.tests.length > 0) {
      return [...raw];
    }
    return raw.map((v) =>
      isRuleNotMetByNoTestFlag(v)
        ? {
            ...v,
            status: "not_met",
            reasonCode: "SCORE_BELOW_MIN",
            inputsNeeded: [],
          }
        : v,
    );
  }, [dossier.flags?.noEnglishTestYet, dossier.tests.length, focusEntry?.check.verdicts]);

  const focusCounts = countVerdictsByStatus(focusVerdicts);
  const confirmVerdicts = useMemo(
    () => focusVerdicts.filter((v) => v.status === "unknown"),
    [focusVerdicts],
  );

  // Lock the visual row order per scholarship on first load so filling in or editing
  // a requirement updates its status in place without jumping down to the bottom.
  const [stableRuleOrder, setStableRuleOrder] = useState<{
    schemeId: string;
    order: ReadonlyMap<string, number>;
  }>({ schemeId: "", order: new Map() });

  const activeFocusVerdicts = useMemo(
    () => focusVerdicts.filter((v) => v.status !== "not_applicable"),
    [focusVerdicts],
  );

  const needsInitialRuleOrder =
    stableRuleOrder.schemeId !== activeFocusSchemeId || stableRuleOrder.order.size === 0;
  const hasNewRuleIds =
    !needsInitialRuleOrder &&
    activeFocusVerdicts.some((v) => !stableRuleOrder.order.has(v.ruleId));

  if (needsInitialRuleOrder && activeFocusVerdicts.length > 0) {
    const initialSorted = [
      ...activeFocusVerdicts.filter((v) => v.status === "unknown"),
      ...activeFocusVerdicts.filter((v) => v.status === "not_met" || v.status === "partly"),
      ...activeFocusVerdicts.filter((v) => v.status === "met"),
    ];
    const map = new Map<string, number>();
    initialSorted.forEach((v, idx) => map.set(v.ruleId, idx));
    focusVerdicts.forEach((v) => {
      if (!map.has(v.ruleId)) map.set(v.ruleId, map.size);
    });
    setStableRuleOrder({ schemeId: activeFocusSchemeId, order: map });
  } else if (hasNewRuleIds) {
    const nextMap = new Map(stableRuleOrder.order);
    for (const v of activeFocusVerdicts) {
      if (!nextMap.has(v.ruleId)) nextMap.set(v.ruleId, nextMap.size);
    }
    setStableRuleOrder({ schemeId: activeFocusSchemeId, order: nextMap });
  }

  const orderedRequirementVerdicts = useMemo<Verdict[]>(() => {
    if (stableRuleOrder.schemeId !== activeFocusSchemeId || stableRuleOrder.order.size === 0) {
      return [
        ...activeFocusVerdicts.filter((v) => v.status === "unknown"),
        ...activeFocusVerdicts.filter((v) => v.status === "not_met" || v.status === "partly"),
        ...activeFocusVerdicts.filter((v) => v.status === "met"),
      ];
    }
    return [...activeFocusVerdicts].sort(
      (a, b) =>
        (stableRuleOrder.order.get(a.ruleId) ?? 999) -
        (stableRuleOrder.order.get(b.ruleId) ?? 999),
    );
  }, [activeFocusSchemeId, activeFocusVerdicts, stableRuleOrder]);

  const otherVerdicts = focusVerdicts.filter((v) => v.status === "not_applicable");

  // Tab 2: Unified deduplicated horizon tasks
  const todoTasks = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      reason: string;
      leadTime: string;
      horizon: TaskHorizon;
      swarmId: string;
    }> = [];
    const seenTitles = new Set<string>();

    livePlannerActions.forEach((action, idx) => {
      const title = action.title.trim();
      const key = title.toLowerCase();
      if (seenTitles.has(key)) return;
      seenTitles.add(key);
      const priority = normalizePriority(action.priority);
      items.push({
        id: `todo-ai-${idx}`,
        swarmId: `row-planner-ai-action-${idx}`,
        title,
        reason: action.reason?.trim() || "",
        leadTime: action.timeframe?.trim() || "",
        horizon: classifyTaskHorizon(priority, action.timeframe || ""),
      });
    });

    //Deterministic gap/verify actions from backend packing list (with contextual answers from Check)
    bundle.packingItems.forEach((item) => {
      // Skip raw missing-input items; those are gated by the Check lock screen.
      // However, if the user explicitly answered "Not sure" (DONT_KNOW), include it as a verification task!
      if (item.kind === "find_out") {
        const matchingVerdict = focusVerdicts.find((v) => v.ruleId === item.ruleId);
        if (!matchingVerdict || matchingVerdict.reasonCode !== "DONT_KNOW") {
          return;
        }
      }
      const rawTitle =
        (lang === "id" ? item.contextTitle?.id : item.contextTitle?.en) ??
        cleanRepeatedListLabel(item.label);
      const title = rawTitle.trim();
      const key = title.toLowerCase();
      if (seenTitles.has(key)) return;
      seenTitles.add(key);
      const reason =
        ((lang === "id" ? item.contextReason?.id : item.contextReason?.en) ?? "").trim();
      const horizon: TaskHorizon =
        item.suggestedHorizon ??
        (item.area === "documents" || item.area === "experience"
          ? "month"
          : item.area === "commitments" || item.kind === "verify_official"
            ? "deadline"
            : "week");
      items.push({
        id: `todo-${item.actionId}`,
        swarmId: `row-todo-${item.actionId}`,
        title,
        reason,
        leadTime: item.leadTimeDays === null ? "" : item.leadTimeLabel,
        horizon,
      });
    });

    return items;
  }, [bundle.packingItems, focusVerdicts, lang, livePlannerActions]);

  const openQuestionCount = useMemo(() => {
    const hasAnswerableControl = (v: Verdict): boolean => {
      const needed = v.inputsNeeded ?? [];
      if (needed.length === 0) return false;
      const rule = getRuleById(v.ruleId);
      const docKeys = needed
        .filter((f) => f.startsWith("documentsReady."))
        .map((f) => f.slice("documentsReady.".length));
      if (
        docKeys.length > 0 &&
        rule?.params.type === "document_required" &&
        rule.params.items.some((it) => docKeys.includes(it.key))
      ) {
        return true;
      }
      if (
        (needed.includes("tests.issuedOn") ||
          needed.includes("tests.takenOn") ||
          needed.includes("tests.lowestBand")) &&
        dossier.tests.length > 0
      ) {
        return true;
      }
      const handled = (f: string) =>
        f.startsWith("documentsReady.") ||
        ((f === "tests.issuedOn" || f === "tests.takenOn" || f === "tests.lowestBand") &&
          dossier.tests.length > 0);
      const rest = needed.filter((f) => !handled(f));
      return bundle.needsAnswerQuestions.some(
        (q) =>
          rest.includes(q.field) ||
          (q.field === "tests" && rest.some((f) => f.startsWith("tests"))) ||
          (rest.length > 0 && q.ruleIds.includes(v.ruleId) && !q.field.startsWith("documentsReady.")),
      );
    };

    return confirmVerdicts.filter(
      (v) =>
        (v.reasonCode === "INPUT_MISSING" || v.reasonCode === "WAIVER_UNKNOWN") &&
        hasAnswerableControl(v),
    ).length;
  }, [bundle.needsAnswerQuestions, confirmVerdicts, dossier.tests.length]);

  // Tab 3: Timeline milestones combining real cycle stages + Telegraphist milestones
  const timelineMilestones = useMemo(() => {
    const list: Array<{
      id: string;
      anchor: string;
      title: string;
      detail: string;
      basis: "reference_cycle" | "prep_milestone" | "confirmed";
      endDate?: string;
      facts?: Array<{ label: string; value: string; time?: string | null }>;
    }> = [];

    if (liveTelegraphistMilestones.length > 0) {
      liveTelegraphistMilestones.forEach((m, idx) => {
        list.push({
          id: `tl-ai-${idx}`,
          anchor: m.window || (lang === "id" ? "Persiapan" : "Prep phase"),
          title: m.title,
          detail: m.detail || "",
          basis: normalizeMilestoneBasis(m.basis),
        });
      });
    }

    if (focusCycle?.stages && focusCycle.stages.length > 0) {
      focusCycle.stages.forEach((stage) => {
        const alreadyCovered = list.some((m) =>
          m.title.toLowerCase().includes(stage.label.toLowerCase().slice(0, 14)),
        );
        if (alreadyCovered) return;
        const d = (iso: string) => formatDayMonth(iso, lang === "id" ? "id" : "en");
        const { title: cleanTitle, time: titleTime } = splitTitleTime(stage.label);
        const closesCycle = Boolean(stage.end && focusCycle.closeAt?.startsWith(stage.end));
        const closeTime =
          (closesCycle && focusCycle.closeAt
            ? clockTimeLabel(focusCycle.closeAt, focusCycle.displayTimezone)
            : null) ?? titleTime;
        const facts: Array<{ label: string; value: string; time?: string | null }> = [];
        if (stage.start && stage.end) {
          facts.push({
            label: closesCycle
              ? lang === "id" ? "Pendaftaran" : "Registration"
              : lang === "id" ? "Jadwal" : "Dates",
            value: lang === "id" ? `${d(stage.start)} hingga ${d(stage.end)}` : `${d(stage.start)} to ${d(stage.end)}`,
            time: closeTime ? (lang === "id" ? `ditutup ${closeTime}` : `closes ${closeTime}`) : null,
          });
        } else if (stage.end) {
          facts.push({
            label: lang === "id" ? "Batas waktu" : "Deadline",
            value: d(stage.end),
            time: closeTime,
          });
        }
        if (stage.resultsOn) {
          facts.push({ label: lang === "id" ? "Pengumuman" : "Results", value: d(stage.resultsOn) });
        }
        const dateParts = facts.map((f) => `${f.label}: ${f.value}${f.time ? `, ${f.time}` : ""}`);
        list.push({
          id: `tl-stage-${stage.id}`,
          anchor: formatStageAnchor(
            stage.start ?? stageAnchorDate(stage) ?? undefined,
            stage.end ?? stageAnchorDate(stage) ?? undefined,
            lang,
          ),
          title: cleanTitle,
          detail: dateParts.join("\n"),
          facts,
          endDate: stage.end ?? stage.resultsOn ?? stage.start,
          basis: focusCycle.statusOverride === "open" ? "confirmed" : "reference_cycle",
        });
      });
    }

    if (list.length === 0) {
      list.push(
        {
          id: "tl-fallback-prep",
          anchor: lang === "id" ? "Persiapan" : "Prep phase",
          title:
            lang === "id"
              ? "Persiapan tes bahasa & daftar kampus tujuan"
              : "Complete English test & finalize university shortlist",
          detail:
            lang === "id"
              ? "Jadwalkan IELTS atau TOEFL iBT minimal 6 minggu sebelum pendaftaran dibuka."
              : "Schedule IELTS or TOEFL iBT at least 6 weeks before the official portal opens.",
          basis: "prep_milestone",
        },
        {
          id: "tl-fallback-docs",
          anchor: lang === "id" ? "Berkas & LoA" : "Documents & LoA",
          title:
            lang === "id"
              ? "Kumpulkan surat rekomendasi, rencana riset, dan LoA"
              : "Assemble reference letters, research plan, and LoA",
          detail:
            lang === "id"
              ? "Pastikan seluruh dokumen sesuai format portal resmi penyelenggara."
              : "Verify required translations and referee letterheads against official instructions.",
          basis: "prep_milestone",
        },
        {
          id: "tl-fallback-window",
          anchor: focusCycle?.closeAt ? focusCycle.closeAt.slice(0, 10) : String(answers.startYear - 1),
          title:
            lang === "id"
              ? "Jendela pendaftaran daring & seleksi berkas"
              : "Online application window & screening",
          detail:
            focusCycle?.note ??
            (lang === "id"
              ? "Periksa tanggal buka dan tutup resmi langsung di portal penyelenggara."
              : "Verify exact opening and closing dates on the official scholarship portal."),
          basis: "reference_cycle",
        },
        {
          id: "tl-fallback-interview",
          anchor: String(answers.startYear),
          title:
            lang === "id"
              ? "Wawancara, pengumuman & persiapan keberangkatan"
              : "Interview, results & pre-departure",
          detail:
            lang === "id"
              ? "Latihan wawancara substansi, pengurusan visa pelajar, dan penempatan kampus."
              : "Prepare for panel interview, student visa processing, and university enrollment.",
          basis: "prep_milestone",
        },
      );
    }

    return list;
  }, [answers.startYear, focusCycle, lang, liveTelegraphistMilestones]);

  useEffect(() => {
    if (timelineMilestones.length === 0) return;
    const active = timelineActiveStep(
      timelineMilestones.map((m) => ({
        endDate: m.endDate,
        done: routeState.doneStopIds.includes(m.id),
      })),
      DEFAULT_TODAY,
    );
    const defaultIdx = Math.min(timelineMilestones.length - 1, Math.max(0, active));
    setSelectedTimelineIdx(defaultIdx);
  }, [activeFocusSchemeId, timelineMilestones.length]);

  const selectTimelineMilestone = (nextIdx: number) => {
    const total = timelineMilestones.length;
    if (total === 0) return;
    const clamped = Math.max(0, Math.min(total - 1, nextIdx));
    if (clamped === selectedTimelineIdx) return;
    setTimelineSlideDir(clamped > selectedTimelineIdx ? 1 : -1);
    setSelectedTimelineIdx(clamped);
  };

  // Tab 4: Two-sided Funding Ledger
  const fundingLedger = useMemo(() => {
    const base = getFundingProfile(activeFocusSchemeId);
    const covered: LedgerEntry[] = [...base.covered[lang]];
    const outOfPocket: LedgerEntry[] = [...base.outOfPocket[lang]];

    liveCartographerItems.forEach((item) => {
      const lowerCov = `${item.coverage} ${item.category}`.toLowerCase();
      const isOutOfPocket =
        lowerCov.includes("applicant") ||
        lowerCov.includes("self") ||
        lowerCov.includes("out-of-pocket") ||
        lowerCov.includes("pribadi") ||
        lowerCov.includes("mandiri") ||
        lowerCov.includes("upfront") ||
        lowerCov.includes("ielts") ||
        lowerCov.includes("toefl") ||
        lowerCov.includes("translation") ||
        lowerCov.includes("terjemahan");
      const targetList = isOutOfPocket ? outOfPocket : covered;
      const exists = targetList.some((e) =>
        e.name.toLowerCase().includes(item.category.toLowerCase().slice(0, 10)),
      );
      if (!exists) {
        targetList.push({
          name: item.category,
          figure: item.estimate || item.coverage || (lang === "id" ? "Sesuai panduan" : "Per guide"),
          note: item.note || item.coverage || "",
        });
      }
    });

    return {
      summary: liveCartographerSummary || base.summary[lang],
      covered,
      outOfPocket: outOfPocket.map((entry) => ({
        ...entry,
        figure: convertOutOfPocketFigure(
          entry.figure,
          costCurrency,
          lang,
          activeFocusSchemeId,
        ),
      })),
    };
  }, [activeFocusSchemeId, costCurrency, lang, liveCartographerItems, liveCartographerSummary]);

  // Tab 5: Structured Document Kit for chosen scheme
  const documentKit = useMemo(() => {
    const kit: Array<{
      key: string;
      title: string;
      required: boolean;
      tip: string;
    }> = [];
    const seen = new Set<string>();

    const schemeRules = getRulesForScheme(activeFocusSchemeId);
    for (const rule of schemeRules) {
      if (rule.params.type === "document_required") {
        for (const item of rule.params.items) {
          const cleanKey = item.key.toLowerCase();
          if (seen.has(cleanKey)) continue;
          seen.add(cleanKey);
          kit.push({
            key: item.key,
            title: localizeInputLabel(item.label, lang),
            required: true,
            tip: "",
          });
        }
      }
    }

    const essentials =
      lang === "id"
        ? [
            {
              key: "academic_transcripts",
              title: "Transkrip Nilai & Ijazah Resmi",
              required: true,
              tip: "PDF berwarna dengan cap universitas serta terjemahan tersumpah bahasa Inggris.",
            },
            {
              key: "study_research_plan",
              title: "Rencana Studi / Proposal Riset & Esai",
              required: true,
              tip: "Susun 1.000 hingga 2.000 kata yang menghubungkan latar belakangmu dengan kampus tujuan.",
            },
            {
              key: "recommendation_letters",
              title: "Surat Rekomendasi (Dosen / Atasan)",
              required: true,
              tip: "Hubungi minimal 2 pemberi rekomendasi 3 minggu sebelum tenggat beserta CV terbaru.",
            },
            {
              key: "english_test_score",
              title: "Sertifikat Bahasa Inggris (IELTS / TOEFL iBT)",
              required: true,
              tip: "Pastikan masa berlaku 2 tahun masih aktif hingga tanggal seleksi administrasi.",
            },
            {
              key: "passport_id",
              title: "Paspor / KTP Aktif",
              required: true,
              tip: "Pastikan masa berlaku paspor minimal 18 bulan sebelum jadwal keberangkatan.",
            },
            {
              key: "unconditional_loa",
              title: "Unconditional Letter of Acceptance (LoA)",
              required: false,
              tip: "Kondisional: mempercepat proses pendaftaran atau wajib sebelum keberangkatan sesuai skema.",
            },
          ]
        : [
            {
              key: "academic_transcripts",
              title: "Official Academic Transcripts & Diploma",
              required: true,
              tip: "Clear color PDF with university stamp plus certified English translation.",
            },
            {
              key: "study_research_plan",
              title: "Research Plan / Study Essays",
              required: true,
              tip: "1,000 to 2,000 words connecting your academic background to target courses or labs.",
            },
            {
              key: "recommendation_letters",
              title: "Letters of Recommendation",
              required: true,
              tip: "Ask 2 to 3 academic or work referees at least 3 weeks early with your CV attached.",
            },
            {
              key: "english_test_score",
              title: "English Test Certificate (IELTS / TOEFL iBT)",
              required: true,
              tip: "Verify the 2-year validity window covers the scholarship's official evaluation date.",
            },
            {
              key: "passport_id",
              title: "Valid Passport / National ID",
              required: true,
              tip: "Ensure your passport stays valid for at least 18 months beyond planned departure.",
            },
            {
              key: "unconditional_loa",
              title: "Unconditional Letter of Acceptance (LoA)",
              required: false,
              tip: "Conditional: waives certain tracks or required before final award confirmation.",
            },
          ];

    const merged = mergeDocumentKit(kit, essentials);
    kit.length = 0;
    kit.push(...merged);

    liveExaminerChecklist.forEach((item, idx) => {
      const norm = item.toLowerCase();
      if (!kit.some((k) => k.title.toLowerCase().includes(norm.slice(0, 12)))) {
        kit.push({
          key: `examiner-extra-${idx}`,
          title: item,
          required: false,
          tip: lang === "id" ? "Disarankan oleh Examiner berdasarkan audit CV kamu." : "Suggested by Examiner based on your CV audit.",
        });
      }
    });

    return kit;
  }, [activeFocusSchemeId, lang, liveExaminerChecklist]);

  const readyDocsCount = documentKit.filter((d) => dossier.documentsReady?.[d.key] === true).length;

  // Outreach email template tailored to chosen scholarship
  const outreachTemplate = useMemo(() => {
    const schemeTitle = focusScheme?.name ?? planName;
    if (lang === "id") {
      return `Subjek: Permohonan Surat Rekomendasi untuk ${schemeTitle} (${answers.startYear})\n\nYth. Bapak/Ibu [Nama Dosen / Atasan],\n\nSaya berharap Bapak/Ibu dalam keadaan sehat. Saya berencana mendaftar ${schemeTitle} untuk jenjang ${localizeDegree(answers.degree, lang)} tahun ${answers.startYear}. Mengingat pengalaman saya di bawah bimbingan Bapak/Ibu pada [Mata Kuliah / Proyek], saya bermohon kesediaan Bapak/Ibu untuk memberikan surat rekomendasi akademik/profesional.\n\nSebagai bahan pertimbangan, saya lampirkan CV terbaru dan ringkasan rencana studi saya. Tenggat pengiriman surat adalah [Tanggal Tenggat]. Terima kasih banyak atas waktu dan dukungan Bapak/Ibu.\n\nHormat saya,\n[Nama Lengkap]`;
    }
    return `Subject: Reference Letter Request for ${schemeTitle} (${answers.startYear})\n\nDear Prof. / Dr. [Referee Name],\n\nI hope you are doing well. I am preparing my application for the ${schemeTitle} (${answers.degree}, ${answers.startYear} intake). Given my work with you on [Course / Research Project], would you be willing to write a supporting reference letter for my application?\n\nI have attached my updated CV and a one-page summary of my study plan for convenience. The submission deadline is [Deadline Date]. Thank you very much for your time and guidance.\n\nBest regards,\n[Your Full Name]`;
  }, [answers.degree, answers.startYear, focusScheme?.name, lang, planName]);

  const handleCopyOutreach = async () => {
    try {
      await navigator.clipboard.writeText(outreachTemplate);
      setCopiedOutreach(true);
      window.setTimeout(() => setCopiedOutreach(false), 2000);
    } catch {
      // Clipboard blocked in non-secure context; select fallback silently
      setCopiedOutreach(true);
      window.setTimeout(() => setCopiedOutreach(false), 2000);
    }
  };

  // Tab 6: Official channels from dataset (scheme + provider + rule sources)
  const officialChannels = useMemo(() => {
    const links: Array<{ title: string; url: string; domain: string; note: string }> = [];
    const seenUrls = new Set<string>();

    const pushChannel = (title: string, url: string, note: string) => {
      if (!url || seenUrls.has(url)) return;
      seenUrls.add(url);
      let domain = "";
      try {
        domain = new URL(url).hostname;
      } catch {
        domain = url;
      }
      links.push({ title, url, domain, note });
    };

    if (focusScheme?.officialUrl) {
      pushChannel(
        lang === "id" ? `Portal Resmi ${focusScheme.shortName}` : `${focusScheme.shortName} Official Portal`,
        focusScheme.officialUrl,
        focusProvider?.name ?? (lang === "id" ? "Halaman pendaftaran dan syarat resmi." : "Primary registration and eligibility page."),
      );
    }

    const schemeRules = getRulesForScheme(activeFocusSchemeId);
    for (const rule of schemeRules) {
      const src = getSourceById(rule.sourceId);
      if (src?.url) {
        pushChannel(
          src.publisher,
          src.url,
          lang === "id"
            ? `Sumber resmi diperiksa ${src.readAt}`
            : `Official source checked ${src.readAt}`,
        );
      }
      if (links.length >= 4) break;
    }

    if (focusCycle?.sourceIds) {
      for (const sid of focusCycle.sourceIds) {
        const src = getSourceById(sid);
        if (src?.url) {
          pushChannel(
            src.publisher,
            src.url,
            lang === "id" ? `Jadwal resmi diperiksa ${src.readAt}` : `Official schedule checked ${src.readAt}`,
          );
        }
        if (links.length >= 5) break;
      }
    }

    for (const item of getCommunityLinksForScheme(activeFocusSchemeId)) {
      pushChannel(
        item.title,
        item.url,
        lang === "id" ? item.noteId : item.noteEn,
      );
      if (links.length >= 8) break;
    }

    return links;
  }, [activeFocusSchemeId, focusCycle?.sourceIds, focusProvider?.name, focusScheme, lang]);

  // CV circular dials (GPA & English test) + text chips for Masthead — live dossier values
  // always take precedence over initial CV extraction so chatbot edits reflect immediately
  // and give the cursor swarm an exact target.
  const { profileDials, profileChips } = useMemo(() => {
    const dials: Array<{
      id: string;
      label: string;
      value: string;
      scaleText: string;
      ratio: number;
      /** numeric score and the top of its scale, for the progress ring */
      num: number;
      max: number;
      field: string;
      ariaLabel: string;
    }> = [];
    const chips: Array<{ label: string; field?: string }> = [];

    if (extractedProfile?.university) chips.push({ label: extractedProfile.university });
    if (extractedProfile?.major) chips.push({ label: extractedProfile.major });

    const gpaVal = dossier.degree?.gpa?.value ?? extractedProfile?.gpa;
    if (gpaVal) {
      const rawScale = dossier.degree?.gpa?.scale ?? "4.0";
      const num = Number.parseFloat(String(gpaVal));
      const max = Number.parseFloat(String(rawScale)) || 4;
      const ratio =
        Number.isFinite(num) && max > 0 ? Math.min(1, Math.max(0.06, num / max)) : 0.75;
      const gpaTitle = lang === "id" ? "IPK" : "GPA";
      dials.push({
        id: "gpa",
        label: gpaTitle,
        value: String(gpaVal),
        scaleText: `/ ${rawScale}`,
        ratio,
        num,
        max,
        field: "degree.gpa",
        ariaLabel: `${gpaTitle} ${gpaVal} / ${rawScale}`,
      });
    }

    const resolveEnglishMeta = (rawName: string, rawScore: string) => {
      const cleanName = rawName.replace(/_/g, " ").trim() || "IELTS";
      let shortLabel = cleanName.toUpperCase();
      let max = 9;
      let scaleText = "/ 9.0";
      if (/ielts/i.test(cleanName)) {
        shortLabel = "IELTS";
        max = 9;
        scaleText = "/ 9.0";
      } else if (/itp/i.test(cleanName)) {
        shortLabel = "TOEFL ITP";
        max = 677;
        scaleText = "/ 677";
      } else if (/toefl/i.test(cleanName)) {
        shortLabel = "TOEFL iBT";
        max = 120;
        scaleText = "/ 120";
      } else if (/pte/i.test(cleanName)) {
        shortLabel = "PTE";
        max = 90;
        scaleText = "/ 90";
      } else {
        max = 100;
        scaleText = "";
      }
      const num = Number.parseFloat(String(rawScore));
      const ratio =
        Number.isFinite(num) && max > 0 ? Math.min(1, Math.max(0.06, num / max)) : 0.75;
      return {
        shortLabel,
        value: String(rawScore),
        scaleText,
        ratio,
        num,
        max,
        ariaLabel: `${cleanName} ${rawScore}${scaleText ? ` ${scaleText}` : ""}`,
      };
    };

    if (dossier.tests.length > 0) {
      const topTest = dossier.tests[0];
      const meta = resolveEnglishMeta(topTest.test, String(topTest.score));
      dials.push({
        id: "english",
        label: meta.shortLabel,
        value: meta.value,
        scaleText: meta.scaleText,
        ratio: meta.ratio,
        num: meta.num,
        max: meta.max,
        field: "tests",
        ariaLabel: meta.ariaLabel,
      });
    } else if (extractedProfile?.englishScore) {
      const m = /^([A-Za-z_ -]+?)\s*([0-9]+(?:\.[0-9]+)?)$/.exec(
        extractedProfile.englishScore.trim(),
      );
      if (m) {
        const meta = resolveEnglishMeta(m[1], m[2]);
        dials.push({
          id: "english",
          label: meta.shortLabel,
          value: meta.value,
          scaleText: meta.scaleText,
          ratio: meta.ratio,
          num: meta.num,
          max: meta.max,
          field: "tests",
          ariaLabel: meta.ariaLabel,
        });
      } else {
        chips.push({ label: extractedProfile.englishScore, field: "tests" });
      }
    }

    if (dossier.work.length > 0) {
      const totalMonths = dossier.work.reduce((acc, w) => {
        if (!w.start) return acc;
        const s = Date.parse(w.start);
        const e = w.end ? Date.parse(w.end) : Date.now();
        if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return acc;
        return acc + Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24 * 30)));
      }, 0);
      if (totalMonths > 0) {
        const workLabel =
          totalMonths >= 12
            ? `${(totalMonths / 12).toFixed(1).replace(/\.0$/, "")}y ${lang === "id" ? "kerja" : "work"}`
            : `${totalMonths}m ${lang === "id" ? "kerja" : "work"}`;
        chips.push({ label: workLabel, field: "work" });
      }
    }
    return { profileDials: dials, profileChips: chips };
  }, [
    dossier.degree?.gpa?.scale,
    dossier.degree?.gpa?.value,
    dossier.tests,
    dossier.work,
    extractedProfile,
    lang,
  ]);

  // Progress rings for the GPA / English dials: how full the score is on its scale,
  // and where this scholarship's minimum sits (read from the rule verdicts' inputs).
  const profileRings = useMemo(
    () =>
      profileDials.map((dial) => {
        const minimum = findDialMinimum(dial.id, dial.label, dial.max, focusVerdicts);
        const meets =
          minimum === null || !Number.isFinite(dial.num) ? null : dial.num >= minimum;
        return {
          ...dial,
          minimum,
          minRatio: minimum === null ? null : Math.min(1, minimum / dial.max),
          meets,
        };
      }),
    [profileDials, focusVerdicts],
  );

  // Single-scholarship plain summary line for Masthead
  const countryDisplay = localizeCountryName(
    focusScheme?.stamp?.countryText ?? effectiveDestination,
    lang,
  );

  const carouselImages = useMemo(
    () =>
      resolvedPhotos
        .filter((url) => !failedImages[url])
        .map((src, idx) => ({
          src,
          alt:
            idx === 0
              ? `${planName}, ${countryDisplay}`
              : copy.campusViewAlt(countryDisplay, idx + 1),
        })),
    [copy, countryDisplay, failedImages, planName, resolvedPhotos],
  );

  const focusedSummaryLine = useMemo(() => {
    if (!focusScheme) {
      return lang === "id"
        ? `Menampilkan evaluasi ${bundle.schemeChecks.length} skema beasiswa untuk ${countryDisplay} (${localizeDegree(answers.degree, lang)} ${answers.startYear}).`
        : bundle.summaryLine;
    }
    if (focusVerdicts.length === 0) {
      return lang === "id"
        ? `${focusScheme.name} terdaftar sebagai referensi; periksa detail syarat langsung di portal resmi.`
        : `${focusScheme.name} is listed as a reference scheme. Confirm detailed requirements on the official portal.`;
    }
    const gapCount = focusCounts.not_met + focusCounts.partly;
    const rest: string[] = [];
    if (focusCounts.unknown > 0) {
      rest.push(
        lang === "id"
          ? `${focusCounts.unknown} perlu kamu konfirmasi`
          : `${focusCounts.unknown} need${focusCounts.unknown === 1 ? "s" : ""} your confirmation`,
      );
    }
    if (gapCount > 0) {
      rest.push(
        lang === "id"
          ? `${gapCount} celah`
          : `${gapCount} ${gapCount === 1 ? "is a gap" : "are gaps"}`,
      );
    }
    const lead = copy.verdictLead(focusCounts.met, focusVerdicts.length);
    return rest.length > 0 ? `${lead}. ${rest.join("; ")}.` : `${lead}.`;
  }, [answers.degree, answers.startYear, bundle.schemeChecks.length, bundle.summaryLine, copy, countryDisplay, focusCounts, focusScheme, focusVerdicts.length, lang]);

  const capabilityChipLabel =
    activeTab === "examiner" || activeTab === "community"
      ? hasLiveForActiveTab
        ? copy.aiMade
        : copy.rulesEngine
      : hasLiveForActiveTab
        ? copy.aiPlusRules
        : copy.rulesEngine;

  const pitfalls = getSchemePitfalls(activeFocusSchemeId, lang);

  // Practical notes for Community tab (never bare "Not open yet")
  const consulNotes = useMemo(() => {
    const notes: string[] = [];
    if (liveCommunityBriefing) notes.push(liveCommunityBriefing);
    for (const tip of liveCommunityTips) {
      notes.push(tip);
    }
    if (notes.length === 0 && focusScheme?.listingNotes) {
      notes.push(...userFacingNotes(focusScheme.listingNotes).slice(0, 3));
    }
    if (notes.length === 0) {
      notes.push(
        lang === "id"
          ? "Bandingkan persyaratan jurusan di universitas tujuan secara paralel dengan pendaftaran beasiswa agar jadwal LoA tidak terlambat."
          : "Track your target university admission dates alongside the scholarship deadline so your LoA arrives on time.",
        lang === "id"
          ? "Simpan seluruh bukti unggahan dan nomor registrasi portal resmi dalam satu folder cadangan."
          : "Keep copies of every uploaded PDF and official submission receipt in a dedicated backup folder.",
      );
    }
    return notes;
  }, [focusScheme?.listingNotes, lang, liveCommunityBriefing, liveCommunityTips]);

  // Typed answer controls for the requirement form. Every control applies itself as soon as
  // the value is complete (choice picked, full date, valid number): no free typing + "Answer".
  const applyIfFilled = (q: QuestionDescriptor, value: string) => {
    setInlineDrafts((prev) => ({ ...prev, [q.id]: value }));
    if (value.trim()) handleInlineAnswer(q, value);
  };

  const resolveDossierQuestionValue = (q: QuestionDescriptor): string => {
    if (inlineDrafts[q.id] !== undefined) return inlineDrafts[q.id];
    if (q.field.startsWith("flags.")) {
      const k = q.field.slice("flags.".length);
      const val = dossier.flags?.[k];
      return typeof val === "boolean" ? (val ? "yes" : "no") : "";
    }
    if (q.field.startsWith("commitments.")) {
      const k = q.field.slice("commitments.".length);
      const val = dossier.commitments?.[k];
      return typeof val === "boolean" ? (val ? "yes" : "no") : "";
    }
    if (q.kind === "documents" && q.documentItems && q.documentItems.length > 0) {
      const vals = q.documentItems.map((it) => dossier.documentsReady?.[it.key]);
      if (vals.every((v) => v === true)) return "yes";
      if (vals.some((v) => v === false)) return "no";
      return "";
    }
    if (q.field.startsWith("documentsReady.")) {
      const k = q.field.slice("documentsReady.".length);
      const val = dossier.documentsReady?.[k];
      return typeof val === "boolean" ? (val ? "yes" : "no") : "";
    }
    if (q.field === "citizenship") return dossier.citizenship ?? "";
    if (q.field === "residenceCountry") return dossier.residenceCountry ?? "";
    if (q.field === "birthDate") return dossier.birthDate ?? "";
    if (q.field === "degree.gpa") return dossier.degree?.gpa?.value ? String(dossier.degree.gpa.value) : "";
    if (q.field === "degree.level") return dossier.degree?.level ?? "";
    if (q.field === "degree.completedOn") return dossier.degree?.completedOn ?? "";
    if (q.field === "degree.firstCompletedOn") return dossier.degree?.firstCompletedOn ?? "";
    if (q.field === "plan.level") return dossier.plan?.level ?? "";
    if (q.field === "plan.studyLocation") return dossier.plan?.studyLocation ?? "";
    if (q.field === "plan.criterion") return dossier.plan?.criterion ?? "";
    if (q.field === "plan.track") return dossier.plan?.track ?? "";
    if (q.field === "plan.plannedSubmission") return dossier.plan?.plannedSubmission ?? "";
    if (q.field === "work") {
      if (dossier.flags?.noPostGradWorkExperience) return "0";
      if (dossier.work.length > 0) {
        const totalMonths = dossier.work.reduce((acc, w) => {
          if (!w.start) return acc;
          const s = Date.parse(w.start);
          const e = w.end ? Date.parse(w.end) : Date.now();
          if (Number.isNaN(s) || Number.isNaN(e) || e < s) return acc;
          return acc + Math.round((e - s) / (1000 * 60 * 60 * 24 * 30.4375));
        }, 0);
        return String(Math.round((totalMonths / 12) * 2) / 2);
      }
    }
    return "";
  };

  const renderInlineQuestionControl = (q: QuestionDescriptor) => {
    const draftVal = resolveDossierQuestionValue(q);
    const label = localizeInputLabel(q.label, lang);
    const controlId = `req-${q.id}`;
    const caption = (
      <label className="ws-req-control__label" htmlFor={controlId}>
        {label}
      </label>
    );

    const isYesNo =
      q.kind === "yes_no_flag" ||
      q.kind === "commitment" ||
      q.kind === "documents" ||
      q.field.startsWith("flags.") ||
      q.field.startsWith("commitments.") ||
      q.field.startsWith("documentsReady.");

    if (isYesNo && q.section === "exclusions") {
      return (
        <div className="ws-req-control">
          <label className="ws-req-control__label" htmlFor={controlId}>
            {copy.exclusionCaption}
          </label>
          <ThemedSelect
            id={controlId}
            variant="field"
            className="ws-req-select"
            ariaLabel={copy.exclusionCaption}
            placeholder={copy.chooseOption}
            value={draftVal}
            onChange={(val) => applyIfFilled(q, val)}
            options={[
              { value: "no", label: copy.exclusionNone },
              { value: "yes", label: copy.exclusionSome },
            ]}
          />
        </div>
      );
    }

    if (isYesNo && q.kind === "commitment") {
      return (
        <div className="ws-req-control">
          <label className="ws-req-control__label" htmlFor={controlId}>
            {copy.commitCaption}
          </label>
          <ThemedSelect
            id={controlId}
            variant="field"
            className="ws-req-select"
            ariaLabel={copy.commitCaption}
            placeholder={copy.chooseOption}
            value={draftVal}
            onChange={(val) => applyIfFilled(q, val)}
            options={[
              { value: "yes", label: copy.commitYes },
              { value: "no", label: copy.noBtn },
            ]}
          />
        </div>
      );
    }

    if (isYesNo) {
      return (
        <div className="ws-req-control">
          {caption}
          <ThemedSelect
            id={controlId}
            variant="field"
            className="ws-req-select"
            ariaLabel={label}
            placeholder={copy.chooseOption}
            value={draftVal}
            onChange={(val) => applyIfFilled(q, val)}
            options={[
              { value: "yes", label: copy.yesBtn },
              { value: "no", label: copy.noBtn },
            ]}
          />
        </div>
      );
    }

    if (q.field === "citizenship" || q.field === "residenceCountry") {
      return (
        <div className="ws-req-control">
          {caption}
          <ThemedSelect
            id={controlId}
            variant="field"
            className="ws-req-select"
            ariaLabel={label}
            placeholder={copy.chooseOption}
            value={draftVal}
            onChange={(val) => applyIfFilled(q, val)}
            options={[
              { value: "ID", label: "Indonesia" },
              { value: "OTHER", label: lang === "id" ? "Negara lain" : "Another country" },
            ]}
          />
        </div>
      );
    }

    if (q.options && q.options.length > 0) {
      return (
        <div className="ws-req-control">
          {caption}
          <ThemedSelect
            id={controlId}
            variant="field"
            className="ws-req-select"
            ariaLabel={label}
            placeholder={copy.chooseOption}
            value={draftVal}
            onChange={(val) => applyIfFilled(q, val)}
            options={q.options.map((opt) => ({
              value: opt,
              label: formatCriterionOptionLabel(opt, lang),
            }))}
          />
        </div>
      );
    }

    if (q.kind === "date") {
      const today = getToday();
      return (
        <div className="ws-req-control">
          {caption}
          <ThemedDatePicker
            id={controlId}
            ariaLabel={label}
            lang={lang}
            value={draftVal}
            max={q.field === "plan.plannedSubmission" ? undefined : today}
            onChange={(iso) => applyIfFilled(q, iso)}
          />
        </div>
      );
    }

    if (q.kind === "gpa") {
      const commitGpa = (raw: string) => {
        const n = Number.parseFloat(raw);
        if (Number.isFinite(n) && n > 0 && n <= 4) {
          handleInlineAnswer(q, n.toFixed(2));
        }
      };
      return (
        <div className="ws-req-control">
          {caption}
          <div className="ws-req-inline-row">
            <input
              id={controlId}
              type="number"
              inputMode="decimal"
              min={0}
              max={4}
              step={0.01}
              placeholder="3.50"
              className="ws-req-input ws-req-input--short"
              value={draftVal}
              onChange={(e) => setInlineDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
              onBlur={(e) => commitGpa(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitGpa((e.target as HTMLInputElement).value);
                }
              }}
            />
            <span className="ws-req-control__hint">/ 4.00</span>
          </div>
        </div>
      );
    }

    if (q.kind === "tests") {
      const testKey = `${q.id}:test`;
      const scoreKey = `${q.id}:score`;
      const dateKey = `${q.id}:date`;
      const firstDossierTest = dossier.tests[0];
      const test =
        inlineDrafts[testKey] ??
        (dossier.flags?.noEnglishTestYet
          ? "none"
          : firstDossierTest?.test ?? "");
      const score =
        inlineDrafts[scoreKey] ??
        (firstDossierTest && firstDossierTest.test === test
          ? String(firstDossierTest.score)
          : "");
      const takenOn =
        inlineDrafts[dateKey] ??
        (firstDossierTest && firstDossierTest.test === test
          ? firstDossierTest.takenOn ?? firstDossierTest.issuedOn ?? DEFAULT_TODAY
          : DEFAULT_TODAY);
      const scoreInput: Record<string, { min: number; max: number; step: number; placeholder: string }> = {
        IELTS: { min: 0, max: 9, step: 0.5, placeholder: "0–9.0" },
        TOEFL_IBT: { min: 0, max: 120, step: 1, placeholder: "0–120" },
        TOEFL_ITP: { min: 310, max: 677, step: 1, placeholder: "310–677" },
        PTE_ACADEMIC: { min: 10, max: 90, step: 1, placeholder: "10–90" },
        DUOLINGO: { min: 10, max: 160, step: 5, placeholder: "10–160" },
      };
      const range = scoreInput[test] ?? { min: 0, max: 120, step: 1, placeholder: copy.scoreLabel };
      const isJlpt = test === "JLPT";
      const notYet = test === "none";
      const tryApply = (next: { test?: string; score?: string; takenOn?: string }) => {
        const t = next.test ?? test;
        if (t === "none") {
          handleInlineAnswer(q, "none");
          return;
        }
        const s = (next.score ?? score).trim();
        const d = (next.takenOn ?? takenOn) || DEFAULT_TODAY;
        const raw = `${t}|${s}|${d}`;
        if (testEntryFromAnswer(raw)) {
          handleInlineAnswer(q, raw);
        }
      };
      return (
        <fieldset className="ws-req-control ws-req-control--group">
          <legend className="ws-req-control__label">{label}</legend>
          <ThemedSelect
            ariaLabel={copy.testTypeLabel}
            variant="field"
            className="ws-req-select"
            placeholder={copy.testTypeLabel}
            value={test}
            onChange={(val) => {
              const defaultScore = val === "JLPT" && !/^N[1-5]$/.test(score) ? "" : score;
              setInlineDrafts((prev) => ({
                ...prev,
                [testKey]: val,
                ...(val === "JLPT" ? { [scoreKey]: defaultScore } : {}),
                [dateKey]: prev[dateKey] || DEFAULT_TODAY,
              }));
              tryApply({ test: val, score: defaultScore, takenOn: takenOn || DEFAULT_TODAY });
            }}
            options={[
              { value: "IELTS", label: "IELTS" },
              { value: "TOEFL_IBT", label: "TOEFL iBT" },
              { value: "TOEFL_ITP", label: "TOEFL ITP" },
              { value: "PTE_ACADEMIC", label: "PTE Academic" },
              { value: "DUOLINGO", label: "Duolingo" },
              { value: "JLPT", label: "JLPT" },
              { value: "none", label: copy.noTestYet },
            ]}
          />
          {!notYet && Boolean(test) && isJlpt && (
            <ThemedSelect
              ariaLabel={copy.scoreLabel}
              variant="field"
              className="ws-req-select ws-req-select--short"
              placeholder={copy.scoreLabel}
              value={score}
              onChange={(val) => {
                setInlineDrafts((prev) => ({ ...prev, [scoreKey]: val }));
                tryApply({ score: val });
              }}
              options={["N1", "N2", "N3", "N4", "N5"].map((lvl) => ({
                value: lvl,
                label: lvl,
              }))}
            />
          )}
          {!notYet && Boolean(test) && !isJlpt && (
            <input
              type="number"
              inputMode="decimal"
              aria-label={copy.scoreLabel}
              placeholder={range.placeholder}
              min={range.min}
              max={range.max}
              step={range.step}
              className="ws-req-input ws-req-input--short"
              value={score}
              onChange={(e) => {
                const nextScore = e.target.value;
                setInlineDrafts((prev) => ({ ...prev, [scoreKey]: nextScore }));
                if (test in TEST_SCALES && TEST_SCALES[test as TypedTestName].valid(nextScore.trim())) {
                  tryApply({ score: nextScore });
                }
              }}
              onBlur={(e) => tryApply({ score: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  tryApply({ score: (e.target as HTMLInputElement).value });
                }
              }}
            />
          )}
          {!notYet && Boolean(test) && (
            <ThemedDatePicker
              ariaLabel={copy.takenOnLabel}
              lang={lang}
              value={takenOn}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(iso) => {
                setInlineDrafts((prev) => ({ ...prev, [dateKey]: iso }));
                tryApply({ takenOn: iso });
              }}
            />
          )}
        </fieldset>
      );
    }

    if (q.kind === "work") {
      const commitWork = (raw: string) => {
        const n = Number.parseFloat(raw);
        if (Number.isFinite(n) && n >= 0) handleInlineAnswer(q, String(n));
      };
      return (
        <div className="ws-req-control">
          {caption}
          <div className="ws-req-inline-row">
            <input
              id={controlId}
              type="number"
              inputMode="decimal"
              min={0}
              max={40}
              step={0.5}
              placeholder={copy.yearsLabel}
              className="ws-req-input ws-req-input--short"
              value={draftVal}
              onChange={(e) => setInlineDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))}
              onBlur={(e) => commitWork(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitWork((e.target as HTMLInputElement).value);
                }
              }}
            />
            <span className="ws-req-control__label">{copy.noWorkHint}</span>
          </div>
        </div>
      );
    }

    // Unknown question shape: fall back to a yes/no choice rather than free text.
    return (
      <div className="ws-req-control">
        {caption}
        <ThemedSelect
          id={controlId}
          variant="field"
          className="ws-req-select"
          ariaLabel={label}
          placeholder={copy.chooseOption}
          value={draftVal}
          onChange={(val) => applyIfFilled(q, val)}
          options={[
            { value: "yes", label: copy.yesBtn },
            { value: "no", label: copy.noBtn },
          ]}
        />
      </div>
    );
  };

  // Apply a change to the dossier and keep the active run session in step.
  const updateDossier = (mutate: (next: Dossier) => void) => {
    const next = structuredClone(dossier);
    mutate(next);
    setDossier(next);
    if (mode === "office") {
      const activeRun = loadActiveRunSession();
      if (activeRun) saveActiveRunSession({ ...activeRun, dossier: next });
    }
  };

  // Controls for one "to confirm" row, derived from exactly what the rule still needs.
  const renderRowControls = (v: Verdict) => {
    const needed = v.inputsNeeded ?? [];
    const rule = getRuleById(v.ruleId);
    const controls: React.ReactNode[] = [];

    // 1. Document checklist items: one choice per missing item.
    const docKeys = needed
      .filter((f) => f.startsWith("documentsReady."))
      .map((f) => f.slice("documentsReady.".length));
    if (docKeys.length > 0 && rule?.params.type === "document_required") {
      for (const item of rule.params.items.filter((it) => docKeys.includes(it.key))) {
        const id = `req-doc-${v.ruleId}-${item.key}`;
        const current = dossier.documentsReady?.[item.key];
        const labelText = localizeRuleStatement(item.label, lang);
        controls.push(
          <div key={id} className="ws-req-control">
            <label className="ws-req-control__label" htmlFor={id}>
              {labelText}
            </label>
            <ThemedSelect
              id={id}
              variant="field"
              className="ws-req-select"
              ariaLabel={labelText}
              placeholder={copy.chooseOption}
              value={current === true ? "yes" : current === false ? "no" : current === null ? "unsure" : ""}
              onChange={(val) => {
                updateDossier((next) => {
                  next.documentsReady = {
                    ...next.documentsReady,
                    [item.key]: val === "yes" ? true : val === "no" ? false : null,
                  };
                });
              }}
              options={[
                { value: "yes", label: copy.docReadyOption },
                { value: "no", label: copy.docNotYetOption },
                { value: "unsure", label: copy.docUnsureOption },
              ]}
            />
          </div>,
        );
      }
    }

    // 2. A date or band missing on a test the user already gave us.
    const testDateField = needed.includes("tests.issuedOn")
      ? "issuedOn"
      : needed.includes("tests.takenOn")
        ? "takenOn"
        : null;
    if (testDateField && dossier.tests.length > 0) {
      const id = `req-testdate-${v.ruleId}`;
      const first = dossier.tests[0];
      const dateLabel =
        testDateField === "issuedOn"
          ? copy.certIssuedLabel(first.test.replace(/_/g, " "))
          : copy.testTakenLabel(first.test.replace(/_/g, " "));
      controls.push(
        <div key={id} className="ws-req-control">
          <label className="ws-req-control__label" htmlFor={id}>
            {dateLabel}
          </label>
          <ThemedDatePicker
            id={id}
            ariaLabel={dateLabel}
            lang={lang}
            max={new Date().toISOString().slice(0, 10)}
            value={first[testDateField] ?? ""}
            onChange={(val) => {
              if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
              updateDossier((next) => {
                next.tests = next.tests.map((t) => ({ ...t, [testDateField]: val }));
              });
            }}
          />
        </div>,
      );
    }
    if (needed.includes("tests.lowestBand") && dossier.tests.length > 0) {
      const id = `req-band-${v.ruleId}`;
      const commitLowestBand = (raw: string) => {
        const n = Number.parseFloat(raw);
        if (!Number.isFinite(n) || n < 0 || n > 9) return;
        updateDossier((next) => {
          next.tests = next.tests.map((t) => (t.test === "IELTS" ? { ...t, lowestBand: String(n) } : t));
        });
      };
      controls.push(
        <div key={id} className="ws-req-control">
          <label className="ws-req-control__label" htmlFor={id}>
            {copy.lowestBandLabel}
          </label>
          <input
            id={id}
            type="number"
            inputMode="decimal"
            min={0}
            max={9}
            step={0.5}
            placeholder="0–9.0"
            className="ws-req-input ws-req-input--short"
            value={inlineDrafts[id] ?? dossier.tests.find((t) => t.test === "IELTS")?.lowestBand ?? ""}
            onChange={(e) => setInlineDrafts((prev) => ({ ...prev, [id]: e.target.value }))}
            onBlur={(e) => commitLowestBand(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitLowestBand((e.target as HTMLInputElement).value);
              }
            }}
          />
        </div>,
      );
    }

    // 3. Everything else: the engine's own question for that field.
    const handled = (f: string) =>
      f.startsWith("documentsReady.") ||
      ((f === "tests.issuedOn" || f === "tests.takenOn" || f === "tests.lowestBand") && dossier.tests.length > 0);
    const rest = needed.filter((f) => !handled(f));
    const questions = bundle.needsAnswerQuestions.filter(
      (q) =>
        rest.includes(q.field) ||
        (q.field === "tests" && rest.some((f) => f.startsWith("tests"))) ||
        (rest.length > 0 && q.ruleIds.includes(v.ruleId) && !q.field.startsWith("documentsReady.")),
    );
    for (const q of questions) {
      controls.push(
        <div
          key={q.id}
          data-swarm-id={`row-need-${q.id}`}
          data-swarm-field={normalizeSwarmField(q.field)}
        >
          {renderInlineQuestionControl(q)}
        </div>,
      );
    }

    return controls;
  };

  // Build an inline edit control for any requirement row so the applicant can always revise
  // or self-confirm every requirement on the Check tab without being locked out.
  const renderEditableRuleControl = (v: Verdict): React.ReactNode | null => {
    const rule = getRuleById(v.ruleId);
    if (!rule) return null;
    const p = rule.params;

    if (p.type === "document_required") {
      return (
        <div className="ws-req-edit-stack">
          {p.items.map((item) => {
            const id = `req-doc-${v.ruleId}-${item.key}`;
            const current = dossier.documentsReady?.[item.key];
            const labelText = localizeRuleStatement(item.label, lang);
            return (
              <div key={id} className="ws-req-control">
                <label className="ws-req-control__label" htmlFor={id}>
                  {labelText}
                </label>
                <ThemedSelect
                  id={id}
                  variant="field"
                  className="ws-req-select"
                  ariaLabel={labelText}
                  placeholder={copy.chooseOption}
                  value={current === true ? "yes" : current === false ? "no" : current === null ? "unsure" : ""}
                  onChange={(val) => {
                    updateDossier((next) => {
                      next.documentsReady = {
                        ...next.documentsReady,
                        [item.key]: val === "yes" ? true : val === "no" ? false : null,
                      };
                    });
                  }}
                  options={[
                    { value: "yes", label: copy.docReadyOption },
                    { value: "no", label: copy.docNotYetOption },
                    { value: "unsure", label: copy.docUnsureOption },
                  ]}
                />
              </div>
            );
          })}
        </div>
      );
    }

    if (p.type === "manual_check") {
      const manualKey = `manual_${rule.id}`;
      const id = `req-manual-${rule.id}`;
      const current = dossier.flags?.[manualKey];
      const labelText = localizeRuleStatement(p.prompt || rule.statement, lang);
      return (
        <div className="ws-req-control">
          <label className="ws-req-control__label" htmlFor={id}>
            {labelText}
          </label>
          <ThemedSelect
            id={id}
            variant="field"
            className="ws-req-select"
            ariaLabel={labelText}
            placeholder={copy.chooseOption}
            value={current === true ? "yes" : current === false ? "no" : ""}
            onChange={(val) => {
              updateDossier((next) => {
                const nextFlags = { ...(next.flags ?? {}) };
                if (val === "yes") {
                  nextFlags[manualKey] = true;
                } else if (val === "no") {
                  nextFlags[manualKey] = false;
                } else {
                  delete nextFlags[manualKey];
                }
                next.flags = nextFlags;
              });
            }}
            options={[
              { value: "yes", label: copy.yesBtn },
              { value: "no", label: copy.noBtn },
              { value: "unsure", label: copy.statConfirm },
            ]}
          />
        </div>
      );
    }

    let q: QuestionDescriptor | null = null;
    if (p.type === "enum_in") {
      const field = p.field;
      const contextOpts = p.allowedByContext
        ? Array.from(new Set(Object.values(p.allowedByContext).flat()))
        : [];
      const options =
        field === "citizenship" || field === "residenceCountry"
          ? ["ID", "OTHER"]
          : field === "degree.level"
            ? ["D4", "S1", "S2", "S3", "OTHER"]
            : field === "plan.level"
              ? ["S2", "S3"]
              : field === "plan.studyLocation"
                ? ["domestic", "overseas"]
                : p.allowed && p.allowed.length > 0
                  ? [...p.allowed]
                  : contextOpts.length > 0
                    ? contextOpts
                    : focusScheme?.criteria
                      ? [...focusScheme.criteria]
                      : ["S1", "S2", "S3"];
      q = {
        id: `edit-enum-${v.ruleId}`,
        field,
        label:
          field === "residenceCountry"
            ? "Country of residence"
            : field === "citizenship"
              ? "Citizenship"
              : field === "degree.level"
                ? "Highest completed degree"
                : field === "plan.level"
                  ? "Target degree level"
                  : field === "plan.studyLocation"
                    ? "Study location"
                    : field === "plan.criterion"
                      ? "Scholarship criterion"
                      : field === "plan.track"
                        ? "Application track"
                        : rule.statement,
        kind: "select",
        options,
        ruleIds: [v.ruleId],
        section:
          field === "citizenship" || field === "residenceCountry"
            ? "identity"
            : field.startsWith("degree.")
              ? "academic"
              : "variant",
      };
    } else if (p.type === "age_max_on_date" || p.type === "born_on_or_after") {
      q = {
        id: `edit-dob-${v.ruleId}`,
        field: "birthDate",
        label: "Date of birth",
        kind: "date",
        ruleIds: [v.ruleId],
        section: "identity",
      };
    } else if (p.type === "number_min") {
      q = {
        id: `edit-gpa-${v.ruleId}`,
        field: "degree.gpa",
        label: "Grade point average (GPA / IPK)",
        kind: "gpa",
        ruleIds: [v.ruleId],
        section: "academic",
      };
    } else if (p.type === "test_requirement" || p.type === "date_valid_on") {
      q = {
        id: "need-tests",
        field: "tests",
        label: "Language test results",
        kind: "tests",
        ruleIds: [v.ruleId],
        section: "tests",
      };
    } else if (p.type === "hours_calculator") {
      q = {
        id: `edit-work-${v.ruleId}`,
        field: "work",
        label: "Work experience periods",
        kind: "work",
        ruleIds: [v.ruleId],
        section: "experience",
      };
    } else if (p.type === "years_since") {
      const fieldPath =
        p.field === "degreeCompletedOn" ? "degree.completedOn" : "degree.firstCompletedOn";
      q = {
        id: `edit-years-${v.ruleId}`,
        field: fieldPath,
        label:
          p.field === "degreeCompletedOn"
            ? "Degree completion date"
            : "First academic degree completion date",
        kind: "date",
        ruleIds: [v.ruleId],
        section: "academic",
      };
    } else if (p.type === "must_not") {
      q = {
        id: `edit-flag-${v.ruleId}`,
        field: `flags.${p.flag}`,
        label: p.question || rule.statement,
        kind: "yes_no_flag",
        ruleIds: [v.ruleId],
        section: "exclusions",
      };
    } else if (p.type === "commitment") {
      q = {
        id: `edit-commit-${v.ruleId}`,
        field: `commitments.${p.key}`,
        label: rule.statement,
        kind: "commitment",
        ruleIds: [v.ruleId],
        section: "commitments",
      };
    } else if (p.type === "waiver_if") {
      q = {
        id: `edit-waiver-${v.ruleId}`,
        field: `flags.${p.when.flag}`,
        label: "Do you hold an Unconditional Letter of Acceptance?",
        kind: "yes_no_flag",
        ruleIds: [v.ruleId],
        section: "tests",
      };
    }

    if (!q) return null;
    return renderInlineQuestionControl(q);
  };

  const verdictKind = (v: Verdict): "met" | "confirm" | "gap" | "partly" | "other" =>
    v.status === "met"
      ? "met"
      : v.status === "unknown"
        ? "confirm"
        : v.status === "not_met"
          ? "gap"
          : v.status === "partly"
            ? "partly"
            : "other";

  const renderRequirementRow = (v: Verdict) => {
    const rule = getRuleById(v.ruleId);
    const rawReason =
      dossier.flags?.noEnglishTestYet &&
      dossier.tests.length === 0 &&
      (rule?.params.type === "test_requirement" || rule?.params.type === "date_valid_on")
        ? lang === "id"
          ? "Belum mengikuti tes bahasa. Jadwalkan sebelum tenggat pendaftaran."
          : "Not taken yet. Schedule your language test before the deadline."
        : formatReasonLine(v);
    const statement = localizeRuleStatement(rule?.statement ?? rawReason, lang);
    const reasonLine = localizeReasonLine(rawReason, lang);
    const swarmId = `row-rule-${v.ruleId}`;
    const kind = verdictKind(v);
    const rowControls = kind === "confirm" ? renderRowControls(v) : [];
    const isEditing = Boolean(editingRuleIds[v.ruleId]);
    const editControl = rowControls.length === 0 ? renderEditableRuleControl(v) : null;
    return (
      <motion.li
        key={v.ruleId}
        variants={wsItemVariants}
        className={`ws-req-row ws-req-row--${kind}${isEditing ? " ws-req-row--editing" : ""}`}
        data-swarm-id={swarmId}
        data-swarm-area={rule?.area}
        data-swarm-field={inferRuleSwarmField(rule)}
        data-testid="tab-output-row"
      >
        <div className="ws-req-row__ask">
          <p className="ws-req-row__statement">
            <span className={`ws-req-swatch ws-req-swatch--${kind}`} aria-hidden="true" />
            <span>{statement}</span>
            {slipsByRow[swarmId] && (
              <span className="pc-slip-badge" data-testid="row-slip-badge">
                {" "}
                {slipsByRow[swarmId] === "Restored" ? copy.restored : copy.changed}
              </span>
            )}
          </p>
        </div>

        <div className="ws-req-row__answer">
          {rowControls.length > 0 ? (
            rowControls
          ) : (
            <div className={`ws-req-answered${isEditing ? " ws-req-answered--open" : ""}`}>
              <div className="ws-req-answered__head">
                {reasonLine && reasonLine !== statement && (
                  <p className="ws-req-row__reason">{reasonLine}</p>
                )}
                {editControl && (
                  <button
                    type="button"
                    className={`ws-req-edit-btn${isEditing ? " ws-req-edit-btn--active" : ""}`}
                    aria-expanded={isEditing}
                    onClick={() =>
                      setEditingRuleIds((prev) =>
                        prev[v.ruleId] ? {} : { [v.ruleId]: true },
                      )
                    }
                  >
                    {isEditing
                      ? lang === "id"
                        ? "Tutup"
                        : "Done"
                      : lang === "id"
                        ? "Ubah"
                        : "Edit"}
                  </button>
                )}
              </div>
              <AnimatePresence>
                {isEditing && editControl && (
                  <motion.div
                    key={`editor-${v.ruleId}`}
                    className="ws-req-answered__editor"
                    style={{ transformOrigin: "top right" }}
                    initial={
                      reducedMotion
                        ? { opacity: 1 }
                        : { opacity: 0, y: -6, scale: 0.96 }
                    }
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={
                      reducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, y: -4, scale: 0.97 }
                    }
                    transition={
                      reducedMotion
                        ? { duration: 0 }
                        : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }
                    }
                  >
                    {editControl}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>
      </motion.li>
    );
  };

  // Always defined: if reduced motion switches on mid-animation (the hook settles after mount),
  // the rows still get a visible target instead of freezing at their hidden state.
  const wsListVariants = useMemo(
    () =>
      reducedMotion
        ? { hidden: { opacity: 1 }, show: { opacity: 1, transition: { duration: 0 } } }
        : {
            hidden: { opacity: 1 },
            show: {
              opacity: 1,
              transition: {
                staggerChildren: 0.032,
                delayChildren: 0.02,
              },
            },
          },
    [reducedMotion],
  );

  const wsItemVariants = useMemo(
    () =>
      reducedMotion
        ? { hidden: { opacity: 1, y: 0 }, show: { opacity: 1, y: 0, transition: { duration: 0 } } }
        : {
            hidden: { opacity: 0, y: 8 },
            show: {
              opacity: 1,
              y: 0,
              transition: {
                duration: 0.22,
                ease: [0.22, 1, 0.36, 1] as const,
              },
            },
          },
    [reducedMotion],
  );

  const renderRequirementGroup = (
    heading: string,
    verdicts: readonly Verdict[],
    key: "confirm" | "gap" | "met" | "other",
  ) => {
    if (verdicts.length === 0) return null;
    if (key === "other") {
      return (
        <details className="ws-req-group ws-req-group--folded" data-testid={`rule-group-${key}`}>
          <summary className="ws-req-group__title">
            <span className={`ws-req-swatch ws-req-swatch--${key}`} aria-hidden="true" />
            {heading} <span className="ws-req-group__count">{verdicts.length}</span>
          </summary>
          <motion.ul
            className="ws-req-list"
            variants={wsListVariants}
            initial="hidden"
            animate="show"
          >
            {verdicts.map(renderRequirementRow)}
          </motion.ul>
        </details>
      );
    }
    return (
      <section className="ws-req-group" aria-label={heading} data-testid={`rule-group-${key}`}>
        <motion.ul
          className="ws-req-list"
          variants={wsListVariants}
          initial="hidden"
          animate="show"
        >
          {verdicts.map(renderRequirementRow)}
        </motion.ul>
      </section>
    );
  };

  return (
    <div className="ws-workspace pc-detail-workspace">
      {flyingSaveKoi && (
        <div className="pc-save-koi-flight" data-testid="save-plan-koi-flight">
          <DriftingKoi pattern="vermilion" size={72} interactive={false} />
        </div>
      )}

      {/* Left Column: Sticky Hero Masthead (Judul -> Gambar -> Desc -> Actions) */}
      <section className="ws-masthead" aria-label={copy.ariaPlanSummary}>
        <div className="ws-masthead__stack">
          {/* Header: title with the provider line under it, official site on the right */}
          <header className="ws-masthead__head">
            <div className="ws-masthead__heading">
              <h1
                className="ws-masthead__title"
                data-testid="detail-plan-name"
                data-swarm-id={`row-check-${activeFocusSchemeId}`}
                data-swarm-field="focusScheme"
              >
                {planName}
              </h1>
              <p className="ws-masthead__provider">
                {focusProvider ? `${focusProvider.name}. ` : ""}
                {lang === "id"
                  ? `${countryDisplay}, ${localizeDegree(answers.degree, lang)}, masuk ${answers.startYear}`
                  : `${countryDisplay}, ${localizeDegree(answers.degree, lang)}, ${answers.startYear} intake`}
              </p>
            </div>
            {focusScheme?.officialUrl && (
              <a
                href={focusScheme.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--secondary ws-masthead__site"
              >
                {copy.officialPortal}
                <span className="sr-only"> {copy.newTabHint}</span>
              </a>
            )}
          </header>

          <div className="ws-masthead__media" data-testid="destination-photo-masthead">
            {carouselImages.length > 0 ? (
              <ThumbnailCarousel
                images={carouselImages}
                label={copy.photosLabel}
                thumbLabel={copy.goToPhoto}
                onImageError={(src) =>
                  setFailedImages((prev) => ({ ...prev, [src]: true }))
                }
              />
            ) : (
              <div className="ws-hero-frame__fallback">
                <span className="ws-hero-frame__monogram">{effectiveDestination}</span>
                <span>{countryDisplay}</span>
              </div>
            )}
          </div>

          <div className="ws-masthead__desc">
            {(focusVerdicts.length > 0 || profileDials.length > 0) && (
              <div className="ws-masthead__metrics-row">
                {focusVerdicts.length > 0 && (
                  <div className="ws-ledger" data-testid="rule-ledger">
                    <p className="ws-ledger__lead" aria-hidden="true">
                      <span className="ws-ledger__count">
                        {focusCounts.met}/{focusVerdicts.length}
                      </span>{" "}
                      <span className="ws-ledger__count-label">{copy.verdictLeadLabel}</span>
                    </p>
                    <ul className="ws-ledger__legend">
                      <li className="ws-ledger__key ws-ledger__key--met">
                        <strong>{focusCounts.met}</strong> {copy.statMet}
                      </li>
                      <li className="ws-ledger__key ws-ledger__key--confirm">
                        <strong>{focusCounts.unknown}</strong> {copy.statConfirm}
                      </li>
                      <li className="ws-ledger__key ws-ledger__key--gap">
                        <strong>{focusCounts.not_met + focusCounts.partly}</strong> {copy.statMissing}
                      </li>
                    </ul>
                  </div>
                )}

                {profileDials.length > 0 && (
                  <div
                    className="ws-cv-seals"
                    data-testid="detail-profile-chips"
                    aria-label={copy.profileLead}
                  >
                    {profileRings.map((dial) => (
                      <ScoreMeter
                        key={dial.id}
                        label={dial.label}
                        value={dial.value}
                        scaleText={dial.scaleText}
                        ratio={dial.ratio}
                        minRatio={dial.minRatio}
                        minimum={dial.minimum}
                        meets={dial.meets}
                        lang={lang}
                        ariaLabel={dial.ariaLabel}
                        swarmField={dial.field}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            <p className={focusVerdicts.length > 0 ? "sr-only" : "ws-masthead__brief"} data-testid="postmaster-summary-line">
              {focusedSummaryLine}
            </p>

            {liveOutputs?.postmaster?.aiBriefing?.trim() && (
              <p className="ws-masthead__ai-brief" data-testid="postmaster-live-briefing">
                {liveOutputs.postmaster.aiBriefing.trim()}
              </p>
            )}

            {profileChips.length > 0 && (
              <p
                className="ws-masthead__profile"
                {...(profileDials.length === 0 ? { "data-testid": "detail-profile-chips" } : {})}
              >
                {copy.profileLead}{" "}
                {profileChips.map((chip, idx) => (
                  <React.Fragment key={`${chip.field ?? "meta"}-${chip.label}`}>
                    {idx > 0 && ", "}
                    <span data-swarm-chip={chip.field} data-swarm-field={chip.field}>
                      {chip.label}
                    </span>
                  </React.Fragment>
                ))}
              </p>
            )}

            <p className="ws-masthead__honesty" data-testid="postmaster-summary-bar">
              {focusVerdicts.length > 0 && (
                <>
                  {copy.honestyNote(focusVerdicts.filter((v) => v.verified).length, focusVerdicts.length)}{" "}
                </>
              )}
              {copy.notEligibility}
            </p>

            <footer className="ws-pagefoot">
              {mode === "office" ? (
                <Link
                  href="/start"
                  transitionTypes={["nav-back"]}
                  className="btn btn--secondary ws-pagefoot__btn"
                  data-testid="summary-back-to-start"
                >
                  {copy.backToStart}
                </Link>
              ) : (
                <Link href="/plans" className="btn btn--secondary ws-pagefoot__btn">
                  {copy.backToPond}
                </Link>
              )}

              {mode === "office" && (
                <button
                  type="button"
                  className="btn btn--primary ws-pagefoot__btn ws-pagefoot__save"
                  onClick={handleSavePlan}
                  data-testid="save-plan-button"
                >
                  {savedPlanId ? copy.saved : copy.savePlan}
                </button>
              )}
              {mode === "plan" && (
                <button
                  type="button"
                  className="btn btn--secondary ws-pagefoot__btn"
                  onClick={() => setConfirmDeleteOpen(true)}
                  data-testid="delete-plan-trigger"
                >
                  {copy.deletePlan}
                </button>
              )}
            </footer>

            {/* Save Plan Limit Error & Confirmation Toast */}
            {saveLimitReached && (
              <p
                role="alert"
                style={{ margin: 0, fontWeight: 600 }}
                data-testid="save-plan-limit-alert"
              >
                {copy.saveLimitError}
              </p>
            )}

            {saveToastVisible && (
              <div
                role="status"
                aria-live="polite"
                className="ws-save-toast"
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
          </div>
        </div>
      </section>

      {/* Delete Plan Confirm Dialog */}
      <ConfirmDeleteModal
        open={confirmDeleteOpen}
        title={copy.deleteDialogTitle}
        description={copy.deleteDialogDescription(planName)}
        confirmLabel={copy.deleteBtn}
        cancelLabel={copy.keepBtn}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDeletePlan?.();
        }}
        onCancel={() => setConfirmDeleteOpen(false)}
        dialogTestId="delete-plan-dialog"
        confirmTestId="confirm-delete-plan-btn"
        cancelTestId="keep-plan-btn"
      />

      {/* Right Column: Sticky 6-Tab Navigation + Scrollable Form Panel */}
      <div className="ws-main-col">
        <div
          role="tablist"
          aria-label={copy.ariaTabList}
          className="ws-tablist"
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
              className="ws-tab"
              onClick={() => handleSelectTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              data-testid={`tab-${tab.id}`}
            >
              {selected && (
                <motion.span
                  layoutId={`ws-tab-pill-${tablistId}`}
                  className="ws-tab__pill"
                  aria-hidden="true"
                  transition={
                    reducedMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 460, damping: 36, mass: 0.85 }
                  }
                />
              )}
              <span className="ws-tab__content">
                <span>{copy.tabs[tab.id]}</span>
              </span>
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
        className="ws-panel"
      >
        <motion.div
          key={activeTab}
          className="ws-panel__motion"
          initial={reducedMotion ? false : { opacity: 0, x: tabDirection * 18 }}
          animate={{ opacity: 1, x: 0 }}
          transition={
            reducedMotion
              ? { duration: 0 }
              : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
          }
        >
        {/* TAB 1: CHECK (Single-Scholarship Readiness Overview) */}
        {activeTab === "inspector" && (
          <>
            <div className="ws-panel__head">
              <div>
                <h2 className="ws-panel__title">{copy.checkTitle}</h2>
                <p className="sr-only" data-testid="inspector-live-summary">
                  {liveInspectorSummary || copy.checkLead}
                </p>
              </div>
              <span className="sr-only" data-testid="tab-header-chips">
                {capabilityChipLabel}
              </span>
            </div>

            {focusVerdicts.length === 0 ? (
              <p className="ws-panel__lead" style={{ margin: 0 }}>
                {copy.noRulesListingNote}
              </p>
            ) : (
              <div className="ws-req-form" data-testid="tab-row-list">
                <div className="ws-req-columns" aria-hidden="true">
                  <span>{copy.colRequirement}</span>
                  <span>{copy.colAnswer}</span>
                </div>
                {renderRequirementGroup(copy.checkTitle, orderedRequirementVerdicts, "confirm")}
                {renderRequirementGroup(copy.naHeading, otherVerdicts, "other")}
              </div>
            )}
          </>
        )}

        {/* TAB 2: TO DO (Actionable Horizon Checklist) */}
        {activeTab === "planner" && (
          <>
            <div className="ws-panel__head">
              <div>
                <h2 className="ws-panel__title">{copy.todoTitle}</h2>
                <p className="sr-only" data-testid="planner-live-summary">
                  {livePlannerSummary || copy.todoLead}
                </p>
              </div>
              <span className="sr-only" data-testid="tab-header-chips">
                {capabilityChipLabel}
              </span>
            </div>

            {openQuestionCount > 0 ? (
              <div
                className="ws-todo-lock-card"
                role="region"
                aria-label={copy.openQuestionsRow(openQuestionCount)}
                data-testid="tab-row-list"
              >
                <div className="ws-todo-lock-card__icon" aria-hidden="true">
                  <svg
                    width={22}
                    height={22}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.9}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="4" y="11" width="16" height="10" rx="3" />
                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                  </svg>
                </div>
                <h3 className="ws-todo-lock-card__title" data-testid="tab-output-row">
                  {lang === "id"
                    ? "Lengkapi Data Persyaratan Terlebih Dahulu"
                    : "Complete Your Requirement Details First"}
                </h3>
                <p className="ws-todo-lock-card__desc">
                  {lang === "id"
                    ? `Masih ada ${openQuestionCount} pertanyaan persyaratan yang belum diisi di tab Cek. Lengkapi seluruh data di tab Cek terlebih dahulu untuk membuka daftar tugas persiapanmu.`
                    : `You still have ${openQuestionCount} unanswered requirement question${
                        openQuestionCount === 1 ? "" : "s"
                      } in Check. Fill in all requirement details first to unlock your action plan.`}
                </p>
                <button
                  type="button"
                  className="ws-todo-jump-pill"
                  onClick={() => handleSelectTab("inspector")}
                >
                  <span>{copy.openQuestionsRow(openQuestionCount)}</span>
                </button>
              </div>
            ) : (
              <>
                {todoTasks.length > 0 &&
                  (() => {
                    const ordered = (["week", "month", "deadline"] as const).flatMap((h) =>
                      todoTasks.filter((t) => t.horizon === h),
                    );
                    const progress = todoProgress(ordered, routeState.doneStopIds);
                    return (
                      <div
                        className="ws-todo-summary-card"
                        aria-label={copy.tasksDoneLabel(progress.done, progress.total)}
                      >
                        {/* the pond shows progress; the count stays for screen readers only */}
                        <p className="sr-only" aria-live="polite">
                          {copy.tasksDoneLabel(progress.done, progress.total)}
                        </p>
                        <div className="ws-todo-progress__pond">
                          <AsciiKoiProgress
                            done={ordered.map((t) => routeState.doneStopIds.includes(t.id))}
                            reducedMotion={Boolean(reducedMotion)}
                          />
                          <ol className="ws-todo-progress__track">
                            {ordered.map((t) => {
                              const isDone = routeState.doneStopIds.includes(t.id);
                              return (
                                <li key={t.id}>
                                  <button
                                    type="button"
                                    className={`ws-todo-progress__seg${isDone ? " ws-todo-progress__seg--done" : ""}${
                                      t.id === progress.nextId ? " ws-todo-progress__seg--next" : ""
                                    }`}
                                    aria-label={copy.todoJumpTo(t.title, isDone)}
                                    title={t.title}
                                    onClick={() => jumpToTask(t.id)}
                                  />
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      </div>
                    );
                  })()}

                {todoTasks.length === 0 && (
                  <p className="ws-panel__lead" data-testid="planner-empty">
                    {lang === "id"
                      ? "Belum ada tugas dari aturan yang dicek. Tidak ada kriteria yang masih kurang atau belum diketahui untuk skema ini. Tugas muncul di sini ketika ada syarat yang belum terpenuhi atau belum bisa dinilai."
                      : "No tasks from the rules checked so far. No criterion for this scheme is currently unmet or unknown. Tasks appear here when a requirement is not met or cannot be judged yet."}
                  </p>
                )}

                <div className="ws-todo" data-testid="tab-row-list">
                  {(() => {
                    const groups = (
                      [
                        { id: "week" as const, label: copy.horizonWeek },
                        { id: "month" as const, label: copy.horizonMonth },
                        { id: "deadline" as const, label: copy.horizonDeadline },
                      ] as const
                    )
                      .map((group) => ({
                        ...group,
                        tasks: todoTasks.filter((t) => t.horizon === group.id),
                      }))
                      .filter((group) => group.tasks.length > 0);
                    return groups.map((group) => {
                      const doneInGroup = group.tasks.filter((t) =>
                        routeState.doneStopIds.includes(t.id),
                      ).length;
                      return (
                        <section key={group.id} className="ws-todo__group" aria-label={group.label}>
                          <div className="ws-todo__group-head">
                            <h3 className="ws-subhead">{group.label}</h3>
                            <span className="ws-todo__group-count">
                              {doneInGroup}/{group.tasks.length}
                            </span>
                          </div>
                          <motion.ul
                            className="ws-todo-cards"
                            variants={wsListVariants}
                            initial="hidden"
                            animate="show"
                          >
                            {group.tasks.map((task) => {
                              const checked = routeState.doneStopIds.includes(task.id);
                              return (
                                <motion.li
                                  key={task.id}
                                  variants={wsItemVariants}
                                  layout={!reducedMotion}
                                  id={`todo-${task.id}`}
                                  className={`ws-todo-card ws-todo-row${checked ? " ws-todo-row--done" : ""}${
                                    flashTaskId === task.id ? " ws-todo-row--flash" : ""
                                  }${popTaskId === task.id ? " ws-todo-row--pop" : ""}`}
                                  data-swarm-id={task.swarmId}
                                  data-testid="tab-output-row"
                                >
                                  <label className="ws-todo-row__label">
                                    <input
                                      type="checkbox"
                                      className="ws-todo-row__check"
                                      checked={checked}
                                      onChange={() => toggleTask(task.id)}
                                    />
                                    <span className="ws-todo-card__body">
                                      <span className="ws-row__title">{task.title}</span>
                                      {task.reason && <span className="ws-row__meta">{task.reason}</span>}
                                    </span>
                                  </label>
                                  {task.leadTime && (
                                    <span
                                      className={`ws-todo-card__badge${checked ? " ws-todo-card__badge--done" : ""}`}
                                    >
                                      {task.leadTime}
                                    </span>
                                  )}
                                </motion.li>
                              );
                            })}
                          </motion.ul>
                        </section>
                      );
                    });
                  })()}
                </div>
              </>
            )}
          </>
        )}

        {/* TAB 3: TIMELINE (Interactive Horizon Arc Dial Timeline) */}
        {activeTab === "telegraphist" && (
          <>
            <div className="ws-panel__head">
              <div>
                <h2 className="ws-panel__title">{copy.timelineTitle}</h2>
                <p className="sr-only" data-testid="telegraphist-live-summary">
                  {liveTelegraphistSummary ||
                    (focusCycle?.statusOverride === "open" ? copy.confirmedNotice : copy.timelineLead)}
                </p>
              </div>
              <span className="sr-only" data-testid="tab-header-chips">
                {capabilityChipLabel}
              </span>
            </div>

            {(() => {
              const total = timelineMilestones.length;
              if (total === 0) return null;
              const focusIdx = Math.min(total - 1, Math.max(0, selectedTimelineIdx));
              const activeStep = timelineActiveStep(
                timelineMilestones.map((m) => ({
                  endDate: m.endDate,
                  done: routeState.doneStopIds.includes(m.id),
                })),
                DEFAULT_TODAY,
              );
              const focusMilestone = timelineMilestones[focusIdx];
              const focusCanTick = isUserActionMilestone(focusMilestone.basis);

              // Quadratic Bezier arc geometry: B(t) with P0=(48,148), P1=(380,28), P2=(712,148)
              // At t=0.5 (apex): X=380 (50%), Y=88
              const arcPoint = (t: number) => {
                const u = 1 - t;
                const x = u * u * 48 + 2 * u * t * 380 + t * t * 712;
                const y = u * u * 148 + 2 * u * t * 28 + t * t * 148;
                return {
                  x,
                  y,
                  xPct: (x / 760) * 100,
                  yPct: (y / 184) * 100,
                };
              };

              const progressRatio =
                total > 1
                  ? Math.min(1, Math.max(0, Math.max(activeStep - 1, focusIdx) / (total - 1)))
                  : 1;

              return (
                <div
                  className="ws-arc-tl"
                  data-slot="timeline"
                  data-testid="tab-row-list"
                  tabIndex={0}
                  role="region"
                  aria-label={copy.timelineTitle}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      selectTimelineMilestone(focusIdx - 1);
                    } else if (e.key === "ArrowRight") {
                      e.preventDefault();
                      selectTimelineMilestone(focusIdx + 1);
                    }
                  }}
                >
                  {/* Interactive Swipeable Curved Horizon Arc with Side Chevron Arrows */}
                  <div className="ws-arc-tl__stage-wrap">
                    <button
                      type="button"
                      className="ws-arc-tl__side-arrow ws-arc-tl__side-arrow--left"
                      disabled={focusIdx === 0}
                      aria-label={lang === "id" ? "Tahap sebelumnya" : "Previous stage"}
                      onClick={() => selectTimelineMilestone(focusIdx - 1)}
                    >
                      <svg
                        width={18}
                        height={18}
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12.5 4.5 7 10l5.5 5.5" />
                      </svg>
                    </button>

                    <motion.div
                      className="ws-arc-tl__stage"
                      drag="x"
                      dragConstraints={{ left: 0, right: 0 }}
                      dragElastic={0.14}
                      onDragEnd={(_, info) => {
                        if (info.offset.x < -36 || info.velocity.x < -260) {
                          selectTimelineMilestone(focusIdx + 1);
                        } else if (info.offset.x > 36 || info.velocity.x > 260) {
                          selectTimelineMilestone(focusIdx - 1);
                        }
                      }}
                    >
                      <AsciiArcSea
                        arc={TIMELINE_ARC}
                        viewWidth={760}
                        viewHeight={184}
                        progress={progressRatio}
                        shipT={0.5}
                        sailKey={focusIdx}
                        sailDirection={timelineSlideDir}
                        reducedMotion={Boolean(reducedMotion)}
                      />
                      <svg
                        className="ws-arc-tl__svg"
                        viewBox="0 0 760 184"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                      </svg>

                      <div className="ws-arc-tl__nodes">
                        {timelineMilestones.map((m, idx) => {
                          const delta = idx - focusIdx;
                          const t = Math.max(0.03, Math.min(0.97, 0.5 + delta * 0.2));
                          const pt = arcPoint(t);
                          const isFocused = idx === focusIdx;
                          const isDone =
                            routeState.doneStopIds.includes(m.id) ||
                            (m.endDate !== undefined && m.endDate < DEFAULT_TODAY) ||
                            idx + 1 <= activeStep;
                          const dist = Math.abs(delta);
                          const scale = isFocused ? 1 : dist === 1 ? 0.88 : 0.76;
                          const opacity = dist > 2 ? 0 : isFocused ? 1 : dist === 1 ? 0.78 : 0.48;

                          return (
                            <motion.button
                              key={m.id}
                              type="button"
                              data-slot="timeline-item"
                              data-completed={isDone || undefined}
                              data-active={isFocused || undefined}
                              data-swarm-id={`row-timeline-${m.id}`}
                              data-testid="tab-output-row"
                              aria-current={isFocused ? "step" : undefined}
                              className={`ws-arc-node${isFocused ? " ws-arc-node--active" : ""}${
                                isDone ? " ws-arc-node--done" : ""
                              }`}
                              initial={false}
                              style={{ x: "-50%", y: "-100%" }}
                              animate={{
                                left: `${pt.xPct}%`,
                                top: `${pt.yPct}%`,
                                scale,
                                opacity,
                              }}
                              transition={
                                reducedMotion
                                  ? { duration: 0 }
                                  : { type: "spring", stiffness: 320, damping: 30, mass: 0.85 }
                              }
                              onClick={() => selectTimelineMilestone(idx)}
                            >
                              <span className="ws-arc-node__anchor">{m.anchor}</span>
                              <span className="ws-arc-node__sub">
                                {lang === "id" ? `Tahap ${idx + 1}` : `Step ${idx + 1}`}
                              </span>
                              <span className="ws-arc-node__dot" aria-hidden="true" />
                            </motion.button>
                          );
                        })}
                      </div>
                    </motion.div>

                    <button
                      type="button"
                      className="ws-arc-tl__side-arrow ws-arc-tl__side-arrow--right"
                      disabled={focusIdx === total - 1}
                      aria-label={lang === "id" ? "Tahap berikutnya" : "Next stage"}
                      onClick={() => selectTimelineMilestone(focusIdx + 1)}
                    >
                      <svg
                        width={18}
                        height={18}
                        viewBox="0 0 20 20"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M7.5 4.5 13 10l-5.5 5.5" />
                      </svg>
                    </button>
                  </div>

                  {/* Center Active Milestone Spotlight Below the Apex */}
                  <div className="ws-arc-tl__spotlight-wrap">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div
                        key={focusMilestone.id}
                        className="ws-arc-tl__spotlight"
                        initial={
                          reducedMotion
                            ? false
                            : { opacity: 0, x: timelineSlideDir * 28, y: 4 }
                        }
                        animate={{ opacity: 1, x: 0, y: 0 }}
                        exit={
                          reducedMotion
                            ? { opacity: 0 }
                            : { opacity: 0, x: timelineSlideDir * -28, y: 4 }
                        }
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
                        }
                      >
                        <h3 className="ws-arc-tl__spot-title">{focusMilestone.title}</h3>
                        {focusMilestone.facts && focusMilestone.facts.length > 0 ? (
                          <dl className="ws-arc-facts">
                            {focusMilestone.facts.map((f) => (
                              <div key={f.label} className="ws-arc-fact">
                                <dt>{f.label}</dt>
                                <dd>
                                  <span className="ws-arc-fact__value">{f.value}</span>
                                  {f.time && <span className="ws-arc-fact__time">{f.time}</span>}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ) : (
                          focusMilestone.detail && (
                            <p className="ws-arc-tl__spot-detail">{focusMilestone.detail}</p>
                          )
                        )}
                        {focusCanTick && (
                          <label
                            className={`ws-tl-pill-tick${
                              routeState.doneStopIds.includes(focusMilestone.id)
                                ? " ws-tl-pill-tick--done"
                                : ""
                            }`}
                          >
                            <input
                              type="checkbox"
                              className="ws-tl-pill-tick__input"
                              checked={routeState.doneStopIds.includes(focusMilestone.id)}
                              onChange={() => toggleDoneStop(focusMilestone.id)}
                            />
                            <span className="ws-tl-pill-tick__dot" aria-hidden="true" />
                            <span>
                              {routeState.doneStopIds.includes(focusMilestone.id)
                                ? copy.markedDone
                                : copy.markDone}
                            </span>
                          </label>
                        )}
                      </motion.div>
                    </AnimatePresence>
                  </div>

                  {/* Quick Step Dots Indicator */}
                  <div className="ws-arc-tl__dots" role="tablist" aria-label={copy.timelineTitle}>
                    {timelineMilestones.map((m, idx) => {
                      const isFocused = idx === focusIdx;
                      const isDone =
                        routeState.doneStopIds.includes(m.id) ||
                        (m.endDate !== undefined && m.endDate < DEFAULT_TODAY) ||
                        idx + 1 <= activeStep;
                      return (
                        <button
                          key={`dot-${m.id}`}
                          type="button"
                          role="tab"
                          aria-selected={isFocused}
                          aria-label={`${m.anchor}: ${m.title}`}
                          className={`ws-arc-tl__dot-btn${
                            isFocused ? " ws-arc-tl__dot-btn--active" : ""
                          }${isDone ? " ws-arc-tl__dot-btn--done" : ""}`}
                          onClick={() => selectTimelineMilestone(idx)}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {focusCycle && (
              <p className="ws-row__meta ws-tl-footnote">
                {focusCycle.label}. {copy.timezoneLabel} {focusCycle.displayTimezone}.
              </p>
            )}
          </>
        )}

        {/* TAB 4: COSTS (Two-Sided Transparent Funding Ledger) */}
        {activeTab === "cartographer" && (
          <>
            <div className="ws-panel__head">
              <div>
                <h2 className="ws-panel__title">{copy.costsTitle}</h2>
                <p className="ws-panel__lead">{copy.costsNote}</p>
                <p className="sr-only" data-testid="cartographer-live-summary">
                  {fundingLedger.summary}
                </p>
              </div>
              <div className="lcc-header-controls">
                <div
                  className="map-segmented"
                  role="group"
                  aria-label={lang === "id" ? "Pilih mata uang" : "Select display currency"}
                >
                  <button
                    type="button"
                    className="map-segmented__btn"
                    aria-pressed={costCurrency === "IDR"}
                    onClick={() => setCostCurrency("IDR")}
                    data-testid="lcc-currency-idr"
                  >
                    IDR
                  </button>
                  <button
                    type="button"
                    className="map-segmented__btn"
                    aria-pressed={costCurrency === "USD"}
                    onClick={() => setCostCurrency("USD")}
                    data-testid="lcc-currency-usd"
                  >
                    USD
                  </button>
                </div>
              </div>
              <span className="sr-only" data-testid="tab-header-chips">
                {capabilityChipLabel}
              </span>
            </div>

            <div className="ws-cost-cols" data-testid="tab-row-list">
              <section className="ws-cost-col" aria-label={copy.coveredColTitle}>
                <h3 className="ws-subhead">{copy.coveredColTitle}</h3>
                <motion.ul
                  className="ws-rows"
                  variants={wsListVariants}
                  initial="hidden"
                  animate="show"
                >
                  {fundingLedger.covered.map((item) => (
                    <motion.li
                      key={item.name}
                      variants={wsItemVariants}
                      className="ws-row ws-cost-row"
                      data-testid="tab-output-row"
                    >
                      <div>
                        <p className="ws-row__title">{item.name}</p>
                        {item.note && <p className="ws-row__meta">{item.note}</p>}
                      </div>
                      <span className="ws-cost-row__figure">{item.figure}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </section>
              <section className="ws-cost-col" aria-label={copy.oopColTitle}>
                <h3 className="ws-subhead">{copy.oopColTitle}</h3>
                <motion.ul
                  className="ws-rows"
                  variants={wsListVariants}
                  initial="hidden"
                  animate="show"
                >
                  {fundingLedger.outOfPocket.map((item) => (
                    <motion.li
                      key={item.name}
                      variants={wsItemVariants}
                      className="ws-row ws-cost-row"
                      data-testid="tab-output-row"
                    >
                      <div>
                        <p className="ws-row__title">{item.name}</p>
                        {item.note && <p className="ws-row__meta">{item.note}</p>}
                      </div>
                      <span className="ws-cost-row__figure">{item.figure}</span>
                    </motion.li>
                  ))}
                </motion.ul>
              </section>
            </div>

            <div className="ws-costs-map-section">
              <LivingCostComparisonCard
                primarySchemeId={activeFocusSchemeId}
                compareSchemeIds={effectiveCompareIds}
                onToggleCompare={toggleCostCompare}
                lang={lang}
                currency={costCurrency}
                onCurrencyChange={setCostCurrency}
                embedded
              />
            </div>

            <p className="ws-cost-links">
              <span className="ws-row__meta">
                {copy.sourceAsOf(bundle.costRows[0]?.asOfDate ?? "2026-11-20")}
              </span>
              <Link href="/map" className="ws-req-link">
                {copy.livingCostsLink}
              </Link>
              {focusScheme?.officialUrl && (
                <a
                  href={focusScheme.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ws-req-link"
                >
                  {copy.viewFundingPage}
                  <span className="sr-only"> {copy.newTabHint}</span>
                </a>
              )}
            </p>
          </>
        )}

        {/* TAB 5: DOCUMENTS (3-State Interactive Document Kit) */}
        {activeTab === "examiner" && (
          <>
            <div className="ws-panel__head">
              <div>
                <h2 className="ws-panel__title">{copy.docsTitle}</h2>
                <p className="sr-only" data-testid="examiner-live-summary">
                  {liveExaminerSummary || copy.docsLead}
                </p>
              </div>
              <span className="sr-only" data-testid="tab-header-chips">
                {copy.docsReadyCount(readyDocsCount, documentKit.length)} · {capabilityChipLabel}
              </span>
            </div>

            <div className={`ws-cv-audit${(liveExaminerStrengths.length > 0 || bundle.examiner.wordCount > 0) ? "" : " ws-cv-audit--single"}`}>
              {(liveExaminerStrengths.length > 0 || bundle.examiner.wordCount > 0) && (
              <div className="ws-cv-audit__card">
                <h3 className="ws-section-label">{copy.cvStrengthsHeading}</h3>
                {liveExaminerStrengths.length > 0 ? (
                  <ul className="ws-cv-audit__ul">
                    {liveExaminerStrengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="ws-ledger-row__note" style={{ margin: 0 }}>
                    {copy.docCountsLine(
                      bundle.examiner.pageCount,
                      bundle.examiner.wordCount,
                      bundle.examiner.refereeCount,
                    )}
                  </p>
                )}
              </div>
              )}

              <div className="ws-cv-audit__card">
                <h3 className="ws-section-label">{copy.cvImprovementsHeading}</h3>
                {liveExaminerImprovements.length > 0 ? (
                  <ul className="ws-cv-audit__ul">
                    {liveExaminerImprovements.map((imp) => (
                      <li key={imp}>{imp}</li>
                    ))}
                  </ul>
                ) : (
                  <ul className="ws-cv-audit__ul">
                    <li>
                      {lang === "id"
                        ? "Cantumkan skala IPK secara eksplisit (misal 3.68 / 4.00) dan tahun kelulusan."
                        : "State your GPA scale explicitly (for example 3.68 / 4.00) and graduation date."}
                    </li>
                    <li>
                      {lang === "id"
                        ? "Sertakan tanggal terbit skor IELTS atau TOEFL serta nama dua pemberi rekomendasi."
                        : "Include your English test issue date and two academic or professional referees."}
                    </li>
                  </ul>
                )}
              </div>
            </div>

            <p className="ws-doc-required-legend">
              <span className="ws-doc-required-legend__mark" aria-hidden="true">
                <span className="ws-doc-required-legend__paren">(</span>
                <span className="ws-doc-required-star">*</span>
                <span className="ws-doc-required-legend__paren">)</span>
              </span>
              <span>
                {lang === "id"
                  ? "Menandakan dokumen wajib untuk pendaftaran beasiswa ini."
                  : "Indicates a required document for this scholarship application."}
              </span>
            </p>

            <motion.ul
              className="ws-doc-cards"
              data-testid="tab-row-list"
              variants={wsListVariants}
              initial="hidden"
              animate="show"
            >
              {documentKit.map((doc) => {
                const choice: DocChoice = docChoiceFromDossier(dossier.documentsReady?.[doc.key]);
                return (
                  <motion.li
                    key={doc.key}
                    variants={wsItemVariants}
                    className="ws-doc-item-card"
                    data-swarm-id={`row-doc-${doc.key}`}
                    data-testid="tab-output-row"
                  >
                    <div className="ws-doc-item-card__top">
                      <div className="ws-doc-item-card__info">
                        <div className="ws-doc-item-card__title-row">
                          <span className="ws-row__title">
                            {doc.title}
                            {doc.required && (
                              <span
                                className="ws-doc-required-star"
                                title={copy.docRequired}
                                aria-label={copy.docRequired}
                              >
                                *
                              </span>
                            )}
                          </span>
                        </div>
                        {doc.tip && <p className="ws-row__meta">{doc.tip}</p>}
                      </div>

                      <div
                        className="ws-doc-seg-group"
                        role="group"
                        aria-label={doc.title}
                      >
                        {(
                          [
                            { id: "ready" as const, label: copy.docReadyOption },
                            { id: "unsure" as const, label: copy.docUnsureOption },
                            { id: "not_yet" as const, label: copy.docNotYetOption },
                          ] as const
                        ).map((opt) => {
                          const active = choice === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              aria-pressed={active}
                              className={`ws-doc-seg-btn${active ? ` ws-doc-seg-btn--${opt.id}` : ""}`}
                              onClick={() =>
                                updateDossier((d) => {
                                  d.documentsReady = {
                                    ...d.documentsReady,
                                    [doc.key]: dossierValueFromDocChoice(opt.id),
                                  };
                                })
                              }
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="ws-doc-row__review">
                      <DocumentReviewWorkbench
                        planKey={planSnapshot?.id || savedPlanId || activeFocusSchemeId}
                        schemeId={activeFocusSchemeId}
                        schemeName={focusScheme?.name ?? planName}
                        docKey={doc.key}
                        docLabel={doc.title}
                        lang={lang}
                        dossier={dossier}
                        onReviewed={({ suggestedStatus }) =>
                          updateDossier((d) => {
                            d.documentsReady = {
                              ...d.documentsReady,
                              [doc.key]: suggestedStatus === "ready",
                            };
                          })
                        }
                      />
                    </div>
                  </motion.li>
                );
              })}
            </motion.ul>

            <div className="ws-outreach-box">
              <div className="ws-outreach-box__head">
                <h3 className="ws-section-label" style={{ margin: 0 }}>
                  {copy.outreachTitle}
                </h3>
                <button
                  type="button"
                  className="ws-todo-jump-pill"
                  onClick={() => void handleCopyOutreach()}
                  data-testid="copy-outreach-btn"
                >
                  {copiedOutreach ? copy.copiedLabel : copy.copyTemplate}
                </button>
              </div>
              <pre className="ws-outreach-box__pre">{outreachTemplate}</pre>
            </div>
          </>
        )}

        {/* TAB 6: COMMUNITY (Official Channels, Common Pitfalls & Practical Notes) */}
        {activeTab === "community" && (
          <>
            <div className="ws-panel__head">
              <div>
                <h2 className="ws-panel__title">{copy.communityTitle}</h2>
              </div>
              <span className="sr-only" data-testid="tab-header-chips">
                {capabilityChipLabel}
              </span>
            </div>

            <motion.div
              className="ws-comm-sections"
              variants={wsListVariants}
              initial="hidden"
              animate="show"
            >
              {officialChannels.length > 0 && (
                <motion.section variants={wsItemVariants} className="ws-comm-card">
                  <div className="ws-comm-card__head">
                    <h3 className="ws-subhead">{copy.channelsHeading}</h3>
                  </div>
                  <ul className="ws-channels-grid" data-testid="consul-official-channels">
                    {officialChannels.map((channel) => (
                      <li key={channel.url} style={{ listStyle: "none" }}>
                        <a
                          href={channel.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ws-channel-card"
                        >
                          <div className="ws-channel-card__top">
                            <span className="ws-channel-card__title">
                              {channel.title}
                              <span className="sr-only"> {copy.newTabHint}</span>
                            </span>
                            <span className="ws-channel-card__domain">{channel.domain}</span>
                          </div>
                          <p className="ws-channel-card__note" style={{ margin: 0 }}>
                            {channel.note}
                          </p>
                        </a>
                      </li>
                    ))}
                  </ul>
                  <p className="ws-scam-warning" role="note" style={{ margin: 0 }}>
                    {lang === "id"
                      ? copy.scamDefaultWarning
                      : focusScheme?.scamNote || copy.scamDefaultWarning}
                  </p>
                </motion.section>
              )}

              <motion.section variants={wsItemVariants} className="ws-comm-card">
                <div className="ws-comm-card__head">
                  <h3 className="ws-subhead">{copy.pitfallsHeading}</h3>
                </div>
                <ul className="ws-pitfall-list" data-testid="tab-row-list">
                  {pitfalls.map((p) => (
                    <li key={p.title} className="ws-pitfall-card" data-testid="tab-output-row">
                      <span className="ws-pitfall-card__title">{p.title}</span>
                      <p className="ws-pitfall-card__detail">{p.detail}</p>
                    </li>
                  ))}
                </ul>
              </motion.section>

              <motion.section
                variants={wsItemVariants}
                className="ws-comm-card"
                data-testid="consul-live-briefing"
              >
                <div className="ws-comm-card__head">
                  <h3 className="ws-subhead">{copy.consulNotesHeading}</h3>
                </div>
                <ul className="ws-consul-notes-list">
                  {consulNotes.map((note, idx) => (
                    <li key={`consul-note-${idx}`} className="ws-consul-note-item">
                      <p className="ws-row__meta" style={{ margin: 0, color: "#DCE6F2" }}>
                        {note}
                      </p>
                    </li>
                  ))}
                </ul>
              </motion.section>
            </motion.div>
          </>
        )}
        </motion.div>
      </section>

      {/* Explain Drawer (Accessible rule explanation dialog) */}
      {explainTarget && (
        <aside
          className="ws-panel"
          role="dialog"
          aria-label={copy.ruleExplanationTitle}
          data-testid="explain-drawer"
        >
          <div className="ws-panel__head" style={{ paddingBottom: "12px" }}>
            <h2 className="ws-panel__title">{explainTarget.schemeName}</h2>
            <button
              type="button"
              className="btn btn--quiet"
              onClick={() => setExplainTarget(null)}
            >
              {copy.dismiss}
            </button>
          </div>
          <p style={{ margin: 0 }}>
            {localizeRuleStatement(
              getRuleById(explainTarget.verdict.ruleId)?.statement ??
                formatReasonLine(explainTarget.verdict),
              lang,
            )}
          </p>
          <div className="ws-source-drawer__meta">
            <span>
              {copy.ruleIdCaption} <code>{explainTarget.verdict.ruleId}</code>
            </span>
            {(explainTarget.verdict.source.url || explainTarget.officialUrl) && (
              <a
                href={explainTarget.verdict.source.url || explainTarget.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ws-picker__portal-link"
              >
                {copy.officialSourceLink}
              </a>
            )}
          </div>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#B4BCC8" }}>
            {explainTarget.verdict.source.verifiedAt
              ? copy.verifiedOn(explainTarget.verdict.source.verifiedAt)
              : copy.notYetVerifiedByPerson}
          </p>
        </aside>
      )}
      </div>

      {/* Flying Chatbot + Sorting Crew Overlay */}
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

      <CursorSwarmOverlay run={crewRun} onFinish={() => setCrewRun(null)} />
    </div>
  );
}
