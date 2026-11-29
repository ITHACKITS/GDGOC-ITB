import type {
  Area,
  CheckResult,
  Dossier,
  IsoDate,
  Rule,
  Scheme,
  Status,
  Verdict,
} from "@/lib/data/schemas";
import { humanizeInputField } from "@/lib/engine/reasons";

export type PackingItemKind = "gap_action" | "find_out" | "verify_official";
export type PackingHorizon = "week" | "month" | "deadline";

export interface PackingLocalizedText {
  readonly en: string;
  readonly id: string;
}

export interface PackingItem {
  readonly actionId: string;
  readonly ruleId: string;
  readonly schemeId: string;
  readonly area: Area;
  readonly kind: PackingItemKind;
  readonly verdictStatus: Extract<Status, "not_met" | "partly" | "unknown">;
  readonly label: string;
  readonly contextTitle?: PackingLocalizedText;
  readonly contextReason?: PackingLocalizedText;
  readonly suggestedHorizon?: PackingHorizon;
  readonly changesVerdictTo: Status;
  /** Sourced lead time in days, or null when no verified lead-time source exists (never invented). */
  readonly leadTimeDays: number | null;
  readonly leadTimeSourceId: string | null;
  readonly leadTimeLabel: string;
  /** Optional student-entered estimate from dossier.actionEstimates (never from a source). */
  readonly userEstimateDays: number | null;
  readonly dependsOn: readonly string[];
  readonly linkTarget: "declaration" | "official";
  readonly officialUrl?: string;
  readonly declarationField?: string;
  readonly checkedOn: IsoDate;
}

export interface PackingListResult {
  readonly schemeId: string;
  readonly checkedOn: IsoDate;
  readonly items: readonly PackingItem[];
}

function formatLeadTimeLabel(leadTimeDays: number | null): string {
  if (leadTimeDays === null) return "Lead time not verified";
  return `${leadTimeDays} ${leadTimeDays === 1 ? "day" : "days"}`;
}

function isUnknownInputCause(v: Verdict): boolean {
  return (
    v.status === "unknown" &&
    (v.reasonCode === "DONT_KNOW" ||
      v.reasonCode === "INPUT_MISSING" ||
      v.reasonCode === "WAIVER_UNKNOWN" ||
      v.reasonCode === "SCALE_AMBIGUOUS" ||
      v.reasonCode === "INPUT_INVALID")
  );
}

function formatTestDisplayName(raw: string): string {
  const map: Record<string, string> = {
    IELTS: "IELTS",
    TOEFL_IBT: "TOEFL iBT",
    TOEFL_ITP: "TOEFL ITP",
    PTE_ACADEMIC: "PTE Academic",
    DUOLINGO: "Duolingo English Test",
    JLPT: "JLPT",
  };
  return map[raw] ?? raw.replace(/_/g, " ");
}

function translateDocItemId(label: string): string {
  return label
    .replace(/\bAcademic transcripts?\b/gi, "Transkrip nilai akademik")
    .replace(/\bOfficial transcripts?\b/gi, "Transkrip nilai resmi")
    .replace(/\bTranscripts?\b/gi, "Transkrip nilai")
    .replace(/\bRecommendation letters?\b/gi, "Surat rekomendasi")
    .replace(/\bReference letters?\b/gi, "Surat rekomendasi")
    .replace(/\bReferee reports?\b/gi, "Laporan pemberi rekomendasi")
    .replace(/\bStatement of purpose\b/gi, "Esai tujuan studi (Statement of Purpose)")
    .replace(/\bPersonal statement\b/gi, "Esai pribadi (Personal Statement)")
    .replace(/\bStudy plan\b/gi, "Rencana studi")
    .replace(/\bResearch proposal\b/gi, "Proposal riset")
    .replace(/\bDegree certificate\b/gi, "Ijazah kelulusan")
    .replace(/\bDiploma\b/gi, "Ijazah")
    .replace(/\bPassport\b/gi, "Paspor")
    .replace(/\bHealth certificate\b/gi, "Surat keterangan sehat")
    .replace(/\bLanguage certificate\b/gi, "Sertifikat tes bahasa")
    .replace(/\bApplication form\b/gi, "Formulir pendaftaran")
    .replace(/\bUnconditional UK university offer\b/gi, "LoA Unconditional kampus Inggris")
    .replace(/\bLetter of Acceptance\b/gi, "Surat Penerimaan (LoA)");
}

