import { afterEach, describe, expect, it, vi } from "vitest";
import { getClientIp } from "@/frontend/lib/api-security";
import {
  authenticateUser,
  hashPasswordAsync,
  isDemoAccountEnabled,
  isHttpsRequest,
  verifyPasswordAsync,
} from "@/frontend/lib/auth-server";
import { getGeminiApiKey, isLlmKillSwitchOn } from "@/lib/agents/gemini-client";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("release hardening", () => {
  it("demo account is off in production unless opted in", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isDemoAccountEnabled()).toBe(false);
    expect((await authenticateUser("arya@overseas.id", "Overseas2026!")).ok).toBe(false);
    vi.stubEnv("OVERSEAS_DEMO_ACCOUNT", "on");
    expect(isDemoAccountEnabled()).toBe(true);
  });

  it("OVERSEAS_LLM=off hides the Gemini key", () => {
    vi.stubEnv("GEMINI_API_KEY", "k");
    expect(getGeminiApiKey()).toBe("k");
    vi.stubEnv("OVERSEAS_LLM", "off");
    expect(isLlmKillSwitchOn()).toBe(true);
    expect(getGeminiApiKey()).toBeNull();
  });

  it("proxy IP headers are ignored unless trusted", () => {
    const req = new Request("http://x/", { headers: { "x-real-ip": "9.9.9.9" } });
    vi.stubEnv("OVERSEAS_TRUST_PROXY", "");
    expect(getClientIp(req)).toBe("direct");
    vi.stubEnv("OVERSEAS_TRUST_PROXY", "1");
    expect(getClientIp(req)).toBe("9.9.9.9");
  });

  it("cookies are Secure in production even over http", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isHttpsRequest(new Request("http://x/"))).toBe(true);
  });

  it("async scrypt round-trips", async () => {
    const h = await hashPasswordAsync("StrongPass99!");
    expect(await verifyPasswordAsync("StrongPass99!", h)).toBe(true);
    expect(await verifyPasswordAsync("nope", h)).toBe(false);
  });
});
