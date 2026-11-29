import {
  enforceRateLimit,
  requireUserSession,
  verifySameOrigin,
} from "@/frontend/lib/api-security";
import { countWords } from "@/lib/agents/cv-extract";
import {
  extractDocumentLocally,
  scrubPii,
} from "@/lib/agents/cv-local-extractor";
import {
  getDocumentRubric,
  type DocumentCriterionRubric,
  type DocumentRubric,
} from "@/lib/agents/document-rubrics";
import {
  evaluateCriterionDeterministic,
  rubricKeywordTokenSet,
  type CriterionStatus,
} from "@/lib/agents/document-evaluate";
import {
  runDocumentGates,
  type GateReport,
  type GateSeverity,
} from "@/lib/agents/document-gates";
import { judgeDocument, mergeStatus } from "@/lib/agents/document-judge";
import { tokenize, type DocToken } from "@/lib/agents/document-text";
import { sanitizeEligibilityClaims } from "@/lib/agents/reducer";

export const maxDuration = 60;

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_JSON_BODY_BYTES = 6_200_000;
/** Review text is cut here before scrubbing and analysis (bounds CPU and prompt size). */
const MAX_REVIEW_CHARS = 60_000;
const MIN_REVIEW_WORDS = 15;

const ALLOWED_EXTENSIONS = new Set([".pdf", ".docx", ".txt", ".md"]);

export type { CriterionStatus };

export interface ReviewedCriterion {
  readonly id: string;
  readonly label: string;
  readonly status: CriterionStatus;
  readonly note: string;
  readonly evidenceQuote?: string | null;
  readonly quoteVerified?: boolean;
  /** True when a deterministic gate (not a missing topic) forced this verdict. */
  readonly suspicious?: boolean;
}

export interface ReviewedGate {
  readonly id: string;
  readonly severity: GateSeverity;
  readonly reason: string;
  readonly evidence?: string;
}

export interface DocumentReviewApiResponse {
  readonly ok: true;
  readonly mode: "live" | "deterministic";
  readonly schemeId: string;
  readonly docKey: string;
  readonly docLabel: string;
  readonly fileName: string | null;
  readonly scrubbed: boolean;
  readonly scrubbedPiiCount: number;
  readonly wordCount: number;
  readonly paragraphCount: number;
  readonly expectedRange: readonly [number, number];
  readonly criteria: readonly ReviewedCriterion[];
  /** Failed deterministic gates with a user-facing reason; "ready" is impossible while any hard or soft gate fails. */
  readonly gates: readonly ReviewedGate[];
  readonly strengths: readonly string[];
  readonly revisions: readonly string[];
  readonly summary: string;
  readonly suggestedStatus: "in_progress" | "ready";
  readonly reviewedAt: string;
  readonly disclosure: string;
}

function noStoreJson(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function normalizeLang(raw: unknown): "en" | "id" {
  return raw === "id" ? "id" : "en";
}

function getFileExtension(fileName: string): string {
  const trimmed = fileName.trim().toLowerCase();
  const dot = trimmed.lastIndexOf(".");
  return dot === -1 ? "" : trimmed.slice(dot);
}

/**
 * Strips fake percent scores, eligibility guarantees, and em dashes from any
 * AI or heuristic output string before returning it to the client.
 */
function cleanHonestText(raw: string, lang: "en" | "id"): string {
  const withoutEmDash = raw
    .replace(/\u2014/g, ", ")
    .replace(/\u2013/g, " to ")
    .replace(/\b\d{1,3}\s*%/g, (m) => m.replace("%", lang === "id" ? " persen" : " percent"))
    .replace(/%/g, lang === "id" ? " persen" : " percent")
    .replace(/\b(?:guaranteed|accepted|rejected)\b/gi, lang === "id" ? "sesuai kriteria" : "aligned with criteria")
    .replace(/\beligible\b/gi, lang === "id" ? "memenuhi syarat tertulis" : "aligned with published criteria")
    .replace(/\s+/g, " ")
    .trim();

  const checked = sanitizeEligibilityClaims(withoutEmDash);
  return checked.text.replace(/\u2014/g, ", ").replace(/%/g, "").trim();
}

function countParagraphs(text: string): number {
  const blocks = text
    .split(/\n\s*\n+/)
    .map((b) => b.trim())
    .filter((b) => countWords(b) >= 4);
  if (blocks.length > 0) return blocks.length;
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => countWords(l) >= 4);
  return Math.max(1, lines.length);
}

