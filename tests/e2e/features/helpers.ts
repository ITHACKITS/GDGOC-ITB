import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

export const BASE = "http://localhost:3100";
export const ROOT = path.resolve(__dirname, "../../..");
export const ADMIN_EMAIL = "e2e-admin@overseas.test";
export const ADMIN_PASSWORD = "E2e-Admin-Pass-2026";
export const GOOD_PASSWORD = "Passw0rdOK1";
export const DEMO_EMAIL = "arya@overseas.id";
export const DEMO_PASSWORD = "Overseas2026!";

let ipSeq = 0;
/** Unique client IP per call: the e2e server trusts x-real-ip (OVERSEAS_TRUST_PROXY=1), so each test gets its own rate-limit bucket. */
export function freshIp(): string {
  ipSeq += 1;
  const r = Math.floor(Math.random() * 250) + 1;
  return `10.${(process.pid % 250) + 1}.${r}.${(ipSeq % 250) + 1}`;
}

export const uniqueEmail = (tag = "u") => `${tag}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@example.test`;

interface ApiResult {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any;
  text: string;
  headers: Record<string, string>;
}

export interface Api {
  ip: string;
  cookie: string;
  post: (p: string, body: unknown, extraHeaders?: Record<string, string>) => Promise<ApiResult>;
  get: (p: string, extraHeaders?: Record<string, string>) => Promise<ApiResult>;
}

async function toResult(res: Awaited<ReturnType<APIRequestContext["get"]>>): Promise<ApiResult> {
  const text = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not json */
  }
  return { status: res.status(), json, text, headers: res.headers() };
}

export async function makeApi(request: APIRequestContext, opts: { cookie?: string; ip?: string } = {}): Promise<Api> {
  const ip = opts.ip ?? freshIp();
  const api: Api = {
    ip,
    cookie: opts.cookie ?? "",
    async post(p, body, extra = {}) {
      const res = await request.post(p, {
        headers: { "content-type": "application/json", origin: BASE, "x-real-ip": ip, ...(api.cookie ? { cookie: api.cookie } : {}), ...extra },
        data: typeof body === "string" ? Buffer.from(body) : JSON.stringify(body),
        maxRedirects: 0,
      });
      return toResult(res);
    },
    async get(p, extra = {}) {
      const res = await request.get(p, { headers: { "x-real-ip": ip, ...(api.cookie ? { cookie: api.cookie } : {}), ...extra }, maxRedirects: 0 });
      return toResult(res);
    },
  };
  return api;
}

export async function registerApi(request: APIRequestContext, name = "E2E Tester"): Promise<Api & { email: string }> {
  const api = await makeApi(request);
  const email = uniqueEmail("reg");
  const r = await api.post("/api/auth/register", { fullName: name, email, password: GOOD_PASSWORD });
  expect(r.status, r.text).toBe(201);
  const setCookie = r.headers["set-cookie"] ?? "";
  api.cookie = setCookie.split(";")[0];
  expect(api.cookie).toMatch(/^overseas_session=/);
  return Object.assign(api, { email });
}

/** Cookie header value for the admin session cookie(s) out of a login response. */
export function adminCookieFrom(setCookieHeader: string): string {
  return setCookieHeader
    .split(/\n|,(?=\s*overseas_)/)
    .map((c) => c.trim().split(";")[0])
    .filter((c) => /admin/i.test(c.split("=")[0] ?? ""))
    .join("; ");
}

export function fixture(rel: string): Buffer {
  return readFileSync(path.join(ROOT, "tests", "fixtures", rel));
}
export const fixturePath = (rel: string) => path.join(ROOT, "tests", "fixtures", rel);

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".png": "image/png",
  ".txt": "text/plain",
  ".md": "text/markdown",
};
export const mimeFor = (file: string) => MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";

export function cvBody(file: string, extra: Record<string, unknown> = {}) {
  const ext = path.extname(file).toLowerCase();
  const buf = fixture(file);
  const body: Record<string, unknown> = { consent: true, lang: "en", fileName: path.basename(file), mimeType: mimeFor(file), round: 1, ...extra };
  if (ext === ".txt" || ext === ".md") body.rawText = buf.toString("utf8");
  else body.fileBase64 = `data:${mimeFor(file)};base64,${buf.toString("base64")}`;
  return body;
}

/** Answer text per follow-up question id, used by the API and UI drivers. */
export const ANSWERS: Record<string, string> = {
  destination: "UK",
  degreeAndYear: "Master 2027",
  gpa: "3.5",
  citizenship: "WNI",
  birthDate: "1999-05-01",
  scholarshipCriterion: "umum",
  workYears: "2",
  graduationYear: "2023",
  studyLocation: "overseas",
  hasLoA: "no",
  englishScore: "IELTS 7.0",
  testDate: "Not sure",
  testIssuedDate: "Not sure",
  lowestBand: "Not sure",
};

export interface SseEvent {
  type: string;
  [k: string]: unknown;
}
export function parseSse(text: string): SseEvent[] {
  return [...text.matchAll(/^data: (.*)$/gm)].flatMap((m) => {
    try {
      return [JSON.parse(m[1]) as SseEvent];
    } catch {
      return [];
    }
  });
}

/** Browser-side registration: the cookie lands in the browser jar, the account marker in localStorage. */
export async function registerInBrowser(_context: BrowserContext, page: Page, name = "Browser Tester") {
  const email = uniqueEmail("ui");
  await page.goto("/login");
  const status = await page.evaluate(
    async ({ name, email, password }) => {
      const r = await fetch("/api/auth/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fullName: name, email, password }) });
      return r.status;
    },
    { name, email, password: GOOD_PASSWORD },
  );
  expect(status).toBe(201);
  await page.evaluate(({ name, email }) => localStorage.setItem("overseas.account", JSON.stringify({ displayName: name, email, signedInAt: new Date().toISOString() })), { name, email });
  return email;
}
