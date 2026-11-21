# Overseas (v2 — Unified Dark Obsidian Pixel-Art + Agent Office + Koi Pond)

Built by team **digendongtitut** for **STACK 2026 (GDGoC ITB), Case 1: Smarter Campus and Learning**.

## Product in 3 lines

1. **Overseas checks scholarships against your CV and answers.** A team of small agents does the work, and you watch it live in a 2.5D Isometric Night-Studio Pixel-Art Agent Office.
2. **You get one plan per goal:** `Check`, `To do`, `Timeline`, `Costs`, `Documents`, and `Community`. Every line is labelled `Unverified` and `AI-made` or `Rules engine` (`0 Verified`). No percent scores. No promise you are eligible.
3. **Plans live as pixel koi in your browser pond.** No account. The server keeps nothing.

---

## Unified Dark Obsidian Pixel-Art / ASCII-Grid Aesthetic (`docs/specs/desain.md` §0)

All 9 routes (`/`, `/start`, `/office`, `/office/[agent]`, `/plans`, `/plans/[id]`, `/about`, `/dev/components`) share a single high-contrast dark obsidian pixel-art design system:

- **Ground & Grid:** Dark obsidian `#090A0D` ground overlaid with a crisp `12px` `#14161D` pixel grid (matching `<AsciiKoiPondCanvas />`) and frosted dark-glass `#0F1117` (`rgba(15, 17, 23, 0.88)`) surfaces (`16px` card radius, `12px` control radius).
- **High-Contrast Tokens:** Warm-cream primary ink `#F4ECE0` (`>15:1` WCAG AAA), muted secondary text `#B4BCC8` (`>9:1` AAA), harbour cyan links `#64B5D6` (`>8:1` AAA), and 5-pattern pixel koi/status accents (`#E0531F` Koi Vermilion, `#E8B84B` Pixel Gold, `#379C95` Pixel Teal, `#C87A42` Pixel Copper, `#F4ECE0` Cream).
- **The ONE `48px` Button System (`.btn`):** Uniform `48px` height (`48x48px` icon-only), `12px` border radius, Nunito `16px` weight `600`, warm-cream `#F4ECE0` `.btn--primary` fill with `#090A0D` text (max 1 per screen), dark-glass `.btn--secondary`, underline-on-hover `.btn--quiet`, and a `3px solid #E0531F` `:focus-visible` ring (Koi Vermilion is never used as a button fill).

---

## Monorepo workspace layout (`pnpm-workspace.yaml`)

| Path | Package / Role | Description |
|---|---|---|
| `pnpm-workspace.yaml` | Workspace root | Defines `packages: ["frontend", "backend", "shared"]` with clean root configs (`tsconfig.json`, `vitest.config.mts`, `playwright.config.ts`, `eslint.config.mjs`, `budget.json`) |
| `frontend/` | `@overseas/frontend` | Next.js App Router UI (`frontend/app/`, `frontend/components/`, `frontend/styles/`, `frontend/public/`), client modules (`frontend/lib/i18n/`, `frontend/lib/storage/`, `frontend/lib/v2/` including `plans-storage`, `api-client`, `time-theme`, ASCII art data), `frontend/next.config.ts`, and `frontend/tsconfig.json` |
| `backend/` | `@overseas/backend` | Stateless Node 22+ native `node:http` API/SSE service (`backend/src/app.ts`, `backend/src/server.ts`), dataset loaders (`backend/src/data/`), deterministic rules engine (`backend/src/engine/`, `backend/src/hall-engine.ts`), route/packing planners (`backend/src/plan/`), and v2 AI/Gemini/CV/reducer pipeline (`backend/src/v2/`) |
| `shared/` | `@overseas/shared` | Shared Zod v4 schemas and TypeScript contracts (`AgentId`, `StartAnswers`, closed 7-event `OfficeEvent` union, `OfficeState`, `PlanSnapshot`, `Proposal` diff ops, `ReviewResult`) |
| `data/` | Dataset & status | Researched 15-scheme seed (`data/research/`), compiled dataset (`data/dataset/`), source-change fixtures (`data/changes.json`), and single status table (`data/status.json`) |
| `docs/` | Project documentation | `docs/credits.md` (asset & license register), `docs/specs/`, `docs/trial/`, and `docs/evidence/` (including `docs/evidence/logs/`, while `docs/reference/` is gitignored) |
| `scripts/` | Tooling & gates | Dataset compilation/validation, source-change simulation, palette & contrast checks, viewport lint, SVG budget, and performance scripts |
| `tests/` | Test suites | Vitest unit & golden test suites (`tests/unit/`, `tests/golden/`) plus Playwright e2e and `@axe-core/playwright` accessibility tests (`tests/e2e/`, `tests/a11y/`) |
| `docs/specs/my-critic.md` | v2 Product brief | Source-of-truth product and design specification for the Overseas v2 redesign |
| `docs/specs/desain.md` | Design document | Section 0 Unified Dark Obsidian Pixel-Art + Agent Office + Koi Pond design system + Section 7.1 Sorting Crew |
| `docs/specs/overseas_enterprise_spec.md` | Engineering spec | Section 0.0 v2 architecture delta, deterministic rules engine, golden test plan, and Section 0.17 honest status table |