function hasConcreteMetricsOrNumbers(text: string): boolean {
  return /\b(?:\d{1,4}(?:[.,]\d{1,2})?\s*(?:years?|months?|weeks?|hours?|days?|students?|residents?|farmers?|clinics?|districts?|schools?|stations?|wells?|tenders?|papers?|packs?|credits?|sks|tahun|bulan|minggu|jam|hari|siswa|warga|petani|kecamatan|kabupaten|sekolah|stasiun|sumur)|[23]\.\d{1,2}\s*\/\s*4\.0|20[12]\d)\b/i.test(
    text,
  );
}

function evaluateSingleCriterion(
  criterion: DocumentCriterionRubric,
  tokens: readonly DocToken[],
  rubricKeywordTokens: ReadonlySet<number>,
  lowerText: string,
  gates: GateReport,
  lang: "en" | "id",
): ReviewedCriterion {
  const det = evaluateCriterionDeterministic({ criterion, tokens, gates, rubricKeywordTokens });
  let status: CriterionStatus = det.status;

  // Honesty check for CV rubrics: honors without any referee section cannot be marked fully "met"
  if (
    criterion.id === "cv_honors_referees" &&
    status === "met" &&
    !/\b(?:referees?|references?|rekomendasi|supervisor|advisor|prof|dr)\b/i.test(lowerText)
  ) {
    status = "partly";
  }

  const label = criterion.label[lang];
  const sampleTerms = (det.windowKeywords.length > 0 ? det.windowKeywords : det.matchedKeywords).slice(0, 3).join(", ");

  let note: string;
  if (det.suspicious) {
    const hard = gates.gates.find((g) => !g.passed && g.severity === "hard");
    note = hard ? hard.reason[lang] : "";
  } else if (status === "met") {
    note =
      lang === "id"
        ? `Draft sudah menyinggung aspek ini (${sampleTerms}) dengan konteks spesifik yang relevan.`
        : `Draft addresses this area (${sampleTerms}) with concrete, relevant context.`;
  } else if (status === "partly") {
    if (gates.tooShort) {
      note =
        lang === "id"
          ? `Topik muncul (${sampleTerms}), tetapi draf terlalu singkat untuk dinilai terpenuhi. ${criterion.guidance.id}`
          : `Topic appears (${sampleTerms}), but the draft is too short to credit as met. ${criterion.guidance.en}`;
    } else if (criterion.requiresSpecifics && !det.hasSpecifics) {
      note =
        lang === "id"
          ? `Topik sudah muncul (${sampleTerms}), namun perlu angka dampak, durasi, atau bukti proyek terukur.`
          : `Topic appears (${sampleTerms}), but add concrete numbers, dates, or measurable project outcomes.`;
    } else {
      note =
        lang === "id"
          ? `Baru disinggung singkat (${sampleTerms}). ${criterion.guidance.id}`
          : `Mentioned briefly (${sampleTerms}). ${criterion.guidance.en}`;
    }
  } else {
    note =
      lang === "id"
        ? `Belum ditemukan bukti jelas di draf. ${criterion.guidance.id}`
        : `Not yet clearly evidenced in the draft. ${criterion.guidance.en}`;
  }

  return {
    id: criterion.id,
    label,
    status,
    note: cleanHonestText(note, lang),
    ...(det.suspicious ? { suspicious: true } : {}),
  };
}

