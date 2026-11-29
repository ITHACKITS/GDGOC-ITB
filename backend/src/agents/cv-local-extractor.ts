import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rm, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { inflateRawSync, inflateSync } from "node:zlib";
import { countWords, extractCvText } from "@/lib/agents/cv-extract";
import { replaceEmails } from "./pii-safe";

const MAX_INFLATE_OUTPUT_BYTES = 4 * 1024 * 1024;
const MARKITDOWN_TIMEOUT_MS = 25_000;
const MARKITDOWN_MAX_BUFFER = 4 * 1024 * 1024;

/**
 * Rejects CID/ToUnicode font-shifted gibberish from raw PDF FlateDecode streams
 * (e.g. "0 L F K D L N D ... 6800$5 ...") so unreadable PDFs escalate to Vision OCR.
 */
export function isReadableExtractedText(text: string): boolean {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (tokens.length < 8) return false;

  const singleCharCount = tokens.filter((t) => t.length === 1).length;
  if (singleCharCount / tokens.length > 0.35) {
    return false;
  }

  const realWords = tokens.filter(
    (t) =>
      /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'-]{2,}$/.test(t) &&
      /[aeiouyAEIOUY]/.test(t),
  );
  if (realWords.length / tokens.length < 0.25) {
    return false;
  }

  const avgLen = tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length;
  return avgLen >= 2.6;
}

export type LocalExtractMethod =
  | "raw-text"
  | "local-text"
  | "local-rtf"
  | "local-markitdown"
  | "local-docx-xml"
  | "local-pdf-text"
  | "local-pdf-flate"
  | "local-ocr"
  | "needs-vision-ocr";

export interface LocalExtractInput {
  readonly fileName?: string;
  readonly mimeType?: string;
  readonly fileBase64?: string;
  readonly rawText?: string;
  /** Absolute epoch-ms deadline shared by all tiers of one request. */
  readonly deadline?: number;
}

export interface LocalExtractResult {
  readonly text: string;
  readonly method: LocalExtractMethod;
  readonly wordCount: number;
  readonly needsVisionOcr: boolean;
}

export interface CompressedCvResult {
  readonly compressed: string;
  readonly originalChars: number;
  readonly compressedChars: number;
  readonly savedPercent: number;
  readonly scrubbedPiiCount: number;
}

export function stripBase64Prefix(b64: string): string {
  const trimmed = b64.trim();
  const commaIdx = trimmed.indexOf(",");
  if (trimmed.startsWith("data:") && commaIdx !== -1) {
    return trimmed.slice(commaIdx + 1).trim();
  }
  return trimmed;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num: string) => {
      const code = Number(num);
      return Number.isFinite(code) && code >= 32 ? String.fromCharCode(code) : " ";
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 ? String.fromCharCode(code) : " ";
    });
}

