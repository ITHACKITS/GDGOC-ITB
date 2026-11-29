import crypto from "node:crypto";
import dns from "node:dns/promises";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import path from "node:path";
import {
  getCatalogue,
  getProviderById,
  getRulesForScheme,
  getSourceById,
} from "@/lib/data/catalogue";
import { isRuleHumanVerified } from "@/lib/data/stamp";

export interface CustomScholarshipSource {
  id: string;
  name: string;
  provider: string;
  country: string;
  degree: string;
  url: string;
  summary: string;
  deadlineHint: string;
  fundingHint: string;
  mediaImages: string[];
  status: "active" | "archived";
  humanVerified: boolean;
  verifiedAt?: string;
  note?: string;
  discoveredAt: string;
  lastCheckedAt: string;
  httpStatus: number;
}

export interface VerificationOverride {
  humanVerified: boolean;
  verifiedAt: string;
  verifiedBy?: string;
  note?: string;
  lastCheckedAt?: string;
  httpStatus?: number;
}

export interface AdminAuditEntry {
  id: string;
  at: string;
  actor: string;
  action: "add_source" | "verify_toggle" | "update_note" | "archive_toggle" | "delete_source";
  targetId: string;
  detail: string;
}

export interface AdminSourcesStore {
  updatedAt: string;
  customSources: CustomScholarshipSource[];
  verifiedOverrides: Record<string, VerificationOverride>;
  auditLog: AdminAuditEntry[];
}

export interface AdminBuiltInSchemeRow {
  id: string;
  name: string;
  shortName: string;
  providerName: string;
  country: string;
  destinations: string[];
  degree: string;
  tier: string;
  url: string;
  domain: string;
  screenshotUrl: string;
  ruleCount: number;
  verifiedRuleCount: number;
  humanVerified: boolean;
  verifiedAt: string | null;
  note: string;
  listingNotes: string[];
  lastCheckedAt: string;
  origin: "built-in";
  status: "active";
}

export interface AdminCatalogKpis {
  shippedSchemes: number;
  heldSchemes: number;
  totalSources: number;
  totalRules: number;
  customSourcesCount: number;
  activeCustomSourcesCount: number;
  verifiedItemsCount: number;
  pendingItemsCount: number;
  verifiedRulesCount: number;
  asOf: string;
  dataVersion: string;
  updatedAt: string;
}

export interface AdminCatalogSnapshot {
  kpis: AdminCatalogKpis;
  builtInSchemes: AdminBuiltInSchemeRow[];
  customSources: CustomScholarshipSource[];
  verifiedOverrides: Record<string, VerificationOverride>;
  auditLog: AdminAuditEntry[];
}

export interface DiscoveredScholarshipPreview {
  url: string;
  canonicalUrl: string;
  domain: string;
  httpStatus: number;
  checkedAt: string;
  name: string;
  provider: string;
  country: string;
  degree: string;
  summary: string;
  deadlineHint: string;
  fundingHint: string;
  mediaImages: string[];
}

export class SsrfValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SsrfValidationError";
    this.code = code;
  }
}

const MAX_REDIRECT_HOPS = 3;
const FETCH_TIMEOUT_MS = 4500;
const MAX_RESPONSE_BYTES = 350 * 1024; // 350 KB hard cap

let memoryFallbackStore: AdminSourcesStore | null = null;

function resolveAdminStorePath(): string {
  const cwd = process.cwd();
  const explicit = process.env.OVERSEAS_DATA_DIR?.trim();
  if (explicit) return path.join(explicit, "admin-sources.json");
  const rootDataDir = path.join(cwd, "data", "dataset");
  if (existsSync(/* turbopackIgnore: true */ rootDataDir)) {
    return path.join(cwd, "data", "admin-sources.json");
  }
  const parentDataDir = path.resolve(cwd, "..", "data", "dataset");
  if (existsSync(/* turbopackIgnore: true */ parentDataDir)) {
    return path.resolve(cwd, "..", "data", "admin-sources.json");
  }
  return path.join(cwd, "data", "admin-sources.json");
}

const FORBIDDEN_RECORD_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function createEmptyStore(): AdminSourcesStore {
  return {
    updatedAt: new Date().toISOString(),
    customSources: [],
    verifiedOverrides: {},
    auditLog: [],
  };
}

