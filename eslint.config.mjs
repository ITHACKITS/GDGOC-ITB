import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    settings: {
      next: {
        rootDir: "frontend/",
      },
    },
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
      "react-hooks/preserve-manual-memoization": "off",
      "@next/next/no-img-element": "off",
    },
  },
  {
    ignores: [
      ".next/**", ".next-*/**", "frontend/.next/**", "frontend/.next-*/**", "node_modules/**", "next-env.d.ts", "frontend/next-env.d.ts", "data/**", "docs/**", "CV/**", "tests/fixtures/**", "trials/**",
      "test-results/**", "playwright-report/**", ".claude/**", ".agents/**", ".remember/**", ".playwright-mcp/**", "notes-share/**",
      "frontend/public/agent-office/vendor/**",
    ],
  },
];

export default config;