function deriveContextualGapGuidance(
  verdict: Verdict,
  rule: Rule,
  scheme: Scheme,
  dossier: Dossier,
): {
  contextTitle: PackingLocalizedText;
  contextReason: PackingLocalizedText;
  suggestedHorizon: PackingHorizon;
} {
  const u = verdict.inputsUsed ?? {};
  const fallbackLabel = rule.gapAction?.label ?? `Review requirement for ${scheme.shortName}`;

  switch (verdict.reasonCode) {
    case "SCORE_BELOW_MIN": {
      const rawTest = String(u.test ?? "");
      const score = String(u.score ?? "");
      const minimum = String(u.minimum ?? "");
      const isNoTest =
        rawTest === "No test taken yet" ||
        score === "none" ||
        (dossier.flags?.noEnglishTestYet === true && (dossier.tests ?? []).length === 0);

      if (isNoTest) {
        const formattedMin = minimum ? formatTestDisplayName(minimum) : "the required threshold";
        const formattedMinId = minimum ? formatTestDisplayName(minimum) : "batas minimal resmi";
        return {
          contextTitle: {
            en: minimum
              ? `Prepare for and take an accepted language test (target: ${formattedMin})`
              : `Prepare for and book an accepted language test for ${scheme.shortName}`,
            id: minimum
              ? `Pelajari materi dan ikuti tes bahasa resmi (target minimal: ${formattedMinId})`
              : `Pelajari materi dan jadwalkan tes bahasa resmi untuk ${scheme.shortName}`,
          },
          contextReason: {
            en: `You have not taken a language test yet. Start structured test practice now and book an official exam session well ahead of the deadline.`,
            id: `Kamu belum mengikuti tes bahasa. Mulai latihan soal terstruktur sekarang dan jadwalkan sesi ujian resmi jauh sebelum tenggat pendaftaran.`,
          },
          suggestedHorizon: "week",
        };
      }

      const prettyTest = formatTestDisplayName(rawTest || "language test");
      return {
        contextTitle: {
          en: `Study and retake ${prettyTest} to raise your score from ${score} to at least ${minimum}`,
          id: `Pelajari kembali materi dan ambil ulang ${prettyTest} untuk menaikkan skor dari ${score} ke minimal ${minimum}`,
        },
        contextReason: {
          en: `Your current ${prettyTest} score (${score}) is below the ${minimum} requirement for ${scheme.shortName}. Focus your study plan on weak sections and book a retake date.`,
          id: `Skor ${prettyTest} kamu saat ini (${score}) masih di bawah batas minimal ${minimum} untuk ${scheme.shortName}. Fokus latihan intensif pada bagian yang lemah dan jadwalkan tes ulang.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "COMPONENT_BELOW_MIN": {
      const prettyTest = formatTestDisplayName(String(u.test ?? "IELTS"));
      const lowestBand = String(u.lowestBand ?? "");
      const minComponent = String(u.minComponent ?? "");
      return {
        contextTitle: {
          en: `Drill your weakest ${prettyTest} section and retake to raise your lowest band from ${lowestBand} to ${minComponent}`,
          id: `Latih bagian ${prettyTest} terlemah dan ambil tes ulang untuk menaikkan sub-skor dari ${lowestBand} ke minimal ${minComponent}`,
        },
        contextReason: {
          en: `Your overall test score meets the threshold, but your lowest sub-score (${lowestBand}) is under the ${minComponent} minimum per band.`,
          id: `Skor total sudah memenuhi batas, namun sub-skor terendah kamu (${lowestBand}) masih di bawah batas minimal ${minComponent} per bagian.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "TEST_NOT_ACCEPTED": {
      const enteredTests = formatTestDisplayName(String(u.enteredTests ?? "entered test"));
      return {
        contextTitle: {
          en: `Register for an accepted language test for ${scheme.shortName} (replacing ${enteredTests})`,
          id: `Daftar jenis tes bahasa yang diterima ${scheme.shortName} (menggantikan ${enteredTests})`,
        },
        contextReason: {
          en: `${enteredTests} is not on the accepted test list for this track. Check the official language table and book an accepted exam.`,
          id: `${enteredTests} tidak termasuk dalam daftar tes bahasa yang diterima untuk jalur ini. Periksa tabel resmi dan jadwalkan tes yang sesuai.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "TEST_EXPIRED": {
      const prettyTest = formatTestDisplayName(String(u.test ?? "language test"));
      const testDate = String(u.testDate ?? "");
      const earliest = String(u.earliest ?? u.floor ?? "");
      return {
        contextTitle: {
          en: testDate
            ? `Retake ${prettyTest} to replace your expired certificate (dated ${testDate})`
            : `Retake ${prettyTest} within the active validity window`,
          id: testDate
            ? `Ambil ulang tes ${prettyTest} untuk mengganti sertifikat yang kedaluwarsa (${testDate})`
            : `Ambil ulang tes ${prettyTest} agar masuk dalam rentang masa berlaku aktif`,
        },
        contextReason: {
          en: earliest
            ? `Certificates must be dated on or after ${earliest}. Book a new exam session so your certificate stays valid through submission.`
            : `Your language certificate is older than the validity window allowed for this application cycle.`,
          id: earliest
            ? `Sertifikat harus bertanggal pada atau setelah ${earliest}. Jadwalkan sesi ujian baru agar sertifikat berlaku saat pendaftaran.`
            : `Sertifikat bahasa kamu sudah melewati batas masa berlaku untuk siklus pendaftaran ini.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "DOCUMENTS_PARTIAL":
    case "DOCUMENTS_MISSING": {
      const rawMissing = Array.isArray(u.missingItems) ? u.missingItems.map(String) : [];
      const readyCount = Number(u.readyCount ?? 0);
      const totalCount = Number(u.totalCount ?? rawMissing.length);
      if (rawMissing.length > 0) {
        const missingId = rawMissing.map(translateDocItemId);
        return {
          contextTitle: {
            en: `Prepare missing required documents: ${rawMissing.join(", ")}`,
            id: `Siapkan dokumen wajib yang belum tersedia: ${missingId.join(", ")}`,
          },
          contextReason: {
            en: `${readyCount} of ${totalCount} required documents are marked ready in Check. Request, draft, and scan the remaining ${rawMissing.length} item${rawMissing.length === 1 ? "" : "s"} before submission.`,
            id: `${readyCount} dari ${totalCount} dokumen wajib sudah ditandai siap di tab Cek. Urus, susun draf, dan pindai ${rawMissing.length} dokumen yang tersisa sebelum pendaftaran.`,
          },
          suggestedHorizon: "month",
        };
      }
      return {
        contextTitle: {
          en: fallbackLabel,
          id: translateDocItemId(fallbackLabel),
        },
        contextReason: {
          en: `Complete and scan all required application documents in clear PDF format.`,
          id: `Lengkapi dan pindai seluruh dokumen wajib dalam format PDF yang jelas.`,
        },
        suggestedHorizon: "month",
      };
    }

    case "HOURS_BELOW_MIN": {
      const totalHours = Number(u.totalHours ?? 0);
      const shortfallHours = Number(u.shortfallHours ?? 0);
      const minHours = Number(u.minHours ?? 0);
      return {
        contextTitle: {
          en:
            totalHours === 0
              ? `Accumulate and document ${minHours.toLocaleString("en-US")} hours of post-graduation work experience`
              : `Close the ${shortfallHours.toLocaleString("en-US")}-hour work experience gap (currently ${totalHours.toLocaleString("en-US")} of ${minHours.toLocaleString("en-US")} hours)`,
          id:
            totalHours === 0
              ? `Kumpulkan dan dokumentasikan ${minHours.toLocaleString("id-ID")} jam pengalaman kerja pascakelulusan`
              : `Penuhi kekurangan ${shortfallHours.toLocaleString("id-ID")} jam pengalaman kerja (saat ini ${totalHours.toLocaleString("id-ID")} dari ${minHours.toLocaleString("id-ID")} jam)`,
        },
        contextReason: {
          en: `Audit all full-time, part-time, voluntary, and paid internship periods completed after your degree date so every countable hour is logged.`,
          id: `Periksa kembali seluruh riwayat kerja penuh waktu, paruh waktu, sukarela, dan magang setelah lulus agar semua jam kerja yang sah tercatat.`,
        },
        suggestedHorizon: "month",
      };
    }

    case "SPAN_BELOW_MIN": {
      const spanMonths = String(u.spanMonths ?? "0");
      const minSpanMonths = String(u.minSpanMonths ?? "24");
      return {
        contextTitle: {
          en: `Extend documented work experience span from ${spanMonths} to at least ${minSpanMonths} months`,
          id: `Lengkapi rentang pengalaman kerja dari ${spanMonths} menjadi minimal ${minSpanMonths} bulan`,
        },
        contextReason: {
          en: `Your total hours meet the requirement, but the calendar span (${spanMonths} months) is shorter than the ${minSpanMonths}-month minimum.`,
          id: `Total jam kerja sudah mencukupi, namun rentang kalendernya (${spanMonths} bulan) masih kurang dari minimal ${minSpanMonths} bulan.`,
        },
        suggestedHorizon: "month",
      };
    }

    case "YEARS_BELOW_MIN": {
      const years = String(u.years ?? "0");
      const minYears = String(u.minYears ?? "2");
      return {
        contextTitle: {
          en: `Verify or build post-graduation work experience (currently ${years} of ${minYears} required years)`,
          id: `Periksa atau tambah riwayat pengalaman kerja (saat ini ${years} dari minimal ${minYears} tahun)`,
        },
        contextReason: {
          en: `This track requires at least ${minYears} years of work experience. Gather employment verification letters or check if another track applies.`,
          id: `Jalur ini mensyaratkan minimal ${minYears} tahun pengalaman kerja. Siapkan surat referensi kerja atau periksa jalur lain yang sesuai.`,
        },
        suggestedHorizon: "month",
      };
    }

    case "YEARS_ABOVE_MAX": {
      const years = String(u.years ?? "");
      const maxYears = String(u.maxYears ?? "");
      return {
        contextTitle: {
          en: `Check graduation recency exceptions (${years} years since degree vs ${maxYears}-year cap)`,
          id: `Periksa ketentuan batas tahun kelulusan (${years} tahun sejak lulus vs batas ${maxYears} tahun)`,
        },
        contextReason: {
          en: `Review the official handbook for career-break exemptions or consider switching to a scholarship without a degree recency limit.`,
          id: `Tinjau buku panduan resmi terkait pengecualian jeda karier atau pertimbangkan beasiswa tanpa batas tahun kelulusan.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "DEGREE_AFTER_CUTOFF": {
      const date = String(u.date ?? "");
      const cutoffDate = String(u.cutoffDate ?? verdict.referenceDate ?? "");
      return {
        contextTitle: {
          en: `Confirm degree completion cutoff (${date} vs required cutoff ${cutoffDate})`,
          id: `Pastikan batas tanggal kelulusan gelar (${date} vs batas resmi ${cutoffDate})`,
        },
        contextReason: {
          en: `Your graduation date is after this cycle's cutoff. Check if a provisional graduation letter (SKL) is accepted or target the next intake.`,
          id: `Tanggal kelulusanmu melewati batas siklus ini. Pastikan apakah Surat Keterangan Lulus (SKL) diterima atau targetkan siklus berikutnya.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "GPA_BELOW_MIN": {
      const gpaValue = String(u.gpaValue ?? "");
      const gpaScale = String(u.gpaScale ?? "4.0");
      const minGpa = String(u.minGpa ?? "");
      return {
        contextTitle: {
          en: `Review track options for your GPA (${gpaValue}/${gpaScale} vs ${minGpa} minimum)`,
          id: `Tinjau opsi jalur pendaftaran untuk IPK kamu (${gpaValue}/${gpaScale} vs batas minimal ${minGpa})`,
        },
        contextReason: {
          en: `Your entered GPA (${gpaValue}) is below the ${minGpa} threshold for this track. Check if an affirmation track or alternative category has a different GPA requirement.`,
          id: `IPK yang kamu masukkan (${gpaValue}) berada di bawah batas minimal ${minGpa} untuk jalur ini. Periksa apakah jalur afirmasi atau kategori lain memiliki syarat IPK berbeda.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "AGE_ABOVE_MAX": {
      const age = String(u.age ?? "");
      const maxAge = String(u.maxAge ?? "");
      return {
        contextTitle: {
          en: `Check age limit exemptions or alternative tracks (age ${age} vs ${maxAge} limit)`,
          id: `Periksa ketentuan batas usia atau jalur alternatif (usia ${age} tahun vs batas ${maxAge} tahun)`,
        },
        contextReason: {
          en: `At age ${age} on the reference date, you exceed the ${maxAge} limit for this track. Check civil-servant, lecturer, or affirmation tracks with higher age caps.`,
          id: `Pada tanggal acuan, usia kamu (${age} tahun) melewati batas ${maxAge} tahun di jalur ini. Periksa jalur PNS/ASN, dosen, atau afirmasi dengan batas usia lebih tinggi.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "BORN_BEFORE_CUTOFF": {
      const birthDate = String(u.birthDate ?? "");
      const cutoffDate = String(u.cutoffDate ?? verdict.referenceDate ?? "");
      return {
        contextTitle: {
          en: `Verify date-of-birth cutoff requirement (born ${birthDate} vs ${cutoffDate} cutoff)`,
          id: `Periksa syarat batas tanggal lahir (lahir ${birthDate} vs batas ${cutoffDate})`,
        },
        contextReason: {
          en: `This programme requires applicants to be born on or after ${cutoffDate}. Confirm on the official portal before drafting application essays.`,
          id: `Program ini mensyaratkan pelamar lahir pada atau setelah ${cutoffDate}. Pastikan kembali di portal resmi sebelum menyusun berkas esai.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "VALUE_NOT_ALLOWED": {
      const value = String(u.value ?? "");
      const allowed = String(u.allowed ?? "");
      return {
        contextTitle: {
          en: `Verify requirement match on the official handbook (entered: ${value}; required: ${allowed})`,
          id: `Periksa kesesuaian syarat dasar di panduan resmi (diisi: ${value}; dibutuhkan: ${allowed})`,
        },
        contextReason: {
          en: `Your entered status (${value}) does not match the accepted values (${allowed}). Check the official guidelines for degree equivalency or residence rules.`,
          id: `Data yang kamu masukkan (${value}) belum sesuai dengan kriteria (${allowed}). Periksa panduan resmi terkait aturan penyetaraan gelar atau domisili.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "EXCLUSION_TRIGGERED": {
      return {
        contextTitle: {
          en: `Review exclusion clause on the official ${scheme.shortName} guideline`,
          id: `Periksa ketentuan pengecualian pada panduan resmi ${scheme.shortName}`,
        },
        contextReason: {
          en: `You indicated that an exclusion condition applies to you. Check the official rules to confirm whether a cooling-off period or exception applies.`,
          id: `Kamu menandai bahwa salah satu kondisi pengecualian berlaku padamu. Tinjau aturan resmi untuk memastikan apakah ada masa tunggu atau pengecualian.`,
        },
        suggestedHorizon: "week",
      };
    }

    case "COMMITMENT_DECLINED": {
      const minYears = u.minYears ? ` (${String(u.minYears)} years)` : "";
      const minYearsId = u.minYears ? ` (${String(u.minYears)} tahun)` : "";
      return {
        contextTitle: {
          en: `Review post-study return commitment terms${minYears} before final submission`,
          id: `Tinjau ketentuan komitmen kembali pascastudi${minYearsId} sebelum pengiriman berkas`,
        },
        contextReason: {
          en: `This scholarship requires a signed post-study return commitment. Review the contract obligation carefully before submitting your application.`,
          id: `Beasiswa ini mewajibkan penandatanganan komitmen kembali ke tanah air pascastudi. Pelajari ketentuan kontraknya dengan saksama sebelum mendaftar.`,
        },
        suggestedHorizon: "deadline",
      };
    }

    default: {
      const horizon: PackingHorizon =
        rule.area === "documents" || rule.area === "experience"
          ? "month"
          : rule.area === "commitments"
            ? "deadline"
            : "week";
      return {
        contextTitle: {
          en: fallbackLabel,
          id: translateDocItemId(fallbackLabel),
        },
        contextReason: {
          en: rule.statement,
          id: translateDocItemId(rule.statement),
        },
        suggestedHorizon: horizon,
      };
    }
  }
}

/**
 * Deterministic Planner (spec §0.2 C7 & §0.15 step 4).
 * Lists one action per `not_met`, `partly`, or fixable `unknown` verdict.
 * `met` and `not_applicable` NEVER produce an action.
 * Never invents lead times: `leadTimeDays` stays `null` unless sourced in rule data with a `sourceId`.
 */
export function buildPackingList(
  check: CheckResult,
  scheme: Scheme,
  rules: readonly Rule[],
  dossier: Dossier,
): PackingListResult {
  const rulesById = new Map<string, Rule>(rules.map((r) => [r.id, r]));
  const items: PackingItem[] = [];

  for (const verdict of check.verdicts) {
    if (verdict.status === "met" || verdict.status === "not_applicable") {
      continue;
    }

    const rule = rulesById.get(verdict.ruleId);
    if (!rule) continue;

    const estimates = dossier.actionEstimates ?? {};

    // Case 1: Unknown caused by "I do not know", missing input, or ambiguous/invalid input.
    if (isUnknownInputCause(verdict)) {
      const actionId = `find-out-${verdict.ruleId}`;
      const fieldNames =
        verdict.inputsNeeded && verdict.inputsNeeded.length > 0
          ? Array.from(new Set(verdict.inputsNeeded.map(humanizeInputField))).join(", ")
          : "required detail";
      const userEstimate =
        typeof estimates[actionId] === "number" && estimates[actionId] >= 0
          ? estimates[actionId]
          : null;

      items.push({
        actionId,
        ruleId: verdict.ruleId,
        schemeId: check.schemeId,
        area: verdict.area,
        kind: "find_out",
        verdictStatus: "unknown",
        label: `Find out: ${fieldNames}`,
        contextTitle: {
          en: `Verify and confirm: ${fieldNames}`,
          id: `Pastikan dan konfirmasi data: ${translateDocItemId(fieldNames)}`,
        },
        contextReason: {
          en: `You marked this requirement as unsure. Confirm the exact detail before finalizing your application.`,
          id: `Kamu menandai syarat ini sebagai belum yakin. Pastikan detailnya sebelum menyelesaikan pendaftaran.`,
        },
        suggestedHorizon: "week",
        changesVerdictTo: "met",
        leadTimeDays: null,
        leadTimeSourceId: null,
        leadTimeLabel: "Lead time not verified",
        userEstimateDays: userEstimate,
        dependsOn: [],
        linkTarget: "declaration",
        declarationField: verdict.inputsNeeded?.[0],
        officialUrl: verdict.source.url ?? scheme.officialUrl,
        checkedOn: check.evaluatedOn,
      });
      continue;
    }

    // Case 2: Unknown caused by manual review, unencoded criterion, or unsupported scale.
    if (verdict.status === "unknown") {
      if (verdict.reasonCode === "DEPENDS_ON_SCORE") {
        // The validity or band rule cannot be judged until a test score qualifies. It is listed as a
        // prepare/verify item (own action id, never the score rule's), so the student sees that this
        // rule is still open and what it says; the score rule's own action raises the score.
        const prepareId = `prepare-${verdict.ruleId}`;
        const prepareEstimate =
          typeof estimates[prepareId] === "number" && estimates[prepareId] >= 0
            ? estimates[prepareId]
            : null;
        items.push({
          actionId: prepareId,
          ruleId: verdict.ruleId,
          schemeId: check.schemeId,
          area: verdict.area,
          kind: "verify_official",
          verdictStatus: "unknown",
          label: `Prepare and verify once your score qualifies: ${rule.statement}`,
          contextTitle: {
            en: `Prepare and verify once your score qualifies: ${rule.statement}`,
            id: `Siapkan dan verifikasi setelah skor tesmu memenuhi syarat: ${rule.statement}`,
          },
          contextReason: {
            en: `This rule can only be judged after a qualifying test score; raise the score first, then confirm it on the official ${scheme.shortName} page.`,
            id: `Syarat ini baru bisa dinilai setelah skor tes memenuhi; naikkan skor dulu, lalu pastikan di halaman resmi ${scheme.shortName}.`,
          },
          suggestedHorizon: "deadline",
          changesVerdictTo: rule.gapAction?.changesVerdictTo ?? "met",
          leadTimeDays: null,
          leadTimeSourceId: null,
          leadTimeLabel: "Lead time not verified",
          userEstimateDays: prepareEstimate,
          dependsOn: rule.gapAction?.dependsOn ?? [],
          linkTarget: "official",
          officialUrl: verdict.source.url ?? scheme.officialUrl,
          checkedOn: check.evaluatedOn,
        });
        continue;
      }
      const actionId = rule.gapAction?.id ?? `verify-${verdict.ruleId}`;
      const label =
        verdict.reasonCode === "NOT_ENCODED_FOR_CRITERION"
          ? `Check official page for ${scheme.shortName} (${verdict.area.replace("_", " ")})`
          : verdict.reasonCode === "SCALE_UNSUPPORTED"
            ? "Check provider GPA conversion guidance on the official page"
            : rule.params.type === "manual_check"
              ? rule.params.prompt
              : rule.gapAction?.label ?? `Check official requirement for ${scheme.shortName}`;
      const contextTitle: PackingLocalizedText =
        verdict.reasonCode === "NOT_ENCODED_FOR_CRITERION"
          ? {
              en: label,
              id: `Periksa halaman resmi ${scheme.shortName} untuk syarat ${verdict.area.replace("_", " ")}`,
            }
          : verdict.reasonCode === "SCALE_UNSUPPORTED"
            ? {
                en: label,
                id: `Periksa tabel konversi skala IPK pada panduan resmi ${scheme.shortName}`,
              }
            : {
                en: label,
                id: translateDocItemId(label),
              };
      const contextReason: PackingLocalizedText = {
        en: `Requires manual verification on the official ${scheme.shortName} portal before submission.`,
        id: `Memerlukan pemeriksaan manual langsung pada portal resmi ${scheme.shortName} sebelum mengirim pendaftaran.`,
      };
      const userEstimate =
        typeof estimates[actionId] === "number" && estimates[actionId] >= 0
          ? estimates[actionId]
          : null;

      items.push({
        actionId,
        ruleId: verdict.ruleId,
        schemeId: check.schemeId,
        area: verdict.area,
        kind: "verify_official",
        verdictStatus: "unknown",
        label,
        contextTitle,
        contextReason,
        suggestedHorizon: "deadline",
        changesVerdictTo: rule.gapAction?.changesVerdictTo ?? "met",
        leadTimeDays: null,
        leadTimeSourceId: null,
        leadTimeLabel: "Lead time not verified",
        userEstimateDays: userEstimate,
        dependsOn: rule.gapAction?.dependsOn ?? [],
        linkTarget: "official",
        officialUrl: verdict.source.url ?? scheme.officialUrl,
        checkedOn: check.evaluatedOn,
      });
      continue;
    }

    // Case 3: `not_met` or `partly` -> use rule.gapAction (leadTimeDays ONLY when sourced).
    const ga = rule.gapAction;
    if (!ga) continue;

    const sourcedLeadTime =
      typeof ga.leadTimeDays === "number" && rule.sourceId ? ga.leadTimeDays : null;
    const userEstimate =
      typeof estimates[ga.id] === "number" && estimates[ga.id] >= 0
        ? estimates[ga.id]
        : null;
    const contextual = deriveContextualGapGuidance(verdict, rule, scheme, dossier);

    items.push({
      actionId: ga.id,
      ruleId: verdict.ruleId,
      schemeId: check.schemeId,
      area: verdict.area,
      kind: "gap_action",
      verdictStatus: verdict.status,
      label: ga.label,
      contextTitle: contextual.contextTitle,
      contextReason: contextual.contextReason,
      suggestedHorizon: contextual.suggestedHorizon,
      changesVerdictTo: ga.changesVerdictTo,
      leadTimeDays: sourcedLeadTime,
      leadTimeSourceId: sourcedLeadTime !== null ? rule.sourceId : null,
      leadTimeLabel: formatLeadTimeLabel(sourcedLeadTime),
      userEstimateDays: userEstimate,
      dependsOn: ga.dependsOn ?? [],
      linkTarget: "official",
      officialUrl: verdict.source.url ?? scheme.officialUrl,
      checkedOn: check.evaluatedOn,
    });
  }

  return {
    schemeId: check.schemeId,
    checkedOn: check.evaluatedOn,
    items,
  };
}