function sanitizeStoreShape(raw: unknown): AdminSourcesStore {
  if (!raw || typeof raw !== "object") {
    return createEmptyStore();
  }
  const obj = raw as Record<string, unknown>;
  const customSources = Array.isArray(obj.customSources)
    ? (obj.customSources.filter(
        (item) =>
          item &&
          typeof item === "object" &&
          typeof (item as Record<string, unknown>).id === "string" &&
          typeof (item as Record<string, unknown>).url === "string",
      ) as CustomScholarshipSource[])
    : [];

  const verifiedOverrides: Record<string, VerificationOverride> = Object.create(null);
  if (obj.verifiedOverrides && typeof obj.verifiedOverrides === "object") {
    for (const [key, value] of Object.entries(
      obj.verifiedOverrides as Record<string, unknown>,
    )) {
      if (FORBIDDEN_RECORD_KEYS.has(key)) continue;
      if (
        value &&
        typeof value === "object" &&
        typeof (value as Record<string, unknown>).humanVerified === "boolean"
      ) {
        const rec = value as Record<string, unknown>;
        verifiedOverrides[key] = {
          humanVerified: Boolean(rec.humanVerified),
          verifiedAt:
            typeof rec.verifiedAt === "string"
              ? rec.verifiedAt
              : new Date().toISOString(),
          ...(typeof rec.verifiedBy === "string" && rec.verifiedBy.trim()
            ? { verifiedBy: rec.verifiedBy.trim().slice(0, 100) }
            : {}),
          ...(typeof rec.note === "string" && rec.note.trim()
            ? { note: rec.note.trim().slice(0, 300) }
            : {}),
          ...(typeof rec.lastCheckedAt === "string"
            ? { lastCheckedAt: rec.lastCheckedAt }
            : {}),
          ...(typeof rec.httpStatus === "number"
            ? { httpStatus: rec.httpStatus }
            : {}),
        };
      }
    }
  }

  const auditLog = Array.isArray(obj.auditLog)
    ? (obj.auditLog
        .filter(
          (entry) =>
            entry &&
            typeof entry === "object" &&
            typeof (entry as Record<string, unknown>).id === "string" &&
            typeof (entry as Record<string, unknown>).action === "string",
        )
        .slice(0, 50) as AdminAuditEntry[])
    : [];

  return {
    updatedAt:
      typeof obj.updatedAt === "string" ? obj.updatedAt : new Date().toISOString(),
    customSources,
    verifiedOverrides: { ...verifiedOverrides },
    auditLog,
  };
}

function pushAudit(
  store: AdminSourcesStore,
  entry: Omit<AdminAuditEntry, "id" | "at">,
): void {
  store.auditLog = [
    {
      id: `aud-${crypto.randomBytes(5).toString("hex")}`,
      at: new Date().toISOString(),
      ...entry,
    },
    ...(store.auditLog ?? []),
  ].slice(0, 50);
}

export async function readAdminSourcesStore(): Promise<AdminSourcesStore> {
  const storePath = resolveAdminStorePath();
  try {
    const raw = await fs.readFile(storePath, "utf-8");
    const parsed = sanitizeStoreShape(JSON.parse(raw));
    memoryFallbackStore = parsed;
    return parsed;
  } catch {
    if (memoryFallbackStore) {
      return structuredClone(memoryFallbackStore);
    }
    return createEmptyStore();
  }
}

export async function writeAdminSourcesStore(store: AdminSourcesStore): Promise<void> {
  const next: AdminSourcesStore = {
    ...store,
    updatedAt: new Date().toISOString(),
  };
  memoryFallbackStore = structuredClone(next);
  const storePath = resolveAdminStorePath();
  try {
    await fs.mkdir(path.dirname(storePath), { recursive: true });
    await fs.writeFile(storePath, JSON.stringify(next, null, 2), "utf-8");
  } catch {
    // Read-only filesystem fallback (e.g. serverless deployment): memoryFallbackStore stays active
  }
}

export async function listActiveCustomSources(): Promise<CustomScholarshipSource[]> {
  const store = await readAdminSourcesStore();
  return store.customSources.filter((s) => s.status === "active");
}

