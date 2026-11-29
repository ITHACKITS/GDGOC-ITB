/**
 * Request validation for POST /api/cv-analyze: zod body schema, upload type allowlist,
 * magic-byte sniffing, and one consistent error shape.
 */
import { z } from "zod";
import { stripBase64Prefix } from "@/lib/agents/cv-local-extractor";

export const CV_MAX_BODY_BYTES = 12_000_000;
export const CV_MAX_FILE_BYTES = 9_000_000;
export const CV_MAX_RAW_TEXT_CHARS = 200_000;

export interface CvErrorBody {
  readonly ok: false;
  readonly error: string;
  readonly message: string;
  readonly issues?: ReadonlyArray<{ path: string; message: string }>;
}

const shortStr = (max: number) => z.string().max(max);
/** Single-line text: no control characters (blocks newline-based prompt injection into CV text). */
const lineStr = (max: number) => z.string().max(max).regex(/^[^\u0000-\u001f\u007f]*$/);
const nullableLine = (max: number) => lineStr(max).nullable().optional();
const idOrOther = z.enum(["ID", "OTHER"]).nullable().optional();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional();

export const DESTINATION_CODES = ["GB", "US", "AU", "JP", "DE", "NZ", "HU", "TR", "EU", "KR", "ID", "ANY"] as const;