function evaluateDeterministicRubric(params: {
  text: string;
  rubric: DocumentRubric;
  wordCount: number;
  paragraphCount: number;
  lang: "en" | "id";
  gates: GateReport;
}): {
  criteria: ReviewedCriterion[];
  strengths: string[];
  revisions: string[];
  summary: string;
} {
  const { text, rubric, wordCount, paragraphCount, lang, gates } = params;
  const lowerText = text.toLowerCase();
  const hasSpecifics = hasConcreteMetricsOrNumbers(text);
  const tokens = tokenize(text);

  const rubricKeywordTokens = rubricKeywordTokenSet(tokens, rubric.criteria);
  const criteria = rubric.criteria.map((c) =>
    evaluateSingleCriterion(c, tokens, rubricKeywordTokens, lowerText, gates, lang),
  );

  const metItems = criteria.filter((c) => c.status === "met");
  const partlyItems = criteria.filter((c) => c.status === "partly");
  const missingItems = criteria.filter((c) => c.status === "missing");

  const strengths: string[] = [];
  if (metItems.length > 0) {
    const names = metItems
      .slice(0, 2)
      .map((c) => c.label)
      .join(lang === "id" ? " dan " : " and ");
    strengths.push(
      lang === "id"
        ? `Draf sudah menyentuh kriteria utama ${rubric.schemeName}: ${names}.`
        : `Draft already covers key ${rubric.schemeName} criteria: ${names}.`,
    );
  }
  if (hasSpecifics) {
    strengths.push(
      lang === "id"
        ? "Menggunakan angka, tahun, atau skala proyek spesifik yang membantu klaim terasa nyata."
        : "Includes concrete figures, years, or project scope that ground your claims.",
    );
  }
  if (paragraphCount >= 3) {
    strengths.push(
      lang === "id"
        ? `Struktur terbagi dalam ${paragraphCount} paragraf sehingga alur baca mudah diikuti penilai.`
        : `Organized into ${paragraphCount} distinct paragraphs, making the progression easy to scan.`,
    );
  }
  if (wordCount >= rubric.minWords && wordCount <= rubric.maxWords) {
    strengths.push(
      lang === "id"
        ? `Panjang draf (${wordCount} kata) berada di rentang ideal ${rubric.minWords} hingga ${rubric.maxWords} kata.`
        : `Draft length (${wordCount} words) sits within the typical ${rubric.minWords} to ${rubric.maxWords} word window.`,
    );
  }
  if (strengths.length === 0) {
    strengths.push(
      lang === "id"
        ? `Draf awal (${wordCount} kata) sudah memberi fondasi awal yang bisa diperluas mengikuti rubrik ${rubric.schemeName}.`
        : `Initial draft (${wordCount} words) provides a starting outline you can expand against the ${rubric.schemeName} rubric.`,
    );
  }

  const revisions: string[] = [];
  if (wordCount < rubric.minWords) {
    revisions.push(
      lang === "id"
        ? `Perluas draf dari ${wordCount} kata menuju rentang tipikal ${rubric.minWords} hingga ${rubric.maxWords} kata dengan contoh proyek dan rencana spesifik.`
        : `Expand the draft from ${wordCount} words toward the typical ${rubric.minWords} to ${rubric.maxWords} word range using concrete examples and plans.`,
    );
  } else if (wordCount > rubric.maxWords) {
    revisions.push(
      lang === "id"
        ? `Padatkan draf dari ${wordCount} kata agar masuk rentang ${rubric.minWords} hingga ${rubric.maxWords} kata dengan menghapus kalimat berulang.`
        : `Trim the draft from ${wordCount} words into the ${rubric.minWords} to ${rubric.maxWords} word window by cutting repetitive background.`,
    );
  }

  for (const item of missingItems.slice(0, 2)) {
    const spec = rubric.criteria.find((c) => c.id === item.id);
    revisions.push(
      lang === "id"
        ? `Tambahkan bagian khusus untuk "${item.label}": ${spec?.guidance.id ?? item.note}`
        : `Add a dedicated paragraph for "${item.label}": ${spec?.guidance.en ?? item.note}`,
    );
  }

  for (const item of partlyItems.slice(0, 2)) {
    if (revisions.length >= 4) break;
    const spec = rubric.criteria.find((c) => c.id === item.id);
    revisions.push(
      lang === "id"
        ? `Perkuat "${item.label}": ${spec?.guidance.id ?? item.note}`
        : `Strengthen "${item.label}": ${spec?.guidance.en ?? item.note}`,
    );
  }

  if (!hasSpecifics && revisions.length < 4) {
    revisions.push(
      lang === "id"
        ? "Tambahkan minimal dua bukti terukur (misal jumlah peserta, durasi bulan/tahun, skala proyek, atau judul mata kuliah tujuan)."
        : "Add at least two concrete specifics (such as team size, duration in months or years, measurable outputs, or exact course modules).",
    );
  }

  if (paragraphCount < 2 && revisions.length < 4) {
    revisions.push(
      lang === "id"
        ? "Pisahkan teks menjadi 3 hingga 4 paragraf tematik (latar belakang, kecocokan kampus, rencana pascastudi) agar mudah dipindai."
        : "Break the text into 3 to 4 focused paragraphs (background, programme fit, post-study impact) for cleaner readability.",
    );
  }

  if (revisions.length === 0) {
    revisions.push(
      lang === "id"
        ? "Lakukan baca ulang terakhir bersama mentor atau pemberi rekomendasi untuk memastikan nama kampus dan tahun siklus sudah mutakhir."
        : "Run a final proofread with a mentor or referee to double-check exact university names, course codes, and cycle dates.",
    );
  }

  const summary =
    lang === "id"
      ? `${metItems.length} dari ${criteria.length} kriteria rubrik ${rubric.schemeName} sudah terpenuhi pada draf ${wordCount} kata ini; ${missingItems.length > 0 ? "lengkapi kriteria yang belum muncul sebelum pengiriman." : "fokuskan revisi pada kedalaman bukti dan rentang kata."}`
      : `${metItems.length} of ${criteria.length} ${rubric.schemeName} rubric criteria are met in this ${wordCount}-word draft; ${missingItems.length > 0 ? "fill the missing criteria before submission." : "focus revisions on concrete depth and word range."}`;

  return {
    criteria,
    strengths: strengths.slice(0, 3).map((s) => cleanHonestText(s, lang)),
    revisions: revisions.slice(0, 4).map((r) => cleanHonestText(r, lang)),
    summary: cleanHonestText(summary, lang),
  };
}

