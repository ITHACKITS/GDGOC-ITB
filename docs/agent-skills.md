# Overseas v3 — Enterprise Hybrid Multi-Agent Skills & Zero-Token Extraction Architecture

This document defines the production architecture behind the Overseas scholarship multi-agent platform: a **four-layer, rules-first hybrid system** combining zero-token local document extraction (Microsoft MarkItDown CLI + native JS fallback), deterministic scholarship engines, and **3-wave real-time All-7 Google Gemini 2.5 Flash** (`gemini-2.5-flash`) synthesis.

---

## 1. Four-Layer Enterprise Hybrid Architecture

| Layer | Component | Engine | Token Cost | Latency |
| --- | --- | --- | --- | --- |
| **Layer 1: Multi-Tier Local-First Extraction & Compression** | `lib/agents/cv-local-extractor.ts` | Tier 1: Microsoft `markitdown` CLI via safe `execFile` (`local-markitdown`) -> Tier 2: native `node:zlib` DOCX/PDF `/FlateDecode` -> Tier 3: Gemini Vision OCR (`< 30` words or images) + LLMLingua-style line ranker + UU PDP PII scrubber | `0` tokens for text PDF/DOCX/PPTX/RTF/TXT | `< 450 ms` (`markitdown`); `< 35 ms` (JS) |
| **Layer 2: Closed-Loop Step 3 <-> Step 4 Gap Discovery** | `lib/agents/agent-skills.ts` (`computeAgentRequiredGaps`) + `app/api/cv-analyze/route.ts` | Full CV fact detector (`gpa`, `citizenship`, `residenceCountry`, `university`, `major`, `degreeLevel`, `fieldTag`, `highlights`, `birthDate`) + real `Inspector` rules engine (`runCheck` + `inputsNeeded`) + Gemini 2.5 Flash structured JSON (`thinkingBudget: 0`) | `~400–800` input tokens, `<= 520` output tokens | `< 1.5 s` |
| **Layer 3: 2-Wave Batched All-7 Live Hybrid Agent Office** | `app/api/run/route.ts` + `lib/agents/gemini-client.ts` | Deterministic rules-first baseline (`0` tokens, `< 20 ms`) followed by **2 compact batched live calls** across all 7 agents via `GEMINI_MODEL_CASCADE` (`gemini-2.5-flash` -> `gemini-3.5-flash-lite` -> `gemini-3.1-flash-lite` -> `gemma-4-26b-a4b-it`, 60s per-model 429/503 cooldown) + ~300ms desk stagger & bilingual data-grounded fallback | ~70% quota & input token reduction (`2` batched HTTP calls vs `7`) | Staged SSE (`~4–9 s` total) |
| **Layer 4: Live Grounded Companion Chatbot & Plan Reviewer** | `app/api/chat/route.ts`, `app/api/review/route.ts` | PII scrubber + deterministic `ChatProposalDiff` (`baseHash` validated) + live Gemini 2.5 Flash grounded in `dossier`, `tabSummary`, `liveSummary`, and `profileHighlights` + honesty guard | `<= 300` output tokens | `< 1.2 s` |

---

## 2. Multi-Tier Zero-Token CV Extraction & Compression Pipeline

Uploading raw multi-page PDFs directly to a multimodal LLM consumes **1,500–6,000+ input tokens per page**, increases latency, and leaks raw PII. Overseas uses a strict 3-tier local-first cascade:

1. **Tier 1 — Microsoft MarkItDown CLI (`method: "local-markitdown"`)**:
   - Handles `.pdf`, `.docx`, and `.pptx` binary buffers at **0 LLM tokens** (extracting full multi-page PDFs including complex font/layout layers that pure-JS FlateDecode misses).
   - Security boundary: writes binary buffers to a randomized temp path in `os.tmpdir()` (`overseas-cv-<uuid><safeExt>`), executes `markitdown` via `node:child_process` `execFile` (**never** `exec` or shell interpolation), enforces `timeout: 15_000` (15s for cold-start Python/PDF parsing) and `maxBuffer: 4 MiB` with `PYTHONUTF8=1`, supports Windows fallback (`~/.local/bin/markitdown.exe` on `ENOENT`), and **always** removes the temporary file in `finally`.
2. **Tier 2 — Native Zero-Dependency JS Fallback (`local-docx-xml`, `local-pdf-flate`, `local-pdf-text`, `local-rtf`, `local-text`)**:
   - If `markitdown` is unavailable or returns `< 25` words (or during deterministic `VITEST=true` unit runs), falls back cleanly to ZIP Central Directory / Local File Header `word/document.xml` parsing (`zlib.inflateRawSync` with `MAX_INFLATE_OUTPUT_BYTES = 4 MiB`) and PDF `/FlateDecode` `Tj`/`TJ` extraction (`zlib.inflateSync` with `MAX_INFLATE_OUTPUT_BYTES = 4 MiB`).
