import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const config = [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/purity": "off",
    },
  },
  {
    ignores: [
      ".next/**", ".next-*/**", "frontend/.next/**", "frontend/.next-*/**", "node_modules/**", "next-env.d.ts", "frontend/next-env.d.ts", "data/research/**",
      "test-results/**", "playwright-report/**", ".claude/**", ".remember/**", ".playwright-mcp/**", "notes-share/**",
    ],
  },
];

export default config;
