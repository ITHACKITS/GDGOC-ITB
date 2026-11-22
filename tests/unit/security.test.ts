import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GET as adminGet, POST as adminPost, PATCH as adminPatch, DELETE as adminDelete } from "@/app/api/admin/sources/route";
import { POST as runPost } from "@/app/api/run/route";
import { POST as chatPost } from "@/app/api/chat/route";
import { POST as cvAnalyzePost } from "@/app/api/cv-analyze/route";
import { POST as docReviewPost } from "@/app/api/document-review/route";
import { POST as reviewPost } from "@/app/api/review/route";
import { sanitizeRedirectPath, verifySameOrigin } from "@/frontend/lib/api-security";
import { hashPassword, verifyPassword } from "@/frontend/lib/auth-server";
import { checkRateLimit, resetRateLimitKey } from "@/frontend/lib/rate-limit";
import {
  ADMIN_SESSION_COOKIE,
  USER_SESSION_COOKIE,
  signSessionToken,
  verifySessionToken,
} from "@/frontend/lib/session-token";
import {
  SsrfValidationError,
  updateSourceVerificationOrStatus,
} from "@/frontend/lib/admin-sources";

describe("Enterprise Security Controls (Auth, RBAC, CSRF, Rate Limiting, Redirects, SSRF)", () => {
  it("signs and verifies HMAC-SHA256 session tokens and rejects tampering, expiry, and role escalation", async () => {
    const userToken = await signSessionToken({
      sub: "usr-1",
      email: "scholar@example.com",
      displayName: "Scholar",
      role: "user",
      ttlSec: 300,
    });

    const verifiedUser = await verifySessionToken(userToken, "user");
    expect(verifiedUser?.email).toBe("scholar@example.com");
    expect(verifiedUser?.role).toBe("user");

    // Regular user token MUST NOT satisfy admin role check
    expect(await verifySessionToken(userToken, "admin")).toBeNull();

    // Tampered token rejected
    const [body, sig] = userToken.split(".");
    const tampered = `${body}.${sig.slice(0, -2)}AA`;
    expect(await verifySessionToken(tampered, "user")).toBeNull();

    // Expired token rejected
    const expiredToken = await signSessionToken({
      sub: "usr-expired",
      email: "expired@example.com",
      displayName: "Expired",
      role: "user",
      ttlSec: -10,
    });
    expect(await verifySessionToken(expiredToken, "user")).toBeNull();
  });

  it("hashes passwords with unique per-user scrypt salts and verifies in constant time", () => {
    const h1 = hashPassword("StrongPass99!");
    const h2 = hashPassword("StrongPass99!");
    expect(h1).not.toBe(h2);
    expect(verifyPassword("StrongPass99!", h1)).toBe(true);
    expect(verifyPassword("WrongPass99!", h1)).toBe(false);
    expect(verifyPassword("StrongPass99!", "malformed-hash")).toBe(false);
  });

  it("blocks Open Redirect attacks in sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/plans")).toBe("/plans");
    expect(sanitizeRedirectPath("/plans?demo=arya")).toBe("/plans?demo=arya");
    expect(sanitizeRedirectPath("//evil.com/phish")).toBe("/start");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/start");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/start");
    expect(sanitizeRedirectPath("/admin")).toBe("/start");
    expect(sanitizeRedirectPath("/admin/sources")).toBe("/start");
  });

  it("enforces Same-Origin CSRF protection on state-changing requests", () => {
    const evilReq = new Request("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://attacker.example",
      },
    });
    const blocked = verifySameOrigin(evilReq);
    expect(blocked).not.toBeNull();
    expect(blocked?.status).toBe(403);

    const goodReq = new Request("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
    });
    expect(verifySameOrigin(goodReq)).toBeNull();
  });

  it("strictly enforces admin RBAC on GET/POST/PATCH/DELETE /api/admin/sources", async () => {
    const userToken = await signSessionToken({
      sub: "usr-regular",
      email: "regular@example.com",
      displayName: "Regular User",
      role: "user",
      ttlSec: 300,
    });

    const unauthGet = await adminGet(new Request("http://localhost:3000/api/admin/sources"));
    expect(unauthGet.status).toBe(401);

    const userCookieGet = await adminGet(
      new Request("http://localhost:3000/api/admin/sources", {
        headers: { cookie: `${USER_SESSION_COOKIE}=${encodeURIComponent(userToken)}` },
      }),
    );
    expect(userCookieGet.status).toBe(401);

    const unauthPost = await adminPost(
      new Request("http://localhost:3000/api/admin/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", url: "https://example.org" }),
      }),
    );
    expect(unauthPost.status).toBe(401);

    const unauthPatch = await adminPatch(
      new Request("http://localhost:3000/api/admin/sources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: "chevening", humanVerified: true }),
      }),
    );
    expect(unauthPatch.status).toBe(401);

    const unauthDelete = await adminDelete(
      new Request("http://localhost:3000/api/admin/sources?id=custom-1", {
        method: "DELETE",
      }),
    );
    expect(unauthDelete.status).toBe(401);

    // Valid signed admin cookie grants access
    const adminToken = await signSessionToken({
      sub: "admin-primary",
      email: "admin@overseas.id",
      displayName: "Overseas Administrator",
      role: "admin",
      ttlSec: 300,
    });
    const okAdminGet = await adminGet(
      new Request("http://localhost:3000/api/admin/sources", {
        headers: { cookie: `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(adminToken)}` },
      }),
    );
    expect(okAdminGet.status).toBe(200);
  });

  it("rejects unauthenticated requests to protected workspace API routes", async () => {
    const headers = {
      "Content-Type": "application/json",
      "x-enforce-auth": "1",
    };

    const runRes = await runPost(
      new Request("http://localhost:3000/api/run", {
        method: "POST",
        headers,
        body: JSON.stringify({ answers: { destination: "GB", degree: "Master", startYear: 2027 } }),
      }),
    );
    expect(runRes.status).toBe(401);

    const chatRes = await chatPost(
      new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({ mode: "workspace", message: "Set GPA to 3.9" }),
      }),
    );
    expect(chatRes.status).toBe(401);

    const cvRes = await cvAnalyzePost(
      new Request("http://localhost:3000/api/cv-analyze", {
        method: "POST",
        headers,
        body: JSON.stringify({ consent: true, rawText: "GPA 3.9" }),
      }),
    );
    expect(cvRes.status).toBe(401);

    const docRes = await docReviewPost(
      new Request("http://localhost:3000/api/document-review", {
        method: "POST",
        headers,
        body: JSON.stringify({ text: "Sample essay text for testing auth gate." }),
      }),
    );
    expect(docRes.status).toBe(401);

    const revRes = await reviewPost(
      new Request("http://localhost:3000/api/review", {
        method: "POST",
        headers,
        body: JSON.stringify({ plan: {} }),
      }),
    );
    expect(revRes.status).toBe(401);
  });

  it("enforces sliding-window rate limiting with lockout and blocks prototype pollution keys", async () => {
    const key = "test:security-rate-limit";
    resetRateLimitKey(key);
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000, lockoutMs: 30_000 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000, lockoutMs: 30_000 }).allowed).toBe(true);
    const third = checkRateLimit({ key, limit: 2, windowMs: 10_000, lockoutMs: 30_000 });
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSec).toBeGreaterThan(0);
    resetRateLimitKey(key);

    await expect(
      updateSourceVerificationOrStatus({ id: "__proto__", humanVerified: true }),
    ).rejects.toBeInstanceOf(SsrfValidationError);
  });

  it("removes /admin from the public landing footer and keeps /login clean without demo credential buttons", () => {
    const footerSrc = readFileSync("frontend/components/LandingFooter.tsx", "utf-8");
    expect(footerSrc).not.toContain('href: "/admin"');
    expect(footerSrc).not.toContain("Admin Sources");

    const loginSrc = readFileSync("frontend/app/login/page.tsx", "utf-8");
    expect(loginSrc).not.toContain("Use Demo Scholar");
    expect(loginSrc).not.toContain("login-demo-fill");

    const aboutSrc = readFileSync("frontend/components/AboutMonographClient.tsx", "utf-8");
    expect(aboutSrc).not.toContain("data/status.json");
    expect(aboutSrc).not.toContain("SHA-256");
  });
});
