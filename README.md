<div align="center">
  <img src="frontend/app/icon.png" width="96" alt="Overseas logo" />

  <h1>Overseas</h1>

  <p>A CV-grounded scholarship requirement checker and study-abroad planner for Indonesian students.</p>

  <p>STACK 2026, GDGoC ITB. Case 1: Smarter Campus and Learning. Team digendongtitut.</p>
</div>

<p align="center">
  <img src="docs/screenshots/01-landing-hero.png" width="900" alt="Overseas landing page at night: pixel-art world landmarks, a sailing ship on a reflecting sea, and the Start button" />
</p>

> [!IMPORTANT]
> Overseas does not make eligibility decisions. It checks a profile against published scholarship rules and shows the source of each rule. All 68 encoded rules across the 8 Tier A/B schemes were human-verified on 30 November 2026 (68 of 68 confirmed against official cited pages); always confirm cycle updates directly on the official scholarship portal.

## Contents

- [Problem and approach](#problem-and-approach)
- [Features](#features)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Testing](#testing)
- [Data sources and verification](#data-sources-and-verification)
- [AI assistance](#ai-assistance)
- [Credits](#credits)
- [Team](#team)
- [License](#license)

## Problem and approach

Scholarship requirements for Indonesian applicants are spread across many portals. Each scheme has its own age limits, GPA scales, English test minimums, work-experience rules and document lists, and they change every cycle. General chat tools often answer with a match percentage that cannot be traced back to any rule.

Overseas reads the applicant's CV, asks only for the details the CV does not contain, and runs every requirement through a deterministic rules engine. Each result is one of `Met`, `Partly met`, `Missing`, `Unknown` or `N/A`, and links to the official source it came from. There are no percentage scores. A language model is used only to explain results, draft plans and answer chat questions, and the app runs without one.

## Features

- **CV intake (`/start`).** Upload a PDF, DOCX, image or TXT CV after an explicit UU PDP (Law 27/2022) consent step. The app shows a preview, extracts profile fields, and asks only for the missing ones.
- **Agent Office (`/office`).** A Three.js scene shows seven agents (Postmaster, Inspector, Planner, Telegraphist, Cartographer, Examiner, Consul) working on the run. Progress streams from the server over SSE. The Inspector lists matching scholarships with their rule check before the user assigns one to the team.
- **Six-tab scholarship workspace (`/office/[agent]`, `/plans/[id]`).** Check, To do, Timeline, Costs, Documents and Community tabs for the chosen scholarship. The Documents tab lists CV strengths and suggested improvements and offers a per-document review.
- **Saved plans (`/plans`).** Plans are stored in the browser. They can be viewed as a reef shark pond or as a searchable folder list with a country filter, and removed with "Delete my data".
- **Scholarship Atlas (`/map`).** A world map of the 15 listed scholarships with stipend versus living-cost comparisons per city, in IDR or USD.
- **Source transparency (`/about`).** Links and previews for every official scholarship portal, and a plain statement of what the rules engine and the AI each do.
- **Source desk (`/admin`).** Administrators can inspect each source, add reviewer notes and mark rules verified. The route requires a signed admin session.
- **Chat assistant.** A bilingual (English and Indonesian) mascot chat that removes emails, phone numbers and 16-digit NIK numbers from messages before they are sent to a model.

## Screenshots

All screenshots were taken at 1280x800 from a production build, using a synthetic sample CV.

| Landing page (`/`) | Walkthrough section (`/`) |
| :---: | :---: |
| <img src="docs/screenshots/01-landing-hero.png" width="440" alt="Landing page at night with pixel-art landmarks, a sailing ship and the Start button" /> | <img src="docs/screenshots/02-landing-underwater-creatures.png" width="440" alt="Underwater walkthrough section listing four steps from CV to saved plan, with the CV step clip playing" /> |

| Landing footer (`/`) | About page (`/about`) |
| :---: | :---: |
| <img src="docs/screenshots/03-landing-antarctic-footer.png" width="440" alt="Landing page footer with workspace and project links above an Antarctic coast with penguins" /> | <img src="docs/screenshots/15-about-transparency.png" width="440" alt="About page opening: built in the open, 15 official programmes, and 68 published rules" /> |

| CV upload (`/start`) | CV preview and follow-up questions (`/start`) |
| :---: | :---: |
| <img src="docs/screenshots/04-start-cv-folder.png" width="440" alt="CV upload page with a folder dropzone for PDF, DOCX, image or TXT files and a consent checkbox" /> | <img src="docs/screenshots/05-start-followup-preview.png" width="440" alt="Uploaded sample CV preview, extracted profile chips and two follow-up questions" /> |

| Agent Office (`/office`) | Inspector scholarship picker (`/office`) |
| :---: | :---: |
| <img src="docs/screenshots/06-agent-office-3d.png" width="440" alt="3D Agent Office: a galleon moored in Indonesia with labels for the seven crew agents" /> | <img src="docs/screenshots/07-agent-office-picker.png" width="440" alt="Inspector picker with three matched scholarships, MEXT Research Students selected, rule check 6 met and 3 to confirm" /> |

| Workspace, Check tab (`/office/inspector`) | Workspace, Documents tab |
| :---: | :---: |
| <img src="docs/screenshots/08-scholarship-detail-tabs.png" width="440" alt="Six-tab workspace for MEXT Research Students on the Check tab, 6 of 10 requirements met" /> | <img src="docs/screenshots/09-document-review-workbench.png" width="440" alt="Documents tab with detected CV strengths, suggested CV improvements and per-document review buttons" /> |

| Saved plans, pond view (`/plans`) | Saved plans, list view (`/plans`) |
| :---: | :---: |
| <img src="docs/screenshots/10-plans-koi-pond.png" width="440" alt="Saved plans shown as flag-patterned reef sharks in a pond under the heading My Plans" /> | <img src="docs/screenshots/11-plans-folder-archive.png" width="440" alt="Saved plans list view with search, country filter and plan cards for Japan, UK, Indonesia, Germany, US and Turkey" /> |

| Scholarship Atlas (`/map`) | Official portal atlas (`/about`) |
| :---: | :---: |
| <img src="docs/screenshots/12-world-map-atlas.png" width="440" alt="Scholarship Atlas world map with routes from Indonesia, Tokyo selected, and stipend versus living cost for MEXT" /> | <img src="docs/screenshots/16-about-source-atlas.png" width="440" alt="Official Scholarship Portal Atlas with preview cards linking to LPDP, Chevening, Fulbright, Australia Awards and MEXT portals" /> |

| Sign in (`/login`) | Admin source desk (`/admin`) |
| :---: | :---: |
| <img src="docs/screenshots/13-login-page.png" width="440" alt="Sign-in page with email and password fields" /> | <img src="docs/screenshots/14-admin-dashboard.png" width="440" alt="Admin source desk with the Chevening source inspector open, reviewer note field, Mark verified button and curator audit log" /> |

## Architecture

```mermaid
flowchart LR
  U[Browser] --> S["/start: CV intake"]
  S -->|profile + consent| O["/office: Agent Office"]
  O -->|POST /api/run, SSE| R["Orchestrator + rules engine"]
  R --> D[("Dataset: 15 schemes, 68 rules")]
  R --> G["Gemini (optional) or deterministic fallback"]
  O --> W["/office/[agent]: six-tab workspace"]
  W -->|saved in browser| P["/plans"]
  U --> M["/map"]
  U --> A["/admin (admin session only)"]
```

### Monorepo layout

pnpm workspace with three packages (`pnpm-workspace.yaml`):

```text
backend/    Rules engine (src/engine), agents and CV extraction (src/agents),
            dataset loaders (src/data), route and packing-list helpers (src/plan)
frontend/   Next.js App Router app: pages, API routes, components, styles,
            and the 3D Agent Office scene in public/agent-office/
shared/     Shared Zod schemas and TypeScript types
data/       Built dataset (data/dataset), research seed (data/research), change fixtures
scripts/    Data validation, palette and contrast checks, SVG budget, performance budget
tests/      Unit, golden and a11y suites (Vitest) and Playwright end-to-end specs
docs/       Screenshots, agent documentation, asset credits, specs
```

### Agent pipeline

A run has two stages, both streamed from `POST /api/run` as server-sent events.

1. **Screen.** The Inspector evaluates the profile with the rules engine against every scheme that has rule data, and returns the matching scholarships.
2. **Delegate.** After the user picks a scholarship, the Planner, Telegraphist, Cartographer, Examiner and Consul fill the workspace tabs, and the Postmaster writes the summary.

The rules engine always runs first and costs no model tokens. When `GEMINI_API_KEY` is set, a full run uses 4 batched model calls for the 7 agents: the Inspector during screening, then the Examiner and Consul in parallel, then one call for the Planner, Telegraphist, Cartographer and Postmaster. Each call falls back through a model chain (default `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-3.6-flash`). When no key is set, or every model fails, each agent uses a deterministic, data-grounded template. Agent roles and the event protocol are described in [docs/agent-skills.md](docs/agent-skills.md).

### Rules engine

`backend/src/engine/` evaluates age limits, GPA conversions between scales, English test minimums (IELTS, TOEFL iBT, TOEFL ITP), work hours and years, and document readiness. Numeric values such as GPA are parsed and compared as exact decimals with `BigInt` (`decimals.ts`), without floating-point rounding. Each rule result carries a reason and a source link.

### Privacy and security

- Uploaded CVs are previewed in the browser and parsed on the server via temporary files deleted immediately after extraction; zero CVs are stored on the server.
- When a Gemini key is set and `OVERSEAS_LLM` is not `off`, CV text (with contact details scrubbed) and chat messages are sent to the Gemini API. A scanned CV is sent to Gemini vision only after an explicit opt-in on `/start`. Details are in [docs/agent-skills.md](docs/agent-skills.md).
- Saved plans live in browser storage. Accounts (scrypt-hashed passwords) and admin source edits are JSON files under `OVERSEAS_DATA_DIR`. There is no database.
- `frontend/proxy.ts` requires a signed session for `/start`, `/office`, `/plans` and `/map`, and an admin session for `/admin`.
- `frontend/next.config.ts` sets a Content Security Policy and `X-Frame-Options: DENY`, among other headers.
- `POST /api/auth/delete-account` removes the account record; the `/about` page also clears local plans and preferences.

## Tech stack

| Area | Tools |
| :--- | :--- |
| App | Next.js 16 (App Router), React 19, TypeScript 6 |
| Validation | Zod 4 |
| 3D and graphics | Three.js (vendored, MIT), WebGL, Canvas 2D, Framer Motion |
| AI (optional) | Google Gemini API |
| CV extraction | Microsoft MarkItDown (Python, optional) with JavaScript parser fallback |
| Testing | Vitest 5, fast-check, Playwright, axe-core |
| Tooling | pnpm 10, ESLint, tsx, Docker, GitHub Actions |

## Quick start

### Prerequisites

- Node.js 22 (`.nvmrc`; `package.json` requires `>=22`)
- pnpm 10.13.1 (`packageManager` in `package.json`; run `corepack enable` to use it)
- Optional: Python with `markitdown` for better CV text extraction

### Run locally

```bash
git clone https://github.com/ITHACKITS/GDGOC-ITB.git overseas
cd overseas
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open http://localhost:3000. With the defaults from `.env.example` (`OVERSEAS_LLM=off`, no `GEMINI_API_KEY`), every agent uses its deterministic template. The workspace pages require a session, so sign in at `/login`. In development a demo account is available (`arya@overseas.id`, password `Overseas2026!`, set in `frontend/lib/auth-server.ts`); it is off in production unless `OVERSEAS_DEMO_ACCOUNT=on`. You can also create an account at `/register`.

Production build (set `OVERSEAS_SESSION_SECRET` to 24 or more random characters first; development uses a temporary random secret, production refuses to start sessions without one):

```bash
pnpm build
pnpm start
```

### Environment variables

All variables are listed with comments in [`.env.example`](.env.example).

| Variable | Needed for | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | optional | Enables live model calls. Unset means templates only. |
| `GEMINI_MODELS` | optional | Comma-separated model chain, tried in order. Replaces the whole default chain. |
| `GEMINI_MODEL` | optional | Replaces only the first model; the rest of the default chain stays. |
| `OVERSEAS_LLM` | optional | `off` blocks every model call even when a key is set. |
| `OVERSEAS_SESSION_SECRET` | production | HMAC key for session cookies (24 or more random characters). |
| `OVERSEAS_ADMIN_EMAIL`, `OVERSEAS_ADMIN_PASSWORD_HASH` | `/admin` | Admin login. Hash format `salt:scrypt-hex`. Admin is disabled without a hash. |
| `OVERSEAS_TRUST_PROXY` | behind a proxy | `1` trusts forwarded IP headers for rate limiting. |
| `OVERSEAS_INSECURE_COOKIES` | HTTP-only staging | `1` drops the `Secure` cookie flag. Never use on a public site. |
| `OVERSEAS_DOC_JUDGE`, `OVERSEAS_DOC_JUDGE_RAISE` | optional | Experimental AI judge for document review, off by default. |
| `OVERSEAS_DEMO_ACCOUNT` | optional | `on` or `off`. Unset means on in dev and test, off in production. |
| `OVERSEAS_DATA_DIR` | optional | Directory for `users.json` and `admin-sources.json`. |
| `NEXT_PUBLIC_SITE_URL` | build time | Public origin for canonical URLs, sitemap and Open Graph. |

### Docker

The `Dockerfile` builds a Next.js standalone image on `node:22-bookworm-slim` and installs MarkItDown. `docker-compose.yml` runs one container with a named volume for `/app/data`, published on `127.0.0.1:3000`.

```bash
cp .env.example .env.local    # set OVERSEAS_SESSION_SECRET and the admin values
docker compose up --build -d
curl http://localhost:3000/api/health
```

Run a single replica behind a TLS-terminating reverse proxy such as Caddy or nginx. Accounts are files on the volume and rate limits are held in memory, so the app is not designed for multiple replicas or serverless hosting.

## Testing

```bash
pnpm test            # Vitest: unit, golden and security suites
pnpm typecheck       # tsc --noEmit
pnpm lint            # viewport lint and ESLint
pnpm validate-data   # dataset integrity checks
pnpm palette-check   # design token check
pnpm test:e2e        # Playwright end-to-end and accessibility specs
```

Last local run of `pnpm test` (30 November 2026): 48 test files, 529 tests, all passing. CI (`.github/workflows/ci.yml`) runs install, lint, typecheck, test, build and the performance budget, plus a Docker image build, on pushes to `main` and on pull requests.

## Data sources and verification

| Data | Scope | Location |
| :--- | :--- | :--- |
| Scholarship catalogue and rules | 15 schemes and 68 rules. 7 schemes have full rule checks (LPDP SHARE, LPDP STEM, Chevening, Fulbright Master's, Australia Awards, MEXT Research, DAAD EPOS), 1 has partial rules (LPDP with Australia Awards), and 7 are listed with a link to the official portal only | `data/dataset/`, `data/research/` |
| Source-change fixtures | Input for the plan reviewer | `data/changes.json` |
| World map and living costs | Natural Earth 110m coastlines and borders; monthly city cost breakdowns | `frontend/lib/world-coastlines.ts`, `frontend/lib/living-costs.ts` |
| Document rubrics | Review criteria for essays, motivation letters, recommendation letters and CVs | `backend/src/agents/document-rubrics.ts` |

Every rule was taken from a public page on the official scholarship portal, and the source URL is stored with the rule. `data/dataset/manifest.json` records the dataset version (`2026.11.30-verified`), its hash (`35561bb6`), and `verifiedRuleCount: 68`: all 68 encoded rules were re-checked against their official cited pages on 30 November 2026. `pnpm validate-data` checks the dataset structure. `pnpm check-sources` compares stored source snapshots and reports any source it could not check as `unchecked`, never as `unchanged`; `.github/workflows/source-monitor.yml` runs `scripts/check-sources.ts --live` on a daily schedule (07:00 WIB) and uploads the JSON audit artifact. Scholarship criteria change each cycle, so the official portal is always the final reference.

## AI assistance

We disclose all material AI assistance, as the STACK 2026 rules require.

- **Google Gemini API (runtime feature).** Writes agent explanations and bilingual chat replies, extracts structured CV evidence, runs optional image OCR, and gives document-review feedback. It is optional; the deterministic core runs without an API key.
- **Claude Code (Anthropic), coding assistant.** The team designed, directed and reviewed the architecture and all deliverables. Claude Code generated a substantial part of the implementation code, refactoring and automated tests under team direction. A team member reviewed, tested and merged every change.
- **AI research agent (Claude Code).** Drafted the initial JSON rule records in `data/` from official scholarship pages. Team Leader Arya Bisma Putra Refman completed human verification of all 68 rules on 30 November 2026 (68 of 68 verified).
- **Semifinal proposal and visual assets.** AI tools assisted with checking facts against the repository, editing prose, producing Figures 3.1, 4.1 and 4.2, and drafting reef shark pond sprite artwork. The registered team members reviewed the final submission.

The team remains responsible for all submitted work.

## Credits

Third-party fonts, libraries, photographs and 3D scene code, with their licenses, are listed in [docs/credits.md](docs/credits.md). The 3D Agent Office scene uses the MIT-licensed agentic-office rendering library and the MIT-licensed Three.js library (both third-party dependencies vendored under `frontend/public/agent-office/`); the galleon, crew, and voyage scene are original.

## Team

Team digendongtitut, Institut Teknologi Sepuluh Nopember.

| Member | Role |
| :--- | :--- |
| Arya Bisma Putra Refman | Team Leader. System architecture and backend |
| Ica Zika Hamizah | User research, Agent Office and interface design |
| Ni'mah Fauziyyah Atok | Visual identity, planning, and explanatory video |
| Aditya Reza Daffansyah | Workspace interface and documentation |

## License

This repository has no open-source license. All rights reserved by Team digendongtitut. Third-party components keep their own licenses, listed in [docs/credits.md](docs/credits.md).