function stripRtfToText(rtf: string): string {
  return rtf
    .replace(/\{\\\*[^{}]*\}/g, " ")
    .replace(/\\par[d]?\b/g, "\n")
    .replace(/\\line\b/g, "\n")
    .replace(/\\tab\b/g, " ")
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return code >= 32 && code <= 126 ? String.fromCharCode(code) : " ";
    })
    .replace(/\\[a-zA-Z]+-?\d*\s?/g, " ")
    .replace(/[{}]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractXmlDocumentText(xml: string): string {
  const withBreaks = xml
    .replace(/<\/w:p>/gi, "\n")
    .replace(/<w:br[^>]*\/>/gi, "\n")
    .replace(/<w:tab[^>]*\/>/gi, " ")
    .replace(/<\/w:tc>/gi, " | ")
    .replace(/<[^>]+>/g, " ");

  return decodeXmlEntities(withBreaks)
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extracts `word/document.xml` from a DOCX ZIP archive natively using `node:zlib`
 * with zero external dependencies. Supports both standard local headers and
 * Central Directory entries (for files written with data descriptors).
 */
function extractDocxTextFromZip(buf: Buffer): string {
  const xmlParts: string[] = [];

  const readEntryAtLocalHeader = (
    localOffset: number,
    fallbackCompressedSize?: number,
    fallbackMethod?: number,
  ): { fileName: string; content: string; nextOffset: number } | null => {
    if (localOffset < 0 || localOffset + 30 > buf.length) return null;
    if (buf.readUInt32LE(localOffset) !== 0x04034b50) return null;

    const method = fallbackMethod ?? buf.readUInt16LE(localOffset + 8);
    const compSize = fallbackCompressedSize ?? buf.readUInt32LE(localOffset + 18);
    const nameLen = buf.readUInt16LE(localOffset + 26);
    const extraLen = buf.readUInt16LE(localOffset + 28);
    const nameStart = localOffset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart > buf.length) return null;

    const entryName = buf.subarray(nameStart, nameStart + nameLen).toString("utf8");
    const isTarget =
      entryName === "word/document.xml" ||
      /^word\/(?:header|footer)\d*\.xml$/i.test(entryName);

    let dataEnd = dataStart + compSize;
    if (compSize === 0 && isTarget) {
      // Data-descriptor entry without Central Directory size: scan to next PK signature
      const nextSig = buf.indexOf(Buffer.from([0x50, 0x4b]), dataStart);
      if (nextSig !== -1) {
        dataEnd = nextSig;
      }
    }

    const safeEnd = Math.min(buf.length, Math.max(dataStart, dataEnd));
    let content = "";

    if (isTarget && safeEnd > dataStart) {
      const slice = buf.subarray(dataStart, safeEnd);
      try {
        if (method === 0) {
          content = slice.toString("utf8");
        } else if (method === 8) {
          content = inflateRawSync(slice, {
            maxOutputLength: MAX_INFLATE_OUTPUT_BYTES,
          }).toString("utf8");
        }
      } catch {
        // Ignore corrupt/unsupported entry
      }
    }

    return {
      fileName: entryName,
      content,
      nextOffset: safeEnd,
    };
  };

  // Strategy 1: Parse ZIP Central Directory via End of Central Directory (EOCD 0x06054b50)
  const eocdSearchStart = Math.max(0, buf.length - 65_558);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= eocdSearchStart; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset !== -1) {
    const cdSize = buf.readUInt32LE(eocdOffset + 12);
    const cdOffset = buf.readUInt32LE(eocdOffset + 16);
    let pos = cdOffset;
    const cdEnd = Math.min(buf.length, cdOffset + cdSize);

    while (pos + 46 <= cdEnd && buf.readUInt32LE(pos) === 0x02014b50) {
      const method = buf.readUInt16LE(pos + 10);
      const compSize = buf.readUInt32LE(pos + 20);
      const nameLen = buf.readUInt16LE(pos + 28);
      const extraLen = buf.readUInt16LE(pos + 30);
      const commentLen = buf.readUInt16LE(pos + 32);
      const localHeaderOffset = buf.readUInt32LE(pos + 42);
      const entryName = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");

      if (
        entryName === "word/document.xml" ||
        /^word\/(?:header|footer)\d*\.xml$/i.test(entryName)
      ) {
        const extracted = readEntryAtLocalHeader(localHeaderOffset, compSize, method);
        if (extracted?.content) {
          xmlParts.push(extracted.content);
        }
      }

      pos += 46 + nameLen + extraLen + commentLen;
    }
  }

  // Strategy 2: Linear scan of Local File Headers (`0x04034b50`) if EOCD failed
  if (xmlParts.length === 0) {
    let offset = 0;
    let guard = 0;
    while (offset + 30 <= buf.length && guard < 256) {
      guard++;
      const sigIdx = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]), offset);
      if (sigIdx === -1) break;
      const extracted = readEntryAtLocalHeader(sigIdx);
      if (!extracted) {
        offset = sigIdx + 4;
        continue;
      }
      if (extracted.content) {
        xmlParts.push(extracted.content);
      }
      offset = Math.max(sigIdx + 4, extracted.nextOffset);
    }
  }

  if (xmlParts.length === 0) return "";
  return xmlParts.map(extractXmlDocumentText).filter(Boolean).join("\n").trim();
}

function decodePdfLiteral(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = raw[++i];
    if (next === undefined) break;
    if (next === "n") out += "\n";
    else if (next === "r") out += "\r";
    else if (next === "t") out += "\t";
    else if (next === "b" || next === "f") out += " ";
    else if (next === "\r" || next === "\n") {
      if (next === "\r" && raw[i + 1] === "\n") i++;
    } else if (next >= "0" && next <= "7") {
      let oct = next;
      if (raw[i + 1] && raw[i + 1] >= "0" && raw[i + 1] <= "7") oct += raw[++i];
      if (raw[i + 1] && raw[i + 1] >= "0" && raw[i + 1] <= "7") oct += raw[++i];
      const code = parseInt(oct, 8);
      out += code >= 32 && code <= 126 ? String.fromCharCode(code) : " ";
    } else {
      out += next;
    }
  }
  return out;
}

