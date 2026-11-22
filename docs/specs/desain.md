# Overseas — Design Document (desain.md)

Team digendongtitut, STACK 2026 (GDGoC ITB), Case 1. Written 2026-11-20, revision 2 the same day (review fixes applied, see `.claude/handoff/overseas-docs/ui-designer.out.md`, section Fix log), revision 3 the same day (Sorting Crew edit animation, section 7.1, and the audit findings A1 to A7 applied, see `.claude/handoff/swarm-edit-best/ui-designer.out.md`), revision 4 the same day (**Overseas redesign per `my critic.md`**), revision 5 the same day (**Unified Dark Obsidian Pixel-Art / ASCII-Grid Aesthetic** across all routes `/`, `/start`, `/office`, `/office/[agent]`, `/plans`, `/plans/[id]`, `/about`, and `/dev/components`, see `.claude/handoff/overseas-current/ui-designer.pixel-art-unify.out.md`). Single status source: `overseas_enterprise_spec.md` §0.17 and `data/status.json`.

## 0. Overseas — Unified Dark Obsidian Pixel-Art / ASCII-Grid Aesthetic + Agent Office + Koi Pond (Source of Truth: my critic.md)

Section 0 supersedes the legacy Harbour Sorting Hall, postage-stamp chrome, declaration-slip jargon, and 12-size typography system below. The entire application is unified under the `/start` **Dark Obsidian Pixel-Art / ASCII-Grid Aesthetic** (Video B `20261120-1222-45` dark ASCII koi pond + `image-7.png` 2.5D studio office + `image-8.png` 2-column collection layout). Source of truth: `my critic.md`, `.claude/handoff/overseas-current/contract.md`, and `.claude/handoff/overseas-current/ui-designer.pixel-art-unify.out.md`.

### 0.1 Unified Dark Obsidian Pixel-Art / ASCII-Grid Style & Palette

- **Ground & Pixel Grid:** Global dark obsidian ground `#090A0D` overlaid with a crisp `12px` `#14161D` pixel grid across `body` and all screen shells (matching the `12px` cell pitch of `<AsciiKoiPondCanvas />`).
- **Frosted Dark-Glass Surfaces:** Elevated dark-glass cards and panels `#0F1117` (`rgba(15, 17, 23, 0.88)`), `1px solid rgba(244, 236, 224, 0.14)` hairline borders, `16px` card radius, and `12px` control radius.
- **Core High-Contrast Dark Pixel-Art Palette (`POSTCARD_TOKENS` + `REFERENCE_VISUAL_PALETTE` in `scripts/palette.ts`):**
  | Token / Role | Hex | Contrast on `#090A0D` / `#0F1117` | Role & Constraint |
  |---|---|---|---|
  | Obsidian Ground | `#090A0D` | 1.00:1 | Global dark obsidian canvas and page background |
  | Pixel Grid Hairline | `#14161D` | 1.15:1 (decorative grid) | Crisp `12px` background pixel-grid lines and subtle cell dividers |
  | Frosted Dark-Glass Surface | `#0F1117` | 1.09:1 | Elevated dark-glass cards, prompt container, tabs, and floating pill nav bar |
  | Primary Cream Ink | `#F4ECE0` | **>15.0:1 (AAA)** | Primary text, monumental display headings, `.btn--primary` warm-cream fill, pixel borders |
  | Secondary Muted Text | `#B4BCC8` | **>9.0:1 (AAA)** | Secondary copy, captions, quiet button resting label, metadata |
  | Harbour Cyan Links | `#64B5D6` | **>8.0:1 (AAA)** | Interactive text links, source links, and cyan night-window/palette accents |
  | Koi Vermilion | `#E0531F` | **4.62:1 on `#090A0D` (AA)** | `3px` `:focus-visible` focus ring, needs-you / `"Check again"` state, active dot, Kohaku koi & Sorting Crew frame. **Never used as a button background fill.** |
  | Pixel Gold | `#E8B84B` | **10.4:1 on `#090A0D`** | Ogon koi pattern, food pellets, warning/attention pixel lamps, and palette swatch |
  | Pixel Teal | `#379C95` | **5.85:1 on `#090A0D`** | `"Done"` status lamp fill (always paired with literal status word `"Done"`), Asagi koi accent |
  | Pixel Copper | `#C87A42` | **5.92:1 on `#090A0D`** | Bekko/warm copper koi pattern and studio wood highlight |
- **Night-Studio & Pond Basin Extension Tokens (`REFERENCE_VISUAL_PALETTE`):**
  - Pond basin `#0B0D13`; isometric night-studio floor `#10131C` / `#151A26`; studio walls `#1A1F2E` / `#232A3E`; walnut desks & Postmaster glass office `#2B2118` / `#36291E` / `#4A3828` / `#6B4E35`; foliage & terminal accents `#2E5238` / `#437850` / `#1D3C45` / `#28545E` / `#FFE169`.
  - Historical paper postcard tokens (`#EAE2D6`, `#2B2622`, `#175066`, `#C99A45`) remain registered in `scripts/palette.ts` so `pnpm palette-check` and `pnpm contrast` verify both token sets cleanly.
- **Visual Rules:**
  - Crisp pixel-art SVG geometry (`shapeRendering="crispEdges"` on pixel koi, 24x24 geometric block tab emblems, agent characters, flying pixel postcards, and Sorting Crew manicule cursors) combined with the `12px` ASCII/mosaic grid.
  - Centered floating dark-glass pill top bar (`TopBar`: `● Overseas` | contextual links | `48x48` Motion toggle).
  - **Cards:** Only for interactive/grouped containers. **Max 3 cards per screen. Never put a card inside a card.** Card border radius is `16px`.
  - **Removed legacy Jargon & Chrome:** Stamp perforations, postmark thumps, legacy Harbour Sorting Hall, pneumatic tubes, luggage tags, sorting racks, declaration slips, packing lists, postal routes, and stamp albums are replaced by plain English labels and the Dark Pixel-Art + Agent Office + Koi Pond flow.

### 0.2 The ONE 48px Button System

Every button across desktop and mobile shares a single size and geometry contract (enforced by `.btn` in `styles/postcard.css` and automated button-height tests):

| Property | Specification |
|---|---|
| **Height** | `48px` (`height: 48px; min-height: 48px; max-height: 48px`) on desktop and mobile (`48x48px` for icon-only buttons with `aria-label`). No `.btn--*` modifier overrides height. |
| **Padding & Gap** | `0 20px` horizontal padding; `8px` icon-to-label gap |
| **Border Radius** | `12px` (`--radius-control: 12px`) for all buttons and inputs (`16px` `--radius-card` for cards) |
| **Typography** | Nunito `16px`, weight `600`, sentence case, no all-caps |
| **Layout** | Auto width (`width: 100%` for primary button on mobile viewports); max 2 buttons in a row |
| **Variant 1 — `Primary` (`.btn--primary`)** | Warm-cream fill `#F4ECE0`, dark obsidian text `#090A0D`. **Max ONE Primary button per screen.** |
| **Variant 2 — `Secondary` (`.btn--secondary`)** | Frosted dark-glass surface (`#0F1117` / `rgba(15, 17, 23, 0.88)`), `1px solid rgba(244, 236, 224, 0.28)` hairline border, cream text `#F4ECE0`. |
| **Variant 3 — `Quiet` (`.btn--quiet`)** | No fill, no border, muted `#B4BCC8` text transitioning to `#F4ECE0` cream with underline on hover. Used for `Skip`, `Cancel`, `Delete`, `Dismiss`, `About`, `List view`. |
| **States** | Active: `translateY(1px)`. `:focus-visible`: `3px solid #E0531F` (Koi Vermilion) outline with `2px` offset (vermilion is **never** used as a button fill). Disabled: `45%` opacity + `aria-disabled="true"`. Loading: label stays, spinner replaces icon, fixed width. |
| **Non-button Controls** | Tabs (underlined text with `48px` hit target + `24x24` pixel-art emblem), filter/question chips, and pond koi (`<button>` elements styled as crisp pixel-art SVG koi sprites with `48px+` hit area). |

### 0.3 Typography, Icons & Word Budgets

- **Fonts (SIL Open Font License 1.1, self-hosted):**
  - **Fraunces** (`--font-display`): Monumental display headings and Overseas wordmark.
  - **Nunito** (`--font-sans`): All UI text, controls, buttons, tabs, chips, and body copy.
- **Icons & Pixel Emblems (ISC License + In-House Pixel SVG):**
  - **Lucide** (`24x24px` viewBox, `2px` stroke width) for standard UI icons, paired with in-house `24x24` `shapeRendering="crispEdges"` pixel-art tab emblems (`PostcardTabEmblem`).
- **5-Step Type Scale:**
  - `14px` (captions, chips, metadata — minimum allowed text size)
  - `16px` (body copy, buttons, inputs, tabs — minimum body size)
  - `20px` (section headings, card titles)
  - `28px` (page titles)
  - `48px` (hero display scale)
- **Strict Per-Screen Visible Chrome Word Budgets** (counting visible UI chrome words; excluding user data, dynamic scholarship/country names, agent name tags, and mandatory honesty chips):
  | Screen | Route | Max Visible Chrome Words |
  |---|---|---|
  | Screen 1 — Landing + Screen 2 CTA | `/` | **<= 25 words** |
  | Screen 3 — CV Upload & 3 Questions | `/start` | **<= 45 words** |
  | Screen 4 — Live Agent Office | `/office` | **<= 20 words** (speech bubbles <= 5 words each) |
  | Screen 5 — 6-Tab Agent Detail | `/office/[agent]` | **<= 15 chrome words** (+ tab content, max 5 rows before `"Show more"`) |
  | Screen 6 — Flying Koi Chatbot | `/office/[agent]` (overlay) | **<= 10 chrome words** |
  | Screen 8 — Koi Fish Pond Collection | `/plans` | **<= 12 words** |
  | Screen 9 — Saved Plan View & Plan Reviewer | `/plans/[id]` | **<= 15 chrome words** |

### 0.4 Screen-by-Screen flow (Screens 1–9)

1. **Screen 1 (`/`) — Full-Bleed Dark Obsidian ASCII Koi Pond Hero & Screen 2 (`"Start"` CTA):**
   - Full-bleed dark obsidian (`#090A0D`) interactive ASCII/pixel-grid koi pond canvas (`<AsciiKoiPondCanvas koiCount={18} />` with `12px` cell pitch, 5 koi colour patterns, and click-to-drop golden `#E8B84B` pixel food pellets; static initial frame under `prefers-reduced-motion: reduce`).
   - Centered floating dark-glass top pill bar (`TopBar`: `● Overseas` | `Plans` | `About` | `48x48` Motion toggle).
   - Airy pointer-pass-through hero overlay featuring a glowing pixel orb + mini pixel koi (`PostcardMiniKoi`), monumental cream `#F4ECE0` `OVERSEAS / ABROAD` display title (with accessible `.pc-sr-only` heading `"Find your way abroad."`), 1-line subtitle `"Check scholarships against your CV. Plans stay in your browser."`, strictly ONE `48px` `.btn--primary` button `"Start"` (`href="/start"`), bottom honesty pills (`"Unverified"`, `"AI-made"`, `"No percent scores"`), and `"Click the pond to feed the koi"` hint (`<= 25` visible UI words). Zero backend requests on load.
2. **Screen 3 (`/start`) — Dark ASCII Koi Pond, UU PDP Consent, In-Browser PDF CV Extraction & 3 Chip Questions:**
   - Full-bleed dark obsidian ASCII/pixel-grid koi pond background (`<AsciiKoiPondCanvas koiCount={16} />`) with a centred frosted dark-glass prompt card (`#0F1117`) and step indicator `"1 2 3"`.
   - **UU PDP Law 27/2022 Consent Gate first:** Checkbox `"I agree to process my CV here only. Delete anytime."` The `"Choose file"` button, `<input type="file">`, and drag-and-drop zone (`"Drop your CV here"` / `"PDF, stays in your browser"`) remain disabled (`disabled={!consent}`, `aria-disabled={!consent}`) until consent is ticked.
   - **Dependency-free in-browser PDF text extraction:** Built-in browser PDF stream text extractor (`extractPdfTextInBrowser` in `components/workspace-runtime.ts` and `lib/cv-extract.ts`, requiring zero external npm PDF runtime dependencies) extracts text strictly in the browser (`"Read N words."` + quiet `"Delete CV"` button; paste fallback `"No text found. Paste it here."` for scanned/compressed PDFs). Raw PDF bytes never leave the browser; `cvText` lives in React memory only (`memoryCvState`) and is never written to `localStorage` or URLs. Includes quiet `"Skip CV"`, `"Try a demo"` (7 synthetic demo dossiers), and `"Delete my data"`.
   - **3 Chip Questions & Single-Row Bottom Toolbar:** Q1 `"Where to study?"` (destination country chips + `"Any"`), Q2 `"Degree?"` (`"Master"`, `"PhD"`), Q3 `"Start year?"` (`2027`, `2028`, `2029`). Remaining rule inputs appear contextually in the `Check` tab as `"Needs your answer"` rows. Single-row `.pc-dark-toolbar` aligns the primary `"Continue"` CTA cleanly on the right on desktop (`>= 641px`) and navigates to `/office`.
3. **Screen 4 (`/office`) — 2.5D Isometric Night-Studio Pixel-Art Agent Office:**
   - Crisp `shapeRendering="crispEdges"` 2.5D Isometric Night-Studio Pixel-Art SVG scene (`IsometricOfficeScene.tsx`, `viewBox="0 0 1200 720"`, no WebGL/three.js): `#10131C`/`#151A26` checkered pixel floor, `#1A1F2E`/`#232A3E` night walls, warm-amber & cyan Venetian-blind night windows, glowing dark-mode live whiteboard, pixel coffee lounge, glass-partitioned Postmaster walnut leader office (`#2B2118`/`#36291E`), and 6 walnut pixel desks with glowing dual monitors for `Inspector`, `Planner`, `Telegraphist`, `Cartographer`, `Examiner`, and `Consul`.
   - Each agent renders as a chunky pixel-art character (`AgentCharacter`) with a dark-glass name tag, capability label (`"Rules engine"` or `"AI assistant"`), status lamp, and literal status word (`"Waiting"`, `"Working"`, `"Done"`, `"Error"`).
   - Driven by `POST /api/run` SSE stream (`task`, `spawn`, `tool`, `think`, `message`, `done`, `error`) and pure reducer `reduceOfficeEvent`.
   - **Meeting animation:** On `task`, the Postmaster steps forward (`"Team, new plan."`) and agents walk to the central briefing table (`<= 3 s`). On `spawn`, agent speech bubble pops (`"On it."`).
   - **Flying pixel postcard report animation:** On each agent's `done` or `message` to leader (`"Done. Sending."`), a glowing pixel postcard (`FlyingPostcard`) arcs from that agent's desk to the Postmaster (`<= 1.5 s`, queued).
   - **No fake waiting:** Quiet `"Skip animation"` jumps to end state in `< 200 ms`; Primary `"Open results"` appears on the first `done` event; clicking any `done` agent desk opens `/office/[agent]`. Shows `"Simulated"` chip when running without `ANTHROPIC_API_KEY` or on offline replay.
4. **Screen 5 (`/office/[agent]`) — Dark-Glass 6-Tab Agent Detail & Screen 7 (`"Save plan"`):**
   - Frosted dark-glass Pixel Postcard sheet (`AgentDetailView.tsx`) with header: quiet `"Back"`, auto-generated plan name (e.g. `"Netherlands MSc"` or `"Global Master 2027"`), Secondary button `"Save plan"` (becomes `"Saved"` after click, writes snapshot to `localStorage` key `overseas.plans` up to 20 plans with zero CV text, plays skippable pixel-koi swim-to-Plans animation + toast `"Plan saved."` with `"View plans"` and `"Undo"`), and deterministic Postmaster summary line (`"N schemes have no unmet rule. M have unknown rules."` + `"Not an eligibility decision."`).
   - **6 Tabs (`role="tablist"`, arrow-key roving focus, each with a `24x24` `PostcardTabEmblem` pixel-art block icon):**
     1. `Check` (`inspector` — `Rules engine`, `0 Verified`): scheme verdicts (`Met`, `Partly met`, `Missing`, `Unknown`, `N/A`), `"Needs your answer"` inline questions, quiet `"Focus"` scheme selector, and quiet `"Explain"` drawer with rule ID, official source URL, and `"Not yet verified by a person"`.
     2. `To do` (`planner` — `Rules engine`): gap actions, find-out items, sourced lead times or `"Lead time not verified"`.
     3. `Timeline` (`telegraphist` — `Rules engine`): ordered dated steps derived from cycle dates and chosen actions (`"dates as of"`).
     4. `Costs` (`cartographer` — `Rules engine`): cost rows with type, scope, official source URL, and as-of date.
     5. `Documents` (`examiner` — `AI assistant`): deterministic page/word/referee counts + verbatim quote check (`"Checked"` vs `"Cannot verify"`, never `"Accepted"` or `"Rejected"`).
     6. `Community` (`community` / `Consul`): focusable tab displaying `"Not open yet"` until verified community data exists.
   - At most 5 visible rows per tab before `"Show more"`; every row carries the `"Unverified"` chip.
5. **Screen 6 (on `/office/[agent]` & `/plans/[id]`) — Flying Pixel-Koi Chatbot + Sorting Crew:**
   - Floating pixel-koi button bottom-right (`FlyingChatbot.tsx`, 1 px gentle float, arrow-key draggable when focused). Opens dark-glass chat panel (`"Ask or change this tab"`, input `"Type here"`, `"Send"`, chip `"AI-made"`, privacy hint `"No names, IDs or contacts."`).
   - Proposes structured edits only (`set_dossier_field`, `mount_stamp`, `remove_stamp`, `add_route_stop`, `move_route_stop`, `remove_route_stop`) rendered as a Diff card with before/after values, `"Apply"`, `"Dismiss"`, and `"Undo"` (in-memory stack depth 10, checks `baseHash`).
   - Pressing `"Apply"` or `"Undo"` commits state at `t = 0` and triggers the **Sorting Crew** (§7.1, `SortingCrewOverlay`) pixel manicule Runner replay (`<= 1.6s` Apply, `<= 900ms` Undo, glowing vermilion dashed survey frame + pixel `"Changed"` / `"Restored"` badges, static under reduced motion) with disclosure `"Pointers are decoration. The app makes the change after you press Apply."`
6. **Screen 8 (`/plans`) — Dark 2-Column Pixel-Art Koi Pond Plan Collection:**
   - Unified dark 2-column split layout:
     - **Left column — Interactive Pixel Koi Pond Basin (`#0B0D13`):** Pixel-grid water basin with glowing pixel-ring water ripples. Each saved plan from `overseas.plans` (max 20) swims as an inline `shapeRendering="crispEdges"` pixel-art SVG `<button>` koi sprite (`DriftingKoi`, `aria-label="Open plan: <name>"`) in 4 country-cycled palette patterns (`vermilion`, `harbour`, `teal`, `gold`), fixed size (no ranking signal), name tag, and status lamp (vermilion + `"Check again"` if a cited source changed since save). Koi pause on hover/focus and stand on a static grid under `prefers-reduced-motion: reduce`.
     - **Right column — Frosted Dark-Glass Numbered Plan Cards (`#0F1117`):** Bordered numbered plan cards with glowing coloured left accent bars, search/country filter, `"New plan"`, quiet `"List view"` toggle, empty state (`"No plans yet."` + `"Start"`), and `"Delete my data"`.
7. **Screen 9 (`/plans/[id]`) — Per-Plan View & 3-Part Plan Reviewer:**
   - Displays static 7-character pixel crew row with snapshot lamps, the 6 dark-glass output tabs (`Check`, `To do`, `Timeline`, `Costs`, `Documents`, `Community`), quiet `"Back to pond"`, quiet `"Delete plan"` (with confirm dialog `"Delete this plan?"` / `"Delete"` / `"Keep"`), and the Flying Pixel-Koi Chatbot with ready chip `"Review this plan"`.
   - **Plan Reviewer (`POST /api/review`):** Streams SSE `OfficeEvent` frames (parsed by `FlyingChatbot.tsx` with deterministic local fallback) comparing the saved plan snapshot against the current dataset, `data/changes.json`, and `today: "2026-11-20"` in 3 deterministic parts first:
     1. **Changed:** Official sources or cycle dates that changed since the plan was saved (`"Nothing changed."` if none).
     2. **Missing:** Unmet or unknown requirements and undone to-do items ordered by timeline date.
     3. **Next:** The nearest dated step on the timeline.
   - Model (or deterministic template in no-key mode) only rephrases the 3 deterministic parts, never states eligibility or percentage scores, and offers Diff-card proposals with Apply/Undo.
8. **About (`/about`) & Component Workbench (`/dev/components`):**
   - `/about` renders all 33 rows of `data/status.json` verbatim inside a dark pixel-art frame header, with dataset version/hash, `0 of 68 rules verified by a person`, AI & Sorting Crew disclosures, UU PDP privacy summary, and `"Delete my data"`.
   - `/dev/components` showcases `TopBar`, the dark pixel-art palette token grid, the ONE `48px` button system, 6 `24x24` pixel-art tab emblems, pixel koi sprites, pixel agent characters, and pixel Sorting Crew primitives.

---

## Historical baseline (Superseded by Section 0 / my critic.md)

> **Historical Note (2026-11-20):** Sections 1 through 21 below document the original legacy Harbour Sorting Hall, postage-stamp cards, postmark thump choreography, and 8-section declaration slip. They are preserved as historical design research and baseline record. Where any section below conflicts with **Section 0** or `my critic.md`, **Section 0 wins**. **Exception:** Section **7.1 (`Sorting Crew: the edit animation`)** remains active in Overseas on Screens 5/6 and 9, using the Dark Pixel-Art palette tokens.

## 0v1. The legacy brief, as the user originally wrote it (kept verbatim)

> 1. desain theme: global old postage stamp, like this: ![alt text](../reference/images/image.png) ![alt text](../reference/images/image-1.png)
>
> 2. the concept of this app, i would like like agent office but with different concept and different assets [like probably the concept not office but globe, etc -> find the best one] [must macth with the theme] ![alt text](../reference/images/image-2.png)
>
> 3. i dont want like common web like https://boundless-rouge.vercel.app/, i want my app is like agent office so alot interesting [if you have an desain idea to add concept that match just add it]
>
> 4. landing page -> parralax
>
> DO SOME DEEP RESEARCH FOR THE BEST WEB DESAIN FOR THIS APP

Extra constraints from the project contract: Product name **Overseas**; world metaphor **the Overseas Post Office**; seven agent ids fixed (`postmaster`, `inspector`, `planner`, `cartographer`, `community`, `telegraphist`, `examiner`); verdict codes `met | partly | not_met | unknown | not_applicable` with UI labels Met / Partly met / Missing / Unknown / N/A; never present "eligible" as certainty; no LLM-generated percentage match; English documents; **prototype UI language English only** (handbook rule 1; strings are i18n-ready, section 13); prototype-first; no copying of the reference stamp sheet or of any national stamp art.

**The user's four requirements are prototype core, not optional polish:** (1) stamp theme, (2) an agent-office-like world with a different concept, (3) not a common website, (4) parallax landing. Cut line A2 (section 17) protects them: under time pressure the Hall and the hero ship as static illustrations, the theme is never cut.

