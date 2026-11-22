<div align="center">
  <img src="frontend/app/icon.svg" width="96" alt="Overseas Logo" />

  <h1>Overseas</h1>

  <p><strong>CV-grounded scholarship checking and deterministic rules engine with a live 3D multi-agent workspace for Indonesian students</strong></p>

  <p>STACK 2026 GDGoC ITB — Case 1: Smarter Campus and Learning</p>

  <p>
    <img src="https://img.shields.io/badge/STACK%202026-GDGoC%20ITB-E8B84B?style=for-the-badge" alt="STACK 2026 GDGoC ITB" />
    <img src="https://img.shields.io/badge/Frontend-Next.js%2016%20%7C%20React%2019%20%7C%20TypeScript-61DAFB?style=for-the-badge&logo=nextdotjs&logoColor=black" alt="Frontend" />
    <img src="https://img.shields.io/badge/Backend-Node%2022%2B%20%7C%20SSE%20%7C%20Zod-009688?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Backend" />
    <img src="https://img.shields.io/badge/3D%20%26%20Graphics-Three.js%20%7C%20WebGL%20%7C%20Canvas%202D-379C95?style=for-the-badge" alt="3D and Graphics" />
    <img src="https://img.shields.io/badge/AI-Gemini%20Cascade%20%2B%20Rules%20Engine-7C3AED?style=for-the-badge" alt="AI" />
    <img src="https://img.shields.io/badge/Tests-184%20passing-2EA44F?style=for-the-badge&logo=vitest&logoColor=white" alt="Tests" />
    <img src="https://img.shields.io/badge/Security-RBAC%20%7C%20HMAC--SHA256%20%7C%20UU%20PDP-0B1C3A?style=for-the-badge" alt="Enterprise Security and Privacy" />
  </p>

  <p>
    <a href="#running-locally"><strong>Quick Start</strong></a> ·
    <a href="#features"><strong>Features</strong></a> ·
    <a href="#screenshots"><strong>Screenshots</strong></a> ·
    <a href="#architecture"><strong>Architecture</strong></a> ·
    <a href="#rules-engine--methodology"><strong>Methodology</strong></a> ·
    <a href="#data-sources"><strong>Data Sources</strong></a> ·
    <a href="#api"><strong>API</strong></a>
  </p>

  <img src="docs/screenshots/01-landing-hero.png" width="900" alt="Overseas Landing Page: Interactive 4-Theme Photo-ASCII Horizon and Ocean Reflection" />
</div>

> [!IMPORTANT]
> Overseas is a preparation and scholarship-requirement checking workspace grounded in your CV and publicly documented scholarship guidelines. Overseas is **not an official eligibility decision** and never outputs fabricated percentage match scores. Every rule row is labelled `Unverified` (`0 Verified` by human reviewers). Always consult the official scholarship portal for final eligibility terms, deadlines, and applications.

## Table of Contents

