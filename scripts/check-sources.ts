/**
 * Step 5b Source-Change Simulation Checker (spec §0.15 step 5b, §0.21, §0.22.3).
 *
 * Compares local simulated baseline/ vs current/ snapshots listed in data/fixtures/sources/manifest.json
 * against all shipped sources in data/dataset/sources.json.
 *
 * Hard honesty rule: any source NOT checked against a fixture is emitted as "unchecked",
 * NEVER as "unchanged".
 *
 * Usage: pnpm check-sources  (tsx scripts/check-sources.ts)
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import type { Cycle, DatasetManifest, Rule, Scheme, Source } from "../backend/src/data/schemas";

export type SourceChangeStatus = "changed" | "unchanged" | "unchecked";

export interface SourceFixtureManifestItem {
  sourceId: string;
  schemeIds: string[];
  file: string;
  role: "edited" | "control";
  simulatedChangeType: string;
  note: string;
}

export interface SourceFixtureManifest {
  simulated: true;
  description: string;
  fixtures: SourceFixtureManifestItem[];
}

export interface SourceChangeEntry {
  sourceId: string;
  url: string;
  publisher: string;
  checkMethod: "fetch" | "browser" | "manual";
  schemeIds: string[];
  affectedRuleIds: string[];
  status: SourceChangeStatus;
  baselineHash: string | null;
  currentHash: string | null;
  diffSummary: string | null;
  simulated: boolean;
  changeType: string | null;
  latencyMs: number | null;
  reason?: string;
}

export interface SourceChangesSummary {
  total: number;
  changed: number;
  unchanged: number;
  unchecked: number;
}

export interface SourceChangesReport {
  simulated: true;
  checkedAt: string;
  dataVersion: string;
  summary: SourceChangesSummary;
  entries: SourceChangeEntry[];
}

export interface SourceCheckLatencyEntry {
  sourceId: string;
  schemeIds: string[];
  status: "changed" | "unchanged";
  latencyMs: number;
}

export interface SourceCheckLatencyLog {
  simulated: true;
  note: string;
  dataVersion: string;
  checkedAt: string;
  totalDurationMs: number;
  maxSourceLatencyMs: number;
  underOneHourTargetMet: boolean;
  summary: SourceChangesSummary;
  perSource: SourceCheckLatencyEntry[];
}

const ONE_HOUR_MS = 60 * 60 * 1000;

/**
 * SSRF-safe helper to validate whether a URL is a public HTTPS URL.
 * Rejects non-HTTPS protocols, localhost, private IP ranges, loopback, link-local, and internal domains.
 */
