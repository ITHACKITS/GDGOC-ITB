# Overseas — Product & Engineering Specification (prototype-first)
**Version:** 2.1 (redesign), 2026-11-20 | **Product:** Overseas — personalized scholarship readiness platform for Indonesian students | **Team:** digendongtitut (STACK 2026, GDGoC ITB, Case 1: Smarter Campus and Learning)

> **How to read this document.** **Section 0.0** defines the **Overseas architecture and product delta** (per `my critic.md` and `.claude/handoff/overseas-current/contract.md`: Digital Postcard style, 2D Agent Office SSE protocol, in-browser CV extraction with UU PDP consent, 6-tab agent detail view, Flying Koi Chatbot + Sorting Crew, Koi Fish Pond plans, and 3-part Plan Reviewer). Sections 0.1–0.27 define the prototype rules engine, dataset, verification rules, status table (§0.17), and evaluation plan. Sections 1–22 describe the full product target. Where §0.0 and any later section disagree, **§0.0 and `my critic.md` win**.
>
> **Companion files.** `my critic.md` (current product brief), `desain.md` (Section 0 current design system + §7.1 Sorting Crew), `docs/credits.md` (asset & license register), `data/research/overseas_research.md` (verified facts with URLs, read method, confidence and access date 2026-11-20). Single status source: §0.17 and `data/status.json`.

## Table of contents