type Evaluation = {
  criteria: ReviewedCriterion[];
  strengths: string[];
  revisions: string[];
  summary: string;
};

/**
 * LLM judge layer: runs only when every hard gate passed and no injection text was found.
 * The final status is the LOWER of the deterministic and judge verdicts, so the model can only
 * downgrade a criterion, never lift it. Verdicts without a verbatim evidence quote are rejected.
 */
async function tryJudgeReview(params: {
  scrubbedText: string;
  rubric: DocumentRubric;
  docLabel: string;
  wordCount: number;
  paragraphCount: number;
  lang: "en" | "id";
  gates: GateReport;
  fallback: Evaluation;
}): Promise<Evaluation | null> {
  const { gates, fallback, rubric, lang } = params;
  if (gates.hardFail || gates.injection) return null;

  const judged = await judgeDocument({
    text: params.scrubbedText,
    rubric,
    docLabel: params.docLabel,
    wordCount: params.wordCount,
    paragraphCount: params.paragraphCount,
    lang,
    clean: (t) => cleanHonestText(t, lang),
  });
  if (!judged) return null;

  const criteria: ReviewedCriterion[] = rubric.criteria.map((c, idx) => {
    const det = fallback.criteria[idx];
    const verdict = judged.verdicts.get(c.id);
    if (!verdict) return det;
    const status = mergeStatus(det.status, verdict, process.env.OVERSEAS_DOC_JUDGE_RAISE === "on");
    const judgeLowered = status !== det.status;
    const judgeAgrees = verdict.status === status && !verdict.rejected;
    const note = judgeLowered || judgeAgrees ? verdict.note || det.note : det.note;
    return {
      id: c.id,
      label: det.label,
      status,
      note: verdict.rejected
        ? cleanHonestText(
            lang === "id"
              ? "Penilai AI tidak menemukan kutipan bukti yang cocok persis di draf, sehingga kriteria ini belum dihitung."
              : "The AI judge could not back this criterion with a quote that appears word for word in the draft, so it is not counted.",
            lang,
          )
        : note,
      ...(verdict.evidenceQuote && status !== "missing" ? { evidenceQuote: verdict.evidenceQuote } : {}),
      quoteVerified: verdict.quoteVerified,
    };
  });

  return {
    criteria,
    strengths: judged.strengths.length > 0 ? [...judged.strengths] : fallback.strengths,
    revisions: judged.revisions.length > 0 ? [...judged.revisions] : fallback.revisions,
    summary: judged.summary ?? fallback.summary,
  };
}