function isBlockedIpv4(ip: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!match) return true;
  const parts = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
    Number(match[4]),
  ];
  if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 private
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 carrier-grade NAT
  if (a === 192 && b === 0 && parts[2] === 0) return true; // IETF protocol assignments
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && parts[2] === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && parts[2] === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast & reserved
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!ip) return true;

  // Strip zone index if any (e.g. fe80::1%eth0)
  const cleanIp = ip.split("%")[0];

  if (!cleanIp.includes(":")) {
    return isBlockedIpv4(cleanIp);
  }

  // IPv6 loopback / unspecified
  if (cleanIp === "::" || cleanIp === "::1" || cleanIp === "0:0:0:0:0:0:0:1" || cleanIp === "0:0:0:0:0:0:0:0") {
    return true;
  }

  // IPv4-mapped IPv6 (::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (cleanIp.startsWith("::ffff:")) {
    const mapped = cleanIp.slice(7);
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(mapped)) {
      return isBlockedIpv4(mapped);
    }
    const hexParts = mapped.split(":");
    if (hexParts.length === 2) {
      const hi = parseInt(hexParts[0], 16);
      const lo = parseInt(hexParts[1], 16);
      if (!Number.isNaN(hi) && !Number.isNaN(lo)) {
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isBlockedIpv4(ipv4);
      }
    }
    return true;
  }

  // Extract leading 16-bit group
  const firstGroup = cleanIp.split(":")[0] || "0";
  const firstVal = parseInt(firstGroup, 16);
  if (Number.isNaN(firstVal)) return true;

  // fc00::/7 Unique Local Address (fc00..fdff)
  if ((firstVal & 0xfe00) === 0xfc00) return true;
  // fe80::/10 Link-Local (fe80..febf)
  if ((firstVal & 0xffc0) === 0xfe80) return true;
  // fec0::/10 Deprecated Site-Local
  if ((firstVal & 0xffc0) === 0xfec0) return true;
  // ff00::/8 Multicast
  if ((firstVal & 0xff00) === 0xff00) return true;
  // 0000::/8 Reserved / unspecified
  if ((firstVal & 0xff00) === 0x0000) return true;

  return false;
}

export function validateSafePublicUrl(rawUrl: string, baseUrl?: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new SsrfValidationError("EMPTY_URL", "Enter an official HTTPS scholarship URL.");
  }

  let parsed: URL;
  try {
    parsed = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
  } catch {
    throw new SsrfValidationError(
      "INVALID_URL",
      "Could not inspect that link. Enter a valid public HTTPS scholarship page.",
    );
  }

  if (parsed.protocol !== "https:") {
    throw new SsrfValidationError(
      "HTTPS_REQUIRED",
      "Only public HTTPS scholarship links are allowed.",
    );
  }

  if (parsed.username || parsed.password) {
    throw new SsrfValidationError(
      "CREDENTIALS_FORBIDDEN",
      "Links with embedded credentials are not allowed.",
    );
  }

  if (parsed.port !== "" && parsed.port !== "443") {
    throw new SsrfValidationError(
      "PORT_FORBIDDEN",
      "Only standard HTTPS port 443 links are allowed.",
    );
  }

  const normalizedHost = parsed.hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.+$/, "");

  if (
    !normalizedHost ||
    normalizedHost === "localhost" ||
    normalizedHost.endsWith(".localhost") ||
    normalizedHost.endsWith(".local") ||
    normalizedHost.endsWith(".internal") ||
    normalizedHost.endsWith(".home.arpa") ||
    normalizedHost === "metadata.google.internal" ||
    normalizedHost === "metadata" ||
    /^\d+$/.test(normalizedHost) ||
    !normalizedHost.includes(".") ||
    normalizedHost.includes(":")
  ) {
    throw new SsrfValidationError(
      "HOST_BLOCKED",
      "Private, loopback, or internal hostnames are blocked.",
    );
  }

  // Reject raw IPv4 addresses directly if private/reserved
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(normalizedHost) && isBlockedIpv4(normalizedHost)) {
    throw new SsrfValidationError(
      "IP_BLOCKED",
      "Private or reserved IP addresses are blocked.",
    );
  }

  // Canonicalize stripped trailing dot on hostname
  parsed.hostname = normalizedHost;
  return parsed;
}

async function assertPublicDnsResolution(
  hostname: string,
): Promise<{ address: string; family: 4 | 6 }> {
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) {
    if (isBlockedIpv4(hostname)) {
      throw new SsrfValidationError("IP_BLOCKED", "Private or reserved IP addresses are blocked.");
    }
    return { address: hostname, family: 4 };
  }

  let records: Array<{ address: string; family: number }>;
  try {
    records = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new SsrfValidationError(
      "DNS_LOOKUP_FAILED",
      "Could not resolve that domain name. Verify the official URL and try again.",
    );
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new SsrfValidationError(
      "DNS_NO_RECORDS",
      "Domain did not resolve to any public network address.",
    );
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new SsrfValidationError(
        "PRIVATE_DNS_BLOCKED",
        "That link resolves to a private or internal network address and was blocked.",
      );
    }
  }

  const chosen = records[0];
  return {
    address: chosen.address,
    family: chosen.family === 6 ? 6 : 4,
  };
}