Also from the STACK 2026 handbook: theme "Agent of the Ocean: Vibing Beyond the Code". Final-phase rubric weights relevant here: Functionality 30, Usability/Accessibility 10. Design rule that follows from this: **no function may live only in the artwork.** Every action in the world is also reachable in a plain list view (section 12).

## 1. Design in one page

**Idea.** Overseas is a harbour post office. Every scholarship is a postage stamp. Your profile is a dossier (a wrapped parcel with an airmail border). Seven clerks sit at seven desks in a sorting hall; your dossier travels between them through pneumatic tubes. When a clerk finishes checking a requirement, they strike a postmark on it. Through the hall windows you see ships and airmail planes on the harbour — the ocean of the STACK theme.

**Why it is not a common web page.** The home screen after the landing page is a living illustrated room with a docket bar (task), a staff roster (agents and their states), a dossier drawer (profile) and clickable desks, as in the Agent Office reference (`image-2.png`). The landing page is a parallax descent from the harbour into the hall. Unlike Agent Office: the world is a hand-drawn engraved-style scene (not voxel 3D), the clerks are original characters, and the metaphor (mail sorting, postmarks, albums, routes) carries product meaning rather than being skin.

**The one memorable thing** (spend boldness here, keep everything else quiet): **the postmark**. Every verdict is a physical-looking, date-stamped ink mark struck onto a perforated stamp, with a short thump animation. Perforated edges, engraved lettering and sepia paper are supporting texture.

**What is dictated by the brief, not chosen (stated openly).** The warm cream paper + serif look comes from the reference stamp sheet and the user's requirement. That palette is also a common AI-design default, so the identity is carried by: harbour navy chrome, pixel-font UI chrome, the isometric room, the postmark interaction, and an accent (airmail vermilion `#A63D2B`) that is not the terracotta default.

## 2. Research findings and the decision each drove

Access date for every URL: **2026-11-20**. "Read" = page text fetched in this session. "Search" = seen only in search results/snippets, not opened (treated as lower confidence). `[VERIFY]` = must be checked before it is relied on.