/** Partial profile carried between rounds. Unknown keys are stripped, values are strictly validated. */
export const ProfileSchema = z.object({
  destination: z.enum(DESTINATION_CODES).nullable().optional(),
  degree: z.enum(["Master", "PhD"]).nullable().optional(),
  startYear: z
    .union([z.literal(2027), z.literal(2028), z.literal(2029)])
    .nullable()
    .optional(),
  gpa: z.string().regex(/^[0-4](?:\.\d{1,2})?$/).nullable().optional(),
  // Known formats or a short free-text follow-up answer ("Belum tes"); letters, digits and . , : / ( ) + - only.
  englishScore: z
    .string()
    .max(60)
    .regex(/^[\p{L}\p{N} .,:/()+'-]*$/u)
    .nullable()
    .optional(),
  fieldTag: z.enum(["stem", "social", "arts"]).nullable().optional(),
  workYears: z.number().min(0).max(60).nullable().optional(),
  educationSummary: nullableLine(600),
  citizenship: idOrOther,
  residenceCountry: idOrOther,
  birthDate: isoDate,
  degreeLevel: z.enum(["S1", "S2", "S3"]).nullable().optional(),
  degreeCompletedOn: isoDate,
  graduationYear: z.number().int().min(1950).max(2100).nullable().optional(),
  university: nullableLine(160),
  major: nullableLine(120),
  hasUnconditionalLoA: z.boolean().nullable().optional(),
  studyLocation: z.enum(["overseas", "domestic"]).nullable().optional(),
  scholarshipCriterion: z.string().regex(/^[a-z_]{1,40}$/).nullable().optional(),
  highlights: z.array(lineStr(240)).max(8).optional(),
});

export const MAX_ANSWER_ENTRIES = 16;
export const MAX_ANSWER_CHARS = 400;
export const MAX_ANSWERS_TOTAL_CHARS = 4000;

export const CvAnalyzeBodySchema = z.object({
  consent: z.boolean(),
  /** Explicit opt-in to send a scanned/image CV to Gemini vision (external service). */
  visionConsent: z.boolean().optional(),
  lang: shortStr(8).optional(),
  fileName: shortStr(200).optional(),
  mimeType: shortStr(120).optional(),
  fileBase64: z.string().max(Math.ceil((CV_MAX_FILE_BYTES * 4) / 3) + 128).optional(),
  rawText: shortStr(CV_MAX_RAW_TEXT_CHARS).optional(),
  extractedSoFar: ProfileSchema.optional(),
  previousProfile: ProfileSchema.optional(),
  userAnswers: z
    .record(shortStr(60), shortStr(MAX_ANSWER_CHARS))
    .refine((v) => Object.keys(v).length <= MAX_ANSWER_ENTRIES, { message: "too many answers" })
    .refine((v) => Object.values(v).reduce((n, s) => n + s.length, 0) <= MAX_ANSWERS_TOTAL_CHARS, {
      message: "answers too long",
    })
    .optional(),
  round: z.number().int().min(1).max(20).optional(),
});

export type CvAnalyzeBody = z.infer<typeof CvAnalyzeBodySchema>;

export function cvErrorBody(
  error: string,
  message: string,
  issues?: ReadonlyArray<{ path: string; message: string }>,
): CvErrorBody {
  return issues && issues.length > 0 ? { ok: false, error, message, issues } : { ok: false, error, message };
}

export function zodIssues(err: z.ZodError): Array<{ path: string; message: string }> {
  return err.issues.slice(0, 8).map((i) => ({
    path: i.path.map(String).join("."),
    message: i.message.slice(0, 160),
  }));
}

export type UploadKind = "pdf" | "docx" | "pptx" | "png" | "jpeg" | "webp" | "gif" | "rtf" | "text";

const EXT_KIND: Record<string, UploadKind> = {
  pdf: "pdf",
  docx: "docx",
  pptx: "pptx",
  png: "png",
  jpg: "jpeg",
  jpeg: "jpeg",
  webp: "webp",
  gif: "gif",
  rtf: "rtf",
  txt: "text",
  md: "text",
  markdown: "text",
  csv: "text",
  json: "text",
};

const MIME_KIND: Record<string, UploadKind> = {
  "application/pdf": "pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/jpg": "jpeg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/rtf": "rtf",
  "text/rtf": "rtf",
  "text/plain": "text",
  "text/markdown": "text",
  "text/csv": "text",
  "application/json": "text",
};

/** Content kind from the leading bytes, independent of the claimed name or MIME type. */
export function sniffUploadKind(head: Buffer): UploadKind | "zip" | null {
  if (head.length >= 5 && head.subarray(0, 5).toString("latin1") === "%PDF-") return "pdf";
  if (head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return "zip";
  if (head.length >= 8 && head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpeg";
  if (head.length >= 12 && head.subarray(0, 4).toString("latin1") === "RIFF" && head.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
  if (head.length >= 6 && /^GIF8[79]a$/.test(head.subarray(0, 6).toString("latin1"))) return "gif";
  if (head.length >= 5 && head.subarray(0, 5).toString("latin1") === "{\\rtf") return "rtf";
  if (head.length === 0) return null;
  if (head.includes(0)) return null; // unknown binary
  return "text";
}

export type UploadCheck =
  | { readonly ok: true; readonly kind: UploadKind; readonly bytes: number }
  | { readonly ok: false; readonly status: number; readonly error: string; readonly message: string };

function extOf(fileName: string): string {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(fileName.trim());
  return m ? m[1].toLowerCase() : "";
}

function fail(status: number, error: string, message: string): UploadCheck {
  return { ok: false, status, error, message };
}

/**
 * Validate an uploaded file: size, extension allowlist, MIME allowlist, and magic bytes must agree.
 * Text uploads (txt/md/csv/json) must be NUL-free; executables and archives are rejected.
 */
export function inspectUpload(params: {
  fileName: string;
  mimeType: string;
  fileBase64: string;
}): UploadCheck {
  const b64 = stripBase64Prefix(params.fileBase64).replace(/\s+/g, "");
  if (!b64) return fail(400, "EMPTY_FILE", "The uploaded file is empty.");
  // Validate the WHOLE string (linear scan), not just a prefix.
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(b64) || b64.length % 4 === 1) {
    return fail(400, "INVALID_FILE_ENCODING", "The uploaded file is not valid base64.");
  }
  const bytes = Math.floor((b64.length * 3) / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
  if (bytes <= 0) return fail(400, "EMPTY_FILE", "The uploaded file is empty.");
  if (bytes > CV_MAX_FILE_BYTES) {
    return fail(413, "FILE_TOO_LARGE", "The uploaded file is too large (max 9 MB).");
  }

  const ext = extOf(params.fileName);
  const mime = params.mimeType.trim().toLowerCase().split(";")[0];
  if (ext && !(ext in EXT_KIND)) {
    return fail(415, "UNSUPPORTED_FILE_TYPE", "Unsupported file type. Upload PDF, DOCX, an image, or plain text.");
  }
  const extKind = ext ? EXT_KIND[ext] : undefined;
  const mimeKind = mime ? MIME_KIND[mime] : undefined;
  if (extKind && mimeKind && extKind !== mimeKind) {
    return fail(415, "FILE_TYPE_MISMATCH", "File extension and content type do not match.");
  }

  // 4096 base64 chars decode to 3072 bytes, enough for every signature and a NUL scan.
  const head = Buffer.from(b64.slice(0, 4096), "base64");
  const sniffed = sniffUploadKind(head);
  if (!sniffed) {
    return fail(415, "UNSUPPORTED_FILE_TYPE", "Unrecognised or binary file content.");
  }
  const claimed = extKind ?? mimeKind;
  if (sniffed === "text") {
    // A text upload must be NUL-free end to end (a binary tail behind a text head is rejected).
    if (Buffer.from(b64, "base64").includes(0)) {
      return fail(415, "UNSUPPORTED_FILE_TYPE", "Unrecognised or binary file content.");
    }
  }
  if (sniffed === "zip") {
    // Only Office Open XML packages: the first local entries name [Content_Types].xml, word/ or ppt/.
    const headText = head.toString("latin1");
    if (!/\[Content_Types\]\.xml|word\/|ppt\//.test(headText)) {
      return fail(415, "UNSUPPORTED_FILE_TYPE", "Only DOCX or PPTX archives are accepted.");
    }
    if (claimed && claimed !== "docx" && claimed !== "pptx") {
      return fail(415, "FILE_TYPE_MISMATCH", "File content does not match its extension.");
    }
    return { ok: true, kind: claimed === "pptx" ? "pptx" : "docx", bytes };
  }
  if (claimed && claimed !== sniffed) {
    return fail(415, "FILE_TYPE_MISMATCH", "File content does not match its extension.");
  }
  return { ok: true, kind: sniffed, bytes };
}