---

## 9-screen flow

| Screen | Route | What happens |
|---|---|---|
| **1 & 2. Landing + `"Start"` CTA** | `/` | Full-bleed dark obsidian (`#090A0D`) interactive ASCII/pixel-grid koi pond (`<AsciiKoiPondCanvas koiCount={18} />`, clickable to drop golden `#E8B84B` pixel food pellets), floating dark-glass `TopBarV2` pill bar, monumental cream `#F4ECE0` `OVERSEAS / ABROAD` display title (`.pc-sr-only` `"Find your way abroad."`), single `48px` Primary `"Start"` button, and honesty chips (`Unverified`, `AI-made`, `No percent scores`). |
| **3. CV + 3 Questions** | `/start` | Full-bleed `<AsciiKoiPondCanvas koiCount={16} />` with centred frosted dark-glass prompt card (`#0F1117`). Explicit **UU PDP Law 27/2022** consent checkbox (`"I agree to process my CV here only. Delete anytime."`) unlocks built-in dependency-free in-browser PDF text stream extraction (`extractPdfTextInBrowser`), paste fallback, `"Try a demo"` (7 synthetic personas), and 3 chip questions (`Where to study?`, `Degree?`, `Start year?`). |
| **4. Live Agent Office** | `/office` | 2.5D Isometric Night-Studio Pixel-Art Agent Office (`IsometricOfficeScene.tsx`: glass-partitioned `Postmaster` walnut office + 6 walnut pixel desks for `Inspector`, `Planner`, `Telegraphist`, `Cartographer`, `Examiner`, `Consul`). Streams the closed 7-event SSE protocol (`task`, `spawn`, `tool`, `think`, `message`, `done`, `error`) through `reduceOfficeEvent` with briefing meeting walk animation, glowing pixel postcard reports, `"Skip animation"`, and `"Open results"`. |
| **5 & 7. 6-Tab Agent Detail + `"Save plan"`** | `/office/[agent]` | Frosted dark-glass Pixel Postcard sheet with six tabs (`Check`, `To do`, `Timeline`, `Costs`, `Documents`, `Community`) and `24x24` `PostcardTabEmblem` pixel-art block icons, max 5 rows before `"Show more"`, `"Unverified"` on every row, `"0 Verified"` on headers, `"Explain"` drawer with official source URLs, and Secondary `"Save plan"` button (`overseas.v2.plans`, max 20 plans, zero CV text). |
| **6. Flying Pixel-Koi Chatbot + Sorting Crew** | `/office/[agent]` & `/plans/[id]` | Floating pixel-koi assistant (`"Ask or change this tab"`, `"No names, IDs or contacts."`). Emits propose-only Diff cards (`Apply`, `Dismiss`, `Undo` depth 10, `baseHash` check). Pressing `Apply` or `Undo` commits at `t = 0` and plays the pixel-art **Sorting Crew** manicule Runner animation (`<= 1.6s` Apply, `<= 900ms` Undo). |
| **8. Dark 2-Column Koi Fish Pond** | `/plans` | Left `#0B0D13` pixel-grid water basin where each saved plan swims as an inline `shapeRendering="crispEdges"` pixel-art SVG `<button>` koi (`DriftingKoi`, `aria-label="Open plan: <name>"`) with country-cycled palette patterns, fixed size, and `"Check again"` lamp when a cited source changed; right `#0F1117` dark-glass numbered plan cards with glowing accent bars, `"List view"`, and `"Delete my data"`. |
| **9. Per-Plan View + Plan Reviewer** | `/plans/[id]` | Reopens a saved plan with static pixel crew lamps, the 6 dark-glass tabs, `"Delete plan"`, and the 3-part deterministic **Plan Reviewer** (`Changed`, `Missing`, `Next`) via `POST /api/review`. |
| **About & Status** | `/about` | Dark pixel-art frame rendering all 33 rows of `data/status.json` verbatim (matching `docs/specs/overseas_enterprise_spec.md` §0.17), dataset hash, `0 of 68 rules verified by a person`, AI & Sorting Crew disclosures, and `"Delete my data"`. |
| **Component Gallery** | `/dev/components` | Verifies the dark obsidian pixel-art palette tokens, the ONE `48px` button system (`Primary`, `Secondary`, `Quiet`), Fraunces + Nunito type scale (`14, 16, 20, 28, 48 px`), `24x24` pixel-art tab emblems, pixel koi sprites, pixel agents, and Sorting Crew primitives. |