| # | Topic | What was studied (source) | Confidence | Decision it drove |
|---|---|---|---|---|
| R1 | Stamp anatomy | Denomination is the printed value, "the most important element of a design" per one glossary; vignette = central picture, frame = border; intaglio/recess printing indents the design into paper. Stanley Gibbons glossary https://legacy.stanleygibbons.com/collecting-stamps/dispatches/beginners-guide-to-philatelic-terms ; Vignette (philately) https://en.wikipedia.org/wiki/Vignette_(philately) ; USPS glossary https://webarchive.library.unt.edu/web/20130218161546/http://about.usps.com/corporate-social-responsibility/philatelic-glossary.htm | Search | Stamp card = frame + vignette + country name + denomination numeral. Our denomination = **number of encoded rules** for that scheme (a real number a student can check in the data), with a separate caption "N verified by a person"; not money. Engraved-look hatching in the vignette. |
| R2 | Perforation and cancels | Perforations are rows of holes measured in holes per 2 cm; a postmark records place and date; a cancellation is applied across the stamp to prevent reuse (same glossaries as R1). | Search | Perforation = CSS radial-gradient holes. Postmark = circular date stamp with place + date. **Trap noted:** in philately a cancel means "used/voided". So a Met verdict must never look voided: we never print "CANCELLED"; each verdict gets its own mark shape + literal label (section 9.2). A closed application cycle is the only thing drawn as "used stamp" (wavy killer bars). |
| R3 | The reference sheet | Colours were measured from `image.png` (k-means and region medians, Pillow): paper `#F5EAE3`, parchment `#E3D0B7`/`#D8C4A9`, sepia ink `#584A3B`, sage `#6A6C4E`, navy `#36424B`, dusty rose `#C98A7A`, brick `#853D2E`, mustard `#D1B589`, teal-grey `#345053`, plum-grey `#4E4050`. | Read (own measurement) | Palette tokens (section 8.1) derive from these, then are darkened where text needs 4.5:1. |
| R4 | Agent Office and similar | The user's screenshot `image-2.png`: isometric voxel office, name labels over agents, bottom roster of agent cards with state, top task bar, left file tree. Open-source relatives: "Pixel Agents" turns terminal agents into pixel characters in an office rendered with **Canvas 2D** https://github.com/pablodelucca/pixel-agents ; others: https://github.com/Mgpixelart/pixel-agent-desk , https://github.com/neomatrix25/pixel-office-openclaw | Read (image) / Search (repos) | Keep the four structural ideas (spatial room, name labels, roster bar, task bar). **Do not** render the world in canvas: canvas content is invisible to screen readers and gives no focus ring. We use SVG art with real HTML `<button>` hotspots. |
| R5 | Game-UI theory (diegetic vs not) | Four classes: non-diegetic, diegetic, spatial, meta; over-reliance on diegetic UI limits what you can show. https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits ; https://www.toptal.com/designers/ui/game-ui | Search | Hybrid: the room and objects carry state (diegetic); dense data (rules, sources, costs) lives in plain panels (non-diegetic) styled as paper. Habbo/Stardew-style rooms: **no source found**, so no claim is made about them; they are uncited inspiration only. |
| R6 | Scroll-driven animation tech | `animation-timeline: scroll()/view()` is Baseline Newly available; Firefox 159 enabled it by default. web.dev "New to the web platform in October" https://web.dev/blog/web-platform-10-2026 (Read: quote "With support in Chrome, Safari, and now Firefox 159, scroll-driven animations are Baseline Newly available."); MDN `animation-timeline` page shows a "Baseline 2026: Newly available" banner (read by the reviewer, 2026-11-20). Mozilla intent post https://groups.google.com/a/mozilla.org/g/dev-platform/c/uLZPrpA5Ic0 (Search). caniuse was not opened. Own test: Chromium 158 under Playwright, three layers with `animation-timeline: scroll(root block)` moved by -30/-81/-161 px at 0.8 viewport scroll; the viewport height and `--k` values of that test were not recorded and the numbers do not scale with the shipped k (.15/.35/.55), so the test must be re-run with the shipped values (section 20). | Read (web.dev, MDN banner); caniuse not opened; own test needs re-run | **Main parallax mechanism = CSS scroll-driven animations**, transform/opacity only, wrapped in `@supports` and the motion gate of section 5.2. Fallback = static layered scene. "Newly available" is not "widely available": users on Firefox before 159 or older iOS get the static fallback, which is designed (5.6) and screenshot-tested. |
| R7 | GSAP / Motion alternatives | GSAP standard license effective 2025-04-30: all of GSAP incl. former paid plugins free for commercial use, with prohibited use in no-code animation builders competing with Webflow. https://gsap.com/community/standard-license/ (Read); Webflow announcement https://webflow.com/blog/gsap-becomes-free (Search; direct fetch failed). Motion (Framer Motion) `useScroll` uses native ScrollTimeline where possible; LazyMotion can start near 4.6 kB (vendor claim) https://motion.dev/motion/scroll-animations/ ; https://motion.dev/docs/react-reduce-bundle-size (Search). | Read/Search | GSAP ScrollTrigger is **not** used (extra JS for what CSS now does). It is kept as a documented fallback only if a measured browser gap appears. Motion is used only for React state transitions (panel enter/exit) if the team already depends on it; otherwise CSS only. |
| R8 | Scroll-jacking | Front-End Checklist: overriding native scroll breaks touch, keyboard and reduced-motion behaviour; if custom scroll is essential, respect prefers-reduced-motion and offer a way to turn it off. https://frontendchecklist.io/rules/accessibility/scrolljacking ; Lenis docs: legacy.3.26+ respects reduced motion by default https://raw.githubusercontent.com/darkroomengineering/lenis/main/README.md ; Mozilla bug: smooth scrolling can be a migraine trigger https://bugzilla.mozilla.org/show_bug.cgi?id=1584859 (all Search). | Search | **No scroll-jacking, no Lenis.** Native scroll; pinned sections use `position: sticky`. Scroll only drives visuals; it never moves the user. |
| R9 | Reduced motion | `prefers-reduced-motion` (reduce / no-preference) is supported in all current browsers; "reduce" does not mean remove all animation. https://developer.mozilla.org/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion ; WCAG techniques C39 (CSS) and SCR40 (JS) https://www.w3.org/WAI/WCAG22/Techniques/css/C39.html ; SC 2.3.3 is AAA https://w3c.github.io/wcag/understanding/animation-from-interactions.html ; Deque notes an on-page parallax toggle as a belt-and-braces option https://dequeuniversity.com/resources/wcag2.1/2.3.3-animations-from-interactions (Search). | Search | Two layers: OS setting honoured automatically **and** an in-page "Motion: Full / Reduced" switch. Reduced version is a designed layout (stacked static scenes), not a broken one. |
| R10 | WCAG 2.2 additions | Nine new criteria. AA: 2.4.11 Focus Not Obscured (Minimum), 2.5.8 Target Size (Minimum, 24x24 CSS px), 3.3.8 Accessible Authentication (Minimum); 2.5.7 Dragging Movements is AA; Level A and also in scope: 3.3.7 Redundant Entry, 3.2.6 Consistent Help. https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ (Read; levels of 3.3.7 and 3.2.6 per the reviewer's reading, `[VERIFY]` on the W3C page when applying) | Read | Sticky bars get `scroll-padding`; nothing needs dragging; hotspots and buttons are at least 44x44 px (above the 24 px AA minimum of 2.5.8); the dossier is entered once and pre-fills later slips (3.3.7); help links sit in the same Menu position on every screen (3.2.6); no login in the core flow, so 3.3.8 is trivially met. Section 12 lists the full set. |
| R11 | Core Web Vitals | "Good" thresholds at p75: LCP 2.5 s, INP 200 ms, CLS 0.1. https://web.dev/articles/defining-core-web-vitals-thresholds (Search; page dated 2025-05-07) | Search | Budgets in section 5.7. Numbers are targets until measured. |
| R12 | 3D vs 2.5D | three.js is roughly 140-170 kB minified+gzipped; tree-shaking helps little; react-three-fiber adds more. https://discourse.threejs.org/t/bloated-js-file/16176 ; https://current.gatsbyjs.com/blog/performance-optimization-for-three-js-web-animations (Search). Codrops: CSS 3D with clip-path faces forced repaints each rotation; pre-cut sprites fixed it. https://tympanus.net/codrops/2025/11/10/crafting-generative-css-worlds/ (Search; direct fetch of a sibling Codrops article returned 403). | Search | **No WebGL.** World = fixed isometric view built from pre-drawn SVG sprites, animated with CSS transforms only. No camera rotation (rotation is what forced repaints). |
| R13 | Keyboard and screen-reader access to spatial UIs | Roving tabindex for composite widgets, avoid `role="application"` except with full keyboard support, always give a non-map alternative (list/table). https://mn.gov/mnit/about-mnit/accessibility/maps/web.jsp ; https://www.uxpin.com/studio/blog/keyboard-navigation-patterns-complex-widgets/ ; https://mgifford.github.io/ACCESSIBILITY.md/examples/MAPS_ACCESSIBILITY_BEST_PRACTICES.html (all Search; no WAI-ARIA APG page checked) | Search | Stations are native `<button>`s in a labelled group, roving tabindex, **plus a first-class List view toggle**. `role="application"` is not used. |
| R14 | CSS perforation | Radial-gradient background with `round` tiling and a transparent circle gives perforations. https://css-tip.com/postage-stamp/ (Read); alternative via `mask` https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/shaped-cutouts (Search). | Read + own test | Snippet in section 8.5. I rendered it in Chromium; perforation, double drop-shadow and an SVG postmark all displayed correctly. Bug found in my first draft: postmark text overflowed the circle path; fixed by `textLength`, and the fixed version was re-rendered and fits the ring (section 8.5). |
| R15 | Pixel and engraved fonts | Pixelify Sans: SIL OFL 1.1, variable weight 400-700, designer Stefie Justprince https://fontsource.org/fonts/pixelify-sans/about (Read). Silkscreen: OFL, designer Jason Kottke https://fonts.google.com/specimen/Silkscreen/about (Search). IM Fell English: OFL 1.1, Regular + Italic available (only Regular is loaded, section 8.2), designer Igino Marini https://fontsource.org/fonts/im-fell-english/about (Read). Source Serif 4: Adobe, SIL OFL, variable weight + optical size https://en.wikipedia.org/wiki/Source_Serif_4 (Search). | Read/Search | Three families only (section 8.2). Silkscreen is rejected (basic Latin look, one designer's tiny web-graphics face). Glyph coverage for accented scheme names is `[VERIFY]`; rule: scheme names are always set in the serif, never in the pixel font. |
| R16 | Postal history for authentic motifs | Pneumatic tube mail: Philadelphia 1893, New York from 1897 to 1953, used mainly for telegrams and special delivery; one New York route cut from 40 to 7 minutes. https://postalmuseum.si.edu/exhibition/customers-and-communities-serving-the-cities-city-free-delivery/pneumatic-tube-mail ; https://www.smithsonianmag.com/history/when-a-labyrinth-of-pneumatic-tubes-shuttled-mail-beneath-the-streets-of-new-york-city-180983472/ (Search) | Search | Pneumatic tubes are the real-world carrier of the dossier between desks, and telegram typography is the real-world voice of the chat. Facts are used as colour only; the UI makes no historical claims. |
| R17 | Parallax craft | Layered parallax works best with a few clear layers, kept near the top of a page; a full effect on desktop and a reduced but still engaging one on mobile. https://studiomeyer.io/en/blog/scroll-storytelling (Search, weak source) | Search | Landing legacy = 5 layers desktop plus grain, 4 on mobile plus grain (section 5.2); the 8-layer version is cut line C. I did not find an authoritative award-winning case study with measurable numbers, so no performance figure is borrowed from one. |
| R18 | Isometric in SVG | An isometric transform is one matrix; canvas beats SVG at thousands of objects. https://www.petercollingridge.co.uk/explorations/svg-isometric-projection/ (Search) | Search | The scene is judged by **rendered path count**, not object count (section 4.2): at most 1,500 rendered elements, hatching as `<pattern>` fills. Hand-placed with a 2:1 projection. |
| R19 | Swarm Rebuild (edit animation reference) | The user's reference video (`20261120-0656-32.7754516.mp4`; the tab title "Swarm Rebuild" is visible in the frames). Public repository https://github.com/DhvanilPatel/swarm-cursors, README read through a summarising fetch tool: a Chrome extension that snapshots the live DOM into a blueprint and runs a small script per cursor; the README does not mention AI; it credits Joel Califa's Swarm site; it has no licence and asks that code not be reused without the author's consent. Web search found no page for the extension, its site or Joel Califa's site. | Read (summary only), search empty | **Sorting Crew** (section 7.1): the idea of a crowd of pointers replaying a page change is adapted; **no code, cursor art, layout or sound is used**; the effect replays an already committed change and is not computation. `[VERIFY]` the exact README wording, licence line and last commit date. |

**Not researched / no source found (so not claimed):** Habbo Hotel and Stardew Valley UI conventions; `image-rendering: pixelated` browser support (`[VERIFY]` on MDN before using it on sprite PNGs; the design does not depend on it because sprites are vector); Natural Earth licence for the wall map `[VERIFY]`; OpenStreetMap tile usage policy for the Leaflet map `[VERIFY]` (the first ring uses a static SVG world, no tiles).

## 3. Concept and world

### 3.1 Metaphor candidates and the decision

| Candidate | Fits stamps | Gives agents desks | Gives visible work | Cost | Verdict |
|---|---|---|---|---|---|
| Plain office (Agent Office clone) | no | yes | yes | low | Rejected: same concept, user asked for different. |
| Globe as home screen | yes | no | partly | high (3D or heavy 2D) | Rejected as home. Kept as a prop: the Chart Table globe for the `cartographer`. |
| Ship/harbour only | yes | no | partly | medium | Kept as view through the hall windows and landing scenery. |
| Airmail route map only | yes | no | partly | medium | Kept as the timeline ("postal route", section 9.6). |
| **Philatelic sorting hall by the harbour** (Overseas Post Office) | **yes** | **yes, 7 desks** | **yes: parcel, tubes, postmarks** | medium | **Chosen.** It is the only candidate where every product object has a natural physical twin and where agents "working at desks" is natural. |

Refinement of the contract's name: the building is **the Overseas Post Office, Harbour Sorting Hall**. "Post Office" is the product-level name; "Sorting Hall" is the room.

### 3.2 Object mapping (the world is the UI)

| Product object | World object | Visible behaviour | Real function behind it |
|---|---|---|---|
| Scheme (scholarship) | **Stamp** | Perforated stamp with country name (text), motif, denomination = number of **encoded rules** with the caption "N verified by a person" (section 9.1) | One `Scheme` record |
| Cycle status | **Stamp condition** | open = mint stamp; closed = used stamp with wavy killer bars over the picture only, plus the written line "Closed DATE"; expected = dashed outline "not yet issued"; unconfirmed = faint diagonal "Unverified" watermark | `Cycle.status` |
| Student profile | **Dossier** (wrapped parcel, airmail border, luggage tag) | Tags are added as fields are filled; carried through tubes | Profile object, kept local in the prototype |
| Requirement | **Slip** (small paper slip) | One slip per requirement; slips sit in the Sorting Rack | `Rule` |
| Seven areas | **Sorting Rack**, 7 pigeonholes | Labelled Eligibility, Academic standing, Tests, Experience, Documents, Commitments, Selection stages | Grouping by `area` |
| Verdict | **Postmark** struck on a slip | Mark shape + ink colour + literal label + check date | `met/partly/not_met/unknown/not_applicable` |
| Scheme summary | **Luggage tag** | Text only: "No blockers found against verified rules" / "Blocked" / "Needs info", plus a subline that states the reason (section 6.2 S4) | Scheme-level summary |
| Explain | **Inspector's notes** (paper drawer slides out of the bench) | Input, rule text, source link, verified-on date, rule version | Explain payload |
| Gap action | **Packing list** at the Packing Table | One card per Partly/Missing slip, with what changes the verdict | Planner output |
| Timeline | **Postal route** on the Telegraph Booth wall (route board) | Dated stops along a dashed route; a parcel marker sits at "today" | Deadlines + actions |
| Watchlist | **Stamp album** | Mounted stamps on hinged pages | Saved schemes |
| Chat | **Telegram** at the Postmaster's Counter | Telegram strips; a route chip shows which clerk was asked | Orchestrator chat |
| Costs and map | **Chart table with globe** and wall map | Static SVG world, cost table | Cost data + map |
| Document check | **Document Desk** with lamp and loupe | Checklist of the uploaded file against scheme criteria | Document review |
| Data freshness | **Lighthouse lamp** seen through the harbour window | Lamp label reads "Not yet verified by a person" until every rule in use has a `verifiedAt`; then "Rules last verified DATE" with the oldest date | `verifiedAt` |
| Ships and planes | Ambient decoration | Purely decorative, `aria-hidden`, pausable | none (labelled Simulated in spec §0.17) |

### 3.3 Hall layout map

Isometric 2:1 grid, 12 columns (c) by 9 rows (r). Screen position of a tile centre (the middle of the diamond): `x = 478 + (c - r) * 48`, `y = 190 + (c + r) * 24` in a 1100 x 760 design viewBox (tile 96 x 48 px). Check by arithmetic: c - r runs from -8 to 11, so tile centres span x = 94 to 1006 and tile edges span 46 to 1054, centred in the viewBox with a 46-unit margin each side; the lowest tile centre is y = 190 + 19 x 24 = 646 (bottom vertex 670, inside 760). The back wall rises from the r = 0 edge (its corner vertex is at x = 478, y = 166); the wall top edge is at y = 40 (design choice, adjustable at art time). An earlier revision used `x = 550 + ...`, which put the back-right corner 26 units outside the viewBox. Left wall runs along c = 0, back wall along r = 0. Foot-print is 2 x 1 tiles unless noted.

```
            BACK WALL (r = 0)                         
   +---------------------------------------------------------+
   |  [ROUTE BOARD wall: postal route, c3-7]  [SORTING RACK   |
   |                                           7 pigeonholes,  |
   |  TELEGRAPH BOOTH        POSTMARK PRESS    c9-11]          |
   |  (telegraphist) c4,r1   (shared) c10,r3                   |
 L |                                       VERIFICATION BENCH  | 
 E |  HARBOUR WINDOWS                       (inspector) c9,r2  |
 F |  (c0, r1-8: ships, planes,                                |
 T |   lighthouse lamp)       POSTMASTER'S COUNTER            |
   |                          (postmaster) c6,r4, bell,       |
 W |  DOCUMENT DESK           tube hub on ceiling above       |
 A |  (examiner) c2,r3                                         |
 L |                                       PACKING TABLE       |
 L |  CONSULAR WINDOW                      (planner) c9,r6     |
   |  (community) c1,r5                                        |
   |        CHART TABLE + GLOBE        STAMP ALBUM LECTERN     |
   |        (cartographer) c2,r7       c6,r7                   |
   +--------------------------------- DOOR (c11,r8) ----------+
```

Pneumatic tubes are overhead pipes (SVG polylines in screen space) that run from the **tube hub** above the Postmaster's Counter to each active desk. The dossier canister travels along them.

**Tube routes for the three core desks.** Screen-space polylines in the 1100 x 760 design units, computed from the grid formula above with a ceiling pipe line at y = 240. The hub sits above the Postmaster's Counter (c6 r4, tile centre (574, 430)) at (574, 240). A desk anchor is the tile centre of the first tile of its footprint, 60 units up for the prop height. These are design values, adjusted when the real props exist (`[VERIFY]` at step 6); spec §0.15 step 7 takes them as the fixed polylines of the three core desks.

| Desk | Anchor | Polyline from the hub |
|---|---|---|
| Verification Bench (Inspector, c9 r2) | (814, 394) | (574,240) (814,240) (814,394) |
| Packing Table (Planner, c9 r6) | (622, 490) | (574,240) (700,240) (700,490) (622,490) |
| Telegraph Booth (Telegraphist, c4 r1) | (622, 250) | (574,240) (622,240) (622,250) |

The canister takes **900 ms regardless of pipe length** (`--dur-travel`), moved with a `transform` along the precomputed points (never by animating the path `d`). Other desks have no tube until they are built.

### 3.4 Clerks (agents) and what each does visibly

All clerks share one body template, recoloured per role (cap colour, one held tool, one **emblem**, a 16 x 16 pixel glyph). **legacy has two poses: idle and working**, each a static `<g>` group toggled by a class from the real state (no frame animation); blocked = idle pose plus a flag prop, error = idle pose plus a torn-slip prop, shuttered = shutter sprite. A 2-frame typing loop is cut line C. Colour is only a secondary cue; the emblem and name are primary.

| Agent id | Display name | Desk (place) | Tool and emblem | Visible work (real state) | Real function |
|---|---|---|---|---|---|
| `postmaster` | **Postmaster** | Postmaster's Counter | Brass bell; emblem: seal | Reads the telegram; sends a canister up the tube to the clerk being asked | Orchestrator chat (second ring) |
| `inspector` | **Inspector** | Verification Bench | Loupe + perforation gauge; emblem: loupe | Dossier lands on bench; loupe moves along slips; postmark struck per slip | Rules engine verdicts (core) |
| `planner` | **Planner** | Packing Table | Twine and tape; emblem: parcel | Packing list cards appear, items are tied into the parcel | Gap-to-action (core) |
| `cartographer` | **Cartographer** | Chart Table + Globe | Dividers; emblem: compass | Globe turns to the chosen country; cost slip printed | Living cost + map (second ring) |
| `community` | **Consul** | Consular Window | Rubber stamp "Consulate"; emblem: pennant | Window opens, digest sheet slides out | Community, embassy, alumni digest (after prototype) |
| `telegraphist` | **Telegraphist** | Telegraph Booth | Key and paper tape; emblem: key | Paper tape feeds into the route board; stops appear along the route | Timeline, deadlines, reminders (core) |
| `examiner` | **Examiner** | Document Desk | Desk lamp + stamp pad; emblem: lamp | Lamp turns on; file is checked line by line | Document review (second ring) |

Each roster card carries a small text label (section 9.5): **Rules engine** for Inspector, Planner and Telegraphist (deterministic code), **AI assistant** for Postmaster and Examiner (they call a model); the Cartographer reads **AI assistant** only while its optional summary is switched on, otherwise **Rules engine** (spec §0.8; the optional summary panel carries its own "AI assistant" tag). Shuttered desks carry no label. The About page repeats the split. The clerk characters never imply a person reviewed anything (section 14, item 4).

The **Sorting Crew** (7.1) uses small **Runners**. Runners are decoration, not clerks: they have no role, no name, no desk and no state, and they never imply that a clerk or a person made an edit. The two-pose rule above is unchanged; the Postmaster does not change pose or roster state because a Sorting Crew play runs.

### 3.5 States (idle / working / blocked)

State is driven by real application events, not a timer.

| State | Roster label | Clerk pose | Desk cue | Trigger (real) |
|---|---|---|---|---|
| Idle | Idle | Seated, hands still | Lamp off | No task running for this agent |
| Working | Working | Typing / stamping / tying | Lamp on; slips move | A rules run or model call for this agent is in flight |
| Blocked | Waiting for you | Idle pose plus a paper flag with a question mark | Flag shows the missing input, e.g. "Needs: IELTS score" | Rule evaluated to `unknown` for lack of input, or a clarifying question is open |
| Shuttered | Not open yet | Desk with wooden shutter | Sign "Opens in a later version" | Feature status is Planned (second ring and beyond in the prototype) |
| Error | Problem | Clerk holds a torn slip | Red-brown tag with plain-language cause | A call failed |

**Honesty rule for animation timing.** The rules engine is local and nearly instant. The world must not add fake waiting to look busy. Instead, the **travel** of the dossier through the tube is a fixed 900 ms transition that makes the change of location legible; the clerk's "working" pose shows only while real work runs (if the work is instant, the pose is skipped and only the travel plays). The timing is for comprehension, never for pretending computation. Verdict data, the live-region announcement and the focus move are applied at t = 0 of the result; travel and thump are visual only and never gate data or announcements. The 900 ms travel plays on the first Send of a session only; later Sends show the postmarks without the travel (section 7). The Sorting Crew (7.1) follows the same rule: the confirmed change is committed at t = 0 and the animation only replays it.

### 3.6 Ambient life (small, pausable, meaningful where possible)

- Ships cross the harbour window on a 90 s loop; a plane crosses once per 60 s. Both are decorative: `aria-hidden="true"`, paused when the tab is hidden or the world is off screen (IntersectionObserver), and stopped by the Motion switch or the OS reduced-motion setting.
- A **Pause ambient life** control is always visible in the docket bar (the Hall has the only ambient motion). The landing's top bar carries the Motion switch only, because the landing has no auto-playing motion (its layers are scroll-linked and its ships are static, section 5.2); if looping motion is ever added to the landing, the pause control is added in the same change (WCAG 2.2.2 Pause, Stop, Hide, Level A: motion that starts automatically and lasts over 5 s needs a pause; confirmed on the W3C Understanding page by the reviewer, 2026-11-20). The wall clock is a static sprite so no other auto-updating content exists.
- Meaningful ambience: the lighthouse lamp (data freshness), the Route Board (deadlines), the roster (states). Everything else is quiet.
- No sound by default (section 11.4).

### 3.7 Concept extensions that fit the theme (added by the designer)

1. **Pneumatic tubes** as visible information flow (R16). Cheap (SVG paths), readable, and theme-true.
2. **Postmark date = check date** on every verdict, so a screenshot is self-dating (supports the "verified-on" honesty rule).
3. **Stamp album** with hinges, where saving a scheme is "mounting a stamp".
4. **Luggage-tag summary** instead of a score. No percentage match.
5. **Shutters** for unbuilt desks, a graceful, honest way to show Planned features.
6. **Lighthouse freshness lamp** for data age.

## 4. The world UI: structure and rendering

### 4.1 Screen frame (desktop 1280 x 800 reference)

```
+-----------------------------------------------------------------------------------+
| OVERSEAS Post Office  | Docket: Checking LPDP SHARE, step 2 of 5: Declare | Pause ambient |
| (pixel logo)          |                                             | List view | Menu |
+---------------+-----------------------------------------------------+-------------+
| DOSSIER       |                                                     | NOTES PANEL |
| (drawer 280)  |            THE HALL (isometric SVG scene)           | (drawer 360 |
| name tags     |   desks = buttons; nameplates in pixel font;        |  opens on   |
| field list    |   tubes overhead; harbour windows at left           |  selection) |
| [Edit]        |                                                     |             |
| Luggage tag   |                                                     |             |
+---------------+-----------------------------------------------------+-------------+
| STAFF ROSTER: [Postmaster] [Inspector] [Planner] [Telegraphist] [Examiner] [Cartographer] [Consul] |
+-----------------------------------------------------------------------------------+
```

| Agent Office element | Overseas element | Change and reason |
|---|---|---|
| Top task bar "Current task" | **Docket** | Shows the current real step (scheme, step n of m). Always text, never decoration. |
| Bottom roster cards (name, state) | **Staff roster** | Seven cards: emblem, display name, state label (Idle / Working / Waiting for you / Not open yet). Clicking a card moves focus to that desk. |
| Left file tree | **Dossier drawer** | Profile fields as luggage tags; edit in place. Collapsible. |
| Name labels above agents | **Nameplates** (HTML, not canvas) | Selectable, translatable, readable by screen readers. |
| "Give a task" button | **"Send dossier to Inspector"** primary button | Says exactly what happens. |
| Chunky pixel font | Pixelify Sans for chrome only | Section 8.2. |

**Hotspot geometry (fixes the 44 px claim).** The hall stage is **one wrapper element** with `aspect-ratio: 1100 / 760` that contains both the SVG and the button overlay. Zoom-to-station is a CSS `transform` on that wrapper, so art and buttons move together (no separate SVG group scale). Each button is positioned in percent of the wrapper and carries a transparent padded hit area so its rendered size is at least 44 x 44 CSS px at the smallest supported hall width (WCAG 2.2 SC 2.5.8 asks 24 x 24; our own rule is 44). Where padded areas of neighbouring desks would overlap, the nameplate (a real HTML label) becomes the larger target and the desk art becomes a secondary target. Layout rules that keep the hall wide enough: below 1440 px the **Notes panel is an overlay** (not a column) and the **Dossier drawer is collapsed to a 56 px rail**, so the hall is never narrower than 720 px on desktop (scale 0.65; a 2 x 1 tile desk of 192 x 48 units renders about 126 x 31 px, which is why the padding is needed; *estimate by arithmetic*). Playwright check, step 6: every hotspot `getBoundingClientRect()` is at least 44 x 44 at 1100, 1280 and 1440 px.

### 4.2 Rendering technique (decision)

- **One inline SVG**, `viewBox="0 0 1100 760"`, as the scene, inside the stage wrapper of 4.1. Layers in order: wall and floor, props (SVG `<symbol>` sprites referenced by `<use>`), clerks, tubes, canister, postmarks.
- **Complexity budget is rendered path count, not object count.** Hatching is an SVG `<pattern>` fill defined once per angle and density, never individual lines. At most **1,500 rendered `<path>`/`<rect>`/`<circle>` elements** in the hall SVG, counted by the build script (the earlier "under 120 nodes" counted props and hid the real cost).
- **HTML overlay**: for each station a `<button>` positioned in percent coordinates of the wrapper (4.1), plus HTML nameplates. This gives focus rings, native semantics, text scaling and translation for free.
- **Animation**: CSS `transform` and `opacity` only. Poses are static groups toggled by a class from the real state (no `steps()` sprite swap). No camera rotation, no filters in motion, no canvas, no WebGL (R12).
- **Zoom to station**: on selection the stage wrapper scales 1 to 1.25 toward the desk in 280 ms and the notes panel opens. Instant under reduced motion. `[VERIFY]` zoom frame rate on a mid-range Android tablet in the 768-1099 px layout; if it drops below 30 fps the zoom becomes a 120 ms crossfade.
- **Layer discipline**: static art in one `<g>`, `will-change` unset (never blanket `will-change`); only the active clerk, canister and postmark layers animate.
- `[VERIFY]` measure paint time on a mid-range Android; if scene repaint exceeds budget, bake the static layer to one WebP/AVIF and keep only the animated groups as SVG.

### 4.3 Responsive behaviour

| Width | Behaviour |
|---|---|
| >= 1440 px | Full three-column layout above (dossier drawer 280, hall, notes 360) |
| 1100-1439 px | Hall plus 56 px dossier rail; Notes panel and dossier drawer open as overlays; the hall is at least 720 px wide |
| 768-1099 px | Dossier drawer and Notes panel are overlays; roster scrolls horizontally |
| < 768 px | **The world degrades to cards.** A static illustrated header (the hall illustration cropped, one image) sits above a vertical list of station cards (same content as List view). The dossier is a bottom sheet; the roster is a horizontal chip strip; panels are full-screen sheets. The isometric scene is not interactive on phones. |

**Test matrix (Playwright screenshots and layout assertions).** Viewports: 320 x 568, 375 x 667, 390 x 844, 667 x 375 (landscape phone), 768 x 1024, 1024 x 768 (tablet landscape, inside the 768-1099 band), 1100, 1280, 1440. At each: no horizontal page scroll; every control at least 44 x 44 CSS px (24 x 24 is the absolute floor); content readable with the browser default font size set to 200 percent (text-only zoom). A landscape phone (about 375 px tall, condition `max-height: 500px` and `pointer: coarse`) uses the card layout too, and the Docket and roster together take at most 25 percent of the viewport height (proposed limit, `[VERIFY]` by screenshot). Hover-only styling is wrapped in `@media (hover: hover)`; on touch nothing appears on hover only (5.3 B3, 9.1).

### 4.4 Keyboard path through the hall

1. Skip links: "Skip to hall", "Skip to list view", "Skip to docket". Skip links also appear on `/`, `/about` and List view, not only in the Hall.
2. Tab enters the hall group once; **arrow keys** move between stations in **roster order, not geometric order**: Postmaster, Inspector, Planner, Telegraphist, Examiner, Cartographer, Consul, then places: Stamp Album, Sorting Rack, Harbour Window. Up/Left = previous, Down/Right = next; Home/End jump to first/last. This order is used everywhere (wireframe, roster, keyboard).
3. Enter or Space opens the station panel; Esc closes it and returns focus to the station. Key help opens from a visible **Keyboard help** button and from `?` only while focus is inside the hall group (WCAG 2.1.4 Character Key Shortcuts).
4. The roster is a second tab stop with the same order; activating a roster card equals selecting that station.
5. Shuttered stations are focusable and announce "Not open yet, planned for a later version" (they are not dead controls).

## 5. Landing page: the parallax descent

### 5.1 Concept

The page **is a stamp**: a perforated frame fills the viewport; the scroll pulls the viewer through the stamp's window, down from the dawn harbour, across the quay and into the hall (a "camera dolly" built from scaling layers). Parallax carries meaning: depth = journey from "scattered requirements" to "one ordered hall".

### 5.2 Layer stack (hero)

**legacy scope (time-boxed, section 11.7): desktop L0, L2, L4, L6, L7 (5 layers) plus grain L8; mobile L0, L4, L6, L7 (4 layers) plus grain, with L0 as CSS only.** The full 8-layer set is cut line C. **Static fallback (cut line A2): the same layers as one static composition**; the hero then has no scroll-linked motion but is still the layered stamp-frame harbour scene.

Hero structure: a section of height 700 svh containing one `position: sticky; top: 0; height: 100svh` **stage** (`svh`, with a `vh` line before it as fallback, so that mobile browser toolbars do not cut the bottom of the stage; `dvh` is not used because it resizes during scroll and would make a scroll-linked scene jitter, reasoning only); all layers are children of the stage. Speed factor `k`: a layer moves `k x 40svh` upward over the first 100 svh of scroll (k = 0 stays put; larger k moves faster, i.e. nearer). L7 is **not** sticky: its k is 1.0, and the perforated frame is a separate non-animated overlay above the stage.

| Layer | Content | z | k | legacy desktop | Mobile legacy | Size budget |
|---|---|---|---|---|---|---|
| L0 | Sky gradient (parch to pale ochre), dawn sun disc | 0 | 0 | yes | yes | CSS only |
| L1 | Far clouds, engraved hatch lines | 1 | 0.08 | C | no | 6 kB |
| L2 | Horizon and sea band with wave lines | 2 | 0.15 | yes | no | 8 kB |
| L3 | Distant ships (3 silhouettes) | 3 | 0.22 | C | no | 5 kB |
| L4 | Headland with lighthouse (lamp = freshness motif) | 4 | 0.35 | yes | yes | 10 kB |
| L5 | Airmail plane: x-travel tied to scroll | 5 | y 0.3 | C | no | 4 kB |
| L6 | Harbour wall, crates, bollards, gulls | 6 | 0.55 | yes | yes | 14 kB |
| L7 | Foreground quay and headline panel (the perforated frame is a separate static overlay) | 7 | 1.0 | yes | yes | 8 kB |
| L8 | Paper grain overlay (pre-rendered tile, fixed) | 8 | 0 | yes | yes | 8 kB |

Hero art total target under 70 kB over the wire (target, not measured). The hero scene is inline SVG in the HTML (not a lazy image, not a CSS background injected by JS), so it is discovered early.

Snippet (structure and keyframes follow the review; the earlier version rendered in Chromium 158, **this revision has not been re-rendered and now uses `svh`**, `[VERIFY]` in step 8):

```css
.hero  { height: 700vh; height: 700svh; }
.stage { position: sticky; top: 0; height: 100vh; height: 100svh; overflow: clip; }

@supports (animation-timeline: scroll()) {
  @media (prefers-reduced-motion: no-preference) {
    :root:not([data-motion="reduced"]) .layer {
      --k: 0;
      animation: drift linear both;
      animation-timeline: scroll(root block);
      animation-range: 0 100svh;
    }
    :root:not([data-motion="reduced"]) .l1 { --k: .08 }
    :root:not([data-motion="reduced"]) .l2 { --k: .15 }
    :root:not([data-motion="reduced"]) .l3 { --k: .22 }
    :root:not([data-motion="reduced"]) .l4 { --k: .35 }
    :root:not([data-motion="reduced"]) .l6 { --k: .55 }
    :root:not([data-motion="reduced"]) .l7 { --k: 1 }
    :root:not([data-motion="reduced"]) .l5 { animation-name: plane }  /* x-travel, replaces drift */
    @keyframes drift { to { transform: translateY(calc(var(--k) * -40svh)); } }
    @keyframes plane { to { transform: translateX(70vw) translateY(-12vh); } }
  }
}
/* Fallback and reduced motion: layers are simply static; nothing else to write. */
```

**Beat ranges** (own proposal derived from the storyboard of 5.3; the same root timeline, `animation-timeline: scroll(root block)` declared after the `animation` shorthand, ranges in `svh` offsets from the top of the page; `[VERIFY]` in Firefox and Safari at step 8b: MDN lists `<length-percentage>` for `animation-range` but shows no `scroll()` example, https://developer.mozilla.org/en-US/docs/Web/CSS/animation-range, read 2026-11-20):

| Beat | `animation-range` | What is scroll-linked |
|---|---|---|
| B0 layers | 0 to 100svh | `drift` of the snippet above |
| B3 into the hall (legacy) | 300svh to 430svh | opacity of the static room from 0 to 1 over the harbour scene |
| B4 the postmark | 430svh to 530svh | postmark `transform` (scale 1.15 to 1) and `opacity`; the mark is fixed at the end of the range |
| B6 the album and the CTA | 620svh to 700svh | CTA stamp settles with `transform` and `opacity`; no loop |

Playwright check at step 8b: scroll to the start of each range and one range-length later, and assert that the computed `transform` or `opacity` of the beat's element differs between the two positions.

The Motion switch sets `data-motion="full|reduced"` on `<html>` and stores it in localStorage (try/catch). A small first-party script file in the document head (about 0.3 kB, not animation JS, so the 0 kB animation-JS target holds; an external file and not an inline script, so that the strict Content-Security-Policy of the spec, `script-src 'self'` without nonces, holds and the landing stays static) reads it before first paint to avoid a flash of full motion. **The OS reduce setting always wins**: if the OS says reduce, "Full" is not offered. The switch is a visible control in the landing's top bar and in the Docket.

### 5.3 Scroll storyboard (desktop about 7 viewport heights, mobile about 4.5)

| Beat | Scroll | Scene | Copy (final wording) | Motion (what moves and why) |
|---|---|---|---|---|
| B0 Harbour at dawn | 0-1 vh | Hero stamp frame over the harbour | H1: "Know what each scholarship asks, before you apply." Sub: "Overseas checks your profile against each scholarship's published requirements and shows what you still lack." Buttons: **Enter the post office** (primary, goes to `/hall`), **Go straight to the quick check** (secondary, goes to `/hall?place=drawer` with the S1 hint cards skipped and the heading "Choose a stamp to check"), text link **Open List view** (goes to `/hall?view=list`) | Layers drift (the only motion on first view; one orchestrated moment). Nothing animates on load. Static in cut line A2. |
| B1 Loose letters | 1-2 vh | Requirement notes scattered across the quay, drifting at 3 speeds. **Cut line C** | "Requirements sit on dozens of sites and guideline documents." Evidence line: "37 of 54 (68.5 %) Indonesian students said information is scattered (non-random, self-reported sample, 7-9 November 2026)." (from the submitted abstract; the percent appears in marketing copy only, never in a rule or verdict) | Notes converge toward a pile as you scroll (meaning: scattered becomes one pile) |
| B2 The dossier | 2-3 vh | A parcel arrives at the quay by boat; tags attach | "Your profile travels as one dossier: age, GPA, test scores, experience." | Tags attach one by one, scroll-linked (`view()` timeline per tag) |
| B3 Into the hall | 3-4.3 vh | Dolly through the hall door; the isometric room is revealed with seven clerks | "Seven clerks, one job each." Focus or hover on a clerk shows its role in one line (buttons on the landing too). On touch (`hover: none`) a tap on the clerk button opens the line and a second tap, Esc or a tap outside closes it. The role line is dismissible with Esc, hoverable and persistent (WCAG 1.4.13); nothing appears on hover only | legacy: a scroll-linked crossfade (opacity, range in 5.2) into the static room. Stretch: far wall scales 1 to 1.15, near props scale 1 to at most 1.4 (higher scale blurs; the layer is rasterised at its maximum scale with `will-change: transform` only while in range; `[VERIFY]` sharpness by screenshot) |
| B4 The postmark | 4.3-5.3 vh | A stamp slides under the press; postmark lands | "Each requirement gets a verdict you can open and check." Example label: **"Example with synthetic data"** | Press thump tied to scroll position, 220 ms equivalent; on stop, the mark is fixed. Pinned with `position: sticky` for one viewport. |
| B5 The route | 5.3-6.2 vh | Dashed airmail route across a world outline, 4 stops | "Deadlines and preparation steps become one route." | Route line draws (`stroke-dashoffset` scroll-linked); stops pop as reached |
| B6 The album + enter | 6.2-7 vh | Open stamp album, CTA stamp | "Mount the stamps you care about. Come back when a rule changes." Button: **Enter the post office** | CTA stamp perforation only; no looping motion |
| Footer strip | after | Plain text, three facts | "Prototype. All demo data is synthetic. Rules show their source and the date they were verified. AI assists parts of this app; see how." | none |

All beats keep native scroll; sticky sections are at most 1 viewport tall of pinned time (so keyboard users can always page through). Each beat also exists as plain headings + text, in DOM order, so the page reads correctly with CSS animations removed. **legacy beats: B0, B3 (crossfade), B4, B6. B1, B2 and B5 are cut line C.** The landing is a Server Component with one small client island for the Motion switch, the ambient pause and the clerk role buttons (inside the 60 kB budget).

### 5.4 Technology decision

| Option | Verdict | Reason |
|---|---|---|
| CSS scroll-driven animations | **Chosen** | Runs off main thread where possible, zero JS, Baseline (R6), degrades to static by design |
| GSAP ScrollTrigger | Fallback only | Free since 2025-04-30 (R7) but adds JS for what CSS now does |
| Motion `useScroll` | Not for landing | Uses native ScrollTimeline where possible but adds React runtime cost on a page that needs none |
| Lenis / smooth scroll | **Rejected** | Scroll-jacking risks (R8) |
| three.js / R3F | **Rejected** | 140-170 kB+ and no screen-reader tree (R12) |
| Video background | **Rejected** | Heavy, not scroll-linked, poor reduced-motion story |

Support note: "Baseline Newly available" is not "widely available". Firefox before 159 and older iOS get the designed static fallback (5.6), which is screenshot-tested like the animated page.

### 5.5 Mobile fallback

At under 768 px (or `pointer: coarse` with under 900 px): 4 layers, amplitude halved (`--k` x 0.5), no sticky pinning except B4 (shortened), B3 dolly replaced by a plain crossfade into a static room image, total scroll about 4.5 viewport heights. Hit areas stay at least 44 px. Viewport units are `svh`: phone browser toolbars change the viewport height while scrolling, and `100vh` on a phone equals the large viewport, so the bottom headline panel could sit under the toolbar on first view. `[VERIFY]` by iOS Safari and Android Chrome screenshots with the toolbar expanded.

### 5.6 Reduced-motion version (a designed layout, not a stripped one)

When the OS asks for reduced motion **or** the user sets Motion: Reduced (switch in the landing's top bar and the Docket; mechanism in 5.2): every layer is static; each beat becomes a stacked illustrated panel with its copy beside it; the postmark is shown already struck; the route is shown fully drawn; no scaling dolly, no scroll-linked anything. Crossfades of 120 ms are allowed for state changes the user causes. The reduced page must be checked by screenshot as a first-class design, and it is the same layout as the cut line A2 static hero.

### 5.7 Performance budget (targets, to be measured with Lighthouse and WebPageTest before any claim)

| Metric | Target | Source of threshold |
|---|---|---|
| LCP (mid-range phone, 4G) | at most 2.5 s, aim 2.0 s | R11 |
| INP | at most 200 ms | R11 |
| CLS | at most 0.1 (every image/SVG has width/height or aspect-ratio; fonts use size-adjusted fallbacks) | R11 |
| Landing JS (gzip) | at most 60 kB beyond the Next.js runtime; aim for 0 kB of animation JS | own target |
| World route JS (gzip) | at most 180 kB incl. React; no animation library unless it replaces more code than it adds | own target |
| Hero art over the wire | at most 70 kB | own target |
| Fonts (woff2) | landing at most 125 kB, `/hall` at most 175 kB (adds latin-ext); `font-display: swap`, hero font preloaded. Basis: Source Serif 4 `wght` axis only, roman (about 51 kB), IM Fell English Regular (about 60 kB), Pixelify Sans latin (about 12 kB), sum about 123 kB; latin-ext adds about 42 + 8 kB. Sizes from Fontsource packages via jsDelivr as read by the reviewer on 2026-11-20; replaced by measured numbers at scaffold time | own target |
| Total art in the world sprite sheet | at most 150 kB (SVG, SVGO-minified, gzip) | own target |

Rules: hero is inline in HTML, never lazy; below-fold art lazy-loaded; no third-party script blocks render; animate only `transform` and `opacity`; no `filter`/`backdrop-filter` in motion; paper grain is a pre-rendered tile (never a live `feTurbulence`).

LCP element: the H1 text (IM Fell English); that one font file is preloaded and the size-adjusted fallback keeps the swap shift small; test with the font throttled. **Performance gate:** from step 0, `pnpm perf` runs Lighthouse (mobile preset, simulated slow 4G) on `/` and `/hall` against a committed `budget.json` (landing JS gzip, hall JS gzip, fonts, total art, CLS 0.1) and fails the build above it; the output is a printed table, not a claim (`[VERIFY]` the Lighthouse budget flag names against the installed version); WebPageTest and a real mid-range Android remain the evidence at step 9. **Containment:** the Stamp Drawer list and the footer strip use `content-visibility: auto` with a measured `contain-intrinsic-size`; the hero and its beats do not (their layers are scroll-linked); the Hall zoom wrapper has `contain: layout paint`. `[VERIFY]` browser support and that find-in-page and keyboard navigation still reach content that `content-visibility` skips.

## 6. Information architecture

```
/                      Landing (parallax; static hero in cut line A2)
/hall                  The Hall (world view)       <-> /hall?view=list  (List view, same data)
  station: inspector   Quick check (S3) -> Verdicts (S4) -> Explain (S5)
  station: planner     Packing list (gap actions)
  station: telegraphist Postal route (timeline)
  place:   album       Stamp album
  place:   drawer      Stamp Drawer (browse the 15 shipped schemes) used to choose a scheme
second ring (shuttered until built):
  station: postmaster  Telegram chat
  station: examiner    Document Desk
  station: cartographer Chart Table (costs + map)
ring 3 (shuttered): station: community  Consular Window
/about                 Status, data sources and accuracy roll-up, AI use, privacy and data, non-affiliation, accessibility statement (9.13)
/dev/components        Dev only. Not in navigation or sitemap; returns notFound() unless OVERSEAS_DEV_PAGES=1 is set (preview deployments set it for the axe run, production does not); noindex. Used for the components page (build step 1).
```

**URL contract** (all are query parameters on `/hall`, so Back works and a link can be shared):

| Parameter | Values | Effect |
|---|---|---|
| `view` | `list` | List view (peer of the Hall) |
| `place` | `drawer`, `album` | Open the Stamp Drawer or the Stamp album |
| `station` | `inspector`, `planner`, `telegraphist` (+ shuttered ids) | Open that desk's panel |
| `scheme` | scheme id | The stamp being checked |
| `step` | `declare`, `verdicts` | With `station=inspector`: S3 or S4. Send pushes a history entry, so Back from the verdicts returns to the slip with answers kept |
| `why` | rule id | Opens Inspector's notes for that rule. Pushes a history entry; Esc and Close pop it |

Example: `/hall?station=inspector&scheme=lpdp-share&step=verdicts`. `step=verdicts` without a saved check shows the empty state "No check yet" (9.7). **An unknown `scheme` shows the inline notice "That stamp was not found: `<id>`. [Open the Stamp Drawer]"; an unknown `place` shows "That place was not found. [Open the Stamp Drawer]"; an unknown `why` for a known stamp keeps the verdicts visible and shows "That rule was not found. [Close]" above them. Notices use `role="status"`, and nothing ever shows a blank page.** The URL carries only ids and view names (`view`, `place`, `station`, `scheme`, `step`, `why`): dossier values never appear in a URL, query string, hash or log line. The Docket step (9.5) is derived from this URL state, never from a timer. Every route is also reachable from the List view and by plain links.

### 6.1 Prototype core flow (screens)

`S0 Landing -> S1 Enter -> S2 Hall -> S2b Stamp Drawer -> S3 Declaration slip -> S4 Verdicts -> S5 Explain -> S6 Gap actions -> S7 Route -> S8 Album`

### 6.2 Wireframes (desktop; mobile follows section 4.3)

The values in the S3 to S6 wireframes are **demo dossier D1** (synthetic: born 1996-04-10, age 30 on 2026-12-31 against a limit of 35, IELTS 6.0 taken 2024-03-02). The spec (§0.2 item 2) keeps two named dossiers: **D1** is this persona and is the fixture for screenshots and the usability test; **D2** (born 1990-12-31, age 36 on 2026-12-31, limit 35) is the blocked-age persona of the demo script (spec §0.19, 2:15-4:30) and of golden case G-AGE-2, so the live demo shows a Blocked tag and then a change of birth date. The S4 wireframe below therefore shows D1 (Met on age); with D2 the age row reads Missing with the reason line "You entered 1990-12-31, age 36 on 2026-12-31. Limit: 35." and the luggage tag reads Blocked once the rule is verified. Both live in `data/fixtures/profiles/`.

**S1 Enter (first visit only, 3 hint cards, skippable, never repeats once dismissed)**
```
+---------------------------------------------------------------+
|  Welcome to the Harbour Sorting Hall                          |
|  1 Choose a stamp at the Stamp Drawer.                         |
|  2 Answer only what that stamp asks.                           |
|  3 Send your dossier to the Inspector.                         |
|  [Show me the hall]   [Open List view]   [Do not show again]   |
+---------------------------------------------------------------+
```
Under 768 px the primary button reads **Choose a stamp** and the second button is hidden: the isometric scene is not interactive on phones (4.3) and the card layout already is the List view. On desktop the buttons are as drawn.

**S2b Stamp Drawer (first interactive screen, choose a stamp)**
```
+-- Stamp Drawer ------------------------------------ 9 of 15 stamps (live) --+
| Level: [S2] [S3]   Destination: [Australia] [UK] ...   Condition: [Open] [Closed] ... |
| Active filters: Condition Closed        [Clear filters]                     |
| [stamp][stamp][stamp][stamp]   sorted: Open, Expected, Unconfirmed, Closed, then name |
+----------------------------------------------------------------------------+
 Select a stamp -> stamp sheet panel: condition, dates, "12 rules encoded, 0 verified by a person",
 primary button [Check this stamp]
```
Cards are `<button>`s in a list (no carousel). Filters are three labelled groups of toggle buttons plus "Clear filters"; each active filter is also written as text; the result count is a live region ("9 of 15 stamps"). Empty: "No stamp matches these filters. [Clear filters]". Loading: "Opening the Stamp Drawer." Error: "The stamp list could not be read. The data file is missing or damaged. [Reload]".

**S3 Declaration slip (Inspector's desk; no account)**
```
+-- Declaration slip: LPDP SHARE, Umum ---- Checking LPDP SHARE, step 2 of 5: Declare --+
| Question 3 of 7: Date of birth                                                     |
| Day [ 10 ]  Month [ 04 ]  Year [ 1996 ]    Age on 2026-12-31: 30 (derived, shown back) |
|                                  [Back]  [Next]                                    |
| (I do not know)  -> this becomes an Unknown verdict, not a guess                    |
+------------------------------------------------------------------------------------+
 Dossier drawer fills with tags as you answer. Last page: Check your answers, then [Send dossier to Inspector]
```
Question order (the count N comes from the scheme's `inputsNeeded`, not from a fixed number): (1) variant questions of the scheme (level S2/S3, criterion, funding option, track), each with "I do not know" (rules that depend on it show Unknown with reason "Needs: criterion"); (2) date of birth as three labelled fields Day / Month / Year, no calendar widget; (3) GPA with a labelled scale selector (default 4.0); (4) tests: one repeatable group per test (name, score, scale, test date); (5) yes/no flags for `must_not` rules, one per question; (6) commitment checkboxes. Only the questions this scheme needs are asked; "I do not know" is always allowed. Answers already in the dossier pre-fill and are never asked twice in a session (WCAG 3.3.7). Date fields are three plain text inputs with `inputmode="numeric"` and visible hints (no drag, no picker needed). Date of birth fields carry `autocomplete="bday-day"`, `bday-month` and `bday-year` (WCAG 1.3.5 Identify Input Purpose, AA); the demo banner says to use made-up data, browser autofill comes from the person's own browser profile and nothing is sent anywhere; the other fields have no input-purpose token and use none (`[VERIFY]` the token list at build). GPA and score fields accept a decimal point or a decimal comma ("3,45"), are never rounded, and the value is shown back as typed.

**Check your answers.** The last slip page is a plain definition list of every answer with a Change link beside each (the link returns here after the change), "I do not know" answers shown as "You answered I do not know", the line "Checking against reference date 2026-12-31" once, then the single primary button **Send dossier to Inspector**. The Docket stays at step 2 of 5: Declare. If time runs out this page is cut first and the Send button returns to the last question.

**Validation** runs when the user presses Next, not on each keystroke. On error, focus moves to the first invalid field and an error summary at the top of the slip lists every error as a link; each message names the field and the fix (final wording in 9.7). "I do not know" is always the way out and never a blocked step.

**S4 Verdicts (the hero screen; synthetic example, the stamp is closed on 2026-11-20 so the cycle banner is shown)**
```
+-- LPDP SHARE, Umum (stamp; 12 rules encoded, 0 verified by a person) -- Luggage tag: Needs info --+
|  No rule of this stamp is verified by a person yet.                                              |
|  2 unverified rules show Missing or Unknown; check them on the official page.                    |
|  Cycle: [used stamp] This cycle closed on 2026-07-31. Checked against the last official cycle:   |
|         registration 2026-06-30 to 2026-07-31, final results 2026-11-30.                          |
|  Would block once verified (1):                                                                  |
|   [postmark Missing]  Language test valid on the reference date                    [Why?]       |
|      You entered IELTS taken 2024-03-02. Older than 2 years on 2026-09-22.                       |
|  Needs from you (1):                                                                             |
|   [postmark Unknown]  Return commitment    You answered "I do not know".           [Why?]       |
|  Also: [postmark Met] Age on 31 December 2026   You entered born 1996-04-10, age 30. Limit: 35.  |
|  ---------------------------------------------------------------------------------------------  |
|  SORTING RACK (7 areas, each expands)                                                            |
|  Eligibility 2 of 2 met | Documents: 2 of 3 present, Partly met | Tests 1 Missing | ...          |
|  [Open packing list]   [Mount in album]   [List view]                                            |
|  Decision support only. The provider decides.                  (Example with synthetic data)    |
+--------------------------------------------------------------------------------------------------+
```
Rules for this screen:
- **Luggage tag logic.** The label stays one of the three fixed labels. When the engine reason is `NO_VERIFIED_RULES` the tag, the subline and the list use the dashed "Unverified" treatment and the first line under the tag reads "No rule of this stamp is verified by a person yet." Only if every question is answered does it continue "Nothing is missing from your answers." and the list heading "Needs from you" read "Nothing needed from you."; the sentence never sits beside a non-empty "Needs from you" list (the wireframe shows the non-empty case, so the sentence is absent from it). The second line "N unverified rules show Missing or Unknown; check them on the official page." is hidden when N = 0. Missing and Unknown on unverified rules never block; they are listed under "Would block once verified".
- **Reason line.** Every verdict row prints one reason under the requirement name, generated from the rule result, never by a model. Unknown rows print "Needs: ..." or "You answered I do not know." The label stays Missing for `not_met`; the reason line says why.
- **Cycle banner** above the list, text first, stamp frame second. Open: "Open until DATE (verified DATE)". Closed: "This cycle closed on DATE. Checked against the last official cycle, NAME." Expected: "Opens DATE. Checked against the announced rules." Unconfirmed: "Next dates are not confirmed. Checked against the last official cycle."
- **Out of date.** If any dossier field changes while verdicts are shown, the verdicts get a banner "Out of date" and the luggage tag is dimmed with the words "Out of date"; **Send dossier to Inspector** appears again; verdicts are never silently replaced. The live region announces "Dossier changed. Send it to the Inspector to update the verdicts."
- **Built from the check of DATE.** The Packing list, the Postal route (stops that came from a packing-list action) and each stamp in the album print "Built from the check of DATE" under their heading (album stamps: "Checked DATE"). When the dossier has changed since that check the line reads "Out of date: built from the check of DATE. [Send dossier to Inspector]". Nothing is deleted or silently replaced. The stored check result and the album record carry the check date (`[VERIFY]` the field in spec §0.12).
- **Not encoded.** When the engine reports that the chosen criterion has no encoded rule for an area (spec, code `NOT_ENCODED_FOR_CRITERION`, `[VERIFY]` the name), the verdict is Unknown, the reason line reads "Not checked by Overseas for this criterion. See the official page." and the row is listed under "Needs from you"; it is never shown as N/A.
- **List view of this screen.** One real `<table>` per Sorting Rack area (caption: the area name and "n of m met"; columns Requirement, Verdict as a chip with the literal word, Reason, Why? as a 44 px button). Areas are native `<details>` elements, the area with a Missing or Unknown row open by default; rows sort Missing, Unknown, Partly met, Met, N/A. Under 768 px the same component renders stacked rows with the same four fields. The parity test of section 12 asserts the same rows in the Hall panel and in List view.
- **Disclaimer short form** sits in the footer line: "Decision support only. The provider decides."
- Missing, Partly met and Unknown rows keep their fixed labels; Partly met in this prototype only appears on count rules and always prints the count ("Documents: 2 of 3 present").

**S5 Explain (Inspector's notes drawer, on every verdict; synthetic example)**
```
+-- Inspector's notes ------------------------------ [Close, Esc] --+
| In short: Missing. IELTS taken 2024-03-02 is older than 2 years    |
| on 2026-09-22.                                                     |
| Verdict: [Missing] Language test valid on the reference date       |
| You entered: IELTS 6.0, taken 2024-03-02                            |
| Rule: "Certificate no older than 2 years on the reference date"    |
|       - LPDP SHARE                                                 |
| Reference date: 2026-09-22 (objection-results date, Tahap 2 2026)  |
| Rule version: 1                                                    |
| Source: <link>   Verified on: not yet verified by a person         |
| Status: Unverified (dashed border)    Would block once verified.   |
| Source read: official page, summary only (shown when not raw)      |
| What would change this verdict: [Retake or find a valid test] -> packing list |
+--------------------------------------------------------------------+
```
The panel opens with the one-sentence "In short" line, built from the same template as the reason line of S4 (never by a model), so a verdict can be read offline and without a model; the audit fields follow in the order above. The footer prints the data version and the first 8 hex characters of the data hash (spec §0.12 `dataHash`), so "same input, same data version, same output" can be checked. The "Explain in plain words" model button (second ring) stays below the fields, tagged "AI assistant", and is never needed to understand a verdict.

(Example with synthetic data. Real values come from fixtures. A source that changed since the last check adds the line "Source changed, re-verify pending" and "Verified on DATE, source changed since".)

**S6 Gap actions (Packing Table)**
```
+-- Packing list: 3 items to tie in --------------------------------------+
| [ ] Take an English test   Lead time: [from data, or "not verified"]  Changes: Tests -> Met |
|     Depends on: none        [Add to route]                                  |
| [ ] Draft recommendation letters ...                                         |
+-------------------------------------------------------------------------+
```
The Packing list has one action per Partly met, Missing or Unknown verdict whose cause the student can fix. An Unknown caused by "I do not know" gets the action "Find out: <input name>" with a link to the official page or to the field on the Declaration slip. Met and N/A produce no action. Each action states what changes the verdict. Lead times come from data, never from the model: when the data holds no sourced lead time the row prints "Lead time not verified". Each action also offers an optional field "My own estimate (days)", stored in the dossier only and labelled "Your estimate, not from a source"; the Postal route places the action at the close date minus the estimate, and an action without an estimate is listed under the dated stops as "Date not set". The screen prints "Built from the check of DATE" (S4 rules).

**S7 Postal route (Telegraph Booth)**
```
 TODAY            2026-12-01            2027-01-15               2027-02-xx
  (parcel)-------o stop: take test ----o stop: apply closes ------o stop: interview
        dashed route, stops alternate above/below; each stop = postmark date + label
 [Add stop]  [Mark done]       List: <ol> with the same stops (always in DOM)
```
Real dates are placeholders in this wireframe; the route is an ordered list with a decorative SVG route behind it. Stop types include **Last cycle (reference)**: drawn dashed and labelled "Last cycle: registration 2026-06-30 to 2026-07-31. Not a deadline.", using the same dates as the cycle banner. Actions that carry the student's own estimate are placed by the rule of S6; the others sit under the dated stops as "Date not set". The screen prints "Built from the check of DATE" for stops that came from a packing-list action (S4 rules).

**S8 Album**
```
+-- Stamp album ---------------------------------------------+
|  [stamp][stamp][stamp]     page 1 of 2   [Prev][Next]       |
|  Each stamp: country, scheme name, cycle condition, tag     |
|  [Open verdicts]   [Remove from album]                      |
+-------------------------------------------------------------+
```
Each album stamp prints "Checked DATE" (S4 rules). **Remove from album** acts at once, with no confirm dialog, and shows the toast "Removed from album. [Undo]" (9.8).

### 6.3 Second-ring screens

**Telegram chat (Postmaster's Counter).** Telegram strips: header "OVERSEAS TELEGRAPH" in pixel font, message text in the body serif (never in capital-only telegraphese, for readability). Each assistant message carries a visible tag **AI assistant**. When the assistant calls a clerk, a **route chip** appears: "Asked: Planner". Under every assistant message that states a rule, date or number a **Sources** line shows the rule id, the official source link and "Verified on DATE" or "Not yet verified by a person" (the same strings as Inspector's notes); a factual message with no tool result is marked "No source used" (text first, not colour).

**Chat edits.** Chat edits (dossier fields, album, route stops) show a **diff preview** (before and after rows, the **Diff card**) with **Apply**, **Dismiss** and, after Apply, **Undo**; nothing changes before confirmation. **Dismiss** sits next to **Apply** (Esc also dismisses); it changes nothing and announces nothing, and an unanswered proposal stays in the chat until reload. After the user presses **Apply** the change is committed at once and the **Sorting Crew** (7.1) replays it on the changed items for at most 1.6 s; **Undo** replaces **Apply** in the same position and keeps focus, and pressing it replays the change in reverse. The Undo stack (depth 10) is memory-only: it is never written to `localStorage` or any other storage, and it is lost on reload together with the chat, after which Undo is no longer offered. The Changed slip stays until the user's next action in that panel and reads "Restored" after Undo. Reduced mode and the static fallback show the Changed slip and a 120 ms fade only. Route edits map onto the derived route, not onto stored stops: the route is computed from the cycle dates, the chosen actions and `actionEstimates`, so `add_route_stop` adds an action id from the packing list to the chosen actions, `remove_route_stop` removes it (the same effect as **Delete stop**), and `move_route_stop` sets `actionEstimates[actionId]` so that the derived date becomes the new date, never later than the cycle's close and refused for a stop with no close date; Undo restores the previous estimate or chosen-actions list. The date shown on the Diff card is the derived date.

**Proposal rules (design view; spec §0.16 owns the mechanism).** The model only proposes; it never writes the dossier, the album or the route. The app validates each proposal against the closed enum of six operations of spec §0.16 item 2 (`set_dossier_field`, `mount_stamp`, `remove_stamp`, `add_route_stop`, `move_route_stop`, `remove_route_stop`; an eligibility verdict is never an operation) and the same schema as the Declaration slip, and computes the before and after rows itself from the live state, never from model text. A proposal that fails validation is not shown: "This change could not be checked, so it was not offered." A proposal made on an older state is refused at Apply: "This changed since the Postmaster suggested it. Ask again.", and nothing is applied. Undo restores the values the app stored at Apply; if the same field was edited again since, Undo says so and changes nothing. A dossier edit that changes the input of a rule lists on the Diff card which stamps' verdicts will become Out of date (9.10) and never recomputes them silently. The Sorting Crew plays only for an applied or undone valid proposal, never for a refused one.

**Document Desk (Examiner).** Drop zone or file button (never drag-only, WCAG 2.5.7); banner "Demo uses synthetic files only"; a visible statement of what is stored. In the prototype the Examiner accepts only pasted text or the shipped synthetic `.txt` fixtures (at most 50 kB, held in memory, never written to disk), with no PDF or Office parsing on the server; a real document is refused with "Use made-up documents only." The result is a checklist whose rows read "Checked" or "Cannot verify" (the five verdict chips are not used for model-detected sections). A section counts as Checked only when the model's quoted evidence occurs word for word in the text (checked by code); page, word and referee counts are computed by code; the result never says accepted or rejected. The Examiner has no edit proposals, and its result reaches the Postmaster as structured rows only, never as file text.

**Chart Table (Cartographer).** Left: static SVG world with 15-20 destination markers as buttons; right: cost table (always a real `<table>`; the map is the alternate view, not the reverse). Each cost row shows source and year. No tiles in the first ring.

## 7. Interaction choreography (user-triggered motion only)

| Action | Motion | Duration | Reduced-motion version |
|---|---|---|---|
| Select a station | Scene zooms to 1.25 toward desk; notes panel slides in | 280 ms | Instant, panel appears with 120 ms fade |
| Send dossier | Canister travels along tube to the Inspector (first Send of a session only; later Sends show the postmarks without the travel) | 900 ms | Canister position jumps; desk highlights for 300 ms |
| Verdict arrives | Postmark thumps: scale 1.15 to 1, ink fades in with multiply blend, 2 px jitter | 220 ms each, stagger 60 ms per slip, cap 8 stagger steps | All marks appear at once; 120 ms fade |
| Open Explain | Paper drawer slides out of the bench | 240 ms | Fade 120 ms |
| Mount in album | Stamp flies to the album lectern along an arc | 500 ms | Instant swap + toast |
| Roster state change | Roster label changes; the clerk pose class swaps (idle / working) | 160 ms | Label only |
| Apply a chat edit | Sorting Crew: Runners, Survey frames, tape reveal (7.1) | 1.6 s cap, 60 ms Runner stagger | No Runners or frames; 120 ms fade plus Changed slip |
| Undo a chat edit | Sorting Crew in reverse (7.1) | 0.9 s cap, durations x 0.6 | Same as above; the slip reads Restored |

The verdict content is in the DOM and readable at once; the canister and postmarks are a visual layer on top. Esc, a click or any key press during the sequence completes it at once. Focus moves to the verdicts heading and the single live-region summary is sent when the results are ready (t = 0), not after the animation; per-postmark animation never triggers an announcement.

No autoplay motion except ambient life (section 3.6), which is pausable. The Sorting Crew is not autoplay: it starts only after the user confirms Apply or Undo.

### 7.1 Sorting Crew: the edit animation (Active in Overseas)

> **current Active Contract & Dark Pixel-Art Runner Palette Mapping:** Section 7.1 remains **active** in Overseas (`my critic.md` Screen 6 and Screen 9). On screens (`/office/[agent]` and `/plans/[id]`), targets are matched via `data-swarm-id` on tab rows and Diff cards, and the Sorting Crew (`SortingCrewOverlay` in `components/PostcardArt.tsx`) uses the **current Unified Dark Obsidian Pixel-Art palette** (Section 0.1):
> - **Pixel Manicule Runner fills (4-colour rotation, `shapeRendering="crispEdges"`):** Harbour Cyan `#64B5D6`, Pixel Teal `#379C95`, Pixel Gold `#E8B84B`, and Koi Vermilion `#E0531F` (with `#F4ECE0` cream / `#090A0D` obsidian pixel outlines).
> - **Survey frame & pixel badges:** Glowing Koi Vermilion `#E0531F` dashed survey frame with `#F4ECE0` cream corner ticks, and pixel `"Changed"` / `"Restored"` badges in Nunito `14px` `#F4ECE0` Cream on `#0F1117` dark glass.
> - **Disclosure string (current shortened):** `"Pointers are decoration. The app makes the change after you press Apply."`

**Name.** Display name **Sorting Crew**. The moving sprites are **Runners**. The outline drawn round a changed item is the **Survey frame**. The persistent mark left on a changed item is the **Changed slip**. Component names for the spec: `SwarmLayer`, `Runner`, `SurveyFrame`, `GhostSwap`, `planSwarm`, `useSwarmPlayer`. Status of this section: **Done (implemented in `components/PostcardArt.tsx` and `components/workspace-runtime.ts`), Simulated (decorative Runners)**.

**What it is.** When the user confirms a chat edit, the page shows the change as a short crew-at-work scene: several small Runners fly from the **Apply** button to the items that changed, a Survey frame is drawn round each item, the old text fades out as a faint ghost while the new text is revealed along a paper tape with a caret, and the frames and Runners leave. Total play time is at most 1.6 s. It is a visual replay of a change that has **already been made**. It is not computation and not AI work.

**Inspiration and what was not copied.** The idea comes from the Chrome extension Swarm Rebuild (public repository `github.com/DhvanilPatel/swarm-cursors`), which rebuilds a page with a swarm of cursors, and from Joel Califa's Swarm site that it credits (R19, section 2). Per the repository README read on 2026-11-20 through a summarising fetch tool, the extension is scripted (it snapshots the live DOM into a blueprint and runs a small script per cursor); the README does not mention AI. The README also says the project has no licence and asks that code not be reused without the original author's consent. **No code, no cursor art, no layout and no sound from either project is used.** Runners are an original manicule (printer's pointing hand) drawn for Overseas. How each element of the reference video was treated:

| Reference element (from the video frames) | Decision in Overseas | Reason |
|---|---|---|
| Dozens of multi-coloured arrow cursors | **Runners**: 2 to 8 small manicule sprites, decoration colours only | An arrow cursor is the reference's own mark; a manicule fits the post office; a crowd of dozens adds nothing the user can read |
| Blue selection rectangle with corner handles | **Survey frame**: four L-shaped corner ticks plus a hairline, no resize handles | Nothing here is resizable; handles would suggest the user can drag (WCAG 2.5.7 applies) |
| Dimension badge ("87 x 18") | Replaced by a **label slip** with the name of the changed item, for example "Route stop: Deadline" | A size means nothing to the user; a name does |
| Text typed in place with an I-beam caret | **Tape reveal**: a cover slides off to the right with a 2 px caret on its edge | Keeps the "being written" feel using `transform` only; real text is already in the DOM |
| Double-exposure heading (old and new layered, offset) | **Ghost swap**: old text layer fades out, new text starts offset by 2 px at half opacity | Kept: it shows what changed |
| Crosshair "+" anchor markers | Cut | Decoration without information |
| Large box dragged out, then an image fills it | Cut | No edit in Overseas fills an image |
| Page scrolls to the next section while the swarm follows | **Rejected** | Scroll-jacking is banned (section 19); the crew never moves the page |
| Sound | None | Sound is muted by default and last (11.4) |

**Trigger (hard rule).** The Sorting Crew plays only after the user presses **Apply** or **Undo** on a valid Postmaster proposal (6.3, 9.6). It never plays on model output, while a proposal is shown or streaming, for a proposal the app refused (invalid, or stale at Apply), on page load, on route change, on data refresh, or on any change the user did not confirm. It plays for exactly these edit types, which are the chat edits of the spec (H2): edit a dossier field, mount or remove a stamp in the album, move or add or remove a route stop. No other feature uses it. The Crew reads the validated proposal object only: it renders values as text nodes and finds its targets through app-defined `data-swarm-id` attributes, never through model-supplied selectors and never by cloning a snapshot of the page.

**Truth first (hard rule).** At t = 0 the confirmed change is committed to the real state and the real DOM: the dossier, album or route already holds the new values in the DOM, List view shows them, the live region has announced them, and every control works. In Full mode the changed text is visually covered by the tape cover for at most 810 ms of the replay (a design choice to tune; if it reads as waiting, start the cover reveal for target 0 at B0). The Sorting Crew is an overlay that **replays** the change visually. It never delays the change, never gates input, and adds no fake waiting (3.5). If the overlay fails, is skipped or is disabled, the end state is identical.

**Where it plays.** On the changed items, if they are visible on the current screen (for example the Route Board beside the chat). If the changed item is on a screen that is not visible, the Crew plays on the **diff card** in the telegram (the before and after rows of 6.3) and the target shows its Changed slip when the user opens it. The Crew never scrolls, navigates or opens a panel by itself.

**Choreography.** Times are in ms from the click on Apply. `n` is the number of changed items ("targets"); `R = min(max(n, 2), cap)` is the number of Runners (cap 8 on desktop, 4 under 768 px). Target `i` (0-based) uses stagger `min(i, 5)`. Runner `r` serves target `r mod n`; when n < R the extra Runners land on the same target with a 2 px offset; when n > R, targets beyond R take the nearest Runner's arrival and start B2 no earlier than that Runner's end. **Animated targets are capped at 4**: the plan builder animates the first 4 targets fully (Survey frame, cover, ghost and caret as one wrapper per target, animated as one `transform`/`opacity` effect, children not animated individually); every further target gets the static Changed slip and the 120 ms fade only, no frame and no cover. So at most 8 Runners + 4 target wrappers = 12 animated elements on desktop (4 + 4 = 8 under 768 px).

| Beat | Start | End | What the user sees | Animated properties | Reduced-motion version |
|---|---|---|---|---|---|
| B0 Commit | 0 | 0 | New values are in the page. Apply is replaced by **Undo** in the same position on the diff card. Live region announces the change. The new text is visually covered by a tape cover; an old-text layer sits above it | none (state only) | Same, but no cover and no old-text layer |
| B1 Dispatch | 60 x r | 60 x r + 240 | Runner `r` leaves the centre of the Apply button along a gentle curve to its target (3 keyframes: start, waypoint, end) | `transform` (translate) | No Runners |
| B2 Survey | 160 + 90 x s | + 280 | Survey frame ticks draw in round the target with a label slip | `opacity`, `transform` (scale 0.96 to 1) | Frame is not drawn; the Changed slip (B5) is shown instead |
| B3 Rewrite | 360 + 90 x s | + 420 | Old text ghost fades out while the cover slides off to the right revealing the new text; a 2 px caret rides the cover edge; for the first 120 ms the new text shows offset 2 px at 50 percent opacity (double exposure). Added item: drops 8 px with `--ease-stamp` over `--dur-stamp`. Removed item: its old-text layer (placed from the rect measured before the B0 commit) fades and drifts 8 px up, siblings have already reflowed at B0 | `transform`, `opacity` | New text fades in over 120 ms; no cover, no ghost offset |
| B4 Settle | end of last B3 | + 160 | Frames fade out; Runners fade and drift 24 px away | `opacity`, `transform` | none |
| B5 Leave a trace | end of B4 | persistent | Overlay is removed. Each changed item keeps a small **Changed slip** (text "Changed") on the item until the user's next action in that panel | none | Same slip, shown from B0 |

Worst case (n >= 6, desktop): last B3 starts at 360 + 450 = 810, ends 1230, B4 ends 1390 ms. The plan builder rejects any plan whose end is later than the 1600 ms cap by cutting Runners and then stagger steps, never by making the change later.

**Undo.** The same plan with old and new swapped. Every beat duration and delay is multiplied by `--swarm-undo-scale` = 0.6 (a duration factor, not a playback speed, which would be slower), so the worst case of 1390 ms becomes 834 ms; the hard cap is 900 ms, kept by cutting Runners and then stagger steps, never by delaying the undo. Changed slip reads "Restored". Undo while a play is running finishes the running play instantly, then starts the undo play.

**Interruption.** One active timeline at a time. Any `keydown` or `pointerdown` during play (not swallowed, passed through to its target) jumps every animation to its end state and unmounts the layer. A second Apply, a route change, a window resize or zoom change, any `scroll` event (a passive listener on the window and on the panel that holds the targets), any `wheel` or `touchmove`, or `document.hidden` at start does the same. Scroll is not swallowed either. A play that is skipped still leaves the Changed slips.

**Tokens (added to 8.4).** No new colours. Runners use the decoration-only fills `--sage-fill`, `--teal-fill`, `--plum-fill` and, used here as pure decoration, `--cancel-ink` in rotation, so colour does not suggest which clerk did anything. Survey frame ticks `--ink`, hairline `--airmail-blue` (8.12 on `--gum`, 5.81 on `--parch`). Ghost text `--ink-soft` at 50 percent opacity. Label slip: Source Serif 4, 14 px, `--ink` on `--gum` (14.52). Colour carries no meaning; every fact the crew shows is also text (Changed slip, live region, toast). The `--swarm-*` token values are in 8.4.

Reduced motion collapses all `--swarm-*` durations to 120 ms opacity fades, as for `--dur-*` (8.4).

**Components.**

- `SwarmLayer`: one fixed, full-viewport overlay mounted only for the duration of a play. `aria-hidden="true"`, `pointer-events: none`, `overflow: hidden`, no focusable children, `z-index` above the hall and below dialogs. Unmounts at B5.
- `Runner`: 20 x 20 px original SVG manicule, `aria-hidden`. Defined once as an SVG `<symbol>` and reused with `<use>`; "dozens" are never simulated by node count.
- `SurveyFrame`: four corner ticks plus hairline and a label slip. The label text duplicates the target's visible name and is `aria-hidden`.
- `GhostSwap`: rendered inside `SwarmLayer` (so inside the `aria-hidden` overlay) and positioned from the target's rect; it never wraps or mutates the live item. Holds the old-text layer (a text node built from the stored previous value of the validated proposal, not a copy of the page DOM), the tape cover and the caret. The cover takes its colour from the nearest opaque ancestor background; if the target sits on illustrated art (no opaque ancestor), `GhostSwap` uses crossfade only.
- `planSwarm(diff, mode, viewport)`: a pure function that turns the confirmed diff into a plan (target ids, rects, order, times). It is the only place that decides counts and times, so it can be unit-tested without a browser. Targets are found through `data-swarm-id` attributes on editable items.
- `useSwarmPlayer(plan)`: one read phase before the commit measures the old rects of removed and moved items, which go to `planSwarm`; one read phase after the commit measures the new rects; no reads during play. Then it starts all animations (write phase) and cleans up on `Animation.finished` or skip. Checks for leftover animations are scoped to Crew animations (targets inside the layer or carrying `data-swarm-id`); the ambient animations of 3.6 are excluded.
- Changed slip: reuses the corner-slip style of 9.1; text "Changed" or "Restored".

**Technology.** Web Animations API (`element.animate`) with `transform` and `opacity` only, no animation library, no GSAP, no `offset-path`, no View Transitions API (it snapshots the whole page and would also animate unrelated parts; reasoning only, not benchmarked). No `filter`, `backdrop-filter` or `mix-blend-mode` inside the Crew. The Crew writes no `style` attribute and builds no HTML string containing `style=`: elements come from `createElement`, and positions and sizes are set as CSS custom properties through CSSOM (`el.style.setProperty('--swarm-x', ...)`, read by a stylesheet rule), which `style-src 'self'` allows because it blocks parsed or `setAttribute` inline styles, not CSSOM; the strict Content-Security-Policy of the spec is not weakened (test 16). `[VERIFY]` the CSSOM behaviour under that policy in Chromium, Firefox and WebKit. The module is loaded with the chat chunk through a dynamic import so the landing, hall and core flow carry none of its bytes. Motion switch and OS setting use the same two-layer control as 5.2. `[VERIFY]` current browser support of `Element.animate` and `Animation.finished` on MDN before build.

**Performance budget (all numbers are own targets, to be measured before any claim).**

| Item | Target |
|---|---|
| Crew module JS (gzip), lazy with chat | at most 6 kB |
| Simultaneous animated elements | at most 12 elements with a running Animation: 8 Runners + 4 target wrappers (animated targets capped at 4, 7.1 Choreography); 4 + 4 under 768 px |
| Runners | at most 8 on desktop and 4 under 768 px; never raised without a measured reason |
| Properties animated | `transform` and `opacity` only; no `filter`, no layout properties, no live blur |
| Total play | at most 1600 ms (undo 900 ms, durations x 0.6) |
| Layout shift caused | 0 (overlay is fixed; reflow happens at B0, not during play) |
| Responsiveness | pressing Apply responds within 200 ms (INP target of 5.7); the commit happens before the overlay starts |
| Frame rate | 60 fps target on desktop, 30 fps minimum on a mid-range phone, read from a screen recording |
| Long tasks during play | none over 50 ms in a Chromium trace on a mid-range phone profile |
| Residue after play | no Crew animation left (`document.getAnimations()` filtered to the layer and to `[data-swarm-id]` targets is empty; ambient animations of 3.6 are excluded), layer removed from the DOM |

**Accessibility.**

- The overlay is invisible to assistive technology. The change is announced once, in the existing polite live region (WCAG 4.1.3): "Applied: 2 route stops changed. Undo is available." and "Undone: route restored." (the count comes from the diff; the noun follows the edit type). No per-Runner, per-frame or per-keystroke announcement.
- Focus is never moved by the Crew. On Apply, focus stays on the diff card: the Diff card (app code, not the Crew) moves focus to **Undo** in the same task as the commit, because the Apply button is unmounted at commit; the **Undo** button takes the Apply button's place.
- The page stays fully interactive during play. Nothing needs to be dragged (2.5.7), nothing times out, nothing flashes (opacity cross-fades only, no more than 3 changes of luminance per second over any area).
- Play is user-triggered and under 5 s, so it does not start automatically (2.2.2 not triggered); it is skippable by any key or pointer press. The ambient pause control does not govern it.
- Reduced motion (OS or Motion switch): no Runners, no frames, no covers, 120 ms fade only, plus the persistent Changed slip. Forced colors: frames and slips use `outline` with system colours; the Changed slip keeps its literal word.
- No information is carried only by motion or colour: the Changed slip, the toast and the live region state it in words.
- The Crew never moves the user's pointer, never hides it and never replaces it (see section 19).

**Honesty label.** Status **Planned**, second ring (cut line C). The choreography is **Simulated** in the sense of the honest status table: Runners are decoration, not agents. Rules for all copy: never say "agents are editing your page" or show a Runner next to a clerk name; the roster does not change state because of a play; the About page and the telegram footer carry the line "The moving pointers are decoration. The change is made by the app after you press Apply." The Postmaster remains labelled **AI assistant**; the edit itself is made by deterministic client code from a proposal the user confirmed. In the pitch and the video the Crew is described as "a visual effect over a confirmed, deterministic edit" and never appears as proof of AI capability; if it is shown at all it is labelled Simulated (open item 13, section 20).

**Cut line and static fallback.** Cut line **C**, built after the chat proposal flow (Apply, Undo, diff card, live region) works with the static version. **The static version is the default build**: B0 and B5 only (commit, Changed slip, toast, 120 ms fade). It is what Reduced mode, unsupported browsers, skipped plays and the Final Day fallback show, and it is a complete feature on its own. If chat is not stable at the cut-line C gate (gate rule in spec §0.15 time boxes and the §0.18 stretch list; there is no separate date), the Crew is dropped and nothing else changes. Inside the Crew the first cuts are, in order: halve the Runner count and drop the Ghost swap (crossfade only) if a phone recording falls below 30 fps; then drop the Runners; then drop the Survey frames. Estimated effort: 6 h, hard cap 10 h (estimates, not measurements, as in 11.7).

**Build step.** New step **10b2** in section 17, after 10b (Postmaster chat with a working Apply and Undo): (1) `planSwarm` with unit tests; (2) Runner and Survey frame on `/dev/components`; (3) `GhostSwap` for one text field, then list add and remove; (4) wire to Apply and Undo; (5) reduced-motion, forced-colors and mobile variants; (6) acceptance tests below.

**Acceptance tests (Playwright unless stated).**

1. No `SwarmLayer` exists while a proposal is displayed or streaming, or after a refused (invalid or stale) proposal; it mounts only after a click on Apply or Undo of a valid proposal.
2. Truth first: immediately after the click the dossier, album or route store and the List view already show the new values, and an assertion at 100 ms finds the new text in the DOM; in Full mode the changed text is visibly uncovered by 1600 ms.
3. With the OS `prefers-reduced-motion: reduce` and separately with the Motion switch on Reduced: zero Runner elements, no Crew animation after 200 ms (`document.getAnimations()` filtered to the layer and to `[data-swarm-id]` targets; ambient animations are excluded), the Changed slip is present.
4. Full mode: the layer is removed and the Crew-scoped `getAnimations()` list (as in test 3) is empty within 1600 ms of Apply and within 900 ms of Undo (plus a tolerance set at build).
5. Layer has `aria-hidden="true"`, `pointer-events: none` and no focusable descendant; axe reports no violation during and after a play.
6. The live region holds the exact wording above, announced once; `document.activeElement` is **Undo** at 50 ms after Apply and does not move during play.
7. A `keydown` or `pointerdown` during play ends it on the next frame and leaves the end state unchanged.
8. Apply twice quickly, Undo during play, resize during play, scroll, wheel and touchmove during play, and `document.hidden` at start each end in the correct end state with one layer at most.
9. Every animation effect keyframe property is `transform` or `opacity` (read through the Crew-scoped `getAnimations()`); no layout shift attributable to the play.
10. With a synthetic 20-target diff (unit level, on `planSwarm`, as in test 14): at most 8 Runners, at most 4 animated targets, at most 12 elements with a running Animation, total plan end at most 1600 ms, and the other 16 targets get the Changed slip only. In Playwright, the largest real proposal (for example a multi-stop route reschedule) at 390 px width: at most 4 Runners, at most 8 animated elements, no horizontal scroll. Removing a middle route stop leaves no ghost over a surviving sibling (screenshot at 300 ms).
11. With the model key unset or the network off after first load, a locally applied edit still plays and ends in the same state.
12. Under `forced-colors: active` the frame and slip are visible and the word "Changed" is present.
13. The end-state DOM (excluding the overlay) is identical between Full and Reduced modes.
14. Unit test (no browser): `planSwarm` never returns a plan longer than the cap, never more Runners than the cap, never more than 4 animated targets or 12 animated elements, applies the undo scale of 0.6 with the 900 ms cap, and gives the same plan for the same diff.
15. Manual: screen-recording review on a phone-class device for jank; photosensitivity check of the recording (frame by frame at 60 fps); `[VERIFY]` measured numbers replace every target above before any claim.
16. Playwright: no `securitypolicyviolation` event fires during a play, and no element in the layer has a `style` attribute set by parsing, under the production Content-Security-Policy (`style-src 'self'`).

**Sources for this section.** Section 21: R19 (Swarm Rebuild repository, section 2), R10 (WCAG 2.2, used for 2.2.2 as in 3.6), and MDN `Element.animate` and `Animation.finished` (section 21, `[VERIFY]`).


## 8. Design tokens

### 8.1 Colour (contrast computed with the WCAG 2.x relative-luminance formula; ratios rounded to 2 decimals)

Derived from `image.png` (R3). Names are literal descriptions, not abstractions.

| Token | Hex | Role |
|---|---|---|
| `--paper` | `#F5EAE3` | Page background (the stamp sheet's ground) |
| `--gum` | `#FBF6EE` | Stamp face, cards, panels (gum-white) |
| `--parch` | `#E3D0B7` | Secondary surfaces, hall wall |
| `--parch-2` | `#D8C4A9` | Borders, floor |
| `--ink` | `#2B2218` | Primary text |
| `--ink-soft` | `#584A3B` | Secondary text |
| `--ink-muted` | `#6F6256` | Placeholder and hint text, **only on `--gum` and `--paper`** (on `--parch` and `--parch-2` hints use `--ink-soft`) |
| `--harbour` | `#2E3B49` | Chrome bars, roster, nameplates, dark panels |
| `--harbour-deep` | `#1F2A36` | Deep chrome |
| `--airmail-red` | `#A63D2B` | The one accent: primary buttons, key action |
| `--airmail-blue` | `#2E4B7A` | Links, focus accent, envelope border |
| `--cancel-ink` | `#7A2E22` | Neutral postmark ink (Welcome/hero marks, closed cycle) |
| `--mustard` | `#D1B589` | Decoration only, and text on harbour |
| `--sage-fill` | `#6A6C4E` | Decoration only (sage stamp frames) |
| `--teal-fill` | `#345053` | Decoration only (stamp palette; same value as the Inspector tab) |
| `--plum-fill` | `#4E4050` | Decoration only (stamp palette; same value as the Unknown ink) |
| `--rose-fill` | `#C98A7A` | Decoration only (rose stamp frames) |

Verdict colours (text and chip border use the dark value; fill is the pale value):

| Verdict | Text/border | Pale fill | Contrast text on fill |
|---|---|---|---|
| Met | `#3F4A2A` | `#DDE3CC` | 7.16 |
| Partly met | `#5A430F` | `#EFDDA8` | 6.94 |
| Missing | `#853D2E` | `#F0D3CA` | 5.50 |
| Unknown | `#4E4050` | `#E4DCE6` | 7.21 |
| N/A | `#5C5045` | `#E6DCCB` | 5.75 |

**Dark fills and postmarks.** Dark fills (`--plum-fill`, `--teal-fill`, navy stamps) belong to the cut line C palettes. Verdict colours are never drawn directly on a vignette or a fill: a postmark is struck on its gum-white postmark field (9.1). `--plum-fill` has the same value as the Unknown ink, so an Unknown postmark on a plum vignette would be invisible (ratio 1.0).

Agent tab colours (secondary cue only; the emblem and name carry identity; never used inside verdict surfaces): Postmaster `#2E4B7A`, Inspector `#345053`, Planner `#8A4B22`, Cartographer `#34627A`, Consul `#6B4A5E`, Telegraphist `#5B4F2A`, Examiner `#4A4A66`. All have `--gum` text contrast of at least 6.15.

**Computed contrast (text needs 4.5:1; large text and non-text 3:1)**

| Pair | Ratio | Use |
|---|---|---|
| `--ink` on `--paper` | 13.21 | body |
| `--ink` on `--gum` | 14.52 | body on cards |
| `--ink-soft` on `--paper` | 7.23 | secondary |
| `--ink-soft` on `--parch` | 5.69 | secondary on wall |
| `--ink-soft` on `--parch-2` | 5.04 | smallest allowed pairing |
| `--ink-muted` on `--gum` | 5.49 | placeholders |
| `--ink-muted` on `--paper` | 4.99 | placeholders (passes) |
| `--ink-muted` on `--parch` | **3.93** | **fails**; never used there (use `--ink-soft`) |
| `--gum` on `--harbour` | 10.62 | chrome text |
| `--parch` on `--harbour` | 7.60 | secondary chrome text |
| `--mustard` on `--harbour` | 5.81 | highlight on chrome (text OK) |
| `--gum` on `--airmail-red` | 5.87 | primary button text |
| `--airmail-blue` on `--gum` | 8.12 | links |
| `--cancel-ink` on `--gum` | 8.71 | postmark text |
| `--sage-fill` `#6A6C4E` on `--paper` | 4.59 | passes for text only at body size, but kept decorative |
| `--rose-fill` on `--paper` | 2.40 | **fails for text**, fill only |
| `--mustard` on `--paper` | 1.66 | **fails for text**, fill only |
| `#B08A2E` (gold leaf) on `--harbour` | 3.55 | **fails normal text**; not used for text (decoration at 3:1+ only) |
| `--ink` on `--harbour` | 1.37 | **fails**; never place ink on harbour |
| `--parch-2` on `--paper` | 1.43 | borders are decorative; meaningful boundaries also use ink-soft or fill change |
| Verdict ink (dark values of the verdict table) on `--gum` | 7.22 to 8.98 | postmark field and chips (Missing 7.22, N/A 7.26, Partly met 8.70, Met 8.78, Unknown 8.98) |
| Verdict ink on `--parch` | 5.17 to 6.43 | slips on the wall (Missing 5.17, N/A 5.20, Partly met 6.23, Met 6.28, Unknown 6.43) |
| Verdict ink on a vignette fill (sage, rose, navy `--harbour`) | 1.18 to 3.41 | **fails**; a postmark is never struck on a vignette (9.1) |
| `--airmail-red` on `--paper` | 5.34 | foreground use passes |
| `--airmail-red` on `--parch` | **4.20** | **fails for text and icons** (on `--parch-2` 3.73, on `--harbour` 1.81); `--airmail-red` is foreground only on `--gum` and `--paper` |
| `--airmail-blue` on `--paper` | 7.39 | links |
| `--airmail-blue` on `--harbour` | 1.31 | **fails**; chrome links use `--gum` or `--mustard`, never blue or red on `--harbour` |
| `--gum` against `--paper` | 1.10 | a gum edge is decoration only; stamps sit on `--parch` (9.1) |

**Non-text contrast (WCAG 1.4.11, 3:1):** chip borders (verdict dark values on their pale fills) all at least 5.5; focus ring ink-on-gum pair is at least 14.5 so one of the two bands always contrasts with any surface (light wall: ink band; harbour: gum band 10.62); `--airmail-blue` on `--parch` 5.81.

**Colour-blind safety.** Verdicts never rely on hue: each has a unique icon shape, unique border style (solid, dashed, double, dotted, thin) and the literal word. Luminance of the pale fills and dark values is intentionally spread (Met and Unknown are dark-on-light with different shapes). Verification step: Chrome DevTools vision-deficiency emulation (protanopia, deuteranopia, tritanopia, achromatopsia) and a screenshot per state. `[VERIFY]` after build.

No dark mode in the prototype (Planned). The harbour-navy chrome already provides a dark anchor; dark mode adds tokens and QA cost with no function gain.

### 8.2 Typography (three families; all SIL OFL; self-hosted via the framework font loader)

| Role | Family | Fallback stack | Used for | Rules |
|---|---|---|---|---|
| Chrome | **Pixelify Sans** (variable 400-700), latin | `"Courier New", ui-monospace, monospace` | Logo, docket, nameplates, roster, buttons, chips, short labels | Never below 14 px; never for paragraphs; never for scheme names (glyph coverage `[VERIFY]`: ü, ı, ğ, ş, etc.); letter-spacing 0.02em; sentence case, not all caps |
| Stamp and display | **IM Fell English Regular** only (the italic is not loaded) | `"Iowan Old Style", Georgia, serif` | Stamp country line, denomination numerals, landing H1 and beat titles, album page titles | Never below 24 px for headings; the stamp country line may be 17 px; titles only. Glyphs missing in a fallback case use Source Serif 4 |
| Text | **Source Serif 4**, variable with the `wght` axis only (no `opsz`), roman | `Georgia, "Times New Roman", serif` | All body text, panels, forms, explain text, chat, stamp captions | Weights 400, 600, 700 from one variable file; `font-variant-numeric: lining-nums tabular-nums` in tables; sub-lines are roman, not italic |

Type scale (ratio 1.25, base 17 px): 14 (chrome min) / 17 body / 21 / 26 / 33 / 41 / 52 / 65 (landing display). Body line-height 1.6 (serif gets slightly more); headings 1.15; measure at most 68 characters; text left-aligned (never justified); chrome and stamp numerals may centre.

Fallback behaviour: use the framework's size-adjusted fallback fonts to avoid layout shift. **Font budget: landing at most 125 kB woff2 (latin only), `/hall` at most 175 kB (adds latin-ext only for a scheme name that needs it).** The earlier 140 kB limit could not be met by the earlier font list (about 252 kB: Source Serif 4 with `opsz` 122 kB, IM Fell Regular plus Italic 118 kB, Pixelify 12 kB); sizes are from Fontsource packages via jsDelivr as read by the reviewer on 2026-11-20 and are replaced by measured numbers at scaffold time.

Antislop note: the pixel font is a brand decision (the Agent Office reference uses a chunky pixel face for chrome); the engraved face is dictated by stamp lettering; the body is chosen for legibility. No monospace-as-aesthetic, no tracked-out uppercase labels, no eyebrow above the H1.

### 8.3 Spacing, shape, elevation

- Spacing scale (4 px base): 4, 8, 12, 16, 24, 32, 48, 64, 96. Section rhythm deliberately varies (landing beats use 96/48/64/32 gaps, not one value).
- Radius: **stamps 0** (the perforation is the shape); chips and buttons 2 px; panels 0 with a 4 px notched corner (`clip-path`) on drawers; no pills.
- Elevation (only two levels): **1 stamp lift** `0 1px 0 #2B221859, 0 2px 3px #2B22182E` applied with `filter: drop-shadow` so it follows the perforation; the drop-shadow is static and never transitioned (hover moves the stamp 1 px with `transform`); **2 drawer** `4px 4px 0 #2B2218` (hard pixel offset). Everything else is flat.
- No glass, no glow, no gradients except the sky and the paper ground.

### 8.4 Motion tokens

| Token | Value |
|---|---|
| `--dur-instant` | 80 ms |
| `--dur-fast` | 160 ms |
| `--dur-base` | 280 ms |
| `--dur-stamp` | 220 ms |
| `--dur-travel` | 900 ms |
| `--ease-out` | `cubic-bezier(.2,.7,.2,1)` |
| `--ease-stamp` | `cubic-bezier(.3,0,.1,1.4)` (small overshoot: the thump) |
| Sprite poses | Static groups toggled by class (no frame stepping in legacy; a 2-frame loop is cut line C) |
| `--swarm-dispatch` | 240 ms (Sorting Crew, 7.1) |
| `--swarm-rewrite` | 420 ms |
| `--swarm-stagger` | 90 ms |
| `--swarm-runner-stagger` | 60 ms |
| `--swarm-total-cap` | 1600 ms |
| `--swarm-undo-scale` | 0.6 (all beat durations and delays x 0.6 on Undo; hard cap 900 ms) |
| `--swarm-max-runners` | 8 on desktop, 4 under 768 px |
| `--swarm-ghost-offset` | 2 px |
| Crew easing | `--ease-out` for travel and reveal; `--ease-stamp` only for the dropped (added) item |

Reduced motion: all `--dur-*` and `--swarm-*` except `--dur-instant` collapse to 120 ms opacity fades; travel and zoom become instant; the Sorting Crew plays no Runners.

### 8.5 Perforation, postmark and focus: working snippets (rendered and checked in Chromium)

Perforated stamp (technique from css-tip, R14). The perforated layer is the outer element; the face sits inside so the holes only show at the edge. Shadow uses `filter: drop-shadow` so it follows the holes.

```css
.stamp {
  --r: 5px;                                   /* hole radius */
  width: 200px;
  padding: calc(var(--r) * 1.4);
  background: radial-gradient(50% 50%, #0000 64%, var(--gum) 66%) round
              var(--r) var(--r) / calc(2 * var(--r)) calc(2 * var(--r));
  filter: drop-shadow(0 1px 0 #2B221859) drop-shadow(0 2px 3px #2B22182e);
}
.stamp__face { background: var(--gum); padding: 10px;
               outline: 1px solid #584A3B66; outline-offset: -6px; } /* inner frame line */
```
Surface rule: stamps in the Drawer and the Album sit on `--parch`, never on bare `--paper` (gum against paper is 1.10, so the edge is decoration only); the 1 px static drop-shadow stays, and the album page background is `--parch`. On a `--gum` card the perforation holes would be invisible.

Circular postmark (SVG, single element; the text is also in `aria-label`). `textLength` keeps the date inside the ring. **This is one of five templates, not the system, and only the label "Met" was ever rendered.** Longer labels ("Unknown", "Missing", "Partly met") are wider than the 60-unit inner circle at 15 units bold (by estimate about 50 to 85 units), so:

- Centre label: `<text textLength="46" lengthAdjust="spacingAndGlyphs">` for "Met", "Unknown", "N/A"; "Partly met" is two lines at 11 px ("Partly" / "met").
- **Missing uses the rounded-square template** (a circular `textPath` cannot follow a rounded square): the date sits on a straight line along the top edge, the label in the centre.
- The `textLength="205"` on a path of circumference about 213.6 spreads 19 glyphs widely and leaves the start and end about 8.6 units apart; `[VERIFY]` it reads well.
- Five templates (circle double ring, circle dashed, rounded square, circle dotted, thin ring), all five labels rendered in the components page and covered by a snapshot test **before the postmark is called verified**. This revision has not rendered them (the sandbox blocked local file pages), so the snippet below is the earlier tested "Met" version.
- **Render gate (step 1):** a Playwright screenshot of all five templates with the longest labels ("Partly met", "Unknown") and a date with wide digits, in Chromium, Firefox and WebKit; the text must stay inside the ring in all three. If one engine fails, the fallback is a per-template `font-size` and `letter-spacing` from a build-time measurement, with no `textLength`. (MDN lists `textLength` for `textPath`, https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/textLength, read 2026-11-20; the per-engine table was not visible.)
- The chip next to a postmark carries the verdict for assistive tech; the postmark gets `aria-hidden="true"` when a chip is shown so the verdict is announced once. The `role="img"` and `aria-label` of the snippet are used only when the postmark has no chip. **A postmark is never struck on the vignette**: it sits on a gum-white postmark field (9.1), where verdict ink is 7.22 to 8.98 (8.1).

```html
<!-- once per page: a hidden sprite holds the ring path (width and height 0, not display:none; a class, not an inline style, for the strict CSP) -->
<svg class="sprite" width="0" height="0" aria-hidden="true">
  <defs><path id="pm-ring" d="M50 50 m-34 0 a34 34 0 1 1 68 0 a34 34 0 1 1 -68 0"/></defs></svg>

<svg viewBox="0 0 100 100" role="img" aria-label="Postmark: Met, checked 2026-11-20">
  <g fill="none" stroke="currentColor"><circle cx="50" cy="50" r="46" stroke-width="3"/>
     <circle cx="50" cy="50" r="30" stroke-width="1.5"/></g>
  <text font-size="10" font-weight="700" fill="currentColor">
    <textPath href="#pm-ring" textLength="205" lengthAdjust="spacing">OVERSEAS 2026-11-20</textPath></text>
  <text x="50" y="55" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor"
        textLength="46" lengthAdjust="spacingAndGlyphs">Met</text>
</svg>
```
Place on the stamp's postmark field (9.1) with `mix-blend-mode: multiply; transform: rotate(-12deg)` (a different small angle per verdict, from a seeded list, so marks look hand-struck but stay deterministic); the mark may overhang the frame by 4 px. The date is the real check date. Never print the word "CANCELLED".

Wavy killer bars for a closed cycle (SVG pattern, used only for cycle status). **They are drawn over the vignette area only, clipped to it; the scheme name and the written line "Closed 2026-07-31" sit outside the bars on `--gum`** so their contrast is unaffected:
```html
<pattern id="killer" width="24" height="10" patternUnits="userSpaceOnUse">
  <path d="M0 5 Q6 0 12 5 T24 5" fill="none" stroke="#7A2E22" stroke-width="2"/></pattern>
<rect class="vignette-area" width="100%" height="70%" fill="url(#killer)" opacity=".85"/>
```

Focus ring (stamp-edge look; works on light and dark surfaces because one band always contrasts):
```css
:focus-visible {
  outline: 3px solid var(--ink);           /* solid: a dashed ring loses lit area where the dashes break */
  outline-offset: 2px;
  box-shadow: 0 0 0 2px var(--gum), 0 0 0 5px var(--gum); /* light halo for dark surfaces */
}
```
(Decided for legacy: the ring is solid, as tested. The focus indicator must itself reach 3:1 (WCAG 1.4.11); ink on gum or paper is 13.21 to 14.52, and a dashed ring would lose lit area on `--paper`. A dashed second line one pixel outside the solid one is allowed as decoration only if time remains. `[VERIFY]` the ring on every surface during the a11y pass.) 2.4.11: sticky bars add `scroll-padding-top` and `scroll-padding-bottom` equal to their heights; acceptance check: tab through every control with the docket and roster visible and no focused control is fully hidden. **`forced-colors: active`:** icons and borders use system colours; verdict chips keep their literal words; the focus ring is `outline`-based (the halo is a `box-shadow` and disappears under forced colors, the outline remains).

## 9. Component specifications

### 9.1 Stamp card

| Element | Spec |
|---|---|
| Frame | Perforated (8.5), face `--gum`, inner hairline |
| Top line | Country name as text, IM Fell English Regular, 17 px min |
| Vignette | Procedural original motif (section 11.2), 4:3 |
| Postmark field | A postmark is never struck on the vignette. It sits on a gum-white **postmark field**: the stamp's bottom strip or a gum corner slip, at least 56 x 56 px, or on a slip on `--parch`; verdict ink on the field is at least 3:1 (7.22 to 8.98 on `--gum`, 5.17 to 6.43 on `--parch`). The mark may overhang the frame by 4 px for the hand-struck look. The landing beat B4 example follows the same rule |
| Surface | Stamps in the Drawer and the Album sit on `--parch`, never on bare `--paper`; the 1 px static drop-shadow stays; the album page background is `--parch` (8.5) |
| Bottom line | Scheme short name (Source Serif 4 600) left; denomination numeral right (IM Fell English 26 px) = **number of encoded rules** for the scheme. **Caption under the numeral** (Source Serif 4, 14 px): "N verified by a person", a separate count; "0 verified by a person" is allowed and honest, so 0 verified is distinguishable from listing-only |
| Tier C (listing only, no rules encoded) | An engraved **dash** instead of a numeral and the caption "Listing only, no rules encoded". A numeral never appears on a Tier C stamp |
| Accessible name | "LPDP SHARE, Indonesia, 12 rules, 0 verified by a person, condition Closed" (example); Tier C: "Manaaki New Zealand, listing only, condition Closed" |
| States | **Open**: mint, full colour, text "Open until DATE". **Closed**: used look, killer bars over the vignette only (8.5), text "Closed DATE" on `--gum` below the vignette. **Expected**: dashed frame, flat tone, text "Expected (typical window: ...)". **Unconfirmed**: diagonal watermark "Unverified" and a dashed frame; text "Dates not confirmed". **Open per programme** (Erasmus Mundus): condition Open, line "Deadlines set per programme", no date. **Source changed**: corner slip "Source changed, re-verify pending" plus the dashed frame. **Stale** (rule not re-read for over 180 days): label "Not re-read for N days" in the same slot, text first, colour second. A stamp with 0 verified and N > 0 encoded rules uses the dashed Unverified frame |
| Interaction | Whole card is one button or link; hover (only under `@media (hover: hover)`) moves the stamp 1 px with `transform` (the drop-shadow is static); focus ring per 8.5; min size 140 x 180 px (*estimate*, holds the caption; check at build) |
| Never | A percentage, a star rating, the word "eligible", or a numeral on a Tier C stamp |

State is never colour alone: each state has a distinct frame treatment and a written line. Counts on first load (spec §0.3 as read by the reviewer): 6 of 15 shipped stamps are Closed, 6 Unconfirmed, 2 Open, 1 Expected, so used-stamp and watermark states are the norm in the Drawer, not the exception.

### 9.2 Verdict chip and postmark

Two renderings of the same data: **chip** (lists, accordions) and **postmark** (on a slip or stamp, larger).

| Verdict | Label | Icon (pixel glyph, 16 px) | Border | Postmark shape | Ink and fill |
|---|---|---|---|---|---|
| `met` | Met | check | solid 2 px | circle, double ring | `#3F4A2A` on `#DDE3CC` |
| `partly` | Partly met | half-filled circle | dashed 2 px | circle, dashed outer ring | `#5A430F` on `#EFDDA8` |
| `not_met` | Missing | cross in square | double 4 px | rounded-square frame | `#853D2E` on `#F0D3CA` |
| `unknown` | Unknown | question mark in diamond | dotted 2 px | circle, dotted ring | `#4E4050` on `#E4DCE6` |
| `not_applicable` | N/A | dash in circle | thin 1 px | single thin ring | `#5C5045` on `#E6DCCB` |

Chip: height 28 (use `min-height`, not a fixed height, so the chip survives text spacing changes), padding 4 x 10, Pixelify Sans 14-15 px, icon left, label right, `aria-label` = "Met" (the visible label is the accessible name; the icon is `aria-hidden`). Every chip has a sibling or wrapper that opens Explain (the "Why?" button, min 44 px target). Every verdict row prints one reason line under the requirement name (S4).

In the prototype **Partly met appears only on count rules and always prints the count**, for example "Documents: 2 of 3 present". The note "Overseas estimate" is reserved for a future banded rule whose band the provider does not define; no prototype rule uses it.

### 9.3 Explain panel (Inspector's notes)

Fields in order: the one-sentence "In short" line (S5), verdict chip + requirement name; "You entered" (value, or "Nothing entered"); rule text (quoted) and area; reference date; rule version; source link (opens in a new tab with a visible indicator) and **Verified on** date; status (Verified / Unverified); "What would change this verdict" (link to the planner action). Behaviour: opens as a right drawer on desktop, a full-screen sheet on mobile; focus moves to the panel heading; Esc and a visible Close button close it and return focus to the trigger; the panel is a labelled region, not a modal on desktop (the page behind stays readable), a modal dialog on mobile (focus trapped). An unverified rule shows a dashed border and the word "Unverified" at the top.

### 9.4 Timeline as postal route

Semantics: an ordered list `<ol>` (always in the DOM, in date order). Visual: a dashed route (SVG) behind it; each stop is a small postmark (date + label); stops alternate above/below on desktop and stack vertically on mobile; the **today marker** is a parcel sprite. Stop types: deadline (stamp icon), preparation action (parcel icon), selection stage (loupe icon). Past stops are drawn solid, future stops dashed (and are labelled "Done" / "Upcoming" in text). Overdue stops carry the word "Overdue". Editing: keyboard-operable "Move", "Edit", "Delete" per stop (no drag-only).

### 9.5 Roster bar and docket bar

**Roster card** (168 x 72, *estimate*; a second text line is added): emblem 24 px, display name (Pixelify Sans 15 px), **capability line** (Source Serif 4, 14 px): "Rules engine" for Inspector, Planner and Telegraphist, "AI assistant" for Postmaster and Examiner, and for the Cartographer only while its optional summary is on (otherwise "Rules engine"); shuttered desks carry no capability line. State label with a **real state dot** (Idle: hollow ring; Working: filled; Waiting for you: ring + "!"; Not open yet: shutter glyph). The dot marks a true state and does not pulse. Selected card has a 2 px ink frame. Cards are buttons (see 4.4). Roster order: Postmaster, Inspector, Planner, Telegraphist, Examiner, Cartographer, Consul.

**Docket**: one line of text: scheme + "step n of 5: name" + a short status. **Five-step model for the core flow:** 1 Choose a stamp, 2 Declare, 3 Verdicts, 4 Plan (packing list and route), 5 Mount. Example: "Checking LPDP SHARE, step 2 of 5: Declare". Outside the core flow it shows the current station name only. The step is derived from the URL state (section 6). Step 5 means the album page: mounting from the Verdicts screen leaves the Docket at step 3, and the toast reads "Mounted in album. [Open album]" (the link goes to `/hall?place=album`). Docket controls: Pause ambient life, List view, Motion switch (Full / Reduced; also in the landing's top bar), Menu. **No language control in the prototype** (section 13). Menu holds Delete my data, How this works and About, in the same position on every screen (WCAG 3.2.6). Below the Docket row a one-line **demo banner** (9.10).

### 9.6 Chat as telegram

Header strip "OVERSEAS TELEGRAPH" (pixel font). User message: paper slip right-aligned with "SENT hh:mm". Assistant message: telegram strip left-aligned with "RECEIVED hh:mm", tag **AI assistant**, and any route chips. Body text always normal-case Source Serif 4. Input: a text field labelled "Message the Postmaster" and a **Send telegram** button. Loading: a tape-feed animation (instant under reduced motion) and text "Postmaster is writing". Error: slip "Telegram not sent. Check your connection and try again. [Try again]", shown on a provider error and when the request passes the 30 s timeout of spec §0.9. Under every assistant message that states a rule, date or number a **Sources** line prints the rule id, the official source link and "Verified on DATE" or "Not yet verified by a person"; a factual message with no tool result reads "No source used" (6.3). Placeholder under the input: "Use made-up details only. Do not type names, ID numbers or contacts." Before sending, obvious personal patterns (email addresses, phone-like numbers, 16-digit sequences) are replaced by `[removed]` and the line "Some details were removed before sending." appears; this is a second layer and not a guarantee, which is why the demo uses made-up data. When a spend or request limit is reached or the key is missing, the chat shows the degraded notice, for example "The demo chat is at its daily limit.", never an error page. If the deterministic eligibility guard of the spec replaces a message, the strip shows the fixed sentence "I cannot determine eligibility without running the Inspector. Open Verdicts for this stamp." and the visible line "Replaced: unsupported eligibility claim". In Replay mode (spec §0.16 item 2, cut line C, the demo fallback when the key or network fails) the chat shows the banner "Replay mode: scripted model answers" and the status table lists it as **Simulated**; only the model text is scripted.

Proposals use the Diff card of 6.3. **Apply** commits the change, then the Sorting Crew (7.1) plays; the button becomes **Undo**. The toast keeps the button's word: **Apply** produces "Applied." and **Undo** produces "Undone." (9.8). Telegram footer line: "The moving pointers are decoration. The change is made by the app after you press Apply." Chat messages live in memory only (gone on reload); the Undo stack is memory-only too, never stored, and lost on reload (6.3). **Dismiss** and Esc close a proposal without changing anything. Status: Planned (second ring); the Sorting Crew is cut line C.

### 9.7 Empty, loading and error states (copy is final wording)

| Place | Empty | Loading | Error |
|---|---|---|---|
| Stamp album | "Your album is empty. Pick a stamp in the Stamp Drawer and mount it here." [Open Stamp Drawer] | "Opening your album." | "The album could not be opened from this browser. Your saved stamps are not lost; reload the page. [Reload]" |
| Verdicts | "No check yet. Choose a stamp and send your dossier to the Inspector." | "Inspector is checking 14 rules." (count from data; plural forms per section 13) | "The Inspector could not read the rules for this stamp. The rules file is missing or damaged. [Copy error details] [Choose another stamp]" |
| Packing list | No check yet: "No check yet. Every item you are missing or still need to find out will appear here after the Inspector has checked a stamp. [Open the Stamp Drawer]" After a check with nothing to do: "Nothing to pack. No requirement of this stamp needs an action from you. Unverified rules are still listed on the verdicts page. [Open verdicts]" | "Planner is listing actions." | "Actions could not be built for this stamp. Your verdicts are unchanged. [Try again]" |
| Route | "Your route has no stops. Add a stamp from the album or an action from the packing list." For a Closed stamp: "No upcoming dates. This cycle closed on DATE and the next dates are not confirmed. Action stops from your packing list still appear here." For an Unconfirmed stamp: "No upcoming dates. The next dates are not confirmed. Action stops from your packing list still appear here." | "Telegraphist is drawing the route." | "The route could not be drawn. Dates are unchanged. [Show list]" |
| Offline | "You are offline. The hall works with saved data. Changes are kept on this device. Do not reload this page until you are online." (banner; the reload sentence is dropped only if a service worker ships, spec §0.20) | | |
| Verdicts, no saved check at `step=verdicts` | "No check yet. Choose a stamp and send your dossier to the Inspector." [Open the Stamp Drawer] | | |
| Unknown stamp, rule or place in the URL | "That stamp was not found: `<id>`. [Open the Stamp Drawer]"; "That place was not found. [Open the Stamp Drawer]"; for a known stamp with an unknown rule: "That rule was not found. [Close]" above the visible verdicts (inline notices, `role="status"`) | | |
| Stamp Drawer | "No stamp matches these filters. [Clear filters]" | "Opening the Stamp Drawer." | "The stamp list could not be read. The data file is missing or damaged. [Reload]" |
| Delete my data | | | "Your saved data could not be removed from this browser. Close other tabs of Overseas and try again. [Try again]" |
| Saved data unreadable | | | "Your saved data could not be read. [Start fresh] [Keep and try later]" (every read of local storage is validated against a versioned schema; nothing is deleted silently) |

Rules: errors say what failed and the next action, never apologise, never vague. Loading says what is loading.

Loading text is shown only when the real work lasts longer than 300 ms (a timer started at the call and cleared at the result); below that nothing is shown, so the local rules engine, planner and route never show fake waiting (3.5). Once shown, a loading line stays at least 600 ms so that it can be read. 300 ms and 600 ms are design choices, to tune in the usability test.

**Declaration slip errors (final wording).**

- Date not real: "That date does not exist. Check the day, month and year, or choose I do not know."
- Date of birth in the future: "Date of birth is in the future. Check the year."
- GPA out of scale: "GPA must be between 0 and <scale max> on the <scale> scale. Change the scale or the number, or choose I do not know."
- Test date in the future: "Test date is in the future. Enter the date the test was taken."
- Empty field on Next: "Enter an answer or choose I do not know."
- Not a number: "Use digits only, with a point or a comma for decimals."

Rules: validate when the user presses Next; focus moves to the first invalid field; an error summary at the top of the slip lists each error as a link (WCAG 3.3.1 and 3.3.3); every message names the field and the fix; "I do not know" is always the way out and creates an Unknown verdict, never a blocked step. **Error details:** [Copy error details] copies the stamp id, data version, engine version and error code to the clipboard as plain text and sends nothing, because the core flow calls no API; the About page says where to send it (9.13).

### 9.8 Toasts

Slips pinned under the docket. Status toasts use `role="status"` (polite), errors `role="alert"`. Auto-dismiss at 6 s for success only; pausing on hover and focus; errors persist until dismissed; each toast has an action when one exists ("Undo", "Open album"). Undo toasts stay at least 10 s and stay while hovered or focused (success toasts without an action keep the 6 s above). Wording keeps the action name from the button: button **Mount in album** produces toast "Mounted in album. [Open album]". **Remove from album** and **Delete** (a route stop) act at once, with no confirm dialog, and show "Removed from album. [Undo]" and "Stop deleted. [Undo]"; Delete my data keeps its dialog because it is irreversible. Max 2 visible; reduced motion = fade only.

### 9.9 Buttons and inputs

Primary: `--airmail-red` fill, `--gum` text (5.87), 2 px radius, hard shadow 2 px ink on press-down feel; Secondary: `--gum` fill, 2 px ink border; Link: `--airmail-blue`, underlined. Min height 44 px (use `min-height` everywhere; fixed-height chips, nameplates and panels fail the text-spacing check of 12). Inputs: 2 px `--ink-soft` border (5.04+ on parch; 7.9 on gum), label above, hint below in `--ink-muted` **on `--gum` or `--paper` only** (on `--parch` use `--ink-soft`), error below with icon + text + `aria-describedby`; errors never colour-only.

### 9.10 Banners

| Banner | Text and rules |
|---|---|
| Demo | One line in the Docket row of every `/hall` view, no close button: "Demo. Use made-up data only. Your answers stay on this device. The host sees ordinary web-request data, and AI helpers send a small summary only after you allow them." The last clause ("and AI helpers send a small summary only after you allow them") is rendered only when a model feature is built (spec §0.2 item 7); until then the string ends after "web-request data." The line may wrap to two lines on narrow screens (text-spacing rule of section 12) |
| Out of date | S4: "Out of date" plus dimmed luggage tag after a dossier change; the same line on every screen built from the check (Packing list, route stops from actions, album stamps), S4 rules |
| Source changed | On the stamp card (corner slip, 9.1) and in the Explain panel of every rule citing that source: "Source changed, re-verify pending"; "Verified on" becomes "Verified on DATE, source changed since" |
| Stale | "Not re-read for N days" in the same slot as Source changed |
| Cycle | Open, Closed, Expected, Unconfirmed texts of S4 |
| Offline | 9.7 |

All banners are text first, colour second.

### 9.11 Dialogs

| Dialog | Wording and rules |
|---|---|
| Delete my data (Menu) | "Delete saved data on this device? This removes your dossier, album, route and any suggested changes. [Delete] [Keep]". Success toast: "Deleted. Your saved data is removed." Error: 9.7 |
| Model consent (before the first model call: Postmaster, Explain in plain words; second ring) | Plain wording of what is sent, to whom, and that processing happens outside Indonesia. Buttons: "Allow for this session" and "No thanks, keep using the rest". Declining never blocks any other feature. English in the prototype |
| Key help | Opens from the visible **Keyboard help** button, and from `?` only while focus is inside the hall group |

Dialogs are modal with a focus trap, Esc closes (except where a choice is required), focus returns to the trigger.

Delete my data also clears session storage and the in-memory Undo stack; the motion preference is not personal data and is kept. Model consent is held in session storage only ("Allow for this session") and never persisted. The Menu shows "Saved on this device on DATE" and the nudge "Using a shared computer? Delete my data when you finish."

### 9.12 Disclaimer copy

One string, used everywhere: "Verdicts come from a rules engine that applies published requirements. Each requirement shows its source and whether a person has re-read it. AI helps explain, plan and chat. It does not decide, and the scholarship provider always makes the final decision." Placed on the About page, the Postmaster header and the consent dialog. Short form on S4: "Decision support only. The provider decides." 

### 9.13 About page blocks

The About page (`/about`) carries, in this order: **Status** (the table of spec §0.17, rendered verbatim from `data/status.json`, which equals it on the submission date); **Data sources** with an accuracy roll-up generated from data and test runs (for example "68 rules, V verified by a person, golden cases passing N of N", numbers filled by the build, never typed); **AI use** (the in-product models listed by id and prompt version, read from the same constants the server uses, plus the disclaimer of 9.12); **Privacy and data** (five lines: what stays on this device: dossier, album, route and the motion preference; what the host sees: IP address, user agent, URL and time, kept in host logs for the host's retention period `[VERIFY]`; what a model call sends: derived fields only, no names or documents, to the model provider outside Indonesia, only after consent; how to delete: Menu, Delete my data; who to ask: team contact `[fill in]`); **Accessibility statement** and **Known limitations**; **Reporting a problem**: "To report a problem, send the copied error details to the team contact listed here."; and the notice "Overseas is an independent student project. It is not affiliated with, endorsed by or sponsored by any scholarship provider, government or university named in it. Names are used only to identify the programmes. Rule summaries are in our own words with links to the official page; always confirm on the official site." When the chat exists the page also carries "The moving pointers are decoration. The change is made by the app after you press Apply."

## 10. Hall scene content spec (for the artist/dev)

- Scene palette: wall `--parch` with wainscot `--parch-2`; floor warm wood from the reference (`#D4B297` / `#AA8A72`); chrome `--harbour`; brass accents `#B08A2E` (decoration only).
- Props per station (sprite symbols), **legacy target about 25 props** (section 11.7): counter + bell + tube hub; bench + loupe + gauge; packing table + parcels + twine; chart table + globe + dividers; consular window with shutter; telegraph booth + key + tape; document desk + lamp; stamp lectern + open album; sorting rack with 7 labelled pigeonholes; postmark press; harbour windows with sea view; door; potted plant; two ceiling lamps; tube pipes; clock face as a **static sprite** (no real-time clock: server-rendered time would mismatch on hydration and is auto-updating content under WCAG 2.2.2). The rest of the earlier 70-prop list is cut line C.
- Pigeonhole labels are HTML text, not baked into art.
- Windows show 3 ships + 1 plane + a lighthouse (the freshness lamp is a separate sprite so the label can be live).
- Budget: at most 1,500 rendered path/rect/circle elements (section 4.2), about 25 props + 7 clerks (one template) + 20 tube segments.

## 11. Asset pipeline (original art, cheap and consistent)

### 11.1 Principles

1. **All art is original.** The reference sheets (`image.png`, `image-1.png`, `image-2.png`) are mood references only. No tracing, no stamp from a real country's series, no national emblem or currency artwork; country names appear as text only.
2. **One master palette**: the union of the section 8.1 tables and the section 10 scene colours (about 40 values, *estimate*). A build script fails if any `fill`, `stroke`, `stop-color`, `flood-color`, inline `style`, `<style>` block or component CSS value is outside the palette, after normalising shorthand and `rgb()` forms; only `none`, `currentColor`, `url(#id)` and palette values pass. A `<use>` counts as the elements of the symbol it expands (a `<use>` of a 40-path symbol counts 40 toward the 1,500 cap). Consistency comes from the palette, not from a single hand.
3. **Vector first.** SVG `<symbol>` sprites, SVGO-minified; no raster except the grain tile and optional baked background.
4. **Line language:** engraved hatching (parallel lines, 45 degrees) drawn as an SVG `<pattern>` fill, never as individual lines (section 4.2); flat gouache fills, 1 px darker outline, no gradients inside sprites. That is the "engraved stamp" look and it differs deliberately from voxel 3D.

### 11.2 Procedural stamps (the main cost saver; in the build order at step 0)

A stamp is generated from a record, so 15 schemes (or 200) need no hand art:

```
stampSpec = { frameStyle: 1..4, palette: "sage|rose|navy|mustard|teal|plum", motif: "mountain|sea|plain|skyline|forest|desert|island|river|campus|coast",
              countryText, denominationNumeral, seed }   // numeral is derived from the encoded-rule count at call time, not stored (spec 0.12 stampFace)
```
- **legacy generator (cut line A): 1 frame style, 3 palettes (sage, rose, navy = `--harbour`), 4 motifs (sea, mountain, skyline, plain), 2 layers.** The full set (4 frames, 6 palettes with `--teal-fill` and `--plum-fill`, 10 motifs, 3 layers) is cut line C. Never a recognisable national landmark.
- Deterministic (`seed` from scheme id) so the stamp is identical on every load. The data stores the full-set values for the 15 shipped stamps (spec §0.12: equal to `deriveStamp(id)`, 14 distinct palette-and-motif combinations, no two neighbours alike in data order, validator D-14). With only 12 combinations at cut line A, 15 uniform draws would repeat visibly (expected about 8.75 distinct, probability arithmetic), so the cut-line-A generator renders the stored values through the **clamp tables** below. Frame style: every stored `frameStyle` renders as frame 1. The seed still varies the hatching direction and density.

**Clamp tables (cut line A only; cut line C draws the stored values as they are).** Fixed lookups, not draws, so the result is stable:

| Stored palette | Rendered palette | | Stored motif | Rendered motif |
|---|---|---|---|---|
| sage | sage | | sea | sea |
| rose | rose | | mountain | mountain |
| navy | navy | | skyline | skyline |
| mustard | sage | | plain | plain |
| teal | navy | | forest | mountain |
| plum | rose | | desert | plain |
| | | | island | sea |
| | | | river | skyline |
| | | | campus | skyline |
| | | | coast | sea |

Result on the 15 shipped stamps in the seed's data order, computed with a script on `data/research/schemes.json` on 2026-11-20: 10 distinct combinations out of 12, and no two neighbours with the same rendered pair. A build check asserts the no-neighbour rule on the clamped result, in data order and in the Drawer's default sort order on the build date (Open, Expected, Unconfirmed, Closed, then name; the spec's D-14 names only "default Drawer order", `[VERIFY]` which of the two it means). A new scheme whose clamped pair equals a neighbour's must set its own `stamp.palette` and `stamp.motif`.
- Output is inline SVG rendered server-side or at build time; typical size 2-4 kB each.

### 11.3 Hand-authored sprites

- **legacy scope: about 25 props, one clerk body template recoloured per role with 2 poses (idle, working), about 12 icons** on a 2:1 isometric grid in an SVG editor, exported as `<symbol>`s into one sprite file. The earlier plan (70 props, 7 x 4 clerk frames, 30 icons) was about 90 h of art and art-code by the reviewer's *estimate* and is cut line C. Sprite budget 150 kB gzip (target).
- Icons: about 30 pixel-grid 16 x 16 icons drawn in the same editor (verdicts, emblems, chrome). A generic third-party icon library is **not** used as the main set (visual default; also avoids licence tracking).
- Quality gate: every sprite is viewed at 1x and 2x on `--parch`, `--gum` and `--harbour` before merge.

### 11.4 Sound (optional, last, muted by default)

Planned and optional. If built: synthesised at runtime with WebAudio (stamp thump = 80 ms filtered noise burst, bell = two sine partials with decay, paper rustle = band-passed noise), so there is **no asset licence** to track. Muted by default; one visible toggle; never autoplay; no information is conveyed by sound alone.

### 11.5 Licences

| Asset | Licence | Note |
|---|---|---|
| Pixelify Sans | SIL OFL 1.1 | Read (R15) |
| IM Fell English | SIL OFL 1.1 | Read (R15) |
| Source Serif 4 | SIL OFL 1.1 | Search (R15); confirm on the Google Fonts page when installing |
| Sprites, icons, stamps | Original, owned by the team | Keep source SVGs in the repo |
| World map outline | `[VERIFY]` Natural Earth (public domain per its terms) | Confirm on naturalearthdata.com before use |
| Leaflet tiles | `[VERIFY]` OSM tile usage policy and attribution | Not used in the first ring |

Fonts are self-hosted (no runtime request to a third-party font CDN).

### 11.6 File-size and build rules

Sprite sheet at most 150 kB (gzip); hero at most 70 kB; fonts at most 125 kB (landing) and 175 kB (`/hall`); grain tile at most 8 kB; no asset above 100 kB without a written reason; at most 1,500 rendered elements in the hall SVG. The build prints these numbers; CI fails above budget.

### 11.7 Art budget and time boxes (all hours are *estimates*, not measurements; hard caps)

The art is cut line A2 and is never cut, but its size is capped. When a cap is reached, ship what exists and stop. Dates are binding (spec §0.15).

| Asset class | legacy scope | Estimate | Hard cap |
|---|---|---|---|
| Procedural stamp generator (code) | 1 frame, 3 palettes, 4 motifs, 15 stamps max | 8 h | 10 h |
| Stamp card, chip, 5 postmark templates | components page | 8 h | 10 h |
| Hall shell (wall, floor, windows, door, tubes) | static | 8 h | 10 h |
| Props | about 25 | 12 h | 15 h |
| Clerks | 1 body template, 2 poses, 7 recolours and emblems | 6 h | 8 h |
| Icons | about 12 | 3 h | 4 h |
| Hero | 5 layers desktop, 4 mobile, grain | 10 h | 12 h |
| Landing beats | B0, B3 crossfade, B4, B6 | 8 h | 10 h |
| Total | | about 63 h | 79 h |
| Sorting Crew (7.1), cut line C, not in the total above | `planSwarm`, Runner, Survey frame, GhostSwap, wiring, reduced and mobile variants | 6 h | 10 h |

**Maximum stamp count: 15** (the shipped schemes), all generated; no stamp is hand-drawn.

Time boxes: by **2026-11-28**, cut line A components exist in List view with the legacy stamp generator, and the static hero (B0) is done for the 2026-11-30 video. By **2026-12-07**, Hall static art and hotspots exist (build step 6). Gate on 2026-12-07: if the Hall is not at "static art plus working hotspots", the art scope is reduced to the legacy scope of the table above (one clerk body template, 2 poses, about 25 props, about 12 icons; landing 5 layers desktop, 4 mobile, beats B0, B3, B4, B6) and, only if that is still not reached, the Hall falls back to **one illustrated hall image with the same hotspots and the same List view**; the Hall is never dropped and the theme is not cut.

**Shot list for the 2026-11-30 video from the A and A2 assets** (any frame that is a mock-up carries the on-screen label "Mock-up"): (1) the static hero B0; (2) the Stamp Drawer with the four stamp conditions; (3) one postmark struck on a gum postmark field (a CSS animation, labelled Simulated unless it is the live app); (4) the static Hall. The Sorting Crew is Planned and is not part of this video.

## 12. Accessibility (WCAG 2.2 AA is the target)

Status: Planned. Nothing here is claimed as passed until audited.

| Area | Specific requirement for this world |
|---|---|
| Plain alternative | **List view** is a full peer of the hall, not a fallback hidden in a menu: a toggle in the docket and a link at the top of the landing. It shows the same stations, verdicts, packing list, route and album as lists/tables, plus the Docket line, the Staff roster as a text list ("Inspector: ready", "Postmaster: Not open yet") and the data-freshness line. State is remembered (local storage, wrapped in try/catch) and in the URL (`?view=list`). **Parity test (Playwright):** for every station and action in the Hall the same action exists in List view with the same label, result and URL state, and the reverse. Under 768 px the card layout of 4.3 is the List view: one component renders both. |
| Keyboard | Section 4.4. No keyboard trap. Esc closes panels. Visible focus on every control. |
| Focus appearance | Section 8.5 ring. 2.4.11 (R10): sticky docket and roster must not hide focus; `scroll-padding` set. |
| Targets | Hotspots, buttons, chips with actions at least 44 x 44 px (AA minimum is 24 x 24, R10). |
| No drag-only | 2.5.7: dragging is never required (file upload has a button; route edits have Move buttons). |
| Screen readers | Hall is a labelled group; each station is a button with name + state ("Inspector, working"); verdict chip text is the label; live region announces results: "Inspector finished: 3 Met, 1 Partly met, 2 Missing, 1 Unknown." Decorative art is `aria-hidden`. Never `role="application"` (R13). **Minimum screen-reader evidence for Final Day:** one scripted run of the core flow on NVDA with Firefox or Chrome (Windows) and one on VoiceOver with Safari (iOS), recorded as a text log of what was announced at each step; TalkBack is out of scope for the prototype and is listed as a known limitation. |
| Motion | Section 5.6, 7, 7.1. Two-layer control (OS + in-page switch). Ambient pause control. No flashing (nothing flashes more than 3 times a second; there are no flashes). |
| Colour | Section 8.1; verdicts are icon + text + border + colour; contrast table is the source of truth; any new colour pair is added to the table with a computed ratio before use. |
| Text | Resizable to 200 percent without loss; line length at most 68 ch; no text in images (nameplates, labels, rack labels are HTML). The viewport meta never contains `user-scalable=no` or `maximum-scale` (an `rg` lint in CI); font sizes are `rem`-based; the layout test also runs with the browser default font size at 200 percent. |
| Forms | Visible labels, hints and errors programmatically associated; "I do not know" option on every question; no time limits; no login in the core flow (3.3.8 satisfied trivially, R10). |
| Zoom/reflow | At 400 percent zoom or 320 px width, the card layout (4.3) applies. |
| Language | `lang` attribute follows the UI language; original-language scheme names marked with their own `lang`. |
| Maps and charts | Data table alternative for every map or chart (R13). |
| Text spacing | 1.4.12: panels, chips and nameplates survive line-height 1.5, paragraph spacing 2x, letter-spacing 0.12em, word-spacing 0.16em with no clipping (`min-height`, never fixed height) |
| Hover and focus content | 1.4.13: landing clerk role lines and any tooltip are dismissible with Esc, hoverable and persistent |
| Key shortcuts | 2.1.4: `?` works only while focus is inside the hall group; a visible Keyboard help button always works |
| Pause, stop, hide | 2.2.2 (A): ambient pause control in the docket (the landing has no auto-playing motion, 3.6); no auto-updating clock |
| Consistent help | 3.2.6 (A): How this works and About sit in the same Menu position on every `/hall` view and on `/about` |
| Redundant entry | 3.3.7 (A): the dossier is entered once and reused; the slip pre-fills and never asks the same field twice in a session |
| Forced colors | `forced-colors: active` rules of 8.5 |
| Target size | 2.5.8: 24 px is the AA minimum; our rule is 44 px, with the hotspot geometry of 4.1 |
| Authentication | 3.3.8: no login in the core flow |
| Status messages | 4.1.3 (AA): every message that appears without a focus move sits in a persistent live region or has `role="status"` or `role="alert"`: verdict-arrival summary, Stamp Drawer result count, Out of date banner, Mounted and Removed toasts, Applied and Undone results, offline banner, "Postmaster is writing". The live region exists in the DOM before its text changes. Test: Playwright asserts the region at load and its text after each action. |
| Navigation and focus | The app is a query-parameter SPA, so it sets what a page load would: `document.title` per state ("Verdicts for LPDP SHARE - Overseas", "Declaration slip - LPDP SHARE - Overseas", "Stamp Drawer - Overseas"; 2.4.2 Page Titled, A); on a `station`, `step` or `place` change by user action focus moves to the new panel or step heading (`tabindex="-1"`), and Back returns focus to the control that opened it; the Docket is not a live region (the heading focus move is the announcement); one `<h1>` per view, headings in order, landmarks `header`, `main`, `nav` (List view) and `aside` (Notes). Test: for each URL state the title is unique and focus is inside the new region. |
| Input purpose | 1.3.5 (AA): date-of-birth fields carry `bday-day`, `bday-month`, `bday-year` autocomplete tokens (6.2 S3) |
| Sorting Crew | 7.1 overlay is `aria-hidden`, `pointer-events: none`, has no focusable child; the change is announced once in the polite live region; focus stays on Undo; any key or pointer press skips; reduced motion and forced colors versions; no information by motion or colour alone. Tests 3, 5, 6, 7, 12 of 7.1. |
| Automated + manual | axe in CI through `@axe-core/playwright` with `withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'])` on landing, hall, list view, verdicts, explain, `/about` and `/dev/components`, each at desktop and 375 px and once with `reducedMotion: 'reduce'`; a `forcedColors: 'active'` run of Verdicts and Explain; from step 1 the components page is audited in three emulations (default, forced colors, reduced motion). `[VERIFY]` which 2.2 rules `wcag22aa` contains in the pinned axe version (`axe.getRules(['wcag22aa'])`); the 2.2 criteria axe cannot check (focus not obscured, redundant entry, consistent help, dragging) are manual-run items. Also: manual keyboard-only run; the screen-reader runs above; reduced-motion screenshot review. `[VERIFY]` the wording of 2.1.4, 1.4.12, 1.4.13, 3.2.6, 3.3.7 on the W3C pages when implementing |

## 13. i18n and localisation

- **Prototype UI language: English only** (handbook rule 1). All strings live in one message catalogue keyed for later translation, with no literals in components. An Indonesian translation and the ID/EN switch follow as a second-ring step (cut line B, spec step 9b); the Language control is not rendered until then (no dead control). Documents (this one, the spec, the proposal) are English only.
- Text expansion (for the later Indonesian UI): no source was found for an exact ratio; design for **+35 percent** and verify with a pseudo-locale (+35 percent, accented) in the Playwright layout test. Roster and chip labels allow two lines; buttons never truncate; no fixed-width text containers.
- Pixel-font strings are short labels only.
- Counts use `Intl.PluralRules` (or an ICU MessageFormat message) from the catalogue, never string concatenation ("Inspector is checking 1 rule" and "14 rules"); the pseudo-locale test includes counts of 0, 1 and 2, and a Vitest rule checks that every catalogue key with a count has `one` and `other` forms.
- Locale is not in the URL in the prototype: the active language is stored with the dossier preference (try/catch) and sets `<html lang>`, so shared links stay `/hall?...`. A locale path segment (`/id/hall`, the Next.js `[lang]` pattern) is a full-product decision because it would move every route and the URL contract (https://nextjs.org/docs/app/guides/internationalization, read 2026-11-20).
- Dates: absolute and locale-aware (ISO 8601 in data; formatted with `Intl.DateTimeFormat` per UI language, e.g. "20 Nov 2026"; time zones shown with WIB/WITA/WIT where a time matters). `lang` is set on `<html>` and on original-language fragments.
- Official scheme terms keep the original wording plus a translation line.
- Postmark text uses `OVERSEAS` + ISO date (language-neutral).

## 14. Content and copy rules

1. Plain verbs, sentence case, no emoji, no capital-only labels except the fixed telegram header and postmark rings.
2. Never "eligible". Use "No blockers found against verified rules" / "Blocked" / "Needs info".
3. Name things the same everywhere: dossier, stamp, postmark, album, route, packing list (glossary, section 16).
4. **AI disclosure in the UI:** the About page, each assistant message and the consent dialog say AI is used. Rule verdicts are produced by deterministic code, not by a model. Text is the single string of 9.12 (it no longer says "verified requirements": most rules are not yet re-read by a person).
5. Demo data is labelled "Example with synthetic data" wherever shown.
6. No invented metrics: no stat cards, no fake activity feed, no testimonials, no "trusted by" bar, no counts that are not from the data.

### 14.1 Self-critique pass against the "AI default" tells (what was revised)

| Tell | Where it could have appeared | Revision |
|---|---|---|
| Cream + serif + terracotta | The reference palette is cream and serif | Accent is airmail vermilion `#A63D2B`, not `#D97757`; identity moved to harbour navy chrome, pixel UI and postmark interaction |
| Tracked-out all-caps eyebrow labels | Section labels, telegram header | None above headings; the only caps are the fixed telegram header and postmark ring text |
| Coloured left stripe on cards | Roster cards (Agent Office has a top colour tab) | Agent colour appears only on a small emblem tab and carries no meaning; states use real state glyphs |
| Bento / identical card grid | Landing features | Beats vary in composition: each is a different scene, not a card grid |
| Decorative pulsing dots | Roster/state | Dots mark real state and do not pulse |
| Fake stats/feeds | Landing and hall | Only the sourced survey line (with its caveat) is used |
| Generic AI icons / Lucide | Chrome icons | Original pixel-grid icons |
| Endless loops | Ambient life | Pausable, off with reduced motion, off-screen pause, limited to windows |

## 15. Mapping to STACK 2026 theme and judging

- **"Agent of the Ocean"**: the harbour, ships, airmail routes and the postal route timeline put the ocean in the product; the seven agents are the crew of the hall. **"Vibing Beyond the Code"**: the vibe is the interface (postmarks, album, tubes), but the substance (rules engine, sources, dates) stays visible.
- **Functionality 30**: the world is functional UI (section 3.2), every station maps to a real function, the core flow is one path, and nothing important is art-only.
- **Usability / Accessibility 10**: List view, keyboard path, reduced motion, 44 px targets, plain copy, colour-independent verdicts, error and empty copy written (sections 9.7, 12).
- **Problem fit 20 / Validation 10**: the design shows readiness per requirement with sources, not a match score; the usability test script is in the spec (owner: fullstack-dev).
- **Final Day**: the greybox fallback (List view with stamps and chips) is a complete, honest product, but it is **not** the pitch. Cut line A2 (section 17) keeps the static Hall, the static hero and the stamp theme on the Final Day start state. If the dossier travel or the scroll motion slips, the Hall still stands, and List view is the fallback for users, not for the pitch. The Sorting Crew (7.1) is a second-ring delight at cut line C and is never part of the Final Day core.

## 16. Glossary (names to copy verbatim into the spec)

| Id or term | Display name | Notes |
|---|---|---|
| Product | **Overseas** | |
| World | **Overseas Post Office**, room: **Harbour Sorting Hall** | |
| `postmaster` | **Postmaster** | Orchestrator chat |
| `inspector` | **Inspector** | Eligibility verdicts |
| `planner` | **Planner** | Gap to actions |
| `cartographer` | **Cartographer** | Living cost and map |
| `community` | **Consul** | Community, embassy, alumni digest |
| `telegraphist` | **Telegraphist** | Timeline, deadlines, reminders |
| `examiner` | **Examiner** | Document review |
| Place (postmaster) | **Postmaster's Counter** | |
| Place (inspector) | **Verification Bench** | |
| Place (planner) | **Packing Table** | |
| Place (cartographer) | **Chart Table** | with globe |
| Place (community) | **Consular Window** | |
| Place (telegraphist) | **Telegraph Booth** | with the Route Board |
| Place (examiner) | **Document Desk** | |
| Scholarship | **Stamp** | one per scheme |
| Cycle status | **Stamp condition**: Open / Closed / Expected / Unconfirmed | |
| Profile | **Dossier** | |
| Requirement | **Slip** | |
| Seven areas | **Sorting Rack** (pigeonholes): Eligibility, Academic standing, Tests, Experience, Documents, Commitments, Selection stages | |
| Verdict | **Postmark**: Met / Partly met / Missing / Unknown / N/A | codes `met, partly, not_met, unknown, not_applicable` |
| Scheme summary | **Luggage tag**: "No blockers found against verified rules" / "Blocked" / "Needs info" | |
| Explain | **Inspector's notes** | button label "Why?" |
| Gap actions | **Packing list** | |
| Timeline | **Postal route** (the Route Board) | stops = postmark dates |
| Watchlist | **Stamp album** | action "Mount in album" |
| Catalog browse | **Stamp Drawer** | |
| Quick check form | **Declaration slip** | |
| Task bar | **Docket** | |
| Agent bar | **Staff roster** | |
| Profile panel | **Dossier drawer** | |
| Chat | **Telegram** | |
| Data freshness | **Lighthouse lamp** | label "Rules last verified DATE", or "Not yet verified by a person" until every rule in use has a `verifiedAt` |
| Plain version of the world | **List view** | |
| Unbuilt desk | **Shuttered desk** | "Not open yet" |
| Tubes | **Pneumatic tubes**, canister | |
| Edit animation | **Sorting Crew** | plays only after Apply or Undo on a Postmaster proposal; Planned; Simulated (decorative); cut line C |
| Crew sprite | **Runner** | decoration, not an agent |
| Outline on a changed item | **Survey frame** | corner ticks plus label slip |
| Mark left on a changed item | **Changed slip** | text "Changed" or "Restored" |
| Chat proposal card | **Diff card** | before and after rows with Apply and Undo |
| Crew code names | `SwarmLayer`, `Runner`, `SurveyFrame`, `GhostSwap`, `planSwarm`, `useSwarmPlayer`, attribute `data-swarm-id`, tokens `--swarm-*` | copied verbatim into the spec |
| Area where a postmark is struck | **Postmark field** | gum-white; never the vignette (9.1) |
| Last slip page | **Check your answers** | answers with Change links, then Send (6.2 S3) |
| Synthetic example profile | **Demo dossier D1** | born 1996-04-10, age 30 on 2026-12-31, IELTS 6.0 taken 2024-03-02; the wireframes, screenshots and usability-test fixture (6.2; spec §0.2 item 2) |
| Blocked-age demo profile | **Demo dossier D2** | born 1990-12-31, age 36 on 2026-12-31, limit 35; the demo script and golden case G-AGE-2 (spec §0.2 item 2, §0.19) |
| Proposal operations | `set_dossier_field`, `mount_stamp`, `remove_stamp`, `add_route_stop`, `move_route_stop`, `remove_route_stop` | the closed enum of six; copied from spec §0.16 item 2 |

## 17. Prototype build order and cut lines

Order is by value to Functionality (30) first, then the theme. Each step ends with something demonstrable.

| Step | Build | Cut line |
|---|---|---|
| 0 | Tokens, fonts, palette check, sprite pipeline smoke test, minimal procedural stamp generator (3 palettes, 4 motifs, one frame style; 11.2), `pnpm perf` Lighthouse budget gate (5.7) | A |
| 1 | Components page (`/dev/components`): stamp card on the step 0 generator (full generator legacy) (all states), verdict chip + 5 postmark templates, explain panel, toasts; gates: all five postmark templates rendered with the longest labels in Chromium, Firefox and WebKit (8.5), axe clean on the page in default, `forced-colors: active` and reduced-motion emulations | A |
| 2 | **Verdicts + Explain in List view** with fixture data and real sources | A (this is the product) |
| 3 | Declaration slip and dossier drawer | A |
| 4 | Packing list and postal route (list/vertical first) | A |
| 5 | Stamp Drawer and Stamp album (local persistence) | A |
| 5b | Source-change simulation UI: corner slip "Source changed, re-verify pending", "Not re-read for N days" label, Explain lines (spec step 5b: `scripts/check-sources.ts`, five fixture pages plus two controls; must exist before the trial on 2026-12-09) | A2 |
| 6 | **Static Hall** (art, hotspots, docket, roster, states, shutters) | **A2** |
| 7 | Dossier travel through tubes and postmark thump | B |
| 8a | **Static landing hero** (B0 layers, no scroll motion, Motion switch in the top bar, `100svh` stage, LCP = H1; built first for the 2026-11-30 video, spec §0.15 time boxes) | **A2** |
| 8b | Landing scroll-driven layers (5 desktop, 4 mobile), beat ranges of 5.2, beats B3, B4, B6, reduced-motion and mobile versions (the static hero is step 8a) | B |
| 9 | Accessibility, performance and reduced-motion pass (axe, keyboard, screen reader, Lighthouse); identity check: five screenshots (landing B0, Drawer, Verdicts, Album, Hall) shown to two people outside the team who say in one sentence what the app is about, answers recorded in `docs/trial/`, no metric claimed | A (cannot be skipped) |
| 9b | Indonesian translation of the core-flow strings and the ID/EN switch (the Language control is rendered only now) | B |
| 10 | Second ring (spec steps 10a to 10d): Explain in plain words, Telegram chat (10b) with proposals, Apply, Undo, Diff card, live region and the Changed slip (the **static version** of chat edits), Document Desk (10c), Chart Table (10d) | C |
| 10b2 | **Sorting Crew** (7.1): `planSwarm` with unit tests, Runner and Survey frame on `/dev/components`, GhostSwap (one text field, then list add and remove), wiring to Apply and Undo, reduced, forced-colors and mobile variants, the swarm test group (tests 1 to 16 of 7.1). The static version is the default build and is part of step 10b; estimate 6 h, hard cap 10 h (estimates, not measurements) | C (cut first within C) |
| 11 | Beats B1, B2, B5, 8-layer hero, full stamp generator, clerk loop, ambient life, sound | C |

Cut lines: **A** = minimum function that must exist on Final Day; **A2** = the user's requirements 1 to 4 in their lowest form, **never cut**: a static Hall illustration with real hotspots and a static hero, in the stamp theme. If time runs short, A2 ships static; the theme is cut for nothing. **B** = motion (scroll-driven landing, tube travel, postmark thump) and the Indonesian translation with the ID/EN switch (step 9b). **C** = only if A, A2 and B are stable. The static version of chat edits (commit, Changed slip, toast, 120 ms fade) is part of step 10b; the Sorting Crew (10b2) is cut first within C, and inside it a phone recording below 30 fps halves the Runner count and drops the Ghost swap before anything else is touched (7.1). Time boxes and hard caps for the art are in 11.7.

## 18. Honest status table

**Single source:** the status table of the spec (`overseas_enterprise_spec.md` §0.17) is the single source and the only place the rows live. The About page renders `data/status.json`, which equals that table on the submission date. This document keeps no copy of the rows, so the two documents cannot drift apart. Design capabilities that have a row there include the Hall scene, tube travel, the landing, List view, the stamp theme, Postmaster chat, chat edit proposals, the Sorting Crew (Planned, **Simulated**), the Examiner, the Chart Table, the demo dossiers (Planned, **Simulated**) and the postmark and palette checks. Any status mentioned elsewhere in this document is a plan, and §0.17 wins. Labels are Done, In progress, Planned and Simulated. If a design capability has no row in §0.17, add the row there, not here.

**AI disclosure for this document.** Research, drafting and contrast calculations for this document were done by an AI model (Claude, via Claude Code) acting as the team's UI Designer agent. Colour values were measured from the reference image with a script; contrast ratios were computed with the WCAG formula (and recomputed by a second agent, 0 mismatches); the original CSS snippets for perforation, postmark and parallax were rendered in Chromium; the revised parallax structure and the five postmark templates were **not** re-rendered in revisions 2 and 3, and the Sorting Crew was not rendered or measured. Revision 3 (Sorting Crew and the audit findings) was drafted by the UI Designer agent and audited by seven AI audit agents (A1 to A7); its reviews are by other AI agents, not by a human teammate.

## 19. Do not build (over-scope list)

- Real 3D, WebGL, three.js, shaders, Lottie, video backgrounds.
- Camera rotation of the hall, free-roaming clerks with pathfinding, **multiplayer** (several real users in one session, shared presence, live pointers of other people), user avatars.
- LLM-generated artwork or clerk dialogue shown as fact.
- A match score, percentage, star rating, ranking, points, badges, streaks or leaderboards.
- Scroll-jacking, smooth-scroll libraries, **custom cursors** (replacing, hiding or restyling the user's own pointer), loading screens over 1 s, parallax inside app screens (parallax is for the landing only).
- **Exception that is not an exception:** the Sorting Crew (7.1) is neither multiplayer nor a custom cursor. Its Runners are decoration sprites in a non-interactive overlay; they represent no other user, never replace, move or hide the user's pointer, never scroll the page, never run as a loading screen (the change is already made), and exist for at most 1.6 s after the user presses Apply or Undo. Anything beyond that (a Runner that follows the pointer, a Runner per real user, an ambient swarm, a Crew on page load, a Crew with scrolling) is banned. Free-roaming clerks with pathfinding stay banned: Runners follow fixed precomputed curves between measured rects.
- Dark mode, day/night cycle, seasons.
- Drag-and-drop as the only way to do anything.
- A per-scheme hand-drawn stamp (stamps are procedural).
- A Leaflet tile map in the first ring.
- Calendar-grid timeline, ICS export, push notifications in the prototype.
- Languages beyond English in the prototype UI (an Indonesian UI is cut line B, step 9b).
- A real-time wall clock, and any other auto-updating content without a pause control.
- Any claim of accessibility conformance, performance numbers or user results before they are measured.

## 20. Open questions and items to verify

1. `[VERIFY]` Glyph coverage of Pixelify Sans and IM Fell English for the scheme names in the data (ü, ı, ğ, ş, é, ñ); rule already set to keep scheme names in the serif.
2. `[VERIFY]` `image-rendering: pixelated` support (MDN) if any raster sprites are used.
3. `[VERIFY]` Natural Earth terms and the OSM tile policy before using either.
4. `[VERIFY]` Scroll-driven animation behaviour on real Firefox 159+ and Safari 26+ devices (tested only in Chromium 158).
5. Decided in revision 3: the focus ring is solid in legacy (8.5). `[VERIFY]` the ring on every surface and the WCAG 2.2.2 wording during the a11y pass.
6. `[VERIFY]` Source Serif 4 licence line on its Google Fonts page at install time.
7. Answered: 15 stamps are shipped (spec §0.3); the design supports any number.
8. Answered: the Consul desk stays as a shuttered desk (spec §0.7).
9. Measurement owner and tool for section 5.7 budgets (Lighthouse + WebPageTest recommended).
10. `[VERIFY]` `Element.animate` and `Animation.finished` support (MDN) before the Sorting Crew build.
11. `[VERIFY]` whether `swarmrebuild.xyz` and the Chrome Web Store listing are the official pages of the Swarm Rebuild project (the repository was read through a summarising tool; neither page was reachable by search on 2026-11-20).
12. `[VERIFY]` Sorting Crew performance on a mid-range phone and cover-colour sampling on every surface where editable items sit.
13. Open for Arya: does the team want the Sorting Crew in the demo video? If it is shown it must be labelled Simulated, and it cannot exist by 2026-11-30 (Planned, cut line C); the shot list of 11.7 does not include it.
14. `[VERIFY]` Beat ranges in `svh` (5.2) and `textLength` on `textPath` (8.5) in Firefox and Safari.

## 21. Source list

All accessed 2026-11-20. R = Read (page text fetched), S = Search result only.

- R: https://web.dev/blog/web-platform-10-2026 (Firefox 159, Baseline)
- R: https://gsap.com/community/standard-license/ (GSAP licence, effective 2025-04-30)
- R: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/ (WCAG 2.2 criteria)
- R: https://css-tip.com/postage-stamp/ (perforation CSS)
- R: https://fontsource.org/fonts/pixelify-sans/about ; https://fontsource.org/fonts/im-fell-english/about
- R: own measurements: `image.png` colour sampling (Pillow), WCAG contrast calculations, Chromium 158 render tests of the perforation, postmark and scroll-driven parallax snippets
- S: https://groups.google.com/a/mozilla.org/g/dev-platform/c/uLZPrpA5Ic0 ; https://webflow.com/blog/gsap-becomes-free ; https://motion.dev/motion/scroll-animations/ ; https://motion.dev/docs/react-reduce-bundle-size
- S: https://frontendchecklist.io/rules/accessibility/scrolljacking ; https://raw.githubusercontent.com/darkroomengineering/lenis/main/README.md ; https://bugzilla.mozilla.org/show_bug.cgi?id=1584859
- S: https://developer.mozilla.org/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion ; https://www.w3.org/WAI/WCAG22/Techniques/css/C39.html ; https://w3c.github.io/wcag/understanding/animation-from-interactions.html ; https://dequeuniversity.com/resources/wcag2.1/2.3.3-animations-from-interactions
- S: https://web.dev/articles/defining-core-web-vitals-thresholds
- S: https://discourse.threejs.org/t/bloated-js-file/16176 ; https://current.gatsbyjs.com/blog/performance-optimization-for-three-js-web-animations ; https://tympanus.net/codrops/2025/11/10/crafting-generative-css-worlds/ ; https://www.petercollingridge.co.uk/explorations/svg-isometric-projection/
- S: https://mn.gov/mnit/about-mnit/accessibility/maps/web.jsp ; https://www.uxpin.com/studio/blog/keyboard-navigation-patterns-complex-widgets/ ; https://mgifford.github.io/ACCESSIBILITY.md/examples/MAPS_ACCESSIBILITY_BEST_PRACTICES.html
- S: https://legacy.stanleygibbons.com/collecting-stamps/dispatches/beginners-guide-to-philatelic-terms ; https://en.wikipedia.org/wiki/Vignette_(philately) ; https://webarchive.library.unt.edu/web/20130218161546/http://about.usps.com/corporate-social-responsibility/philatelic-glossary.htm
- S: https://postalmuseum.si.edu/exhibition/customers-and-communities-serving-the-cities-city-free-delivery/pneumatic-tube-mail ; https://www.smithsonianmag.com/history/when-a-labyrinth-of-pneumatic-tubes-shuttled-mail-beneath-the-streets-of-new-york-city-180983472/
- S: https://github.com/pablodelucca/pixel-agents ; https://github.com/Mgpixelart/pixel-agent-desk ; https://github.com/neomatrix25/pixel-office-openclaw
- S: https://fonts.google.com/specimen/Silkscreen/about ; https://en.wikipedia.org/wiki/Source_Serif_4
- S: https://developer.chrome.com/docs/modern-web-guidance/guides/visual-design/shaped-cutouts ; https://studiomeyer.io/en/blog/scroll-storytelling ; https://indieklem.substack.com/p/19-the-diegetic-dilemma-benefits ; https://www.toptal.com/designers/ui/game-ui
- R: https://github.com/DhvanilPatel/swarm-cursors (Swarm Rebuild README via a summarising fetch tool, accessed 2026-11-20; `[VERIFY]` the exact README wording, licence line and last commit date)
- S: https://developer.mozilla.org/en-US/docs/Web/API/Element/animate (not yet read; `[VERIFY]`)
- Observed: the reference video frames `sheet.png`, `f_08.png` and `f_15.png` (tab title "Swarm Rebuild" visible), `20261120-0656-32.7754516.mp4`
- R: https://nextjs.org/docs/app/guides/internationalization ; https://developer.mozilla.org/en-US/docs/Web/CSS/animation-range ; https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/textLength ; https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html ; https://www.w3.org/WAI/WCAG22/Understanding/page-titled.html ; https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html ; https://www.w3.org/WAI/WCAG22/Understanding/reflow.html (read by audit agents A1 and A5, 2026-11-20)
- S: Joel Califa's Swarm site (credited by the README; not opened); https://www.cssscript.com/page-building-cursor-swarm/ (a different library, cursor-swarm.js; not confirmed to be related)
- Project sources: `Abstract_Overseas_Digendongtitut.pdf` (survey 37 of 54), `Handbook STACK 2026.pdf`, reference images `image.png`, `image-1.png`, `image-2.png`.