function viewGates(gates: GateReport, lang: "en" | "id"): ReviewedGate[] {
  return gates.gates
    .filter((g) => !g.passed)
    .map((g) => ({
      id: g.id,
      severity: g.severity,
      reason: cleanHonestText(g.reason[lang], lang),
      ...(g.evidence ? { evidence: g.evidence } : {}),
    }));
}

/** Gate reasons lead the revision list; a hard gate failure removes praise and states why. */
function applyGateNotes(evaluation: Evaluation, gates: GateReport, lang: "en" | "id"): Evaluation {
  const failed = gates.gates.filter((g) => !g.passed && g.severity !== "info");
  const info = gates.gates.filter((g) => !g.passed && g.severity === "info");
  if (failed.length === 0 && info.length === 0) return evaluation;

  const reasons = [...failed, ...info].map((g) => cleanHonestText(g.reason[lang], lang));
  const revisions = [...reasons, ...evaluation.revisions.filter((r) => !reasons.includes(r))].slice(0, 5);
  if (!gates.hardFail) return { ...evaluation, revisions };

  return {
    criteria: evaluation.criteria,
    strengths: [
      cleanHonestText(
        lang === "id"
          ? "Belum ada kekuatan yang bisa dinilai: teks belum terbaca sebagai tulisan yang utuh."
          : "No strengths can be assessed yet: the text does not read as a complete piece of writing.",
        lang,
      ),
    ],
    revisions,
    summary: cleanHonestText(
      lang === "id"
        ? "Draf tidak lolos pemeriksaan dasar sehingga tidak ada kriteria yang dihitung terpenuhi. Tulis ulang sebagai kalimat dan paragraf utuh berisi pengalamanmu."
        : "The draft did not pass the basic checks, so no criterion is counted as met. Rewrite it as full sentences and paragraphs about your own experience.",
      lang,
    ),
  };
}

