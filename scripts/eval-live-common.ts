/**
 * Shared helpers for the W5 live-LLM evals. Safety rails:
 *  - GEMINI_API_KEY is parsed out of .env.local (only that key), put in process.env, never printed or written anywhere.
 *  - Every Gemini request goes through a counting fetch wrapper with a hard global budget (persisted in a file outside the repo)
 *    so the 300-call cap holds across scripts and processes. When the budget is reached the wrapper throws.
 *  - assertFixturePath() refuses any input path that is not under tests/fixtures/ (the real CVs in CV/ are PII).
 *  - Simulation modes (500, 429, hang, garbage, slow) never reach the network and do not consume budget.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "..");
export const FIXTURES_ROOT = path.join(ROOT, "tests", "fixtures");
export const BUDGET_FILE = process.env.EVAL_BUDGET_FILE ?? path.join(os.tmpdir(), "overseas-w5-live-budget.json");
export const BUDGET_LIMIT = Number(process.env.EVAL_BUDGET_LIMIT ?? 290);

export function assertFixturePath(p: string): string {
  const abs = path.resolve(p);
  const rel = path.relative(FIXTURES_ROOT, abs);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error(`REFUSED: ${path.basename(abs)} is outside tests/fixtures (real CVs are PII)`);
  return abs;
}

/** Reads GEMINI_API_KEY (only) from .env.local. Returns true when a key was loaded. Never logs it. */
export function loadGeminiKey(): boolean {
  const f = path.join(ROOT, ".env.local");
  if (!existsSync(f)) return false;
  for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
    const m = /^\s*GEMINI_API_KEY\s*=\s*(.*)\s*$/.exec(line);
    if (m) {
      const v = m[1].replace(/^["']|["']$/g, "").trim();
      if (v) {
        process.env.GEMINI_API_KEY = v;
        return true;
      }
    }
  }
  return false;
}

export function readBudget(): { used: number; simulated: number; byLabel: Record<string, number> } {
  try {
    return JSON.parse(readFileSync(BUDGET_FILE, "utf8"));
  } catch {
    return { used: 0, simulated: 0, byLabel: {} };
  }
}
function writeBudget(b: { used: number; simulated: number; byLabel: Record<string, number> }) {
  mkdirSync(path.dirname(BUDGET_FILE), { recursive: true });
  writeFileSync(BUDGET_FILE, JSON.stringify(b));
}

export type SimMode = "pass" | "500" | "429" | "hang" | "garbage" | "empty" | "slow";
export interface CallRecord {
  label: string;
  model: string;
  ms: number;
  status: number | string;
  reqBytes: number;
  resBytes: number;
  simulated: boolean;
  rawText?: string; // model text output (JSON claims) for post-hoc diffing; capped
}

class BudgetExhausted extends Error {
  constructor() {
    super("LIVE_BUDGET_EXHAUSTED");
    this.name = "BudgetExhausted";
  }
}

export class Meter {
  calls: CallRecord[] = [];
  label = "unlabelled";
  sim: SimMode = "pass";
  slowMs = 0;
  private realFetch = globalThis.fetch.bind(globalThis);

  install(): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    globalThis.fetch = async function meteredFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      if (!url.includes("generativelanguage.googleapis.com")) return self.realFetch(input, init);
      const model = decodeURIComponent((/models\/([^:/]+)/.exec(url) ?? [])[1] ?? "?");
      const reqBytes = typeof init?.body === "string" ? init.body.length : 0;
      const t0 = Date.now();
      const signal = init?.signal ?? undefined;
      if (self.sim !== "pass") {
        const rec: CallRecord = { label: self.label, model, ms: 0, status: self.sim, reqBytes, resBytes: 0, simulated: true };
        const b = readBudget();
        b.simulated++;
        writeBudget(b);
        try {
          if (self.sim === "hang") {
            await new Promise<void>((_, reject) => {
              if (!signal) return; // would hang forever: only happens if the app forgot a timeout
              if (signal.aborted) return reject(signal.reason);
              signal.addEventListener("abort", () => reject(signal.reason), { once: true });
            });
          }
          if (self.sim === "slow") await new Promise((r) => setTimeout(r, self.slowMs));
          if (self.sim === "500") return new Response("{}", { status: 500 });
          if (self.sim === "429") return new Response("{}", { status: 429 });
          if (self.sim === "garbage") return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "this is not json {{{" }] } }] }), { status: 200 });
          if (self.sim === "empty") return new Response(JSON.stringify({ candidates: [] }), { status: 200 });
          return new Response("{}", { status: 500 });
        } finally {
          rec.ms = Date.now() - t0;
          self.calls.push(rec);
        }
      }
      const b = readBudget();
      if (b.used >= BUDGET_LIMIT) throw new BudgetExhausted();
      b.used++;
      b.byLabel[self.label.split(":")[0]] = (b.byLabel[self.label.split(":")[0]] ?? 0) + 1;
      writeBudget(b);
      const res = await self.realFetch(input, init);
      const text = await res.clone().text();
      let rawText: string | undefined;
      try {
        const j = JSON.parse(text) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
        rawText = (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").slice(0, 6000);
      } catch {
        rawText = undefined;
      }
      self.calls.push({ label: self.label, model, ms: Date.now() - t0, status: res.status, reqBytes, resBytes: text.length, simulated: false, rawText });
      return res;
    } as typeof fetch;
  }
}

export function percentile(xs: number[], p: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const idx = Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1));
  return s[idx];
}