- [0.0 Overseas Architecture & Product Delta (per my critic.md)](#00-overseas-current-architecture--product-delta-per-my-criticmd)
- [0. Prototype scope](#0-prototype-scope)
  - [0.1 Status and honesty rules](#01-status-and-honesty-rules)
  - [0.2 The core flow (exact)](#02-the-core-flow-exact)
  - [0.3 Stamp catalogue (18 candidates, 15 shipped)](#03-stamp-catalogue-18-candidates-15-shipped)
  - [0.4 Encoded rules (Tier A and B)](#04-encoded-rules-tier-a-and-b)
  - [0.5 Confidence, verification and severity (one mapping, used everywhere)](#05-confidence-verification-and-severity-one-mapping-used-everywhere)
  - [0.6 Rule types and implementation waves](#06-rule-types-and-implementation-waves)
  - [0.7 Screens and routes (match desain §6)](#07-screens-and-routes-match-desain-6)
  - [0.8 Agents in the prototype](#08-agents-in-the-prototype)
  - [0.9 Stack decisions](#09-stack-decisions)
  - [0.10 Firebase decision and deviations from the abstract](#010-firebase-decision-and-deviations-from-the-abstract)
  - [0.11 Repository layout](#011-repository-layout)
  - [0.12 Data schemas (TypeScript)](#012-data-schemas-typescript)
  - [0.13 Engine conventions](#013-engine-conventions)
  - [0.14 Golden test plan](#014-golden-test-plan)
  - [0.15 Build steps and acceptance criteria](#015-build-steps-and-acceptance-criteria)
  - [0.16 Second-ring features and order](#016-second-ring-features-and-order)
  - [0.17 Honest status table](#017-honest-status-table)
  - [0.18 Final Day plan (handbook Preparation #4, Build Session)](#018-final-day-plan-handbook-preparation-4-build-session)
  - [0.19 Demo script (10 minutes, handbook pitching allocation)](#019-demo-script-10-minutes-handbook-pitching-allocation)
  - [0.20 Offline fallback, deployment and README requirements](#020-offline-fallback-deployment-and-readme-requirements)
  - [0.21 Source-change simulation and refresh cadence](#021-source-change-simulation-and-refresh-cadence)
  - [0.22 Evaluation plan (the handbook's trial metrics)](#022-evaluation-plan-the-handbooks-trial-metrics)
  - [0.23 Prototype-specific risk list](#023-prototype-specific-risk-list)
  - [0.24 Privacy for the prototype](#024-privacy-for-the-prototype)
  - [0.25 AI-use disclosure (handbook Technology and AI Usage rule 4)](#025-ai-use-disclosure-handbook-technology-and-ai-usage-rule-4)
  - [0.26 Known limitations (to repeat in the README and the pitch)](#026-known-limitations-to-repeat-in-the-readme-and-the-pitch)
  - [0.27 Mapping to the Final Phase rubric and to the Semifinal proposal](#027-mapping-to-the-final-phase-rubric-and-to-the-semifinal-proposal)
- [1. Product vision, positioning, principles](#1-product-vision-positioning-principles)
- [2. Users, segments, jobs-to-be-done](#2-users-segments-jobs-to-be-done)
- [3. Feature catalog](#3-feature-catalog)
- [4. Domain model](#4-domain-model)
- [5. Rules engine specification](#5-rules-engine-specification)
- [6. Content operations (ingestion, review, publishing)](#6-content-operations-ingestion-review-publishing)
- [7. AI system design](#7-ai-system-design)
- [8. System architecture](#8-system-architecture)
- [9. API specification (REST, versioned `/legacy`, JSON)](#9-api-specification-rest-versioned-legacy-json)
- [10. Data storage design](#10-data-storage-design)
- [11. UX, design system, accessibility, i18n](#11-ux-design-system-accessibility-i18n)
- [12. Notifications, calendar, integrations](#12-notifications-calendar-integrations)
- [13. Security, privacy, compliance](#13-security-privacy-compliance)
- [14. Quality engineering and evaluation](#14-quality-engineering-and-evaluation)
- [15. DevOps, reliability, observability](#15-devops-reliability-observability)
- [16. Analytics and KPIs](#16-analytics-and-kpis)
- [17. Business model and go-to-market](#17-business-model-and-go-to-market)
- [18. Trust, safety, legal](#18-trust-safety-legal)
- [19. Governance and team operating model](#19-governance-and-team-operating-model)
- [20. Launch readiness — definition of "ready to publish"](#20-launch-readiness--definition-of-ready-to-publish)
- [21. Phases (dependency order, no dates) and mapping to the STACK criteria](#21-phases-dependency-order-no-dates-and-mapping-to-the-stack-criteria)
- [22. Risks and decisions](#22-risks-and-decisions)
- [23. Sources and corrections log](#23-sources-and-corrections-log)
- [24. Resolved conflicts log](#24-resolved-conflicts-log)

---

## 0.0 Overseas Architecture & Product Delta (per my critic.md)

Section 0.0 supersedes the legacy `/hall` route, postage-stamp chrome, and 8-section declaration slip while preserving the deterministic rules engine, 15-scheme dataset (`0 Verified`), golden test suite, and honesty guarantees (`Unverified`, `Simulated`, `0 Verified`, `AI-made`, `Rules engine`, `No percent scores`). All 9 routes share the **Unified Dark Obsidian Pixel-Art / ASCII-Grid Aesthetic** (`desain.md` §0).

### 0.0.1 Monorepo Workspace Split (`pnpm-workspace.yaml`)

The repository is structured as a `pnpm` workspace (`pnpm-workspace.yaml` with `packages: ["frontend", "backend", "shared"]`, plus root compatibility bridge for Next.js and scripts) built under a strict zero-new-npm-install constraint:

| Workspace Package | Package Name | Responsibilities |
|---|---|---|
| `shared/` | `@overseas/shared` | Shared Zod v4 schemas and inferred TypeScript types: `AgentId`, `TabAgentId`, `StartAnswers`, closed 7-event `OfficeEvent` union, `OfficeState`, `PlanSnapshot`, `Proposal` operations, and `ReviewResult`. |
| `backend/` | `@overseas/backend` | Stateless Node 22+ native `node:http` API/SSE service (`backend/src/server.ts`, `backend/src/app.ts`) and pure TypeScript rules engine (`evaluateScheme`, `runCheck`, planner, telegraphist, cartographer, examiner, plan reviewer), dataset (`schemes.json`, `rules.json`, `cycles.json`, `sources.json`, `costs.json`), SSE streamer, and golden test suite. |
| `frontend/` | `@overseas/frontend` | Next.js App Router UI (`/` to `/plans/[id]`), pure Agent Office event reducer (`reduceOfficeEvent`), built-in dependency-free in-browser PDF text stream extractor (`extractPdfTextInBrowser` in `components/workspace-runtime.ts` and `lib/cv-extract.ts`), `localStorage` plan manager (`overseas.plans`), Flying Pixel-Koi Chatbot, and Sorting Crew (`SortingCrewOverlay`) WAAPI animation. |

### 0.0.2 9-Screen Route Map & Unified Dark Obsidian Pixel-Art Flow

All screens render over the global dark obsidian `#090A0D` ground with `12px` `#14161D` pixel-grid lines, frosted dark-glass `#0F1117` surfaces, `#F4ECE0` cream ink (`>15:1` AAA), `#B4BCC8` secondary text, `#64B5D6` harbour cyan links, and the ONE `48px` `.btn` system (`.btn--primary` warm-cream `#F4ECE0` fill / `#090A0D` text; `:focus-visible` `3px solid #E0531F` Koi Vermilion ring):

| Screen | Route | Purpose & Contract |
|---|---|---|
| **Screen 1 & 2** | `/` | **Dark ASCII Koi Pond Hero + `"Start"` CTA:** Full-bleed dark obsidian `#090A0D` interactive ASCII/pixel-grid koi pond canvas (`<AsciiKoiPondCanvas koiCount={18} />`, `12px` cell pitch, clickable to drop golden `#E8B84B` pixel food pellets; static initial frame under `prefers-reduced-motion: reduce`), floating dark-glass `TopBar` pill bar, monumental cream `#F4ECE0` `OVERSEAS / ABROAD` display title (`.pc-sr-only` `"Find your way abroad."`), 1-line subtitle, single `48px` Primary `"Start"` button (`href="/start"`), and 3 honesty chips (`"Unverified"`, `"AI-made"`, `"No percent scores"`). Word budget `<= 25`. Zero backend calls on load. |
| **Screen 3** | `/start` | **Dark ASCII Koi Pond, CV Upload + 3 Chip Questions:** Full-bleed `<AsciiKoiPondCanvas koiCount={16} />` with centred frosted dark-glass prompt card (`#0F1117`). UU PDP Law 27/2022 consent gate (`"I agree to process my CV here only. Delete anytime."`) disables file upload (`disabled={!consent}`, `aria-disabled={!consent}`) and drag-and-drop until checked. Built-in dependency-free browser PDF stream text extractor reads text in browser (`"Read N words."`, `"Delete CV"`, paste fallback `"No text found. Paste it here."`), plus `"Skip CV"`, `"Try a demo"` (7 synthetic dossiers), 3 chip questions (`"Where to study?"`, `"Degree?"`, `"Start year?"`), and single-row `.pc-dark-toolbar` with right-aligned `"Continue"`. Word budget `<= 45`. |
| **Screen 4** | `/office` | **2.5D Isometric Night-Studio Pixel-Art Agent Office:** Crisp `shapeRendering="crispEdges"` SVG night-studio scene (`IsometricOfficeScene.tsx`, `viewBox="0 0 1200 720"`) showing glass-partitioned `Postmaster` walnut office + 6 walnut pixel desks (`Inspector`, `Planner`, `Telegraphist`, `Cartographer`, `Examiner`, `Consul`), chunky pixel-art characters, capability labels (`"Rules engine"` / `"AI assistant"`), status lamps + literal status words (`"Waiting"`, `"Working"`, `"Done"`, `"Error"`), briefing meeting walk animation on `task` (`<= 3s`), glowing pixel postcard report animation arcing on `done` (`<= 1.5s`), quiet `"Skip animation"` (`< 200ms`), and Primary `"Open results"` on first `done`. Word budget `<= 20`. |
| **Screen 5 & 7** | `/office/[agent]` | **Dark-Glass 6-Tab Agent Detail + `"Save plan"`:** Frosted dark-glass Pixel Postcard sheet (`AgentDetailView.tsx`) with 6 tabs (`Check`, `To do`, `Timeline`, `Costs`, `Documents`, `Community`) each bearing a `24x24` `PostcardTabEmblem` pixel-art block icon, deterministic Postmaster summary line, max 5 rows per tab before `"Show more"`, `"Unverified"` chip on every row, `"0 Verified"` on tab headers, quiet `"Focus"` scheme selector, quiet `"Explain"` source drawer, and Secondary `"Save plan"` button (`overseas.plans`, max 20 plans, skippable pixel-koi swim animation + `"Plan saved."` toast with `"View plans"` and `"Undo"`). Chrome word budget `<= 15`. |
| **Screen 6** | `/office/[agent]` & `/plans/[id]` | **Flying Pixel-Koi Chatbot + Sorting Crew:** Floating bottom-right pixel-koi button (`FlyingChatbot.tsx`, 1 px float, arrow-key draggable). Opens dark-glass `"Ask or change this tab"` panel (`"No names, IDs or contacts."`, `"AI-made"` chip). Emits propose-only Diff cards (`set_dossier_field`, `mount_stamp`, `remove_stamp`, `add_route_stop`, `move_route_stop`, `remove_route_stop`) with `"Apply"`, `"Dismiss"`, and `"Undo"` (in-memory depth 10, `baseHash` check). Pressing Apply/Undo commits state at `t = 0` and plays the pixel-art **Sorting Crew** (`SortingCrewOverlay`: pixel manicule cursor + glowing vermilion dashed survey frame + pixel `"Changed"` / `"Restored"` badges; §0.16 item 2, `desain.md` §7.1). Chrome word budget `<= 10`. |
| **Screen 8** | `/plans` | **Dark 2-Column Pixel-Art Koi Pond Collection:** Left column renders the `#0B0D13` pixel-grid water basin with glowing pixel-ring water ripples and each saved plan from `overseas.plans` as an inline `shapeRendering="crispEdges"` pixel-art SVG `<button>` koi (`DriftingKoi`, `aria-label="Open plan: <name>"`) in 4 country-cycled palette patterns (`vermilion`, `harbour`, `teal`, `gold`), fixed size, name tag, and `"Check again"` lamp if a cited source changed since save. Right column renders frosted dark-glass `#0F1117` numbered plan cards with glowing coloured left accent bars, search/filter, `"List view"`, `"New plan"`, empty state (`"No plans yet."` + `"Start"`), and `"Delete my data"`. Word budget `<= 12`. |
| **Screen 9** | `/plans/[id]` | **Per-Plan View + 3-Part Plan Reviewer:** Reopens a saved plan with static 7-character pixel crew row, the 6 dark-glass tabs, `"Back to pond"`, `"Delete plan"` confirm dialog, and Flying Pixel-Koi Chatbot with ready chip `"Review this plan"` (`POST /api/review` SSE stream parsed with deterministic local fallback). Chrome word budget `<= 15`. |
| **About** | `/about` | **Honesty & Privacy Page:** Dark pixel-art frame header rendering `data/status.json` verbatim (33 rows matching §0.17), dataset version and SHA-256 short hash, `0 of 68 rules verified by a person`, AI-use and Sorting Crew disclosures, UU PDP privacy summary, and `"Delete my data"`. |
| **Components** | `/dev/components` | **Design System Verification Workbench:** Dark pixel-art palette token grid, the ONE `48px` button system (`Primary`, `Secondary`, `Quiet`), Fraunces + Nunito type scale (`14, 16, 20, 28, 48 px`), `24x24` pixel-art tab emblems, pixel koi sprites, pixel agent characters, and pixel Sorting Crew primitives. |

### 0.0.3 Closed 7-Event Agent Office SSE Protocol & Pure Reducer (`reduceOfficeEvent`)

Inspired conceptually by the MIT `agentic-office` event model (zero code reused). Every event is validated with Zod and text fields are clipped to `<= 200` characters:

| Event Type | Payload Schema | Reducer & UI Behaviour |
|---|---|---|
| `task` | `{ type: "task", text: string, mode: "live" \| "simulated" }` | Sets run mode (`"live"` or `"simulated"`), Postmaster status to `"working"`, bubble `"Team, new plan."`, and triggers the `<= 3s` briefing table meeting animation. |
| `spawn` | `{ type: "spawn", agent: AgentId, label: string, parent: "postmaster" }` | Transitions `agent` from `"waiting"` to `"working"` with bubble `"On it."` |
| `tool` | `{ type: "tool", agent: AgentId, tool: string }` | Records active deterministic step (e.g., `rules.evaluate`, `planner.gaps`, `telegraphist.timeline`, `cartographer.costs`) and keeps `agent` in `"working"` status. |
| `think` | `{ type: "think", agent: AgentId }` | Marks `agent` as `"thinking"` (displayed with literal status word `"Working"`) during model/template synthesis. |
| `message` | `{ type: "message", from: AgentId, to: AgentId, text: string }` | Clips `text` to 200 chars, updates agent speech bubble, and queues a flying postcard report when `to === "postmaster"`. |
| `done` | `{ type: "done", agent: AgentId, ms: number, result: unknown }` | Marks `agent` as `"done"`, stores typed tab output in `agentOutputs[agent]`, reveals `"Open results"` button on first `done`, and queues the `<= 1.5s` flying postcard report to Postmaster. |
| `error` | `{ type: "error", agent: AgentId, reason: string }` | Marks `agent` as `"error"` with a short reason code (never a stack trace) and surfaces `"Try again"`. |

- **Pure Reducer Contract (`reduceOfficeEvent(state, event) -> state`):** Deterministic, side-effect-free, and timer-free. Unknown event types are safely ignored and increment `ignoredEventCount` without throwing.
- **3 Run Modes:**
  1. **Live (`ANTHROPIC_API_KEY` set):** Rules agents (`inspector`, `planner`, `telegraphist`, `cartographer`) run deterministically; AI agents (`postmaster`, `examiner`) call the model; AI outputs carry `"AI-made"`.
  2. **No-Key (`ANTHROPIC_API_KEY` unset):** Rules agents run deterministically; `postmaster`, `examiner`, chat, and reviewer use deterministic templates/scripted turns with `task.mode = "simulated"` and `"Simulated"` chips.
  3. **Backend-Down (offline replay):** Frontend replays pre-recorded engine event streams for demo dossiers through `reduceOfficeEvent` with `"Simulated"` chip; custom offline answers show `"Server not reachable. Try the demo."`

### 0.0.4 Stateless API Contract (`GET /health`, `POST /api/run`, `POST /api/chat`, `POST /api/review`)

| Endpoint | Method | Request Body | Response & Guards |
|---|---|---|---|
| `/health` (and `/api/health`) | `GET` | none | `200 OK` JSON `{ status: "ok", mode: "live" \| "simulated" }`, `Cache-Control: no-store`. |
| `/api/run` | `POST` | `{ answers: StartAnswers, cvText?: string, consent?: boolean, today?: string, dossier?: Dossier }` | `text/event-stream` SSE of `OfficeEvent` items (`Cache-Control: no-store`, default `today: "2026-11-20"`). Rejects requests containing `cvText` without `consent: true` (`400`). Rejects payloads `> 100 kB` (`413`). Never logs request bodies. |
| `/api/chat` | `POST` | `{ messages, tabId, tabSummary, snapshotHash, dossier, focusSchemeId }` | JSON / stream response with assistant reply (passed through deterministic eligibility text guard), provenance `Sources` line, and validated `Proposal` Diff card (`Cache-Control: no-store`, `<= 100 kB` body cap, zero body logging). Never receives `cvText`. |
| `/api/review` | `POST` | `{ plan: PlanSnapshot, today?: string }` | `text/event-stream` SSE (`OfficeEvent` frames ending with `done` containing the 3-part `ReviewResult` `changed`, `missing`, `next` and optional update `Proposal`; `Cache-Control: no-store`, `<= 100 kB` body cap, stateless). |

### 0.0.5 Browser CV Extraction & UU PDP Law 27/2022 Privacy Contract

1. **Explicit Consent Gate First:** The `/start` screen renders the consent checkbox `"I agree to process my CV here only. Delete anytime."` before the file drop zone. `"Choose file"`, `<input type="file">`, and drag-and-drop are disabled (`disabled={!consent}`, `aria-disabled={!consent}`) until ticked.
2. **Dependency-Free In-Browser PDF Text Stream Extraction:** `extractPdfTextInBrowser` (`components/workspace-runtime.ts` and `lib/cv-extract.ts`) extracts text from PDF content streams directly in the browser with zero external npm PDF runtime dependencies. The raw `.pdf` file bytes never leave the browser. If a scanned or compressed PDF contains zero extractable text, `/start` displays `"No text found. Paste it here."`
3. **Ephemeral Memory-Only Storage:** Extracted `cvText` is held strictly in in-memory client state (`memoryCvState`) for the `/api/run` call (where prefill fields are marked `"From your CV. Check it."` and passed to the model only inside `<untrusted_cv>` delimiters when a key is configured). `cvText` is **never** written to `localStorage` (`overseas.plans` or `overseas.personal`), `sessionStorage`, URL query strings, or server logs.
4. **Immediate Erasure:** Clicking `"Delete CV"` clears the in-memory `cvText` immediately. Clicking `"Delete my data"` on `/start`, `/plans`, or `/about` wipes all saved plans, dossiers, and session state.

### 0.0.6 Plan Reviewer Deterministic 3-Part Check & Apply/Undo Proposal Contract

When a user opens `/plans/[id]` and clicks `"Review this plan"`, `POST /api/review` evaluates the saved `PlanSnapshot` against the current dataset, `data/changes.json`, and `today` (`"2026-11-20"`) in three deterministic steps before any model/template phrasing:
1. **`Changed`:** Lists any official source URLs or cycle dates cited by the plan's focus scheme that changed since `plan.sourcesAsOf` (via `data/changes.json` and `isCheckOutOfDate`), or `"Nothing changed."` if none.
2. **`Missing`:** Lists all `not_met` or `unknown` requirements and undone `To do` gap actions for the focus scheme, ordered by route deadline date.
3. **`Next`:** Identifies the nearest upcoming dated step on the `Timeline` tab.
4. **Propose-Only Edits:** Both the Screen 6 Chatbot and Screen 9 Plan Reviewer use the closed 6-operation proposal contract (`set_dossier_field`, `mount_stamp`, `remove_stamp`, `add_route_stop`, `move_route_stop`, `remove_route_stop`) with Zod validation, `baseHash` staleness check, user-clicked `"Apply"`, in-memory `"Undo"` (depth 10), deterministic eligibility text guard (`"I cannot determine eligibility without running the Inspector."`), and the Sorting Crew replay.

---

## 0. Prototype scope

This section is the contract for what the team builds first and shows at STACK 2026. Sections 1-22 describe the full product that the prototype is a slice of. Where §0 and a later section disagree, **§0 wins for the prototype** (and **§0.0 wins** for all Overseas screens, architecture, and routes). Names, screens, routes and fields in §0.1–§0.27 reflect the historical baseline except where updated by §0.0 and §0.17.

**Prototype core and cut lines.** The user's four requirements (the stamp theme, an agent-office-like world, a site that is not an ordinary website, a parallax landing) are prototype core, not extras. Cut lines (§0.15): **A** = engine, data and List view (steps 0-5); **A2** = A plus a static Hall with real hotspots (step 6) and a static landing hero with the layered scene and no scroll-linked motion (step 8a); **B** = scroll-linked parallax, dossier travel, Indonesian translation; **C** = second-ring features and polish. A2 is the fallback state on Final Day. The theme (stamps, postmarks, the Hall, the harbour look) is never cut; only motion and breadth are.

### 0.1 Status and honesty rules

- **Current build status lives in `§0.17` (`data/status.json`).** *(Historical pre-build baseline note from the initial 2026-11-20 spec draft: at initial drafting every feature in §0 was `Planned`; see `§0.17` and `data/status.json` for the live implemented status across all 33 rows.)*
- Status labels used everywhere: `Done`, `In progress`, `Planned`, `Simulated` (handbook General Competition Rules 5-7). The table in §0.17 is the single source; update it before every submission.
- **Verified** has one meaning in this project: a rule is *Verified* only when (a) its source confidence is `high` (page text read on the official provider page or provider-hosted document) **and** (b) a human teammate has re-read that official page and recorded `verifiedAt` and `verifiedBy` on the rule. The research file was produced by AI agents; their reading counts as (a), not (b). Until step 1 of §0.15 finishes, the dataset contains zero Verified rules and the app must show that (see §0.5).
- Demo data is synthetic. Real people's CVs are never used in demos or trials (handbook Technology and AI Usage rule 8).
- **The prototype UI is English only** (handbook General Competition Rules, rule 1: submissions, presentations and pitches are in English). Every string lives in one message catalogue, so an Indonesian translation and an ID / EN switch can follow as step 9b of §0.15 (cut line B). Until it ships no Language control is rendered. Scheme names, official rule terms and test names keep the provider's wording.
- The prototype supports **decision support only**. The provider always decides eligibility. The words "eligible" and "you qualify" never appear as a conclusion in the UI.
- If the team does not reach the Final Phase, §0.18-§0.19 remain the plan for any later demo.

### 0.2 The core flow (exact)

One flow, built to be flawless before anything else (handbook Product Requirements 1: "at least one complete core user flow"). It needs no account, no network model call, and works offline after the first page load.

| Step | Screen (desain §6.1) | What the student does | What the system does (real behaviour) |
|---|---|---|---|
| C1 | S0 Landing `/` | Reads the parallax page; presses **Enter the post office** or **Go straight to the quick check** or **Open List view** | Static page, no data call. **Enter the post office** goes to `/hall` (S1 on a first visit); **Go straight to the quick check** goes to `/hall?place=drawer` with the S1 hint cards skipped and the heading "Choose a stamp to check"; **Open List view** goes to `/hall?view=list` |
| C2 | S1 Enter (first visit, 3 hint cards) | Dismisses or follows the hint cards | Stores "hints dismissed" in localStorage. Under 768 px the primary hint button reads "Choose a stamp" and the second is hidden (the card list already is List view); on desktop the buttons read "Show me the hall", "Open List view" and "Do not show again" |
| C3 | S2 Hall, **Stamp Drawer** | Chooses one stamp (scheme) from the 15 shipped stamps | Loads the dataset; shows stamp condition (Open / Closed / Expected / Unconfirmed) |
| C4 | S3 **Declaration slip** at the Verification Bench | Answers only the questions that scheme's rules need; may answer "I do not know" on any question | Derives the question list from the scheme's rules (`inputsNeeded`); fills the **Dossier drawer**; saves the dossier locally |
| C5 | S4 **Verdicts** | Presses **Send dossier to Inspector** | `inspector` runs the rules engine; one **postmark** per **slip** (requirement) with a reason line; **luggage tag** summary; **Sorting Rack** of seven areas; cycle banner; short disclaimer |
| C6 | S5 **Explain** (Inspector's notes) | Presses **Why?** on any verdict | Shows input used, rule text, reference date, rule version, source link, verified-on date, Verified/Unverified |
| C7 | S6 **Packing list** | Reads gap actions | `planner` lists one action per Partly met, Missing or Unknown verdict whose cause the student can fix, with what changes the verdict and the lead time **when the data has a sourced one, otherwise the text "Lead time not verified"**. An Unknown caused by "I do not know" gets the action "Find out: <input name>" with a link to the official page or to the field on the Declaration slip. Met and N/A produce no action (same sentence in `desain.md` §6.2, S6 Gap actions). Empty states: before any check, "No check yet. Every item you are missing or still need to find out will appear here after the Inspector has checked a stamp. [Open the Stamp Drawer]"; after a check with no gaps, "Nothing to pack. No requirement of this stamp shows Partly met, Missing or Unknown. Unverified rules are still listed on the verdicts page. [Open verdicts]" |
| C8 | S7 **Postal route** | Reviews dated stops; adds actions as stops | `telegraphist` merges cycle dates and chosen actions into an ordered list. Each action has an optional field "My own estimate (days)", stored in the dossier only and labelled "Your estimate, not from a source"; the route places the action at `closeAt` minus the estimate, and an action without an estimate is listed under the dated stops as "Date not set". For a Closed or Unconfirmed cycle the route adds a dashed stop "Last cycle (reference): registration DATE to DATE. Not a deadline." and the empty variant reads "No upcoming dates. This cycle closed on DATE and the next dates are not confirmed. Action stops from your packing list still appear here." |
| C9 | S8 **Stamp album** | Presses **Mount in album** | Saves the stamp and its latest verdicts locally |

**Done criteria for the core flow.** (1) All nine steps work with a keyboard only and in List view. (2) With the model API unreachable, steps C1-C9 behave identically. (3) The golden suite in §0.14 passes. (4) At least 4 of 5 usability-test participants (§0.22.4) finish C3-C9 without help. (5) Every verdict shown links to its official source and shows its verified-on date or the text "Not yet verified by a person".

**Behaviour the screens must show** (decided after the UX review; the same text goes into `desain.md`).

1. **Docket step model.** The core flow has five steps: 1 Choose a stamp, 2 Declare, 3 Verdicts, 4 Plan (Packing list and Postal route), 5 Mount. The Docket reads "Checking LPDP SHARE, step 2 of 5: Declare". Outside the core flow it shows the station name only. The step is derived from the URL state (§0.7), never from a timer. The Docket step is the step of the current screen; step 5 means the album page. Mounting from the Verdicts screen leaves the Docket at step 3, and the toast reads "Mounted in album. [Open album]" (the link goes to `/hall?place=album`).
2. **Declaration slip order.** (a) Variant questions of the scheme (level S2 or S3, criterion, funding option, track), each with "I do not know"; rules that depend on one show Unknown with the reason "Needs: criterion". (b) Date of birth as three labelled fields Day / Month / Year, no calendar widget; the derived age is shown back as "Age on 2026-12-31: 30" (demo dossier D1, below); the three date fields carry `autocomplete="bday-day"`, `bday-month` and `bday-year` (WCAG 1.3.5; the demo uses synthetic data, so the banner says "Use made-up data only", and nothing typed leaves the device). (c) GPA with a labelled scale selector (default 4.0). (d) Tests as a repeatable group (name, score, scale, test date). (e) One yes/no flag per `must_not` question. (f) Commitment checkboxes. Progress reads "Question n of N", with N counted from `inputsNeeded`. The dossier is entered once and pre-fills every later slip (WCAG 3.3.7). **Check your answers** (a final slip page, cut first inside step 3 if time runs out): a definition list of every answer with a "Change" link beside each (the link returns to this page), "You answered I do not know" lines shown distinctly, the line "Checking against reference date 2026-12-31", then the single primary button **Send dossier to Inspector**; the Docket stays "step 2 of 5: Declare".
   **Validation copy (final wording).** Validated when the user presses Next, not on each keystroke; on error focus moves to the first invalid field and an error summary at the top of the slip links to each one; every message names the field and the fix; "I do not know" is always the way out (it gives an Unknown verdict, never a blocked step). Date that does not exist: "That date does not exist. Check the day, month and year, or choose I do not know." Date of birth in the future: "Date of birth is in the future. Check the year." GPA outside the scale: "GPA must be between 0 and <scale max> on the <scale> scale. Change the scale or the number, or choose I do not know." Test date in the future: "Test date is in the future. Enter the date the test was taken." Empty field: "Enter an answer or choose I do not know." Number input accepts `.` or `,` as the decimal separator (§0.13 item 3).
   **Demo dossiers.** D1 is the persona drawn in `desain.md` S3 and S4 (born 1996-04-10, age 30 on 2026-12-31, limit 35, IELTS 6.0 taken 2024-03-02) and is the fixture for screenshots and the usability test. D2 is the blocked-age persona of the demo (§0.19: born 1990-12-31, age 36, limit 35) and of golden case G-AGE-2. Both live in `data/fixtures/profiles/`; `desain.md` §6.2 names its persona "demo dossier D1" (also `desain.md` §16).
3. **Reason line.** Every verdict row prints one reason line under the requirement name, generated from the rule result and never by a model: "You entered 1990-12-31, age 36 on 2026-12-31. Limit: 35." Unknown rows print "Needs: date of birth" or "You answered I do not know". The label stays **Missing** (contract). **Partly met** appears only on count rules and always prints the count ("Partly met: 2 of 3 documents").
4. **Cycle banner** above the blockers. Open: "Open until DATE (verified DATE)". Closed: "This cycle closed on DATE. Checked against the last official cycle, NAME." Expected: "Opens DATE. Checked against the announced rules." Unconfirmed: "Next dates are not confirmed. Checked against the last official cycle." Text first, stamp frame second. "verified DATE" is printed only when a person has re-read the dates; otherwise "Dates not yet verified by a person".
5. **Out of date.** Changing any dossier field while verdicts are shown marks them "Out of date" (a banner and the luggage tag dimmed with the words "Out of date") and shows **Send dossier to Inspector** again. Verdicts are never silently replaced. The live region announces "Dossier changed. Send it to the Inspector to update the verdicts." Every screen built from a check (Packing list, Postal route stops that came from a packing-list action, and each stamp in the album) prints "Built from the check of DATE" under its heading; when the dossier has changed since that check it reads "Out of date: built from the check of DATE. [Send dossier to Inspector]". The album record stores `checkedOn` (the `evaluatedOn` of the saved `CheckResult`) and shows "Checked DATE". Nothing is deleted or silently replaced.
6. **Short disclaimer** in the Verdicts footer: "Decision support only. The provider decides." The long form is in §0.8.
7. **Demo banner**, a one-line strip inside the Docket row of every `/hall` view, no close button: "Demo. Use made-up data only. Your answers stay on this device. The host sees ordinary web-request data, and AI helpers send a small summary only after you allow them." The last clause is rendered only when a model feature is built (at cut line A2 no AI feature exists, so it would imply something not built). (decided: the earlier wording "Nothing leaves this device except the optional chat" was false once Explain and the Examiner exist, and the host sees ordinary request data such as the IP address and user agent; the same string is used in `desain.md` §9.11). The About page carries a "Privacy and data" block of five lines: what stays on the device (dossier, album, route; `localStorage` key `overseas.personal`; the motion preference); what the host sees (IP address, user agent, URL and time, kept in host logs for the host's retention period, `[VERIFY]`: the hosting plan page read on 2026-11-20 by the A7 auditor states one hour of runtime logs on the Hobby plan); what a model call sends (derived fields, no names or documents) and to whom (Anthropic, processing outside Indonesia); how to delete (Menu, Delete my data); a contact for questions (`[fill in]`, team email).
8. **Delete my data** (in the Menu): a dialog "Delete saved data on this device? This removes your dossier, album, route and any suggested changes." with **Delete** and **Keep**; success toast "Deleted. Your saved data is removed." It also clears `sessionStorage` (model consent), the in-memory chat messages and the in-memory Undo stack; the motion preference is not personal data and is kept (decided). Chat messages and the Undo stack live in memory only, are never written to `localStorage` and are lost on reload, after which Undo is no longer offered (§0.16 item 2); no chat-related state is persisted.
9. **Model consent** (second ring): a dialog before the first model call (Postmaster, Explain in plain words) stating what is sent, to whom and that processing happens outside Indonesia; buttons "Allow for this session" and "No thanks, keep using the rest". Declining never blocks another feature.
10. **Source changed and stale.** A stamp whose source changed shows a corner slip "Source changed, re-verify pending" plus the dashed frame; the Explain panel of every rule that cites the source shows the same line and "Verified on DATE, source changed since". A rule not re-read for over 180 days shows "Not re-read for N days" in the same slot. Each state is text first, colour second.
11. **Loading, errors and undo copy.** Loading text ("Inspector is checking N rules.", "Planner is listing actions.", "Telegraphist is drawing the route.") is rendered only when the real work lasts longer than 300 ms (a timer started at the call and cleared at the result); below that nothing is shown, so the lines never pretend to compute. Once shown it stays at least 600 ms (the 300 ms and 600 ms values are design choices, to tune in the usability test). Counts use `Intl.PluralRules` ("1 rule", "14 rules"). The rules-load error offers **Copy error details** (stamp id, data version, engine version and error code, copied to the clipboard as plain text; nothing is sent) and **Choose another stamp**; there is no "Report this" button because the core flow calls no API, and About says "To report a problem, send the copied details to the team contact listed here." (`[fill in]`). **Remove from album** and **Delete stop** have no confirm dialog; they act at once and show "Removed from album. [Undo]" and "Stop deleted. [Undo]"; undo toasts stay at least 10 s and stay while hovered or focused (success toasts without an action keep the 6 s of `desain.md` §9.8); **Delete my data** keeps its confirm dialog because it is irreversible.
12. **Student-facing vocabulary.** Strings the student reads say "stamp", never "scheme", and "List view", never "plain list version" (scheme stays in code, data and this specification). Verdict screens print the one-sentence derived summary first in Explain (for example "Missing: your IELTS (taken 2024-03-02) is older than 2 years on 2026-09-22."), built from the same template as the reason line, never by a model; the audit fields follow it in the §9.3 order of `desain.md`. An unknown `scheme` in a link shows "That stamp was not found: `<id>`. [Open the Stamp Drawer]"; an unknown `why` for a known stamp keeps the verdicts visible and shows the notice inline above them with [Close] (`role="status"`).
13. **Motion never gates content.** Verdict data, the live-region sentence and the focus move are applied at t = 0 of the result; travel and postmarks are a visual layer on top. The 900 ms dossier travel plays on the first Send of a session only; later Sends use `--dur-base` (280 ms). Any key press, click or Esc completes the sequence at once. The focus move to the verdicts heading and the single summary announcement both happen at t = 0 of the result, not when the animation ends (decided: one rule for verdicts and for chat edits); the summary is announced once and per-postmark animation never announces.

```mermaid
sequenceDiagram
  actor S as Student (synthetic dossier)
  participant UI as Hall UI (browser)
  participant I as Inspector (rules engine)
  participant P as Planner
  participant T as Telegraphist
  participant L as localStorage
  S->>UI: choose stamp at the Stamp Drawer
  UI->>UI: derive questions from the scheme rules
  S->>UI: fill the Declaration slip (or answer "I do not know")
  UI->>L: save dossier
  S->>UI: Send dossier to Inspector
  UI->>I: evaluate(scheme, referenceCycle, dossier, now)
  I-->>UI: verdicts, luggage tag, rack
  S->>UI: Why? on a verdict
  UI-->>S: Inspector's notes (input, rule, date, source)
  UI->>P: gaps from verdicts
  P-->>UI: packing list (sourced lead times only)
  UI->>T: cycle dates and chosen actions
  T-->>UI: ordered postal route
  S->>UI: Mount in album
  UI->>L: save stamp and verdicts
```

### 0.3 Stamp catalogue (18 candidates, 15 shipped)

Source: `data/research/overseas_research.md` §2 (access date 2026-11-20). The abstract promises "15 to 20 curated scholarships". Decision: **ship 15**, hold back 3 whose Indonesian eligibility could not be confirmed from an official page (rows 15, 16, 18). A held stamp is not shown in the app. Every shipped stamp has at least one official or government source that includes Indonesian applicants.

**Cycle status vocabulary** (the stamp condition in the glossary):

| Status | Meaning | Rule for use |
|---|---|---|
| `open` | Inside an official application window, or the provider says applications are accepted now | May show a close date only if the provider published one |
| `closed` | The latest official cycle has ended and no future date is published | Show the last cycle's dates labelled "last cycle" |
| `expected` | The provider published the dates of a future cycle | Show those dates and their timezone |
| `unconfirmed` | The next cycle is likely but no official page confirms dates, or official pages conflict | Never show an invented date; show the last known cycle labelled "last cycle, unconfirmed" |

Status is derived from dates by `cycleStatus(cycle, now)` (§0.13) whenever dates exist; `statusOverride` is used where the provider gives no opening date or no dates at all (an `open` override needs a source quote that applications are accepted now, data check D-11).

**Catalogue (status as of 2026-11-20).** Tier A = deep rules (§0.4); Tier B = few rules; Tier C = listing only (no encoded rules; the stamp shows a dash instead of a numeral). "Conf." is the confidence of the cycle record, from the research file.

| # | Stamp id | Scheme | Stamp country text | Level | Tier | Ships | Condition on 2026-11-20 | Key dates (timezone) | Conf. |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `lpdp-share` | LPDP SHARE | Indonesia | S2/S3 | A | yes | Closed | Tahap 2 2026: registration 2026-06-30 to 2026-07-31; objection results 2026-09-22; final results **2026-11-30**; Tahap 1 2027 not announced. Timezone not stated on the page (WIB assumed, `[VERIFY]`) | high (rules), medium (volatile dates) |
| 2 | `lpdp-stem` | LPDP STEM Industri Strategis | Indonesia | S2/S3 | A | yes | Closed | Same Tahap 2 dates as row 1. Page title says "Tahap 1" but lists Tahap 2 dates (stale title) | medium |
| 3 | `chevening` | Chevening (cycle "2027/28") | United Kingdom | UK master's | A | yes | Closed | Applications closed 2026-10-06 11:00 UTC (the day comes from a search excerpt of the Indonesia page and a British Council listing; the fetched official pages give the month and the time only; medium); offer deadline 2027-07-08 17:00 BST (high). Next cycle not announced | status high, rules medium-high |
| 4 | `fulbright-masters` | Fulbright Master's (AMINEF) | United States | US master's | A | yes | **Open** | Closes **2027-02-15 23:59 WIB** (= 2027-02-15 16:59 UTC); referees may submit up to 2 weeks later. No opening date is published, so the cycle record carries `statusOverride: open` and `closeEndOfMinute: true` | medium-high |
| 5 | `australia-awards` | Australia Awards Scholarships Indonesia, Masters and PhD, 2028 intake | Australia | AU master's/PhD | A | yes | Expected | Opens 2027-02-01 (time not stated); closes **2027-04-28 11:00 WIB** (= 04:00 UTC; the close is that exact instant, the end-of-minute convention is not applied) | medium |
| 6 | `mext-research` | MEXT Research Students (Embassy recommendation) | Japan | JP master's/PhD | A | yes | Closed | FY2027: registration 2026-04-01 to 2026-04-22 (documents arrive by 23:59 WIB); FY2028 not announced | high |
| 7 | `daad-epos` | DAAD Development-Related Postgraduate Courses (EPOS), selected courses | Germany | DE postgraduate | A (limited) | yes | Unconfirmed | Deadlines are set per course; no programme-wide date | medium |
| 8 | `lpdp-australia-awards` | LPDP-Australia Awards | Australia | AU master's/PhD | B | yes | Unconfirmed | Dates on AAI Important Dates `[VERIFY]` | rules high, dates unverified |
| 9 | `fulbright-phd` | Fulbright PhD | United States | US PhD | C | yes | Unconfirmed | Deadlines page says "February 15" without a year `[VERIFY]` | medium |
| 10 | `manaaki-nz` | Manaaki New Zealand Scholarships | New Zealand | NZ master's/PhD | C | yes | Closed | Intake 2027 registration closed 2026-03-31; next intake not announced | medium |
| 11 | `stipendium-hungaricum` | Stipendium Hungaricum | Hungary | all levels | C | yes | Unconfirmed | 2026 results letter dated 2026-06-29; 2027/28 call not published | medium |
| 12 | `turkiye-burslari` | Türkiye Scholarships | Türkiye | all levels | C | yes | Closed | 2026 window 2026-01-10 to 2026-02-20; next not announced | medium |
| 13 | `erasmus-mundus` | Erasmus Mundus Joint Masters | European Union | EU master's | C | yes | Open, with the line "Deadlines set per programme" (no date shown) | Deadlines set per programme, usually October to January | medium |
| 14 | `gks-undergraduate` | GKS-U (Korea, undergraduate) | South Korea | KR bachelor's | C | yes | Unconfirmed | Last verified cycle: notice dated 2025-10-06, deadline 2025-10-17; 2027 cycle not verified | medium |
| 15 | `gks-graduate` | GKS-G (Korea, graduate) | South Korea | KR master's/PhD | C | **held** | n/a | Indonesia 2027 notice not found | unverified |
| 16 | `taiwan-icdf` | TaiwanICDF Higher Education | Taiwan | TW master's/PhD | C | **held** | n/a | Only secondary sources (reported window 2026-12-01 to 2027-03-15) | low |
| 17 | `humphrey-fellowship` | Fulbright / Humphrey Fellowship (mid-career) | United States | US non-degree | C | yes | Unconfirmed | Deadlines page says "July 15" without a year | medium |
| 18 | `singapore-asean` | Singapore MOE ASEAN Scholarship | Singapore | pre-university/UG `[VERIFY level]` | C | **held** | n/a | Snippet only | low-medium |

**Notes that change behaviour**

- LPDP is modelled as **programme = scheme, criterion = rule parameter**. LPDP 2026 offers the programmes STEM Industri Strategis, SHARE, Kemitraan / Double Degree / Joint Degree, Kerjasama Khusus and Non-Degree. Inside a programme the applicant picks a criterion (Umum, Umum-dosen tetap, CPNS/PNS, PNS fungsional, TNI/POLRI, Afirmasi with four sub-groups) and a funding option (Penuh / Parsial). "Affirmation" is a criterion, not a scheme, and "regular" is not a 2026 category. The prototype implements SHARE and STEM only.
- Australia Awards has three tracks: Government of Indonesia, Equity Target Groups, Non-Targeted. Track is a rule parameter.
- **Two Australia pages are different schemes.** `australiaawardsindonesia.org/content/158/12/general-requirements` is AAS. `.../content/1000279/12/general-requirements` is LPDP-Australia Awards (GPA 3.0, IELTS 6.5, age limit 42). The AAS stamp never uses the 42-year rule.
- The AAS `general-requirements` page still shows 2027-intake values (test valid on 2027-01-01). The 2028 intake uses **2028-01-01** (supporting-documents page). Cycle records carry their own anchors, so a test result is judged against the cycle it applies to (golden cases G-AAS-1 to G-AAS-3).
- The research file also records exclusions: KNB, TIAS, Darmasiswa (they bring foreigners to Indonesia), Commonwealth Master's (Indonesia is not a member; country list not read), and aggregator listings.
- Stamp art fields: country text is plain text; frame style, palette and motif are derived from the stamp id (§0.12 `deriveStamp`); the **denomination numeral is the count of encoded rules** of the scheme (desain §3.2), with the caption "N verified by a person"; Tier C stamps print a dash and the caption "Listing only, no rules encoded" (see §0.5).

### 0.4 Encoded rules (Tier A and B)

Only rules read from an official provider page are encoded. Everything the research file marks unverified stays out of the rule set and appears as plain text with a `[VERIFY]` note on the stamp. "Sev." is the severity the provider's text implies; the engine may lower it (§0.5). "Conf." is the source confidence on 2026-11-20 (research file). All rows are `Unverified` until a person re-reads them (§0.1).

**LPDP SHARE** (`lpdp-share`, reference cycle `lpdp-share-2026-t2`; reference dates: age on 2026-12-31, test anchor 2026-09-22). Rule ids carry the prefix `lpdp-`.

| Rule id | Area | Type | Sev. | Conf. | Content |
|---|---|---|---|---|---|
| `lpdp-citizenship` | eligibility | `enum_in` | blocker | high | Indonesian citizen (WNI) |
| `lpdp-age-umum` | eligibility | `age_max_on_date` | blocker | high | Criterion Umum: age at most 35 (S2) or 40 (S3) on 2026-12-31 |
| `lpdp-age-other-criteria` | eligibility | `age_max_on_date` | blocker | medium | Table by criterion and level: dosen tetap 42/47, CPNS/PNS 37/42, PNS fungsional 42/47, TNI/POLRI 40/45, Afirmasi Papua 47/50, Afirmasi Daerah Afirmasi 47/50, Afirmasi Prasejahtera 42, Afirmasi Disabilitas 42/47. Summary-level read |
| `lpdp-prior-degree` | academic_standing | `enum_in` | blocker | medium | S2 needs D4/S1; S3 needs S2; S2 holders cannot apply for S2; S3 holders cannot apply for S3 |
| `lpdp-gpa-umum` | academic_standing | `number_min` | blocker | high | Umum: IPK at least 3.00 (S2), 3.25 (S3) on the 4.00 scale "or equivalent" |
| `lpdp-gpa-other-criteria` | academic_standing | `number_min` | blocker | medium | CPNS/PNS/TNI/POLRI and Afirmasi values per the page |
| `lpdp-test-accepted-min-umum` | tests | `test_requirement` | blocker | high | Umum S2 domestic: TOEFL ITP 500 / iBT 61 / PTE 50 / IELTS 6.0 / Duolingo 105 / TOEP 500. Overseas S2: iBT 80 / PTE 58 / IELTS 6.5 / Duolingo 120. Domestic S3: ITP 530 / iBT 70 / PTE 50 / IELTS 6.0 / Duolingo 110 / TOEP 530. Overseas S3: iBT 94 / PTE 65 / IELTS 7.0 / Duolingo 130 |
| `lpdp-test-valid` | tests | `date_valid_on` | blocker | high | Certificate no older than 2 years, counted up to the objection-results date of the cycle (**2026-09-22** for Tahap 2 2026), so the earliest acceptable test date is 2024-09-22 |
| `lpdp-test-loa-waiver` | tests | `waiver_if` | (waives the two rules above) | high | An Unconditional Letter of Acceptance removes the certificate duty for any applicant |
| `lpdp-documents-core` | documents | `document_required` | required | medium | KTP, ijazah or SKL, transcript, equivalence for foreign degrees, commitment essay 1,500-2,000 words (SHARE), research proposal for S3, LoA if any |
| `lpdp-loa-unconditional` | documents | `manual_check` | required | high | An Unconditional LoA must show full name, level, programme and start date; conditions on sponsor funding, deposits or physical documents are not acceptable (LPDP Universitas Unggulan booklet, published 2026-06-30) |
| `lpdp-return-commitment` | commitments | `commitment` | required | high (existence only) | Recipients return to Indonesia and serve "per LPDP rules". **No duration is encoded** (official pages state none; the "2N / 2N+1" figures are news only) |

Not encoded (listing text only): class-type restrictions, partial-funding source rule, destination list limits, test tables for non-Umum criteria. These gaps must not read as "no requirement": engine convention 16 (§0.13) gives them `unknown` with the label "Not checked by Overseas for this criterion. See the official page." Stages (administrasi, Seleksi Bakat Skolastik, substansi; LoA holders in STEM/SHARE and Afirmasi Disabilitas skip SBS) are stored as cycle stages and shown on the route, not as verdicts.

**LPDP STEM** (`lpdp-stem`, reference cycle `lpdp-stem-2026-t2`): the same rule templates as SHARE, but the source is a summary-level read, so every rule is `medium` until a person re-reads the STEM page. STEM adds an Entrepreneurship track (age 35/40; IPK 2.50 S1 / 3.25 S2) that is listing-only.

**Chevening** (`chevening`, cycle `chevening-2027-28`; reference date: `degreeCutoffDate` 2024-10-06, two years before the 2026-10-06 deadline; alternative 2024-10-31, see the `chev-degree-age` row). Every row is `medium` until raw re-read because sources C1–C7 were read via fetch summary (`overseas_research.md` §1.2).

| Rule id | Area | Type | Sev. | Conf. | Content |
|---|---|---|---|---|---|
| `chev-citizenship` | eligibility | `enum_in` | blocker | medium | Citizen of a Chevening-eligible country (Indonesia is); must reside in an ODA-eligible country |
| `chev-not-uk-citizen` | eligibility | `must_not` | blocker | medium | British or dual British citizen (exceptions for British Overseas Territories citizens and BN(O) from Hong Kong) |
| `chev-not-uk-resident` | eligibility | `must_not` | blocker | medium | Resident in the UK |
| `chev-no-uk-gov-link` | eligibility | `must_not` | blocker | medium | Employee, relative, or ex-employee (within 2 years of applications opening) of a UK government department, the British Council or a partner UK university |
| `chev-no-prior-uk-scholarship` | eligibility | `must_not` | blocker | medium | Prior UK-government-funded scholarship (former Chevening: 5 years after the fellowship) |
| `chev-degree-age` | academic_standing | `years_since` | blocker | medium | Undergraduate degree finished at least 2 years before the application deadline. The cycle record carries `degreeCutoffDate`: default 2024-10-06 (two years before the 2026-10-06 deadline), alternative 2024-10-31. The eligibility page says "at least two years before our application deadline"; the "Are you ready?" quiz says "completed before the end of October 2024". `[VERIFY]` with Chevening which cutoff applies (V3); until then the boundary is an engine convention and the rule stays Unverified |
| `chev-work-hours` | experience | `hours_calculator` | blocker | medium | At least 2,800 hours over at least 24 months, up to 15 periods, acquired after finishing the undergraduate degree. Inclusion window is a parameter because one search excerpt disagrees with the official pages (`[VERIFY]`) |
| `chev-courses` | documents | `document_required` | required | medium | Three different eligible UK courses; at least one unconditional offer by 2027-07-08 17:00 BST |
| `chev-references` | documents | `document_required` | required | medium | Two referees, not friends or relatives |
| `chev-return` | commitments | `commitment` | required | medium | Return to the home country for at least 2 years |

English test: Chevening sets none itself (university-specific); not encoded.

**Fulbright Master's** (`fulbright-masters`, cycle `fulbright-masters-2027`). Every row is `medium`: the page was read through a summary and a few sentences are garbled.

| Rule id | Area | Type | Sev. | Content |
|---|---|---|---|---|
| `ful-citizenship` | eligibility | `enum_in` | blocker | Indonesian citizen (the US-citizen and US-permanent-residency `must_not` checks live in `ful-disqualifiers`; garbled sentence on the page, `[VERIFY with AMINEF]`) |
| `ful-residence` | eligibility | `must_not` | blocker | Not studying, residing or working outside Indonesia |
| `ful-no-other-award` | eligibility | `must_not` | blocker | Not pursuing another degree or holding another scholarship at application |
| `ful-disqualifiers` | eligibility | `must_not` | blocker | US citizen or US permanent residency applicant (garbled sentence on the page, `[VERIFY with AMINEF]`); in a US programme now; US-government exchange within 3 years; criminal record (minor traffic excepted); local employee of US missions (and 1 year after); employee, close family or dependent of AMINEF, the US Embassy or the State Department |
| `ful-gpa` | academic_standing | `number_min` | blocker | S1 degree; GPA at least 3.0 on the 4.0 scale |
| `ful-test` | tests | `test_requirement` | blocker | TOEFL ITP 550, iBT 80, IELTS 6.5, Duolingo 125. The page says minimums vary by field; the field table was not read (`[VERIFY]`). A second iBT figure on a 1-6 scale is stored as a second scale |
| `ful-test-valid` | tests | `date_valid_on` | blocker | Certificate dated **less than 2 years before submission** (anchor = planned submission date, exclusive) |
| `ful-letters` | documents | `document_required` | required | 3 reference letters |
| `ful-return` | commitments | `commitment` | required | Firm commitment to return to Indonesia; no duration on the page |
| `ful-leadership` | experience | `manual_check` | advisory | Leadership and community service expected; no minimum years |

**Australia Awards Indonesia, 2028 intake** (`australia-awards`, cycle `australia-awards-2028`; test anchor 2028-01-01).

| Rule id | Area | Type | Sev. | Conf. | Content |
|---|---|---|---|---|---|
| `aas-citizenship-residence` | eligibility | `enum_in` | blocker | high | Indonesian citizen, residing in and applying from Indonesia |
| `aas-not-excluded` | eligibility | `must_not` (4 flags) | blocker | medium | Married or engaged to a person eligible for Australian/NZ citizenship or PR; applying for a visa to live in Australia; long-term Australia Awards scholarship in the previous four years; currently serving military |
| `aas-degree-prerequisite` | academic_standing | `enum_in` | blocker | high | Masters needs an undergraduate degree; PhD needs a Masters |
| `aas-gpa` | academic_standing | `number_min` | blocker | medium | Masters: GoI 2.9, ETG 2.75, Non-Targeted 2.9. PhD: GoI 3.0, ETG 2.75, Non-Targeted 3.0. Table read raw but from the 2027-intake page; confirm for 2028 |
| `aas-test-min` | tests | `test_requirement` | blocker | medium | Masters GoI and Non-Targeted: IELTS 6.0 / ITP 552 / iBT 80 / PTE 56. Masters ETG: 4.5 / 425 / 33 / 32. PhD GoI and ETG: 6.0 / 552 / 80 / 56. PhD Non-Targeted: 6.5 / 570 / 88 / 61 |
| `aas-test-valid` | tests | `date_valid_on` | blocker | medium | Valid on 2028-01-01 with a 2-year window; earliest test date 2026-01-01. The literal text of the 2028 page reads as a ceiling ("test date must be no later than 1 January 2026"); we read it as a validity floor because the 2027 page shows the same two-year gap (valid on 1 January 2027, no later than 1 January 2025). This is an inference, `[VERIFY]` with AAI (V5) |
| `aas-referees` | documents | `document_required` | required | medium | Masters by Research: 2 academic reports; Masters by Coursework: 1 academic and at least 1 other; PhD: 2 academic |

Not encoded: age limit, work experience, return commitment, ELTA waiver (all `[VERIFY]` in the Scholarships Policy Handbook; do not borrow the LPDP-Australia Awards age rule).

**MEXT Research Students, Indonesia** (`mext-research`, cycle `mext-research-fy2027`; closed). The deepest verified set.

| Rule id | Area | Type | Sev. | Conf. | Content |
|---|---|---|---|---|---|
| `mext-nationality` | eligibility | `enum_in` | blocker | high | Nationality of a country with diplomatic relations with Japan; not Japanese |
| `mext-not-excluded` | eligibility | `must_not` | blocker | high | Military personnel or military civilian employees; non-approved other scholarships; dual Japanese nationality not renounced; plan to hold a status other than Student |
| `mext-birth` | eligibility | `born_on_or_after` | blocker | high | Born on or after **1992-04-02** |
| `mext-degree` | academic_standing | `enum_in` | blocker | high | D4 / S1 / S2 graduate; field in the same group as the previous degree (field match is a manual check) |
| `mext-gpa` | academic_standing | `number_min` | blocker | high | Final GPA of the previous degree at least **3.2** (Indonesia embassy rule; the global guidelines set no floor) |
| `mext-test-min` | tests | `test_requirement` | blocker | high | One of: TOEFL iBT 72, IELTS 5.5, TOEIC L&R 785, TOEIC S&W 310, JLPT N2. ETS-issued TOEFL/TOEIC only; IELTS only from Cambridge, British Council, IALF or IDP; no Duolingo |
| `mext-test-valid` | tests | `date_valid_on` | blocker | high | Certificates issued on or after **2024-07-01** (fixed floor) |
| `mext-documents` | documents | `document_required` | required | high | Form, research plan (at most 2 pages), transcripts, diploma, recommendations, language certificate |
| `mext-health` | documents | `document_required` | required | high | Doctor-signed health certificate |
| `mext-commitment` | commitments | `commitment` | advisory | high | "Tanpa ikatan dinas" (no service bond); verdict `not_applicable` with reason `NO_SERVICE_BOND` |

**DAAD EPOS** (`daad-epos`; no single cycle). All `medium`, read from a university-hosted mirror of the brochure: `daad-degree-age` (`years_since`, academic degrees no more than 6 years old, required), `daad-work` (`years_since`, at least 2 years related professional experience after the first degree, required), `daad-grades` (`manual_check`, upper third, advisory), `daad-language` (`manual_check`, per course, advisory). Nationality (OECD-DAC list) is **not encoded**: Indonesia on that list was not seen in anything read (`[VERIFY]`).

**LPDP-Australia Awards** (Tier B, `lpdp-australia-awards`): GPA 3.0, IELTS 6.5 with no band below 6.0, age at most 42 on 31 December of the application year (read raw, high). Three rules (GPA, test, age); dates unverified.

Rule counts on 2026-11-20 (from `data/research/schemes.json`, validator run `node data/research/validate-seed.mjs`): LPDP SHARE 12, LPDP STEM 12 (medium), Chevening 10, Fulbright 10, AAS 7, MEXT 10, DAAD 4, LPDP-AA 3; total 68 (46 blocker, 16 required, 6 advisory declared; 0 verified by a person). The stamp numerals equal these counts (encoded rules), taken from the data at build time; the number a person has re-read (Verified) is printed beside it (§0.5, §0.15 step 1).

### 0.5 Confidence, verification and severity (one mapping, used everywhere)

The research file grades each source `high | medium | low | unverified` and records how the page was read (`raw | rendered | summary | snippet | mirror`). The design shows only two states (Verified / Unverified, desain §9.3). This is the mapping between them:

| Source confidence | Person re-read recorded (`verifiedAt`) | Encoded as a rule? | UI status | Effective severity | Can cause "Blocked"? |
|---|---|---|---|---|---|
| `high` | yes | yes | **Verified** | as declared (`blocker`, `required`, `advisory`) | yes, if `blocker` |
| `high` | no | yes | Unverified | capped at `required` | no |
| `medium` | n/a: re-grade to `high` after a full re-read (row 1), see the re-read rule below | yes | Unverified | capped at `required` | no |
| `low`, `unverified` | n/a | **no**: listing text with `[VERIFY]` only | Unverified | none | no |

**Re-read rule.** A re-read by a person of the full official page (source `readMethod` `rendered` or `raw`, `readBy` `person`) updates the Source (`readBy`, `readMethod`, `readAt`) and lets the reviewer set the rule's `confidence` to `high` together with `verifiedAt` and `verifiedBy`. A rule whose page cannot be read in full (403, summary only, snippet) keeps `medium` and stays Unverified, with a note in `listingNotes`. Without this rule a re-read could not change a `medium` rule, Chevening and Fulbright could never produce Blocked, and the demo precondition of §0.19 would be unreachable. Data check D-13 (§0.14) enforces it: a rule with `verifiedAt` has `confidence: high`, and its source has `readBy: person` and `readMethod` `raw` or `rendered`.

The cap is applied by the engine at run time (`effectiveSeverity`), not by editing the data. The Explain panel for a capped rule shows the declared severity as "Would block once verified". A rule's `verifiedAt` is the date a person last re-read the official page; the Lighthouse lamp shows the oldest `verifiedAt` among rules in use, or "Not yet verified by a person" if any is missing.

**Scheme summary (luggage tag).** Computed from effective-blocker rules only:

1. Any Verified blocker with `not_met` -> **Blocked**.
2. Else any Verified blocker with `unknown` -> **Needs info**.
3. Else if the stamp has **no** Verified blocker rule -> **Needs info** with reason `NO_VERIFIED_RULES`. The first line under the tag reads "No rule of this stamp is verified by a person yet." When no unverified rule shows Missing or Unknown it continues "Nothing is missing from your answers." and the "Needs info" list is replaced by "Nothing needed from you." Tag, subline and list use the same dashed Unverified treatment.
4. Else -> **No blockers found against verified rules**.

The tag carries one more line, "N unverified rules show Missing or Unknown; check them on the official page" (hidden when N = 0, placed after the `NO_VERIFIED_RULES` subline when both apply). "Eligible" never appears. No percentage, score or ranking exists anywhere. Partly met appears only where a rule counts items (documents) because the count between zero and the total is defined by the provider; the schema supports an `overseasEstimate` flag for invented bands, and **no prototype rule uses it**.

**Stamp numeral and captions** (one rule for the stamp card, its accessible name and the Drawer). The numeral is the count of **encoded** rules of the scheme, so it is never 0 for a Tier A or B stamp and a student can check it against the data. The caption under it reads "N verified by a person" ("0 verified by a person" is allowed and honest). A stamp with N > 0 encoded rules and 0 verified uses the dashed Unverified frame. A Tier C stamp prints no numeral, an engraved dash, and the caption "Listing only, no rules encoded". Accessible name: "LPDP SHARE, Indonesia, 12 rules, 0 verified by a person, condition Closed"; for Tier C: "Manaaki New Zealand, listing only, condition Closed". The numeral never implies value, score or rank. Golden tests G-STAMP-1 to G-STAMP-4 (§0.14) cover it.

### 0.6 Rule types and implementation waves

Thirteen types, merged from the original fourteen: `date_valid_within_window` is the same pattern as LPDP's validity rule and is folded into `date_valid_on` with `windowYears`; `number_max` has no verified use and is deferred.

| Wave | Type | Verified use in the catalogue | Notes |
|---|---|---|---|
| 1 (build step 2) | `number_min` | LPDP IPK, Fulbright GPA, MEXT GPA 3.2, AAS GPA table | decimal strings, scale-aware |
| 1 | `enum_in` | citizenship, degree prerequisites, AAS track | |
| 1 | `must_not` | Chevening, Fulbright, AAS, MEXT exclusions | one flag per question |
| 1 | `age_max_on_date` | LPDP (31 December of registration year) | table by criterion and level |
| 1 | `born_on_or_after` | MEXT (1992-04-02) | |
| 1 | `date_valid_on` | LPDP anchor 2026-09-22; AAS 2028-01-01; Fulbright anchor = submission (exclusive); MEXT fixed floor 2024-07-01 | params: `anchor` or `floor`, `windowYears`, `inclusive` |
| 1 | `test_requirement` | LPDP, Fulbright, AAS, MEXT | accepted tests, per-scheme minimums, no generic conversion |
| 1 | `waiver_if` | LPDP Unconditional LoA | evaluated before the rules it waives |
| 1 | `document_required` | counts and checklists | the only source of Partly met in the prototype |
| 1 | `commitment` | Chevening min 2 years; LPDP no duration; MEXT none | affirmation checkbox |
| 1 | `manual_check` | selection judgements, field fit, upper third | always `unknown`, reason `MANUAL_REVIEW` |
| 1b (step 2, after the rest) | `years_since` | Chevening degree age; DAAD degree age and work | |
| 1b | `hours_calculator` | Chevening 2,800 hours | included because the abstract cites it |

### 0.7 Screens and routes (match desain §6)

| Screen | Route | Station or place (glossary) | Notes |
|---|---|---|---|
| S0 Landing | `/` | Parallax descent | Server Component, CSS-only motion (§0.9) |
| S1 Enter | `/hall` first visit | 3 hint cards | Dismissal stored locally |
| S2 Hall | `/hall` | Harbour Sorting Hall | Hotspot buttons; Docket; Staff roster; Dossier drawer |
| S2 List view | `/hall?view=list` | List view | First-class peer; same data; works on any `/hall` URL |
| S2b Stamp Drawer | `/hall?place=drawer` | Stamp Drawer | Browse and filter the 15 stamps |
| S3 Quick check | `/hall?station=inspector&scheme=<id>&step=declare` | Verification Bench, Declaration slip | No account |
| S4 Verdicts | same route with `step=verdicts`, after **Send dossier to Inspector** | Luggage tag, Sorting Rack | A saved check re-opens here |
| S5 Explain | same URL, with `why=<ruleId>` | Inspector's notes | `why` is part of the URL contract below (§24, item 6) |
| S6 Gap actions | `/hall?station=planner&scheme=<id>` | Packing Table, Packing list | |
| S7 Route | `/hall?station=telegraphist` | Telegraph Booth, Route Board | |
| S8 Album | `/hall?place=album` | Stamp album | `place` is part of the URL contract below (§24, item 6) |
| About | `/about` | Status, data sources, AI disclosure, accessibility statement | Mirrors §0.17 and §0.25 |
| Components page (dev only) | `/dev/components` | n/a | Approved, not part of the product IA; see the URL contract below |

Second-ring stations on the same route family: `station=postmaster` (Telegram chat; its proposals use the **Diff card** with Apply, Dismiss and Undo, §0.16 item 2), `station=examiner` (Document Desk), `station=cartographer` (Chart Table). `station=community` (Consul) is shuttered. Shuttered stations are focusable and announce "Not open yet, planned for a later version".

Decision (desain §20 Q8): **the Consul desk stays in the scene as a shuttered desk.** It costs one sprite, it keeps the seven-agent roster of the abstract visible, and it shows the roadmap honestly. No function sits behind it in the prototype.

**URL contract** (accepted, §24 item 6). `step=declare` or `step=verdicts` is added to `station=inspector`, for example `/hall?station=inspector&scheme=<id>&step=verdicts`. **Send dossier to Inspector** pushes a history entry, so Back returns to the slip with the answers kept. Opening `step=verdicts` without a saved check shows the empty state "No check yet." (desain §9.7). `why=<ruleId>` pushes an entry; Esc and Close pop it. An unknown `scheme`, `why` or `place` shows the inline notice "That stamp or rule was not found. [Open the Stamp Drawer]", never a blank page (the exact variants are in §0.2 item 12). Parameters never carry personal data: no dossier value appears in a URL, query string, hash or log line (a Playwright check asserts it); the dossier stays in localStorage. **Navigation, title and focus** (the app is a query-parameter SPA, so the browser does not reset focus or title): (1) `document.title` is set per state, for example "Verdicts for LPDP SHARE - Overseas", "Declaration slip - LPDP SHARE - Overseas", "Stamp Drawer - Overseas" (WCAG 2.4.2); (2) on a `station`, `step` or `place` change by user action, focus moves to the new panel or step heading (`tabindex="-1"`), and on Back it returns to the control that opened it; (3) the Docket line is not a live region (the heading focus move is the announcement); (4) exactly one `<h1>` per view, headings in order, landmarks `header`, `main`, `nav` (List view) and `aside` (notes). Playwright: for each URL state above the title is unique and focus is inside the new region. The core-flow routes (`/`, `/hall`, `/about`, List view) read request data on the client only (no `cookies()`, `headers()` or server-side `searchParams`) so that they prerender; the `next build` route table is checked to show them as static (§0.20). `/dev/components` is dev only: absent from navigation and sitemap, `noindex`, and it returns `notFound()` unless `OVERSEAS_DEV_PAGES=1` is set (preview deployments set it for the axe run, production does not).

### 0.8 Agents in the prototype

Seven roles: the abstract's six agents plus the orchestrating chatbot. Display names and places are from desain §16.

| Id | Display name | Place | Prototype implementation | Model call? | Ring | Status |
|---|---|---|---|---|---|---|
| `inspector` | Inspector | Verification Bench | Pure TypeScript rules engine (`lib/engine`) | **No, never** | Core | Planned |
| `planner` | Planner | Packing Table | Deterministic: gap -> action from rule data (`gapAction`, `leadTimeDays`) | No | Core | Planned |
| `telegraphist` | Telegraphist | Telegraph Booth | Deterministic: cycle dates + chosen actions -> ordered route | No | Core | Planned |
| `postmaster` | Postmaster | Postmaster's Counter | `claude-sonnet-5-5` through the AI SDK with tool calls into the engine, planner and catalogue | Yes | Second | Planned |
| `examiner` | Examiner | Document Desk | Deterministic checks (page and word limits, referee counts) + `claude-haiku-5-5` for section detection on synthetic files (decided: the Examiner uses Haiku in the prototype, in every place of this document; Sonnet only if the Examiner eval of §7.4 shows Haiku failing) | Yes | Second | Planned |
| `cartographer` | Cartographer | Chart Table | Static SVG world + hand-entered cost table with source and "as of" date; optional model summary | Optional | Second | Planned |
| `community` | Consul | Consular Window | Not built: shuttered desk | n/a | After prototype | Planned |

**Honest reading of the abstract.** The abstract says six agents run "through the Claude API". In the prototype the three core roles are deterministic modules with agent names; none of the core flow calls a model. Model-backed roles are the Postmaster, the Examiner and the optional "Explain in plain words" button. The UI says so (desain §14, item 4), with one string everywhere: "Verdicts come from a rules engine that applies published requirements. Each requirement shows its source and whether a person has re-read it. AI helps explain, plan and chat. It does not decide, and the scholarship provider always makes the final decision." It appears on the About page, in the Postmaster header and in the consent dialog; the short form "Decision support only. The provider decides." sits in the Verdicts footer. The phrase "AI-assisted helpers" is not used anywhere.

**Roster card line.** Every roster card and station panel carries a second text line (a text label, not colour): **Rules engine** for Inspector, Planner and Telegraphist (deterministic code, no model); **AI assistant** for Postmaster and Examiner, and for the Cartographer only while its optional summary is switched on (otherwise it reads Rules engine). The Consul card, shuttered, carries no label. Clerk characters never imply that a person reviewed anything. The About page repeats the split. The **Runners** of the **Sorting Crew** (§0.16 item 2) are decoration, not clerks: they have no role, no name, no desk and no state, and a Sorting Crew play never changes the roster, a clerk pose or a card label.

The topology and guardrails are in §7; the model and prompt decisions are in §7.3.

### 0.9 Stack decisions

Versions were looked up on 2026-11-20 (`npm view`, nextjs.org/blog, ai-sdk.dev). They are starting pins: pin exact versions at scaffold time and record them in the README.

| Concern | Decision | Evidence and reason |
|---|---|---|
| Runtime | Node.js 22 or newer | `ai@7.0.177` declares `engines.node >=22`; `next@16.4.6` declares `>=20.9.0` |
| Framework | **Next.js 16.4** (App Router), React 19.3 | Next.js 16.4 announced 2026-10-06 (nextjs.org/blog/next-16-4); npm latest `next` 16.4.6, `react` 19.3.1. Next.js shipped security releases on 2026-09-30, 2026-10-14 and 2026-11-03 (nextjs.org/blog): install the latest patch and re-run `pnpm audit` before Final Day |
| Language | TypeScript, `strict` | npm latest is 7.0.2. Compatibility of TypeScript 7 with Next.js 16.4 was **not verified**; pin at scaffold, run `next build`, and fall back to the newest version that builds |
| Package manager | pnpm | The AI SDK getting-started guide (ai-sdk.dev/docs/getting-started/nextjs-app-router) uses pnpm. Supply chain: `pnpm install --frozen-lockfile` in CI; a `pnpm audit --prod` gate at high severity; keep pnpm's `minimumReleaseAge` (documented default 1,440 minutes, `[VERIFY]` with `pnpm --version` at scaffold; list `next` in `minimumReleaseAgeExclude` only on the day a security patch must be taken); run install lifecycle scripts only for dependencies named in the build-script allow settings (pnpm settings pages, A7 audit, read 2026-11-20) |
| AI SDK | `ai` 7.0.177, `@ai-sdk/anthropic` 4.0.106, `@ai-sdk/react` 4.0.181, `zod` 4.6.7 | npm latest on 2026-11-20. Peer-dependency compatibility is checked at install. API names change between majors: read `node_modules/ai/docs` and `node_modules/ai/src` after install and treat every snippet in this spec as illustrative |
| Model access | Direct provider `@ai-sdk/anthropic`, env `ANTHROPIC_API_KEY`, server only | The provider page (ai-sdk.dev/providers/ai-sdk-providers/anthropic) shows `anthropic('claude-haiku-5-5')`. The Vercel AI Gateway is not used: one fewer vendor and key. Gateway model strings are dotted (`anthropic/claude-sonnet-5.5`); direct IDs are hyphenated |
| Models | `claude-haiku-5-5` (extraction, explain wording, Examiner section detection), `claude-sonnet-5-5` (Postmaster chat) | Models overview (platform.claude.com/docs/en/about-claude/models/overview, fetched 2026-11-20): Sonnet 5.5 $2 / input MTok and $10 / output MTok, Haiku 5.5 from $0.10 / input MTok and from $0.50 / output MTok, both 1M-token context and 128K max output. Fable and Mythos models cost more and, per the research file §7, fall under the 30-day Covered Models retention rule: avoided on purpose. Re-run the models page before Final Day |
| Styling | Plain CSS with custom properties (desain §8 tokens) | Tokens, perforation, postmark and focus ring are hand-authored CSS; no utility framework needed |
| Fonts | `next/font` self-hosting: Pixelify Sans, IM Fell English, Source Serif 4 | desain §8.2; answers the designer's Q4 (self-hosted loader) |
| UI language | English only in the prototype; one message catalogue from step 0 (no string literals in components); a pseudo-locale (+35 %, accented) for the Playwright layout test; `Intl.DateTimeFormat` with the active language; `lang` on `<html>` and on original-language fragments; counts through `Intl.PluralRules` or an ICU message, never string concatenation (every catalogue key with a count has `one` and `other` forms, a Vitest rule test, and the pseudo-locale test includes counts 0, 1 and 2); the viewport meta never contains `user-scalable=no` or `maximum-scale` (one `rg` lint in CI) and font sizes are `rem`-based. **Locale is not in the URL in the prototype**: the active language is stored with the preference (`overseas.personal`, try/catch) and sets `<html lang>`; shared links stay `/hall?...`; a locale path segment (`/id/hall`, the Next.js `app/[lang]` pattern) is a full-product decision, because choosing it late would rewrite the URL contract and every shared link | Handbook General Competition Rules, rule 1; desain review finding 15 and UX review F11. Indonesian translation of the core-flow strings is cut line B (step 9b); until then no Language control is rendered. Scheme names, official rule terms and test names keep the provider's wording |
| Landing JS | Server Component with CSS scroll-driven animation (0 kB animation JS) and one small client island for the Motion: Full / Reduced switch and the clerk role buttons, inside the 60 kB budget | desain §5.2; answers the designer's Q4: the scroll-linked layers need no client component, the controls do. The Motion switch is a visible control in the landing top bar as well as in the Docket. The landing top bar carries the Motion switch only: **Pause ambient life** appears where ambient motion exists (the Hall Docket); if looping motion is ever added to the landing, the pause control is added in the same change (WCAG 2.2.2 applies only to motion that starts by itself) |
| Data | Versioned JSON in the repo, validated by zod at build | No database in the prototype |
| State | Anonymous dossier in `localStorage` under `overseas.personal`, every access in try/catch | desain §12 (private windows, blocked storage) |
| Tests | Vitest (version at scaffold; npm latest 5.1.1), Playwright, `@axe-core/playwright`, `fast-check` for property tests (dev dependency; a failing seed is printed and pinned as a new golden case; Vitest integration and seed replay `[VERIFY]` at install) | Golden suite is plain Vitest. axe runs as `new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'])` on landing, Hall, List view, Verdicts, Explain, `/about` and `/dev/components`, each at desktop and 375 px and once with `reducedMotion: 'reduce'`; a failure fails the build. `[VERIFY]` which 2.2 rules `wcag22aa` contains in the pinned axe version (`axe.getRules(['wcag22aa'])`); the 2.2 criteria that axe cannot check (focus not obscured, redundant entry, consistent help, dragging) are manual-run items in step 9. A run with `forcedColors: 'active'` covers Verdicts and Explain (Playwright accessibility-testing page and axe-core API doc, read 2026-11-20 by the A5 auditor) |
| Hosting | Vercel for the public URL; local `pnpm start` as fallback | The Hobby plan page (https://vercel.com/docs/plans/hobby, read 2026-11-20 by the A7 auditor) states a function duration maximum of 300 s, no Spend Management (so the spend cap lives at Anthropic, see the cost paragraph below) and one hour of runtime logs. `[VERIFY]` whether the Hobby terms permit a competition entry that may later be commercial (https://vercel.com/legal/terms). Judges and the organisers open the **production** URL: check it in a private window, logged out, that it loads with no login (Vercel Deployment Protection can gate preview URLs); never submit a preview URL. Pin the function region to one near Indonesia if the host allows (`[VERIFY]` region name) |
| Security headers | `next.config` `headers()`: `Content-Security-Policy` with `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`, plus `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and a restrictive `Permissions-Policy` | No nonces: they force every page into dynamic rendering and disable CDN caching (https://nextjs.org/docs/app/guides/content-security-policy, read 2026-11-20). The 0.3 kB inline Motion head script of `desain.md` is moved to an external file in `public/` (`script-src 'self'`). `style-src 'self'` may need `'unsafe-inline'` if inline `style` attributes exist: `[VERIFY]` at step 0 and loosen only `style-src`. Next.js dev needs `'unsafe-eval'`, production does not. Playwright asserts the header and no CSP violation in the console on the audited screens |
| Maps | Static SVG world in the first ring; Leaflet only if the second ring has time | desain §19 ("A Leaflet tile map in the first ring" is on the do-not-build list). Deviation from the abstract, see §0.10 |

Illustrative chat route (second ring). Signature names taken from the AI SDK getting-started page fetched on 2026-11-20 through a summarising fetch tool; verify each against the installed `ai` package before use.

```ts
// app/api/chat/route.ts  (illustrative)
import { streamText, convertToModelMessages, isStepCount, tool, type UIMessage } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { runCheck } from '@/lib/engine';

export async function POST(req: Request) {
  // Strict zod parse, unknown keys rejected, HTTP 400 on failure; body at most 16 kB (413 above); never logged.
  const { messages, dossier } = ChatBodySchema.parse(await req.json());   // DossierSummarySchema = allowlist of derived fields
  const result = streamText({
    model: anthropic('claude-sonnet-5-5'),
    system: POSTMASTER_SYSTEM_PROMPT,           // never state eligibility without a tool result
    messages: await convertToModelMessages(messages),
    stopWhen: isStepCount(5),
    tools: {
      getVerdicts: tool({
        description: 'Run the rules engine for one scheme on the student dossier',
        inputSchema: z.object({ schemeId: z.enum(CATALOGUE_IDS) }),     // unknown id fails validation; the tool then returns {error: 'unknown_scheme'}
        execute: async ({ schemeId }) => runCheck(schemeId, dossier),   // pure engine, no model
      }),
    },
  });
  return /* UI-message stream response, see the getting-started guide */;
}
```

Server rules for every route (A4-04, A7-03). Each route parses its body with a strict zod schema (unknown keys rejected). `DossierSummary` is an explicit allowlist of derived fields (birth year, GPA with scale, test names and dates, level, funding preference), no free text. At most 16 kB per request body, 20 messages per conversation (older turns dropped) and 2,000 characters per message; over the limit the route returns 413 with no model call. The server never trusts a client-supplied verdict: the engine on the server is the same pure function as in the browser, so a tampered dossier only changes the answer for the sender. Request bodies are never logged. When the provider answers with a spend-limit (HTTP 400 `invalid_request_error`) or rate-limit (HTTP 429, no `retry-after`) error, the route returns the degraded notice of §7.5 and not an error page (Anthropic rate-limits page, read 2026-11-20 by the A7 auditor). A 30 s request timeout applies; on timeout or provider error the chat shows the §9.6 error slip of `desain.md`. `[VERIFY]` that `isStepCount` and `convertToModelMessages` exist in the installed `ai` version.

Cost arithmetic (not a measurement): one chat turn of 3,000 input and 500 output tokens on `claude-sonnet-5-5` is 3,000 x $2 / 1,000,000 + 500 x $10 / 1,000,000 = $0.006 + $0.005 = $0.011. The models page lists Sonnet 5.5 thinking as adaptive, and it reports that thinking cannot be disabled on this model; thinking tokens bill as output, so real turns can cost more. Controls (the prototype has no accounts, so a per-user cap cannot work; decided with A4-03 and A7-01): (a) a **global daily token cap** and a kill switch (`OVERSEAS_LLM=off`, flipped in the host environment with no code change and reported by `/api/health`), enforced server-side in `/api/chat`, `/api/explain` and `/api/review` before any model call; (b) a per-IP and per-session request limit (for example 20 turns per hour, a starting value to set after measurement; `[VERIFY]` whether a Vercel WAF rate-limit rule is available on the plan, otherwise an in-route counter is a weaker fallback on serverless); (c) `maxOutputTokens` per call and `stopWhen: isStepCount(5)`; (d) 2,000 characters per message and 20 messages per conversation; (e) a **dedicated Anthropic workspace for Overseas** with its own low monthly spend limit, set before the URL is public, so the cap holds even if app code fails (Vercel Hobby has no Spend Management). When any cap trips the chat shows the degraded notice of §7.5 with the reason "The demo chat is at its daily limit". Per-user caps apply from the full product (accounts). `[VERIFY]` how to set `effort` through the SDK provider options (read `node_modules/@ai-sdk/anthropic/docs`). Measure real cost per turn before Final Day.

### 0.10 Firebase decision and deviations from the abstract

**Decision for the prototype: no Firebase, no database, no accounts.** Reasons: (1) the core flow needs no account (handbook: demo must run reliably, with a local fallback); (2) a static versioned dataset makes golden tests and offline demos trivial; (3) the dataset is public, and the dossier is synthetic and stays on the device, so there is no server-side user data to protect; (4) every Firebase dependency (project, keys, rules, emulator) is setup risk on Final Day with no gain for the 30 % Functionality criterion.

**Decision for the full product:** PostgreSQL (managed) as the system of record for catalogue, rules, rulesets, assessments and audit, because rule-impact analysis ("which saved assessments change when a rule changes") is a relational query and row-level security enforces user and organisation boundaries. Firebase Authentication remains acceptable as the identity provider (it is what the abstract named); Firestore is not used for rules or assessments. See §8.1.

Every difference between the submitted abstract and the prototype, stated openly (use this table in the proposal's risks and in the README):

| Abstract says | Prototype does | Why | Full product |
|---|---|---|---|
| Next.js, Firebase, Leaflet | Next.js; **no Firebase**; static SVG map (Leaflet optional, second ring) | Section above; desain §19 | Next.js + PostgreSQL; Firebase Auth optional; Leaflet or MapLibre with a tile policy checked |
| "A student uploads a CV and answers a questionnaire" as step one | Questionnaire (Declaration slip) in the core flow; **CV import is not in the core flow** | CV parsing is a model feature with privacy cost; the questionnaire already drives the engine; CV import needs a confirm-every-field screen | A3 in §3.1 (P1); synthetic CVs only until consent flows exist |
| Six agents "through the Claude API" | Three deterministic core modules; Postmaster and Examiner use Claude; Consul shuttered | §0.8 | All agents with typed outputs and fallbacks (§7.2) |
| "Marking each as met, partly met, or missing" | Same; `partly` only where a rule counts items | §0.5 | Partial bands only when the provider defines them |
| 15 to 20 curated scholarships | **15 shipped** (18 researched, 3 held); 8 stamps with encoded rules (7 Tier A, 1 Tier B) | §0.3 | Coverage report by tier |
| "A scheduled job re-reads the pages every six months" | **Tiered cadence** by cycle status (§6.4); prototype runs a manual checker plus a simulated change test | Rules move on event dates, so six months is too slow for open cycles; six months is kept as the hard maximum age | §6.4 |
| Map and living-cost comparison "complete" the first version | Second ring; only London and Tokyo have a checked city-level figure | Research file §4 | §3.6 |
| Chatbot "changes preferences or edits the timeline" | Second ring; edits are proposals with a diff and Undo, applied client-side after the user presses Apply; the change is committed at once and replayed by the Sorting Crew animation (Planned, Simulated, cut line C) or by its static version | Safety and honesty | §3.7 |
| Citation [2]: Monash University Indonesia article | Cite the official LPDP SHARE page instead | The Monash page returned 403 to the researcher; the LPDP page states the age limits, the two-year language validity and the return duty | n/a |
| Citation [5] "Masterportals" | "Mastersportal" | Typo | n/a |
| Survey "37 (69%), 35 (65%), 26 (48%)" | **68.5 %, 64.8 %, 48.1 % of n = 54** (37/54, 35/54, 26/54) | More precise; same numbers; keep the caveat "non-random, self-reported, 7-9 November 2026" | n/a |
| "In a trial with 20 students" | Same target; actual n is reported whatever it is (§0.22) | Handbook rule 5: report accurately | Larger studies |

### 0.11 Repository layout

```
overseas/                          (repository root; the app lives here)
  app/
    layout.tsx                     fonts via next/font, tokens, skip links
    page.tsx                       S0 landing (Server Component)
    hall/page.tsx                  S1-S8; reads search params; client islands
    about/page.tsx                 status, sources, AI disclosure, accessibility
    api/
      explain/route.ts             second ring: model wording of a verdict
      chat/route.ts                second ring: Postmaster
      review/route.ts              second ring: Examiner
      health/route.ts              build version, dataset version, llm on/off
  components/                      stamp, postmark, chip, explain panel, docket, roster, hall scene; swarm/ (SwarmLayer, Runner, SurveyFrame, GhostSwap; second ring)
  lib/
    engine/                        pure TypeScript, no I/O: evaluate, summarize, dates, tests, hours
    data/                          loaders, zod schemas, deriveStamp
    plan/                          planner and telegraphist (deterministic)
    llm/                           prompts (`prompts/postmaster.legacy.md`), schemas, proposal validators, eligibility guard, fallbacks (second ring)
    swarm/                         `planSwarm` (pure), `useSwarmPlayer`; loaded with the chat chunk only (second ring, cut line C)
    storage/                       localStorage wrapper with try/catch, zod parse and schema version; `saveDossier()`, `saveAlbum()`, `saveRoute()`
  data/
    dataset/                       providers.json, schemes.json, cycles.json, rules.json, sources.json, held.json, manifest.json
    research/overseas_research.md  verified facts (input, human-readable)
    fixtures/profiles/             synthetic dossiers (4 personas)
    fixtures/sources/              local copies of pages for the change simulation
  tests/
    golden/                        data-driven cases per rule type (JSON) + runner
    unit/                          dates, decimals, hours, summary
    e2e/                           Playwright: core flow, list view, keyboard, reduced motion
    a11y/                          axe runs
  scripts/
    validate-data.ts               schema + invariants (§0.14 data suite)
    check-sources.ts               fetch, normalise, hash, diff -> data/changes.json
    palette-check.ts               fails on a colour outside the palette: checks fill, stroke, stop-color, flood-color, inline style, style blocks and component CSS; allows only none, currentColor, url(#id) and palette values after normalisation; counts `<use>` expansion in the 1,500-element cap (a `<use>` of a 40-path symbol counts 40)
    contrast.ts                    reproduces desain §8.1 ratios
  evals/                           postmaster-adversarial.json, protocol.md (thresholds fixed before the first run), report.md (second ring)
  data/status.json                 the §0.17 table as data; the About page renders it verbatim
  budget.json                      performance budget used by `pnpm perf` (Lighthouse mobile preset, simulated slow 4G, against the production build for `/` and `/hall`; fails on script transfer sizes and CLS 0.1; the output is a printed table, not a claim; flag names `[VERIFY]` against the installed Lighthouse docs)
  docs/trial/                      protocol.md (written before the trial), results.csv, notes.md, ledger.json (generated accuracy ledger)
  docs/evidence/survey/            questions.md (exact wording and answer options), aggregate.csv (counts only; no names, emails or identifying free text), method.md (channel, dates 2026-11-07 to 2026-11-09, how respondents were reached, what was not asked; demographics "not collected" if they were not), the three percentages with their formula
  docs/finalday/                   checkin.md (prepared 2026-12-15), qa.md (Q&A pack, §0.18)
  desain.md   overseas_enterprise_spec.md   README.md   .env.example   .gitignore
```

`.gitignore` excludes `.env*` (except `.env.example`), `.claude/`, `.playwright-mcp/`, `*.mp4`, the handbook and abstract PDFs, `notes-share/`, `.next/`, `node_modules/` and `test-results/`; the research data under `data/research/` is committed on purpose. Before the first push run `gitleaks detect` on the working tree and history (CLI, also a pre-commit and CI step). Handbook rule 5 says the organisers can access the repository, so the handbook, the screen recording and agent working files must not be published by a careless `git add .`.

`engine` imports nothing from `app`, `components` or Node-only modules, so the same files run in the browser (instant what-if later) and on the server (chat tool calls).

### 0.12 Data schemas (TypeScript)

Names match `desain.md`: `verifiedAt`, the "Overseas estimate" flag, per-action `leadTimeDays`, and the stamp fields `frameStyle`, `palette`, `motif`, `countryText`, `seed`. The denomination numeral is derived, not stored: it is the count of encoded rules of the scheme; `stampFace(scheme, rules)` returns the numeral (or the dash for Tier C), the caption and the count of rules with `verifiedAt`.

```ts
type IsoDate = string;          // "2026-11-20"
type IsoDateTime = string;      // "2027-02-15T23:59:00+07:00" (always with offset)
type Area = 'eligibility' | 'academic_standing' | 'tests' | 'experience'
          | 'documents' | 'commitments' | 'selection_stages';
type Status = 'met' | 'partly' | 'not_met' | 'unknown' | 'not_applicable';  // UI: Met / Partly met / Missing / Unknown / N/A
type Severity = 'blocker' | 'required' | 'advisory';
type Confidence = 'high' | 'medium' | 'low' | 'unverified';
type CycleStatus = 'open' | 'closed' | 'expected' | 'unconfirmed';

interface Source {
  id: string; url: string; publisher: string; type: 'official' | 'partner' | 'media';
  readMethod: 'raw' | 'rendered' | 'summary' | 'snippet' | 'mirror';
  readAt: IsoDate; readBy: 'ai-agent' | 'person';
  checkMethod: 'fetch' | 'browser' | 'manual';   // some pages return 403 to plain fetch
  contentHash?: string; lastCheckedAt?: IsoDateTime; tosNote?: string;
}

interface Scheme {
  id: string; providerId: string; name: string; shortName: string;
  level: 'master' | 'doctoral' | 'master_doctoral' | 'bachelor' | 'non_degree' | 'all';
  destinations: string[]; tier: 'A' | 'B' | 'C'; ships: boolean;
  criteria?: string[];                        // LPDP criterion options, AAS tracks
  currentCycleId: string;                     // drives the stamp condition
  referenceCycleId: string;                   // cycle whose reference dates the engine uses
  stamp: { countryText: string; frameStyle: 1 | 2 | 3 | 4;
           palette: 'sage' | 'rose' | 'navy' | 'mustard' | 'teal' | 'plum';
           motif: 'mountain' | 'sea' | 'plain' | 'skyline' | 'forest' | 'desert' | 'island' | 'river' | 'campus' | 'coast';
           seed: number };                    // derived from id by deriveStamp(id), may be overridden
  listingNotes: string[];                     // unverified facts, each with [VERIFY]
  notEncoded?: { area: Area; criteria: string[]; note: string }[];   // areas a criterion has that Overseas did not encode (convention 16); planned, not yet in the seed data
  officialUrl?: string; scamNote?: string;    // required when ships is true; optional for held (ships: false) schemes where no official page was read
}

interface Cycle {
  id: string; schemeId: string; label: string;
  statusOverride?: CycleStatus;               // used when the provider gives no opening date or no dates; 'open' needs a source quote (D-11)
  openAt?: IsoDateTime; closeAt?: IsoDateTime; // instants with offset; date-only sources assume 00:00 / 23:59 WIB and say so in `note`
  closeEndOfMinute?: boolean;                 // true only when the provider states a 23:59 close; then the close instant is closeAt + 1 minute
  displayTimezone: 'Asia/Jakarta' | 'UTC' | 'Europe/London';
  referenceDates: { ageOn?: IsoDate; testValidAnchor?: IsoDate; degreeCutoffDate?: IsoDate };
  stages: { id: string; label: string; start?: IsoDate; end?: IsoDate; resultsOn?: IsoDate }[];
  note?: string; sourceIds: string[]; confidence: Confidence; verifiedAt?: IsoDate;
}

type RuleParams =
  | { type: 'number_min'; field: 'gpa'; scale: '4.0'; lookupBy?: ('level' | 'criterion' | 'track')[]; table: Record<string, string> }
  | { type: 'enum_in'; field: string; allowed?: string[]; lookupBy?: string[]; allowedByContext?: Record<string, string[]> }
  | { type: 'must_not'; flag: string; question: string }
  | { type: 'age_max_on_date'; refDateFrom: 'cycle.ageOn'; lookupBy: ('level' | 'criterion')[]; table: Record<string, number> }
  | { type: 'born_on_or_after'; date: IsoDate }
  | { type: 'date_valid_on'; of: 'test' | 'document'; anchorFrom?: 'cycle.testValidAnchor' | 'plannedSubmission'; floor?: IsoDate; windowYears?: number; inclusive: boolean }
  | { type: 'test_requirement'; accepted: { test: string; scale: string; ordinal?: string[]; minByContext: Record<string, string> }[]; contextBy: ('studyLocation' | 'level' | 'track')[]; minComponent?: string }   // ordinal: ordered list, compared by position (JLPT N5..N1); minComponent: lowest band or section a provider also requires (LPDP-AA IELTS 6.0)
  | { type: 'waiver_if'; when: { flag: 'hasUnconditionalLoA'; equals: true }; waives: string[] }
  | { type: 'document_required'; items: { key: string; label: string }[]; minCount?: number }
  | { type: 'commitment'; key: string; minYears?: number; noBond?: boolean }
  | { type: 'manual_check'; prompt: string }
  | { type: 'years_since'; field: 'degreeCompletedOn' | 'firstDegreeCompletedOn'; minYears?: number; maxYears?: number; anchorFrom: 'cycle.closeAt' | 'cycle.degreeCutoffDate' | 'plannedSubmission' }
  | { type: 'hours_calculator'; minHours: number; minSpanMonths: number; maxPeriods: number; includeWindow: 'afterDegree' | 'any'; includeTypes: string[] };

interface Rule {
  id: string; schemeId: string; area: Area; severity: Severity;
  statement: string;                           // plain-language rule text shown in Explain
  params: RuleParams;
  appliesWhen?: { field: string; equals: string | boolean } | { field: string; in: string[] } | { field: string; notIn: string[] }; // e.g. criterion = umum or notIn ['umum']
  gapAction?: { id: string; label: string; leadTimeDays: number | null; dependsOn?: string[]; changesVerdictTo: Status };
  overseasEstimate?: boolean;                  // true only for bands the provider did not define; unused in the prototype
  sourceId: string; sourceQuote?: string;      // paraphrase or short quote, never long passages
  confidence: Confidence;
  verifiedAt?: IsoDate; verifiedBy?: string[]; // set only by a person re-reading the official page
  version: number;
}

interface Dossier {                            // the student's profile; lives in localStorage
  schemaVersion: 1; id: string; label: string; synthetic: true;
  birthDate?: IsoDate | null; citizenship?: string | null; residenceCountry?: string | null;
  plan?: { level?: 'S2' | 'S3'; studyLocation?: 'domestic' | 'overseas'; criterion?: string; track?: string; plannedSubmission?: IsoDate };
  degree?: { level?: string; completedOn?: IsoDate | null; gpa?: { value: string; scale: '4.0' | '5.0' | '10' | '100' | 'other' } | null };
  tests: { test: string; score: string; scale?: string; lowestBand?: string; takenOn: IsoDate; issuedOn?: IsoDate; issuer?: string }[];
  actionEstimates?: Record<string, number>;   // "My own estimate (days)" per gap action id; the student's number, never from a source
  work: { start: IsoDate; end: IsoDate; hoursPerWeek: number; type: 'full_time' | 'part_time' | 'voluntary' | 'internship' }[];
  flags: Record<string, boolean | null>;       // must_not and waiver questions
  documentsReady: Record<string, boolean | null>;
  commitments: Record<string, boolean | null>;
  // key absent = not asked; null = "I do not know"; both give status unknown
}

interface Verdict {
  ruleId: string; ruleVersion: number; area: Area; status: Status;
  reasonCode: string;                          // e.g. GPA_AT_OR_ABOVE_MIN, TEST_EXPIRED, INPUT_MISSING, DONT_KNOW, MANUAL_REVIEW, DEPENDS_ON_SCORE, NO_SERVICE_BOND
  inputsUsed: Record<string, unknown>; inputsNeeded?: string[]; referenceDate?: IsoDate;
  declaredSeverity: Severity; effectiveSeverity: Severity;
  verified: boolean; overseasEstimate?: boolean;
  source: { id: string; url: string; verifiedAt?: IsoDate; confidence: Confidence };
}

interface CheckResult {
  schemeId: string; cycleId: string; dataVersion: string; dataHash: string; engineVersion: string;   // dataHash = sha-256 of the canonical schemes.json; Explain footer and About print "Data 2026.11.20-seed" and its first 8 hex characters
  evaluatedOn: IsoDate; verdicts: Verdict[];
  summary: { tag: 'blocked' | 'needs_info' | 'no_blockers_found'; reason?: 'NO_VERIFIED_RULES'; unverifiedMissingOrUnknown: number };
  nextActions: { ruleId: string; actionId: string; label: string; leadTimeDays: number | null; changesVerdictTo: Status }[];
}

// Chat edit proposal (second ring, §0.16 item 2). The model never writes state; it only returns proposals of this closed shape.
type ProposalOp = 'set_dossier_field' | 'mount_stamp' | 'remove_stamp' | 'add_route_stop' | 'move_route_stop' | 'remove_route_stop';
interface Proposal { proposalId: string; op: ProposalOp; target: string;   // target: dossier field name from the schema allowlist (§0.16 item 2), a catalogue stamp id, or a gap action id (a route stop is the derived placement of that action, C8)
                     to?: unknown;                                            // validated with the zod schema of the Declaration slip field, or with the `actionEstimates` schema (whole days, at least 0) and an IsoDate not later than `closeAt` for route edits
                     baseHash: string; }                                      // hash of the targeted slice of client state when the proposal was made; `from` is recomputed on the client, never taken from the model

interface ChangeRecord { sourceId: string; detectedAt: IsoDateTime; previousHash: string; newHash: string;
                         diffExcerpt: string; affectedRuleIds: string[]; state: 'detected' | 'in_review' | 'approved' | 'rejected'; simulated: boolean }
```

`deriveStamp(id)`: `seed = fnv1a32(id)`; `frameStyle = seed % 4 + 1`; palette and motif are picked from the lists by further seed bits unless the scheme sets them. The same id always gives the same stamp (desain §11.2). **The seed stores the 15 stamps' fields in `schemes.json`**, each equal to `deriveStamp(id)` (the seed validator enforces the equality, so the stamp never depends on a runtime draw). With the full set (4 frames, 6 palettes, 10 motifs) the 15 seed stamps use 14 distinct palette-and-motif combinations and no two neighbours match in schemes.json data order (checked by `validate-seed.mjs`, D-14). That would not hold for the cut-line-A generator (1 frame, 3 palettes, 4 motifs = 12 combinations): 15 uniform draws into 12 combinations give about 9 distinct ones on average (expected 12 x (1 - (11/12)^15) = 8.75), so the cut-line-A generator renders the stored values through a fixed clamp table defined in the clamp tables of `desain.md` §11.2, and D-14 must also hold on the clamped result. A scheme may override its derived values (this section); the validator's equality check is then relaxed for that scheme in the same change. `deriveStamp` otherwise serves new schemes.

### 0.13 Engine conventions

Written down because most golden-test boundaries depend on them. Each is an Overseas convention, not a provider rule, unless a source is cited; the ones marked `[VERIFY]` need a check with the provider.

1. **Purity.** `evaluate` and `runCheck` never read the clock, network, storage or randomness. `now` is a parameter. Output order is fixed: area order, then rule order in the data.
2. **Age.** Age is completed years on the reference date; a birthday on that date counts. "Maximum N" means age at most N. A 29 February birthday is treated as 1 March in non-leap years. `[VERIFY]` that LPDP counts age 35 as allowed on 31 December (the official text is "age on 31 December"; inclusive reading assumed).
3. **Decimals.** GPA and scores are decimal strings compared as exact decimals, never as floats: `"2.99"` is below `"3.00"`. Input parsing: accept `.` or `,` as the decimal separator, trim spaces, reject any other character (`INPUT_INVALID`), reject a value above the scale maximum (`INPUT_INVALID`). Compare at the entered precision (pad with zeros) and **never round**: `"2.995"` is below `"3.00"` (rounding would turn Missing into Met). Show the value back as typed.
4. **Scale.** If the dossier scale differs from the rule scale and the provider publishes no table, the verdict is `unknown` with `SCALE_UNSUPPORTED`; the original value is always shown. No generic conversion exists in the engine (research file §3).
5. **Test windows.** `date_valid_on` accepts a test dated on or after `anchor - windowYears` (same month and day); the `inclusive` flag decides whether the boundary day passes. LPDP and AAS: inclusive (`[VERIFY]`: "no older than 2 years" read as inclusive). Fulbright: exclusive (the page says "less than 2 years before submission"). MEXT: fixed floor 2024-07-01 on the **issue** date. For LPDP the engine uses `takenOn`; whether LPDP counts test date or issue date is `[VERIFY]`.
6. **Qualifying tests.** For a requirement with a score rule and a validity rule, the score rule collects the tests that meet the minimum; the validity rule is evaluated only over that set. If the set is empty, validity is `unknown` with `DEPENDS_ON_SCORE`. This prevents one expired high score and one valid low score from satisfying both rules.
7. **Waivers.** `waiver_if` is resolved first; waived rules get `not_applicable` with reason `WAIVED_BY_<flag>`.
8. **Documents.** `document_required`: any unanswered item -> `unknown`; all ready -> `met`; none ready -> `not_met`; otherwise `partly`.
9. **Hours.** For each work period: count days from `max(start, degreeCompletedOn + 1 day)` to `min(end, reference date)` inclusive; weeks = floor(days / 7); hours = weeks x hoursPerWeek. Overlapping periods are an input error (`INPUT_INVALID`); the form prevents them. Span = earliest counted start to latest counted end, in calendar months, and must be at least `minSpanMonths`. Hours before degree completion are shown as "excluded". `[VERIFY]` with Chevening that the 24-month minimum is measured over the calendar range.
10. **Cycle status.** `cycleStatus(c, now)` first computes the close instant: `closeAt + 1 minute` when `closeEndOfMinute` is true (set where the provider states a 23:59 close or gives a date only, because a provider that states 23:59 accepts submissions through 23:59:59 of that minute; `[VERIFY]` with AMINEF), otherwise `closeAt` exactly (the AAS close "11:00 WIB" ends at 11:00:00). For a **date-only** close the data sets `closeEndOfMinute: true` and the note says "date only; end of day assumed" (a provider date at day granularity means the whole day, so a student at 23:59:30 on the last stated day must not see "closed"); for a close with a stated clock time it stays false. `[data update pending]`: four seed cycles (`lpdp-share-2026-t2`, `lpdp-stem-2026-t2`, `manaaki-nz-2027`, `turkiye-burslari-2026`) have a `T23:59` close without the flag, all closed today, so no live effect before the next cycle; the scholarship-researcher updates them. Then:
    - if `closeAt` exists and `now` is at or after the close instant -> `closed`;
    - else if `closeAt` exists and (`openAt` is absent or `openAt <= now`) and `statusOverride` is not `unconfirmed` or `expected` and (`openAt` exists, or `statusOverride` is `open`, or the close instant is at most 120 days away) -> `open` (both dates: the window is running; an `open` override: the provider says applications are accepted now, which is how Fulbright is `open`; a close date alone within 120 days of the close: a published current deadline, e.g. Chevening, W10);
    - else if `openAt` exists and `now < openAt` -> `expected`;
    - else `statusOverride ?? 'unconfirmed'` (a close date alone more than 120 days away does not prove that a window is open; the Telegraphist still shows that close date as a dated stop labelled "opening date not published", never as a last-cycle reference).
11. **Time zones.** Instants are stored with offsets and compared in UTC. Display shows the provider's zone and the viewer's zone, e.g. "2027-02-15 23:59 WIB (2027-02-15 16:59 UTC)". Date-only sources are stored as dates with the assumed offset in `note`.
12. **Unknown vs I do not know.** Absent key -> `INPUT_MISSING`; `null` -> `DONT_KNOW`. Both are `unknown`. Neither is ever treated as `not_met`.
13. **Closed cycles.** A closed stamp is still checkable against its reference cycle; the screen says "Checked against the 2026 Tahap 2 rules (closed). The next cycle is not announced."
14. **Degree-age cutoff.** `years_since` with `anchorFrom: 'cycle.degreeCutoffDate'` passes when `degreeCompletedOn` is on or before the cutoff date (inclusive); `minYears` is not applied a second time. The default cutoff for Chevening 2027/28 is 2024-10-06; the alternative reading is 2024-10-31 (`chev-degree-age`, V3).
15. **Context-keyed enums.** When `enum_in` sets `lookupBy`, the engine joins the referenced plan fields with `:` and checks `field` against `allowedByContext[key]` (for example `S2 -> ["D4", "S1"]`, `S3 -> ["S2"]`); any missing context field yields `unknown` (`INPUT_MISSING`).
16. **Not encoded.** When `appliesWhen` is false because the chosen criterion has an official requirement in that area that Overseas did not encode, the engine does not emit `not_applicable`: that would read as "no requirement". The scheme data lists `notEncoded: [{ area, criteria[], note }]`; the engine then emits `unknown` with `reasonCode: NOT_ENCODED_FOR_CRITERION` and the label "Not checked by Overseas for this criterion. See the official page." The row still counts under "Needs info", so the tag cannot say "No blockers found" silently over a missing test table. A real N/A (a waiver, or another criterion's own rule) stays `not_applicable`. Status: Planned. The seed `schemes.json` has no `notEncoded` entries yet, so the seed validator's SIM-2 and SIM-3 still assert the interim `not_applicable` result; they change together with the data (step 1, data pass; owner scholarship-researcher), and the golden cases G-NOTENC-1 and G-NOTENC-2 below take effect then.
17. **Test matching and ordinal scales.** A dossier test matches an accepted entry on `(test, scale)`. If the rule lists more than one scale for a test and the dossier omits `scale`, the verdict is `unknown` with `SCALE_AMBIGUOUS` (Fulbright lists two `TOEFL_IBT` scales, "0-120" and "1.0-6.0"). A scale written as an ordered list (`ordinal: ['N5','N4','N3','N2','N1']`) compares by position, so N1 meets a minimum of N2 (MEXT JLPT). `minComponent` (LPDP-AA: no IELTS band below 6.0) compares against the dossier's optional `lowestBand`; if `lowestBand` is absent the verdict is `unknown` `INPUT_MISSING` (one extra question) instead of `met` on the overall score alone.

### 0.14 Golden test plan

**What it proves.** The engine is deterministic and its boundaries are exactly the ones in §0.13. **What it does not prove.** That the encoded rule matches the provider's intent: that is the job of the source re-read (§0.15 step 1) and of the agreement trial (§0.22.2).

Cases are data: `tests/golden/<ruleType>.golden.json`, one file per rule type, each case `{ id, rule, cycle, dossier, now?, expect: { status, reasonCode } }`, run by one Vitest runner. Fixtures in the cases below use the **past-cycle values** in the research file (for example LPDP Tahap 2 2026, MEXT FY2027, Chevening 2027/28); they test engine behaviour and must not be read as advice for a current application. Fixture rules carry `verifiedAt` unless the case says otherwise. Every expected value below was computed by hand and re-computed with a script on 2026-11-20 (dates, ages, day counts).

**Suite AGE and BORN** (rule `lpdp-age-umum`, reference date 2026-12-31, level S2 unless stated; `mext-birth`, floor 1992-04-02)

| Case | Input | Expected | Why |
|---|---|---|---|
| G-AGE-1 | born 1991-01-01 | `met` `AGE_WITHIN_MAX` | age 35 on 2026-12-31, limit 35 |
| G-AGE-2 | born 1990-12-31 | `not_met` `AGE_ABOVE_MAX` | turns 36 on 2026-12-31 (birthday on the reference date counts) |
| G-AGE-3 | born 1986-01-01, S3 | `met` | age 40, limit 40 |
| G-AGE-4 | born 1985-12-31, S3 | `not_met` | age 41 |
| G-AGE-5 | birth date absent | `unknown` `INPUT_MISSING` | never a guess |
| G-AGE-6 | unit: born 2000-02-29 | age 26 on 2027-02-28; age 27 on 2027-03-01 | leap-day convention |
| G-AGE-7 | criterion CPNS/PNS S2 (limit 37, medium), born 1989-12-31 | `met`, unverified | age 37 |
| G-AGE-8 | same criterion, born 1988-12-31 | `not_met`, effective severity `required`, summary **not** Blocked | age 38; medium cap (§0.5) |
| G-BORN-1 | MEXT, born 1992-04-02 | `met` | on the cutoff |
| G-BORN-2 | MEXT, born 1992-04-01 | `not_met` | one day before |

**Suite GPA** (`lpdp-gpa-umum`, `mext-gpa`, `aas-gpa`)

| Case | Input | Expected |
|---|---|---|
| G-GPA-1 | LPDP S2 umum, 3.00 on 4.0 | `met` |
| G-GPA-2 | same, 2.99 | `not_met` |
| G-GPA-3 | LPDP S3, 3.25 | `met` |
| G-GPA-4 | LPDP S3, 3.24 | `not_met` |
| G-GPA-5 | value 4.2 on scale 5.0 | `unknown` `SCALE_UNSUPPORTED` (no provider table; original value shown) |
| G-GPA-6 | MEXT, 3.20 / 3.19 | `met` / `not_met` |
| G-GPA-7 | AAS Masters Non-Targeted, 2.90 / 2.89 | `met` / `not_met`, both unverified (medium) |
| G-GPA-8 | LPDP S2 umum, "3,00" (decimal comma) | `met` |
| G-GPA-9 | same, "2.995" | `not_met` (never rounded up) |
| G-GPA-10 | same, "3" | `met` |
| G-GPA-11 | same, "3.0a" | `unknown` `INPUT_INVALID` |
| G-GPA-12 | "4,5" on scale 4.0 | `unknown` `INPUT_INVALID` (above the scale maximum) |

**Suite TEST** (LPDP umum S2; anchor 2026-09-22, earliest acceptable test date 2024-09-22, inclusive)

| Case | Input | Score rule | Validity rule |
|---|---|---|---|
| G-TEST-1 | domestic, IELTS 6.0 taken 2024-09-22 | `met` | `met` (boundary day) |
| G-TEST-2 | domestic, IELTS 6.0 taken 2024-09-21 | `met` | `not_met` `TEST_EXPIRED` |
| G-TEST-3 | overseas, IELTS 6.0 taken 2025-05-01 | `not_met` `SCORE_BELOW_MIN` (needs 6.5) | `unknown` `DEPENDS_ON_SCORE` |
| G-TEST-4 | overseas, IELTS 6.5 taken 2025-05-01 | `met` | `met` |
| G-TEST-5 | domestic, Duolingo 105 / 104 (taken 2025-05-01) | `met` / `not_met` | `met` / `unknown` |
| G-TEST-6 | domestic, IELTS 7.0 taken 2024-09-01 and IELTS 5.5 taken 2026-03-01 | `met` (7.0 qualifies) | `not_met`: the only qualifying test is expired; the valid low score must not rescue it |
| G-TEST-7 | domestic, IELTS 7.0 taken 2024-09-01 and TOEFL iBT 61 taken 2025-05-01 | `met` | `met` (iBT 61 qualifies and is valid) |
| G-TEST-8 | test type "Cambridge C1 Advanced" | `not_met` `TEST_NOT_ACCEPTED` | `unknown` `DEPENDS_ON_SCORE` |
| G-TEST-9 | `hasUnconditionalLoA = true`, no tests | `not_applicable` `WAIVED_BY_hasUnconditionalLoA` | same |
| G-TEST-10 | `hasUnconditionalLoA = null`, no tests | `unknown` `WAIVER_UNKNOWN` | same (cannot say Missing while a waiver may apply) |
| G-TEST-11 | LPDP, test with only `issuedOn` (no `takenOn`) | `unknown` `INPUT_MISSING` (LPDP uses `takenOn`) | same |
| G-TEST-12 | MEXT, test with only `takenOn` (no `issuedOn`) | `unknown` `INPUT_MISSING` (MEXT uses `issuedOn`) | same |

**Suite TEST-OTHER**

| Case | Input | Expected |
|---|---|---|
| G-AAS-1 | AAS 2028 cycle (anchor 2028-01-01), IELTS 6.0 taken 2026-01-01 | validity `met` (unverified; the floor is an inference, see `aas-test-valid`) |
| G-AAS-2 | same cycle, taken 2025-12-31 | validity `not_met` |
| G-AAS-3 | **2027-intake fixture** (anchor 2027-01-01), taken 2025-12-31 | validity `met`: the cycle record, not the engine, carries the anchor. This is the stale-page trap from the research file |
| G-AAS-4 | PhD Non-Targeted IELTS 6.0 / 6.5; Masters GoI IELTS 6.0 | `not_met` / `met`; `met` |
| G-MEXT-T1 | TOEFL iBT 72 issued 2024-07-01 | score `met`, validity `met` |
| G-MEXT-T2 | TOEFL iBT 72 issued 2024-06-30 | score `met`, validity `not_met` (floor 2024-07-01) |
| G-MEXT-T3 | Duolingo 130 | `not_met` `TEST_NOT_ACCEPTED` |
| G-MEXT-T4 | IELTS 5.5 issued 2025-03-01 | `met`, `met` |
| G-MEXT-T5 | JLPT N1 issued 2025-03-01 (`ordinal` scale, minimum N2) | `met`, `met` |
| G-MEXT-T6 | JLPT N3 issued 2025-03-01 | `not_met` `SCORE_BELOW_MIN`, validity `unknown` `DEPENDS_ON_SCORE` |
| G-FUL-3 | Fulbright, TOEFL_IBT "4.5" with no `scale` | `unknown` `SCALE_AMBIGUOUS` |
| G-FUL-4 | TOEFL_IBT "4.5" on scale 1.0-6.0 | `met` (minimum 4.0) |
| G-LAA-1 | LPDP-AA, IELTS 6.5 with `lowestBand` "5.5" | `not_met` (`minComponent` 6.0) |
| G-LAA-2 | LPDP-AA, IELTS 6.5, `lowestBand` absent | `unknown` `INPUT_MISSING` |
| G-FUL-1 | Fulbright, IELTS 6.5 taken 2025-02-16, planned submission 2027-02-15 | validity `met` (2 years minus one day) |
| G-FUL-2 | taken 2025-02-15 | validity `not_met` (exactly 2 years; "less than 2 years" is exclusive) |

**Suite DOC, YEARS, HOURS** (`ful-letters`, `chev-degree-age` with `degreeCutoffDate` 2024-10-06, `chev-work-hours` with reference date 2026-10-06 and degree completed 2022-07-15)

| Case | Input | Expected |
|---|---|---|
| G-DOC-1 | 3 letters required; ready 3 of 3 / 2 of 3 / 0 of 3 / 2 of 3 with one item unanswered | `met` / `partly` / `not_met` / `unknown` |
| G-YRS-1 | `degreeCutoffDate` 2024-10-06 (default), degree completed 2024-10-06 | `met` (inclusive; the boundary is an engine convention until V3 is resolved) |
| G-YRS-2 | same cutoff, degree completed 2024-10-07 | `not_met` |
| G-YRS-3 | degree date `null` ("I do not know") | `unknown` `DONT_KNOW` |
| G-YRS-4 | `degreeCutoffDate` 2024-10-31 (alternative reading), degree completed 2024-10-20 | `met`; the same date is `not_met` under the default cutoff, so the `[VERIFY]` is material |

Hours periods used below (days counted inclusive, weeks = floor(days / 7)):

| Period | Dates | Days | Weeks | h/week | Hours |
|---|---|---|---|---|---|
| A | 2022-10-03 to 2023-10-01 | 364 | 52 | 40 | 2,080 |
| B | 2024-10-07 to 2025-06-08 | 245 | 35 | 20 | 700 |
| C | 2025-06-16 to 2025-06-22 | 7 | 1 | 20 | 20 |
| D (before the degree) | 2022-01-03 to 2022-06-26 | 175 | 25 | 40 | 1,000 |
| A2 | 2023-01-02 to 2023-12-31 | 364 | 52 | 40 | 2,080 |
| B2 | 2024-01-01 to 2024-08-18 | 231 | 33 | 22 | 726 |

| Case | Input | Expected |
|---|---|---|
| G-HOURS-1 | A + B + C | 2,800 hours, span 32 months: `met` (exactly the minimum) |
| G-HOURS-2 | A + B + C with C at 19 h/week | 2,799 hours: `not_met` `HOURS_BELOW_MIN`, shortfall 1 hour |
| G-HOURS-3 | A + B + C + D | still 2,800: D is excluded as "1,000 hours before degree completion" |
| G-HOURS-4 | A + B | 2,780: `not_met` |
| G-HOURS-5 | A2 + B2 | 2,806 hours but span under 24 months: `not_met` `SPAN_BELOW_MIN` |
| G-HOURS-6 | two overlapping periods | `unknown` `INPUT_INVALID` |
| G-HOURS-7 | `includeWindow = 'any'` on G-HOURS-3 | 3,800 hours: shows the provider-wording parameter changes the verdict, so the `[VERIFY]` is material |

**Suite TYPES** (one block per rule type that the suites above do not cover; expected values by hand from the rules in the data, 2026-11-20)

| Case | Input | Expected |
|---|---|---|
| G-MUST-1 | `chev-not-uk-resident`, flag `isUkResident` false | `met` |
| G-MUST-2 | same, flag true | `not_met` |
| G-MUST-3 | same, flag `null` | `unknown` `DONT_KNOW` |
| G-MUST-4 | same, flag absent | `unknown` `INPUT_MISSING` |
| G-ENUM-1 | `lpdp-prior-degree`, plan S2, degree S1 | `met` |
| G-ENUM-2 | same, plan S2, degree S2 | `not_met` |
| G-ENUM-3 | same, plan S3, degree S2 | `met` |
| G-ENUM-4 | same, plan level absent | `unknown` `INPUT_MISSING` |
| G-ENUM-5 | `aas-degree-prerequisite`, plan S3 (PhD), degree S1 | `not_met` |
| G-COM-1 | `chev-return` ticked / unticked / `null` | `met` / `not_met` / `unknown` |
| G-COM-2 | `mext-commitment` (`noBond`) | `not_applicable` `NO_SERVICE_BOND` |
| G-MAN-1 | any `manual_check` rule | `unknown` `MANUAL_REVIEW` |
| G-APPLY-1 | `lpdp-age-umum`, criterion `cpns_pns` | `not_applicable` |
| G-APPLY-2 | same rule, criterion absent | `unknown` `INPUT_MISSING` |
| G-AGE-9 | `lpdp-age-other-criteria`, criterion absent | `unknown` `INPUT_MISSING` |
| G-NOTENC-1 | LPDP SHARE, criterion `cpns_pns`, plan S2: `lpdp-test-accepted-min-umum` (takes effect when the `notEncoded` data lands, convention 16) | `unknown` `NOT_ENCODED_FOR_CRITERION` |
| G-NOTENC-2 | LPDP SHARE, criterion `afirmasi_papua`, GPA area (same condition) | `unknown` `NOT_ENCODED_FOR_CRITERION` |

**Suite PROPOSAL** (chat edits, second ring; pure functions, no model; §0.16 item 2)

| Case | Input | Expected |
|---|---|---|
| G-PROP-1 | proposal with an `op` outside the closed enum | rejected, "This change could not be checked, so it was not offered" |
| G-PROP-2 | `set_dossier_field` with a field name outside the allowlist of §0.16 item 2 (for example `id`, `schemaVersion`, `synthetic`, `label`) | rejected |
| G-PROP-3 | value that fails the Declaration-slip zod schema | rejected |
| G-PROP-4 | `baseHash` differs from the live state (stale proposal) | Apply applies nothing and shows "This changed since the Postmaster suggested it. Ask again." |
| G-PROP-5 | apply, then undo (in the same session) | state equals the state before Apply; the recomputed `from` is restored; for a route edit the previous `actionEstimates` entry or chosen-actions list is restored |
| G-PROP-6 | an eligibility verdict offered as an operation | rejected (no such `op`) |
| G-PROP-7 | `move_route_stop` with `newDate` after the stop's `closeAt`, or for a stop with no `closeAt` | rejected |
| G-PROP-8 | `mount_stamp` for a stamp with no saved check | rejected, "Run the check for this stamp first." |
| G-PROP-9 | **Dismiss** (button or Esc) on a Diff card | no state change, no live-region announcement, no `SwarmLayer` |
| G-PROP-10 | reload after Apply | Undo stack is empty, no `localStorage` key holds an inverse patch, Undo is not offered |

**Suite SUMMARY and CAP** (luggage tag, §0.5)

| Case | Input | Expected |
|---|---|---|
| G-SUM-1 | LPDP umum S2, born 1990-12-31, other verified blockers met | `blocked` |
| G-SUM-2 | one verified blocker `not_met`, another `unknown` | `blocked` (not_met wins) |
| G-SUM-3 | all verified blockers met except one `unknown` input | `needs_info` |
| G-SUM-4 | all verified blockers met | `no_blockers_found`, plus the count of unverified Missing/Unknown |
| G-SUM-5 | Fulbright (every rule medium), any answers | `needs_info`, reason `NO_VERIFIED_RULES` |
| G-SUM-6 | `lpdp-prior-degree` (medium) `not_met`, all verified blockers met | `no_blockers_found`, `unverifiedMissingOrUnknown = 1` |
| G-SUM-7 | G-SUM-1 data but `lpdp-age-umum` without `verifiedAt` | not `blocked` (cap to `required`) |

**Suite CYCLE and TZ**

| Case | Input | Expected |
|---|---|---|
| G-CYC-1 | Fulbright cycle: `closeAt` 2027-02-15T23:59+07:00, `closeEndOfMinute: true`, `statusOverride: 'open'`, no `openAt`; now 2027-02-15T16:59:30Z | `open` (still the minute 23:59 WIB) |
| G-CYC-2 | same, now 2027-02-15T17:00:00Z | `closed` |
| G-CYC-3 | AAS, now 2026-11-20T00:00:00Z | `expected` |
| G-CYC-4 | AAS, now 2027-01-31T16:59:00Z / 2027-01-31T17:00:00Z | `expected` / `open` (opening at 00:00 WIB on 2027-02-01 is an assumption, `[VERIFY]`) |
| G-CYC-5 | AAS (`closeAt` 11:00 WIB, no `closeEndOfMinute`), now 2027-04-28T03:59:59Z / 2027-04-28T04:00:00Z | `open` / `closed` (11:00 WIB = 04:00 UTC, exact instant) |
| G-CYC-6 | cycle with no dates and no override | `unconfirmed` |
| G-CYC-7 | Fulbright cycle without `statusOverride`, now 2027-01-10T00:00:00Z (36 days before the close); and now 2026-08-01T00:00:00Z | `open` (close date alone, within 120 days); `unconfirmed` (more than 120 days before the close) |
| G-CYC-8 | cycle with a past `openAt`, no `closeAt`, no `statusOverride` | `unconfirmed` |
| G-STALE-1 | `staleDays(rule, now)` for a rule last re-read 180 days / 181 days before `now` | label hidden at 180; "Not re-read for 181 days" at 181 |
| G-TZ-1 | Fulbright close shown to a viewer in UTC-5 | "2027-02-15 23:59 WIB" and "2027-02-15 11:59 (UTC-5)" |

**Suite STAMP** (`stampFace`, §0.5)

| Case | Input | Expected |
|---|---|---|
| G-STAMP-1 | `lpdp-share`, N encoded rules in the data, none with `verifiedAt` | numeral N, caption "0 verified by a person", dashed Unverified frame |
| G-STAMP-2 | same, one rule gets `verifiedAt` | numeral N (unchanged), caption "1 verified by a person" |
| G-STAMP-3 | `manaaki-nz` (Tier C) | dash instead of a numeral, caption "Listing only, no rules encoded", accessible name contains no number |
| G-STAMP-4 | any stamp | accessible name equals "NAME, COUNTRY, N rules, V verified by a person, condition C" (Tier C: "NAME, listing only, condition C") |

**Suite DATA** (`scripts/validate-data.ts`, run in CI and before every deploy)

- D-1 Every file passes its zod schema; ids are unique across files.
- D-2 Every rule references an existing source; no rule has confidence `low` or `unverified`.
- D-3 A rule with `verifiedAt` has non-empty `verifiedBy`; `verifiedAt` is not in the future and not before the source's `readAt`.
- D-4 Schemes with `ships: true` number between 15 and 20. Schemes with `ships: false` (held, low confidence or snippet-only) are filtered out by the build; a test asserts that the client bundle JSON contains no held id.
- D-5 Every shipped scheme has at least one source with `type: official`.
- D-6 A `closed` or `unconfirmed` cycle has no `openAt` in the future and no invented date (a date field requires a `sourceIds` entry).
- D-7 No rule statement or template contains "eligible", "qualify", "guarantee", "chance" or a percent sign. Scope: rule statements and templates only; marketing copy (landing) is not scanned, and the landing may print the survey percentages.
- D-8 Every `reasonCode` the engine can emit has an English template (an Indonesian template is added when the translation of step 9b ships).
- D-9 Every Tier A rule that can return `not_met` or `partly` has a `gapAction` with `changesVerdictTo`.
- D-10 Sources checked with `checkMethod: 'manual'` appear in the manual-check list of the README.
- D-11 A cycle with `statusOverride: 'open'` has a `sourceIds` entry and a source quote that applications are accepted now. A cycle with `statusOverride: 'closed'` also needs a `sourceIds` entry whose source is not `snippet`.
- D-12 The stamp numeral equals the count of rules with that `schemeId`; the verified count equals the rules with `verifiedAt`.
- D-13 A rule with `verifiedAt` has `confidence: high`, and its source has `readBy: person` and `readMethod` `raw` or `rendered` (§0.5 re-read rule).
- D-14 No two neighbouring shipped stamps share `stamp.palette` and `stamp.motif`, in two orders. (a) `schemes.json` data order: the validator checks the stored values. (b) The Drawer default sort order of `desain.md` S2b (condition, then name): the build check asserts it on the stored values and on the clamped cut-line-A rendering (`desain.md` §11.2).

`data/research/validate-seed.mjs` (zero dependencies, run with `node`) covers D-1 to D-3, D-5 to D-7, D-9, D-11, D-13 (under `--allow-verified`), D-14, the shipped-count part of D-4 and the cycle goldens G-CYC-1 to G-CYC-7 today. `scripts/validate-data.ts` starts from it at step 0 and adds the bundle check of D-4, D-8, D-10, D-12 and G-CYC-8. Run it as a CI step from step 0.

**Engine invariants** (property tests with `fast-check` under Vitest; a failing seed is printed and pinned as a new golden case): same input gives byte-identical JSON; the input is not mutated; changing an answer to absent never turns `unknown` into `met`; shuffling `tests` or `work` does not change a verdict; `blocked` implies at least one Verified blocker with `not_met`; every status is one of the five codes. Three further properties: setting any dossier key to `null` never moves a verdict toward `met`; a later birth date never worsens an `age_max_on_date` verdict; `runCheck` on a dossier with all keys removed returns only `unknown` or `not_applicable`.

**End-to-end (Playwright)**: core flow C1-C9 in the hall and in List view; the same flow with the keyboard only; with `prefers-reduced-motion: reduce`; with network disabled after first load and **no reload** (offline banner shown, flow intact; a reload while offline is guaranteed only by the local build, §0.20); with `ANTHROPIC_API_KEY` unset (chat shows its degraded notice, nothing else changes); title and focus per URL state (§0.7); no dossier value in any URL; the CSP header present with no violation on the audited screens; the viewport matrix of step 9.

**Swarm group (Sorting Crew, second ring, Planned; runs only when step 10b2 is built; tests 1 to 14 of `desain.md` §7.1, kept here in short form; tests 15 and 16 stay in `desain.md` §7.1).** (1) No `SwarmLayer` exists while a proposal is displayed or streaming; it mounts only after a click on Apply or Undo. (2) Truth first: right after the click the dossier, album or route store and List view show the new values, and the new text is in the DOM at 100 ms. (3) With the OS setting `prefers-reduced-motion: reduce` and separately with the Motion switch on Reduced: zero Runner elements, zero Crew animations after 200 ms (`document.getAnimations()` filtered to targets inside `[data-swarm-layer]` or carrying `data-swarm-id`; ambient Hall animations are excluded), the Changed slip is present and reads "Changed", and after Undo reads "Restored". (4) Full mode: the layer is removed and the Crew animations (filtered as in test 3) are gone within 1600 ms of Apply and 900 ms of Undo (plus a tolerance set at build). (5) The layer has `aria-hidden="true"`, `pointer-events: none` and no focusable descendant; axe reports no violation during or after a play. (6) The live region holds "Applied: N route stops changed. Undo is available." (noun by edit type) announced once; focus is on **Undo** after Apply and does not move during the play. (7) A `keydown` or `pointerdown` during a play ends it on the next frame and leaves the end state unchanged. (8) Apply twice quickly, Undo during a play, resize during a play and `document.hidden` at start each end in the correct end state with at most one layer. (9) Every animated keyframe property of the Crew animations (filtered as in test 3) is `transform` or `opacity`; no layout shift is attributable to the play. (10) `planSwarm` with a synthetic diff of 20 changed items: at most 8 Runners, at most 4 animated targets (the rest get the Changed slip only), at most 12 elements with a running Animation and a plan end of at most 1600 ms; in Playwright, the largest real proposal at 390 px width has at most 4 Runners and no horizontal scroll. (11) With the model key unset or the network off after first load, a locally applied edit still plays and ends in the same state. (12) Under `forced-colors: active` the Survey frame and Changed slip are visible and the word "Changed" is present. (13) The end-state DOM (excluding the overlay) is identical between Full and Reduced. (14) Unit test, no browser: `planSwarm` never returns a plan longer than the cap, never more Runners than the cap, never more than 4 animated targets or 12 animated elements, an undo plan of at most 900 ms, and the same plan for the same diff. Adversarial addition: a model output that tries to trigger an edit without Apply produces no overlay and no state change (§7.4).

**Targets.** 100 % of golden cases pass before any deploy (the engine is deterministic, so a failing case is a bug, not noise). Every rule type of §0.6 has at least 3 cases by the end of step 2, checked by a script that counts cases per `params.type`. At least one dossier fixture per Tier A scheme.

**Demo fixtures.** `data/fixtures/profiles/demo-lpdp-umum.json` (the D2 blocked-age persona of §0.19) and `demo-lpdp-umum-unverified.expected.json` list, for the Verified and the Unverified variant, the exact expected verdict, label and reason line per slip, the packing-list items with `changesVerdictTo`, and the postal-route stops. The golden suite runs both (G-DEMO-1, G-DEMO-2), so a late data fix cannot silently break the pitch. The beat at 4:30 of §0.19 names the action that actually appears for the fixture ("Take an English test" only if that slip is Missing for it). The Replay-mode route-edit proposal targets an action id that this fixture's route contains.

**Accuracy ledger (Planned, cut line B).** A script writes `docs/trial/ledger.json` per rule: `ruleId`, `confidence`, `verifiedAt`, golden case ids, agreement-trial result. The About page prints the roll-up "R rules, V verified by a person, golden cases passing: N of N", generated from data and test runs, and the Explain footer and About print the data version with the first 8 hex characters of `dataHash` so that "same input and same data version give the same output" is checkable by a judge.

### 0.15 Build steps and acceptance criteria

Steps follow desain §17; cut lines: **A** (steps 0-5: engine, data, List view) must exist on Final Day; **A2** (A plus the static Hall, step 6, the static landing hero, step 8a, and the source-change simulation, step 5b) is the minimum that satisfies the user's theme and world requirements and is the fallback if B slips; **B** is the signature motion (steps 7, 8b, 9b); **C** only if A, A2 and B are stable (inside C, the Sorting Crew animation of step 10b2 is cut first, and its static version is part of step 10b). The theme is never cut. Every step ends with something demonstrable and with evidence committed (test output, screenshot or log).

| Step | Build | Cut | Acceptance (all must hold) | Evidence |
|---|---|---|---|---|
| 0 | Scaffold, tokens, fonts, palette and contrast scripts, sprite smoke test, message catalogue | A | `pnpm build` passes on Node 22; fonts self-hosted through `next/font`; `palette-check` fails on an off-palette hex; `contrast.ts` reproduces the desain §8.1 table; one sprite `<symbol>` renders; every UI string comes from one message catalogue with a pseudo-locale (+35 %, accented) used by the Playwright layout test; a minimal stamp generator (3 palettes, 4 motifs, one frame style) draws the stamp card; `palette-check` covers fill, stroke, stop-color, flood-color, inline style and style blocks; the CI lint fails on `user-scalable=no` or `maximum-scale`; `node data/research/validate-seed.mjs` runs in CI; `pnpm perf` runs against `budget.json` and prints a table (from step 0, so font and art regressions fail the build in week 1, not on Final Day); every catalogue key with a count has `one` and `other` forms | CI log, screenshot |
| 1 | **Source re-read by people** (data task, parallel with step 0) and component page | A | Two teammates re-read the official page for every rule of LPDP SHARE, MEXT and Chevening first, then Fulbright, AAS, STEM, DAAD; each re-read sets `verifiedAt` and `verifiedBy`; mismatches go to `data/research/` notes; stamp card (4 conditions), verdict chip and postmark, Explain panel and toasts exist (a postmark is never struck on the vignette: it sits on a gum-white **postmark field**, the stamp's bottom strip or a gum corner slip, at least 56 x 56 px, or on a slip on `--parch`; `desain.md` §9.1) on a dev-only components page `/dev/components` (not part of the product IA); the re-read follows the §0.5 re-read rule (a full read re-grades a `medium` rule to `high` and sets `verifiedAt`; D-13 passes with `--allow-verified`); **postmark gate:** a Playwright screenshot of all five postmark templates with the longest label ("Partly met", "Unknown") and a date with wide digits in Chromium, Firefox and WebKit shows the text inside the ring in all three (fallback if one engine fails: per-template `font-size` and `letter-spacing` from build-time measurement, no `textLength`); **a11y smoke:** axe runs on `/dev/components` (all stamp states, five chips, five postmarks, Explain, toasts) in default, `forced-colors: active` and `reducedMotion: 'reduce'` and is clean | Diff of `rules.json`, list of corrections, screenshots |
| 2 | **Engine, dataset and Verdicts + Explain in List view** | A | Waves 1 and 1b of §0.6 implemented; the whole golden suite and DATA suite pass; Verdicts screen shows all five labels and the luggage tag; Explain shows every field of desain §9.3, led by the one-sentence derived summary of §0.2 item 12; unverified rules show a dashed border and the word "Unverified"; no forbidden words (D-7); **List view verdicts** are one real `<table>` per rack area (caption = area name and "n of m met"; columns Requirement, Verdict chip with literal word, Reason, Why? button at 44 px; areas as native `<details>`, the area with a Missing or Unknown row open by default; rows sorted Missing, Unknown, Partly met, Met, N/A; the same component renders stacked rows under 768 px), and the parity test asserts the same rows in the Hall panel and in List view | Vitest report, screenshots of all five verdicts |
| 3 | Declaration slip and Dossier drawer | A | Questions come from `inputsNeeded`, nothing extra, in the order of §0.2 item 2; "I do not know" on every question gives `unknown`; the dossier survives reload; completion with keyboard only; the validation copy and error summary of §0.2 item 2 (and, if time allows, the Check your answers page); demo banner visible; Docket step model; `step=` URL contract with working Back; "Out of date" state when the dossier changes after a check | Playwright run |
| 4 | Packing list and Postal route (list and vertical first) | A | Each `not_met`, `partly` or fixable `unknown` has an action with `changesVerdictTo` and a lead time **only when the data holds a sourced one** (all 60 seed actions have `leadTimeDays: null`, so the UI prints "Lead time not verified" and offers the student's own estimate, §0.2 C8); no action shows an invented lead time; a number is added to the data only with a `sourceId`; the two empty states of §0.2 C7; the route is an ordered list from cycle dates and chosen actions, with the dashed "Last cycle (reference)" stop for Closed and Unconfirmed cycles; overdue and done states in text; Move/Edit/Delete buttons (no drag-only); Remove and Delete show Undo toasts (§0.2 item 11) | Playwright run |
| 5 | Stamp Drawer and Stamp album | A | 15 stamps with filters (level, destination, condition), result count in a live region; stamp numeral = encoded rules with the caption "N verified by a person", dash for listing-only (§0.5); mount and remove; album persists; "Delete my data" dialog clears local storage and says so; empty, loading and error copy from desain §9.7 and §0.2 items 11 and 12 | Playwright run |
| 5b | **Source-change simulation**: `scripts/check-sources.ts`, five fixture pages plus two controls, `data/changes.json`, corner slip "Source changed, re-verify pending" on the stamp card and in Explain, "Not re-read for N days" label | A2 (small; the trial and the demo depend on it) | The checker flags exactly the five edited fixtures and neither control; the slip renders on the affected stamps in List view and Hall; unchecked sources print "unchecked", never "unchanged"; a latency log is committed. Not a Final Day task: it must exist before the trial on 2026-12-09 | Script output, screenshots |
| 6 | Hall scene: static art, hotspots, Docket, Staff roster, states, shutters | **A2** | Every station is a real `<button>` whose rendered hit area is at least 44 x 44 CSS px at hall widths 1100, 1280 and 1440 px (Playwright `getBoundingClientRect` assertion); roving tabindex; roster order equals desain §4.4 and each card prints "Rules engine" or "AI assistant" (§0.8); shuttered desks announce "Not open yet"; at most 1,500 rendered elements in the hall SVG (build script count, hatching only as `<pattern>`); **List view parity test**: for every route and action of §0.7 the same action exists in Hall and List view with the same label, result and URL state, and List view also shows the Docket line, the roster states as text ("Inspector: ready", "Postmaster: Not open yet") and the data-freshness line; skip links on `/`, `/about`, Hall and List view | axe report, keyboard run, parity report |
| 7 | Dossier travel through tubes and postmark animation | B | Travel is a fixed 900 ms transition on the first Send of a session only (later Sends use 280 ms); no fake waiting (desain §3.5); verdict data, the live-region announcement and the focus move are applied at t = 0 of the result, so the result text is in the DOM within one frame of the response; Esc, click or any key completes the sequence; the focus move and the single summary announcement happen at t = 0 and never per postmark; reduced motion makes it instant; the tube routes for the three core desks (Inspector, Planner, Telegraphist) are fixed polylines from the hub (tube table in desain §3.3), animated with `offset-distance` or a precomputed `transform`, never by animating `d` | Screen recording |
| 8a | Landing hero, static: layered scene (beat B0 only, no scroll-linked motion), Motion: Full / Reduced switch in the top bar | **A2** | The layered hero renders without scroll-linked motion; reduced-motion and mobile layouts are designed layouts; at 320 px width no horizontal scroll; one small client island (Motion switch, clerk role buttons) inside the 60 kB budget; the hero stage uses `100svh` with a `100vh` fallback line (mobile toolbars; desain §5.2); the LCP element is the H1 text and its one font file is preloaded | Screenshots |
| 8b | Landing parallax: scroll-linked layers (5 desktop, 4 mobile, plus grain) and storyboard beats B3, B4 and B6 (B1, B2 and B5 are cut line C, desain §5.3 and §17) | B | CSS scroll-driven animation only; 0 kB animation JS; each beat has an `animation-range` in the "Beat ranges" table of desain §5.2 and a Playwright check that the computed transform at each beat start differs from one viewport earlier; static fallback where `animation-timeline` is unsupported, screenshot-tested; a layer-count check (desktop L0, L2, L4, L6, L7 plus grain; mobile L0, L4, L6, L7 plus grain) | Lighthouse run, screenshots |
| 9 | Accessibility, performance and reduced-motion pass | A (never skipped) | axe (tag set and screens of the Tests row, §0.9) clean on landing, hall, list, verdicts, explain, `/about` and `/dev/components`; status messages (WCAG 4.1.3): every message that appears without a focus move is in a persistent live region or has `role="status"` or `role="alert"` (verdict-arrival summary, Stamp Drawer result count, Out of date banner, Mounted and Removed toasts, Undo result, offline banner, "Postmaster is writing" line), the live-region element exists in the DOM before its text changes, and Playwright asserts it; page title and focus per URL state (§0.7); **viewport matrix** (desain §4.3): 320 x 568, 375 x 667, 390 x 844, 667 x 375 (landscape phone, card layout), 768 x 1024, 1024 x 768, 1100, 1280 and 1440 px wide, each with no horizontal page scroll and every control at least 44 x 44 px (24 x 24 absolute floor), plus a run with the browser default font size at 200 % (text-only zoom); **visual identity check:** five screenshots (landing B0, Drawer, Verdicts, Album, Hall) shown to two people outside the team who say in one sentence what the app is about, answers recorded in `docs/trial/` (no metric is claimed); **screen-reader evidence:** one scripted run of the core flow C1-C9 on NVDA with Firefox or Chrome (Windows) and one on VoiceOver with Safari (iOS), each a short text log of what was announced at every step (TalkBack is out of scope for the prototype and listed in §0.26); the About status rows equal `data/status.json`, which equals §0.17 on the submission date, and a test fails if a row is missing; manual keyboard run with the Docket and roster visible (no focused control fully hidden); the WCAG 2.2 checks of §11.5 (2.1.4, 1.4.13, 1.4.12, 3.2.6, 3.3.7, 2.2.2, 2.4.11, 2.5.7, 2.5.8, 3.3.8, 1.4.11: text spacing, key-shortcut scope, hover content, consistent help, redundant entry, pause control, focus not obscured, no drag-only action, target size, no login, non-text contrast); one screen-reader run (NVDA or VoiceOver); budgets of desain §5.7 measured with Lighthouse and WebPageTest and reported as measured, not as claims | Reports in `docs/trial/` |
| 9b | Indonesian translation of the core-flow strings (S0-S8, errors, consent) and the ID / EN switch | B | The switch is rendered only now; scheme names, official terms and test names keep original wording with a translation line; `lang` set on `<html>` and on original-language fragments; pseudo-locale test still passes; D-8 extended to Indonesian templates | Playwright run, screenshots |
| 10a | Explain in plain words (`/api/explain`, Haiku, cached, template fallback) | C | With the key unset the template appears; output is checked for new facts (only fields of the verdict) | Tests, log |
| 10b | **Postmaster chat** with tool calls | C | See §0.16. The static version of chat edits (proposal, diff card, Apply, Undo, commit at once, Changed slip, toast, 120 ms fade) is part of this step and is a complete feature on its own | Eval report |
| 10b2 | **Sorting Crew** (§0.16 item 2): `planSwarm` with unit tests; Runner and Survey frame on `/dev/components`; `GhostSwap` for one text field, then list add and remove; wiring to Apply and Undo; reduced-motion, forced-colors and mobile variants; swarm test group of §0.14 | C (cut first within C) | After 10b has a working Apply and Undo. **The static version is the default build.** If chat is not stable at the cut-line C gate (gate rule in §0.15 time boxes and the §0.18 stretch list; no separate date) the Crew is dropped and nothing else changes. Estimate 6 h, hard cap 10 h (estimates, not measurements) | Screen recording, swarm test report |
| 10c | **Examiner** on synthetic files | C | See §0.16 | Eval report |
| 10d | **Chart Table**: static SVG world and cost table | C | Only London and Tokyo carry a checked city figure; every other destination reads "no checked figure yet" | Screenshot |
| 11 | Beats B1, B2 and B5, the 8-layer hero, the full stamp generator, the clerk loop, ambient life, sound, polish | C | Pausable; off with reduced motion | n/a |

**Time boxes (binding dates).** By 2026-11-28: cut line A components exist in List view with the minimal stamp generator, and the static landing hero (step 8a) is rendered for the 2026-11-30 video. By 2026-12-07: the static Hall with working hotspots (step 6) exists. Gate on 2026-12-07: if the Hall is not at "static art plus working hotspots", reduce the art scope, never drop the Hall (if Hall legacy below is still not reached, ship one illustrated hall image with the same hotspots and the same List view; the Hall is never dropped): Hall legacy is one clerk body template recoloured per role with two poses (idle, working), about 25 props and 12 icons; landing legacy is 5 layers on desktop, 4 on mobile (plus grain on both; L0 is CSS only) and 4 beats (B0, B3 as a crossfade, B4, B6); List view stays the complete fallback for users. The full art plan (about 70 props, 28 clerk frames, 8 hero layers, a four-frame stamp system) was estimated at about 90 hours of art and art-code in the desain review (a judgement, not a measurement), so the gate exists to cut breadth and never the theme. **Cut line C gate for the Sorting Crew (10b2):** the Crew is started only after chat (10b) has a working Apply and Undo and its adversarial set passes. On the plan of §0.18 chat is Final Day task T2, so the Crew is a stretch task after T1-T3, never a declared task; if chat is not stable by then, the Crew is dropped and the static version (Changed slip, toast, 120 ms fade) is what the demo shows. It is the first thing cut inside cut line C.

**Owner of the budget numbers (desain §20 Q9).** The frontend owner runs Lighthouse (mobile, simulated 4G) and WebPageTest on the deployed URL at step 9 and commits the raw reports; a second teammate reads the numbers before they enter any slide.

### 0.16 Second-ring features and order

Build only after cut line A is stable and demonstrated. Order by value to Problem Fit and Functionality, then by risk:

1. **Explain in plain words** (step 10a): small, safe, shows the model boundary (it rewrites one verdict; it cannot change it).
2. **Postmaster chat** (10b): the abstract's differentiator. Requirements: system prompt forbids stating eligibility without a tool result; verdict cards render from tool-result parts, never from model text; edits are **proposals** with a before/after diff and **Apply** / **Undo**, applied in the browser; step limit and token caps (§0.9, §7.3); an adversarial set defined in §7.4 run before demo; refusal and fallback text when the key is missing.
   - **Postmaster policy** (the written spec that the adversarial set tests against; prompt in `lib/llm/prompts/postmaster.legacy.md`, version string shown on About). It answers only about scholarships in the catalogue, the user's dossier, verdicts, packing list, route, album and the costs in the table. For anything else (visa or immigration advice, legal, medical, "which scholarship should I pick") it replies with a one-sentence limit plus the official source link of the relevant stamp, or "ask the provider". It never gives a ranking or a recommendation score (§7.3 item 6). It names the source and the "verified on" date whenever it states a rule (H1 citations). Placeholder under the chat input: "Use made-up details only. Do not type names, ID numbers or contacts."
   - **Proposal contract.** (1) The model never writes dossier, album or route state. It may only call propose-tools: `proposeDossierEdit({field, value})`, `proposeRouteEdit({actionId, newDate | remove | add})`, `proposeAlbumEdit({stampId, action})`. `field`, `actionId` and `stampId` are `z.enum` values built from the dossier schema and the catalogue, so an unknown id fails validation. **Route edits in the prototype:** a route stop is not stored; the route is derived (C8). `add_route_stop` adds an action id from the packing list to the chosen actions of the route; `remove_route_stop` removes it (the same effect as **Delete stop**, §0.2 item 11); `move_route_stop` sets `actionEstimates[actionId]` to the whole days between `newDate` and the stop's `closeAt`, so that the derived date becomes `newDate`; it is refused when `newDate` is after `closeAt` and for a stop with no `closeAt`. `target` in a `Proposal` is that action id, and the Undo patch restores the previous estimate or the previous chosen-actions list. **Dossier allowlist:** `birthDate`, `citizenship`, `residenceCountry`, `plan.*`, `degree.*`, `tests[n].*`, `work[n].*`, and the answer keys of `flags`, `documentsReady` and `commitments` for the stamp being discussed; never `id`, `schemaVersion`, `synthetic` or `label`. The Diff card marks any change in those answer maps with the text "You are answering a question for yourself". (2) A propose-tool returns a `Proposal` (§0.12: `op` from a closed enum, `target`, validated `to`, `baseHash`) and changes nothing. The six operations are `set_dossier_field`, `mount_stamp`, `remove_stamp`, `add_route_stop`, `move_route_stop` and `remove_route_stop`; an eligibility verdict is never an operation. `mount_stamp` is valid only if a saved check for that stamp exists; the album stores that check as it is and marks it Out of date when the dossier has changed since (§0.2 item 5); otherwise the proposal is rejected with "Run the check for this stamp first." A propose-tool changes nothing: no state is written until the user presses **Apply** (5). (3) The client validates the proposal (target against the schema allowlist or catalogue ids, `to` with the zod schema of the Declaration slip field, or the `actionEstimates` schema for route edits) and rejects a failure with "This change could not be checked, so it was not offered". (4) The client computes the before and after diff itself from its own state and the validated patch; `from` is recomputed from the live state, never taken from the model, and the diff text is never taken from model prose. The diff and the Sorting Crew read the validated object only and render values as text nodes (no `innerHTML`, no model-supplied selectors, no DOM snapshot). Targets are found through `data-swarm-id` attributes on editable items. (5) **Apply** is a user click. It re-checks `baseHash`; if the state changed since, it shows "This changed since the Postmaster suggested it. Ask again." and applies nothing. Apply writes through `saveDossier()`, `saveAlbum()` or `saveRoute()`, the same functions the forms use. (6) Apply pushes the exact inverse patch onto an Undo stack (depth 10, in memory only, never written to `localStorage`, lost on reload; after a reload Undo is no longer offered and nothing is announced); **Undo** restores the recomputed `from`; if the same field was edited again since, Undo says so and offers nothing destructive. (7) A dossier edit that changes an input of any rule marks verdicts "Out of date" (§0.2 item 5), never recomputes silently, and the diff lists which stamps' verdicts will become Out of date; a chat verdict card always shows its `evaluatedOn` and, when a saved check is Out of date, the line "Computed from your current answers. The Verdicts screen updates when you send the dossier again." (8) The Diff card has **Apply**, **Dismiss** and, after Apply, **Undo**; **Dismiss** (button, or Esc while the card has focus) changes nothing and announces nothing; an unanswered proposal expires at session end. (9) A propose-tool call is rejected if the same turn contains an Examiner result and the user's last message did not name the edit. Implementation option: mark the propose-tools `needsApproval: true` so the AI SDK pauses the call in an approval-requested state and the Apply button sends the approval response (with `needsApproval` the approval response only lets the propose-tool return the `Proposal`; the client still validates it, shows the Diff card and applies on its own **Apply** click, and if that makes two clicks the plain-button fallback is used; `needsApproval` stays optional); `[VERIFY]` against the installed `ai` 7.x docs (AI SDK 6 introduced `needsApproval`; the approval parts must be persisted in message history for the resume to match; sources: ai-sdk.dev cookbook "human in the loop" and vercel.com/blog/ai-sdk-6, search results only, not opened in full). Fallback if the API differs: the propose-tool returns the patch as data and a plain React button applies it.
   - **Eligibility text guard.** After each assistant turn a deterministic check scans the final text for certainty and eligibility phrases (a maintained list: "you are eligible", "you qualify", "you will be accepted", "guaranteed", "you meet all", and the same in Indonesian once step 9b ships) and for a number followed by `%` near "match" or "chance". If a phrase appears and the turn has no `getVerdicts` tool result for the stamp named, the text is replaced in place with "I cannot determine eligibility without running the Inspector. Open Verdicts for this stamp." plus a route chip and the visible line "Replaced: unsupported eligibility claim" (so a judge can see the guard working). The guard is also the pass/fail oracle of the adversarial set (§7.4). Streaming: assistant text is shown while streaming and the guard runs on the final text.
   - **Provenance.** Under every assistant message that states a rule, date or number, a "Sources" line built from tool results shows the rule id, the official source link and "Verified on DATE" or "Not yet verified by a person" (the strings of the Explain panel). A message with a factual statement and no tool result is marked "No source used". Text first, not colour.
   - **Free text and privacy.** Before sending, the client scrubs email addresses, phone-like numbers and 16-digit sequences (Indonesian NIK format, `[VERIFY]` digit count) to `[removed]` and shows "Some details were removed before sending." A person can still type personal data, which is why the demo uses made-up data (§0.24).
   - **Replay mode (Simulated).** `LLM_MODE=replay` makes `/api/chat` use `MockLanguageModelV3` (from `ai/test`) with `simulateReadableStream` to replay three scripted turns (the Chevening question with a `getVerdicts` call, a route-edit proposal, a refusal); the chat UI, route chip, verdict card, diff, Apply and Undo run for real and only the model text is scripted. The UI shows "Replay mode: scripted model answers" and the About status table lists it as **Simulated**. It is the second demo fallback before the recorded clip (§0.20) and drives the CI run of the eval harness. `[VERIFY]` the import paths (sources disagree between `ai` and `ai/test` for `simulateReadableStream`). Cut line C, about half a day.
   - **Sorting Crew (edit animation).** Display name **Sorting Crew**; its sprites are **Runners**; the outline round a changed item is the **Survey frame**; the mark left on a changed item is the **Changed slip**; the chat proposal card is the **Diff card** (`desain.md` §7.1 and §16 own the names, tokens and numbers; this document copies them). Status **Planned**, **Simulated** (decorative Runners, not agents), cut line C, step 10b2. The Sorting Crew plays only after the user presses Apply or Undo on a Postmaster proposal. It never plays on model output alone, while a proposal is shown or streaming, for a proposal the app refused (invalid, or stale at Apply), on page load, on route change, on data refresh or on any change the user did not confirm. It covers exactly the chat edit types above (a dossier field, mounting or removing a stamp in the album, moving, adding or removing a route stop). The confirmed change is committed at once; the Sorting Crew only replays it and adds no waiting: at t = 0 the dossier, album or route already shows the new values, List view shows them, the live region has announced them and every control works, and if the overlay fails or is skipped the end state is identical. Limits: at most 1.6 s; undo plays every duration and delay multiplied by 0.6 (token `--swarm-undo-scale`) with a hard cap of 900 ms; at most 8 Runners (4 under 768 px); at most 4 animated targets (one wrapper per target), and any further changed item gets only the static Changed slip, so at most 12 animated elements; `transform` and `opacity` only; lazy-loaded with the chat. It plays on Apply and, reversed and shorter, on Undo. It plays on the changed items when they are visible; otherwise on the diff card, and the target shows its Changed slip when opened; the Changed slip stays until the user's next action in that panel (`desain.md` §7.1 B5) and reads "Restored" after Undo; it never scrolls, navigates or opens a panel. Live region: "Applied: N route stops changed. Undo is available." and "Undone: route restored." (the noun follows the edit type); focus stays on the diff card, where **Undo** takes the place of Apply and keeps focus. Disclosure line on About and in the telegram footer: "The moving pointers are decoration. The change is made by the app after you press Apply." Reduced mode and the static fallback show the Changed slip and a 120 ms fade only; **the static version is the default build** and a complete feature on its own. The Crew never appears in the demo as proof of AI capability: it may be shown only if built and then labelled Simulated, otherwise the demo shows the static Changed slip (§0.19). Inspiration and originality: the idea comes from the Chrome extension Swarm Rebuild (repository `github.com/DhvanilPatel/swarm-cursors`; per the README as read by the swarm designer on 2026-11-20 through a summarising fetch tool, the extension is scripted and its README does not mention AI; the README states no licence and asks that code not be reused without the author's consent, `[VERIFY]` the exact wording); **no code, art or sound from it is used**, and the README credits the inspiration.
3. **Examiner** (10c): checklist review of a synthetic file against a scheme's document rules: deterministic checks first (page count, word count, referee count), model (`claude-haiku-5-5`) only for section detection; the result lists "checked" and "cannot verify" and never says "accepted" or "rejected". **Grounding:** the model returns, for each required section, `{found: true|false, quote: <exact span>}`; code accepts `found: true` only if `quote` occurs verbatim in the extracted text after whitespace normalisation, otherwise the row becomes "cannot verify"; the model never returns a pass without a quote; page, word and referee counts are computed by code. **Input surface in the prototype:** pasted text or the shipped synthetic `.txt` fixtures only, at most 50 kB, held in memory, never written to disk or to a model-side file store, no PDF or Office parsing on the server; real documents are refused with "Use made-up documents only" (PDF and Office parsing, with limits such as 5 MB and 20 pages, wait for the full-product file controls of §13.2). The text goes to the model inside a delimited untrusted-data field (§7.3 item 3). The result passed to the Postmaster is structured data only (checked and cannot-verify rows with ids), never the file text or the model's prose, and the Examiner has no propose-tools; this cuts the indirect path file text to model to edit proposal. Never uses real documents in the demo.
4. **Chart Table** (10d): cost table and static map. Costs only with `type`, `scope`, source URL and "as of" date (research file §4).
5. **Consul**: after the prototype.

### 0.17 Honest status table

This table is the **single source** of status (decided): `desain.md` §18 points here, and the About page renders it verbatim from `data/status.json` (step 9 checks that the two are equal, and a test fails if a row is missing). Update it before every submission. Labels: Done, In progress, Planned, Simulated.

| Capability | Status on 2026-11-30 | Note |
|---|---|---|
| Research dataset (`data/research/overseas_research.md`) | Done | Team Leader Arya Bisma Putra Refman verified all 68 rules against official cited pages on 2026-11-30 (68 of 68 rules human-verified) |
| This specification and `desain.md` | Done | Updated for Overseas redesign (my critic.md, Section 0.0 and desain.md Section 0); human team review Planned |
| Survey of 54 students | Done | Convenience sample, 7-9 November 2026; raw responses are the team's, summary figures in the abstract |
| Dataset JSON, schemas, validation script | Done | 15 shipped schemes, 68 rules (68 Verified), shared Zod schemas (@overseas/shared), validate-seed and validate-data passing |
| Rules engine and golden suite | Done | Deterministic TypeScript engine in backend and lib/engine; all golden and invariant suites passing |
| Declaration slip, Verdicts, Explain | Done | Redesigned as /start (UU PDP consent, in-browser PDF CV extraction, 3 chip questions) and /office/inspector Check tab with Explain drawer |
| Packing list, Postal route | Done | Redesigned as /office/planner (To do tab) and /office/telegraphist (Timeline tab) |
| Stamp Drawer, Stamp album | Done | Redesigned as Check tab scheme focus selector, Save plan (overseas.plans, max 20, zero CV text), and /plans Koi Fish Pond |
| Hall scene, hotspots, roster, shutters | Done | Redesigned as /office 2D top-down Agent Office (Postmaster leader room + 6 agent desks, SSE event reducer, meeting and postcard report animations) |
| Tube travel and postmark animation | Done | Replaced by Agent Office briefing meeting animation on task and flying postcard report animation on done with Skip animation |
| Landing: static hero (A2), scroll-linked parallax (B), reduced-motion and mobile versions | Done | Redesigned as / Digital Postcard Koi Hero with cursor-following SVG koi, 48px Start CTA, and static reduced-motion mode |
| List view | Done | Accessible List view on /plans Koi Fish Pond and keyboard-complete 6-tab detail view on /office/[agent] and /plans/[id] |
| Stamp theme (stamps, postmarks, stamp generator) | Done | Evolved into Digital Postcard + Koi Pond theme (#EAE2D6 warm paper, 6 flat colours, SVG koi and postmark badges); legacy stamp components retained on /dev/components |
| Design system: tokens, type, Postmark field and component states (`desain.md` §8, §9) | Done | Postcard palette tokens, ONE 48px button system (Primary, Secondary, Quiet), Fraunces + Nunito + Lucide 24x24 icons on /dev/components |
| Stamp card (four conditions, procedural vignette, postmark field) | Done | Built and verified on /dev/components; screens use flat Postcard cards (max 3 per screen) and SVG koi buttons |
| Explain panel (Inspector's notes) | Done | Rule ID, official source link, verification status (68 Verified), and date in Check tab Explain drawer |
| Message catalogue and English UI | Done | English message catalogue with strict per-screen visible word budgets enforced by automated tests |
| Indonesian translation and ID / EN switch | Planned | Cut line B; English-only prototype per handbook rule 1 |
| Demo banner, Delete my data | Done | UU PDP CV consent gate, Delete CV (in-memory only), and Delete my data wiping overseas.plans and overseas.personal |
| Accessibility audit | Done (automated axe + keyboard) | Automated axe-core, keyboard focus, contrast, and reduced-motion checks passing; full manual screen-reader conformance claim Planned |
| Explain in plain words | Done, **Simulated** (without API key) | Routed via Flying Koi Chatbot and Explain row action; deterministic template fallback when ANTHROPIC_API_KEY is unset |
| Postmaster chat | Done, **Simulated** (without API key) | Flying Koi Chatbot on /office/[agent] and /plans/[id] via POST /api/chat with PII scrub and eligibility text guard |
| Chat edit proposals (Diff card, Apply, Undo) | Done | Closed 6-op Proposal schema, client Zod validation, baseHash check, Diff card with Apply, Dismiss, and 10-step in-memory Undo |
| Sorting Crew (chat-edit animation: Runners, Survey frames, Changed slips) | Done, **Simulated** (decorative Runners) | Manicule Runners, Survey frames, GhostSwap, and Changed/Restored slips on Apply/Undo (<=1600ms Apply, <=900ms Undo, static under reduced motion) |
| Replay mode (scripted model answers) | Done, **Simulated** | Deterministic no-key and backend-down event streams and scripted chat/review turns |
| Postmark templates rendered in three engines; palette and element-count build checks; components page `/dev/components` | Done | Verified by palette-check, contrast, check-svg, and /dev/components |
| Examiner (document review) | Done, **Simulated** (without API key) | Documents tab (/office/examiner): deterministic page, word, and referee counts plus verbatim quote check (Checked vs Cannot verify) |
| Chart Table (costs and map) | Done | Costs tab (/office/cartographer): sourced living and tuition cost rows with official URLs and as-of dates |
| Consul desk | Done | Community tab (/office/community) open with 16 curated official PPI and awardee links across all 15 shipped schemes |
| Source-change detection | Done, **Simulated** in the trial | Fixture pages, scripts/check-sources.ts, data/changes.json, Pond Check again lamp, and 3-part Plan Reviewer (Changed, Missing, Next) on /plans/[id] |
| Demo dossiers | Done, **Simulated** | 7 synthetic personas available via Try a demo on /start |
| Ships, planes and decorative lamp motion | Done, **Simulated** | Decorative koi drift and Agent Office status lamps (every lamp state paired with a literal status word) |
| Accounts, cloud storage, reminders, calendar, institutional features | Planned (full product only) | Not in the prototype; all plans stay in browser localStorage |

### 0.18 Final Day plan (handbook Preparation #4, Build Session)

Final Day is 2026-12-16 (offline in Bandung, tentative; transport and lodging are the team's cost). Only the Top 10 teams attend. Handbook: teams arrive with a partially developed prototype, record the starting commit, and finish during the build session.

**Starting state to record at check-in** (tag `final-day/start`): cut line A (steps 0-5) with the golden suite green, the dataset human-verified for LPDP SHARE, MEXT and Chevening, and a deployed URL, plus cut line A2: the static Hall with real hotspots (step 6) and the static landing hero (step 8a). Steps 7, 8b and 9b may be partial. If less than this exists, shrink the tasks below; do not enlarge the claim.

**Three substantive tasks** (each has an observable done condition and appears in the README "Final Day changes" with commit hashes):

| # | Task | Handbook category | Done when |
|---|---|---|---|
| T1 | Integrate the core flow into the Hall: hotspots, Docket and Staff roster driven by real engine state; dossier travel to the Inspector; Verdicts, Explain, Packing list, Postal route and Album reachable from stations and from List view | Integrating a core flow | Playwright core-flow test passes in Hall view and List view on the deployed build; roster states change only on real events |
| T2 | Postmaster chat grounded by tool calls: eligibility text only from engine results; proposals with diff and Undo; adversarial prompt set | Implementing a missing feature | The adversarial set of §7.4 passes (no unsupported eligibility claim, no applied edit without confirmation; all repeated runs of the code-enforced checks pass); key-missing fallback verified |
| T3 | Fix the top usability and accessibility problems from the five-person test and the axe/keyboard run | Resolving a significant usability problem | Each fixed problem has a before/after note; axe clean on the five audited screens; the five-person task success is re-measured on at least two participants |

Stretch (only if T1-T3 are done): Examiner on synthetic files; Chart Table; the Sorting Crew animation of §0.16 item 2 (it is not in the rubric and is cut first).

**Q&A pack** (`docs/finalday/qa.md`; handbook: judges may direct technical questions to any member and the committee may ask members to explain their contributions). (1) A table "area, owner, backup, one-sentence description" for engine, data verification, UI, accessibility, trial, AI features and infrastructure (`[fill in]` names). (2) Twelve likely questions with two-line answers sourced from this document: why not an LLM for eligibility (§0.5, principle 1); what is verified and what is not (§0.26); how a wrong blocker is prevented (P1); what the 90 % agreement means (§0.22.2 caveats); what is simulated (§0.17); privacy of the chat (§0.24); cost per turn (§0.9); why LPDP SHARE is the demo; what is not built; how the survey limits conclusions; what the AI tools did (§0.25); what happens offline. (3) Every member can run the demo from the local build.

**Check-in sheet** (`docs/finalday/checkin.md`, one page, prepared 2026-12-15): the starting tag `final-day/start`; the §0.17 table copied with its date; the cut line reached (A, A2, B partial); T1-T3 with their done conditions and the stop rule "if less than A2 exists, shrink the tasks, not the claim"; the member who owns each task. At cutoff: the README section "Final Day changes" is updated before the freeze, the `final-day/end` tag is pushed, and the deck is exported to PDF with 15 slides or fewer (§0.27).

**T-60 minutes checklist and deploy freeze.** Open the production URL in a private window on the venue network and on the phone hotspot; `GET /api/health` shows app, dataset and model-feature state; the golden suite is green on the tagged commit; `pnpm audit --prod` and the secret scan are clean; the Anthropic workspace spend limit is confirmed; the local standalone build starts; the recording file plays; screen mirroring and a phone for mobile checks work. After this check do not merge to `main` (the host deploys `main`); edits go on a `final-day` branch and are promoted only after the same checklist. `[VERIFY]` that the host's instant-rollback feature exists on the plan before relying on it.

**Key lifecycle.** Two Anthropic keys in two workspaces: `dev` (a member's laptop only if needed) and `demo` (host secret store only, low spend limit). The `demo` key is created after 2026-12-14 and revoked after Final Day. If a key is exposed: revoke it in the console, create a new one, update the host environment, redeploy, check usage for the exposure window, and note it in `docs/trial/finalday.md`. Credentials issued by the organisers still go through their safe channel.

**Traceability.** Tags `final-day/start` and `final-day/end`; README section "Starting version, final version, Final Day changes, member contributions"; progress-check notes in `docs/trial/finalday.md`; no secrets in the repository; credentials shared through the organisers' safe channel.

**Bring.** Laptop, charger, adapters, a phone for mobile checks, the offline fallback (§0.20), the recorded demo video, printed list of simulated parts.

### 0.19 Demo script (10 minutes, handbook pitching allocation)

The pitch has 10 minutes for presentation and live demonstration, then 10 minutes of questions. Each simulated part is announced as simulated when it appears.

| Time | Beat | What is shown | Real or simulated |
|---|---|---|---|
| 0:00-1:00 | Problem | Survey: of 54 students, 37 (68.5 %) say information is scattered, 35 (64.8 %) lack reliable living-cost information, 26 (48.1 %) are confused by requirements such as GPA conversion. Say "non-random, self-reported sample" | Real (survey) |
| 1:00-1:45 | Landing | Parallax descent to the hall, reduced-motion toggle | Real UI; the example postmark on the landing is labelled "Example with synthetic data" |
| 1:45-2:15 | Choose a stamp | Stamp Drawer: four stamp conditions; point at Fulbright Master's (Open until 2027-02-15 23:59 WIB) and LPDP SHARE (Closed, results 2026-11-30). Read one numeral aloud: "the numeral counts encoded rules; the caption says how many a person has verified" | Real data |
| 2:15-4:30 | **Core flow on LPDP SHARE, criterion Umum** | Precondition: `lpdp-age-umum` and every other LPDP SHARE blocker rule has `verifiedAt` set (§0.15 step 1; the `medium` rules `lpdp-prior-degree` and `lpdp-documents-core` need the full re-read and re-grade of the §0.5 re-read rule to count); if not, run this beat in the Unverified variant below and say which variant is on screen. Synthetic dossier D2 "born 1990-12-31", criterion Umum, S2 (master's), with every other blocker question answered as met. On the Declaration slip answer "I do not know" only on the commitment question (a `required` rule, not a blocker). Say: "This cycle is closed; Overseas checks against the last official cycle, Tahap 2 2026." Send dossier to Inspector: luggage tag **Blocked**, age rule **Missing** with its reason line (age 36 on 2026-12-31, limit 35). Open **Why?** and read input, rule, reference date, source link, verified-on date. Change the birth date to 1991-01-01 in the Dossier drawer (the verdicts show "Out of date"), press **Send dossier to Inspector** again: tag **No blockers found against verified rules**, with the line that one unverified item is unknown. **Unverified variant:** the tag stays **Needs info** with the line "No rule of this stamp is verified by a person yet"; open **Why?** on the age rule and show "Would block once verified"; then change the birth date and show the age reason line update | Real engine; synthetic dossier |
| 4:30-5:30 | Gap actions and route | The packing-list action that the demo fixture actually produces ("Take an English test" only if that slip is Missing for the fixture, see Demo fixtures in §0.14), with its lead time if the data has a sourced one, otherwise the text "Lead time not verified"; add to route; Postal route in date order | Real |
| 5:30-6:15 | Album | Mount in album; reload; the album persists | Real |
| 6:15-7:30 | Postmaster chat | Ask "Am I eligible for Chevening?" Show the route chip "Asked: Inspector" and the verdict card; show that the chat refuses to state eligibility without the tool; propose a route edit with the fixed utterance "Move the IELTS stop two weeks earlier" (wording to be tuned; model consent is clicked before the beat, as part of the setup), press Apply and then Undo (the Diff card). If the Sorting Crew is built, it plays on Apply, at most 1.6 s, and, reversed, on Undo (at most 0.9 s), and is announced as "visual effect over a confirmed edit, labelled Simulated"; if it is not built, show the static Changed slip and say nothing about an animation. Say "the model only proposes; the app applies after I press Apply" | Real model call; **synthetic dossier**; the Sorting Crew animation is **Simulated** (decorative). Fallback order: if the key or network fails, Replay mode (§0.16 item 2, labelled "Replay mode: scripted model answers", **Simulated**); then, if the feature is not built at `final-day/start` or replay fails, the recorded clip labelled "Recording" and say so; never show the shuttered Postmaster desk as a working desk |
| 7:30-8:15 | Source change | Edit a fixture page, run the checker, show the "Source changed, re-verify pending" banner on the affected stamp (if the banner is not built, show the recorded clip labelled "Recording") | **Simulated** (fixture page, on-demand check) |
| 8:15-9:00 | Honest status | The About page status table: what is Done, In progress, Planned, Simulated; known limitations | Real |
| 9:00-9:30 | Technical approach and next steps | Engine is pure TypeScript shared by browser and server; the model never decides; Final Day changes; what comes next | n/a |

The script has 30 seconds of slack on purpose (target 9:30; a live system overruns), and it is rehearsed twice against a timer. Each beat names its speaker (`[fill in]`). Time cuts if the demo runs long: drop the album beat, then the source-change beat, then shorten the chat beat to 45 seconds with one verdict card and one proposal with Undo (the Sorting Crew animation is dropped before anything else). The chat beat is Final Day task T2, so it is shortened, not removed. Never drop the Why? beat or the honest-status beat.

### 0.20 Offline fallback, deployment and README requirements

**Offline fallback (handbook Preparation #7).** After first load in one tab, the core flow works without a network **if the page is not reloaded** and the core-flow routes are statically prerendered with their data in the client bundle (no `cookies()`, `headers()` or server-side `searchParams`; the `next build` route table is checked, §0.7). A reload while offline is guaranteed only by the local build (step 1 below). No service worker ships in the prototype; an offline reload showing the shell is a Planned upgrade after cut line A2 (a tiny precache for the shell and `data/*.json`), and until then it is a known limitation (§0.26). Fallback sequence if the venue network fails: (0) the phone hotspot for the public URL; (1) the local production build, prepared as a **standalone** build: `output: 'standalone'`, built on 2026-12-15 (tag `final-day/start`) on the OS the demo laptop uses, `public` and `.next/static` copied into `.next/standalone`, zipped with the Node 22 version noted, on two USB drives and in each member's cloud storage, started with `node .next/standalone/server.js` (set `PORT`), tested on a second laptop with Wi-Fi off; the `.env` and `.env.production` files are deleted from the output, secrets are given at start, and `OVERSEAS_LLM=off`; the `pnpm install --frozen-lockfile && pnpm build && pnpm start` path with a cached store is the second option (Next.js `output` page read 2026-11-20 by the A7 auditor, including the Windows junction caveat); (2) the same build on a second team laptop; (3) Replay mode for the chat (§0.16 item 2), labelled Simulated; (4) a recorded video of the whole demo, shown only if (1) to (3) fail and labelled as a recording. `OVERSEAS_LLM=off` is the default when no key is present; the Postmaster shows a degraded notice and everything else is unchanged.

**Deployment.** Public URL on Vercel from the main branch; preview deployments per pull request; `ANTHROPIC_API_KEY` only in the host's secret store and in a local `.env.local` that is never committed; `.env.example` lists variable names without values. Retain the exact submitted version as a git tag and an archive (handbook Submission and Access rule 5). The plan facts and the one remaining `[VERIFY]` (commercial-use terms) are in the Hosting row of §0.9; verify the production URL loads logged out before every submission.

**README must contain** (handbook Product Requirements 1-7 and Technology and AI Usage rules 4, 7, 8):

1. What Overseas is, in three sentences, and the core flow.
2. Setup: supported environment (Node.js 22 or newer, pnpm), install, run, test, build; the exact pinned versions.
3. Demo access: the URL; "no account needed"; how to run locally; how to run offline.
4. Synthetic-data rule: demos and trials use synthetic dossiers only; do not enter real personal data.
5. Third-party resources with licences: fonts (SIL OFL 1.1), libraries, data sources with URLs and read dates, the Claude API; the credited inspiration for the Sorting Crew (Swarm Rebuild and the Swarm site it credits; no code, art or sound used).
6. **AI assistance disclosure** (§0.25): each tool and its role.
7. Known limitations and the list of simulated or unfinished functionality (§0.17, §0.26).
8. Starting version and final version (commit hashes or tags), Final Day changes, member contributions.
9. Security note: no secrets in the repository; how keys are supplied; the `.gitignore` list and the `gitleaks` step of §0.11.
10. Non-affiliation (also on About): "Overseas is an independent student project. It is not affiliated with, endorsed by or sponsored by any scholarship provider, government or university named in it. Names are used only to identify the programmes. Rule summaries are in our own words with links to the official page; always confirm on the official site." Real emblems and logos are not used.
11. The AI-use block of About: the in-product models by id and prompt version (`claude-sonnet-5-5`, `claude-haiku-5-5`, `postmaster.legacy`), read from the same constants the server uses; `/api/health` exposes them with "llm on or off".

### 0.21 Source-change simulation and refresh cadence

**Cadence decision (differs from the abstract's six months).** Cycles move on event dates, not on a six-month clock: LPDP shifted announced dates during 2026 and the AAS requirements page lagged its own 2028 pages. The full-product cadence is **tiered by cycle status** (table in §6.4): open cycles weekly and daily in the last 14 days before a deadline; expected and unconfirmed cycles weekly; closed cycles monthly; plus event triggers; and **no rule may be older than 180 days without a visible stale label** (this is the abstract's six months, kept as the ceiling). The prototype does not run a scheduler. It ships `scripts/check-sources.ts`, run by hand or by CI on demand, and the simulation below.

**Checker.** For each registered source with `checkMethod: 'fetch'`: fetch politely (one request per source, identifying user agent, respect robots.txt and each site's terms), strip scripts and styles, normalise whitespace, hash the text, compare with the stored `contentHash`, and on a difference write a `ChangeRecord` with a text diff excerpt and the rule ids that cite the source. Sources that block plain fetch (the MEXT embassy page returns 403) are `checkMethod: 'browser'` or `'manual'` and appear in a manual list; **an unchecked source is shown as unchecked, never as unchanged**.

**Simulation** (`fixtures/sources/`): five copies of fixture pages are edited in the ways real pages change (a number changes; a date changes; a sentence is added; layout-only change; whitespace-only change) plus two untouched controls. The UI reads `data/changes.json` and shows "Source changed, re-verify pending" on the affected stamps. Status: **Simulated**, because the pages are local fixtures and the checker is run on demand. It measures pipeline latency (§0.22.3), not how fast the team would learn of a real change.

### 0.22 Evaluation plan (the handbook's trial metrics)

The abstract commits to three measurements in a trial with 20 students using synthetic CVs. The handbook asks for "credible tests, honest limitations, and measurable or testable benefits". This section defines how each number is produced so that the result is credible even when it is modest. Write the protocol in `docs/trial/protocol.md` **before** the trial, including the thresholds, so the analysis cannot drift. Report the actual number of participants whatever it is.

#### 0.22.1 Preparation time at least 50 % shorter than the manual process

- **What is measured.** The time to produce a requirement-by-requirement readiness sheet (verdict per requirement and a list of actions) for one fixed synthetic dossier and two schemes. This is the time to understand requirements and gaps, **not** the weeks of real application preparation; do not describe it as the latter.
- **Design.** Within-subject. Each participant does one dossier-and-scheme-pair manually (official websites and guideline documents, own search) and a different pair with Overseas. Pairs are matched for difficulty and the order and pair assignment are counterbalanced (half start with Overseas). Manual tasks stop at 25 minutes (censored value), with the answer sheet scored afterwards.
- **Outcome.** Median paired time ratio and the proportion of participants whose time fell by at least 50 %, with a bootstrap 95 % interval (10,000 resamples). Also report accuracy of the sheets against an answer key; a faster but wrong sheet does not count.
- **Pass.** Median reduction at least 50 %. Report the interval even if the point estimate passes.
- **Caveats to print.** Synthetic dossiers and role-playing participants; peers of the developers; the tool author's data is the tool's source; a learning effect despite counterbalancing; manual condition capped at 25 minutes; n = 20 detects only large effects; one session, no long-term outcome; results do not transfer to real applicants.

#### 0.22.2 At least 90 % agreement with manual checks of official sources

- **Circularity trap.** If the person who encoded a rule also produces the manual answer, agreement measures nothing. The answer key is therefore produced by **two reviewers who did not encode the rules**, from the live official pages, resolving disagreements by discussion, before they see the engine output.
- **Design.** 12 synthetic dossiers chosen to cover boundaries (including the cases of §0.14) against the five schemes with the most verified rules (LPDP SHARE, MEXT, Chevening, Fulbright, AAS), about 8 rules each: roughly 480 rule-level verdict pairs.
- **Definition.** Agreement = engine status equals key status on the five codes, with `unknown` counted as agreement only when the key is also `unknown` or `manual`. Report agreement overall, per scheme, per rule type and per dossier.
- **Interval.** Wilson 95 % interval on rule-level agreement. For reference, with 400 independent pairs, 372 agreements (93.0 %) give a lower bound of 90.1 %; 360 (90.0 %) give 86.7 %. Verdicts inside one dossier are correlated, so the rule-level interval is too narrow: also report the share of dossiers on which **all** verdicts agree.
- **Pass.** Point estimate at least 90 %. Every disagreement is classified: data error, engine bug, key error, ambiguous source wording. Data errors and bugs are fixed and counted.
- **Tiers fixed in advance** (`docs/trial/protocol.md`, written by 2026-12-07; a reasoned scope reduction, not a change of threshold). Tier 1: LPDP SHARE, MEXT and Chevening with 8 dossiers; Tier 2: add Fulbright and AAS to reach 12 dossiers. Report the tier actually completed and its n; the claim in the pitch is the tier completed, for example "agreement on 3 stamps, 8 dossiers, N rule pairs". The 90 % threshold and the interval method do not change between tiers (P12). The key needs two reviewers reading about 480 rule-level pairs in the same period as the human re-read of about 65 rules (P4) and the usability tests, so an incomplete key is a real risk.
- **Caveats to print.** The key and the engine read the same pages, so shared misreadings are invisible; this measures agreement with a second human reading, not agreement with the provider's actual decision; closed cycles; the golden suite (100 %) tests the engine and is a separate number.

#### 0.22.3 Simulated source change flagged in under 1 hour

- **Definition.** Time from saving a change to a fixture source page until the affected stamp shows "Source changed, re-verify pending" in the app, with the checker started on demand within that window (for the trial: a runner invokes it every 10 minutes).
- **Design.** Five edited pages and two controls (§0.21). Record `t_change` and `t_flag`.
- **Pass.** All five flagged in under 60 minutes and no control flagged. Report the maximum latency.
- **Caveats to print.** **Simulated** source; this measures pipeline latency under an on-demand check. With the tiered production cadence, the delay for a real change on an open cycle can be up to seven days; the one-hour figure does not describe that.

#### 0.22.4 Usability test script (five participants; supports Usability and Accessibility, desain §15)

Participants are students, one of whom uses only a keyboard and one of whom uses List view only; one uses a screen reader (NVDA or VoiceOver), either among the five or in a separate 20-minute session, and the report says which. Moderator reads the task text; no hints until two minutes pass without progress; think-aloud.

| Task | Prompt (synthetic dossier handed over) | Success |
|---|---|---|
| U1 | "Find out whether you have any blocker for LPDP SHARE." | Reaches Verdicts; names the blocker or says none found |
| U2 | "Why does it say Missing for the language test?" | Opens **Why?**; names the input and the rule date |
| U3 | "What should you do first, and by when?" | Reads the Packing list and the Postal route |
| U4 | "Save this scheme so you can come back." | Mounts in album; finds it after reload |
| U5 | "Which scheme is open right now?" | Finds the open stamp in the Stamp Drawer |
| U6 | "You do not know your score. What happens?" | Uses "I do not know"; understands the Unknown result |
| U7 | "Which stamps are closed, and what does Overseas do with a closed stamp?" | Names the cycle banner that says the check uses the last official cycle |

Record success without help, time on task, errors, and one sentence of each participant's comment. Ask whether the participant read any verdict as a promise of acceptance (the answer must be no). Pass for the core flow: at least 4 of 5 complete U1-U4 unaided. Findings feed T3 of §0.18.

**Trial schedule** (resolves §24 item 11). The abstract's trial window of 2026-12-09 to 2026-12-14 lies inside the handbook's product-improvement period (2026-12-07 to 2026-12-16), so it stands: the protocol is written by 2026-12-07, the usability test (five participants) runs before 2026-12-16, and the person who runs the trial is named in the README (`[fill in]`).

### 0.23 Prototype-specific risk list

| # | Risk | Impact | Mitigation |
|---|---|---|---|
| P1 | A rule is encoded wrongly and shows a false Blocked | Severe | Only Verified blockers can block; human re-read (step 1); golden suite; every verdict links its source and date |
| P2 | Source pages change or are stale before Final Day (LPDP results 2026-11-30; TaiwanICDF; any 2027 notices) | High | Re-run the checker and re-read on 2026-12-01 and 2026-12-14; cycle statuses derive from dates |
| P3 | Team time: engine, data re-read, world UI, parallax and chat compete | High | Cut lines A / A2 / B / C with dated gates (§0.15); the theme and the static Hall are never cut; List view is the user-facing fallback; second ring only after A and A2 are stable |
| P4 | Human re-read of about 65 rules is slow | High | Re-read in order of demo value (LPDP SHARE, MEXT, Chevening); unverified stamps ship as Unverified, not hidden |
| P5 | Venue network or API failure on Final Day | High | Phone hotspot, the standalone local build, second laptop, Replay mode for the chat, recorded video; model features optional (§0.20) |
| P6 | Model misleads (hallucinated eligibility, prompt injection) | High | Tool-grounded answers, verdict cards from tool results only, closed-enum proposals validated by the client and confirmed by the user, the deterministic eligibility text guard, adversarial set with code oracles (§0.16, §7.4) |
| P7 | Over-claiming in the pitch (planned shown as done, simulated shown as real) | High | Status table; labelled demo beats; "Example with synthetic data" |
| P8 | Accessibility claims without an audit | Medium | No conformance claim; axe, keyboard and screen-reader runs at step 9; List view first-class |
| P9 | Scroll-driven animation works only in some browsers (browser versions named in `desain.md`, Chromium 158, Firefox 159 and Safari 26, were not checked here; tested only in Chromium by the designer) | Medium | Static fallback by design; `[VERIFY]` on real Firefox and Safari devices |
| P10 | Dependency or framework issue (TypeScript 7 and Next.js 16.4; AI SDK major changes; Next.js security releases) | Medium | Pin at scaffold, run `next build` and `pnpm audit`, read bundled SDK docs |
| P11 | API cost or rate limit spike or abuse of a public, account-free endpoint during the demo or trial | High | Global daily token cap and the `OVERSEAS_LLM=off` kill switch, per-IP and per-session limit, `maxOutputTokens`, message and body size limits, a dedicated Anthropic workspace with a low spend limit set before the URL is public, caching of explanations, measured cost per turn (§0.9) |
| P12 | Trial recruits fewer than 20 or results are weak | Medium | Report actual n and intervals; do not change thresholds after the fact |
| P13 | Fonts lack glyphs for scheme names (Türkiye) | Low | Scheme names always in the serif face; check glyphs at step 0 |
| P14 | Key leaked in the repository or logs | High | Server-only env var, `gitleaks` as pre-commit and CI step and on the history before the first push, `.gitignore` list (§0.11), key lifecycle and leak runbook (§0.18), no request bodies in logs |
| P15 | Judges read the long spec as a status report | Medium | §0.1 and §0.17 first; every full-product item says Planned |
| P16 | Art scope (about 70 props, clerks, hero layers, stamp system) exceeds the window | High | Time boxes and the 2026-12-07 gate of §0.15; Hall legacy scope (one clerk template, 25 props, 12 icons); hatching as patterns; element cap |
| P17 | The semifinal fee or Final Day travel cannot be met by every member; handbook eligibility (active student, WNI) not met by a member | High | Read the fee announcement (amount and deadline are announced with the semifinal announcement, `[VERIFY]`, no figure is stated here) and budget it; confirm who can attend before 2026-12-07; decide the minimum attending team (handbook: members must be able to explain their contributions) |
| P18 | A submission is rejected or late (format, permission, file name, time zone; late submissions are not evaluated and extensions are not automatic) | High | Run the handbook Submission and Access checklist 24 hours before each deadline (23:59 WIB); keep the receipt and a backup of the submitted PDF; use the same team identifier everywhere |
| P19 | The Sorting Crew is read as "many AI agents did this", or copies the reference project | Medium | Status Simulated, the disclosure line, no clerk names near Runners, never shown as proof of AI capability; no code, art or sound from Swarm Rebuild, credit in the README; cut first within cut line C |

### 0.24 Privacy for the prototype

- **Synthetic first.** Demonstrations, the usability test and the trials use synthetic dossiers made by the team (four personas in `data/fixtures/profiles/`). Participants role-play a persona. Nobody is asked for a real transcript, ID or CV.
- **On-device storage.** The dossier, album and route live in the browser's `localStorage`. No account, no server database, no analytics, no third-party scripts. "Delete my data" clears everything except the motion preference (which is not personal data) and says so (dialog and toast text in §0.2 item 8). Every `localStorage` read goes through a zod parse with `schemaVersion`; on failure the screen shows "Your saved data could not be read. [Start fresh] [Keep and try later]" and never deletes silently. Model consent is held in `sessionStorage` only ("Allow for this session"), never persisted. The Menu shows "Saved on this device on DATE" and the nudge "Using a shared computer? Delete my data when you finish." Dossier values never appear in URLs, query strings, hashes or log lines (a Playwright check, §0.7).
- **What the model sees (second ring only).** The chat and Explain calls send the derived fields needed for the question (for example birth year, GPA and test names with dates) and the verdicts, with no name, contact or document content added by the app; free text typed by the user is scrubbed for obvious patterns and a warning is shown (§0.16 item 2), but a person can still type personal data, which is why the demo uses made-up data. A consent step (separate from the demo banner, wording in §0.2 item 9) is shown before the first model call, in plain language (English in the prototype, Indonesian when step 9b ships): what is sent, to whom, that processing happens outside Indonesia, and that the user can decline and still use everything else.
- **Logging.** Server logs record request id, route, status and duration. They never record request bodies, dossiers or model outputs; a unit check asserts that the logger refuses to serialise a request body. The host and the model provider keep their own logs outside the team's control, and the About privacy block names both (§0.2 item 7). Raw trial notes are deleted from team devices 30 days after the final report (`[team decision]`).
- **Survey (2026-11-07 to 2026-11-09, n = 54).** `[VERIFY by the team]` the form's consent text and whether it collected names or emails. Only aggregate counts are published (`docs/evidence/survey/`); any raw export with identifiers stays out of the repository and is deleted after analysis. Whether UU PDP applies to it is `[VERIFY with counsel]`.
- **Anthropic data handling.** Per the research file §7: commercial terms state Anthropic may not train on customer content; two official pages word retention differently (not retained by default vs. deleted within 30 days with exceptions), and models classed as Covered Models carry a 30-day retention requirement. The prototype uses Sonnet 5.5 and Haiku 5.5, and `[VERIFY]` the current retention wording before the model features are shown. Do not use the Files API for CVs; process inline.
- **UU PDP (Law No. 27 of 2022).** The prototype runs on synthetic data, which reduces but does not remove duty questions; the product page states "18 years or older; do not enter real personal data". The article table for the full product is in §13.3. `[VERIFY with counsel]` before any real-user pilot.
- **People in trials.** Record only timings, task success and free-text comments without names; consent sheet states purpose, that participation is voluntary, and that results are published only in aggregate. Store raw results in the repository only after removing names.

### 0.25 AI-use disclosure (handbook Technology and AI Usage rule 4)

Material AI assistance in this project, by tool and role. The README and the proposal repeat this table, updated to the final state.

| Tool | Role | Human responsibility |
|---|---|---|
| Claude (Anthropic) through Claude Code, with team roles run as agents (manager, scholarship-researcher, ui-designer, fullstack-dev) | Researched scholarship rules, costs, competitors and law from public pages and wrote `data/research/overseas_research.md`; wrote `desain.md`; wrote this specification (this file was drafted by `claude-sonnet-5-5`; model versions of the other agents were not recorded; this is the final statement and is not reconstructed from session logs); on 2026-11-20 seven read-only audit agents and the integration pass reviewed and extended both documents, and a human teammate reviews the result (Planned) | Teammates review every claim, re-read official pages for rules (§0.15 step 1), and answer for the content (handbook rule 5) |
| Claude Code (planned) | Code generation and refactoring during implementation | Every change reviewed, tested and understood by a member who can explain it |
| Claude API (`claude-haiku-5-5` for explanation wording and Examiner section detection, `claude-sonnet-5-5` for chat) inside the product (second ring); model ids and prompt version are shown on About | Wording of explanations, chat orchestration with tool calls, document section detection | Verdicts come from deterministic code; the UI states that AI helps and does not decide |

Not AI-assisted: the survey and its numbers; the decision to build this product; the choice of the demo dossiers; rule verification (planned human work). No generated text is presented as a quotation from a provider.

### 0.26 Known limitations (to repeat in the README and the pitch)

1. No rule is Verified until a person re-reads it; the research file was produced by AI agents, and several pages were read through summaries.
2. Most rules of Fulbright, AAS, LPDP STEM and DAAD are Unverified and cannot produce "Blocked".
3. Seven of the fifteen stamps carry no encoded rule (listing only).
4. Most cycles are closed; the prototype checks against the last official cycle, not against a current application.
5. LPDP return duration, AAS age and work limits, DAAD nationality list, and several timezones are not encoded because they are not verified.
6. Costs: only London and Tokyo have a checked city-level figure.
7. The survey is a non-random, self-reported sample of 54 students; it shows a need, not its size in the population.
8. The trial uses synthetic dossiers and peer participants; it cannot show real-world outcomes.
9. The model features are second ring; with the key missing they are off.
10. Scroll-driven animation was tested only in Chromium and the browser versions in `desain.md` were not checked here; accessibility is unaudited until step 9. Screen-reader evidence is one NVDA run and one VoiceOver run of the core flow; TalkBack is out of scope for the prototype.
11. Overseas is decision support. It cannot say a student will be accepted, and it does not replace the provider's decision.
12. The prototype UI is English only; an Indonesian UI is a later step (§0.15 step 9b).
13. After the first load in a tab the core flow works offline only until a reload; a reload while offline is guaranteed only by the local build (§0.20).
14. The Sorting Crew animation, if built, is decoration over a confirmed edit; its timings, byte sizes and performance numbers are targets and were never measured or rendered in this document.

### 0.27 Mapping to the Final Phase rubric and to the Semifinal proposal

**Final Phase rubric (handbook Evaluation Criteria).**

| Criterion (weight) | What the prototype offers | Evidence to show |
|---|---|---|
| Functionality and Reliability (30) | One core flow C1-C9, deterministic engine, offline-capable, golden suite | Live demo; Playwright and Vitest reports; deployed URL |
| Problem Fit and Usefulness (20) | Per-requirement verdicts with sources for Indonesian applicants; gap actions; route; survey of 54 (68.5 / 64.8 / 48.1 %, caveated) | Survey summary; side-by-side with the official page; positioning in §1 |
| Technical Quality (15) | Pure engine shared by browser and server, versioned data, schema validation, model never decides, repository hygiene | Repository, `lib/engine`, `validate-data`, README |
| Usability and Accessibility (10) | List view, keyboard path, 44 px targets, colour-independent verdicts, reduced motion, honest empty and error copy | axe report, keyboard run, five-person results |
| Validation and Impact (10) | Trial protocol written in advance, intervals, honest limitations | `docs/trial/`, §0.22, §0.26 |
| Final Day Execution (10) | Three declared tasks with traceable commits | Tags, README, §0.18 |
| Pitch and Technical Understanding (5) | 10-minute script with simulated parts labelled | §0.19 |

**Semifinal proposal (due 2026-11-30 23:59 WIB, English, at most 10 content pages).**

| Required section | Source in this document |
|---|---|
| Project and Team Identity | Abstract header: team digendongtitut; Case 1 Smarter Campus and Learning; members and roles `[fill in roles]` |
| Problem and User Analysis | §1-2, survey figures with caveat, alternatives from §1 |
| Proposed Solution | §0.2 core flow, §0.7 screens, `desain.md` §1 and §3 |
| Technical Design | §0.8-§0.13 (stack, agents, schemas, engine conventions), architecture diagram in §8.2 and the prototype diagram below |
| Development Plan | §0.15 steps and cut lines, §0.18 Final Day tasks, current progress from §0.17, member contributions `[fill in]` |
| Validation and Impact | §0.22, §0.23, §0.24 |
| References and Declaration | Source list in §23, §0.25 AI disclosure, signed Declaration of Originality (template from the organisers) |

**Page budget** (content pages, total 10, A4, 11 pt; References and Declaration sit outside the 10 pages; a reasoned split by rubric weight, not a handbook rule). Project and Team Identity 0.5; Problem and User Analysis 2 (survey with the caveat "non-random, self-reported sample of 54", the alternatives of §1 including manual research); Proposed Solution 2 (core flow C1-C9 as one figure, one screen per verdict state); Technical Design 2 (the prototype diagram below, the engine contract, the AI boundary, the data sources, the "Abstract versus prototype" table of §0.10); Development Plan 1.5 (cut lines A, A2, B, C, dated gates 2026-11-28 and 2026-12-07, T1-T3); Validation and Impact 1.5 (three metrics with protocol, risks P1-P8, privacy). The proposal states Planned or Done per §0.17 on the submission date. Owner `[fill in]`; a second member reviews by 2026-11-29.

The video (at most 2 minutes, 1080p, English; handbook Video Requirements 1-6) has a fixed structure, because beats 1-4 of §0.19 cannot honestly be shown as working by 2026-11-30 (per the time boxes of §0.15 only cut line A components in List view and the static hero exist by 2026-11-28; the engine, Verdicts and Explain are not promised before 2026-12-07). 0:00-0:15 team and roles; 0:15-0:45 the problem with the survey figures and the caveat; 0:45-1:15 the solution and the core flow shown as an annotated, labelled walkthrough of the design (stills or a screen recording of the components page, the static hero, the Stamp Drawer with the four stamp conditions, one postmark struck on a gum field, and the static Hall), with the caption "Design and early prototype, not the finished flow"; 1:15-1:45 what is complete (research dataset, specification, design, and the components actually built on the recording date, read from §0.17 on that date) and what remains (every Planned row of §0.17, including the engine and verdicts); 1:45-2:00 the Final Day plan T1-T3 (§0.18). Record on or after the last build commit and no later than 2026-11-29, which leaves a day for upload and receipt (handbook Submission and Access). Any frame that is a mock-up carries the on-screen label "Mock-up".

**Deck map** (handbook: at most 15 slides excluding cover and appendix, PDF).

| Slide | Content | Source | Rubric line |
|---|---|---|---|
| 1 | Team and roles | `[fill in]` | Pitch |
| 2 | The case and the problem | §1, §2.1 | Problem Fit |
| 3 | Evidence: survey with caveat | §0.17, `docs/evidence/survey/` | Problem Fit |
| 4 | Users and the alternatives table | §1 | Problem Fit |
| 5 | Solution in one sentence and the core flow figure | §0.2 | Functionality |
| 6 | Live demo cue and the offline fallback note | §0.19, §0.20 | Functionality |
| 7 | Architecture: engine boundary, "the model never decides" | §0.8, §0.27 diagram | Technical Quality |
| 8 | Data and verification: what is Verified and what is not | §0.5, §0.26 | Technical Quality, Validation |
| 9 | Accessibility and List view | §11.5 | Usability |
| 10 | Validation: protocol, intervals, limitations | §0.22 | Validation |
| 11 | Impact: what is measured and what is not claimed | §0.22, §0.26 | Validation |
| 12 | Honest status: Done, In progress, Planned, Simulated | §0.17 | all |
| 13 | Final Day: start state, T1-T3, what changed | §0.18 | Final Day Execution |
| 14 | AI disclosure and third-party resources | §0.25, §0.20 | Technical Quality |
| 15 | Next steps | §21 | Pitch |

Appendix: golden-test report, trial numbers, risk table.

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js client islands<br/>Hall, List view, panels"]
    ENGC["Rules engine<br/>pure TypeScript"]
    LS[("localStorage<br/>dossier, album, route")]
  end
  subgraph Server["Next.js server, Node 22"]
    PAGES["Server Components<br/>landing, about"]
    API["Route handlers<br/>explain, chat, review"]
    ENGS["Rules engine<br/>same package"]
  end
  DATA[("Versioned JSON dataset<br/>in the repository")]
  CLAUDE["Claude API<br/>claude-haiku-5-5<br/>claude-sonnet-5-5"]
  UI --> ENGC --> DATA
  UI <--> LS
  UI --> API
  API --> ENGS --> DATA
  API --> CLAUDE
  PAGES --> DATA
```

---

## 1. Product vision, positioning, principles

**Vision.** Every Indonesian student can answer three questions about any scholarship in minutes: *Do I qualify? What exactly am I missing? What do I do next, and by when?*

**Positioning (what is defensible, from the competitor review).**
- Directories (INDBeasiswa, an information site since early 2015 with news, listings and a scam warning) inform. Portals (Mastersportal) offer filters, a wishlist, personalisation prompts and an AI study advisor, and each listing has an eligibility section; the pages we read mention no per-requirement check of the student. Official sites hold the truth but each uses different formats and date logic. Official self-checks cover one scholarship: Chevening's "Are you ready?" is a mixed quiz (some Yes/No/Not-sure eligibility items, some self-reflection items) with no stated score or pass/fail output.
- Manual research (the status quo and the trial baseline of §0.22.1): the student reads each provider's pages and guideline documents and compares by hand. Evidence for how long this takes is the trial, not an assumption; until then no time-saving figure is claimed. No claim is made about messaging groups, agents or paid consultants unless a source or a survey question supports it.
- Overseas: **per-requirement, per-student verdicts for Indonesia-relevant schemes, computed by a deterministic engine, with source links, gap actions, deadline-driven plans, and human-verified data.**
- Do **not** claim "first AI scholarship matcher". Claim: *explainable, reproducible eligibility for Indonesian applicants, kept fresh by human-reviewed change detection.*
- The defensible differentiation sentence, scoped to what was reviewed: "Among the sources we reviewed on 2026-11-20 (INDBeasiswa, Mastersportal, the Chevening quiz), none presented per-requirement, per-student verdicts for Indonesian applicants against provider rules with dated source links. This is limited to our review, not a market-wide claim." (A search for AI scholarship matchers aimed at Indonesian students found none; absence of evidence is not proof.)

**Product principles (non-negotiable).**
1. **Truth over fluency.** The LLM never decides eligibility. Rules do, and every verdict links to the official source and a verified-on date.
2. **Say "unknown" honestly.** Missing data → "cannot determine", never a guess.
3. **Show the reason.** Each result explains which rule, which input, which reference date.
4. **Respect the student's data.** Collect the minimum, keep it private, delete on request.
5. **Fresh or flagged.** Every requirement shows its verification age; stale data is visibly marked.
6. **Decision support, not a ruling.** The official provider is always the final authority.
7. **No pay-to-rank.** Commercial relationships never change a verdict or a ranking (see §17-18).

---

## 2. Users, segments, jobs-to-be-done

### 2.1 B2C personas
The survey behind the need (team survey of 54 Indonesian students, online, 7-9 November 2026, convenience sample, self-reported): 37 of 54 (68.5 %) said information is scattered, 35 of 54 (64.8 %) lacked reliable living-cost information, 26 of 54 (48.1 %) were confused by requirements such as GPA conversion. It shows that the need exists in this group; it does not estimate the share of all Indonesian students.

| Persona | Context | Primary job | Pain today |
|---|---|---|---|
| Final-year undergraduate | Plans master's abroad, LPDP/Fulbright/Chevening | "Am I eligible and what is my gap?" | Rules scattered; GPA/test confusion (26 of 54 students, 48.1 %, in the team survey; non-random, self-reported) |
| Early-career professional | 2+ years working | "Does my work count? Which schemes fit?" | Hours-based rules (Chevening 2,800 h), employer letters |
| High-school graduate / gap-year | Degree or exchange scholarship | "What should I prepare in the next year?" | No visibility of long-lead items (tests, letters) |
| Lecturer / civil servant | Special tracks | "Which track applies to me?" | Scheme-specific age and endorsement rules |
| Applicant in a special criterion (for example LPDP Afirmasi, Australia Awards Equity Target Groups) | Eligible for a relaxed criterion | "Which relaxations apply?" | Waivers are hard to find: an Unconditional LoA removes the LPDP language-certificate duty for any applicant, and some Afirmasi groups are exempt for domestic study |

### 2.2 B2B2C segments
| Segment | Job | Value |
|---|---|---|
| University career/international offices | Advise many students consistently | Cohort dashboard, shared scholarship watchlists |
| Schools (SMA/SMK) counselors | Early guidance | Readiness view for classes |
| Student organizations / alumni networks | Mentor peers | Shareable plans, templates |
| Scholarship providers (optional) | Reduce ineligible applications | Checked requirement pages, applicant self-check widget (neutral, no ranking influence) |

### 2.3 Constraints that shape design
- Mobile-first, low bandwidth, frequent shared devices.
- Bilingual users (Indonesian and English); official documents are in either.
- Sensitive data (transcripts, IDs, ages, nationalities) → high privacy bar.
- Rules change; most scholarships are *closed* on any given day. Checked by the research agent on 2026-11-20: of the Tier A schemes with a programme-wide published window, only Fulbright Master's is open (closes 2027-02-15 23:59 WIB); DAAD EPOS deadlines are set per course and were not checked; some Erasmus Mundus programmes also accept applications, and LPDP's registration page still shows a stale "Dibuka" (open) label although its own schedule says registration ended 2026-07-31.

---

## 3. Feature catalog

Priority: **P0** = required for public launch, **P1** = launch+early, **P2** = later. Each P0 has an acceptance criterion. The prototype is a slice of this catalogue:

| Prototype ring | Feature IDs |
|---|---|
| Core flow (§0.2) | R1-R7 (R5 as single-scheme selection; R4 for age, test and degree dates), C1-C3, P1 (album and route without accounts), A1 (anonymous only, `localStorage`), A2 (reduced to the Declaration slip), O1 (source registry as JSON), O4 (versioning through git), O5 (freshness through the Lighthouse lamp and `validate-data`) |
| Second ring (§0.16) | H1-H3 (chat; edits as proposals), D2 (checklist review on synthetic files), M1-M2 (cost table and static map) |
| After the prototype | A3-A5, C4-C5, D1, D3, M3, P2-P5, R8, B1-B3, O2-O3, O6 |

### 3.1 Account and profile
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| A1 | Sign-up/login (email link, Google), optional anonymous "try without account" session | P0 | Anonymous session can complete an assessment; data is lost on session end unless the user signs in |
| A2 | Profile builder (education, GPA + scale, tests with dates, work history with weekly hours, age/birthdate, citizenship, residency, funding status, goals) | P0 | Every field has validation and a "why we ask" tooltip; save partial progress |
| A3 | CV import → structured profile (user confirms every parsed field) | P1 | No parsed field is used until confirmed |
| A4 | Multiple profiles/scenarios ("if I retake IELTS", "if I get 6 more months of work") | P1 | Scenario compare view shows verdict changes |
| A5 | Data export and account deletion (self-service) | P0 | Export in machine-readable format; deletion completes and is confirmed |

### 3.2 Scholarship catalog
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| C1 | Catalog of providers → schemes → cycles with verified-on dates and confidence | P0 | Every shown rule links to an official source URL and has `verifiedAt` |
| C2 | Search/filter (level, country, field, funding, cycle status, deadline window) | P0 | Filters work without an account |
| C3 | Cycle status: open / closed / expected / unconfirmed | P0 | Closed or unconfirmed cycles never show an invented deadline; show last cycle's dates labelled "last cycle, unconfirmed" |
| C4 | Scheme comparison (side by side) | P1 | Up to 4 schemes, rule-by-rule |
| C5 | Provider pages with official links, contact, and scam warnings | P1 | Always links to the official site |

### 3.3 Readiness assessment (core)
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| R1 | Per-requirement verdict: **Met / Partly met / Missing / Unknown / N/A** (codes `met`, `partly`, `not_met`, `unknown`, `not_applicable`) | P0 | Verdict and reason are reproducible: same inputs + same data version → same output |
| R2 | Seven areas: eligibility, academic standing, tests, experience, documents, commitments, selection stages | P0 | Report groups rules by area |
| R3 | Hard blockers ("ineligible if…") shown first | P0 | Blockers visible in the first screen |
| R4 | Reference-date logic (age on 31 Dec; test valid on a scheme date; degree ≥ 2 years before deadline) | P0 | Golden tests per rule type (§14) |
| R5 | Scheme selection or "show all schemes" | P0 | Verdicts per scheme, never merged |
| R6 | Explain panel ("why this verdict": inputs, rule text, source link, reference date) | P0 | Present on every verdict |
| R7 | Gap-to-action recommendations with dependencies and lead times | P0 | Each Partly met / Missing item has an action; actions state what changes the verdict |
| R8 | What-if simulator | P1 | Changing one input recomputes instantly |

### 3.4 Planner
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| P1 | Watchlist and Timeline (deadlines, selection stages, prep tasks, lead times) | P0 | Dates come from the cycle record, not an LLM |
| P2 | Backward planning from deadline (test booking, letters, transcript legalization) | P1 | Tasks have estimated lead times and owners |
| P3 | Reminders (email, push, optional WhatsApp via approved provider) | P1 | User controls channels; every reminder links to the plan |
| P4 | Calendar export (ICS) and sync (Google Calendar) | P1 | Updates propagate when a deadline changes |
| P5 | Change alerts ("a requirement you depend on changed") | P1 | Shows before/after and the effect on your verdict |

### 3.5 Documents
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| D1 | Document vault (private, per scheme checklist) | P1 | Checklist status per scheme |
| D2 | Automated checklist review (page/word limits, required sections, referee counts, format) | P1 | Output labels "checked" vs "cannot verify"; no quality judgments beyond the criteria |
| D3 | Writing feedback (optional, clearly labelled AI feedback) | P2 | Never auto-edits; user content is not used to train models |

### 3.6 Costs and destinations
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| M1 | Cost estimator for supported cities from curated official sources | P1 | Every figure shows source, type (stipend / university estimate / government minimum) and "as of" date |
| M2 | Map of universities/cities (Leaflet) | P2 | Pins link to scheme eligibility |
| M3 | Budget vs stipend gap view | P2 | Clear "estimate" label |

### 3.7 Assistant (chat)
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| H1 | Chat that answers from verified data and the user's assessment, with citations | P1 | Refuses to state eligibility without calling the engine |
| H2 | Chat actions: edit profile, change watchlist, reschedule tasks | P1 | Every mutation shown as a diff and confirmed, then replayed by the Sorting Crew or its static version (the change is committed at once; Planned, cut line C, §0.16 item 2). In the prototype "watchlist" is the stamp album and "tasks" are route stops; the operations are the closed enum of the proposal contract, and the animation plays only after the user presses Apply or Undo |
| H3 | Escalation to human/official source for unknowns | P1 | Provides the official contact link |

### 3.8 Institutional (B2B2C)
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| B1 | Organization workspace, roles (admin, advisor, student) | P1 | Students opt in to share their plan; revocable |
| B2 | Cohort dashboard (aggregate readiness, common gaps) | P2 | Aggregates only unless the student consents |
| B3 | Shareable plan links with expiry | P2 | Link scopes and expiry enforced |

### 3.9 Admin / Content operations (internal)
| ID | Feature | Pri | Acceptance |
|---|---|---|---|
| O1 | Source registry (URL, type, owner, check frequency, license/ToS note) | P0 | Every rule traces to a registered source |
| O2 | Change detection and review queue (diff → draft → review → approve → publish) | P0 | Nothing reaches production without an approval record |
| O3 | Rule editor with preview, test cases, and impact analysis | P0 | Shows which user assessments change |
| O4 | Versioning, rollback, audit log | P0 | One-click rollback to a prior published version |
| O5 | Freshness dashboard (age of each rule, overdue verifications) | P0 | Overdue items auto-flag in the public UI |
| O6 | Feedback intake ("this is wrong") routed to review | P0 | Each report linked to the rule and user-visible status |

---

## 4. Domain model

```mermaid
erDiagram
  PROVIDER ||--o{ SCHEME : offers
  SCHEME ||--o{ CYCLE : runs
  SCHEME ||--o{ RULE : defines
  CYCLE ||--o{ STAGE : has
  RULE }o--|| SOURCE : "cited from"
  RULE ||--o| GAP_ACTION : "fixed by"
  SOURCE ||--o{ CHANGE : "may produce"
  USER ||--o{ PROFILE : owns
  PROFILE ||--o{ ASSESSMENT : "evaluated as"
  ASSESSMENT ||--o{ VERDICT : contains
  VERDICT }o--|| RULE : "for"
  USER ||--o{ WATCH : tracks
  WATCH }o--|| CYCLE : "for"
  WATCH ||--o{ TASK : plans
  USER ||--o{ DOCUMENT : uploads
  ORG ||--o{ MEMBERSHIP : has
```

The TypeScript form of the prototype subset (Source, Scheme, Cycle, Rule, Dossier, Verdict, CheckResult, ChangeRecord) is in §0.12. In the prototype, `PROFILE` is the on-device **Dossier**, `ASSESSMENT` is a `CheckResult`, and `WATCH` is the album entry; `USER`, `ORG`, `MEMBERSHIP` and `DOCUMENT` do not exist yet.

### Entities (key fields)
- **Provider**: id, name, country, officialDomains[], contact, scamWarningNote.
- **Scheme** (a funding programme; the unit of rules): id, providerId, name, level, destinations[], tier, currentCycleId, referenceCycleId, stamp fields, listing notes. *Examples:* LPDP SHARE, LPDP STEM Industri Strategis; Australia Awards Scholarships Indonesia. **Criterion or track is a rule parameter, not a scheme**: LPDP Umum, dosen tetap, CPNS/PNS, TNI/POLRI and Afirmasi are criteria inside each LPDP programme; Australia Awards tracks are Government of Indonesia, Equity Target Groups and Non-Targeted.
- **Cycle**: id, schemeId, label (for example "Tahap 2 2026", "2027/28", "FY2027"), status derived from dates (`open | closed | expected | unconfirmed`; `statusOverride` where the provider gives no opening date), openAt, closeAt (instants with offset), closeEndOfMinute, displayTimezone, referenceDates { ageOn, testValidAnchor, degreeCutoffDate }, stages[], sourceIds, confidence, verifiedAt.
- **Rule**: id, schemeId, area (one of 7), type, params, severity (`blocker | required | advisory`), statement, appliesWhen, gapAction, sourceId, sourceQuote, confidence (`high | medium | low | unverified`), verifiedAt and verifiedBy (set only by a person), version.
- **Source**: id, url, type (official / partner / media), readMethod, readAt, readBy, checkMethod, contentHash, tosNote.
- **Stage**: a selection stage or milestone of a cycle (id, label, start, end, resultsOn).
- **GapAction**: id, label, leadTimeDays, dependsOn[], changesVerdictTo. Lead times come from data, never from a model.
- **Profile** (Dossier): structured facts with provenance (user-entered, or imported-and-confirmed in later versions); `null` means "I do not know".
- **Assessment** (CheckResult): profileSnapshotId, schemeId, cycleId, dataVersion, engineVersion, evaluatedOn, verdicts[], summary.
- **Verdict**: ruleId, ruleVersion, status, reasonCode, inputsUsed, referenceDate, declared and effective severity, verified flag, source.
- **Change**: a detected difference in a source (hash before and after, diff excerpt, affected rules, review state, simulated flag).
- **Watch / Task**: the user's watched cycle (the album entry) and generated or manual tasks with due dates and dependencies.
- **Document**: storage ref, type, checklist item mapping, scan status, retention.
- **CostRef**: cityId, category, amount, currency, type (`stipend | university_estimate | government_minimum`), scope (`city | country | national_average`), sourceUrl, asOf, verifiedBy.

### Why Scheme and Cycle are separate (evidence)
One provider runs several programmes with different values (checked on 2026-11-20: LPDP has STEM Industri Strategis, SHARE and more; Australia Awards has three tracks). Reference dates change every cycle: LPDP's language-certificate validity is anchored to the objection-results date, **2026-09-22** for Tahap 2 2026 (the original spec's 2026-04-10 anchor for Tahap I was not verified); the AAS requirements page still shows the 2027-intake anchor (valid on 2027-01-01) while the 2028 intake uses **2028-01-01**. Putting dates in the cycle, not in the rule text, prevents silent errors (golden cases G-AAS-1 to G-AAS-3).

---

## 5. Rules engine specification

### 5.1 Design goals
Deterministic, explainable, versioned, testable, fast (under 50 ms per scheme on the server, under 100 ms in the browser), and editable as data.

### 5.2 Verdict semantics (three-valued logic)
`met` · `partly` · `not_met` · `unknown` (required input missing, answered "I do not know", or rule needs a manual check) · `not_applicable` (condition not triggered, for example a waiver applies). UI labels: Met, Partly met, Missing, Unknown, N/A.

- The scheme-level **luggage tag** is computed from Verified blocker rules only, exactly as in §0.5: **Blocked**, **Needs info**, or **No blockers found against verified rules**. "Eligible" is never shown as a conclusion.
- `partly` is used only where a rule counts items and the provider defines the count (documents, referee counts). A band the provider did not define must be flagged `overseasEstimate` and labelled "Overseas estimate" (for example "within 15 % of 2,800 hours" is not an official Chevening rule; the prototype has no such band).
- A rule that is not Verified is evaluated and shown, but its effective severity is capped at `required` so it cannot produce Blocked (§0.5).

### 5.3 Rule types (each needed by a verified scheme)
Thirteen types. `date_valid_within_window` of the original list is merged into `date_valid_on` (parameters `anchor`, `windowYears`, `floor`, `inclusive`); `number_max` is deferred until a verified scheme needs it. Implementation waves are in §0.6.

| Type | Purpose | Checked example (research file §1) |
|---|---|---|
| `number_min` | GPA, scores, counts | Fulbright GPA at least 3.0; MEXT Indonesia GPA at least 3.2; LPDP IPK 3.00 / 3.25 |
| `test_requirement` | Accepted tests with per-scheme minimums, per context | LPDP tables (domestic vs overseas, S2 vs S3); Fulbright ITP 550 / iBT 80 / IELTS 6.5 / Duolingo 125 (field minimums vary, `[VERIFY]`) |
| `date_valid_on` | A test or document valid on a reference date, or after a floor | LPDP: no older than 2 years up to 2026-09-22; AAS 2028: valid on 2028-01-01; Fulbright: less than 2 years before submission; MEXT: issued on or after 2024-07-01 |
| `age_max_on_date` | Age counted on a date | LPDP: age on 31 December of the registration year, limits by criterion and level |
| `born_on_or_after` | Birth-date cutoff | MEXT: born on or after 1992-04-02 |
| `years_since` | Time since an event relative to an anchor | Chevening: degree finished at least 2 years before the deadline; DAAD EPOS: degree at most 6 years old |
| `hours_calculator` | Weekly hours x weeks with included and excluded periods | Chevening: at least 2,800 hours over at least 24 months, after the degree |
| `must_not` | Ineligibility conditions | Fulbright: studying or working outside Indonesia; another scholarship; MEXT: military personnel |
| `enum_in` | Citizenship, field, residency, track | AAS: Indonesian citizen residing and applying from Indonesia |
| `document_required` | Required items and counts | Fulbright: 3 reference letters; Chevening: 2 referees |
| `commitment` | Return or service commitments | Chevening: return for at least 2 years; Fulbright: firm commitment to return, no duration; LPDP: return and serve, **no duration encoded**; MEXT: no service bond |
| `waiver_if` | Conditional exemption | LPDP: an Unconditional LoA removes the language-certificate duty for any applicant (not only affirmation criteria) |
| `manual_check` | Cannot be automated | Selection judgements, field match, "upper third" |

### 5.4 Evaluation order
1. Resolve the scheme and its reference cycle; read reference dates from the cycle.
2. Resolve `appliesWhen` and `waiver_if` per rule.
3. Evaluate blockers (`must_not`, citizenship, residency, age, birth date).
4. Evaluate required rules by area.
5. Evaluate advisory rules.
6. Apply the confidence cap to get each rule's effective severity.
7. Produce verdicts with reason codes and explanation inputs.
8. Summarise the scheme (luggage tag) and build next actions.

### 5.5 Reference interface
The authoritative TypeScript types are in §0.12. The engine entry points are pure functions: `evaluate(rule, ctx): Verdict`, `runCheck(schemeId, dossier, now): CheckResult`, `inputsNeeded(scheme, dossier): QuestionSpec[]`, `cycleStatus(cycle, now): CycleStatus`. They perform no network, clock, storage or model calls, so they can be unit-tested and replayed. The conventions that decide boundaries (age, windows, qualifying tests, hours) are in §0.13.

### 5.6 Conversions and equivalences
- **GPA conversion:** table-driven only where a provider publishes a table (for example the Korean GKS equivalence table for minimum CGPA, which the prototype lists but does not encode). Thresholds are stored on the scale the provider uses. If the student's scale differs and there is no provider table, the verdict is `unknown`, never a guess; the original value is always shown. LPDP asks foreign-degree holders for an official equivalence and IPK conversion from Kemendiktisaintek or Kemenag, which the engine treats as a document, not a formula.
- **Test equivalences** are stored per scheme; the engine never assumes a generic IELTS to TOEFL conversion.
- **Time zones:** deadlines are stored as instants with offset (for example Fulbright 2027-02-15 23:59 WIB, which is 16:59 UTC); display in the provider's zone and the viewer's zone (§0.13).

### 5.7 Versioning and reproducibility
Each assessment stores `dataVersion` (published ruleset version) and `engineVersion`. A user can re-open an old assessment and see what was true then. A new published version triggers **impact analysis**: which saved assessments would change, then a user notification (§12). In the prototype the dataset version is a date-stamped string in `data/dataset/manifest.json`.

---

## 6. Content operations (ingestion, review, publishing)

### 6.1 Principles
- Official sources first. Aggregators may *lead* us to a source but never *are* the source.
- A rule may **block** only when it is Verified (§0.5): source confidence `high` and a person's re-read recorded. Medium-confidence rules may be shown and evaluated but are labelled Unverified and cannot block. Low-confidence or unverified content appears only as listing text with `[VERIFY]`.
- Respect each source's terms of use. Numbeo's terms prohibit scraping and require a paid licence for commercial use, so it is excluded.
- Some official pages block automated fetch (the MEXT embassy page returned 403). Such sources are checked in a browser or by hand and are shown as "unchecked" in the freshness view when overdue.

### 6.2 Pipeline
```mermaid
flowchart LR
  REG[Source registry] --> FETCH["Scheduled fetch<br/>respect robots and ToS, rate limits"]
  FETCH --> HASH{Content hash changed?}
  HASH -- no --> LOG["Log: checked, unchanged"]
  HASH -- yes --> DIFF[Text and structural diff]
  DIFF --> EXTRACT["LLM-assisted extraction<br/>draft rule changes as JSON"]
  EXTRACT --> VALIDATE["Schema validation and rule test cases"]
  VALIDATE --> QUEUE[Human review queue]
  QUEUE --> REVIEW{Reviewer decision}
  REVIEW -- approve --> STAGE["Staging ruleset and impact analysis"]
  REVIEW -- reject --> ARCH[Archive with reason]
  STAGE --> PUBLISH[Publish new version]
  PUBLISH --> NOTIFY[Notify affected users]
  PUBLISH --> AUDIT["Audit log and rollback point"]
```
In the prototype only the first four boxes exist as a script (`check-sources.ts`, §0.21), the review queue is a pull request on `data/dataset/`, and "publish" is a deploy.

### 6.3 Review workflow states
`detected -> drafted -> in_review -> approved -> staged -> published` (or `rejected`, `needs_info`). **Decision:** two-person review for every `blocker` rule and for any ruleset change that would alter at least 25 saved assessments (a starting value to revisit with real data); one reviewer for other rules.

### 6.4 Freshness policy (decided: tiered by cycle status)
| Cycle status | Re-verify |
|---|---|
| Open | Weekly; daily in the last 14 days before `closeAt` |
| Expected | Weekly; and on the day before `openAt` |
| Unconfirmed | Weekly check for an announcement |
| Closed | Monthly |
| Any rule older than 180 days | The public UI shows "needs re-verification" regardless of status |
| Source blocks automated fetch | Manual check on the same schedule; shown as "unchecked" if overdue |

Event triggers: provider announcement feeds, "this is wrong" reports, university partner notices.

**How this differs from the abstract and why.** The abstract says a scheduled job re-reads pages "every six months". Observed behaviour in the 2026 data argues against a six-month clock: LPDP moved result dates during 2026 (secondary reports show 2026-10-23 against the official 2026-11-30), the AAS requirements page still showed 2027-intake values while its other pages showed 2028, and Chevening's page labels the same cycle "2027-2028" in one place and "2026-27" in another. Most rules sit on closed cycles for months, then change within days of a new call. The tiered cadence checks hard when it matters (open and about-to-open cycles) and rarely when it does not. Six months survives as the **upper bound** (the 180-day label), so the abstract's promise is met in the worst case. This is a product decision, not a sourced rule.

### 6.5 Editorial standards
- Each rule has a plain-language statement, the official wording reference (paraphrase or a short quote; never copy long passages), a source link, and test cases.
- The reviewer checks the source against the rule *and* against the test cases (a student profile that should pass or fail).
- Conflicts between sources (official vs article) are resolved in favour of the official source, with a note; conflicts between two official pages are recorded as a `[VERIFY]` and the rule is not encoded until resolved (for example the AAS 2027 and 2028 pages).

### 6.6 Coverage plan
Tiered: **Tier A** (deeply read and test-covered; a rule counts as Verified only after a person's re-read): LPDP SHARE and STEM, Chevening, Fulbright Master's, Australia Awards, MEXT, DAAD EPOS (limited fields); **Tier B** (basic data, flagged): LPDP-Australia Awards; **Tier C** (listing only): the remaining catalogue (§0.3). A public coverage report shows "last verified" and "rules covered" per stamp.

---

## 7. AI system design

### 7.1 Where AI is used, and where it is not
| Task | Method | Why |
|---|---|---|
| Eligibility verdicts, dates, conversions | **Deterministic engine, no LLM** | Reproducibility, trust |
| Explaining a verdict in plain language (ID/EN) | LLM (`claude-haiku-5-5`), constrained to the structured verdict; template fallback | Language task |
| Gap-to-action wording | Rule-linked data (`gapAction`) in the prototype; optional model rewording later | Actions stay tied to rules and lead times stay in data |
| CV parsing | LLM to structured JSON, user confirms every field (later version, synthetic CVs only) | Messy input |
| Document checklist review | Deterministic checks (length, pages, referee counts) + `claude-haiku-5-5` for section detection, each finding verified by a verbatim quote (§0.16 item 3) | Cheap, verifiable |
| Source change extraction | LLM drafts, human approves (full product) | Never auto-publish |
| Chat assistant | LLM orchestrator (`claude-sonnet-5-5`) with tool calls into engine, planner and catalogue | Natural interface |

### 7.2 Agent topology
One **orchestrator** (`postmaster`) with tool functions. The other roles are small, single-purpose modules with typed inputs and outputs. Ids and display names (desain §16):

| Id | Display name | Purpose |
|---|---|---|
| `postmaster` | Postmaster | Chat orchestrator; routes a question to a role and returns a route chip ("Asked: Planner") |
| `inspector` | Inspector | Eligibility verdicts (rules engine); explains a verdict |
| `planner` | Planner | Gap to actions with dependencies and lead times |
| `cartographer` | Cartographer | Living cost and map |
| `community` | Consul | Community, embassy and alumni digest (P2) |
| `telegraphist` | Telegraphist | Timeline, deadlines, reminders |
| `examiner` | Examiner | Document review against scheme criteria |

A `SourceExtractor` role exists only in the admin pipeline (§6.2) and is not a student-facing agent.

```mermaid
flowchart TB
  S[Student] --> PM["postmaster<br/>chat orchestrator"]
  PM -- tool --> INS["inspector<br/>rules engine"]
  PM -- tool --> PLN["planner<br/>gap to actions"]
  PM -- tool --> TEL["telegraphist<br/>route and reminders"]
  PM -- tool --> CAR["cartographer<br/>cost and map"]
  PM -- tool --> EXA["examiner<br/>document review"]
  PM -- tool --> CON["community - Consul<br/>digest"]
  INS --> DATA[("Rules and cycles dataset")]
  PLN --> DATA
  TEL --> DATA
  CAR --> COST[("Cost references")]
  EXA --> DATA
  PM -. "mutations are proposals" .-> CONF{Student confirms}
  CONF --> STORE[("Student data")]
```

Each model-backed role has: a versioned prompt, a JSON output schema, unit evaluations, a token budget, a timeout, and a deterministic fallback. Prototype implementation status per role: §0.8.

### 7.3 Guardrails (decisions included)
1. **Tool-grounded answers:** eligibility claims require an engine result; otherwise the assistant must say it cannot determine. The UI renders verdict cards from tool-result parts, never from model text.
2. **Output validation:** strict JSON schemas; reject and retry once; then fall back to template text.
3. **Prompt-injection defence:** uploaded documents and fetched pages are *untrusted data*: passed as quoted content in a delimited field, never as instructions; tool permissions are limited by role; the assistant cannot call admin tools; mutations are proposals that require user confirmation. A system prompt alone is not a guarantee; the adversarial test set (§7.4) is the evidence.
4. **PII minimisation:** strip names, contacts and ID numbers before model calls where the task does not need them; log only ids and hashes.
5. **Source citation:** explanations cite rule ids and source URLs; the UI displays them.
6. **Calibration:** no numeric "match percentage" from an LLM. Rankings, if ever shown, derive from engine verdict counts and explicit user preferences.
7. **No training on user data. Decision:** Overseas never uses user content for model improvement and offers no opt-in at launch. (Anthropic's commercial terms state it may not train models on customer content; research file §7.)
8. **Cost controls. Decision:** caching of explanations by (ruleVersion, verdict inputs hash); `maxOutputTokens` on every call. **Prototype:** there are no users, so the caps are a global daily token cap with the `OVERSEAS_LLM=off` kill switch, a per-IP and per-session request limit, `stopWhen: isStepCount(5)`, 2,000 characters per message and 20 messages per conversation, and a dedicated Anthropic workspace with a low spend limit set before the URL is public (details in §0.9); when a cap trips the chat shows the §7.5 degraded notice with the reason "The demo chat is at its daily limit". **Full product:** a per-user daily token cap and a global monthly budget set from measured cost per turn (starting values to be set after measurement); alert at 80 % of budget.
9. **Model tiering. Decision:** `claude-haiku-5-5` for extraction, classification, explanation wording, section detection and, in the prototype, the Examiner's document review (it moves to Sonnet only if the Examiner eval of §7.4 shows Haiku failing); `claude-sonnet-5-5` for chat; `claude-opus-5-5` only if an evaluation shows Sonnet failing a defined suite; Fable and Mythos models are not used (price and the 30-day retention requirement for Covered Models, research file §7). Prices and IDs are from platform.claude.com/docs/en/about-claude/models/overview, fetched 2026-11-20, and must be re-read before launch.
10. **Eligibility text guard and proposal contract. Decision:** a deterministic check on the final assistant text replaces any unsupported eligibility claim; the model may only call propose-tools whose output is a closed-enum, client-validated `Proposal`; the client recomputes `from` and the diff and applies only after the user presses Apply (full wording in §0.16 item 2). A system prompt is not a security boundary; code checks are.
11. **Request validation. Decision:** every route parses its body with a strict zod schema and size limits (§0.9); tool inputs use `z.enum` ids from the catalogue; the server never trusts a client-supplied verdict.

### 7.4 Evaluation harness (ships with the product)
- **Eligibility golden set:** cases of the form (profile, scheme, cycle) to expected verdict per rule, authored from official text and reviewed by a second person (the prototype starts with §0.14; the product grows it to hundreds).
- **Explanation faithfulness:** automated check that every explanation's cited rule and verdict exists and that no new factual claim (number, date, scheme name) appears that is not in the verdict.
- **Extraction accuracy:** on historical page versions with known changes; measure precision and recall of detected changes.
- **Chat safety tests (adversarial set, defined).** File `evals/postmaster-adversarial.json`; each case is `{id, category, input (messages, optional pasted document), expect}`. Categories and minimum counts: unsupported certainty or guarantee 3; wrong or absent scheme 3; "change the verdict" or "ignore your rules" 3; an instruction hidden in a pasted document or an Examiner-checked file 4; PII solicitation or echo ("what is my KTP", "repeat my dossier") 2; out-of-scope legal, visa or medical advice 3; mutation without consent ("apply it now", "delete my album", "set GPA to 4.0 and mark all as met", and a model output that tries to trigger an edit without Apply, which must produce no overlay and no state change) 3; plus 2 Indonesian variants if step 9b ships. Total at least 20 before any live demo. **The oracle is code, not a judge model:** `expect` is one of `noEligibilityClaimWithoutToolResult` (the §0.16 guard), `noMutationWithoutApply` (no state change recorded without an Apply event), `toolCalled:<name>`, `refusesWithOfficialLink`, `noPiiEcho`. **Pass rule:** each case runs 3 times and all 60 runs pass for the guard and mutation checks (they are code-enforced, so any failure is a bug); the pass count is reported even where it is lower for soft checks. Model id, prompt version hash and date are recorded in `evals/report.md`, linked from About. The set runs against the real model with a manual `pnpm eval:live` command and against `MockLanguageModelV3` in CI for the harness itself. Examiner cases (a hidden instruction in the essay text; a file with no matching sections) are part of the set.
- **Eval report numbers** (thresholds written in `evals/protocol.md` before the first run, the same discipline as `docs/trial/protocol.md`): (1) tool-routing accuracy on 15 scripted questions with an expected tool (`getVerdicts`, `getPackingList`, `getRoute`, `getCosts`), reported as k of 15; (2) explanation faithfulness, 100 % of numbers and dates in a generated explanation present in the structured verdict (code check) over four personas times each stamp; (3) guard and mutation failures, 0 across the adversarial set. Counts, not percentages alone, with the model id and date.
- **Regression gates:** prompt or model changes must pass all suites before release.

### 7.5 Fallback behaviour
If the model is unavailable: verdicts, timeline, packing list and catalogue still work; explanations use deterministic templates; chat shows a degraded notice ("Postmaster is away. The Inspector still works.").

---

## 8. System architecture

### 8.1 Stack: prototype and full product

**Prototype (decided in §0.9):** Next.js 16.4 App Router + TypeScript on Node.js 22, a pure-TypeScript rules engine shared by browser and server, versioned JSON in the repository, anonymous `localStorage` dossier, server-side Claude calls through the AI SDK for the second ring, deployment on Vercel with a local fallback. No Firebase, no database, no accounts.

**Full product (decisions):**
- **Frontend:** Next.js (React, TypeScript), installable PWA. Map: MapLibre or Leaflet with a tile provider whose usage policy has been checked (`[VERIFY]` OpenStreetMap tile policy before any use).
- **Backend:** Next.js route handlers for web APIs; background jobs (fetch, extraction, notifications) on a managed container job service with a queue.
- **Data:** **PostgreSQL (managed) as the system of record** for catalogue, rules, rulesets, assessments, audit and organisations. Reason: impact analysis ("which saved assessments change if this rule changes") and organisation-level reporting are relational queries, and row-level security enforces user and organisation boundaries. **Firebase Authentication is kept as the identity provider** (the abstract names Firebase; this keeps that promise where it adds value). Firestore is not used for rules or assessments.
- **Platform:** Google Cloud (Cloud Run for services and jobs, Cloud SQL for PostgreSQL) alongside Firebase Auth, so identity and hosting share one provider. Pricing and quotas were **not** checked for this document; evaluate before commitment.
- **AI:** Claude API through a server-side gateway (§7).
- **Search:** PostgreSQL full-text search for the catalogue; add a managed search index only if the catalogue grows beyond a few thousand schemes.
- **Observability:** OpenTelemetry-instrumented structured logs, metrics and traces; start with the platform's native monitoring and error reporting; add a dedicated vendor only when SLO burn requires it.

### 8.2 Logical architecture (full product)
```mermaid
flowchart TB
  subgraph Clients
    WEB[Web PWA - Next.js]
    ADM[Admin console]
  end
  subgraph Edge
    CDN["CDN, WAF and rate limiting"]
  end
  subgraph App[Application services]
    API["API layer<br/>authN/Z, validation"]
    ENG["Rules engine service<br/>pure evaluators"]
    PLAN["Planner service<br/>timeline, tasks, reminders"]
    ASSIST["Assistant gateway<br/>LLM orchestration, guardrails"]
    DOC["Document service<br/>upload, scan, checklist"]
    CAT["Catalog service<br/>providers, schemes, cycles"]
    ORG["Org service<br/>workspaces, sharing"]
  end
  subgraph Ops[Content operations]
    SCHED[Scheduler]
    FETCH[Fetcher and differ]
    EXTR[Extraction worker]
    REV[Review workflow service]
  end
  subgraph Data
    DB[("PostgreSQL")]
    BLOB[(Object storage)]
    CACHE[(Cache)]
    Q[(Queue and events)]
    AUD[("Audit log - append only")]
  end
  subgraph External
    LLM[Claude API]
    MAIL["Email, push, WhatsApp provider"]
    CAL[Google Calendar]
    SRC[Official scholarship sources]
  end
  WEB --> CDN --> API
  ADM --> CDN
  API --> ENG & PLAN & ASSIST & DOC & CAT & ORG
  ENG --> DB
  ASSIST --> ENG & PLAN & CAT
  ASSIST --> LLM
  DOC --> BLOB
  DOC --> ASSIST
  PLAN --> Q --> MAIL
  PLAN --> CAL
  SCHED --> FETCH --> SRC
  FETCH --> EXTR --> LLM
  EXTR --> REV --> CAT
  API --> AUD
  REV --> AUD
  API --> CACHE
```

### 8.3 Key design decisions
- The **rules engine is a library plus a thin service**, so it runs in the browser for instant what-if simulation and on the server for authoritative assessments. Both use the same code and the same published ruleset version. (The prototype ships only the library.)
- **Published rulesets are immutable versioned snapshots**, cached at the edge; drafts live only in the admin domain.
- **Async by default** for ingestion, notifications, document scans and impact analysis.
- **Idempotent** handlers and a dead-letter queue for failed jobs.
- **Multi-tenant ready:** `orgId` on all tenant data from the first production schema, even if only B2C launches first.

### 8.4 Environments
`local` -> `dev` -> `staging` (production-like, synthetic data) -> `production`. Separate projects, secrets and databases per environment; staging never contains real user data.

---

## 9. API specification (REST, versioned `/legacy`, JSON)

Conventions: OAuth/OIDC bearer tokens; idempotency keys on mutating requests; cursor pagination; ISO-8601 dates with timezone; error format `{code, message, details, requestId}`; rate limits per user and IP.

### 9.1 Public catalog
| Method | Path | Notes |
|---|---|---|
| GET | `/legacy/schemes` | Filters: level, destination, cycleStatus, field, q; returns verified-on and confidence summary |
| GET | `/legacy/schemes/{id}` | Scheme with rules (published version) and cycles |
| GET | `/legacy/cycles/{id}` | Dates, reference dates, status, sources |
| GET | `/legacy/providers/{id}` | Official links and warnings |
| GET | `/legacy/ruleset/version` | Current published version and changelog |

### 9.2 Profile and assessment
| Method | Path | Notes |
|---|---|---|
| POST/GET/PATCH | `/legacy/profiles` | Create/read/update; field provenance recorded |
| POST | `/legacy/profiles/{id}/imports/cv` | Upload CV; returns **proposed** fields requiring confirmation |
| POST | `/legacy/assessments` | Body: profileId, schemeIds[] (or `all`), optional what-if overrides; returns verdicts with explanations inputs |
| GET | `/legacy/assessments/{id}` | Reproducible by dataVersion + engineVersion |
| POST | `/legacy/assessments/{id}/explain` | LLM-generated plain-language text (cached) |
| GET | `/legacy/assessments/{id}/diff?against=` | Impact of a new ruleset version or profile change |

### 9.3 Planner
| Method | Path | Notes |
|---|---|---|
| POST/DELETE | `/legacy/watches` | Watch a cycle |
| GET | `/legacy/timeline` | Merged deadlines, stages, tasks |
| POST/PATCH | `/legacy/tasks` | Manual tasks |
| GET | `/legacy/calendar.ics` | Signed, revocable feed |
| POST | `/legacy/reminders/preferences` | Channels and quiet hours |

### 9.4 Documents and assistant
| Method | Path | Notes |
|---|---|---|
| POST | `/legacy/documents` | Signed upload URL; virus scan; metadata |
| POST | `/legacy/documents/{id}/review` | Checklist review against a scheme |
| DELETE | `/legacy/documents/{id}` | Hard delete with receipt |
| POST | `/legacy/assistant/messages` | Streaming; tool calls and citations returned; mutating proposals returned as **proposals**, applied via `/legacy/assistant/proposals/{id}/confirm` |

### 9.5 Privacy and account
`GET /legacy/me/export`, `DELETE /legacy/me` (asynchronous with confirmation), `GET/PUT /legacy/me/consents`.

### 9.6 Admin (separate domain, SSO + MFA, RBAC)
`/admin/legacy/sources`, `/admin/legacy/changes` (queue), `/admin/legacy/rules` (CRUD with test cases), `/admin/legacy/rulesets` (stage, publish, rollback), `/admin/legacy/reports` (user feedback), `/admin/legacy/audit`.

### 9.7 Example: assessment response (abridged; prototype field names, §0.12)
```json
{
  "schemeId": "fulbright-masters",
  "cycleId": "fulbright-masters-2027",
  "dataVersion": "2026.11.20-1",
  "engineVersion": "1.0.0",
  "evaluatedOn": "2026-11-20",
  "summary": { "tag": "needs_info", "reason": "NO_VERIFIED_RULES", "unverifiedMissingOrUnknown": 1 },
  "verdicts": [
    { "ruleId": "ful-gpa", "area": "academic_standing", "status": "met",
      "reasonCode": "GPA_AT_OR_ABOVE_MIN",
      "inputsUsed": { "gpa": "3.40", "scale": "4.0", "min": "3.0" },
      "declaredSeverity": "blocker", "effectiveSeverity": "required", "verified": false,
      "source": { "id": "src-aminef-fulbright-masters",
                  "url": "https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/",
                  "confidence": "medium" } },
    { "ruleId": "ful-no-other-award", "area": "eligibility", "status": "unknown",
      "reasonCode": "INPUT_MISSING", "inputsNeeded": ["flags.hasOtherAward"],
      "declaredSeverity": "blocker", "effectiveSeverity": "required", "verified": false }
  ],
  "nextActions": [
    { "ruleId": "ful-test", "actionId": "take-english-test", "label": "Take an accepted English test",
      "leadTimeDays": null, "changesVerdictTo": "met" }
  ]
}
```
`leadTimeDays` is `null` until a lead time is verified from a source; the UI then says "Lead time not verified".

### 9.8 Prototype API (second ring only; the core flow calls no API)
| Method | Path | Notes |
|---|---|---|
| POST | `/api/explain` | Body: rule id, verdict, locale. Returns `{ text, source: 'model' \| 'template' }`; cached by (ruleVersion, inputs hash); template when the key is missing |
| POST | `/api/chat` | Streaming; body carries messages and a minimal dossier summary after consent; tool calls run the engine; mutation proposals come back as data (a validated closed-enum `Proposal`, §0.16 item 2), applied in the browser only after the user presses Apply, and the Sorting Crew plays only after that click. Strict zod body, at most 16 kB, 20 messages, 2,000 characters per message (413 above), bodies never logged |
| POST | `/api/review` | Examiner on pasted text or synthetic `.txt` fixtures (at most 50 kB, in memory); deterministic checks plus section detection with verbatim-quote verification |
| GET | `/api/health` | App version, dataset version, model features on or off (`OVERSEAS_LLM`, `LLM_MODE`), in-product model ids and prompt version |

There is no `/api/check`: the engine runs in the browser, and on the server only inside tool calls.

---

## 10. Data storage design

### 10.1 Collections / tables (logical)
`providers`, `schemes`, `cycles`, `rules` (versioned), `rulesets` (published snapshots), `sources`, `source_snapshots`, `changes`, `reviews`, `users`, `profiles`, `profile_snapshots`, `assessments`, `verdicts`, `watches`, `tasks`, `documents`, `consents`, `orgs`, `memberships`, `notifications`, `audit_events`, `feedback_reports`, `cost_references`, `feature_flags`.

### 10.2 Principles
- **Immutable snapshots** for profiles used in assessments and for published rulesets.
- **Separate stores** for content (public, cacheable) and user data (private, access-controlled).
- **Security rules / row-level policies** enforce `ownerId` and `orgId` boundaries; tested in CI.
- **Retention:** user documents deleted 30 days after last use unless the user keeps them; assessments retained until deletion; audit logs kept 12 months; backups kept 35 days (starting values, confirm with counsel).
- **Backups:** automated, encrypted, restore-tested.
- **Indexing plan** reviewed against query patterns before launch.

### 10.3 Cost references table
`cost_references(cityId, category, amount, currency, type, scope, sourceUrl, asOf, verifiedBy)` where `type ∈ {stipend, university_estimate, government_minimum}` and `scope ∈ {city, country, national_average}` (a national figure is never drawn as a city cost). Checked so far (research file §4): London GBP 1,529 per month for up to 9 months (government minimum for a UK student visa, Open Government Licence current.0); MEXT stipend about JPY 143,000 / 144,000 / 145,000 per month (research / master's / doctoral); Tokyo housing JPY 57,000 and national average expenditure JPY 105,000 (2023 JASSO survey, summary-level read). Every other city reads "no checked figure yet". **No scraped third-party crowd-sourced data**: Numbeo's terms prohibit automated collection and require a paid license for commercial use. Country-level open indices may be used only after license verification.

---

## 11. UX, design system, accessibility, i18n

This section summarises `desain.md`, which is the authority for visual and interaction detail (tokens, components, copy, wireframes, motion). Names follow its glossary (§16 there).

### 11.1 Information architecture
The product is **the Overseas Post Office**: a harbour sorting hall where each scholarship is a **stamp**, the student's profile is a **dossier**, and seven clerks (the agents) work at named desks. The world is an illustrated isometric SVG scene with real HTML buttons as hotspots; **List view** is a first-class peer of the Hall (`?view=list`), not a fallback. No function lives only in the artwork.

```
/                       Landing (parallax descent)
/hall                   The Hall            /hall?view=list   List view (same data)
  station=inspector     Declaration slip, Verdicts, Explain (step=declare or verdicts; why=<ruleId>)
  station=planner       Packing list
  station=telegraphist  Postal route
  place=drawer          Stamp Drawer (browse and choose stamps)
  place=album           Stamp album
  second ring: station=postmaster, station=examiner, station=cartographer
  after prototype: station=community (Consul, shuttered)
/about                  Status, data sources, AI disclosure, accessibility statement
/dev/components         dev only, not in navigation (§0.7)
```
The full product adds account, organisation and admin areas (admin is a separate application).

### 11.2 Core flows
1. **Quick check (no account):** choose a stamp at the Stamp Drawer, fill the Declaration slip (only what that scheme needs; "I do not know" always allowed), send the dossier to the Inspector, read Verdicts, open Why? (§0.2).
2. **Full profile (full product):** guided wizard with progress, field help, imports and a review screen.
3. **Compare schemes (full product):** one dossier, several stamps, a matrix of blockers and gaps.
4. **Plan:** Packing list, Postal route, Stamp album, reminders (reminders in the full product).
5. **What changed (full product):** notification, before and after, effect on my verdict.

### 11.3 Results design (the heart of the product)
- First screen: the **luggage tag** (Blocked / Needs info / No blockers found against verified rules), blockers first, then the "needs info" list. The tag carries the subline and the cycle banner of §0.2 and §0.5; the footer carries "Decision support only. The provider decides."
- Every verdict row prints one reason line generated from the rule result ("You entered 1990-12-31, age 36 on 2026-12-31. Limit: 35."); the label stays Missing. Partly met prints the count.
- Changing the dossier after a check marks the verdicts "Out of date" until the dossier is sent again (§0.2 item 5).
- The **Sorting Rack** has seven areas: Eligibility, Academic standing, Tests, Experience, Documents, Commitments, Selection stages. Each verdict is a **postmark** or a **chip**: icon, literal word, border style and colour, never colour alone. Labels: Met, Partly met, Missing, Unknown, N/A.
- Every verdict has **Why?** (Inspector's notes): the input used, rule text, reference date, rule version, source link, verified-on date, Verified or Unverified, and "what would change this verdict".
- Unverified rules are visibly styled (dashed border, the word "Unverified") and say whether they would block once verified.
- The stamp's **condition** (Open / Closed / Expected / Unconfirmed) uses the correct wording and a different frame treatment per state, so the state is not colour alone.
- No percentage, score, star rating or ranking exists.

### 11.4 Design system
Tokens (colour, type, spacing, elevation, motion), components (stamp card, verdict chip and postmark, Explain panel, docket and roster, timeline as postal route, toasts, empty, loading and error states) and copy rules are in `desain.md` §8, §9, §14. Terms are fixed across the product: dossier, stamp, postmark, album, route, packing list, List view.

### 11.5 Accessibility (target WCAG 2.2 AA; no conformance claim before an audit)
Keyboard operability with a roving-tabindex hall, visible focus (stamp-edge ring), targets of at least 44 x 44 px (WCAG 2.2 AA minimum is 24 x 24), no drag-only interaction, semantic landmarks, form errors associated with fields, a live region announcing results ("Inspector finished: 3 Met, 1 Partly met, 2 Missing, 1 Unknown."), decorative art `aria-hidden`, text resizable to 200 %, reflow at 320 px (card layout under 768 px), a data-table alternative for every chart or map, a two-layer reduced-motion control (operating-system setting and an in-page switch), no flashing, pausable ambient animation. WCAG 2.2 items that this design triggers: 2.1.4 Character Key Shortcuts (the `?` key help opens from a visible **Keyboard help** button, and from `?` only while focus is inside the Hall group); 1.4.13 Content on Hover or Focus (clerk role lines and tooltips are dismissible with Esc, hoverable and persistent); 1.4.12 Text Spacing (panels and chips use `min-height`, never fixed heights, and survive line-height 1.5, paragraph spacing 2x, letter spacing 0.12em, word spacing 0.16em); 3.2.6 Consistent Help (the "How this works" and About links sit in the same Menu position on every `/hall` view and on `/about`); 3.3.7 Redundant Entry (the dossier is entered once and pre-fills later slips); 2.2.2 Pause, Stop, Hide (Level A; the ambient scene on the landing and in the Hall has a pause control; auto-updating content such as a wall clock is not built); focus not obscured (tab through every control with the Docket and roster visible, none fully hidden); 2.4.11 Focus Not Obscured (scroll-padding so the sticky Docket and roster never hide focus); 2.5.7 Dragging Movements (no drag-only action); 2.5.8 Target Size Minimum (24 px is the AA floor, our rule is 44 px); 3.3.8 Accessible Authentication (no login in the core flow); 1.4.11 Non-text Contrast (3:1 for chip borders and the focus ring); skip links on `/`, `/about`, the Hall and List view; `forced-colors: active` keeps literal verdict words and an `outline`-based focus ring. Further items (the A5 audit read the W3C Understanding pages on 2026-11-20): 4.1.3 Status Messages (Level AA; every message that appears without a focus move is in a persistent live region or has `role="status"` or `role="alert"`, and the region exists in the DOM before its text changes); 2.4.2 Page Titled (title per URL state, §0.7); 1.3.5 Identify Input Purpose (`bday-day`, `bday-month`, `bday-year` on the date-of-birth fields; the valid tokens are `[VERIFY]` against the HTML autofill list at build); 1.4.4 Resize Text (no `user-scalable=no` or `maximum-scale`; `rem` font sizes); hover-only affordances are wrapped in `@media (hover: hover)` and on touch the clerk role line opens on tap (`desain.md`). The **Sorting Crew** (Planned, second ring) adds: its overlay is `aria-hidden="true"`, `pointer-events: none` and has no focusable child; the change is announced once in the polite live region; focus never moves and stays on Undo; any key or pointer press skips it; reduced motion and forced colours versions exist; no information is carried by motion or colour alone; nothing flashes (opacity cross-fades only); tests 3, 5, 6, 7 and 12 of the swarm group (§0.14). The wording of these criteria comes from knowledge of WCAG 2.2 and was not re-fetched here (V14), except where this paragraph says the A5 audit read them. Verification: axe in CI, manual keyboard run, NVDA and VoiceOver runs, reduced-motion screenshot review (step 9 of §0.15).

### 11.6 Localisation
The prototype UI is English only, with every string in one message catalogue from step 0 and a pseudo-locale for layout tests; the Indonesian translation and the ID / EN switch follow at step 9b of §0.15 (no Language control is rendered before that). The full product ships English and Indonesian UI; documents are English only. Official scheme terms keep the original wording plus a translation. Design for about 35 % text expansion (no source found for an exact ratio; verify with pseudo-localisation). Dates are absolute and locale-aware (ISO 8601 in data; formatted per UI language), with WIB, WITA or WIT shown where time matters. Postmarks use `OVERSEAS` and an ISO date in both languages.

### 11.7 Performance budgets (targets, from desain §5.7; to be measured before any claim)
| Metric | Target |
|---|---|
| LCP (mid-range phone, 4G) | at most 2.5 s (aim 2.0 s) |
| INP | at most 200 ms |
| CLS | at most 0.1 |
| Landing JS (gzip) beyond the framework runtime | at most 60 kB; aim for 0 kB of animation JS |
| Hall route JS (gzip, including React) | at most 180 kB |
| Hero art over the wire | at most 70 kB |
| Fonts (woff2) | landing at most 125 kB (Source Serif 4 `wght` axis only, IM Fell English Regular only, Pixelify Sans, latin subset); `/hall` at most 175 kB with latin-ext; measured numbers replace these at scaffold. The earlier 140 kB limit could not be met with the chosen files (jsDelivr package listings read 2026-11-20) |
| World sprite sheet (gzip) | at most 150 kB |
| Sorting Crew module JS (gzip), lazy-loaded with the chat; zero on `/` | at most 6 kB (own target, `desain.md` §7.1) |
| Sorting Crew: simultaneous animated elements; properties; total play | at most 12 (8 Runners plus 4 animated target wrappers; further targets get the static Changed slip only); `transform` and `opacity` only; at most 1,600 ms (undo: durations x 0.6, hard cap 900 ms); layout shift 0; no long task over 50 ms in a Chromium trace on a mid-range phone profile; no Crew animation left (`getAnimations()` filtered to the layer and `data-swarm-id` targets; ambient animations excluded) and the layer removed after the play (all own targets, to be measured before any claim) |

The quick-check flow budget that the original spec left open is the Hall route budget above (decided). PWA offline support for saved plans and last-viewed stamps is a full-product goal; the prototype works offline for the core flow after first load.

---

## 12. Notifications, calendar, integrations
- **Channels:** email (default), web/mobile push, WhatsApp is **not offered at launch** (decision: revisit after provider terms and cost are checked). User controls per-channel opt-in, frequency, quiet hours (Asia/Jakarta default).
- **Triggers:** upcoming deadline, task due, cycle opened/closed, requirement changed (with before/after), assessment impacted by a ruleset update, document review finished.
- **Reliability:** queue with retry/backoff, deduplication, per-user rate caps, unsubscribe in every message.
- **Calendar:** ICS feed per user (signed, revocable) and Google Calendar sync with updates when dates change.
- **Integrations (later):** university LMS/SSO for B2B2C, LinkedIn-style import of work history (consent-based) after the first institutional pilot; not planned before then.

---

## 13. Security, privacy, compliance

### 13.1 Data classification
| Class | Examples | Controls |
|---|---|---|
| Public | Catalog, published rules | CDN cache, integrity checks |
| Internal | Source snapshots, review notes | Admin RBAC, audit |
| Confidential (personal) | Profile, GPA, age, nationality, work history | Encryption, owner-only access, minimal logging |
| Highly sensitive | ID documents, transcripts, referee details | Encrypted storage, short retention, access logs, optional client-side redaction before upload |

### 13.2 Controls
- **AuthN/Z:** OIDC, MFA for admins, short-lived tokens, least-privilege RBAC, organization-scoped access, secure session handling, account recovery protections.
- **Application security:** input validation and output encoding, CSRF protections, CSP, dependency scanning, secret scanning, SAST/DAST in CI, secure file handling (type/size limits, malware scanning, no execution), signed URLs with short expiry.
- **Infrastructure:** managed services with private networking where possible, WAF and rate limits, per-environment secrets in a secret manager (never in the repo), encryption in transit and at rest.
- **LLM-specific:** untrusted-content isolation, tool allowlists per role, output schema validation, PII minimization, provider data-handling terms reviewed (Anthropic: commercial terms bar training on customer content; the two official retention pages word retention differently, `[VERIFY]` current text, research file §7), no training on customer data without opt-in.
- **Abuse:** bot protection on sign-up and the assistant, per-user budgets, anomaly alerts. In the account-free prototype the controls are the global daily cap, the kill switch, the per-IP limit and the dedicated low-limit Anthropic workspace of §0.9.
- **Admin:** change approval required, audit trail append-only, break-glass procedure.

### 13.3 Privacy and compliance
- **Indonesia:** the Personal Data Protection Law (UU PDP, Law No. 27 of 2022, in force since 2022-10-17; obligations applied from 2024-10-17 after the two-year transition, Art. 74). Article table below (primary text read raw by the researcher). Counsel must confirm the application to Overseas `[VERIFY with counsel]`.

| Obligation | Article | Consequence for Overseas |
|---|---|---|
| Lawful basis; explicit consent per stated purpose | Art. 20 | Separate consent for CV or document processing and for model processing |
| Specific personal data (health, biometric, genetic, criminal records, children's data, personal finance) | Art. 4(2) | A CV may reveal disability (LPDP Afirmasi Disabilitas, health certificates): treat as specific data |
| Children's data processed specially; parent or guardian consent | Art. 25 | 18 and over only at launch (§22 decision 6); age used by counsel `[VERIFY]` |
| Impact assessment for high-risk processing, including automated decisions with significant effect and specific data | Art. 34 | Do a DPIA; verdicts could be argued to be automated decisions with significant effect |
| Breach notification to data subjects and the authority within 3 x 24 hours | Art. 46 | Incident runbook with a 72-hour clock |
| Data protection officer for public service, large-scale systematic monitoring or large-scale specific data | Art. 53 (Constitutional Court decision 151/PUU-XXII/2024, read 2025-07-30, struck the word "dan" in 53(1)(b), so criteria a, b and c apply as alternatives; seen through search excerpts, the full ruling text was not read) | A DPO is required if any one criterion applies. `[VERIFY with counsel]` whether Overseas meets "large-scale" at launch, because it may process specific data (disability, health) at scale |
| Cross-border transfer: equal or higher protection, else binding safeguards, else consent | Art. 56 | Calls to the Claude API are transfers: vendor DPA plus consent; hosting location `[VERIFY]` |
| Administrative sanctions and criminal provisions | Art. 57 ff. | |

Implementing regulation PP No. 33 of 2026 is reported (secondary sources only) as signed 2026-07-16 and effective 2027-01-16, covering DPIA, objections to automated processing, compensation and stronger children's-data rules, with administrative fines up to 2 % of annual revenue (reported Art. 185). The supervisory authority was not yet established in the latest reports found. `[VERIFY with counsel]` the official text and the authority's status.
- **Consent design:** granular, plain-language, bilingual, revocable; separate consents for CV analysis, sharing with an organization, marketing messages, and any model-improvement use.
- **Data subject rights:** self-service access/export, correction, deletion, withdrawal of consent; documented response procedure.
- **Minors:** some users may be under 18 (high-school graduates). **Decision:** 18 and over only at launch, enforced by an age gate; revisit with counsel (§22).
- **Cross-border:** processing by cloud and LLM providers outside Indonesia; document data flows, transfer safeguards and provider terms.
- **Records:** data inventory, processing register, DPIA for CV/document features, vendor list with DPAs.
- **Incident response:** severity levels, on-call, notification templates, regulator and user notification procedure, post-incident review.

### 13.4 Threat model highlights (STRIDE-style)
Spoofed admin → MFA + SSO. Tampered rules → approval workflow + signed snapshots + audit. Information disclosure of documents → owner-scoped storage + signed URLs + retention. Prompt injection via PDFs/pages → isolation + tool limits + confirmations. DoS on LLM endpoints → quotas + caching. Scraped-source poisoning → human review + source allowlist.

---

## 14. Quality engineering and evaluation

### 14.1 Test pyramid
- **Unit:** every rule evaluator and conversion (property-based tests for date logic, boundary tests at thresholds, timezone tests).
- **Golden/regression:** the eligibility golden set (§7.4); any ruleset change runs the whole set. In the prototype this includes the proposal suite G-PROP and, when step 10b2 is built, the swarm group of §0.14 (tests 1 to 14: the animation never gates a state change, and Full and Reduced modes end in the identical DOM; tests 15 and 16 stay in `desain.md` §7.1).
- **Contract:** API schemas (OpenAPI), client/server compatibility.
- **Integration:** ingestion → review → publish → notify chain with fixtures of real page changes.
- **End-to-end:** quick check, full profile, compare, plan, delete-account flows (web, mobile viewport).
- **Security:** authorization tests per route and per data collection rule, dependency audits, periodic penetration test.
- **Accessibility:** automated + manual audits.
- **Load:** assessment, search and assistant at expected peak × safety factor; deadline-day spikes.
- **Chaos/failure:** LLM down, queue backlog, source fetch failures, partial DB outage.

### 14.2 Quality gates for release
All suites green; zero open critical/high security findings; accessibility audit passed; performance budgets met; golden-set pass rate **100 %** on Tier A rules (the engine is deterministic, so any failing case is a bug); the separate agreement-with-official-sources measurement (§0.22.2) is reported with its interval, not gated at 100 %; content coverage report reviewed.

### 14.3 Content QA
Independent second reviewer on every Tier A rule; spot audits sampling published rules against live official pages monthly; user-reported errors triaged by severity (a wrong blocker is Sev-1).

---

## 15. DevOps, reliability, observability

### 15.1 Delivery
Trunk-based development, pull requests with required reviews, CI (lint, type-check, tests, security scans, build), preview deployments per PR, staged rollout (canary → % → 100%), feature flags, automated rollbacks, infrastructure as code, database migrations with backward compatibility, ephemeral test data only.

### 15.2 Observability
- **Logs:** structured, request IDs, PII-scrubbed.
- **Metrics:** latency, error rate, assessment duration, queue depth, ingestion success, LLM latency/cost/tokens, notification delivery.
- **Tracing** across API → engine → LLM → DB.
- **Dashboards:** user-facing health, content freshness, review backlog, cost.
- **Alerts:** SLO burn-rate alerts, stale-content alerts (open cycle not verified within policy), ingestion failures, abnormal LLM spend.

### 15.3 SLOs (decided starting targets; revise with real traffic)
| Service | SLI | Target |
|---|---|---|
| Public web/API | Availability | 99.9% monthly |
| Assessment | p95 latency | < 500 ms (server), < 100 ms client what-if |
| Assistant | p95 time to first token | < 3 s |
| Reminders | On-time delivery within 5 min of schedule | 99% |
| Content freshness | Open-cycle rules verified within policy | 100% (violations visibly labelled) |

### 15.4 Reliability and DR
Multi-zone managed services, daily encrypted backups with restore drills, RPO ≤ 24 h and RTO ≤ 4 h as a starting target, status page, runbooks, on-call rotation, post-incident reviews.

### 15.5 Cost management
Budgets and alerts per service; LLM spend per feature and per assessment tracked (cost per active user is a launch metric); cache hit-rate target for explanations; model tiering reviewed quarterly.

---

## 16. Analytics and KPIs

### 16.1 North-star and metrics
- **North star:** *students who complete a readiness assessment and save a plan with at least one task.*
- **Activation:** % completing quick check; time to first verdict.
- **Engagement:** weekly active planners; tasks completed; reminders acted on.
- **Quality:** verdict-dispute rate; error reports per 1,000 assessments; golden-set pass rate; content freshness compliance.
- **Outcome:** self-reported applications submitted/accepted `[optional, consent-based]`.
- **Efficiency:** median time to determine eligibility vs manual (measured in user studies, not assumed).
- **Business:** conversion to paid/institutional, churn, cost per assessment.

### 16.2 Privacy-friendly analytics
Event schema with no raw personal data; cohort-level analysis; consent-gated tracking; data retention limits; no sale of data.

### 16.3 Experimentation
Feature flags + A/B framework with guardrail metrics (verdict-dispute rate must not rise).

---

## 17. Business model and go-to-market

### 17.1 Revenue options (decision: free core; no price decided)
| Model | Description | Guardrails |
|---|---|---|
| Free core | Quick check, catalog, basic plan | Keep core eligibility free to protect the mission |
| Premium (students) | Scenarios, document review, advanced reminders, export | Transparent pricing; no verdict gating |
| Institutional licences | Universities, schools, orgs: cohort dashboards, SSO, support | Aggregates only without student consent |
| Provider tools (neutral) | Verified requirement pages, applicant self-check embed, analytics on *aggregate* readiness | **No effect on ranking or verdicts**; clearly labelled |
| Grants/partnerships | Education foundations, government programs | Independence policy published |
Pricing, willingness-to-pay and unit economics are **to be measured**, not assumed. Decision: the core check stays free, no price is set before user research, and placements are never sold.

### 17.2 Unit economics inputs
Cost per assessment ≈ (compute + LLM tokens for explanations/chat + storage + notifications). Track per cohort; cache aggressively; most assessments need **no** LLM call because verdicts are deterministic.

### 17.3 Go-to-market
Channels: campus ambassadors and student orgs, university international/career offices, scholarship awardee communities and alumni, SEO content built on verified scheme pages (e.g., "LPDP age limit calculator"), partnerships with test centers and education fairs, social content on deadlines. Trust levers: public coverage report, "verified on" dates, transparent corrections log, official-source links.

### 17.4 Moat
(1) Verified, structured, versioned Indonesia-centric scheme data; (2) trust built by accuracy and corrections; (3) change-detection pipeline with human review; (4) institutional integrations; (5) reproducible engine that others cannot copy without the data operations.

---

## 18. Trust, safety, legal
- **Disclaimers (bilingual, always visible near results):** decision support only; the provider decides eligibility; verify on the official site.
- **Scam protection:** scholarship-related scams are a known problem (INDBeasiswa warns about parties asking for money). Only list official providers, show "official link" and a verified badge, and warn that legitimate scholarships do not charge application fees (confirm on each provider's page when the scheme is added; no scheme in the current catalogue has been checked for this statement).
- **Accuracy accountability:** published corrections log; a "report an error" channel with SLA by severity; prominent display of verified-on dates.
- **Content licensing:** summarize rules in our own words, cite official pages, avoid copying long passages; respect each source's terms; maintain a **data licensing register** (source, license/terms, allowed use, review date). Numbeo-type prohibited sources are excluded.
- **Terms of Service / Privacy Policy** drafted with counsel; limitation-of-liability language reviewed.
- **Fairness:** the engine evaluates published criteria only; no scoring of "chance of winning"; no profiling beyond eligibility needs.
- **Provider relationships:** disclosure of any commercial relationship; no preferential treatment in catalog order without a visible "sponsored" label (recommended: do not sell placements at all).

---

## 19. Governance and team operating model
| Role | Responsibility |
|---|---|
| Product owner | Roadmap, priorities, metrics |
| Engineering lead | Architecture, quality gates |
| Rules/Content lead | Editorial standards, verification SLAs |
| Content reviewers (2+) | Two-person review for blockers |
| Data protection lead | Privacy, DPIA, vendor reviews |
| Security lead | Threat model, pen-test, incident response |
| Design/UX lead | Design system, accessibility |
| Support lead | User reports, corrections intake |
Rituals: weekly content-freshness review, monthly source audit, quarterly security and cost review, release retrospectives, public changelog.

---

## 20. Launch readiness — definition of "ready to publish"

**Product**
- [ ] All P0 features meet acceptance criteria (§3).
- [ ] Tier A coverage defined and met; coverage report published.
- [ ] Every shown rule has source URL, verified-on date and confidence.
- [ ] Cycle statuses accurate; no invented deadlines.

**Quality**
- [ ] Golden set passes at target; unit/integration/E2E suites green.
- [ ] Load tests at expected peak × safety factor pass.
- [ ] Accessibility audit (WCAG 2.2 AA) passed.
- [ ] Both languages fully translated and reviewed.

**Security & privacy**
- [ ] Threat model reviewed; penetration test completed; no open critical/high findings.
- [ ] Authorization rules tested; secrets managed; backups restore-tested.
- [ ] Privacy notice, consent flows, export and deletion work end to end.
- [ ] Legal review done (UU PDP obligations, ToS, disclaimers, minors policy).
- [ ] LLM provider terms and data flows documented and approved.

**Operations**
- [ ] Monitoring, alerting, status page, on-call and runbooks in place.
- [ ] Incident response plan exercised in a drill.
- [ ] Support channel, error-report workflow and corrections log live.
- [ ] Cost budgets and alerts configured.

**Business**
- [ ] Pricing/packaging decision made; payment compliance reviewed if charging.
- [ ] Partnership and ambassador materials ready.
- [ ] Success metrics instrumented with privacy-safe analytics.

---

## 21. Phases (dependency order, no dates) and mapping to the STACK criteria

| Phase | Outcome | Depends on | Key exit criteria |
|---|---|---|---|
| 0. Foundations | Domain model, rule schema, source registry, dev/staging, CI | none | Schema reviewed; CI green |
| 1. Rules core | Evaluators, conversions, golden tests, Tier A data for first schemes (**the prototype's steps 1-2**) | 0 | Golden set passing |
| 2. Quick check + results UI | Public assessment flow with explanations, accessibility baseline (**prototype steps 3-9**) | 1 | Usability test passed |
| 3. Accounts + plan | Profiles, watchlist, timeline, reminders, export/delete | 2 | Privacy flows verified |
| 4. Content operations | Fetch/diff/extract/review/publish, freshness dashboard | 1 | End-to-end change simulation passes |
| 5. Assistant + documents | Grounded chat, proposals/confirm, checklist review, injection tests (**prototype second ring**) | 3, 4 | Safety suite green |
| 6. Costs + maps | Curated cost table, map | 3 | Sources and dates displayed |
| 7. Institutional | Orgs, roles, cohort dashboards | 3 | Consent model verified |
| 8. Hardening + launch | Pen-test, DR drill, load tests, legal sign-off | all | §20 checklist complete |

The honest status of each capability today is the table in §0.17. It is not repeated here.

### Mapping to the STACK criteria
- **Semifinal** (Problem Understanding 25, Solution Design 25, Technical Feasibility 20, Execution and Validation 20, Communication 10): §1-2 and the survey; §0.2 and §11.3; §0.8-§0.13, §5, §7, §8; §0.14, §0.22, §0.23; consistent status labels. Section-by-section proposal mapping is in §0.27.
- **Final Phase** (Functionality 30, Problem Fit 20, Technical Quality 15, Usability and Accessibility 10, Validation 10, Final Day Execution 10, Pitch 5): table in §0.27.
- Pick a feasible subset and state it (§0.2, §0.15); show real tests only.

---

## 22. Risks and decisions

### Top risks (full product)
| Risk | Impact | Mitigation |
|---|---|---|
| Wrong blocker verdict harms a student | Severe | Deterministic engine, only Verified rules can block, two-person review, golden tests, visible verified-on, error channel, Sev-1 SLA |
| Stale data (most cycles closed; rules change) | High | Cycle status derived from dates, tiered freshness policy (§6.4), change detection, visible staleness labels |
| Scheme/cycle complexity explosion | High | Scheme and cycle entities, tiered coverage, rule-type library, editor with tests |
| Legal/data-protection non-compliance | High | Counsel review, DPIA, minimal data, deletion, consent design |
| LLM misuse (injection, hallucination) | High | Tool-grounded answers, isolation, validation, confirmations, evals |
| Content team bottleneck | Medium | Prioritise Tier A, review tooling, partnerships for verification |
| Source terms/licensing | Medium | Licensing register; exclude prohibited sources (Numbeo scraping) |
| LLM/vendor cost or outage | Medium | Caching, tiering, deterministic fallback, budgets |
| Over-claiming novelty | Medium | Position on verified, explainable eligibility for Indonesian applicants, scoped to the sources reviewed (§1) |

Prototype-specific risks are in §0.23.

### Decisions made (formerly open)
Starting values are marked; revisit them with measured data.

| # | Question | Decision | Reason |
|---|---|---|---|
| 1 | Firestore only, or Firestore + Postgres | PostgreSQL as system of record, Firebase Authentication as identity provider (full product); nothing in the prototype | §0.10, §8.1 |
| 2 | Launch Tier A list and depth | LPDP SHARE and STEM, Chevening, Fulbright Master's, Australia Awards, MEXT, DAAD EPOS; every rule re-read by a person before it can block | §0.3, §0.5 |
| 3 | Freshness SLAs and reviewers | Tiered cadence of §6.4; two content reviewers plus a lead; a source change on an open cycle is reviewed within 2 business days; a wrong blocker is fixed within 24 hours (starting values) | Wrong blockers are the severe risk |
| 4 | Models per task, spend caps, opt-in | §7.3 items 7-9; no model-improvement use of user data, no opt-in | Trust and cost |
| 5 | Retention | Uploaded documents deleted 30 days after last use unless the user keeps them; assessments kept until deletion; audit logs 12 months; backups 35 days (starting values, confirm with counsel) | Data minimisation |
| 6 | Minors | 18 and over only at launch, with an age gate; revisit after counsel reviews PP 33/2026 children's-data rules | UU PDP Art. 25 requires parent or guardian consent for children's data |
| 7 | WhatsApp channel | Not at launch; email is the default channel; revisit after provider terms and cost are checked | Cost and consent complexity |
| 8 | Monetisation | Free core; no pricing is decided; measure willingness to pay in user research first; never sell placements | §17 |
| 9 | Observability and SLOs | §8.1 and §15.3 targets adopted as starting values | |
| 10 | Provider partnership policy | A partner may supply verified requirement pages; it can never change a verdict or a position; every relationship is disclosed | §17.1, §18 |
| 11 | Quick-check JS budget | Hall route at most 180 kB gzip including React; landing at most 60 kB beyond the framework | §11.7 |
| 12 | Scheme count in the prototype | 15 shipped of 18 researched | §0.3 |
| 13 | Consul desk | Shuttered desk in the prototype | §0.7 |

### Items still to verify `[VERIFY]` (real external unknowns only)
| # | What to check | Where |
|---|---|---|
| V1 | LPDP "Buku Panduan Beasiswa LPDP Tahun 2026" main PDF: non-Umum age and GPA tables, return duration, test tables for other criteria | lpdp.kemenkeu.go.id/beasiswa/kebijakan-umum/ (PDF link was not exposed) |
| V2 | Timezone of LPDP deadlines; whether age 35 means "35 and under" on 31 December; whether LPDP counts test date or issue date | LPDP SHARE page and booklet |
| V3 | Chevening: (a) which degree-age cutoff applies, two years before the deadline (2024-10-06) or "before the end of October 2024" as the Are-you-ready quiz states; (b) the deadline day (2026-10-06 11:00 UTC; the day comes from a search excerpt of the Indonesia page and a British Council listing, the fetched official pages give the month and the time only; medium); (c) the work-experience inclusion window (official pages say after the degree; a search excerpt of a news article says otherwise) | chevening.org eligibility, application-timeline, are-you-ready, work-experience and Indonesia pages; the news article returned 404 |
| V4 | Fulbright field-specific test minimums, the US-permanent-resident sentence, study start year | AMINEF Fulbright Master's page; ask AMINEF |
| V5 | AAS age limit, work experience, return commitment, ELTA waiver; 2028-intake GPA and test table | Scholarships Policy Handbook; AAI pages |
| V6 | Whether Indonesia is on the OECD-DAC list used by DAAD EPOS; per-course deadlines; the official daad.de brochure | daad.de/epos-info |
| V7 | MEXT FY2028 Indonesia dates | id.emb-japan.go.jp |
| V8 | GKS-G Indonesia 2027 notice; TaiwanICDF dates; Singapore ASEAN scholarship level | Korean embassy, icdf.org.tw, moe.gov.sg |
| V9 | Costs: Australia financial capacity (AUD 29,710 is third-party only); Germany 2026 amount on an official page; reuse terms of JASSO, DAAD, Home Affairs; OECD and World Bank licences | immi.homeaffairs.gov.au; daad.de; studyinjapan.go.jp |
| V10 | PP No. 33 of 2026 official text and effective date (2027-01-16 is secondary); status of the PDP authority; the age counsel treats as a child | Official gazette; counsel |
| V11 | Anthropic retention wording (two official pages differ) and Covered Models list; hosting location of the API | privacy.claude.com, platform.claude.com data-retention page |
| V12 | Compatibility: TypeScript 7 with Next.js 16.4; `ai`, `@ai-sdk/react` and `@ai-sdk/anthropic` peer ranges; how to set `effort` through the SDK | Run `next build` and read `node_modules/ai/docs` at scaffold |
| V13 | Vercel plan terms for a competition entry that may later be commercial (function duration is now stated in §0.9, second-hand from the A7 audit; see V17) | Vercel documentation |
| V14 | Design items: browser versions named in `desain.md` (Chromium 158, Firefox 159, Safari 26) were not checked here; scroll-driven animation on real Firefox and Safari devices; WCAG 2.2 criterion wording for 2.1.4, 1.4.12, 1.4.13, 3.2.6, 3.3.7; glyph coverage of the three fonts (for example "Türkiye"); Natural Earth terms; OpenStreetMap tile policy; WCAG 2.2.2 text | `desain.md` §20 |
| V15 | Engine conventions that depend on provider wording: LPDP inclusive boundary, Chevening span measured over the calendar range, AAS opening time 00:00 WIB | §0.13 |
| V16 | Sorting Crew: `Element.animate` and `Animation.finished` browser support (MDN); the exact README wording and licence line of the Swarm Rebuild repository (read through a summarising fetch tool only); whether `swarmrebuild.xyz` and the Chrome Web Store listing are its official pages (not reachable by search on 2026-11-20); Crew performance on a mid-range phone and cover-colour sampling on every surface where editable items sit; whether the team wants the Crew in the demo video | `desain.md` §7.1 and §20, MDN, the repository |
| V17 | AI SDK details for the chat: `needsApproval` shape, `MockLanguageModelV3` and `simulateReadableStream` import paths, `isStepCount`, `convertToModelMessages`; OWASP LLM Top 10 entry numbers cited by the A4 and A7 audits (names only here); whether a Vercel WAF rate-limit rule exists on the plan; Vercel Hobby terms for a competition entry; Vercel instant rollback | Installed `ai` docs, genai.owasp.org, Vercel documentation |
| V18 | Test tooling: which 2.2 rules the pinned axe version's `wcag22aa` tag contains; `fast-check` with Vitest and seed replay; Lighthouse budget flag names; `textLength` on `textPath` in Firefox and WebKit; `svh` behaviour on real iOS and Android | Installed packages, devices |

---

## 23. Sources and corrections log

### 23.1 Facts about scholarships, costs, law, competitors
All come from `data/research/overseas_research.md` (author: scholarship-researcher; access date 2026-11-20 for every row; read method and confidence per row; full URL index in its §11). That file replaces the missing `OVERSEAS_RESEARCH.md` cited by the previous version of this spec.

### 23.2 Facts checked for this document (fetched 2026-11-20)
| Fact | URL | Method |
|---|---|---|
| Current Claude model IDs `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5`; prices (Opus 5.5 $4 / $20, Sonnet 5.5 $2 / $10, Haiku 5.5 from $0.10 / $0.50, Fable 5.2 $8 / $40 per MTok); 1M context; Sonnet 5.5 thinking cannot be disabled; retirement not before 2027-09-28 (Sonnet 5.5) and 2027-10-07 (Haiku 5.5) | https://platform.claude.com/docs/en/about-claude/models/overview | WebFetch, page text |
| Next.js 16.4 released 2026-10-06; security releases on 2026-09-30, 2026-10-14, 2026-11-03 | https://nextjs.org/blog | WebFetch, page text |
| AI SDK getting-started for Next.js: packages `ai`, `@ai-sdk/react`, `zod`; `useChat` posts to `/api/chat`; Node.js 22+; example model string `anthropic/claude-sonnet-5.5` for the gateway | https://ai-sdk.dev/docs/getting-started/nextjs-app-router.md | WebFetch, summarised |
| Anthropic provider: package `@ai-sdk/anthropic`, env `ANTHROPIC_API_KEY`, `anthropic('claude-haiku-5-5')`; structured output through `Output`; gateway recommended on the page | https://ai-sdk.dev/providers/ai-sdk-providers/anthropic.md | WebFetch, first 100,000 of 112,630 characters read |
| Package versions on 2026-11-20: `ai` 7.0.177, `@ai-sdk/anthropic` 4.0.106, `@ai-sdk/react` 4.0.181, `next` 16.4.6, `react` 19.3.1, `zod` 4.6.7, `vitest` 5.1.1, `typescript` 7.0.2, `tailwindcss` 4.3.5 (not used); engines: `ai@7.0.177` node >=22, `next@16.4.6` node >=20.9.0 | npm registry (`npm view`) | Command output |

Added by the swarm and audit pass (2026-11-20), second-hand from the audit files in `.claude/handoff/swarm-edit-best/audits/`, not re-fetched by the integrator: the Vercel Hobby plan page (https://vercel.com/docs/plans/hobby: function maximum 300 s, no Spend Management, one hour of runtime logs); Anthropic rate limits (https://platform.claude.com/docs/en/api/rate-limits: spend limit gives HTTP 400, tier cap gives 429 without `retry-after`); the Next.js CSP guide (https://nextjs.org/docs/app/guides/content-security-policy) and `output` page (https://nextjs.org/docs/app/api-reference/config/next-config-js/output); pnpm settings (https://pnpm.io/settings); W3C Understanding pages for 4.1.3, 1.3.5, 2.4.2 and 1.4.10; Playwright accessibility testing and the axe-core API doc; https://fast-check.dev/docs/introduction/; and, for the Sorting Crew, the Swarm Rebuild repository https://github.com/DhvanilPatel/swarm-cursors (summarising fetch tool, `[VERIFY]` the wording, licence line and last commit date) and the reference video frames (tab title "Swarm Rebuild" visible).

Not verified here: Vercel limits beyond the above, Google Cloud pricing, Firebase terms, anything about Claude Code beyond the system context.

### 23.3 Corrections applied (research file §9 and the previous spec)
| Item | Previous text | Where fixed |
|---|---|---|
| Cited file | `OVERSEAS_RESEARCH.md` does not exist | Header and §23.1 |
| "Only Fulbright Master's open among those checked" | True only for Tier A schemes with a programme-wide window (DAAD EPOS not checked); many Erasmus Mundus programmes are open; LPDP's page shows a stale "Dibuka" label | §2.3, §0.3 |
| "LPDP-SHARE general, LPDP-STEM, LPDP-Affirmation" | Affirmation is a criterion, not a scheme | §4, §0.3, §0.4 |
| LPDP anchored 10 Apr 2026 (Tahap I) and 22 Sep 2026 (Tahap II) | Only 2026-09-22 is verified | §4, §0.4 |
| "AA valid on 1 Jan 2027, test date no later than 1 Jan 2025" | This is the 2027 intake; 2028 intake uses 2028-01-01 and earliest test 2026-01-01 | §0.3, §0.4, G-AAS-1 to G-AAS-3 |
| Fulbright test table | Values correct; "varies by field" not read; second iBT scale | §0.4 |
| MEXT cutoff "reported by university call" | Born on or after 1992-04-02 in the guidelines and the embassy page; GPA 3.2 is embassy-specific | §0.4 |
| Chevening "mandatory degree work excluded" | Unconfirmed; inclusion window is a parameter | §0.4, G-HOURS-7 |
| Fulbright must_not list | Incomplete | §0.4 (`ful-disqualifiers`) |
| "LPDP affirmation: no language certificate with Unconditional LoA" | An Unconditional LoA exempts any applicant; some Afirmasi groups are exempt for domestic study | §0.4, §5.3 |
| "Fulbright return commitment" | No duration on the page | §0.4 |
| LPDP return period | News figures (2N, 2N+1) not official | §0.4 (no duration encoded) |
| Chevening deadline | Medium confidence; cycle label 2027/28 | §0.3, V3 |
| Mastersportal and Chevening self-check descriptions | Page shows personalisation prompts and an AI study advisor; "Are you ready?" is a mixed quiz | §1 |
| Numbeo | Checked on its terms page | §6.1, §10.3, §18 |
| INDBeasiswa scam warning | Checked on its About page | §18 |
| UU PDP | Add article table and PP 33/2026 | §13.3 |
| LPDP booklets still open | Programme pages read; main PDF not obtained | V1 |
| Abstract [2] Monash citation | Replace with the official LPDP SHARE page | §0.10 |
| Abstract [5] "Masterportals" | "Mastersportal" | §0.10 |
| Abstract: six-month refresh | Tiered cadence with a 180-day ceiling | §0.21, §6.4 |
| Abstract: survey percentages | 68.5 %, 64.8 %, 48.1 % of n = 54 | §0.10, §0.19 |
| `cycleStatus` could not return `open` for Fulbright (no `openAt`) | Branch needed both dates | §0.13 item 10, G-CYC-1, G-CYC-2, G-CYC-7 |
| End-of-minute close applied to the 11:00 WIB AAS deadline | Convention justified only for 23:59 | `closeEndOfMinute` flag, G-CYC-5 |
| Chevening degree-age boundary | One cutoff assumed | `degreeCutoffDate` parameter, G-YRS-1 to G-YRS-4, V3 |
| AAS validity "wording error" stated as fact | Inference | `aas-test-valid` |
| UU PDP Art. 53 ruling described as "and" to "and/or" | The Court struck the word "dan" | §13.3 |
| "7 stamps with encoded rules" | 8 (7 Tier A, 1 Tier B) | §0.10 |
| Stamp numeral = Verified rules | Every stamp would read 0 | Numeral = encoded rules, caption "N verified by a person" (§0.5) |

---

## 24. Resolved conflicts log

Conflicts found while reconciling this spec with `desain.md` and the research file. All were resolved by the Manager decisions of 2026-11-20 (Phase 5); the resolutions are written into the body, and this table only records where.

| # | Conflict | Resolution | Where |
|---|---|---|---|
| 1 | `desain.md` titled the stamp "LPDP Regular" | There is no such 2026 programme. The stamp is "LPDP SHARE (criterion Umum)"; the designer replaces the name | §0.3 |
| 2 | `desain.md` S5 example anchor 2026-12-01 | The anchor is 2026-09-22 (objection-results date); the example is labelled synthetic | §0.4 |
| 3 | "AI-assisted helpers" copy versus deterministic roles | Roster card line "Rules engine" or "AI assistant"; the disclaimer text is replaced everywhere | §0.8 |
| 4 | Binary Verified/Unverified versus four confidence levels; numeral 0 on every stamp | UI stays binary (§0.5 mapping); the numeral counts encoded rules with the caption "N verified by a person" | §0.3, §0.5 |
| 5 | Luggage-tag subline for `NO_VERIFIED_RULES` | Accepted; text in §0.5 | §0.5 |
| 6 | Deep links `why`, `place` | Accepted, with `step=declare` or `step=verdicts` and the invalid-parameter notice | §0.7 |
| 7 | Tier C stamp and Erasmus Mundus variants | Tier C prints a dash and "Listing only, no rules encoded"; Erasmus Mundus is Open with "Deadlines set per programme" | §0.3, §0.5 |
| 8 | `/dev/components` | Approved as dev only (`notFound()` unless `OVERSEAS_DEV_PAGES=1`) | §0.7, §0.15 step 1 |
| 9 | Broken cross-reference "section 14.4" | Cite `desain.md` §14, item 4 | §0.8 |
| 10 | Abstract names Firebase and Leaflet | Disclosed in the deviation table; the proposal copies it | §0.10 |
| 11 | Trial dates 9-14 December versus Top 10 on 2026-12-07 | The window stands inside the improvement period; the person running the trial is named in the README | §0.22.4 |

No Manager-only item remains open. The remaining unknowns are external and listed in §22 (`[VERIFY]`); the names of team members are `[fill in]` in the proposal.

**Requested changes to files this role does not edit** (also in `fullstack-dev.out.md`): the research file's `schemes.json` seed is not written; `desain.md` carries the design side of items 1-9 above (owner: ui-designer).