export async function POST(request: Request): Promise<Response> {
  const csrfErr = verifySameOrigin(request);
  if (csrfErr) return csrfErr;

  const auth = await requireUserSession(request);
  if (!auth.ok) return auth.response;

  const rateErr = enforceRateLimit(request, "api-doc-review", 25, 60_000);
  if (rateErr) return rateErr;

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  let schemeId = "generic";
  let docKey = "study_research_plan";
  let docLabel = "";
  let lang: "en" | "id" = "en";
  let fileName: string | null = null;
  let mimeType = "";
  let fileBase64 = "";
  let rawTextInput = "";

  if (contentType.includes("multipart/form-data")) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return noStoreJson(
        {
          ok: false,
          error: "INVALID_FORM_DATA",
          message: "Could not read multipart upload. Please try uploading again or paste your draft.",
        },
        400,
      );
    }

    schemeId = String(form.get("schemeId") ?? "generic").trim() || "generic";
    docKey = String(form.get("docKey") ?? "study_research_plan").trim() || "study_research_plan";
    docLabel = String(form.get("docLabel") ?? "").trim();
    lang = normalizeLang(form.get("lang"));
    rawTextInput = String(form.get("pastedText") ?? form.get("text") ?? "").trim();

    const fileEntry = form.get("file");
    if (fileEntry instanceof File && fileEntry.size > 0) {
      if (fileEntry.size > MAX_UPLOAD_BYTES) {
        return noStoreJson(
          {
            ok: false,
            error: "FILE_TOO_LARGE",
            message:
              lang === "id"
                ? "Ukuran berkas melebihi batas 4 MB. Kompres berkas atau tempel teks draf langsung."
                : "File exceeds the 4 MB upload limit. Compress the file or paste your draft text directly.",
          },
          413,
        );
      }

      const ext = getFileExtension(fileEntry.name);
      if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
        return noStoreJson(
          {
            ok: false,
            error: "UNSUPPORTED_FILE_TYPE",
            message:
              lang === "id"
                ? "Format berkas belum didukung. Unggah .pdf, .docx, .txt, atau .md."
                : "Unsupported file format. Please upload a .pdf, .docx, .txt, or .md file.",
          },
          400,
        );
      }

      fileName = fileEntry.name.slice(0, 140);
      mimeType = fileEntry.type || "";
      const arrayBuf = await fileEntry.arrayBuffer();
      const buf = Buffer.from(arrayBuf);

      if (ext === ".txt" || ext === ".md" || mimeType.startsWith("text/")) {
        rawTextInput = buf.toString("utf8").trim();
      } else {
        fileBase64 = buf.toString("base64");
      }
    }
  } else {
    let rawBody = "";
    try {
      rawBody = await request.text();
    } catch {
      return noStoreJson(
        {
          ok: false,
          error: "INVALID_BODY",
          message: "Unable to read request body.",
        },
        400,
      );
    }

    if (rawBody.length > MAX_JSON_BODY_BYTES) {
      return noStoreJson(
        {
          ok: false,
          error: "PAYLOAD_TOO_LARGE",
          message:
            "Request payload exceeds the 4 MB document limit. Please shorten the file or paste plain text.",
        },
        413,
      );
    }

    let json: Record<string, unknown>;
    try {
      json = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return noStoreJson(
        {
          ok: false,
          error: "INVALID_JSON",
          message: "Request body must be valid JSON or multipart/form-data.",
        },
        400,
      );
    }

    schemeId =
      typeof json.schemeId === "string" && json.schemeId.trim()
        ? json.schemeId.trim()
        : "generic";
    docKey =
      typeof json.docKey === "string" && json.docKey.trim()
        ? json.docKey.trim()
        : "study_research_plan";
    docLabel =
      typeof json.docLabel === "string"
        ? json.docLabel.trim()
        : typeof json.docTitle === "string"
          ? json.docTitle.trim()
          : "";
    lang = normalizeLang(json.lang);
    fileName =
      typeof json.fileName === "string" && json.fileName.trim()
        ? json.fileName.trim().slice(0, 140)
        : null;
    mimeType = typeof json.mimeType === "string" ? json.mimeType.trim() : "";
    fileBase64 = typeof json.fileBase64 === "string" ? json.fileBase64.trim() : "";
    rawTextInput =
      typeof json.text === "string"
        ? json.text.trim()
        : typeof json.pastedText === "string"
          ? json.pastedText.trim()
          : "";

    if (fileName) {
      const ext = getFileExtension(fileName);
      if (ext && !ALLOWED_EXTENSIONS.has(ext) && fileBase64) {
        return noStoreJson(
          {
            ok: false,
            error: "UNSUPPORTED_FILE_TYPE",
            message:
              lang === "id"
                ? "Format berkas belum didukung. Unggah .pdf, .docx, .txt, atau .md."
                : "Unsupported file format. Please upload a .pdf, .docx, .txt, or .md file.",
          },
          400,
        );
      }
    }
  }

  // Extract text cleanly using local zero-token extractor for binary PDF/DOCX
  let extractedText = rawTextInput;
  if (fileBase64) {
    const localResult = await extractDocumentLocally({
      fileName: fileName ?? undefined,
      mimeType: mimeType || undefined,
      fileBase64,
      rawText: rawTextInput || undefined,
    });
    if (localResult.text.trim().length > 0) {
      extractedText = localResult.text.trim();
    }
  }

  const wordCount = countWords(extractedText);
  if (wordCount < MIN_REVIEW_WORDS) {
    const isScannedBinary = Boolean(fileBase64) && wordCount < MIN_REVIEW_WORDS;
    const message = isScannedBinary
      ? lang === "id"
        ? "Teks tidak terbaca dari berkas ini (kemungkinan PDF hasil pindaian gambar). Tempel teks drafmu di tab Tempel draf untuk diulas."
        : "Could not extract readable text from this file (it may be a scanned image PDF). Switch to Paste draft and paste the text directly."
      : lang === "id"
        ? `Draf terlalu singkat (${wordCount} kata). Masukkan minimal ${MIN_REVIEW_WORDS} kata agar Examiner dapat menilai kriteria rubrik.`
        : `Draft is too short (${wordCount} words). Provide at least ${MIN_REVIEW_WORDS} words so the Examiner can evaluate each rubric criterion.`;

    return noStoreJson(
      {
        ok: false,
        error: isScannedBinary ? "SCANNED_OR_EMPTY_DOCUMENT" : "DRAFT_TOO_SHORT",
        message,
      },
      400,
    );
  }

  // Identifiers and label are bounded before they reach the rubric lookup or any prompt.
  schemeId = /^[A-Za-z0-9_.:-]{1,64}$/.test(schemeId) ? schemeId : "generic";
  docKey = /^[A-Za-z0-9_.:-]{1,64}$/.test(docKey) ? docKey : "study_research_plan";
  docLabel = docLabel.replace(/[\u0000-\u001f<>]/g, " ").slice(0, 120).trim();

  // Contact-identifier scrubbing BEFORE any LLM call or analysis; input capped so the scan stays cheap.
  const { text: scrubbedText, scrubbedPiiCount } = scrubPii(extractedText.slice(0, MAX_REVIEW_CHARS));
  const rubric = getDocumentRubric(schemeId, docKey);
  const effectiveLabel = docLabel || rubric.title[lang];
  const paragraphCount = countParagraphs(scrubbedText);

  const gates = runDocumentGates({ text: scrubbedText, rubric, requestedLang: lang });
  const deterministic = evaluateDeterministicRubric({
    text: scrubbedText,
    rubric,
    wordCount,
    paragraphCount,
    lang,
    gates,
  });

  // LLM judge (OVERSEAS_LLM switch, only after the gates pass); falls back to the deterministic result.
  const judged = await tryJudgeReview({
    scrubbedText,
    rubric,
    docLabel: effectiveLabel,
    wordCount,
    paragraphCount,
    lang,
    gates,
    fallback: deterministic,
  });

  const evaluation = applyGateNotes(judged ?? deterministic, gates, lang);
  const mode: "live" | "deterministic" = judged ? "live" : "deterministic";
  const allMet = evaluation.criteria.every((c) => c.status === "met");
  const withinComfortableLength =
    wordCount >= Math.round(rubric.minWords * 0.75) &&
    wordCount <= Math.round(rubric.maxWords * 1.25);
  const gatesBlockReady = gates.hardFail || gates.softFail;
  const suggestedStatus: "in_progress" | "ready" =
    allMet && withinComfortableLength && !gatesBlockReady ? "ready" : "in_progress";

  const disclosure =
    lang === "id"
      ? "Dibuat AI · Belum diverifikasi"
      : "AI-made · Unverified";

  const payload: DocumentReviewApiResponse = {
    ok: true,
    mode,
    schemeId,
    docKey,
    docLabel: effectiveLabel,
    fileName,
    scrubbed: scrubbedPiiCount > 0,
    scrubbedPiiCount,
    wordCount,
    paragraphCount,
    expectedRange: [rubric.minWords, rubric.maxWords],
    criteria: evaluation.criteria,
    gates: viewGates(gates, lang),
    strengths: evaluation.strengths,
    revisions: evaluation.revisions,
    summary: evaluation.summary,
    suggestedStatus,
    reviewedAt: new Date().toISOString(),
    disclosure,
  };

  return noStoreJson(payload, 200);
}