1. [Problem](#problem)
2. [Overview](#overview)
3. [Features](#features)
4. [Screenshots](#screenshots)
5. [Try It in Three Steps](#try-it-in-three-steps)
6. [Running Locally](#running-locally)
7. [Architecture](#architecture)
8. [Rules Engine & Methodology](#rules-engine--methodology)
9. [Validation & Limitations](#validation--limitations)
10. [Data Sources](#data-sources)
11. [API](#api)
12. [Testing](#testing)
13. [Repository Structure](#repository-structure)
14. [Additional Documentation](#additional-documentation)
15. [Team](#team)
16. [License & Attribution](#license--attribution)

## Problem

Indonesian postgraduate scholarship applicants face fragmented eligibility requirements that shift each cycle and contain strict edge cases:

| Challenge | Real-World Impact | Root Cause |
| :--- | :--- | :--- |
| Fragmented requirements across portals | Applicants must manually cross-check age cut-offs, GPA scales, IELTS/TOEFL minimums, work years, and LoA rules | 15+ international and domestic schemes with different policy structures |
| Misleading AI match scores | Generic tools claim *"87% match"* without auditable rule citations | LLM hallucinations without a deterministic rules engine |
| CV privacy exposure | Uploading personal CVs to third-party servers risks retaining NIK, contacts, and addresses | Lack of local-first architecture aligned with Indonesia UU PDP Law No. 27/2022 |

Official guidelines are already published openly by scholarship providers. What students need is a unified workspace that translates their CV into auditable answers: **which rules are met, which need confirmation, which documents to prepare, and how scholarship stipends compare against local living costs**.

## Overview

Overseas combines local CV extraction, an exact-arithmetic deterministic rules engine, and **7 specialist agents** inside a bilingual (**English & Indonesian**) local-first workspace:

- **One guided flow from CV to saved plan.** Upload your CV (`PDF`, `DOCX`, `IMG`, or `TXT`) after granting UU PDP consent, complete only genuinely missing profile fields, inspect matched scholarships in detail, and generate a 6-tab plan.
- **Live 3D multi-agent office.** `Postmaster` coordinates `Inspector`, `Planner`, `Telegraphist`, `Cartographer`, `Examiner`, and `Consul` over a closed 7-event SSE protocol inside a transparent Three.js studio synced to 4 time-of-day themes (`Morning`, `Afternoon`, `Evening`, `Night`).
- **Auditable honesty by design.** Every requirement runs through the deterministic engine (`Met`, `Partly met`, `Not met`, `Unknown`, `N/A`) with official source links — zero percent scores, zero fabricated eligibility promises.
- **Local-first privacy.** Raw CV text lives in client memory only and is never written to `localStorage`, URLs, or server storage. Saved plans swim as interactive WebGL butterfly koi in your browser pond (`overseas.plans`, up to 20 plans).

## Features

### 1. Interactive Landing & Antarctic Aurora Footer (`/`)
- Full-bleed Canvas 2D painterly ocean reflection with photo-ASCII landmarks (Mount Fuji, Eiffel Tower, Statue of Liberty, Big Ben, Sydney Opera House), sailing ship, wind-swayed foliage, and 4 real-time sky themes (`Morning`, `Afternoon`, `Evening`, `Night`).
- Underwater pelagic dive hosting an interactive walkthrough reel and transitioning into a full-screen Antarctic coast footer with folded procedural aurora light ribbons, penguin-masked sea reflections, and 6 crisp Emperor Penguins.

### 2. Frosted Folder CV Intake & Adaptive Follow-Up (`/start`)
- Signature frosted folder dropzone supporting **PDF, DOCX, IMG, and TXT** with live document preview and background text extraction.
- Explicit **UU PDP Law 27/2022** consent gate required before file processing.
- Extracts university, major, GPA, English test scores, work experience, and graduation year, then asks only genuinely missing scholarship inputs before unlocking Stage 2 (`/office`).

### 3. Live 3D Multi-Agent Office & Scholarship Picker (`/office`)
- Interactive Three.js 3D Agent Office (`overseas-office.js`) with corridor pathfinding, screen-space label collision separation, 4-theme lighting, and a live 6-step dependency HUD.
- **Stage 1 (Screening):** `Postmaster` and `Inspector` screen matched scholarships and open a 42/58 master-detail picker showing country banners, coverage pills, cycle windows, met vs. to-confirm rules, and official portal links.
- **Stage 2 (4-Tier Delegation):** Once you pick a target scholarship and press **Assign to team**, the remaining 5 specialists run in parallel to build your tailored workspace.

### 4. Six-Tab Scholarship Workspace & Document Review (`/office/[agent]` & `/plans/[id]`)
- **Check** (rule-by-rule deterministic audit), **To do** (prioritized action roadmap), **Timeline** (prep milestones and cycle windows), **Costs** (stipend vs. monthly living costs), **Documents** (upload & AI Examiner rubric workbench for essays, LoR, and CV), and **Community** (PPI & scholar networks).
- Bilingual **Koi Mascot Chatbot** with PII scrubbing and propose-only diff cards (`Apply` / `Dismiss` / `Undo` with `baseHash` staleness protection).

### 5. WebGL Butterfly Koi Pond & Folder Archive (`/plans`)
- Saved plans swim as 6-continent WebGL butterfly koi in an interactive pond alongside a switchable photo-folder archive, delete confirmation modal, and deterministic **Plan Reviewer** (`Changed`, `Missing`, `Next`).

### 6. Scholarship World Map & Living-Cost Atlas (`/map`)
- Natural Earth 110m coastlines and 333 country borders rendered inside a smoked-glass Cartographic Atlas Studio over luminous ASCII jellyfish, complete with Indonesia (`ID`) flight arcs, city dossiers, and a 3-column living-cost comparison studio.

### 7. Restricted Curator Vault & Visual Source Press Desk (`/admin`)
- Isolated behind a dedicated server-side **Administrator Vault** (`HttpOnly`, `SameSite=Strict`, HMAC-SHA256 session cookies, salted `scrypt` verification, brute-force lockout, and `X-Robots-Tag: noindex`). Never linked in public navigation or the landing footer.
- Features a **Visual Portal Registry** with live website captures of all 15 official scholarship portals, a sticky right-hand **Curator Inspector** with human verification toggles and reviewer notes, SSRF/DNS-safe HTTPS URL discovery, and a signed **Curator Audit Log**.

### 8. Public Field Almanac & Official Source Portal Atlas (`/about`)
- Editorial transparency spread featuring an interactive **Official Scholarship Portal Atlas** with live browser captures and direct links to all 15 authoritative scholarship websites, strict Rules-vs-AI disclosure, the 33-row honest build status ledger (`data/status.json`), and one-click UU PDP local data removal.

## Screenshots

### Landing World (Horizon, Pelagic Underwater Dive & Antarctic Coast)

| Interactive Landing Horizon (`/`) | Pelagic Underwater Marine Life & Walkthrough (`/`) |
| :---: | :---: |
| <img src="docs/screenshots/01-landing-hero.png" width="440" alt="Landing Hero Horizon with Photo-ASCII Landmarks and Sailing Ship" /> | <img src="docs/screenshots/02-landing-underwater-creatures.png" width="440" alt="Underwater Pelagic Dive with 3D-to-ASCII Marine Life and 4-Format CV Dropzone Walkthrough" /> |

| Antarctic Aurora & Penguin Coast Footer (`/`) | Field Almanac & Provenance Opening (`/about`) |
| :---: | :---: |
| <img src="docs/screenshots/03-landing-antarctic-footer.png" width="440" alt="Antarctic Aurora Curtains, 6 Emperor Penguins, and Auth-Aware Polar Footer" /> | <img src="docs/screenshots/15-about-transparency.png" width="440" alt="About Field Almanac Opening Spread with Portal Preview Collage and Dataset Provenance" /> |

### Stage 1 & 2: CV Intake, Live 3D Agent Office & Scholarship Picker

| Frosted 4-Format CV Dropzone (`/start`) | Live CV Preview & Adaptive Follow-Up (`/start`) |
| :---: | :---: |
| <img src="docs/screenshots/04-start-cv-folder.png" width="440" alt="Frosted Folder CV Dropzone Supporting PDF, DOCX, IMG, and TXT" /> | <img src="docs/screenshots/05-start-followup-preview.png" width="440" alt="Live CV Preview Card, Extracted Profile Chips, and Adaptive Follow-Up Questions" /> |

| Live 3D Multi-Agent Office (`/office`) | Inspector 42/58 Scholarship Picker Modal (`/office`) |
| :---: | :---: |
| <img src="docs/screenshots/06-agent-office-3d.png" width="440" alt="Live 3D Three.js Agent Office with 7 Specialist Agents and 6-Step Pipeline HUD" /> | <img src="docs/screenshots/07-agent-office-picker.png" width="440" alt="Inspector Master-Detail Scholarship Picker Showing LPDP SHARE and Rule Checks" /> |

### Stage 3 & 4: 6-Tab Workspace, Document Review & Saved Plans Pond

| 6-Tab Scholarship Plan Workspace (`/plans/[id]`) | AI Examiner Document Review Workbench (`Documents` Tab) |
| :---: | :---: |
| <img src="docs/screenshots/08-scholarship-detail-tabs.png" width="440" alt="Six-Tab Scholarship Plan Workspace for Chevening" /> | <img src="docs/screenshots/09-document-review-workbench.png" width="440" alt="AI Examiner Rubric-Based Document Review Workbench" /> |

| WebGL 6-Continent Butterfly Koi Pond (`/plans`) | Photo-Folder Plan Archive (`/plans` List View) |
| :---: | :---: |
| <img src="docs/screenshots/10-plans-koi-pond.png" width="440" alt="Interactive WebGL Butterfly Koi Pond with 6 Populated Saved Plans" /> | <img src="docs/screenshots/11-plans-folder-archive.png" width="440" alt="Photo-Folder Archive List View with Country Filter" /> |

### Cartographic Atlas, Public Source Atlas & Hardened Admin Vault

| Scholarship World Map & Living-Cost Atlas (`/map`) | Official Scholarship Portal Atlas (`/about#source-atlas`) |
| :---: | :---: |
| <img src="docs/screenshots/12-world-map-atlas.png" width="440" alt="Natural Earth World Map Atlas, Indonesia Flight Arcs, Living Costs, and ASCII Jellyfish" /> | <img src="docs/screenshots/16-about-source-atlas.png" width="440" alt="Official Scholarship Portal Atlas with Live Website Screenshots of All 15 Sources" /> |

| Restricted Curator Vault Sign-In (`/admin`) | Source Press & Verification Desk (`/admin` Authenticated) |
| :---: | :---: |
| <img src="docs/screenshots/13-admin-vault-login.png" width="440" alt="Restricted Administrator Curator Vault Login Gate" /> | <img src="docs/screenshots/14-admin-dashboard.png" width="440" alt="Authenticated Visual Portal Registry, Sticky Curator Inspector, and Audit Trail" /> |

## Try It in Three Steps

1. **Open `/start`**, accept the UU PDP local-processing consent, and drop your CV (`PDF`, `DOCX`, `IMG`, or `TXT`) — or answer the intake questions manually.
2. **Watch the 3D Agent Office (`/office`)**, compare matched scholarships inside the Inspector preview modal, and click **Assign to team** on your target scheme.
3. **Review your 6-tab plan**, save it to the **Plans Pond (`/plans`)**, and compare city living costs on **`/map`**.

## Running Locally

### Prerequisites
- **Node.js 22+**
- **pnpm 10+** (`corepack enable`)

### Install and Start

```bash
git clone https://github.com/ITHACKITS/GDGOC-ITB.git
cd GDGOC-ITB
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

### Optional Configuration (Live Gemini AI)

Overseas runs completely **without an API key** (the deterministic rules engine runs locally and AI agents use grounded deterministic templates labelled `Simulated`). To enable live Gemini synthesis, copy `.env.example` to `.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

## Architecture

```mermaid
flowchart LR
  U[User Browser] --> S["/start: Local CV Extraction & Intake"]
  S -->|Structured profile + consent| O["/office: 3D Agent Office"]
  O -->|POST /api/run SSE| R["2-Wave Orchestrator & Rules Engine"]
  R --> D[("15 Schemes & 68 Rules Dataset")]
  R --> G["Gemini Cascade / Deterministic Fallback"]
  O --> T["/office/[agent]: 6-Tab Plan & Document Review"]
  T -->|overseas.plans localStorage| P["/plans: WebGL Butterfly Koi Pond"]
  U --> M["/map: World Map & Living-Cost Atlas"]
  U --> A["/admin: Scholarship Source Dashboard"]
```

- **`pnpm-workspace.yaml` monorepo**: cleanly separates `frontend/` (Next.js 16 App Router), `backend/` (deterministic rules engine, catalogue loaders, and 7-agent logic), and `shared/` (Zod schemas and event contracts).
- **Enterprise security boundary**:
  - **Next.js 16 `frontend/proxy.ts`**: server-side route protection enforcing signed `HttpOnly` HMAC-SHA256 sessions on `/start`, `/office`, `/plans`, and `/map` (unauthenticated visitors redirect to `/login?next=<safe-path>` with Open Redirect sanitization).
  - **Role-Based Access Control (RBAC)**: `/admin` and `/api/admin/*` require a separate `SameSite=Strict` admin session authenticated via salted `scrypt` + `crypto.timingSafeEqual` with brute-force lockout; regular user cookies can never escalate to admin.
  - **Defense-in-depth HTTP & API hardening**: Same-Origin CSRF checks on mutations, sliding-window rate limiting, DNS-rebinding SSRF prevention on all outbound fetches, prototype-pollution guards, and enterprise security headers (`CSP`, `X-Frame-Options: DENY`, `HSTS`, `COOP`, `CORP`, `nosniff`, `Permissions-Policy`).
- **Stateless server**: every API route returns `Cache-Control: no-store`; plans persist exclusively in the user's browser.

## Rules Engine & Methodology

- **Deterministic rule evaluation (`backend/src/engine/`)**: evaluates age cut-offs, exact decimal GPA scale conversions, English test scores (`IELTS`, `TOEFL iBT`, `TOEFL ITP`), work hours/years, and document readiness with zero floating-point rounding drift.
- **2-Wave Batched SSE (`frontend/app/api/run/route.ts`)**: reduces live LLM call count by ~70% using 2 compact batched calls across `GEMINI_MODEL_CASCADE` with 60-second per-model `429`/`503` cooldowns and bilingual data-grounded fallback.
- **Honesty & privacy guards**:
  - `scrubUserMessage` strips emails, phone numbers, and 16-digit Indonesian NIKs before chat dispatch.
  - `sanitizeEligibilityClaims` replaces absolute eligibility promises or percent match claims with Inspector-grounded phrasing.

## Validation & Limitations

- **Verification status**: `0 of 68 rules verified by a person` — all published criteria are sourced from official portals and transparently reported on `/about` (`data/status.json`).
- **Cycle changes**: scholarship deadlines and criteria change each year; use the **Plan Reviewer** (`/plans/[id]`) and official portal links attached to every rule.
- **Device-local storage**: clearing browser storage or clicking **Delete my data** permanently removes saved plans on that device.

## Data Sources

| Category | Scope | Location |
| :--- | :--- | :--- |
| Scholarship catalogue & rules | 15 schemes (LPDP, Chevening, Fulbright, DAAD EPOS, MEXT, Australia Awards, GKS, Erasmus Mundus, Türkiye Bursları, Stipendium Hungaricum, Manaaki NZ, etc.) with 68 rules | `data/dataset/`, `data/research/` |
| Source-change fixtures & status | Deterministic source-change detection for Plan Reviewer & transparency ledger | `data/changes.json`, `data/status.json` |
| World map & living costs | Natural Earth 110m coastlines/borders & city monthly cost breakdowns | `frontend/lib/world-coastlines.ts`, `frontend/lib/living-costs.ts` |
| Document rubrics | Examiner criteria for essays, motivation letters, recommendation letters, and CVs | `backend/src/agents/document-rubrics.ts` |

## API

All endpoints return `Cache-Control: no-store` and validate input payloads with Zod.

| Endpoint | Method | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | Service status, dataset hash, and LLM availability |
| `/api/auth/login`, `/register`, `/logout`, `/session` | `POST`, `GET` | Public / Session | Salted `scrypt` authentication and signed `HttpOnly` user session management |
| `/api/admin/auth/login`, `/logout`, `/session` | `POST`, `GET` | Rate-limited / Admin | Isolated `SameSite=Strict` administrator vault authentication |
| `/api/cv-analyze` | `POST` | User Session | Local-first CV extraction (`PDF`/`DOCX`/`IMG`/`TXT`) and adaptive follow-up gap detection |
| `/api/run` | `POST` | User Session | 7-event SSE stream for Stage 1 (`screen`) and Stage 2 (`delegate`) |
| `/api/chat` | `POST` | Session (Workspace) / Rate-limited (Companion) | Tab-grounded bilingual chatbot with PII scrubbing and `baseHash` diff proposals |
| `/api/review` | `POST` | User Session | SSE stream for deterministic **Plan Reviewer** (`Changed`, `Missing`, `Next`) |
| `/api/document-review` | `POST` | User Session | Examiner rubric evaluation for uploaded essays, recommendation letters, and CVs |
| `/api/admin/sources` | `GET`, `POST`, `PATCH`, `DELETE` | **Admin Session (`401` otherwise)** | SSRF-safe custom scholarship source registry, verification overrides, and audit log |

## Testing

```bash
pnpm test            # 184 Vitest tests: rules engine, fast-check properties, golden fixtures, security RBAC/CSRF & UI
pnpm typecheck       # TypeScript checks (root & frontend)
pnpm lint            # Viewport lint + ESLint (0 errors)
pnpm palette-check   # Design-system color token validation
pnpm validate-data   # Integrity validation for all 15 schemes & 68 rules
pnpm build           # Production Next.js 16 build
```

## Repository Structure

```text
GDGOC-ITB/
├── README.md                 This document
├── package.json              Monorepo scripts and dependencies
├── pnpm-workspace.yaml       Workspace packages (frontend, backend, shared)
├── budget.json               Performance bundle budgets
├── backend/                  Rules engine, dataset loaders, and 7-agent pipeline
│   └── src/
│       ├── agents/           Agent skills, CV extraction, document rubrics, Gemini client, reducer, types
│       ├── data/             15-scheme catalogue, demo dossiers, Zod schemas
│       ├── engine/           Exact-decimal deterministic rules engine
│       └── plan/             Preparation route & packing-list generators
├── frontend/                 Next.js 16 App Router application
│   ├── app/                  Pages (/, /start, /office, /plans, /map, /admin, /about, /login, /register) & API routes
│   ├── components/           UI components, ASCII/WebGL canvases, 3D Agent Office, chatbots
│   ├── lib/                  Time themes, plans storage, world coastlines, living costs, EN/ID i18n
│   ├── public/               3D Agent Office engine, koi sprites, walkthrough media
│   └── styles/               Design tokens and modular stylesheets
├── shared/                   Shared Zod schemas and TypeScript contracts
├── data/                     Compiled dataset, changes.json, status.json
├── scripts/                  Data validation, palette, WCAG contrast, SVG budget, and perf checks
├── tests/                    Unit tests, golden suites, and Playwright E2E/a11y specs
└── docs/                     Screenshots, asset credits, specs, and agent architecture docs
```

## Additional Documentation

| Document | Contents |
| :--- | :--- |
| [docs/agent-skills.md](docs/agent-skills.md) | Seven specialist agents, local extraction cascade, and 2-wave SSE protocol |
| [docs/credits.md](docs/credits.md) | Complete register of fonts, icons, landmark photography, 3D assets, and visual inspirations |
| [docs/specs/desain.md](docs/specs/desain.md) | Visual design system, palette tokens, typography, and accessibility rules |
| [docs/specs/overseas_enterprise_spec.md](docs/specs/overseas_enterprise_spec.md) | Engineering specification, deterministic rules engine contract, and verification ledger |

## Team

Team **digendongtitut** for **STACK 2026 GDGoC ITB** (*Case 1: Smarter Campus and Learning*). Repository: [github.com/ITHACKITS/GDGOC-ITB](https://github.com/ITHACKITS/GDGOC-ITB).

## License & Attribution

Full attribution for third-party fonts, libraries, photography, and 3D scene modules is documented in [docs/credits.md](docs/credits.md).
