import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: "@/lib/time-theme", replacement: r("./frontend/lib/time-theme") },
      { find: "@/lib/scheme-media", replacement: r("./frontend/lib/scheme-media") },
      { find: "@/lib/admin-sources", replacement: r("./frontend/lib/admin-sources") },
      { find: "@/lib/mascot-bubbles", replacement: r("./frontend/lib/mascot-bubbles") },
      { find: "@/lib/document-review-storage", replacement: r("./frontend/lib/document-review-storage") },
      { find: "@/lib/living-costs", replacement: r("./frontend/lib/living-costs") },
      { find: "@/lib/plans-storage", replacement: r("./frontend/lib/plans-storage") },
      { find: "@/lib/api-client", replacement: r("./frontend/lib/api-client") },
      { find: "@/lib/landmark-ascii-data", replacement: r("./frontend/lib/landmark-ascii-data") },
      { find: "@/lib/mascot-ascii-data", replacement: r("./frontend/lib/mascot-ascii-data") },
      { find: "@/lib/scene-extras-ascii-data", replacement: r("./frontend/lib/scene-extras-ascii-data") },
      { find: "@/lib/underwater-ascii-data", replacement: r("./frontend/lib/underwater-ascii-data") },
      { find: "@/lib/antarctic-ascii-data", replacement: r("./frontend/lib/antarctic-ascii-data") },
      { find: "@/lib/antarctic-sea-mask", replacement: r("./frontend/lib/antarctic-sea-mask") },
      { find: "@/lib/world-coastlines", replacement: r("./frontend/lib/world-coastlines") },
      { find: "@/lib/cursor-swarm", replacement: r("./frontend/lib/cursor-swarm") },
      { find: "@/lib/i18n", replacement: r("./frontend/lib/i18n") },
      { find: "@/lib/storage", replacement: r("./frontend/lib/storage") },
      { find: "@/lib/data", replacement: r("./backend/src/data") },
      { find: "@/lib/engine", replacement: r("./backend/src/engine") },
      { find: "@/lib/plan", replacement: r("./backend/src/plan") },
      { find: "@/lib/agents", replacement: r("./backend/src/agents") },
      { find: "@/app", replacement: r("./frontend/app") },
      { find: "@/components", replacement: r("./frontend/components") },
      { find: "@/styles", replacement: r("./frontend/styles") },
      { find: "@/frontend", replacement: r("./frontend") },
      { find: "@/backend", replacement: r("./backend") },
      { find: "@/shared", replacement: r("./shared") },
      { find: "@/data", replacement: r("./data") },
      { find: "@", replacement: r(".") },
    ],
  },
  test: { include: ["tests/unit/**/*.test.ts", "tests/golden/**/*.test.ts", "scripts/**/*.test.ts"], environment: "node" },
});
