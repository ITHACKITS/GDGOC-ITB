import { afterEach, describe, expect, it } from "vitest";
import { getGeminiApiKey, runWithGeminiKey } from "@/lib/agents/gemini-client";
import { GEMINI_KEY_COOKIE, geminiKeyCookie, isPlausibleGeminiKey, maskGeminiKey, readGeminiKey } from "@/frontend/lib/gemini-key";
import { signSessionToken, USER_SESSION_COOKIE } from "@/frontend/lib/session-token";

process.env.OVERSEAS_SESSION_SECRET = ["gemini", "key", "test", "fixture", "secret", "only"].join("-");

const KEY = "AIzaSyTESTKEY-not-real_0123456789abcdefg";

async function session(sub: string): Promise<string> {
  const token = await signSessionToken({ sub, email: `${sub}@example.edu`, displayName: sub, role: "user", ttlSec: 600 });
  return `${USER_SESSION_COOKIE}=${token}`;
}

function sealed(sub: string, key = KEY): string {
  return geminiKeyCookie(sub, key, new Request("http://localhost:3000")).split(";")[0];
}

const req = (cookie: string) => new Request("http://localhost:3000/api/chat", { headers: { cookie } });

describe("the user's own Gemini key", () => {
  it("is stored encrypted, HttpOnly, and read back for the account that saved it", async () => {
    const header = geminiKeyCookie("alice", KEY, new Request("http://localhost:3000"));
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Strict");
    expect(header).not.toContain(KEY); // never in the clear
    expect(await readGeminiKey(req(`${await session("alice")}; ${sealed("alice")}`))).toBe(KEY);
  });

  it("is not used by another account, nor without a session", async () => {
    expect(await readGeminiKey(req(`${await session("bob")}; ${sealed("alice")}`))).toBeNull();
    expect(await readGeminiKey(req(sealed("alice")))).toBeNull();
  });

  it("rejects a tampered cookie", async () => {
    const value = sealed("alice").split("=")[1];
    const flipped = value.slice(0, -2) + (value.endsWith("A") ? "BB" : "AA");
    expect(await readGeminiKey(req(`${await session("alice")}; ${GEMINI_KEY_COOKIE}=${flipped}`))).toBeNull();
  });

  it("checks the format and masks the key for display", () => {
    expect(isPlausibleGeminiKey(KEY)).toBe(true);
    expect(isPlausibleGeminiKey("not a key")).toBe(false);
    expect(maskGeminiKey(KEY)).toBe("AIza••••defg");
  });
});

describe("runWithGeminiKey", () => {
  const saved = process.env.GEMINI_API_KEY;
  afterEach(() => {
    if (saved === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved;
  });

  it("uses only the request's key: without one the AI stays off, even if the server has a key", () => {
    process.env.GEMINI_API_KEY = "server-env-key";
    expect(runWithGeminiKey("user-key", () => getGeminiApiKey())).toBe("user-key");
    expect(runWithGeminiKey(null, () => getGeminiApiKey())).toBeNull();
    // Outside a web request (scripts, the standalone backend) the env key still applies.
    expect(getGeminiApiKey()).toBe("server-env-key");
  });

  it("keeps the key through awaits inside the request", async () => {
    const seen = await runWithGeminiKey("user-key", async () => {
      await new Promise((r) => setTimeout(r, 5));
      return getGeminiApiKey();
    });
    expect(seen).toBe("user-key");
  });
});
