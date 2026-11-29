import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const rootEnvLocal = path.resolve(__dirname, "../.env.local");
if (existsSync(rootEnvLocal) && typeof process.loadEnvFile === "function") {
  try {
    process.loadEnvFile(rootEnvLocal);
  } catch {
    /* ignore */
  }
}

const isDev = process.env.NODE_ENV !== "production";

// Spec 0.9 security headers. No per-request nonces because spec 0.7 requires /, /hall, and /about
// to remain statically prerendered (middleware nonces force dynamic rendering and disable CDN caching).
// Next.js 16 static prerendering emits inline RSC hydration scripts (self.__next_f.push(...)),
// so static-compatible CSP allows 'unsafe-inline' on script-src; style-src 'self' remains strict
// in production (zero inline styles in components).
const baseCspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // Only first-party images plus the Wikimedia thumbnails used by scheme-media (was every https: host).
  "img-src 'self' data: blob: https://upload.wikimedia.org",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src 'self' blob:",
  "object-src 'self' blob:",
  "base-uri 'self'",
  "form-action 'self'",
];

const csp = [...baseCspDirectives, "frame-ancestors 'none'"].join("; ");
const officeFrameCsp = [...baseCspDirectives, "frame-ancestors 'self'"].join("; ");

const repoRoot = path.resolve(__dirname, "..");

const nextConfig: NextConfig = {
  // Docker builds set NEXT_OUTPUT=standalone; `next start` stays warning-free locally.
  ...(process.env.NEXT_OUTPUT === "standalone"
    ? { output: "standalone" as const, outputFileTracingRoot: repoRoot }
    : {}),
  transpilePackages: ["@overseas/shared"],
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    externalDir: true,
  },
  turbopack: {
    root: repoRoot,
  },
  async headers() {
    return [
      {
        source: "/((?!agent-office/).*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
        ],
      },
      {
        source: "/agent-office/:path*",
        headers: [
          { key: "Content-Security-Policy", value: officeFrameCsp },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
