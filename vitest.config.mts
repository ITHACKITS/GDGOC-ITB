import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: "@/lib/v2/time-theme", replacement: r("./frontend/lib/v2/time-theme") },
      { find: "@/lib/v2/plans-storage", replacement: r("./frontend/lib/v2/plans-storage") },
      { find: "@/lib/v2/api-client", replacement: r("./frontend/lib/v2/api-client") },
      { find: "@/lib/v2/landmark-ascii-data", replacement: r("./frontend/lib/v2/landmark-ascii-data") },
      { find: "@/lib/v2/mascot-ascii-data", replacement: r("./frontend/lib/v2/mascot-ascii-data") },
      { find: "@/lib/v2/scene-extras-ascii-data", replacement: r("./frontend/lib/v2/scene-extras-ascii-data") },
      { find: "@/lib/v2/underwater-ascii-data", replacement: r("./frontend/lib/v2/underwater-ascii-data") },
      { find: "@/lib/i18n", replacement: r("./frontend/lib/i18n") },
      { find: "@/lib/storage", replacement: r("./frontend/lib/storage") },
      { find: "@/lib/data", replacement: r("./backend/src/data") },
      { find: "@/lib/engine", replacement: r("./backend/src/engine") },
      { find: "@/lib/plan", replacement: r("./backend/src/plan") },
      { find: "@/lib/hall-engine", replacement: r("./backend/src/hall-engine") },
      { find: "@/lib/v2", replacement: r("./backend/src/v2") },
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
