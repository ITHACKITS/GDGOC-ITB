# Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner

**STACK 2026 by GDGoC ITB: Semifinal Phase Project Proposal**  
**Event Theme:** "Agent of the Ocean: Vibing Beyond the Code"  
**Team Name:** `digendongtitut`  
**Selected Case:** Case 1: Smarter Campus and Learning  
**Submission Date:** 30 November 2026  
**Repository:** [https://github.com/ITHACKITS/GDGOC-ITB](https://github.com/ITHACKITS/GDGOC-ITB)

> **Document Structure Compliance (STACK 2026 Handbook, p. 12):**  
> This document renders onto **14 A4 pages** (`210 mm x 297 mm`, embedded `Google Sans` typography, 1.25 to 1.32 academic line spacing) in a bespoke Overseas maritime academic layout with layered ocean-wave header and footer ribbons and 4 custom vector architecture/workflow diagrams:
> - **Page 1:** Bespoke Overseas Cover Page *(excluded from the 10-page content limit)*
> - **Pages 2 to 11 (Content Pages 1 to 10 of 10):** Core Proposal Sections 1 through 6 *(strictly within the maximum 10 content pages limit)*
> - **Pages 12 to 13:** Section 7: Third-Party Resources, Material AI Assistance Disclosure, and 38 Numbered IEEE/ACM References `[1]` to `[38]` *(excluded from the 10-page content limit)*
> - **Page 14:** Appendix: Signed Declaration of Originality *(excluded from the 10-page content limit)*

---

## Page 1: Cover Page *(Excluded from 10-Page Content Limit)*

| Field | Official Submission Detail |
| :--- | :--- |
| **Team name** | `digendongtitut` |
| **Project title** | Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner |
| **Selected case** | Case 1: Smarter Campus and Learning ("How might we help students learn, collaborate, and access campus opportunities more effectively?") |
| **Members** | Arya Bisma Putra Refman (leader), Ica Zika Hamizah, Ni'mah Fauziyyah Atok, Aditya Reza Daffansyah |
| **Submission phase** | Semifinal Phase Proposal, 30 November 2026 (GDGoC ITB STACK 2026) |
| **Repository** | `https://github.com/ITHACKITS/GDGOC-ITB` (`dataVersion: 2026.11.20-seed`, SHA-256 prefix `9084f564`) |

- **Cover Visual Medallions:** Dual overlapping circular focal medallions showcasing the **Overseas 3D Isometric Agent Office** (`docs/screenshots/06-agent-office-3d.png`) and **Interactive 4-Theme Photo-ASCII Horizon Landing World** (`docs/screenshots/01-landing-hero.png`), paired with the inline Overseas Maritime Compass Emblem (`frontend/app/icon.svg`).

---

## Page 2 (Content Page 1 of 10): Section 1. Project and Team Identity

### 1.1 Project, Case, and Team Registration Identity

| Identity Field | Verified Submission Detail |
| :--- | :--- |
| **Project Title** | **Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner** |
| **Team Name** | `digendongtitut` (used consistently across Preliminary Abstract, Semifinal Proposal, Video, and GitHub Repository) |
| **Selected Primary Case** | **Case 1: Smarter Campus and Learning** (Addressing the first challenge problem on Handbook p. 4: *"Fragmented scholarship and opportunity information"*) |
| **Arya Bisma Putra Refman** (Team Leader, `main`) | **Backend, Core Platform, Rules Engine, and Security Lead:** Authored Section 1 (24 Nov) and Section 4 (26 Nov) of this proposal. Built the backend deterministic 68-rule engine (`@overseas/backend`) and `/api/*` routes, the interactive landing page horizon and pelagic walkthrough (`/`), the saved plans exterior collection and WebGL Butterfly Koi Pond (`/plans`), and the RBAC/SSRF-guarded admin verification console (`/admin`) (completed 24 Nov 2026). |
| **Ica Zika Hamizah** (Member 2, `branch: icaz`) | **3D Agent Office, Conversational Swarm Effects, and Research Lead:** Led the $N = 54$ student survey [1] and 15-scheme rule curation [6]–[20]. Authored Section 2 (22 Nov) and Section 3 (24 Nov) of this proposal. Engineered the 3D isometric Agent Office spatial environment and floorplan camera bridge (`/office`, 25 Nov 2026) and the contextual Koi mascot chatbot interface and swarm web effects (`FlyingChatbot`, `GlobalMascotChatbot`, 26 Nov 2026). |
| **Ni'mah Fauziyyah Atok** (Member 3, `branch: ninim`) | **Brand Identity, Visual Systems, Accessibility, and Video Lead:** Authored Section 5 (24 Nov) of this proposal. Designed the Overseas brand identity, maritime compass emblem logo, and sculpted graduate Koi mascot visual system (24 Nov 2026), verified WCAG 2.2 Level AA/AAA contrast compliance [37], and produced the 1080p English Semifinal explanatory video walkthrough (completed 28 Nov 2026). |
| **Aditya Reza Daffansyah** (Member 4, `branch: dappen`) | **Specialist Agent Workstations, Plan Workspace UI, and QA Lead:** Authored Section 6 (24 Nov) and Section 7 (26 Nov) of this proposal. Engineered the six specialist agent workstations (`/office/inspector`, `/office/planner`, `/office/telegraphist`, `/office/cartographer`, `/office/examiner`, `/office/community`), refined the 6-tab readiness plan workspace UI (`/plans/[id]`, 26 Nov 2026), and maintained the 184-test Vitest verification suite. |
| **Repository & Dataset** | `https://github.com/ITHACKITS/GDGOC-ITB` (Dataset `2026.11.20-seed`, SHA-256 `9084f564`, 16 Vitest suites, 184/184 tests passing) |

### 1.2 Executive Summary and Direct Alignment with Case 1 (Handbook p. 4)

Page 4 of the STACK 2026 Handbook defines **Case 1: Smarter Campus and Learning** around reducing barriers in the student journey and lists **"Fragmented scholarship and opportunity information"** as the first target problem for students, peer mentors, and student organizations. While UNESCO UIS and IIE Open Doors track roughly 59,000 to 62,828 Indonesian tertiary students studying abroad annually [21], [22], Kemdiktisaintek PDDikti records over 9.3 to 10.7 million domestic tertiary students [23] competing for selective funding pools such as LPDP, which has funded 54,149 to 58,360 cumulative degree awardees since 2013 against tens of thousands of annual applicants [24].

Preparing an application requires verifying requirements across **seven coupled readiness areas**: *eligibility, academic standing, standardized tests, work experience, application documents, post-study commitments, and selection stages* [1], [6]–[20]. In our online survey of $N = 54$ Indonesian students conducted on 7 to 9 November 2026 [1], **69% (37/54)** reported that scholarship information is scattered across websites, PDFs, and social media, **65% (35/54)** lacked reliable destination living-cost benchmarks, and **48% (26/54)** were confused by requirement conversions such as GPA scales and work-hour rules [2], [3]. Passive directories such as INDBeasiswa [4] and Mastersportal [5] list announcements without evaluating candidate readiness, commercial consultancies charge Rp 5 million to Rp 25 million, and generic LLM chatbots frequently hallucinate threshold numbers or fabricated admission percentages [31].

**Overseas** turns scattered scholarship guidelines into one auditable readiness plan through a neuro-symbolic **"Rules First, AI Second"** architecture [31], [32]:
1. **Browser-Local 4-Format CV Intake (`/start`):** After granting explicit consent under **Indonesian UU PDP (Law No. 27/2022, Art. 20)** [36], a student drops a CV (`PDF`, `DOCX`, `PNG/JPG/WEBP`, or `TXT`) or picks one of 7 synthetic demo dossiers. Our 3-tier local extraction cascade parses academic, language, and work facts at zero LLM token cost and prompts only for missing profile fields.
2. **Deterministic 68-Rule Engine (`@overseas/backend`):** Pure TypeScript decimal and calendar arithmetic evaluates **68 encoded rules** across **13 predicate types** for **15 shipped scholarship schemes** [6]–[20], marking each requirement as `Met`, `Partly met`, `Not met`, `Unknown`, or `N/A` with direct links to official portals and truthful verification badges (`0 Verified` in seed mode).
3. **Live 3D Multi-Agent Office and 6-Tab Workspace (`/office`, `/plans/[id]`, `/map`, `/plans`):** Coordinates `Postmaster` and 6 specialist agents (`Inspector`, `Planner`, `Telegraphist`, `Cartographer`, `Examiner`, `Consul`) over a 2-wave batched Gemini 2.5 Flash SSE stream to populate a 6-tab workspace (*Check, To do, Timeline, Costs, Documents, Community*), check essays against scheme rubrics, compare stipends against government living-cost benchmarks (UKVI, JASSO, DAAD) on a Natural Earth World Map [33]–[35], and track saved plans in a WebGL Butterfly Koi Pond (`/plans`).

---

## Page 3 (Content Page 2 of 10): Section 2A. Problem Context and Empirical Evidence

### 2.1 Macro Mobility Gap, Administrative Burden, and the Seven Readiness Areas

Indonesian students applying for domestic or international scholarships face high **administrative burden** [25] divided into *learning costs* (locating scattered eligibility rules across ministerial and embassy portals), *compliance costs* (converting GPAs, calculating cumulative work hours, and translating documents), and *psychological costs* (uncertainty that causes qualified candidates to self-disqualify). By **Cognitive Load Theory** [26], cross-checking dozens of browser tabs across 15 or more schemes saturates working memory with extraneous cognitive load. Behavioral economics research on student financial aid by Dynarski and Scott-Clayton [27] and Hoxby and Avery [29] demonstrates that multi-attribute eligibility complexity deters qualified applicants, especially outer-province and first-generation students outside elite urban mentoring networks.

In Overseas, we decompose every scholarship into **seven readiness areas** that must be satisfied together: (1) **Eligibility** (citizenship, residency in Indonesia, dual-citizenship bans, and track-specific age limits anchored to Dec 31 or April 1), (2) **Academic Standing** (minimum GPA on a 4.00 scale or 100-point/4.30 equivalents [19] and field alignment), (3) **Standardized Tests** (IELTS, TOEFL iBT, TOEFL ITP, PTE, Duolingo, or JLPT minimums and 2-year certificate validity windows), (4) **Work Experience** (post-graduation cumulative hours vs. calendar months), (5) **Application Documents** (conditional vs. unconditional LoA tracks, referee counts, and essay word limits), (6) **Post-Study Commitments** (return service bonds in Indonesia vs. bond-free grants), and (7) **Selection Stages** (chronological administrative, written exam, and interview gates).

### 2.2 Multi-Constraint Examples from Official Scholarship Portals (`[6]` to `[20]`)

| Shipped Scheme & Tier | Encoded Rules | Interacting Official Constraints & Edge Cases Audited by Overseas | Official Portal Citation |
| :--- | :---: | :--- | :--- |
| **LPDP SHARE & LPDP STEM Industri Strategis** (Tier A) | `12 + 12 = 24` | WNI only; 9 tracks (`umum`, `umum_dosen`, `cpns_pns`, `pns_fungsional`, `tni_polri`, `afirmasi_papua`, `afirmasi_daerah`, `afirmasi_prasejahtera`, `afirmasi_disabilitas`); Umum age caps **35** (S2) / **40** (S3) on Dec 31 (`42` to `50` for affirmation/lecturers); Umum GPA **3.00** (S2) / **3.25** (S3) (`2.50`/`3.00` for affirmation); Overseas English IELTS **6.5/7.0** or iBT **80/94** valid $\le 2$ years from `2026-09-22` (waived by Unconditional LoA); mandatory return commitment to Indonesia [2], [6], [7], [24]. | LPDP Kemenkeu RI [6], [7] |
| **Chevening Scholarships** (UK FCDO, Tier A) | `10 rules` | Indonesian citizen residing in ODA country; no dual British citizenship or UK government employment link; S1 completed $\ge 2$ years before `2026-10-06` deadline; **$\ge 2,800$ hours** of post-graduation work experience across $\ge 24$ months (up to 15 periods across full-time, part-time, voluntary, or internship roles); 3 eligible UK master's courses; unconditional offer by `2027-07-08`; 2-year return residency in Indonesia [3], [8]. | Chevening Portal [3], [8] |
| **Fulbright Master's (AMINEF)** (US, Tier A) | `10 rules` | Indonesian citizen residing in Indonesia (not US PR/citizen); S1 GPA **$\ge 3.00/4.00$**; English minimum **TOEFL ITP 550, TOEFL iBT 80, IELTS 6.5, or Duolingo 125** dated $< 2$ years before submission; 3 reference letters; J-1 two-year home-country return commitment; active cycle deadline `2027-02-15 23:59 WIB` [9]. | AMINEF Indonesia [9] |
| **Australia Awards & LPDP-AAI** (AU, Tier A & B) | `7 + 3 = 10` | **Australia Awards** [10] separates `goi`, `etg` (Equity Target Groups), and `non_targeted` tracks: Masters GPA **2.90** (`2.75` `etg`), PhD **3.00** (`2.75` `etg`); IELTS **6.0** (`4.5` Masters `etg`, `6.5` PhD `non_targeted`) valid on `2028-01-01`. Distinct joint **LPDP-Australia Awards** [13] enforces GPA **3.00**, IELTS **6.5** (sub-bands $\ge 6.0$), and age $\le 42$ on Dec 31. | Australia Awards ID [10], [13] |
| **MEXT Research & DAAD EPOS** (JP & DE, Tier A) | `10 + 4 = 14` | **MEXT Research** [11]: born on/after `1992-04-02`, Indonesia embassy GPA **$\ge 3.20/4.00$**, iBT **72** / IELTS **5.5** / JLPT **N2** issued on/after `2024-07-01` (no ITP/Duolingo), health certificate, no service bond, JPY 143k to 145k/mo stipend. **DAAD EPOS** [12]: degree $\le 6$ years old, **$\ge 2$ years** relevant post-degree work experience. | Embassy of Japan [11], DAAD [12] |
| **7 Tier C Reference Schemes** (Listing-Only) | `0 rules` (Cataloged) | **Fulbright PhD** [14], **Manaaki NZ** [15], **Stipendium Hungaricum** [16], **Türkiye Bursları** [17], **Erasmus Mundus** [18], **GKS-U Korea** (publishes CGPA table: `2.64/4.0`, `2.80/4.3`, `80/100`) [19], and **Humphrey Fellowship** [20]. | Official Portals [14]–[20] |

### 2.3 Primary Empirical Evidence: Online Survey of $N = 54$ Indonesian Students (7 to 9 Nov 2026) [1]

- **Figure 2.1 (`.claude/handoff/stack-2026-proposal/diagrams/fig1-survey-readiness.svg`):** *Primary Student Survey Findings ($N = 54$, 7 to 9 Nov 2026) [1] and the 7 Coupled Scholarship Readiness Areas Audited in Overseas (Source: Author's Illustration).*

| Reported Student Challenge ($N = 54$ Indonesian Respondents, 7–9 Nov 2026) [1] | Respondent Count | Share (%) | Product Capability Built in Overseas to Address Challenge |
| :--- | :---: | :---: | :--- |
| **1. Scholarship information is scattered across dozens of websites, PDFs, and social media** | `37 / 54` | **69%** *(68.5%)* | Unified 15-scheme catalog (`data/dataset/`) and 7-area `Check` tab with direct official portal links [6]–[20]. |
| **2. Lacked reliable destination living-cost information to compare against stipends** | `35 / 54` | **65%** *(64.8%)* | `Cartographer` `Costs` tab and `/map` comparison studio grounded in UKVI, JASSO, and DAAD benchmarks [33]–[35]. |
| **3. Confused by requirement conversions (GPA scales, test validity dates, work hours)** | `26 / 54` | **48%** *(48.1%)* | Exact-decimal GPA converter (`gpa.ts`), 2-year test validity date math (`dates.ts`), and 2,800-hour aggregator [2], [3]. |

**Methodological Honesty Note (Handbook p. 9 Rule 5):** As stated in our Preliminary Abstract [1], the $N = 54$ survey is a **non-random convenience sample with self-reported online responses**. We report exact fractions (`37/54`, `35/54`, `26/54`) as directional problem validation rather than a population census.

---

## Page 4 (Content Page 3 of 10): Section 2B. Target Users and Competitive Analysis

### 2.4 Target User Personas Across the Case 1 Student Journey

Overseas serves three primary user segments across Indonesian campuses and outer-province communities [23], [29]:

| Target User Persona | Candidate Profile & Target Scholarships | Specific Readiness Bottleneck | How Overseas Solves Their Workflow |
| :--- | :--- | :--- | :--- |
| **Persona 1: High School Graduate / S1 Applicant** | 18-year-old SMA graduate (report score 86/100, preparing first English test) targeting **GKS-U Korea** [19], **Stipendium Hungaricum** [16], or **Türkiye Bursları** [17]. | Unsure how an 86/100 grade converts to GKS-U's `80/100` or `2.64/4.0` table [19] and when bilateral ministry windows open. | Normalizes 100-point and 4.00 scales, distinguishes Tier C listing-only schemes from Tier A rule-encoded schemes, and generates a backward-scheduled prep timeline [30]. |
| **Persona 2: Final-Year University Undergraduate** | 22-year-old S1 Informatics senior (GPA 3.48/4.00, TOEFL ITP 560, 8 months part-time internship) targeting **LPDP SHARE/STEM** [6], [7], **Chevening** [8], or **Erasmus Mundus** [18]. | Cannot tell if TOEFL ITP 560 qualifies for overseas LPDP tracks or how part-time internship hours stack toward Chevening's 2,800-hour threshold [3]. | Marks TOEFL ITP 560 as `Met` for domestic LPDP but `Not met` for overseas S2 (needs IELTS $\ge 6.5$ or iBT $\ge 80$); calculates exact work-hour gap for Chevening; compares UKVI London (`GBP 1,529/mo`) vs. non-London (`GBP 1,171/mo`) maintenance benchmarks [33]. |
| **Persona 3: Young Professional, Outer-Province Equity Applicant & Peer Mentor** | 26-year-old researcher or regional civil servant / disability / eastern-province applicant (3.2 yrs work, GPA 2.88–3.35) targeting **LPDP Afirmasi** [6], **Australia Awards ETG** [10], **Fulbright** [9], **MEXT** [11], or **DAAD EPOS** [12]. | Outer-province candidates often self-disqualify under general GPA floors (`3.00`) without realizing they meet affirmation/ETG floors (`2.50`–`2.75`) [6], [10], [29]. | Evaluates criterion-specific affirmation and ETG rules (`afirmasi_daerah`, `afirmasi_papua`, `etg`), audits essays and referee counts in `Examiner`, and lets campus peer mentors save up to 20 mentee dossiers locally in `/plans`. |

### 2.5 Why Existing Alternatives Fail: Empirical Literature and 8-Dimension Matrix

In a landmark randomized controlled trial (*Quarterly Journal of Economics*), Bettinger et al. [28] proved that providing students with **passive financial-aid information alone produced zero statistically significant increase** in application submission, whereas combining **personalized eligibility calculation with guided filing assistance** increased submission and enrollment by 8 percentage points (~29% relative gain). Similarly, Castleman and Page [30] showed that concrete, deadline-anchored task breakdowns curb multi-stage educational attrition. Existing tools fail to combine deterministic profile verification with actionable planning:

| Capability Dimension | INDBeasiswa [4] | Mastersportal [5] | Commercial Agencies (Rp 5M–25M) | Generic LLM Chatbots (Web Chat) | Overseas (Team `digendongtitut`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. CV-Grounded Evaluation Across 7 Readiness Areas** | None (static blog announcements) | Partial (country and degree filters only) | Manual review by human consultant | Ad-hoc prompt replies; misses sub-clauses | **Yes:** 4-format local CV intake + 68 rules across 7 areas [6]–[13] |
| **2. Deterministic Math & Zero Hallucinated `%` Scores** | Not applicable | Not applicable | Depends on individual mentor | **Fails:** Intrinsic & extrinsic hallucinations [31]; invents `%` odds | **Yes:** Exact-decimal TS rules engine + server regex honesty guard [32] |
| **3. Direct Official URL Citation & Verification Badge per Rule** | General portal link at article bottom | Summary pages often lag official updates | Closed internal spreadsheets | **Fails:** Omits or fabricates source URLs [31] | **Yes:** Rule ID, official provider URL, `asOf` date, and `0 Verified` badge |
| **4. Equity & Affirmation Track Rule Support** | Text mentions only | None (global generic filters) | Primarily targets urban general-track clients | Frequently conflates general and affirmation rules | **Yes:** Encodes LPDP 9 criteria (`afirmasi_*`) & Australia Awards `etg` [6], [10], [29] |
| **5. Gap-to-Action Roadmap & Backward Cycle Timeline** | None | Displays single deadline date | Manual coaching spreadsheet | Unstructured bullet lists | **Yes:** Deduplicated `To do` actions + ISO-8601 `Timeline` stages [30] |
| **6. Quote-Backed Document & Essay Rubric Workbench** | None | None | Yes (bundled in high-fee packages) | Generic feedback without scheme bounds | **Yes:** `Examiner` word/referee checks + verbatim quote verification |
| **7. Government-Benchmarked Living-Cost Map Studio** | None | Broad tuition and country estimates | Informal anecdotal estimates | Uncited cost guesses | **Yes:** Natural Earth `/map` citing UKVI, JASSO, and DAAD benchmarks [33]–[35] |
| **8. UU PDP Law 27/2022 Privacy & Cost to Student** | Public web (Free, Rp 0) | Cloud account (Free / Freemium) | Raw CV shared via email (**Rp 5M–25M**) | Cloud prompt logs (Free / Rp 320k/mo) | **Browser-local zero-CV-persistence + PII scrub [36] (100% Free, Rp 0)** |

---

## Page 5 (Content Page 4 of 10): Section 3A. Proposed Solution and Core User Journey (Stages 1 to 3)

### 3.1 Neuro-Symbolic Value Proposition: "Rules First, AI Second"

Large language models suffer from **intrinsic hallucination** (misinterpreting input numbers or negations) and **extrinsic hallucination** (fabricating unverified policy thresholds), as documented in Ji et al.'s *ACM Computing Surveys* taxonomy [31]. To eliminate both failure modes in high-stakes scholarship advising, Overseas implements a **neuro-symbolic architecture** [32] governed by the principle **"Rules First, AI Second"**:
1. **Symbolic Rules Engine First:** All 68 scholarship rules across 13 predicate types (age cut-offs, GPA floors, 2-year language score validity windows, work-hour totals, and document checklists) are evaluated by deterministic TypeScript code (`@overseas/backend`) in under 20 ms at zero token cost.
2. **No Fabricated Match Percentages:** Overseas never claims a student is *"87% eligible"* or *"guaranteed admission"*. Every rule resolves to a 4-state verdict (`Met`, `Partly met`, `Not met`, `Unknown`, plus `N/A`), linked directly to its official portal [6]–[20] and badged `0 Verified` in our seed dataset.
3. **Neural Multi-Agent Synthesis Second:** Only after the deterministic verdicts are locked do our 7 specialized Gemini 2.5 Flash agents synthesize plain-language gap explanations, prioritized preparation tasks, document rubric critiques, and propose-only timeline edits under a strict output regex filter (`FORBIDDEN_WORD_RE = /eligible|qualify|guarantee|chance|%/i`).

### 3.2 Illustrated Core User Journey: End-to-End Workflow and Live Prototype Walkthrough

- **Figure 3.1 (`.claude/handoff/stack-2026-proposal/diagrams/fig2-overseas-workflow.svg`):** *Overseas End-to-End Neuro-Symbolic Workflow: "Rules First, AI Second" from Browser-Local CV Intake and UU PDP Consent Gate to the 6+1 Multi-Agent Office and 6-Tab Readiness Plan (Source: Author's Illustration).*
- **Figure 3.2 (`docs/screenshots/01-landing-hero.png` & `04-start-cv-folder.png`):** *Stage 1 Interactive 4-Theme Horizon Landing World (`/`) and Stage 2 UU PDP Art. 20 Consent Gate with 4-Format Local CV Dropzone (`/start`) (Source: Author's Documentation).*
- **Figure 3.3 (`docs/screenshots/06-agent-office-3d.png` & `07-agent-office-picker.png`):** *Stage 3 Live Three.js 3D Isometric Agent Office (`/office`) and 42/58 Master-Detail Scholarship Picker Modal (Source: Author's Documentation).*
- **Figure 3.4 (`docs/screenshots/08-scholarship-detail-tabs.png` & `09-document-review-workbench.png`):** *Stage 4 Six-Tab Scholarship Readiness Workspace (`/plans/[id]`) and Stage 5 AI Examiner Document Rubric Workbench (`/office/examiner`) (Source: Author's Documentation).*
- **Figure 3.5 (`docs/screenshots/12-world-map-atlas.png` & `10-plans-koi-pond.png`):** *Stage 5 Natural Earth 110m Cartographic Living-Cost Studio (`/map`) and Stage 6 Saved Plans Exterior WebGL Butterfly Koi Pond (`/plans`) (Source: Author's Documentation).*

#### Stage 1: Interactive Horizon Landing World, Pelagic Walkthrough, and Antarctic Footer (`/`)
- **Implementation *(Arya Bisma Putra Refman, `main` & Ni'mah Fauziyyah Atok, `branch: ninim`, 24 Nov 2026)*:** Visitors arrive at a full-bleed Canvas 2D ocean horizon featuring true-color photo-ASCII landmarks of global study destinations (Mount Fuji, Eiffel Tower, Statue of Liberty, Big Ben, Sydney Opera House), a sailing tall ship, our maritime compass emblem logo, and 4 real-time sky themes (`Morning`, `Afternoon`, `Evening`, `Night`). Scrolling dives underwater into a 5-step interactive video walkthrough reel (`LandingWalkthrough.tsx`) and an Antarctic aurora footer, accompanied by our upfront honesty notice that Overseas is a preparation workspace rather than an official selection authority.
- **Prototype Evidence:** `docs/screenshots/01-landing-hero.png`

#### Stage 2: Role-Based Sign-In, UU PDP Consent Gate, and 4-Format Local CV Dropzone (`/login` to `/start`)
- **Implementation:** Signing in at `/login` issues an `HttpOnly`, HMAC-SHA256 session cookie [38] and routes scholars to `/start`. In compliance with **Indonesian UU PDP (Law No. 27/2022, Article 20)** [36], the frosted folder dropzone stays locked until the student checks the explicit local-processing consent box (or clicks **Try a demo** to load one of 7 synthetic candidate dossiers). Dropping a **`PDF`, `DOCX`, `PNG/JPG/WEBP`, or `TXT`** file triggers our 3-tier local extraction cascade (`MarkItDown` CLI -> native `node:zlib` -> Vision OCR fallback), renders a live document preview with extracted profile chips, and queries the `Inspector` rules engine (`computeAgentRequiredGaps`) so the student answers **only genuinely missing inputs** (1 to 3 chip clicks).
- **Prototype Evidence:** `docs/screenshots/04-start-cv-folder.png` and `docs/screenshots/05-start-followup-preview.png`

#### Stage 3: Live 3D Isometric Agent Office Screening and 42/58 Scholarship Picker (`/office`)
- **Implementation *(Ica Zika Hamizah, `branch: icaz`, 25 Nov 2026)*:** Clicking **Continue to Agent Office** opens `/office`, mounting our self-hosted Three.js 3D isometric Agent Office (`overseas-office.js`) synced to a 6-step dependency HUD and a closed 7-event SSE stream (`POST /api/run`). During **Stage 1 (`screen`)**, `Postmaster` briefs `Inspector` to evaluate all 15 schemes [6]–[20] against the candidate profile and opens the **42/58 Master-Detail Scholarship Picker modal**, comparing country banners, coverage summaries, cycle windows (`Open`, `Upcoming`, `Closed`), and met vs. to-confirm rule counts before the user selects a target scheme and clicks **Assign to team**.
- **Prototype Evidence:** `docs/screenshots/06-agent-office-3d.png` and `docs/screenshots/07-agent-office-picker.png`

---

## Page 6 (Content Page 5 of 10): Section 3B. Core User Journey (Stages 4 to 6) and Distinguishing Features

### 3.3 Illustrated Core User Journey: Stages 4 to 6 (Live Prototype Captures)

#### Stage 4: Specialist Agent Workstations and 6-Tab Readiness Plan Workspace (`/office/[agent]` & `/plans/[id]`)
- **Implementation *(Aditya Reza Daffansyah, `branch: dappen`, 26 Nov 2026)*:** Pressing **Assign to team** triggers Stage 2 (`delegate`), routing tasks across the six specialist workstations (`/office/inspector`, `/office/planner`, `/office/telegraphist`, `/office/cartographer`, `/office/examiner`, `/office/community`) and populating the keyboard-accessible **6-tab readiness workspace** (`/plans/[id]`):
  1. **`Check` (`Inspector`):** Displays rule-by-rule deterministic verdicts across all 7 areas. Clicking any row opens the **Inspector's Notes (`Explain`) drawer** showing the rule ID, official provider URL [6]–[20], retrieval date (`2026-11-20`), `0 Verified` status badge, and a plain-language explanation button.
  2. **`To do` (`Planner`):** Deduplicates gap remediation actions by ID and orders them deterministically (`blocking -> required -> recommended`) to reduce compliance friction [25], [28].
  3. **`Timeline` (`Telegraphist`):** Builds backward-scheduled ISO-8601 selection stages and preparation milestones tagged by basis (`confirmed`, `reference_cycle`, or `prep_milestone`) to prevent multi-stage application drop-off [30].
- **Prototype Evidence:** `docs/screenshots/08-scholarship-detail-tabs.png`

#### Stage 5: Examiner Document Workbench, Living-Cost Map Studio, and Swarm Chatbot (`Documents`, `Costs`, `/map`)
- **Implementation *(Aditya Reza Daffansyah, `branch: dappen` & Ica Zika Hamizah, `branch: icaz`, 26 Nov 2026)*:**
  4. **`Documents` (`Examiner`):** Evaluates uploaded essays, motivation letters, recommendation letters, and CVs for word/page bounds, referee counts, and verbatim substring evidence quotes (`Checked` vs. `Cannot verify`).
  5. **`Costs` (`Cartographer`) & `/map` World Atlas:** Compares scholarship stipends against cited government maintenance benchmarks, including **UKVI** (`GBP 1,529/mo` London vs. `GBP 1,171/mo` outside London under OGL v3.0) [33], **JASSO Japan** (`JPY 105,000/mo` national expenditure vs. `JPY 143,000–145,000/mo` MEXT stipend) [34], and **DAAD Germany** (`EUR 992/mo` BAföG/Sperrkonto benchmark, explicitly excluding scraped Numbeo data to respect Numbeo Terms of Use) [35].
  6. **`Community` (`Consul`) & Koi Mascot Swarm Chatbot:** Provides visa/PPI arrival notes and a floating bilingual **Koi Mascot Chatbot** (`FlyingChatbot`, `GlobalMascotChatbot`) with interactive speech bubbles and propose-only **Diff Cards** (`Apply` / `Dismiss` / `Undo` with `baseHash` concurrency verification and Sorting Crew swarm effects).
- **Prototype Evidence:** `docs/screenshots/09-document-review-workbench.png` and `docs/screenshots/12-world-map-atlas.png`

#### Stage 6: WebGL Butterfly Koi Pond Archive, Public Source Atlas, and Admin Verification Console (`/plans`, `/about`, `/admin`)
- **Implementation *(Arya Bisma Putra Refman, `main`, 24 Nov 2026)*:** Saved plans persist in browser `localStorage["overseas.plans"]` (max 20 plans, zero raw CV text per UU PDP Art. 16 [36]) and swim as 6-continent **WebGL Butterfly Koi** on `/plans` alongside an accessible **Photo-Folder List View** and deterministic **Plan Reviewer** (`Changed`, `Missing`, `Next`). `/about` presents the public 15-portal **Official Scholarship Portal Atlas**, while RBAC-protected `/admin` hosts the **Source Press & Verification Desk** with SSRF-guarded URL checks [38].
- **Prototype Evidence:** `docs/screenshots/10-plans-koi-pond.png`, `docs/screenshots/14-admin-dashboard.png`, and `docs/screenshots/16-about-source-atlas.png`

### 3.4 Summary of Distinguishing Features and Explicit Scope Boundaries

| Distinguishing Capability | What Overseas Delivers in the Prototype | Explicit Scope Boundary (Honesty Guardrail) |
| :--- | :--- | :--- |
| **1. Neuro-Symbolic Engine + §0.5 Cap** | 68 rules across 13 predicates [6]–[13]; unverified `blocker` rules auto-capped to `required` so no unverified seed rule false-rejects a student [32]. | Not an official scholarship decision; never outputs percentage match scores or admission guarantees [31]. |
| **2. 3-Tier Zero-Token Local CV Intake** | Extracts `PDF`, `DOCX`, `IMG`, and `TXT` via `MarkItDown` CLI + native JS + Vision OCR fallback; asks only missing profile fields. | Raw CV text is never persisted to disk, server databases, URLs, or `localStorage` (UU PDP Art. 16 & 20) [36]. |
| **3. Propose-Only Swarm Diff Chatbot** | Bilingual Koi chatbot proposes closed 6-op plan diffs (`Apply`/`Dismiss`/`Undo`) validated by `baseHash` optimistic concurrency. | Chatbot cannot silently overwrite user plans or alter deterministic rule verdicts (`guardLiveChatText` enforced). |
| **4. Quote-Backed Document Examiner** | Checks essay word bounds, referee counts, and verbatim quotes (`Checked` vs. `Cannot verify`) against scheme rubrics. | Does not ghostwrite essays or invent personal experiences, preserving applicant academic integrity. |
| **5. Government-Cited Living-Cost Map** | Natural Earth 110m `/map` with Indonesia flight arcs and UKVI, JASSO, and DAAD maintenance benchmarks [33]–[35]. | Excludes unlicensed scraped feeds (such as Numbeo) [35]; benchmarks are reference estimates (`asOf: 2026-11-20`). |
| **6. Source-Change Diff & RBAC Admin** | Surfaces source mutations as `Changed`, `Missing`, and `Next` plan diffs; RBAC `/admin` console with OWASP SSRF protection [38]. | Prototype change detection compares against local snapshot fixtures (`simulated: true`); seed rules are `0/68 Verified`. |

---

## Page 7 (Content Page 6 of 10): Section 4A. Technical Design: Architecture, Stack, and Evolution

### 4.1 Four-Layer Monorepo Architecture and Data-Flow Topology

- **Figure 4.1 (`.claude/handoff/stack-2026-proposal/diagrams/fig3-architecture-sse.svg`):** *Overseas 4-Layer Monorepo System Architecture (`frontend`, `backend`, `shared`, `data`) and 2-Wave Batched Google Gemini 2.5 Flash SSE Orchestration Pipeline (Source: Author's Illustration).*

Overseas is organized as a strictly typed `pnpm` workspace monorepo (`frontend/`, `backend/`, `shared/`, `data/`, `scripts/`, `tests/`) running on **Node.js 22+** and **TypeScript 5.8**:

| Architectural Layer & Package | Core Modules & Runtime Engines | Input / Output Contract & Performance Budget |
| :--- | :--- | :--- |
| **Layer 1: Client Workspace & Privacy Boundary** (`frontend/app/*`, Next.js 16.4.6 App Router, React 19.2.3) | 8 routes (`/`, `/login`, `/start`, `/office`, `/plans`, `/map`, `/about`, `/admin`), Canvas 2D horizon, Three.js 3D Agent Office (`overseas-office.js`), WebGL Butterfly Koi Pond (`FlagKoiPondCanvas.tsx`), Natural Earth SVG World Map. | Enforces UU PDP Art. 20 consent on `/start` and Art. 44 erasure (`Delete My Data`) [36]; caps `localStorage["overseas.plans"]` at 20 structured dossiers with **zero raw CV text**. |
| **Layer 2: 3-Tier Zero-Token CV Extractor & Gap Discovery** (`frontend/lib/agents/cv-local-extractor.ts`, `/api/cv-analyze`) | **Tier 1:** Microsoft `MarkItDown` CLI via sandboxed `execFile` (`0` LLM tokens, `< 450 ms`). **Tier 2:** Native `node:zlib` DOCX XML and PDF `/FlateDecode` parser (`< 35 ms`). **Tier 3:** Gemini Vision OCR fallback (only if `< 30` words or image CV) + `scrubPii` + `computeAgentRequiredGaps`. | Strips 16-digit Indonesian NIKs, phone numbers, and emails before any LLM call [36]; queries `Inspector` so already-extracted CV facts are never re-asked on `/start`. |
| **Layer 3: Deterministic Rules Engine & 2-Wave Gemini SSE** (`backend/src/engine/*`, `frontend/app/api/run/route.ts`) | **Symbolic Baseline:** 13 predicates, exact integer-scaled decimal GPA/date math, §0.5 severity cap (`< 20 ms`, `0` tokens) [32]. **Neural Synthesis:** 2-wave batched SSE across `gemini-2.5-flash` -> `3.5-flash-lite` -> `3.1-flash-lite` -> `gemma-4-26b-a4b-it` with 60s `429/503` cooldowns + deterministic offline fallback. | Cuts live HTTP LLM calls by **~70%** (`2` batched waves vs. `7` serial calls); filters every output string through `guardLiveAgentText` to block extrinsic hallucinations [31]. |
| **Layer 4: Shared Zod v4 Contracts & Compiled Dataset** (`shared/src/*`, `data/dataset/*`, `scripts/validate-data.ts`) | Shared Zod v4 schemas (`DatasetManifestSchema`, `RuleSchema`, `ChatProposalDiffSchema`) and compiled dataset snapshot `2026.11.20-seed` (`shortHash: 9084f564`). | Verified by 14 build-time integrity checks (`D-1` to `D-14`) and 8 cycle boundary checks (`G-CYC-1` to `G-CYC-8`). |

### 4.2 Transparent Architectural Evolution (Preliminary Abstract vs. Semifinal Prototype)

In accordance with **STACK 2026 Handbook General Rules 4 to 7 (p. 9)**, we document how our engineering stack matured between the Preliminary Abstract (10 November 2026) and the Semifinal Prototype (30 November 2026) while fulfilling **100% of the abstract's core user flow and 6+1 agent responsibilities**:

| Subsystem | Preliminary Abstract Plan (10 Nov 2026) | Implemented Semifinal Prototype (30 Nov 2026) | Engineering Rationale & Measurable Advantage |
| :--- | :--- | :--- | :--- |
| **1. Web & Rules Architecture** | Next.js web app; requirements stored as editable data rather than code. | **Next.js 16.4.6 + React 19.2.3 + TypeScript 5.8 + Zod v4** monorepo; rules in declarative `data/dataset/rules.json`. | Compile-time and runtime schema validation (`D-1..D-14`) while keeping all 68 rules as pure JSON data outside UI components. |
| **2. Persistence & UU PDP Privacy** | Firebase cloud backend for user data and saved plans. | **Stateless API (`Cache-Control: no-store`) + Browser `localStorage` (`overseas.plans`) + Signed `HttpOnly` HMAC-SHA256 Auth.** | Eliminates third-party cloud database retention of sensitive student CVs and 16-digit NIKs, achieving strict **UU PDP Law 27/2022 (Art. 16 & 20)** data minimization [36] and instant offline plan loading. |
| **3. Geospatial & Visual Studio** | Leaflet 2D tile map for scholarship locations and living-cost comparison. | **Natural Earth 110m SVG Cartographic Studio (`/map`) + Self-Hosted Three.js 3D Agent Office (`/office`) + WebGL Koi Pond (`/plans`).** | Removes external tile-server network dependencies, renders Indonesia (`ID`) flight arcs with a 3-column government-benchmarked cost studio [33]–[35], and visualizes multi-agent delegation in 3D. |
| **4. Multi-Agent LLM Pipeline** | Claude API coordinating 6 agents via chatbot tool calling. | **2-Wave Batched Google Gemini 2.5 Flash Cascade (`2.5-flash -> 3.5-lite -> 3.1-lite -> gemma-4`) across 6+1 Agents + Deterministic Fallback.** | Aligns with the Google Developer ecosystem, cuts live HTTP calls by **~70%**, survives `429/503` rate limits via automatic 60s model cooldowns, and runs 100% deterministically offline without an API key. |

### 4.3 Curated Scholarship Dataset Architecture (`data/dataset/`, Version `2026.11.20-seed`)

| Dataset Tier & Encoding Scope | Shipped Schemes in Client Bundle (`15` Total; `3` Held Schemes Excluded by Check `D-4`) | Encoded Rules (`68` Total) | Provenance & Verification Policy (`asOf: 2026-11-20`) |
| :--- | :--- | :---: | :--- |
| **Tier A** (Full 7-Area Predicates) | `lpdp-share` (12) [6], `lpdp-stem` (12) [7], `chevening` (10) [8], `fulbright-masters` (10) [9], `mext-research` (10) [11], `australia-awards` (7) [10], `daad-epos` (4) [12] | **65 rules** | Every rule links to its primary official URL in `sources.json`; badged `0 Verified` in seed mode until human curator sign-off on `/admin`. |
| **Tier B** (Core Eligibility Rules) | `lpdp-australia-awards` (LPDP–Australia Awards Joint Scholarship: 3 core rules) [13] | **3 rules** | Encodes GPA `3.00`, IELTS `6.5` (sub-bands $\ge 6.0$), and age $\le 42`; badged `0 Verified`. |
| **Tier C** (Reference Catalog & Portal Atlas) | `fulbright-phd` [14], `manaaki-nz` [15], `stipendium-hungaricum` [16], `turkiye-burslari` [17], `erasmus-mundus` [18], `gks-undergraduate` [19], `humphrey-fellowship` [20] | **0 rules** (Listing-only) | Curated official provider URLs, country metadata, and reference cycle windows; explicitly badged *Listing only* in UI. |

---

## Page 8 (Content Page 7 of 10): Section 4B. Technical Design: Rules Engine, Multi-Agent SSE, and Security

### 4.4 Exact-Arithmetic Deterministic Rules Engine and the §0.5 Effective Severity Cap

- **Figure 4.2 (`.claude/handoff/stack-2026-proposal/diagrams/fig4-governance-loop.svg`):** *Closed-Loop Official Source Governance, RBAC `/admin` Curator Verification Desk, and §0.5 Effective Severity Cap Invariant (`0 Verified` Seed Protection) (Source: Author's Illustration).*

The deterministic rules engine (`backend/src/engine/`) implements the symbolic half of our neuro-symbolic architecture [32]:
- **13 Typed Predicates (`predicates.ts`):** `citizenship_in`, `age_max`, `age_max_by_degree`, `gpa_min`, `test_score_min`, `work_hours_min`, `work_months_min`, `degree_held_in`, `field_alignment`, `loa_status`, `return_commitment`, `document_checklist`, and `self_check`.
- **Exact Integer-Scaled Decimal and Calendar Arithmetic (`gpa.ts`, `dates.ts`):** GPA comparisons and scale conversions scale values to integer ten-thousandths (`Math.round(v * 10000)`) so boundary values (`3.00` vs. `2.9999999`) never suffer IEEE-754 floating-point drift. Age cut-offs (`2026-12-31`, `1992-04-02`) and 2-year language certificate validity floors (`2024-09-22` for LPDP [6], `2024-07-01` for MEXT [11]) are evaluated in explicit calendar arithmetic.
- **Four-State Verdict Lattice:** Every applicable rule resolves to `met`, `partly_met`, `missing` (displayed as `Not met`), or `unknown` (displayed as `Confirm`), while rules for non-selected tracks resolve to `not_applicable`.
- **The §0.5 Effective Severity Cap Safety Invariant (`backend/src/data/stamp.ts`):** In our seed dataset (`verifiedRuleCount = 0 / 68`), rules declare `46 blocker`, `16 required`, and `6 advisory` severities. Under Specification §0.5, a `blocker` rule is downgraded to `required` unless both the rule and its official source have been signed off by a human reviewer (`rule.lastVerifiedBy !== null && source.verificationStatus === "verified"`):

$$\text{effectiveSeverity}(r) = \begin{cases} \text{"required"} & \text{if } r.\text{severity} = \text{"blocker"} \land \neg\text{isRuleHumanVerified}(r) \\ r.\text{severity} & \text{otherwise} \end{cases}$$

While `verifiedRuleCount === 0`, the runtime engine enforces **`0 effective blocker`, `62 effective required`, and `6 effective advisory` rules**, guaranteeing that **no unverified seed rule can ever issue a false hard rejection** against an applicant.

### 4.5 Seven-Agent Architecture, 2-Wave Batched SSE Protocol, and Closed 6-Op Chat Proposals

| Specialist Agent & Workstation | Execution Wave | Deterministic Baseline (`0` LLM Tokens) | Live Gemini 2.5 Flash Synthesis & Privacy Scope |
| :--- | :--- | :--- | :--- |
| **1. `Inspector`** (`/office/inspector`, Check) | Wave 1 Batch (`/api/run`) | Evaluates 68 rules across 7 areas; outputs verdicts, rule IDs, official URLs [6]–[20], and `0 Verified` badges. | Synthesizes `aiSummary` and per-scheme `aiHighlights` (`statusNote`, `nextStep`) from PII-scrubbed profile summary. |
| **2. `Planner`** (`/office/planner`, To do) | Wave 1 Batch (`/api/run`) | Extracts and deduplicates `gapAction` items by ID; sorts `blocking -> required -> recommended`. | Generates prioritized `aiActions` (`title`, `priority`, `timeframe`, `reason`) tailored to the target intake window [28]. |
| **3. `Telegraphist`** (`/office/telegraphist`, Timeline) | Wave 1 Batch (`/api/run`) | Builds chronological cycle stages tagged `confirmed`, `reference_cycle`, or `prep_milestone` [30]. | Produces milestone preparation guidance while forbidden from inventing unannounced deadline dates [31]. |
| **4. `Cartographer`** (`/office/cartographer`, Costs) | Wave 1 Batch (`/api/run`) | Joins scheme funding coverage with cited UKVI, JASSO, and DAAD city monthly expense rows [33]–[35]. | Synthesizes `aiBudgetItems` comparing stipend coverage against city rent, food, transport, and insurance. |
| **5. `Examiner`** (`/office/examiner`, Documents) | Wave 2 Batch & `/api/document-review` | Runs word/page bounds, referee counts, and verbatim substring quote checks (`Checked` vs. `Cannot verify`). | Critiques uploaded essays, LoRs, and CVs against scheme rubrics (`aiStrengths`, `aiImprovements`, `aiChecklist`). |
| **6. `Consul`** (`/office/community`, Community) | Wave 2 Batch (`/api/run`) | Surfaces destination visa, arrival, and PPI student association reference cards (shuttered where unverified). | **Least-Privilege Isolation:** receives *only* target country, degree, intake year, and scheme names (**zero raw CV access** per UU PDP Art. 16 [36]). |
| **7. `Postmaster`** (Lead / `FlyingChatbot`) | Wave 2 Batch & `/api/chat` | Streams closed 7-event SSE (`task, spawn, tool, think, message, done, error`) & validates 6-op `ChatProposalDiff`. | Authors 2–3 sentence executive briefing and bilingual chat replies filtered through `guardLiveAgentText` [31]. |

### 4.6 Defense-in-Depth Security Controls (OWASP ASVS & SSRF Prevention) [38]

- **Salted `scrypt` Authentication and `HttpOnly` HMAC-SHA256 Sessions (`frontend/lib/auth-server.ts`):** Passwords use per-user 16-byte random salts with `crypto.scryptSync` (`N=16384, r=8, p=1, keylen=64`) and constant-time `crypto.timingSafeEqual`. Next.js 16 `frontend/proxy.ts` enforces signed `HttpOnly` session cookies and strict scholar-vs-admin RBAC (`401`/`307` isolation on `/admin` and `/api/admin/*`).
- **CSRF, Rate Limiting, and Public-DNS SSRF Guard (`frontend/lib/admin-sources.ts`):** All state-changing endpoints verify Same-Origin `Origin`/`Referer` headers and enforce sliding-window rate limits. Outbound admin URL discovery follows **OWASP SSRF Prevention guidelines** [38], requiring HTTPS, resolving all DNS records (`dns.lookup(..., { all: true })`), and blocking RFC 1918 private IPv4 (`10/8`, `172.16/12`, `192.168/16`), loopback (`127/8`, `::1`), cloud metadata link-local (`169.254.0.0/16`), CGNAT (`100.64/10`), and IPv6 local ranges (`fc00::/7`, `fe80::/10`).

---

## Page 9 (Content Page 8 of 10): Section 5. Development Plan, Honest Progress, and Final Day Plan

### 5.1 Competition Milestone Schedule (20 October to 16 December 2026)

| Date Window | Competition Stage | Planned & Executed Deliverables | Status (30 Nov 2026) |
| :--- | :--- | :--- | :--- |
| **20 Oct – 10 Nov 2026** | Preliminary Phase | Team registration, Case 1 selection, $N = 54$ student survey (7–9 Nov) [1], Preliminary Abstract submission (10 Nov). | **Completed** |
| **18 – 22 Nov 2026** | Sprint 1: Data & Problem Analysis | 7-area Zod schemas (`@overseas/shared`), 15-scheme & 68-rule dataset curation [6]–[20], Proposal Section 2 draft (22 Nov). | **Completed** |
| **23 – 28 Nov 2026** | Sprint 2: Parallel Feature Branches, Proposal & 1080p Video | Parallel delivery across `main`, `branch: ninim`, `branch: icaz`, and `branch: dappen` (all core routes, 3D Agent Office, 6 workstations, Koi Pond, `/map`, `/admin`, 184 passing tests, Proposal Sections 1–7, and 2-min 1080p video on 28 Nov). | **Completed** |
| **30 Nov 2026** | Semifinal Submission | Final QA audit and official submission of Semifinal Proposal PDF and 2-minute explanatory video. | **Completed** |
| **1 – 14 Dec 2026** | Sprint 3 & 4: Portal Audit & 20-Student Trial | Curator portal audit preparation (1–8 Dec) and counterbalanced 20-student synthetic-CV validation trial (9–14 Dec). | **Scheduled** |
| **16 Dec 2026** | Final Day (Bandung) | On-site Build Session executing Tasks **FD-1, FD-2, FD-3**, final README commit record, 15-slide deck, and live pitch. | **Reserved for Final Day** |

### 5.2 Honest Progress Ledger: Completed vs. Simulated / Unverified Elements (Handbook p. 9 Rules 5–7)

| Completed and Automated-Test Verified in Current Prototype | Explicitly Identified Simulated, Unverified, or Placeholder Elements |
| :--- | :--- |
| • **All 8 Core Routes & 6 Agent Workstations Live:** `/`, `/login`, `/start`, `/office`, `/office/[agent]`, `/plans`, `/map`, `/about`, and `/admin` compile and pass typecheck with 0 errors.<br>• **Deterministic Engine & 15-Scheme Dataset:** 68 encoded rules across 13 predicates, §0.5 severity cap, and `pnpm validate-data` (`D-1..D-14`) passing.<br>• **3-Tier Local CV Intake & 3D Agent Office:** `PDF`/`DOCX`/`IMG`/`TXT` local parsing, UU PDP consent gate [36], Three.js 3D Agent Office, 42/58 Picker, and 6-tab workspace.<br>• **Examiner, Map, Koi Pond & OWASP Security:** Quote-backed document review, Natural Earth `/map` with UKVI/JASSO/DAAD benchmarks [33]–[35], WebGL Koi Pond, salted `scrypt` RBAC, CSRF, and DNS SSRF guards [38].<br>• **184/184 Passing Tests:** 16 Vitest suites + 48/48 WCAG 2.2 contrast checks [37]. | 1. **Seed Rule Verification (`0 / 68 Verified`):** All 68 rules carry `verifiedRuleCount: 0` in `data/dataset/manifest.json`. Every UI surface (`/about`, `/admin`, `Check` tab) visibly badges rules as `0 Verified` / `Unverified` until human sign-off.<br>2. **Source-Change Detection (`simulated: true`):** `scripts/check-sources.ts` and `docs/evidence/source-check-latency.json` compare against local snapshot fixtures (`data/changes.json`), not live external cron polling.<br>3. **No-API-Key Replay Mode (`Simulated` Badge):** When `GEMINI_API_KEY` is unset, `/api/run`, `/api/chat`, and `/api/document-review` stream deterministic fallbacks badged `Simulated`.<br>4. **Decorative Sorting Crew & Consul Scope:** Manicule cursor replay on chat `Apply`/`Undo` is disclosed on `/about` as visual replay after user confirmation; `Consul` displays scoped visa/PPI notes while verified mentor contacts remain planned.<br>5. **7 Synthetic Demo Dossiers:** `Try a demo` on `/start` uses synthetic profiles (`simulated: true`). |

### 5.3 Member Contributions, Git Branch Topology, and November 2026 Sprint Completion Ledger (Handbook p. 9 Rule 4)

| Team Member & Git Branch | Workstream A & B: Semifinal Proposal Sections & 1080p Video Deliverable | Workstream C: Prototype Engineering & Parallel Feature-Branch Deliverables |
| :--- | :--- | :--- |
| **Arya Bisma Putra Refman** *(Team Leader, `main`)* | • **Section 1:** Project and Team Identity *(Completed: 24 Nov 2026)*<br>• **Section 4:** Technical Design *(Completed: 26 Nov 2026)* | • **Backend, Rules Engine & APIs:** `@overseas/backend` 68-rule engine, §0.5 cap & `/api/*` routes *(24 Nov 2026)*<br>• **Landing Page World (`/`):** 4-theme horizon, pelagic walkthrough & Antarctic footer *(24 Nov 2026)*<br>• **Saved Plans Exterior (`/plans`):** WebGL Butterfly Koi Pond & folder archive *(24 Nov 2026)*<br>• **Admin Verification Console (`/admin`):** RBAC/SSRF-guarded source curation desk *(24 Nov 2026)* |
| **Ica Zika Hamizah** *(Member 2, `branch: icaz`)* | • **Section 2:** Problem and User Analysis *(Completed: 22 Nov 2026)*<br>• **Section 3:** Proposed Solution *(Completed: 24 Nov 2026)* | • **3D Isometric Agent Office (`/office`):** Spatial environment, floorplan prop architecture & camera bridge *(25 Nov 2026)*<br>• **Conversational Koi Chatbot & Swarm Effects:** Contextual speech bubbles, `FlyingChatbot`, `GlobalMascotChatbot` & swarm web effects *(26 Nov 2026)* |
| **Ni'mah Fauziyyah Atok** *(Member 3, `branch: ninim`)* | • **Section 5:** Development Plan *(Completed: 24 Nov 2026)*<br>• **Workstream B (Explanatory Video):** End-to-end 1080p English video production, storyboarding, narration & prototype walkthrough *(Completed: 28 Nov 2026)* | • **Brand Identity & Visual System:** Overseas brand identity, maritime compass emblem logo, sculpted graduate Koi mascot visual system & WCAG 2.2 AA/AAA contrast verification (`48/48` pairs) *(24 Nov 2026)* |
| **Aditya Reza Daffansyah** *(Member 4, `branch: dappen`)* | • **Section 6:** Validation and Impact *(Completed: 24 Nov 2026)*<br>• **Section 7:** References and Declaration *(Completed: 26 Nov 2026)* | • **Six Specialist Agent Workstations & Plan Workspace UI:** `/office/inspector`, `/office/planner`, `/office/telegraphist`, `/office/cartographer`, `/office/examiner`, `/office/community` & 6-tab plan workspace UI refinement (`/plans/[id]`) *(26 Nov 2026)* |

### 5.4 Three Substantive Tasks Reserved for Final Day Build Session (16 Dec 2026) (Handbook p. 13 Rule 4)

1. **Task FD-1 (Live Tier A Human Verification & §0.5 Unlock):** Execute side-by-side raw portal verification in `/admin` Source Inspector for Tier A schemes (`lpdp-share`, `lpdp-stem`, `chevening`, `fulbright-masters`) [6]–[9], record signed curator audit diffs, and demonstrate live §0.5 severity cap unlocking.
2. **Task FD-2 (Interactive GPA/Score Converter Workbench & Tier B/C Rule Encoding):** Embed an interactive *"What-If"* GPA (4.00/4.30/100) and IELTS/TOEFL sub-band converter inside the `Check` tab and encode full 7-area rule predicates for `lpdp-australia-awards` [13] and `gks-undergraduate` [19].
3. **Task FD-3 (20-Student Trial Telemetry Fixes & Self-Contained Offline Pitch Bundle):** Integrate parser and UX refinements from the 9–14 Dec 20-student trial and package a zero-network-dependency local demonstration bundle for live Final Day judging in Bandung.

---

## Page 10 (Content Page 9 of 10): Section 6A. Validation and Impact: Early Tests and 20-Student Trial

### 6.1 Actual Early Verification Evidence: 184/184 Automated Tests and Pipeline Benchmarks

In alignment with Semifinal Evaluation Criterion 4 (**Execution and Validation, 20%**, Handbook p. 17) and General Rule 5, every architectural invariant of Overseas is continuously verified by an automated test suite (`pnpm test`, `pnpm validate-data`, `pnpm contrast`):

| Verification Suite & Command | Technical Scope & Invariants Audited | Measured Result (30 Nov 2026) |
| :--- | :--- | :--- |
| **1. Golden Rules Engine Suite** (`tests/unit/engine.golden.test.ts`, `predicates.test.ts`) | Evaluates 111 hand-audited candidate-rule vectors across all 13 predicates, age cut-offs (`2026-12-31`, `1992-04-02`), 2-year test validity floors, GPA scale conversions, and §0.5 severity capping (`0` effective blockers while `0 Verified`) [6]–[13], [32]. | **111 / 111 Golden Tests Passing** (`< 25 ms` total engine runtime) |
| **2. Property-Based Invariants** (`tests/unit/engine.property.test.ts` via `fast-check`) | Runs randomized property generators proving deterministic evaluation, rule-order permutation invariance, threshold monotonicity, and zero forbidden eligibility words (`FORBIDDEN_WORD_RE`) [31], [32]. | **5 / 5 Property Suites Passing** (`0` counterexamples) |
| **3. Dataset & Schema Integrity Gate** (`pnpm validate-data` / `scripts/validate-data.ts`) | Enforces `D-1..D-14` and `G-CYC-1..G-CYC-8`: unique IDs across providers/sources/schemes/cycles/rules, SHA-256 manifest match (`9084f564`), zero held IDs in client bundle (`D-4`), and reason template coverage (`D-8`). | **15 Shipped Schemes, 68 Rules** (`0` schema or bundle errors) |
| **4. OWASP Security & RBAC Suite** (`tests/unit/security-enterprise.test.ts`, `admin-sources.test.ts`) | Tests salted `scrypt` password verification, `HttpOnly` HMAC-SHA256 session integrity, scholar vs. admin RBAC route blocking (`401`/`307`), Same-Origin CSRF checks, and public-DNS SSRF private-IP rejection [38]. | **8 / 8 Security Suites Passing** (100% boundary enforcement) |
| **5. Multi-Agent, Chat Diff & WCAG 2.2 A11y** (`pnpm test` & `pnpm contrast`) | Verifies 2-wave SSE reducer, closed 6-op `ChatProposalDiff` (`baseHash` + 10-step Undo), PII redaction (`scrubPii`) [36], and **WCAG 2.2 Level AA/AAA** contrast ratios (`>= 4.5:1` body text, `>= 3.0:1` UI components) [37]. | **184 / 184 Total Vitest Tests Passing** across 16 suites; **48 / 48 WCAG Pairs** |
| **6. Source-Change Latency Benchmark** (`docs/evidence/source-check-latency.json`) | Benchmarks `scripts/check-sources.ts` across 27 monitored source endpoints (5 changed, 2 unchanged, 20 unchecked) against local snapshot fixtures (`simulated: true`). | **36.2 ms Total Duration** (`maxSourceLatencyMs: 6.262 ms`) |

### 6.2 Counterbalanced 20-Student Synthetic-CV Trial Protocol (9 to 14 December 2026)

To empirically test the three quantitative hypotheses committed in our Preliminary Abstract while protecting student personal data (**Handbook p. 10 Rule 8** and **UU PDP** [36]), we designed a counterbalanced crossover study with **$N = 20$ Indonesian students** scheduled for **9 to 14 December 2026**:
- **Participant Cohort and Synthetic-CV Guardrail:** $N = 20$ Indonesian university students and recent graduates across STEM, social sciences, and humanities. Each participant is assigned standardized **synthetic CV dossiers** (`PDF`/`DOCX` mirroring Indonesian GPA, TOEFL/IELTS, and internship profiles) so **zero real personal NIKs, transcripts, or contact data** are collected during the trial.
- **2x2 Counterbalanced Crossover Design:** Participants are randomized 1:1 into Group AB (*Condition M Manual Baseline -> Condition O Overseas Assisted*) and Group BA (*Condition O Overseas Assisted -> Condition M Manual Baseline*) across two matched 3-scheme task sets (Set 1: *LPDP SHARE [6], Chevening [8], MEXT Research [11]*; Set 2: *LPDP STEM [7], Fulbright Master's [9], Australia Awards [10]*):
  - **Condition M (Manual Baseline):** Using standard browser search, official portals, and a worksheet, the participant checks eligibility across all 7 areas for 3 schemes, lists missing documents/tests, and compares monthly stipend vs. destination city living costs.
  - **Condition O (Overseas Assisted):** The participant drops the assigned synthetic CV on `/start`, answers adaptive follow-up chips, inspects the `/office` 3D screening and 6-tab workspace (`Check`, `To do`, `Timeline`, `Costs`, `Documents`), and compares city budgets on `/map`.

| Quantitative Hypothesis (Committed in Preliminary Abstract) | Operational Metric & Statistical Test in 20-Student Trial | Target Acceptance Criterion |
| :--- | :--- | :--- |
| **H1: Preparation Time Reduction** (Reducing extraneous cognitive load [26]) | Within-subject percentage time reduction $\Delta T_i = (T_{\text{manual},i} - T_{\text{overseas},i}) / T_{\text{manual},i}$ measured by stopwatch from task handoff to completed 7-area readiness and living-cost worksheet. | **Median $\Delta T \ge 50\%$** ($p < 0.01$, Wilcoxon signed-rank test) |
| **H2: Rule Verdict Agreement** (Eliminating eligibility misinterpretation [25], [28]) | Point-by-point concordance rate between Overseas deterministic rule verdicts (`Met`, `Partly met`, `Not met`, `Unknown`) and a dual-annotated manual ground-truth audit of the official provider guidelines [6]–[11]. | **Agreement $\ge 90.0\%$** across evaluated rule-profile pairs |
| **H3: Simulated Source-Change Flagging Latency** | End-to-end elapsed time from injecting a controlled requirement mutation into the monitored source snapshot fixture to the amber warning lamp illuminating on `/plans` and surfacing the 3-part diff (`Changed`, `Missing`, `Next`). | **Latency $< 1\text{ Hour}$** (Local pipeline executes in `36.2 ms`, simulated) |

---

## Page 11 (Content Page 10 of 10): Section 6B. Expected Benefit, Risks, Privacy (UU PDP), and Sustainability

### 6.3 Expected Benefit for Students, Peer Mentors, and Campus Ecosystems (Case 1 Impact)

1. **For Individual Indonesian Students (Lowering Learning and Compliance Costs [25], [26]):** Compresses 2 to 4 hours of multi-portal cross-checking into an auditable **under-3-minute workflow** from CV drop to a saved 6-tab readiness dossier, preventing self-disqualification errors on GPA conversions [19], 2-year language score validity windows [6], [11], and Chevening's 2,800-hour work threshold [3], [8].
2. **For Campus Peer Mentors and Student Clubs (GDGoC, BEM Scholarship Desks, PPI Chapters):** Replaces rumor-driven social media advice with a citation-backed advising workspace where every requirement links to its official ministerial or embassy clause [6]–[20] and carries a transparent verification badge (`0 Verified` vs. curator-verified).
3. **For Outer-Province and Financial Equity [27]–[29]:** Evaluates affirmation and equity tracks (`LPDP Afirmasi Daerah/Papua/Prasejahtera/Disabilitas` [6], [7] and `Australia Awards ETG` [10]), provides quote-backed essay/CV checks (`Examiner`), and benchmarks living costs (`UKVI`, `JASSO`, `DAAD` [33]–[35]) at **Rp 0 cost to students**.

### 6.4 Technical, Operational, and Legal Risk Matrix

| Risk ID & Threat Description | Severity | Implemented Architectural Mitigation in Overseas | Owner |
| :--- | :---: | :--- | :--- |
| **R1. Outdated or Misread Official Scholarship Guidelines** | High | Every rule cites its official URL and `asOf` date (`2026-11-20`) [6]–[20]; unverified rules are badged `0 Verified` and capped by **§0.5** (`0` effective blockers); source mutations trigger the 3-part Plan Reviewer and require human curator approval on `/admin`. | Ica Zika H. *(Data Lead)* |
| **R2. LLM Hallucination [31] or API Quota (`429/503`) Exhaustion** | High | Symbolic engine computes all rule verdicts [32]; `guardLiveAgentText` strips `%`, `eligible`, `guaranteed`; 2-wave batching cuts calls by ~70% across a 4-model Gemini cascade (`2.5-flash -> 3.5-lite -> 3.1-lite -> gemma-4`) with 60s cooldowns + deterministic offline fallback. | Aditya Reza D. *(AI/QA Lead)* |
| **R3. Unstructured, Multi-Column, or Scanned Student CVs** | Medium | 3-tier extraction (`MarkItDown` CLI -> native `node:zlib` DOCX/PDF -> Gemini Vision OCR fallback for `< 30` words/images) paired with editable profile chips on `/start` so students can override any field before screening. | Ni'mah F. A. & Aditya Reza D. |
| **R4. Exposure of Sensitive Student PII (NIK, Phone, Email) [36]** | High | Stateless API (`Cache-Control: no-store`), zero raw CV persistence in `localStorage` or server storage, regex PII redaction (`scrubPii` strips 16-digit NIKs, phones, emails), and HTTP `400 CV_TEXT_FORBIDDEN_IN_CHAT` guard on `/api/chat`. | Arya Bisma P. R. *(Security Lead)* |
| **R5. SSRF or Tampering with Official Source Registry [38]** | Medium | `/admin` and `/api/admin/*` enforce signed `HttpOnly` admin RBAC cookies, Same-Origin CSRF validation, sliding-window rate limits, and DNS-resolving SSRF filters blocking RFC 1918, loopback, link-local (`169.254.0.0/16`), CGNAT, and IPv6 private ranges [38]. | Arya Bisma P. R. *(Security Lead)* |

### 6.5 Indonesian UU PDP (Law No. 27/2022) Privacy Compliance [36] and Sustainability

| UU PDP Statutory Provision (Law No. 27 of 2022) [36] | Concrete Technical Enforcement in Overseas |
| :--- | :--- |
| **Article 16 (Data Minimization, Purpose Limitation & Retention)** | Raw CV files and extracted raw text live in transient memory only (temp files deleted in `finally`). Browser `localStorage["overseas.plans"]` (max 20 plans) stores only structured rule verdicts and action items, never raw CV text. |
| **Article 20 (Explicit Prior Informed Consent)** | `/start` disables file upload until the user actively ticks the bilingual consent gate disclosing local extraction and PII-scrubbed synthesis. |
| **Article 34 (Automated Profiling Impact Safeguard)** | Deterministic rules engine + §0.5 severity cap prevents automated hard rejection on unverified rules; every rule exposes its official source URL for human inspection. |
| **Article 44 (Right to Erasure / Deletion)** | One-click **Delete CV** on `/start` and **Delete My Data** on `/about` immediately wipe `overseas.plans`, `overseas.personal`, and session state. |
| **Article 56 (Cross-Border Data Transfer Safeguard)** | Before any outbound Gemini API request, `scrubPii` and `scrubUserMessage` redact 16-digit Indonesian NIKs, phone numbers, and emails (`[REDACTED_ID]`, `[REDACTED_PHONE]`, `[REDACTED_EMAIL]`), and `Consul` receives zero CV text. |

**Sustainability and Post-Competition Handover:** Because Tier-1/2 CV parsing (`MarkItDown` CLI + native JS) and deterministic rule evaluation consume **0 LLM tokens** and `< 50 ms` of CPU time, and 2-wave Gemini Flash batching cuts live token usage by ~70% with full offline deterministic fallback, Overseas operates at near-zero hosting cost. Declarative JSON rules (`data/research/schemes.json`) paired with `/admin` allow GDGoC ITB and campus scholarship clubs to audit semi-annual cycle updates without rewriting code.

---

## Page 12: Section 7. Third-Party Resources, Material AI Disclosure, and References `[1]`–`[11]` *(Excluded from 10-Page Content Limit)*

### 7.1 Third-Party Frameworks, Libraries, Fonts, Datasets, and Assets Attribution (Handbook p. 8–9, 12)

All substantive product logic (including the deterministic 68-rule engine, 13 predicate evaluators, §0.5 severity cap, 3-tier local CV extractor, 2-wave multi-agent SSE orchestrator, 6 specialist workstations, 6-tab readiness workspace, Natural Earth SVG cartographic studio, and OWASP RBAC/SSRF security boundary) was **originally authored by Team `digendongtitut` during STACK 2026**. Open-source packages and public assets are attributed below (full register in `docs/credits.md`):

| Category | Third-Party Resource & Upstream Author | License | Usage in Overseas |
| :--- | :--- | :--- | :--- |
| **Web, Schema & QA Stack** | Next.js 16.4.6 & React 19.2.3 (Vercel / Meta), TypeScript 5.8 (Microsoft), Zod v4 (Colinhacks), Vitest & `fast-check`, Playwright | MIT / Apache-2.0 | App Router frontend/API runtime, shared schema contracts, 184 automated tests, and PDF/E2E verification. |
| **3D Engine & Office Scene** | Three.js & `OrbitControls` (Three.js Authors); `agent-office` / `agentic-office` 3D floorplan engine (`niklan1110`) | MIT License | Self-hosted WebGL 3D renderer in `public/agent-office/`, bridged by our original `overseas-office.js` to the 7 Overseas agents. |
| **Local Document CLI** | Microsoft `MarkItDown` CLI (`github.com/microsoft/markitdown`) | MIT License | Tier-1 zero-token local PDF/DOCX text extraction via sandboxed `execFile`. |
| **Typography & Icons** | `Google Sans` & `Google Sans Mono`, `Fraunces`, `Nunito`, `Source Serif 4`, `IM Fell English`, `Pixelify Sans`; `Lucide Icons` | SIL OFL 1.1 / Apache-2.0 / ISC | Proposal and product typography (`frontend/app/fonts/`) and single `24x24` (`2px` stroke) icon set. |
| **Cartography & Visuals** | Natural Earth 110m Vectors (`naturalearthdata.com`); Wikimedia Commons & Sketchfab pre-rendered ASCII grids; Koi study sprites (M. Budarina) | CC0, CC BY / BY-SA, Study Asset | Pre-projected SVG world coastlines on `/map`, quantized true-color ASCII horizon/marine life on `/`, and WebGL koi pond on `/plans`. |

### 7.2 Material AI Assistance Disclosure (STACK 2026 Handbook, p. 10 Rules 4–5 & p. 12)

1. **In-Product Runtime AI (`Google Gemini API`):** Overseas calls the Google Generative Language API (`gemini-2.5-flash` primary, cascading on HTTP `429/503` to `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, and `gemma-4-26b-a4b-it`) in `/api/cv-analyze` (structured profile JSON extraction and Tier-3 Vision OCR fallback), `/api/run` (2-wave batched synthesis across the 7 specialist agents), `/api/document-review` (`Examiner` rubric critique), and `/api/chat` (bilingual `Postmaster` assistant). Runtime AI never determines rule eligibility verdicts [31], [32], receives only PII-scrubbed inputs (`scrubPii`) [36], passes through `guardLiveAgentText`, and falls back to deterministic templates (badged `Simulated`) when `GEMINI_API_KEY` is unset.
2. **Development-Time AI Assistance (`Claude Code / Anthropic Claude & Google Gemini`):** Used during development for initial scholarship portal research summarization (`data/research/overseas_research.md`), TypeScript refactoring, test scaffolding, and documentation proofreading. Per **Handbook p. 10 Rule 5**, all four registered members of Team `digendongtitut` reviewed, tested, and verified every rule predicate, architectural module, security control, and test suite, and accept full responsibility for the submitted work.

### 7.3 Numbered References (`[1]` to `[11]`: Preliminary Abstract Core & Tier A Official Portals)

- **[1]** Team `digendongtitut`, "Team survey of 54 Indonesian students on scholarship preparation," Online convenience sample ($N = 54$; 37 [69%] reported scattered information, 35 [65%] lacked reliable living-cost data, 26 [48%] reported confusion over requirement conversions), 7–9 Nov. 2026.
- **[2]** Monash University Indonesia, "Differences Between LPDP Regular and Affirmation Scholarships," *Monash University Indonesia News*, `https://www.monash.edu/indonesia/news/differences-between-lpdp-regular-and-affirmation-scholarships-lpdpcampaignen`, accessed 10 Nov. 2026.
- **[3]** Chevening Scholarships (UK FCDO), "Work experience: Who can apply," *Chevening Official Portal*, `https://www.chevening.org/scholarships/who-can-apply/work-experience/`, accessed 10 Nov. 2026.
- **[4]** INDBeasiswa, "About Us: Informasi Beasiswa Terbaru," *INDBeasiswa Portal*, `https://indbeasiswa.com/about-us/`, accessed 9 Nov. 2026.
- **[5]** Mastersportal (Studyportals B.V.), "Find Scholarships to Finance Your Study" (cited in Preliminary Abstract as *Masterportals*), *Mastersportal Scholarship Directory*, `https://www.mastersportal.com/scholarships/`, accessed 9 Nov. 2026.
- **[6]** Lembaga Pengelola Dana Pendidikan (LPDP Kemenkeu RI), "Beasiswa SHARE: Kebijakan dan Persyaratan Tahap 2 Tahun 2026," *LPDP Official Portal*, `https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-share/beasiswa-share/`, accessed 20 Nov. 2026.
- **[7]** Lembaga Pengelola Dana Pendidikan (LPDP Kemenkeu RI), "Beasiswa STEM Industri Strategis: Persyaratan Umum dan Khusus," *LPDP Official Portal*, `https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-stem-industri-strategis/industri-strategis/`, accessed 20 Nov. 2026.
- **[8]** Chevening Scholarships (UK FCDO), "Chevening in Indonesia & Eligibility Criteria (2027/28 Application Cycle)," *Chevening Official Portal*, `https://www.chevening.org/scholarship/indonesia/`, accessed 20 Nov. 2026.
- **[9]** American Indonesian Exchange Foundation (AMINEF), "Fulbright Master's Degree Scholarship: Eligibility and Guidelines (2027 Cycle)," *AMINEF Official Portal*, `https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/`, accessed 20 Nov. 2026.
- **[10]** Australia Awards in Indonesia (DFAT Australia), "Australia Awards Scholarships (PhD and Masters): General Requirements, Supporting Documents, and Important Dates (2028 Intake)," *Australia Awards Indonesia Official Portal*, `https://www.australiaawardsindonesia.org/content/158/12/general-requirements?sub=true`, accessed 20 Nov. 2026.
- **[11]** Embassy of Japan in Indonesia & MEXT, "Beasiswa Pemerintah Jepang (MEXT): Research Students (Embassy Recommendation FY2027 Guidelines)," *Embassy of Japan in Indonesia Official Portal*, `https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html`, accessed 20 Nov. 2026.

---

## Page 13: Section 7 (Continued). Numbered References `[12]`–`[38]` *(Excluded from 10-Page Content Limit)*

### 7.3 Numbered References Continued (`[12]` to `[38]`: Official Portals, Academic Literature, Benchmarks & Standards)

- **[12]** German Academic Exchange Service (DAAD), "Development-Related Postgraduate Courses (EPOS): Programme Brochure 2026/27," *DAAD Official Portal*, `https://www.daad.de/epos-info`, accessed 20 Nov. 2026.
- **[13]** LPDP & Australia Awards in Indonesia, "LPDP-Australia Awards Scholarship: General Requirements," *Australia Awards Indonesia Official Portal*, `https://www.australiaawardsindonesia.org/content/1000279/12/general-requirements?sub=true`, accessed 20 Nov. 2026.
- **[14]** American Indonesian Exchange Foundation (AMINEF), "Fulbright Doctoral Degree (PhD) Scholarship: Deadlines & Timeline," *AMINEF Official Portal*, `https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/`, accessed 20 Nov. 2026.
- **[15]** Kemdiktisaintek RI & New Zealand MFAT, "Pembukaan Manaaki New Zealand Scholarship Programme Intake 2027," *Kemdiktisaintek Official Announcement*, `https://kemdiktisaintek.go.id/announcement/article/pembukaan-manaaki-new-zealand-scholarship-programme-intake-2027`, accessed 20 Nov. 2026.
- **[16]** Ditjen Dikti Kemdiktisaintek RI & Tempus Public Foundation, "Surat Pengumuman Hasil Seleksi Beasiswa Stipendium Hungaricum Tahun 2026," *Ditjen Dikti Official PDF*, `https://dikti.go.id/api/file/humas-production/announcements/2026/6/files/cc2bbf9d-07e6-4d5e-92ea-ba6bffb6e210/20260629174021Surat_Pengumuman_SH_2026.pdf`, accessed 20 Nov. 2026.

- **[17]** Presidency for Turks Abroad and Related Communities (YTB), "Türkiye Scholarships 2026 Applications," *Türkiye Bursları Official Portal*, `https://turkiyeburslari.gov.tr/announcements/turkiye-scholarships-2026-applications-121`, accessed 20 Nov. 2026.
- **[18]** European Commission, "Erasmus Mundus Joint Masters: Opportunities for Individuals (Students)," *Erasmus+ Official Portal*, `https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters`, accessed 20 Nov. 2026.
- **[19]** Embassy of the Republic of Korea in Indonesia & NIIED, "Global Korea Scholarship Undergraduate (GKS-U) 2026 Selection Notice for Indonesian Applicants," *MOFA Republic of Korea Embassy in Indonesia*, `https://id.mofa.go.kr/id-id/brd/m_2707/view.do?seq=761620`, accessed 20 Nov. 2026.
- **[20]** American Indonesian Exchange Foundation (AMINEF), "Hubert H. Humphrey Fellowship Program for Mid-Career Professionals," *AMINEF Official Portal*, `https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/fellowships/hubert-h-humphrey-fellowship-program-mid-career-professionals/`, accessed 20 Nov. 2026.
- **[21]** UNESCO Institute for Statistics (UIS), "Global Flow of Tertiary-Level Students: Outbound Internationally Mobile Students from Indonesia," *UNESCO UIS Data Browser*, Montreal, Canada, 2024. Available: `https://databrowser.uis.unesco.org/`
- **[22]** Institute of International Education (IIE), *Open Doors Report on International Educational Exchange: Indonesia Country Fact Sheet (2023/2024)*, Sponsored by the U.S. Department of State Bureau of Educational and Cultural Affairs, New York, NY, USA: IIE, 2024. Available: `https://opendoorsdata.org/`
- **[23]** Kementerian Pendidikan Tinggi, Sains, dan Teknologi RI (Kemdiktisaintek) & Badan Pusat Statistik (BPS), *Statistik Pendidikan Tinggi / Pangkalan Data Pendidikan Tinggi (PDDikti)*, Jakarta, Indonesia: Ditjen Dikti, 2024. Available: `https://pddikti.kemdiktisaintek.go.id/`
- **[24]** Lembaga Pengelola Dana Pendidikan (LPDP), *Laporan Tahunan LPDP (LPDP Annual Report): Transformasi Sumber Daya Manusia menuju Indonesia Emas 2045*, Jakarta, Indonesia: Ministry of Finance of the Republic of Indonesia, 2024/2025. Available: `https://lpdp.kemenkeu.go.id/`
- **[25]** P. Herd and D. P. Moynihan, *Administrative Burden: Policymaking by Other Means*. New York, NY, USA: Russell Sage Foundation, 2018. Available: `https://www.russellsage.org/publications/administrative-burden`
- **[26]** J. Sweller, "Cognitive load during problem solving: Effects on learning," *Cognitive Science*, vol. 12, no. 2, pp. 257–285, Apr.–Jun. 1988, doi: `10.1207/s15516709cog1202_4`.
- **[27]** S. M. Dynarski and J. E. Scott-Clayton, "The cost of complexity in federal student aid: Lessons from optimal tax theory and behavioral economics," *National Tax Journal*, vol. 59, no. 2, pp. 319–356, Jun. 2006, doi: `10.17310/ntj.2006.2.07`.
- **[28]** E. P. Bettinger, B. T. Long, P. Oreopoulos, and L. Sanbonmatsu, "The role of application assistance and information in college decisions: Results from the H&R Block FAFSA experiment," *The Quarterly Journal of Economics*, vol. 127, no. 3, pp. 1205–1242, Aug. 2012, doi: `10.1093/qje/qjs017`.
- **[29]** C. Hoxby and C. Avery, "The missing 'one-offs': The hidden supply of high-achieving, low-income students," *Brookings Papers on Economic Activity*, vol. 2013, no. 1, pp. 1–65, Spring 2013, doi: `10.1353/eca.2013.0000`.
- **[30]** B. L. Castleman and L. C. Page, "Summer melt: Supporting low-income students through the transition to college," *Journal of Human Resources*, vol. 50, no. 1, pp. 104–138, Winter 2015, doi: `10.3368/jhr.50.1.104`.
- **[31]** Z. Ji, N. Lee, R. Frieske, T. Yu, D. Su, Y. Xu, E. Ishii, Y. Bang, A. Madotto, and P. Fung, "Survey of hallucination in natural language generation," *ACM Computing Surveys*, vol. 55, no. 12, Art. no. 248, pp. 1–38, Mar. 2023, doi: `10.1145/3571730`.
- **[32]** A. d'Avila Garcez and L. C. Lamb, "Neurosymbolic AI: The 3rd wave," *Artificial Intelligence Review*, vol. 56, no. 11, pp. 12387–12406, Nov. 2023, doi: `10.1007/s10462-023-10448-w`.
- **[33]** UK Visas and Immigration (UKVI), Home Office, United Kingdom, "Student visa: Money you need (Maintenance funds requirement)," *GOV.UK Official Guidance* (Open Government Licence v3.0), `https://www.gov.uk/student-visa/money`, accessed 20 Nov. 2026.
- **[34]** Japan Student Services Organization (JASSO) & Study in Japan, "Cost of Living & Result of Lifestyle Survey of Privately Financed International Students," *Study in Japan Official Portal (MEXT/JASSO)*, `https://www.studyinjapan.go.jp/en/life/cost-of-living/`, accessed 20 Nov. 2026.
- **[35]** German Academic Exchange Service (DAAD), "Study in Germany: Cost of Living and Proof of Financial Resources (Sperrkonto / BAföG Benchmark)" (`https://www.daad.de/de/in-deutschland-studieren/leben-in-deutschland/finanzen/`) and Numbeo, "Terms of Use: Automated Scraping Prohibition" (`https://www.numbeo.com/common/terms_of_use.jsp`), accessed 20 Nov. 2026.
- **[36]** Republic of Indonesia, *Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (Law No. 27 of 2022 on Personal Data Protection / UU PDP)*, State Gazette of the Republic of Indonesia Year 2022 No. 196, promulgated 17 Oct. 2022 (full enforcement effective 17 Oct. 2024 per Art. 74). Available: `https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022`
- **[37]** World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.2*, W3C Recommendation, 5 Oct. 2023. Available: `https://www.w3.org/TR/WCAG22/`
- **[38]** Open Worldwide Application Security Project (OWASP), *OWASP Server-Side Request Forgery (SSRF) Prevention Cheat Sheet* and *OWASP Application Security Verification Standard (ASVS) v4.0.3*, OWASP Foundation, 2024. Available: `https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html`

---

## Page 14: Appendix. Signed Declaration of Originality *(Excluded from 10-Page Content Limit)*

### STACK 2026 by GDGoC ITB: Semifinal Phase Declaration of Originality

| Attribute | Official Registration Detail |
| :--- | :--- |
| **Team Name** | `digendongtitut` |
| **Project Title** | Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner |
| **Selected Primary Case** | Case 1: Smarter Campus and Learning |
| **Official Repository** | `https://github.com/ITHACKITS/GDGOC-ITB` |

We, the undersigned registered members of Team **`digendongtitut`**, hereby declare and certify to the Organizing Committee and Panel of Judges of **STACK 2026 (Solution Technology Arena for Coding & Knowledge)** organized by **Google Developer Group on Campus Institut Teknologi Bandung (GDGoC ITB)** that:

1. **Newly Created Original Work (Handbook p. 8–9):** The project *Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner*, together with this Semifinal Proposal, source code repository, and explanatory video, is an original work newly created by our registered team members specifically for STACK 2026. It is not a resubmitted, renamed, or repackaged entry from any previous competition, academic course, or pre-existing product.
2. **Continuity from Preliminary to Final Phase (Handbook p. 9 & 12):** We have continuously developed the same original STACK 2026 project and primary case (*Case 1: Smarter Campus and Learning*) submitted in our Preliminary Abstract on 10 November 2026, and we retain substantive, traceable engineering tasks (Tasks FD-1, FD-2, and FD-3 in Section 5.4) for the Final Day Build Session on 16 December 2026.
3. **Accuracy of Evidence, Progress, and Simulated Features (Handbook p. 9 Rules 5–7):** All empirical survey findings ($N = 54$ convenience sample [1]), automated test counts (`184/184` passing Vitest tests, `48/48` WCAG 2.2 contrast checks [37]), dataset figures (`15` shipped schemes, `68` encoded rules [6]–[20]), and development milestones are reported accurately. All unverified or simulated components, including the `0/68` human-verified rule status in our seed dataset, local snapshot fixture comparison (`simulated: true`) in `scripts/check-sources.ts`, no-API-key deterministic replay fallbacks, and synthetic demo CV dossiers, are explicitly identified in Section 5.2 and inside the product UI.
4. **Third-Party Attribution and Material AI Disclosure (Handbook p. 8–10):** All public frameworks, libraries, fonts, icons, datasets, and visual assets are used in compliance with their respective licenses and attributed in Section 7.1 and `docs/credits.md`. All material AI assistance (both runtime Google Gemini API integration and development-time AI coding and research assistance) is disclosed in Section 7.2 and `README.md`, and every team member understands, tests, and accepts full responsibility for our submitted work.

| Member Role & Branch | Full Name | Student & Citizenship Status | Digital Signature & Date |
| :--- | :--- | :--- | :--- |
| **Team Leader** (`main`) | **Arya Bisma Putra Refman** | Active University Student, WNI | Signed: *Arya Bisma Putra Refman* (30 November 2026) |
| **Member 2** (`branch: icaz`) | **Ica Zika Hamizah** | Active University Student, WNI | Signed: *Ica Zika Hamizah* (30 November 2026) |
| **Member 3** (`branch: ninim`) | **Ni'mah Fauziyyah Atok** | Active University Student, WNI | Signed: *Ni'mah Fauziyyah Atok* (30 November 2026) |
| **Member 4** (`branch: dappen`) | **Aditya Reza Daffansyah** | Active University Student, WNI | Signed: *Aditya Reza Daffansyah* (30 November 2026) |

*Administrative Note (STACK 2026 Handbook, p. 8 & 11):* Per the STACK 2026 Handbook (*"Each semifinalist team must attach a signed Declaration of Originality to its proposal (template will be given later)"*), this signed appendix is embedded directly within the proposal PDF. Team `digendongtitut` will also transfer these signatures onto the committee's standalone declaration template upon release.