3. **Tier 3 — Gemini 2.5 Flash Vision OCR (`gemini-vision-ocr`, Last Resort)**:
   - Escalates to multimodal Vision OCR **only** for image files (`image/*`) or scanned documents returning `< 30` local words.
4. **UU PDP PII Scrubbing & LLMLingua-Inspired Compression (`scrubPii`, `compressCvForLlm`)**:
   - Redacts personal email addresses (`[REDACTED_EMAIL]`), 16-digit national IDs/NIK (`[REDACTED_ID]`), and phone numbers (`[REDACTED_PHONE]`) before any text leaves the server.
   - Prioritizes Page 1 top lines plus high-signal scholarship lines (Education, GPA/IPK, University, Location/Indonesia, Experience, Awards, Projects, Skills, and Languages) within `<= 3,000` chars so critical Page 1 facts are never truncated.

---

## 3. Closed-Loop Step 3 (`/start`) <-> Step 4 (7 Agents) Integration

`/api/cv-analyze` extracts all verifiable CV facts deterministically and via Gemini 2.5 Flash, then queries Step 4's real `Inspector` engine (`computeAgentRequiredGaps`) so **already-detected fields (such as GPA, Indonesian citizenship, university, major, and STEM track) are never re-asked**:

```
Uploaded CV -> MarkItDown CLI (0 tokens) -> PII Scrub & Compress -> Deterministic + Gemini JSON
                                                                              |
                                                                              v
                                                        Full Candidate Profile (gpa, citizenship,
                                                        university, major, degreeLevel, highlights)
                                                                              |
                                                                              v
                                                  Step 4 Inspector: filterSchemesByAnswers() + runCheck()
                                                                              |
                                                                              v
                                                  Only genuinely missing inputs (destination, degreeAndYear,
                                                    englishScore, and birthDate if scheme has age limits)
```

---

## 4. 2-Wave Batched All-7 Live Hybrid Agent Office (`app/api/run/route.ts`, `lib/agents/gemini-client.ts`)

When a live `GEMINI_API_KEY` is configured (outside `VITEST=true`), `/api/run` executes the deterministic rules-first baseline (`0` tokens, `< 20 ms`) first, then streams **2 compact batched live calls** via `GEMINI_MODEL_CASCADE` (`gemini-2.5-flash` -> `gemini-3.5-flash-lite` -> `gemini-3.1-flash-lite` -> `gemma-4-26b-a4b-it`, with automatic 60-second cooldown on HTTP `429`/`503`) with ~300ms progressive desk staggers and a rich bilingual (`en`/`id`) data-grounded fallback if all live models are unavailable:

- **Wave 1 (1 Batched Live Call — staggered ~300ms per desk)**:
  1. **Inspector (`inspector`)** — Rules-first verdicts + `aiSummary` & `aiHighlights` (`{ schemeName, statusNote, nextStep }`).
  2. **Planner (`planner`)** — Deduplicated deterministic packing actions + `aiSummary` & prioritized `aiActions` (`{ title, priority, timeframe, reason }`).
  3. **Telegraphist (`telegraphist`)** — ISO-8601 cycle routes + `aiSummary` & honest `aiMilestones` (`basis: "confirmed" | "reference_cycle" | "prep_milestone"`).
  4. **Cartographer (`cartographer`)** — Sourced funding rows + `aiSummary` & practical `aiBudgetItems` (`{ category, coverage, estimate, note }`).
- **Wave 2 (1 Batched Live Call — strict per-agent scope isolation, staggered ~300ms per desk)**:
  5. **Examiner (`examiner`)** — Quote-backed deterministic CV checks + `aiSummary`, `aiStrengths`, `aiImprovements`, and `aiChecklist` using compressed PII-scrubbed CV + Wave 1 summaries.
  6. **Consul (`community` / alias `consul`)** — Least-privilege destination, visa, housing, and Indonesian scholar network (`PPI`) briefing (`aiBriefing`, `aiTips`) scoped strictly to target country, degree, start year, and matched scheme names (**zero raw CV access**).
  7. **Postmaster (`postmaster`)** — Executive 2–3 sentence `aiBriefing` synthesizing Wave 1 + Wave 2 specialist findings into one immediate next step.

---

## 5. Bilingual Default (`en` / `id`) & Honesty Invariants

- **Default Language**: English (`"en"`), switchable globally to Indonesian (`"id"`). All live API routes (`/api/cv-analyze`, `/api/run`, `/api/chat`, `/api/review`) honor `lang?: "en" | "id"`.
- **Server-Side Honesty Guard**: Every string returned by all 7 live agents and chat passes through `guardLiveAgentText` / `guardLiveChatText` so `%`, `eligible`, `accepted`, `rejected`, and `guaranteed` never leak to the client.
- **Zero-Persistence CV Boundary**: `/api/chat` rejects payloads containing `cvText` with HTTP `400 CV_TEXT_FORBIDDEN_IN_CHAT`, and every API route responds with `Cache-Control: no-store`.