export function isPublicHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === "localhost" ||
      hostname === "[::1]" ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".lan")
    ) {
      return false;
    }

    // Check IP literal addresses (IPv4 & IPv6)
    // IPv4 private/loopback/link-local/multicast/reserved checks
    const ipv4Match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const octets = [
        parseInt(ipv4Match[1], 10),
        parseInt(ipv4Match[2], 10),
        parseInt(ipv4Match[3], 10),
        parseInt(ipv4Match[4], 10),
      ];
      if (octets.some((o) => o < 0 || o > 255)) return false;

      const [a, b] = octets;
      // 127.0.0.0/8 (Loopback)
      if (a === 127) return false;
      // 10.0.0.0/8 (Private)
      if (a === 10) return false;
      // 192.168.0.0/16 (Private)
      if (a === 192 && b === 168) return false;
      // 169.254.0.0/16 (Link-local)
      if (a === 169 && b === 254) return false;
      // 172.16.0.0/12 (Private: 172.16.0.0 - 172.31.255.255)
      if (a === 172 && b >= 16 && b <= 31) return false;
      // 0.0.0.0/8, 224.0.0.0/4 (Multicast/Broadcast/This network)
      if (a === 0 || (a >= 224 && a <= 255)) return false;
    }

    // Simple IPv6 check for loopback / link-local / private
    if (hostname.startsWith("[")) {
      if (hostname === "[::1]" || hostname.startsWith("[fc") || hostname.startsWith("[fd") || hostname.startsWith("[fe")) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

/**
 * Strips <script> and <style> blocks, removes HTML tags, decodes common entities,
 * and normalises whitespace while preserving logical line breaks for diffing.
 */
export function normalizeHtmlToLines(html: string): string[] {
  const withoutBlocks = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");

  const withBreaks = withoutBlocks
    .replace(/<\/(?:p|div|h[1-6]|li|tr|header|main|section|article|title|br)\s*>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = withBreaks
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");

  return decoded
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 0);
}

export function normalizeHtmlToText(html: string): string {
  return normalizeHtmlToLines(html).join("\n");
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function summarizeTextDiff(baselineHtml: string, currentHtml: string): string {
  const baseLines = normalizeHtmlToLines(baselineHtml);
  const currLines = normalizeHtmlToLines(currentHtml);
  const baseSet = new Set(baseLines);
  const currSet = new Set(currLines);

  const removed = baseLines.filter((l) => !currSet.has(l));
  const added = currLines.filter((l) => !baseSet.has(l));

  const parts: string[] = [];
  for (const line of removed.slice(0, 3)) {
    parts.push(`- ${line}`);
  }
  for (const line of added.slice(0, 3)) {
    parts.push(`+ ${line}`);
  }
  if (parts.length === 0) {
    return "Normalized text content differed in order or structure.";
  }
  return parts.join(" | ");
}

export interface RunSourceCheckOptions {
  datasetDir?: string;
  fixturesDir?: string;
  outputChangesPath?: string;
  outputLatencyPath?: string;
  writeOutputs?: boolean;
  checkedAt?: string;
}

export function runSourceCheck(options: RunSourceCheckOptions = {}): {
  report: SourceChangesReport;
  latencyLog: SourceCheckLatencyLog;
} {
  const datasetDir = resolve(options.datasetDir ?? "data/dataset");
  const fixturesDir = resolve(options.fixturesDir ?? "data/fixtures/sources");
  const outputChangesPath = resolve(options.outputChangesPath ?? "data/changes.json");
  const outputLatencyPath = resolve(
    options.outputLatencyPath ?? "docs/evidence/source-check-latency.json",
  );
  const writeOutputs = options.writeOutputs ?? true;
  const checkedAt = options.checkedAt ?? new Date().toISOString();

  const totalStart = performance.now();

  const manifest = JSON.parse(
    readFileSync(join(datasetDir, "manifest.json"), "utf8"),
  ) as DatasetManifest;
  const sources = JSON.parse(readFileSync(join(datasetDir, "sources.json"), "utf8")) as Source[];
  const schemes = JSON.parse(readFileSync(join(datasetDir, "schemes.json"), "utf8")) as Scheme[];
  const cycles = JSON.parse(readFileSync(join(datasetDir, "cycles.json"), "utf8")) as Cycle[];
  const rules = JSON.parse(readFileSync(join(datasetDir, "rules.json"), "utf8")) as Rule[];

  const fixtureManifest = JSON.parse(
    readFileSync(join(fixturesDir, "manifest.json"), "utf8"),
  ) as SourceFixtureManifest;

  const fixturesBySourceId = new Map<string, SourceFixtureManifestItem>();
  for (const item of fixtureManifest.fixtures) {
    fixturesBySourceId.set(item.sourceId, item);
  }

  const schemeOrder = new Map(schemes.map((sc, idx) => [sc.id, idx]));

  const entries: SourceChangeEntry[] = [];
  const perSourceLatency: SourceCheckLatencyEntry[] = [];

  let changedCount = 0;
  let unchangedCount = 0;
  let uncheckedCount = 0;

  for (const src of sources) {
    const affectedRules = rules.filter((r) => r.sourceId === src.id);
    const affectedRuleIds = affectedRules.map((r) => r.id);

    const schemeIdSet = new Set<string>();
    for (const r of affectedRules) schemeIdSet.add(r.schemeId);
    for (const c of cycles) {
      if (c.sourceIds.includes(src.id)) schemeIdSet.add(c.schemeId);
    }
    for (const sc of schemes) {
      if (sc.officialUrl === src.url) schemeIdSet.add(sc.id);
    }
    const fixture = fixturesBySourceId.get(src.id);
    if (fixture) {
      for (const sid of fixture.schemeIds) schemeIdSet.add(sid);
    }

    const schemeIds = [...schemeIdSet].sort(
      (a, b) => (schemeOrder.get(a) ?? 999) - (schemeOrder.get(b) ?? 999),
    );

    if (!fixture) {
      uncheckedCount++;
      entries.push({
        sourceId: src.id,
        url: src.url,
        publisher: src.publisher,
        checkMethod: src.checkMethod,
        schemeIds,
        affectedRuleIds,
        status: "unchecked",
        baselineHash: null,
        currentHash: null,
        diffSummary: null,
        simulated: false,
        changeType: null,
        latencyMs: null,
        reason: "Not included in local simulation fixtures; status stays unchecked (never assumed unchanged).",
      });
      continue;
    }

    const sourceStart = performance.now();
    const baselineHtml = readFileSync(join(fixturesDir, "baseline", fixture.file), "utf8");
    const currentHtml = readFileSync(join(fixturesDir, "current", fixture.file), "utf8");

    const baselineText = normalizeHtmlToText(baselineHtml);
    const currentText = normalizeHtmlToText(currentHtml);

    const baselineHash = sha256Hex(baselineText);
    const currentHash = sha256Hex(currentText);
    const isChanged = baselineHash !== currentHash;
    const diffSummary = isChanged ? summarizeTextDiff(baselineHtml, currentHtml) : null;
    const latencyMs = Number((performance.now() - sourceStart).toFixed(3));

    const status: "changed" | "unchanged" = isChanged ? "changed" : "unchanged";
    if (status === "changed") changedCount++;
    else unchangedCount++;

    entries.push({
      sourceId: src.id,
      url: src.url,
      publisher: src.publisher,
      checkMethod: src.checkMethod,
      schemeIds,
      affectedRuleIds,
      status,
      baselineHash,
      currentHash,
      diffSummary,
      simulated: true,
      changeType: isChanged ? fixture.simulatedChangeType : "none",
      latencyMs,
    });

    perSourceLatency.push({
      sourceId: src.id,
      schemeIds,
      status,
      latencyMs,
    });
  }

  const totalDurationMs = Number((performance.now() - totalStart).toFixed(3));
  const maxSourceLatencyMs = perSourceLatency.reduce(
    (max, item) => (item.latencyMs > max ? item.latencyMs : max),
    0,
  );

  const summary: SourceChangesSummary = {
    total: sources.length,
    changed: changedCount,
    unchanged: unchangedCount,
    unchecked: uncheckedCount,
  };

  const report: SourceChangesReport = {
    simulated: true,
    checkedAt,
    dataVersion: manifest.dataVersion,
    summary,
    entries,
  };

  const latencyLog: SourceCheckLatencyLog = {
    simulated: true,
    note: "Measures local simulated fixture-comparison pipeline latency only (spec §0.22.3); not real-world external polling delay.",
    dataVersion: manifest.dataVersion,
    checkedAt,
    totalDurationMs,
    maxSourceLatencyMs,
    underOneHourTargetMet: maxSourceLatencyMs < ONE_HOUR_MS,
    summary,
    perSource: perSourceLatency,
  };

  if (writeOutputs) {
    mkdirSync(dirname(outputChangesPath), { recursive: true });
    writeFileSync(outputChangesPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    mkdirSync(dirname(outputLatencyPath), { recursive: true });
    writeFileSync(outputLatencyPath, `${JSON.stringify(latencyLog, null, 2)}\n`, "utf8");
  }

  return { report, latencyLog };
}

export interface LiveSourceCheckEntry {
  sourceId: string;
  url: string;
  publisher: string;
  outcome: "ok" | "http-error" | "blocked" | "timeout" | "error" | "rejected-url";
  httpStatus: number | null;
  contentHash: string | null;
  latencyMs: number;
  error?: string;
}

export interface LiveSourceCheckReport {
  simulated: false;
  checkedAt: string;
  dataVersion: string;
  totalDurationMs: number;
  summary: {
    total: number;
    ok: number;
    blockedOrHttpError: number;
    failedOrTimeout: number;
  };
  entries: LiveSourceCheckEntry[];
}

export async function runLiveSourceCheck(options: {
  datasetDir?: string;
  timeoutMs?: number;
  concurrency?: number;
  writeOutputs?: boolean;
  outputPath?: string;
} = {}): Promise<LiveSourceCheckReport> {
  const datasetDir = resolve(options.datasetDir ?? "data/dataset");
  const timeoutMs = options.timeoutMs ?? 8000;
  const concurrency = Math.max(1, options.concurrency ?? 5);
  const writeOutputs = options.writeOutputs ?? true;
  const outputPath = resolve(options.outputPath ?? "docs/evidence/source-check-live.json");
  const checkedAt = new Date().toISOString();
  const totalStart = performance.now();

  const manifest = JSON.parse(readFileSync(join(datasetDir, "manifest.json"), "utf8")) as DatasetManifest;
  const sources = JSON.parse(readFileSync(join(datasetDir, "sources.json"), "utf8")) as Source[];

  const entries: LiveSourceCheckEntry[] = new Array(sources.length);
  let cursor = 0;

  async function checkOne(src: Source): Promise<LiveSourceCheckEntry> {
    const start = performance.now();
    if (!isPublicHttpsUrl(src.url)) {
      return {
        sourceId: src.id,
        url: src.url,
        publisher: src.publisher,
        outcome: "rejected-url",
        httpStatus: null,
        contentHash: null,
        latencyMs: Number((performance.now() - start).toFixed(1)),
        error: "URL rejected by public HTTPS SSRF guard.",
      };
    }

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const res = await fetch(src.url, {
        method: "GET",
        redirect: "follow",
        signal: ac.signal,
        headers: { "User-Agent": "Overseas-STACK2026-SourceMonitor/1.0 (+https://github.com/ITHACKITS/GDGOC-ITB)" },
      });
      const latencyMs = Number((performance.now() - start).toFixed(1));
      if (res.ok) {
        const ctype = res.headers.get("content-type") ?? "";
        const raw = ctype.includes("pdf") || ctype.includes("octet-stream")
          ? Buffer.from(await res.arrayBuffer()).toString("base64")
          : normalizeHtmlToText(await res.text());
        return {
          sourceId: src.id,
          url: src.url,
          publisher: src.publisher,
          outcome: "ok",
          httpStatus: res.status,
          contentHash: sha256Hex(raw),
          latencyMs,
        };
      }
      return {
        sourceId: src.id,
        url: src.url,
        publisher: src.publisher,
        outcome: res.status === 403 || res.status === 429 ? "blocked" : "http-error",
        httpStatus: res.status,
        contentHash: null,
        latencyMs,
      };
    } catch (err) {
      const latencyMs = Number((performance.now() - start).toFixed(1));
      const msg = err instanceof Error ? err.message : String(err);
      return {
        sourceId: src.id,
        url: src.url,
        publisher: src.publisher,
        outcome: msg.toLowerCase().includes("abort") ? "timeout" : "error",
        httpStatus: null,
        contentHash: null,
        latencyMs,
        error: msg.slice(0, 140),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function worker() {
    while (cursor < sources.length) {
      const i = cursor++;
      entries[i] = await checkOne(sources[i]);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, sources.length) }, () => worker()));

  const ok = entries.filter((e) => e.outcome === "ok").length;
  const blockedOrHttpError = entries.filter((e) => e.outcome === "blocked" || e.outcome === "http-error").length;
  const failedOrTimeout = entries.length - ok - blockedOrHttpError;
  const report: LiveSourceCheckReport = {
    simulated: false,
    checkedAt,
    dataVersion: manifest.dataVersion,
    totalDurationMs: Number((performance.now() - totalStart).toFixed(1)),
    summary: { total: entries.length, ok, blockedOrHttpError, failedOrTimeout },
    entries,
  };

  if (writeOutputs) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }
  return report;
}

async function main() {
  if (process.argv.includes("--live")) {
    const live = await runLiveSourceCheck({ writeOutputs: true });
    console.log(
      `check-sources (live): ${live.summary.ok}/${live.summary.total} HTTP 2xx OK, ${live.summary.blockedOrHttpError} blocked/HTTP error, ${live.summary.failedOrTimeout} timeout/error in ${live.totalDurationMs} ms`,
    );
    for (const e of live.entries) {
      console.log(`  [${e.outcome.toUpperCase().padEnd(10)}] ${e.sourceId} (HTTP ${e.httpStatus ?? "-"}) ${e.latencyMs} ms`);
    }
    return;
  }

  const { report, latencyLog } = runSourceCheck({ writeOutputs: true });
  console.log(
    `check-sources (simulated): ${report.summary.changed} changed, ${report.summary.unchanged} unchanged, ${report.summary.unchecked} unchecked (${report.summary.total} total) in ${latencyLog.totalDurationMs} ms (max source latency: ${latencyLog.maxSourceLatencyMs} ms)`,
  );
  for (const entry of report.entries) {
    if (entry.status !== "unchecked") {
      console.log(
        `  [${entry.status.toUpperCase().padEnd(9)}] ${entry.sourceId} -> schemes: ${entry.schemeIds.join(", ")} (${entry.latencyMs} ms)`,
      );
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  void main();
}