function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  if (clean.length < 2) return "";
  if (clean.toUpperCase().startsWith("FEFF")) {
    let out = "";
    for (let i = 4; i + 3 < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (!Number.isNaN(code) && code >= 32) {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (!Number.isNaN(code) && code >= 32 && code <= 126) {
      out += String.fromCharCode(code);
    } else if (code === 10 || code === 13) {
      out += "\n";
    }
  }
  return out;
}

function extractPdfOperatorsText(content: string): string {
  const pieces: string[] = [];

  // 1. Extract TJ array operators: [ (foo) -120 (bar) <4142> ] TJ
  const tjArrayRe = /\[([\s\S]*?)\]\s*TJ/g;
  let match: RegExpExecArray | null;
  while ((match = tjArrayRe.exec(content)) !== null) {
    const body = match[1];
    const tokenRe = /\((?:\\.|[^\\()])*\)|<([0-9A-Fa-f\s]{2,})>|(-?\d+(?:\.\d+)?)/g;
    let tok: RegExpExecArray | null;
    let line = "";
    while ((tok = tokenRe.exec(body)) !== null) {
      if (tok[0].startsWith("(")) {
        line += decodePdfLiteral(tok[0].slice(1, -1));
      } else if (tok[1]) {
        line += decodePdfHex(tok[1]);
      } else if (tok[2]) {
        const kern = Number(tok[2]);
        if (kern <= -120 && !line.endsWith(" ")) {
          line += " ";
        }
      }
    }
    const trimmed = line.trim();
    if (trimmed && /[A-Za-z0-9]/.test(trimmed)) {
      pieces.push(trimmed);
    }
  }

  // 2. Extract single-string Tj / ' / " operators
  const singleTjRe = /\((?:\\.|[^\\()])+\)\s*(?:Tj|'|")/g;
  while ((match = singleTjRe.exec(content)) !== null) {
    const open = match[0].indexOf("(");
    const close = match[0].lastIndexOf(")");
    if (open !== -1 && close > open) {
      const decoded = decodePdfLiteral(match[0].slice(open + 1, close)).trim();
      if (
        decoded &&
        /[A-Za-z0-9]/.test(decoded) &&
        !/^(?:Identity-H|Adobe|WinAnsiEncoding)$/.test(decoded)
      ) {
        pieces.push(decoded);
      }
    }
  }

  // 3. Extract hex string Tj operators
  const hexTjRe = /<([0-9A-Fa-f\s]{4,})>\s*(?:Tj|')/g;
  while ((match = hexTjRe.exec(content)) !== null) {
    const decoded = decodePdfHex(match[1]).trim();
    if (decoded && /[A-Za-z0-9]/.test(decoded)) {
      pieces.push(decoded);
    }
  }

  return pieces.join("\n").replace(/[ \t]+/g, " ").trim();
}

/**
 * Decompresses `/FlateDecode` PDF streams locally with `node:zlib` (`inflateSync`)
 * and extracts `Tj` / `TJ` text operators at zero LLM token cost.
 */
function extractPdfFlateTextLocally(buf: Buffer): { text: string; flateStreamsDecoded: number } {
  const latin1 = buf.toString("latin1");
  const chunks: string[] = [];
  let flateStreamsDecoded = 0;

  // Match any stream ... endstream block preceded by FlateDecode dictionary or attempt safe inflate
  const streamRe = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  let match: RegExpExecArray | null;
  let scanned = 0;

  while ((match = streamRe.exec(latin1)) !== null && scanned < 64) {
    scanned++;
    const rawStream = match[1];
    if (!rawStream || rawStream.length < 8 || rawStream.length > 2_000_000) {
      continue;
    }

    const prefixStart = Math.max(0, match.index - 260);
    const dictHeader = latin1.slice(prefixStart, match.index);
    const isFlate = /\/FlateDecode\b/i.test(dictHeader);
    const isImageStream = /\/Subtype\s*\/Image\b/i.test(dictHeader);
    if (isImageStream) continue;

    if (!isFlate) {
      const directText = extractPdfOperatorsText(rawStream);
      if (directText) chunks.push(directText);
      continue;
    }

    const streamBuf = Buffer.from(rawStream, "latin1");
    let inflated: Buffer | null = null;
    try {
      inflated = inflateSync(streamBuf, {
        maxOutputLength: MAX_INFLATE_OUTPUT_BYTES,
      });
    } catch {
      try {
        inflated = inflateRawSync(streamBuf, {
          maxOutputLength: MAX_INFLATE_OUTPUT_BYTES,
        });
      } catch {
        inflated = null;
      }
    }

    if (inflated) {
      flateStreamsDecoded++;
      const decodedStr = inflated.toString("latin1");
      const textFromOps = extractPdfOperatorsText(decodedStr);
      if (textFromOps) {
        chunks.push(textFromOps);
      }
    }
  }

  return {
    text: chunks.join("\n").replace(/\n{3,}/g, "\n\n").trim(),
    flateStreamsDecoded,
  };
}

// Child processes parse attacker-supplied files: give them PATH and temp dirs only, never secrets.
const CHILD_ENV_KEYS = [
  "PATH", "Path", "PATHEXT", "HOME", "USERPROFILE", "TMP", "TEMP", "TMPDIR",
  "SystemRoot", "SYSTEMROOT", "APPDATA", "LOCALAPPDATA", "LANG", "LC_ALL",
] as const;

function childEnv(): NodeJS.ProcessEnv {
  const env: Record<string, string> = { PYTHONUTF8: "1", PYTHONIOENCODING: "utf-8" };
  for (const k of CHILD_ENV_KEYS) {
    const v = process.env[k];
    if (v !== undefined) env[k] = v;
  }
  return env as NodeJS.ProcessEnv;
}

// At most N concurrent child processes across all requests (each holds buffers and CPU).
const MAX_CONCURRENT_SPAWNS = 2;
let activeSpawns = 0;
const spawnWaiters: Array<() => void> = [];

async function withSpawnSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeSpawns >= MAX_CONCURRENT_SPAWNS) {
    await new Promise<void>((resolve) => spawnWaiters.push(resolve));
  } else {
    activeSpawns++;
  }
  try {
    return await fn();
  } finally {
    const next = spawnWaiters.shift();
    if (next) next();
    else activeSpawns--;
  }
}

function runExecFile(binary: string, args: readonly string[], timeoutMs = MARKITDOWN_TIMEOUT_MS): Promise<string> {
  return withSpawnSlot(
    () =>
      new Promise<string>((resolve, reject) => {
        execFile(
          binary,
          [...args],
          {
            timeout: Math.max(1000, timeoutMs),
            maxBuffer: MARKITDOWN_MAX_BUFFER,
            windowsHide: true,
            env: childEnv(),
          },
          (err, stdout) => {
            if (err) {
              reject(err);
              return;
            }
            resolve(typeof stdout === "string" ? stdout : String(stdout ?? ""));
          },
        );
      }),
  );
}

/** Milliseconds left before `deadline` (epoch ms), capped at `cap`. */
function budget(deadline: number | undefined, cap: number): number {
  if (deadline === undefined) return cap;
  return Math.min(cap, deadline - Date.now());
}

/** Width and height from PNG/JPEG/GIF/WebP headers, or null when unknown. */
export function imageDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length >= 24 && buf[0] === 0x89 && buf.toString("latin1", 1, 4) === "PNG") {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 10 && buf.toString("latin1", 0, 3) === "GIF") {
    return { width: buf.readUInt16LE(6), height: buf.readUInt16LE(8) };
  }
  if (buf.length >= 30 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    const kind = buf.toString("latin1", 12, 16);
    if (kind === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    if (kind === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") {
      const b = buf.readUInt32LE(21);
      return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
    }
    return null;
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null;
}

const MAX_OCR_SIDE = 6000;
const MAX_OCR_PIXELS = 25_000_000;

function sanitizeMarkItDownExt(ext: string): ".pdf" | ".docx" | ".pptx" {
  const lower = ext.trim().toLowerCase();
  if (lower === ".docx" || lower === "docx") return ".docx";
  if (lower === ".pptx" || lower === "pptx") return ".pptx";
  return ".pdf";
}

/**
 * Safely runs local Microsoft `markitdown` CLI via `execFile` (never shell interpolation)
 * on a randomized temporary file in `os.tmpdir()`, always removing the temp file in `finally`.
 * Extracts full multi-page PDF/DOCX/PPTX text at 0 LLM tokens.
 */
async function extractViaMarkItDown(buffer: Buffer, ext: string, deadline?: number): Promise<string | null> {
  const safeExt = sanitizeMarkItDownExt(ext);
  const tmpPath = join(tmpdir(), `overseas-cv-${randomUUID()}${safeExt}`);
  const timeoutMs = budget(deadline, MARKITDOWN_TIMEOUT_MS);
  if (timeoutMs < 2000) return null;

  try {
    // Owner-only: the CV must not be readable by other local users while the child runs.
    await writeFile(tmpPath, buffer, { mode: 0o600 });

    let rawOutput = "";
    try {
      rawOutput = await runExecFile("markitdown", [tmpPath], timeoutMs);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException | null)?.code;
      if (process.platform === "win32" && code === "ENOENT") {
        const winFallback = join(homedir(), ".local", "bin", "markitdown.exe");
        rawOutput = await runExecFile(winFallback, [tmpPath], budget(deadline, MARKITDOWN_TIMEOUT_MS));
      } else {
        throw err;
      }
    }

    const cleaned = rawOutput
      .replace(/\f/g, "\n\n")
      .replace(/\r\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    return cleaned.length > 0 ? cleaned : null;
  } catch {
    return null;
  } finally {
    await rm(tmpPath, { force: true }).catch(() => {});
  }
}

function sanitizeOcrExt(ext: string): ".png" | ".jpg" | ".webp" | ".gif" {
  const lower = ext.trim().toLowerCase().replace(/^\./, "");
  if (lower === "jpg" || lower === "jpeg") return ".jpg";
  if (lower === "webp") return ".webp";
  if (lower === "gif") return ".gif";
  return ".png";
}

/**
 * Optional local OCR for image uploads via the `tesseract` CLI (never a shell, temp file removed).
 * Returns null when tesseract is not installed, `CV_LOCAL_OCR=off`, or no text was read, so the
 * caller can fall back to the consent-gated Gemini vision path. The image never leaves the machine.
 */
async function extractViaLocalOcr(buffer: Buffer, ext: string, deadline?: number): Promise<string | null> {
  if (process.env.CV_LOCAL_OCR?.trim().toLowerCase() === "off") return null;
  // Decompression-bomb guard: refuse huge or unreadable pixel dimensions before spawning tesseract.
  const dims = imageDimensions(buffer);
  if (!dims || dims.width < 1 || dims.height < 1) return null;
  if (dims.width > MAX_OCR_SIDE || dims.height > MAX_OCR_SIDE || dims.width * dims.height > MAX_OCR_PIXELS) {
    return null;
  }
  const tmpPath = join(tmpdir(), `overseas-cv-ocr-${randomUUID()}${sanitizeOcrExt(ext)}`);
  try {
    await writeFile(tmpPath, buffer, { mode: 0o600 });
    for (const lang of ["eng+ind", "eng"]) {
      const timeoutMs = budget(deadline, MARKITDOWN_TIMEOUT_MS);
      if (timeoutMs < 2000) return null;
      try {
        const out = await runExecFile("tesseract", [tmpPath, "stdout", "-l", lang, "--psm", "3"], timeoutMs);
        const cleaned = out.split(String.fromCharCode(13)).join("").replace(/\n{3,}/g, "\n\n").trim();
        if (cleaned.length > 0) return cleaned;
      } catch (err) {
        const e = err as NodeJS.ErrnoException & { killed?: boolean };
        // Missing binary or a timeout: retrying (another language pack) would only burn more time.
        if (e?.code === "ENOENT" || e?.killed) return null;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    await rm(tmpPath, { force: true }).catch(() => {});
  }
}

/**
 * Local-first zero-token document extractor for TXT/MD/CSV/JSON/RTF, Microsoft MarkItDown CLI
 * (PDF/DOCX/PPTX), DOCX (`word/document.xml`), and PDF (`/FlateDecode` via `node:zlib`).
 * Escalates to `needsVisionOcr: true` ONLY for images or scanned documents with `< 30` words.
 */
export async function extractDocumentLocally(
  input: LocalExtractInput,
): Promise<LocalExtractResult> {
  const lowerName = (input.fileName ?? "").toLowerCase();
  const lowerMime = (input.mimeType ?? "").toLowerCase();
  const hasFileBase64 =
    typeof input.fileBase64 === "string" && input.fileBase64.trim().length > 0;
  const hasRawText =
    typeof input.rawText === "string" && input.rawText.trim().length > 0;

  const isStrictlyPlainTextFile =
    (/\.(?:txt|md|markdown|csv|json|rtf)$/i.test(lowerName) ||
      lowerMime.startsWith("text/") ||
      lowerMime === "application/json" ||
      lowerMime.includes("rtf")) &&
    !lowerMime.startsWith("image/") &&
    !lowerMime.includes("pdf") &&
    !lowerMime.includes("wordprocessingml") &&
    !lowerMime.includes("presentationml") &&
    !/\.(?:pdf|docx|pptx|png|jpe?g|webp|gif|bmp|tiff?)$/i.test(lowerName);

  // Only short-circuit on rawText when there is no binary fileBase64, or the file is strictly plain text
  if (hasRawText && (!hasFileBase64 || isStrictlyPlainTextFile)) {
    const clean = input.rawText!.trim();
    const wordCount = countWords(clean);
    return {
      text: clean,
      method: "raw-text",
      wordCount,
      needsVisionOcr: false,
    };
  }

  if (!hasFileBase64) {
    return {
      text: "",
      method: "needs-vision-ocr",
      wordCount: 0,
      needsVisionOcr: true,
    };
  }

  const cleanB64 = stripBase64Prefix(input.fileBase64!);
  const buf = Buffer.from(cleanB64, "base64");
  if (buf.length === 0) {
    return {
      text: "",
      method: "needs-vision-ocr",
      wordCount: 0,
      needsVisionOcr: true,
    };
  }

  // 1. Images: prefer local OCR (tesseract) so the image never leaves the machine; else Vision OCR
  if (
    lowerMime.startsWith("image/") ||
    /\.(?:png|jpe?g|webp|gif|bmp|tiff?)$/i.test(lowerName)
  ) {
    const ocrText = await extractViaLocalOcr(buf, /\.[a-z0-9]+$/i.exec(lowerName)?.[0] ?? ".png", input.deadline);
    if (ocrText && isReadableExtractedText(ocrText)) {
      return {
        text: ocrText,
        method: "local-ocr",
        wordCount: countWords(ocrText),
        needsVisionOcr: false,
      };
    }
    return {
      text: "",
      method: "needs-vision-ocr",
      wordCount: 0,
      needsVisionOcr: true,
    };
  }

  // 2. RTF files
  const headAscii = buf.subarray(0, 16).toString("latin1");
  if (lowerName.endsWith(".rtf") || lowerMime.includes("rtf") || headAscii.startsWith("{\\rtf")) {
    const rtfText = stripRtfToText(buf.toString("utf8"));
    const wordCount = countWords(rtfText);
    return {
      text: rtfText,
      method: wordCount >= 5 ? "local-rtf" : "needs-vision-ocr",
      wordCount,
      needsVisionOcr: wordCount < 5,
    };
  }

  // 3. Plain text / Markdown / CSV / JSON
  if (
    /\.(?:txt|md|markdown|csv|json)$/i.test(lowerName) ||
    lowerMime.startsWith("text/") ||
    lowerMime === "application/json"
  ) {
    const utf8 = buf.toString("utf8").trim();
    const wordCount = countWords(utf8);
    return {
      text: utf8,
      method: wordCount > 0 ? "local-text" : "needs-vision-ocr",
      wordCount,
      needsVisionOcr: wordCount === 0,
    };
  }

  const isZip = buf.length >= 4 && buf.readUInt32LE(0) === 0x04034b50;
  const isPptx =
    lowerName.endsWith(".pptx") || lowerMime.includes("presentationml");
  const isDocx =
    !isPptx &&
    (lowerName.endsWith(".docx") || lowerMime.includes("wordprocessingml") || isZip);
  const isPdf =
    headAscii.startsWith("%PDF") ||
    lowerName.endsWith(".pdf") ||
    lowerMime === "application/pdf";

  // 4. Tier 1 Binary Extraction: Microsoft MarkItDown CLI (0 LLM tokens, full multi-page PDF/DOCX/PPTX)
  if ((isPdf || isDocx || isPptx) && process.env.VITEST !== "true") {
    const ext = isPptx ? ".pptx" : isDocx ? ".docx" : ".pdf";
    // MarkItDown can return nothing or a stub under CPU load (a text PDF once came back as 1 word):
    // retry once while the deadline allows, before the local JS tiers below decide.
    let mdText = await extractViaMarkItDown(buf, ext, input.deadline);
    if ((!mdText || countWords(mdText) < 8) && budget(input.deadline, MARKITDOWN_TIMEOUT_MS) >= 4000) {
      const retry = await extractViaMarkItDown(buf, ext, input.deadline);
      if (retry && countWords(retry) > countWords(mdText ?? "")) mdText = retry;
    }
    if (mdText) {
      const wordCount = countWords(mdText);
      if (wordCount >= 8 && isReadableExtractedText(mdText)) {
        return {
          text: mdText,
          method: "local-markitdown",
          wordCount,
          needsVisionOcr: false,
        };
      }
    }
  }

  // 5. Tier 2 Fallback: DOCX (ZIP local file header `PK\x03\x04`)
  if (isDocx) {
    const docxText = extractDocxTextFromZip(buf);
    const wordCount = countWords(docxText);
    if (wordCount >= 8 && isReadableExtractedText(docxText)) {
      return {
        text: docxText,
        method: "local-docx-xml",
        wordCount,
        needsVisionOcr: false,
      };
    }
    return {
      text: docxText,
      method: "needs-vision-ocr",
      wordCount,
      needsVisionOcr: true,
    };
  }

  // 6. Tier 2 Fallback: PDF (`%PDF`)
  if (isPdf) {
    const bytes = new Uint8Array(buf);
    const basePdf = await extractCvText(bytes);
    const baseText = basePdf.ok ? basePdf.text : "";
    const baseWords = basePdf.ok ? basePdf.wordCount : 0;

    const flate = extractPdfFlateTextLocally(buf);
    const flateWords = countWords(flate.text);

    // Prefer whichever local PDF pass extracted richer readable content
    const baseReadable = baseWords >= 8 && isReadableExtractedText(baseText);
    const flateReadable = flateWords >= 8 && isReadableExtractedText(flate.text);

    if (baseReadable || flateReadable) {
      const useFlate = flateReadable && (!baseReadable || flateWords > baseWords);
      const bestText = useFlate ? flate.text : baseText;
      const bestWords = useFlate ? flateWords : baseWords;
      return {
        text: bestText,
        method:
          useFlate && flate.flateStreamsDecoded > 0
            ? "local-pdf-flate"
            : "local-pdf-text",
        wordCount: bestWords,
        needsVisionOcr: false,
      };
    }

    return {
      text: "",
      method: "needs-vision-ocr",
      wordCount: 0,
      needsVisionOcr: true,
    };
  }

  // 7. PPTX without MarkItDown
  if (isPptx) {
    return {
      text: "",
      method: "needs-vision-ocr",
      wordCount: 0,
      needsVisionOcr: true,
    };
  }

  // 8. Generic UTF-8 fallback
  const fallbackUtf8 = buf.toString("utf8").replace(/\u0000/g, " ").trim();
  const printableRuns =
    fallbackUtf8.match(/[A-Za-z0-9.,:/()@+-]{3,}(?:\s+[A-Za-z0-9.,:/()@+-]{2,})+/g) ?? [];
  const joined = printableRuns.join(" ").replace(/\s+/g, " ").trim();
  const wordCount = countWords(joined);

  return {
    text: joined,
    method: wordCount >= 30 ? "local-text" : "needs-vision-ocr",
    wordCount,
    needsVisionOcr: wordCount < 30,
  };
}

const HIGH_SIGNAL_CV_LINE_RE =
  /\b(?:gpa|ipk|cgpa|ielts|toefl|gre|gmat|jlpt|testdaf|pte|bachelor|master|phd|ph\.d|s1|s2|s3|b\.sc|m\.sc|b\.eng|s\.kom|s\.t\.|sarjana|magister|university|universitas|institut|its|itb|ui|ugm|degree|major|education|pendidikan|teknologi\s+informasi|informatika|indonesia|surabaya|bandung|jakarta|jawa|wni|kewarganegaraan|experience|pengalaman|engineer|specialist|analyst|researcher|lecturer|consultant|developer|intern|lead|asisten\s+dosen|publication|paper|journal|thesis|skripsi|award|penghargaan|prestasi|finalis|juara|hackathon|scholarship|honors|cum\s+laude|leadership|proyek|project|keahlian|skills|bahasa|language|target|objective|study\s+plan|201\d|202\d)\b/i;

const CRITICAL_ACADEMIC_LINE_RE =
  /\b(?:ipk|gpa|cgpa|3\.\d{1,2}|4\.0|ielts|toefl|pendidikan|education|institut|universitas|university|indonesia|surabaya|bandung|jakarta|teknologi\s+informasi|computer\s+science|pengalaman\s+kerja|penghargaan|prestasi|keahlian|bahasa)\b/i;

export function scrubPii(rawText: string): { text: string; scrubbedPiiCount: number } {
  let scrubbedPiiCount = 0;
  let scrubbed = rawText;

  // Scrub emails (linear-time scan around each "@"; a regex here is quadratic on long runs)
  const emails = replaceEmails(scrubbed, "[REDACTED_EMAIL]");
  scrubbed = emails.text;
  scrubbedPiiCount += emails.count;

  // Scrub 16-digit NIK / national IDs
  scrubbed = scrubbed.replace(/\b\d{16}\b/g, () => {
    scrubbedPiiCount++;
    return "[REDACTED_ID]";
  });

  // Scrub phone numbers (+62 / 08 / international formats)
  scrubbed = scrubbed.replace(/(?:\+\d{1,3}[\s.-]?|08)\d[\d\s.-]{7,13}\d/g, () => {
    scrubbedPiiCount++;
    return "[REDACTED_PHONE]";
  });

  // Scrub Indonesian NPWP (XX.XXX.XXX.X-XXX.XXX)
  scrubbed = scrubbed.replace(/\b\d{2}\.\d{3}\.\d{3}\.\d-\d{3}\.\d{3}\b/g, () => {
    scrubbedPiiCount++;
    return "[REDACTED_NPWP]";
  });

  // Scrub labeled passport numbers
  scrubbed = scrubbed.replace(
    /\b((?:passport|paspor)[ \t]{0,6}(?:no\.?|number|nomor)?[ \t]{0,6}[:=-]?[ \t]{0,6})[A-Z0-9]{6,12}\b/gi,
    (_m, prefix: string) => {
      scrubbedPiiCount++;
      return `${prefix}[REDACTED_PASSPORT]`;
    },
  );

  // Scrub personal profile URLs (LinkedIn / GitHub / personal handles)
  scrubbed = scrubbed.replace(
    /\bhttps?:\/\/(?:www\.)?(?:linkedin\.com\/in|github\.com|instagram\.com|twitter\.com|x\.com)\/[^\s|,)]+/gi,
    () => {
      scrubbedPiiCount++;
      return "[REDACTED_URL]";
    },
  );

  // Scrub Indonesian street addresses (Jl. / Jalan ... RT/RW) — horizontal whitespace only so newlines/Education headings are never swallowed
  scrubbed = scrubbed.replace(
    /\b(?:Jl\.?|Jalan)[ \t]+[A-Za-z0-9. \t,'/-]{6,80}(?:[ \t]*RT\.?[ \t]*\d+\/?RW\.?[ \t]*\d+)?/gi,
    () => {
      scrubbedPiiCount++;
      return "[REDACTED_ADDRESS]";
    },
  );

  return { text: scrubbed, scrubbedPiiCount };
}

/**
 * LLMLingua-inspired deterministic token compressor + UU PDP PII scrubber.
 * Strips personal emails, phone numbers, and 16-digit IDs, removes decorative separators
 * and duplicate lines, and prioritizes Education, GPA/IPK, University, Location/Indonesia,
 * Experience, Awards, Projects, Skills, and Languages so Page 1 facts are never truncated.
 */
export function compressCvForLlm(
  rawText: string,
  maxChars = 3000,
): CompressedCvResult {
  const originalChars = rawText.length;
  if (!rawText.trim()) {
    return {
      compressed: "",
      originalChars: 0,
      compressedChars: 0,
      savedPercent: 0,
      scrubbedPiiCount: 0,
    };
  }

  const { text: scrubbed, scrubbedPiiCount } = scrubPii(rawText);

  const rawLines = scrubbed.split(/\r?\n/);
  const seen = new Set<string>();
  const cleanedLines: Array<{ idx: number; text: string; score: number }> = [];

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
      .replace(/[-=_*•·~]{3,}/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (line.length < 2) continue;
    // Skip page footer artifacts like "Page 1 of 2" or bare page numbers
    if (/^(?:page\s+\d+(?:\s+of\s+\d+)?|\d{1,2})$/i.test(line)) continue;

    const dedupeKey = line.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    let score = 1;
    // Only boost top-of-page lines that carry academic/career signal (never raw contact/name headers)
    if (i < 18 && HIGH_SIGNAL_CV_LINE_RE.test(line)) score += 2;
    if (HIGH_SIGNAL_CV_LINE_RE.test(line)) score += 5;
    if (CRITICAL_ACADEMIC_LINE_RE.test(line)) score += 5;
    if (line.length <= 180) score += 1;

    cleanedLines.push({ idx: i, text: line, score });
  }

  const fullCleaned = cleanedLines.map((l) => l.text).join("\n");
  let compressed = fullCleaned;

  if (compressed.length > maxChars) {
    // Select highest-signal lines within budget, then restore original document order
    const ranked = [...cleanedLines].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.idx - b.idx;
    });

    const chosen: Array<{ idx: number; text: string }> = [];
    let budget = 0;
    for (const item of ranked) {
      const extra = item.text.length + (chosen.length > 0 ? 1 : 0);
      if (budget + extra <= maxChars) {
        chosen.push({ idx: item.idx, text: item.text });
        budget += extra;
      }
    }

    chosen.sort((a, b) => a.idx - b.idx);
    compressed = chosen.map((c) => c.text).join("\n");
    if (compressed.length > maxChars) {
      compressed = compressed.slice(0, maxChars).trim();
    }
  }

  const compressedChars = compressed.length;
  const savedPercent =
    originalChars > 0
      ? Math.max(0, Math.round(((originalChars - compressedChars) / originalChars) * 100))
      : 0;

  return {
    compressed,
    originalChars,
    compressedChars,
    savedPercent,
    scrubbedPiiCount,
  };
}