---

## Honesty & privacy guarantees

- **UU PDP CV consent & zero CV persistence:** File selection and drag-and-drop on `/start` are disabled (`disabled={!consent}`, `aria-disabled={!consent}`) until `"I agree to process my CV here only. Delete anytime."` is checked. Built-in dependency-free PDF stream text extraction runs strictly in the browser; raw PDF bytes never leave the browser. Extracted `cvText` stays in in-memory client state (`memoryCvState`) only and is **never** written to `localStorage` (`overseas.v2.plans`), URLs, or server logs.
- **No fake eligibility or percentages:** Every rule verdict comes from the deterministic rules engine (`Met`, `Partly met`, `Missing`, `Unknown`, `N/A`). No percentage match scores ever appear, and an eligibility text guard replaces any unsupported certainty claim with `"I cannot determine eligibility without running the Inspector."`
- **Explicit provenance chips:** Every row carries `Unverified`; tab headers and `/about` show `0 Verified` (`0 of 68 rules verified by a person`), `Rules engine`, or `AI-made`; no-key and offline replay runs show `Simulated`.
- **Propose-only edits & decorative Sorting Crew:** Chat and Plan Reviewer never mutate state directly; changes require a user click on `Apply` (verified against `baseHash`) with in-memory `Undo`. Disclosure: `"Pointers are decoration. The app makes the change after you press Apply."`

---

## Quick start & commands

```bash
pnpm install
pnpm dev
```

No API key is required. When `ANTHROPIC_API_KEY` is unset, the rules engine runs deterministically and AI agents (`postmaster`, `examiner`, chat, Plan Reviewer phrasing) run in deterministic no-key template/replay mode with the `"Simulated"` chip.

| Command | Description |
|---|---|
| `pnpm dev` | Start the Next.js development server |
| `pnpm build` | Build workspace packages and the production Next.js app |
| `pnpm test` | Run Vitest unit, engine, golden, reducer, word-budget, and privacy test suites |
| `pnpm test:e2e` | Run Playwright end-to-end and `@axe-core/playwright` accessibility suites |
| `pnpm check-status` | Assert `data/status.json` equals `docs/specs/overseas_enterprise_spec.md` §0.17 (33 rows) |
| `pnpm validate-data` | Run `node data/research/validate-seed.mjs` and `tsx scripts/validate-data.ts` |
| `pnpm palette-check` | Assert all CSS/SVG colours match the approved design tokens |
| `pnpm contrast` | Recompute and assert WCAG contrast ratios |
| `pnpm check-svg` | Check SVG element count budgets |
| `pnpm lint` | Run viewport lint and ESLint |
| `pnpm typecheck` | Run `tsc --noEmit` |
| `pnpm perf` | Verify bundle size budgets against `budget.json` |
| `pnpm clean` | Remove ephemeral `.next*`, `test-results`, `.playwright-mcp`, and `tsconfig.tsbuildinfo` caches |