/**
 * IP-pinned HTTP(S) GET preventing DNS-rebinding TOCTOU between DNS validation and TCP connect.
 * Preserves TLS SNI (`servername`) and Host header while strictly enforcing byte cap and timeout.
 */
function pinnedPublicGet(
  targetUrl: URL,
  pinned: { address: string; family: 4 | 6 },
  signal: AbortSignal,
  maxBytes: number,
): Promise<{ status: number; headers: Headers; bodyText: string }> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finishResolve = (val: { status: number; headers: Headers; bodyText: string }) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const finishReject = (err: unknown) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    const isHttps = targetUrl.protocol === "https:";
    const mod = isHttps ? https : http;
    const req = mod.request(
      {
        protocol: targetUrl.protocol,
        hostname: targetUrl.hostname,
        port: targetUrl.port || (isHttps ? 443 : 80),
        path: `${targetUrl.pathname}${targetUrl.search}`,
        method: "GET",
        signal,
        headers: {
          Host: targetUrl.host,
          "User-Agent": "OverseasCatalogInspector/1.0 (+https://overseas.id)",
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
          "Accept-Encoding": "identity",
        },
        ...(isHttps ? { servername: targetUrl.hostname } : {}),
        lookup: (_host, opts, cb) => {
          if (opts && typeof opts === "object" && "all" in opts && opts.all) {
            (cb as (err: NodeJS.ErrnoException | null, addresses: Array<{ address: string; family: number }>) => void)(
              null,
              [{ address: pinned.address, family: pinned.family }],
            );
            return;
          }
          cb(null, pinned.address, pinned.family);
        },
      },
      (res) => {
        const respHeaders = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (typeof v === "string") respHeaders.set(k, v);
          else if (Array.isArray(v)) respHeaders.set(k, v.join(", "));
        }
        const status = res.statusCode ?? 0;
        const chunks: Buffer[] = [];
        let total = 0;
        let ended = false;
        let capped = false;

        res.on("data", (chunk: Buffer) => {
          const remaining = maxBytes - total;
          if (remaining <= 0) {
            capped = true;
            res.destroy();
            return;
          }
          if (chunk.length > remaining) {
            chunks.push(chunk.subarray(0, remaining));
            total += remaining;
            capped = true;
            res.destroy();
            return;
          }
          chunks.push(chunk);
          total += chunk.length;
        });
        res.on("end", () => {
          ended = true;
          finishResolve({
            status,
            headers: respHeaders,
            bodyText: Buffer.concat(chunks).toString("utf8"),
          });
        });
        res.on("close", () => {
          if (signal.aborted) {
            finishReject(signal.reason ?? new Error("FETCH_ABORTED"));
            return;
          }
          if (ended || capped) {
            finishResolve({
              status,
              headers: respHeaders,
              bodyText: Buffer.concat(chunks).toString("utf8"),
            });
          } else {
            finishReject(new Error("PREMATURE_STREAM_CLOSE"));
          }
        });
        res.on("error", finishReject);
      },
    );
    req.on("error", finishReject);
    req.end();
  });
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code <= 126
        ? String.fromCharCode(code)
        : " ";
    })
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

function readTagAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`,
    "i",
  );
  const m = re.exec(tag);
  const val = m?.[1] ?? m?.[2] ?? m?.[3] ?? "";
  return val.trim() ? decodeHtmlEntities(val) : null;
}

function extractMetaMap(html: string): {
  title: string;
  ogTitle: string;
  description: string;
  ogDescription: string;
  siteName: string;
  images: string[];
} {
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]) : "";
  let ogTitle = "";
  let description = "";
  let ogDescription = "";
  let siteName = "";
  const images: string[] = [];

  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const name = (readTagAttr(tag, "name") ?? "").toLowerCase();
    const prop = (readTagAttr(tag, "property") ?? "").toLowerCase();
    const content = readTagAttr(tag, "content") ?? "";
    if (!content) continue;

    if (prop === "og:title" && !ogTitle) ogTitle = content;
    else if (prop === "og:description" && !ogDescription) ogDescription = content;
    else if (name === "description" && !description) description = content;
    else if (prop === "og:site_name" && !siteName) siteName = content;
    else if (
      prop === "og:image" ||
      prop === "og:image:secure_url" ||
      name === "twitter:image" ||
      name === "twitter:image:src"
    ) {
      images.push(content);
    }
  }

  return { title, ogTitle, description, ogDescription, siteName, images };
}

function inferCountryFromContent(text: string, hostname: string): string {
  const host = hostname.toLowerCase();
  if (host.endsWith(".go.id") || host.endsWith(".ac.id") || /\blpdp|indonesia\b/i.test(text)) {
    return "ID";
  }
  if (host.endsWith(".ac.uk") || host.endsWith(".gov.uk") || /\bchevening|united\s+kingdom|britain\b/i.test(text)) {
    return "GB";
  }
  if (host.endsWith(".go.jp") || host.endsWith(".ac.jp") || /\bmext|japan\b/i.test(text)) {
    return "JP";
  }
  if (host.endsWith(".de") || /\bdaad|germany|deutschland\b/i.test(text)) {
    return "DE";
  }
  if (host.endsWith(".gov.au") || host.endsWith(".edu.au") || /\baustralia\s+awards|australia\b/i.test(text)) {
    return "AU";
  }
  if (host.endsWith(".gov") || host.endsWith(".edu") || /\bfulbright|united\s+states\b/i.test(text)) {
    return "US";
  }
  if (host.endsWith(".nl") || /\bnetherlands|holland|studyinnl\b/i.test(text)) {
    return "NL";
  }
  if (host.endsWith(".go.kr") || /\bgks|korea\b/i.test(text)) {
    return "KR";
  }
  if (host.endsWith(".govt.nz") || /\bmanaaki|new\s+zealand\b/i.test(text)) {
    return "NZ";
  }
  if (host.endsWith(".eu") || /\berasmus|european\s+union\b/i.test(text)) {
    return "EU";
  }
  if (host.endsWith(".hu") || /\bstipendium\s+hungaricum|hungary\b/i.test(text)) {
    return "HU";
  }
  if (host.endsWith(".gov.tr") || /\bturkiye\s+burslari|turkey\b/i.test(text)) {
    return "TR";
  }
  return "GLOBAL";
}

function inferDegreeFromContent(text: string): string {
  const hasMaster = /\b(?:master(?:'s)?|magister|m\.?sc|mba|postgraduate|s2)\b/i.test(text);
  const hasPhd = /\b(?:ph\.?d|doctoral|doctorate|doktor|research\s+degree|s3)\b/i.test(text);
  const hasBachelor = /\b(?:undergraduate|bachelor(?:'s)?|sarjana|s1)\b/i.test(text);
  if (hasMaster && hasPhd) return "Master / PhD";
  if (hasPhd) return "PhD";
  if (hasMaster) return "Master";
  if (hasBachelor) return "Bachelor";
  return "Master / PhD";
}

function inferDeadlineHint(text: string): string {
  const m = text.match(
    /\b(?:deadline|closes?|closing\s+date|apply\s+by|applications?\s+(?:open|close))\s*[:=-]?\s*([A-Za-z0-9,\s/-]{4,48})/i,
  );
  if (m && m[1]) {
    return m[1].replace(/\s+/g, " ").trim().slice(0, 64);
  }
  return "Check official portal for current intake dates";
}

function inferFundingHint(text: string): string {
  const perks: string[] = [];
  if (/\b(?:full\s+tuition|tuition\s+(?:fee|waiver|covered)|fully\s+funded)\b/i.test(text)) {
    perks.push("Tuition coverage");
  }
  if (/\b(?:stipend|living\s+allowance|monthly\s+allowance)\b/i.test(text)) {
    perks.push("Living stipend");
  }
  if (/\b(?:airfare|return\s+flight|travel\s+allowance|economy\s+ticket)\b/i.test(text)) {
    perks.push("Travel / airfare");
  }
  if (/\b(?:health\s+insurance|medical\s+coverage|visa\s+fee)\b/i.test(text)) {
    perks.push("Health / visa support");
  }
  return perks.length > 0 ? perks.join(", ") : "Verify funding terms on official portal";
}

export async function discoverScholarshipFromUrl(
  rawUrl: string,
): Promise<DiscoveredScholarshipPreview> {
  let currentUrl = validateSafePublicUrl(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    let response: { status: number; headers: Headers; bodyText: string } | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const pinned = await assertPublicDnsResolution(currentUrl.hostname);

      response = await pinnedPublicGet(
        currentUrl,
        pinned,
        controller.signal,
        MAX_RESPONSE_BYTES,
      );

      if (
        response.status === 301 ||
        response.status === 302 ||
        response.status === 303 ||
        response.status === 307 ||
        response.status === 308
      ) {
        const location = response.headers.get("location");
        if (!location) break;
        if (hop === MAX_REDIRECT_HOPS) {
          throw new SsrfValidationError(
            "TOO_MANY_REDIRECTS",
            "That link redirected too many times (maximum 3 hops).",
          );
        }
        currentUrl = validateSafePublicUrl(location, currentUrl.toString());
        continue;
      }

      break;
    }

    if (!response) {
      throw new SsrfValidationError("FETCH_FAILED", "No response returned by remote server.");
    }

    const html = response.bodyText;
    const meta = extractMetaMap(html);

    const safeImages: string[] = [];
    const seenImages = new Set<string>();
    for (const rawImg of meta.images) {
      try {
        const imgUrl = validateSafePublicUrl(rawImg, currentUrl.toString()).toString();
        const lower = imgUrl.toLowerCase();
        if (
          lower.endsWith(".svg") ||
          lower.endsWith(".ico") ||
          lower.includes("favicon") ||
          lower.includes("1x1")
        ) {
          continue;
        }
        if (!seenImages.has(imgUrl) && safeImages.length < 3) {
          seenImages.add(imgUrl);
          safeImages.push(imgUrl);
        }
      } catch {
        // Ignore unsafe or malformed image URLs
      }
    }

    const bodySnippet = decodeHtmlEntities(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " "),
    ).slice(0, 3000);

    const combinedSignal = [meta.ogTitle, meta.title, meta.ogDescription, meta.description, bodySnippet]
      .filter(Boolean)
      .join(" ");

    const rawName = (meta.ogTitle || meta.title || currentUrl.hostname)
      .replace(/\s*[|:]\s*[^|:]{2,40}$/, "")
      .trim()
      .slice(0, 120);

    const provider = (meta.siteName || currentUrl.hostname.replace(/^www\./, "")).slice(0, 80);
    const summary = (
      meta.ogDescription ||
      meta.description ||
      bodySnippet.slice(0, 220) ||
      `Official scholarship resource published at ${currentUrl.hostname}.`
    ).slice(0, 320);

    return {
      url: rawUrl.trim(),
      canonicalUrl: currentUrl.toString(),
      domain: currentUrl.hostname.replace(/^www\./, ""),
      httpStatus: response.status,
      checkedAt: new Date().toISOString(),
      name: rawName || currentUrl.hostname,
      provider,
      country: inferCountryFromContent(combinedSignal, currentUrl.hostname),
      degree: inferDegreeFromContent(combinedSignal),
      summary,
      deadlineHint: inferDeadlineHint(combinedSignal),
      fundingHint: inferFundingHint(combinedSignal),
      mediaImages: safeImages,
    };
  } catch (err) {
    if (err instanceof SsrfValidationError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new SsrfValidationError(
        "FETCH_TIMEOUT",
        "The scholarship page took longer than 4.5 seconds to respond.",
      );
    }
    throw new SsrfValidationError(
      "FETCH_UNREACHABLE",
      "Could not reach that scholarship page. Check that the HTTPS URL is public and online.",
    );
  } finally {
    clearTimeout(timeout);
  }
}

function formatDegreeLabel(level: string): string {
  switch (level) {
    case "master":
      return "Master";
    case "doctoral":
      return "PhD";
    case "master_doctoral":
      return "Master / PhD";
    case "bachelor":
      return "Bachelor";
    case "non_degree":
      return "Non-degree";
    default:
      return "All levels";
  }
}

export async function getAdminCatalogSnapshot(): Promise<AdminCatalogSnapshot> {
  const catalogue = getCatalogue();
  const store = await readAdminSourcesStore();

  let verifiedRulesCount = 0;

  const builtInSchemes: AdminBuiltInSchemeRow[] = catalogue.schemes.map((scheme) => {
    const provider = getProviderById(scheme.providerId);
    const rules = getRulesForScheme(scheme.id);
    const firstSource = rules[0] ? getSourceById(rules[0].sourceId) : undefined;
    const override = store.verifiedOverrides[scheme.id];
    const staticVerifiedRules = rules.filter((r) => isRuleHumanVerified(r)).length;
    const effectiveVerifiedRules = override?.humanVerified
      ? Math.max(staticVerifiedRules, rules.length)
      : staticVerifiedRules;
    verifiedRulesCount += effectiveVerifiedRules;

    const url = scheme.officialUrl ?? firstSource?.url ?? "";
    let domain = provider?.officialDomains[0] ?? "";
    if (!domain && url) {
      try {
        domain = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        domain = "";
      }
    }

    const humanVerified =
      override !== undefined
        ? override.humanVerified
        : rules.length > 0 && staticVerifiedRules === rules.length;

    return {
      id: scheme.id,
      name: scheme.name,
      shortName: scheme.shortName,
      providerName: provider?.name ?? scheme.providerId,
      country: scheme.destinations.join(" / "),
      destinations: [...scheme.destinations],
      degree: formatDegreeLabel(scheme.level),
      tier: scheme.tier,
      url,
      domain,
      screenshotUrl: `/images/sources/${scheme.id}.webp`,
      ruleCount: rules.length,
      verifiedRuleCount: effectiveVerifiedRules,
      humanVerified,
      verifiedAt: override?.humanVerified ? override.verifiedAt : null,
      note: override?.note ?? "",
      listingNotes: [...scheme.listingNotes],
      lastCheckedAt: override?.lastCheckedAt ?? firstSource?.readAt ?? catalogue.manifest.asOf,
      origin: "built-in",
      status: "active",
    };
  });

  const verifiedBuiltInCount = builtInSchemes.filter((s) => s.humanVerified).length;
  const verifiedCustomCount = store.customSources.filter((s) => s.humanVerified).length;
  const totalTrackedItems = builtInSchemes.length + store.customSources.length;
  const verifiedItemsCount = verifiedBuiltInCount + verifiedCustomCount;

  return {
    kpis: {
      shippedSchemes: catalogue.manifest.shippedSchemeCount,
      heldSchemes: catalogue.manifest.heldSchemeCount,
      totalSources: catalogue.sources.length,
      totalRules: catalogue.rules.length,
      customSourcesCount: store.customSources.length,
      activeCustomSourcesCount: store.customSources.filter((s) => s.status === "active").length,
      verifiedItemsCount,
      pendingItemsCount: Math.max(0, totalTrackedItems - verifiedItemsCount),
      verifiedRulesCount,
      asOf: catalogue.manifest.asOf,
      dataVersion: catalogue.manifest.dataVersion,
      updatedAt: store.updatedAt,
    },
    builtInSchemes,
    customSources: store.customSources,
    verifiedOverrides: store.verifiedOverrides,
    auditLog: store.auditLog ?? [],
  };
}

export async function upsertCustomSource(input: {
  url: string;
  name: string;
  provider?: string;
  country?: string;
  degree?: string;
  summary?: string;
  deadlineHint?: string;
  fundingHint?: string;
  mediaImages?: string[];
  httpStatus?: number;
  humanVerified?: boolean;
  note?: string;
  actor?: string;
}): Promise<CustomScholarshipSource> {
  const safeUrl = validateSafePublicUrl(input.url);
  const store = await readAdminSourcesStore();
  const now = new Date().toISOString();

  const safeMedia: string[] = [];
  if (Array.isArray(input.mediaImages)) {
    for (const img of input.mediaImages.slice(0, 3)) {
      if (typeof img !== "string") continue;
      try {
        safeMedia.push(validateSafePublicUrl(img).toString());
      } catch {
        // Ignore unsafe URL
      }
    }
  }

  const normalizedUrl = safeUrl.toString();
  const existingIdx = store.customSources.findIndex((s) => s.url === normalizedUrl);
  const id =
    existingIdx >= 0
      ? store.customSources[existingIdx].id
      : `custom-${crypto.createHash("sha256").update(normalizedUrl).digest("hex").slice(0, 10)}`;

  const record: CustomScholarshipSource = {
    id,
    name: input.name.trim().slice(0, 120) || safeUrl.hostname,
    provider: (input.provider?.trim() || safeUrl.hostname.replace(/^www\./, "")).slice(0, 80),
    country: (input.country?.trim().toUpperCase() || "GLOBAL").slice(0, 20),
    degree: (input.degree?.trim() || "Master / PhD").slice(0, 40),
    url: normalizedUrl,
    summary: (
      input.summary?.trim() ||
      `Admin-discovered scholarship source at ${safeUrl.hostname}.`
    ).slice(0, 400),
    deadlineHint: (
      input.deadlineHint?.trim() || "Check official portal for current intake dates"
    ).slice(0, 120),
    fundingHint: (
      input.fundingHint?.trim() || "Verify funding terms on official portal"
    ).slice(0, 160),
    mediaImages: safeMedia,
    status: "active",
    humanVerified: Boolean(input.humanVerified),
    ...(input.humanVerified ? { verifiedAt: now } : {}),
    ...(input.note?.trim() ? { note: input.note.trim().slice(0, 300) } : {}),
    discoveredAt:
      existingIdx >= 0 ? store.customSources[existingIdx].discoveredAt : now,
    lastCheckedAt: now,
    httpStatus: typeof input.httpStatus === "number" ? input.httpStatus : 200,
  };

  if (existingIdx >= 0) {
    store.customSources[existingIdx] = record;
  } else {
    store.customSources.unshift(record);
  }

  pushAudit(store, {
    actor: input.actor ?? "admin",
    action: "add_source",
    targetId: record.id,
    detail: `Published ${record.name} (${safeUrl.hostname})`,
  });

  await writeAdminSourcesStore(store);
  return record;
}

export async function updateSourceVerificationOrStatus(input: {
  id: string;
  humanVerified?: boolean;
  note?: string;
  status?: "active" | "archived";
  name?: string;
  country?: string;
  degree?: string;
  summary?: string;
  deadlineHint?: string;
  fundingHint?: string;
  actor?: string;
}): Promise<AdminSourcesStore> {
  if (FORBIDDEN_RECORD_KEYS.has(input.id)) {
    throw new SsrfValidationError("INVALID_ID", "Invalid source identifier.");
  }
  const store = await readAdminSourcesStore();
  const now = new Date().toISOString();
  const customIdx = store.customSources.findIndex((s) => s.id === input.id);

  if (customIdx >= 0) {
    const prev = store.customSources[customIdx];
    const nextVerified =
      typeof input.humanVerified === "boolean"
        ? input.humanVerified
        : prev.humanVerified;
    store.customSources[customIdx] = {
      ...prev,
      ...(typeof input.name === "string" && input.name.trim()
        ? { name: input.name.trim().slice(0, 120) }
        : {}),
      ...(typeof input.country === "string" && input.country.trim()
        ? { country: input.country.trim().toUpperCase().slice(0, 20) }
        : {}),
      ...(typeof input.degree === "string" && input.degree.trim()
        ? { degree: input.degree.trim().slice(0, 40) }
        : {}),
      ...(typeof input.summary === "string" && input.summary.trim()
        ? { summary: input.summary.trim().slice(0, 400) }
        : {}),
      ...(typeof input.deadlineHint === "string" && input.deadlineHint.trim()
        ? { deadlineHint: input.deadlineHint.trim().slice(0, 120) }
        : {}),
      ...(typeof input.fundingHint === "string" && input.fundingHint.trim()
        ? { fundingHint: input.fundingHint.trim().slice(0, 160) }
        : {}),
      ...(input.status === "active" || input.status === "archived"
        ? { status: input.status }
        : {}),
      humanVerified: nextVerified,
      verifiedAt: nextVerified ? now : undefined,
      ...(typeof input.note === "string" ? { note: input.note.trim().slice(0, 300) } : {}),
      lastCheckedAt: now,
    };
  } else {
    const prev = store.verifiedOverrides[input.id];
    const nextVerified =
      typeof input.humanVerified === "boolean"
        ? input.humanVerified
        : prev?.humanVerified ?? false;
    store.verifiedOverrides[input.id] = {
      ...(prev ?? {}),
      humanVerified: nextVerified,
      verifiedAt: now,
      verifiedBy: input.actor ?? "admin",
      lastCheckedAt: now,
      ...(typeof input.note === "string" ? { note: input.note.trim().slice(0, 300) } : {}),
    };
  }

  pushAudit(store, {
    actor: input.actor ?? "admin",
    action:
      typeof input.humanVerified === "boolean"
        ? "verify_toggle"
        : input.status
          ? "archive_toggle"
          : "update_note",
    targetId: input.id,
    detail:
      typeof input.humanVerified === "boolean"
        ? `Marked ${input.id} as ${input.humanVerified ? "verified" : "unverified"}`
        : input.status
          ? `Set ${input.id} status to ${input.status}`
          : `Updated reviewer note for ${input.id}`,
  });

  await writeAdminSourcesStore(store);
  return store;
}

export async function deleteCustomSource(
  id: string,
  actor = "admin",
): Promise<{ deleted: boolean; store: AdminSourcesStore }> {
  const store = await readAdminSourcesStore();
  const before = store.customSources.length;
  store.customSources = store.customSources.filter((s) => s.id !== id);
  const deleted = store.customSources.length < before;
  if (deleted) {
    pushAudit(store, {
      actor,
      action: "delete_source",
      targetId: id,
      detail: `Removed custom source ${id}`,
    });
    await writeAdminSourcesStore(store);
  }
  return { deleted, store };
}
