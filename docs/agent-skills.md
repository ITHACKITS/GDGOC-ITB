# Overseas: Hybrid Multi-Agent Skills and Local Extraction Architecture

This document describes the architecture behind the Overseas multi-agent scholarship checker: a **four-layer, rules-first hybrid system** that combines zero-token local document extraction (Microsoft MarkItDown CLI with a native JS fallback), the deterministic scholarship rules engine, and **batched Google Gemini calls** for the seven agents. Gemini is optional; every agent has a deterministic fallback.

---

## 1. Four-Layer Enterprise Hybrid Architecture

| Layer | Component | Engine | Token Cost | Latency |
| --- | --- | --- | --- | --- |
| **Layer 1: Multi-Tier Local-First Extraction & Compression** | `backend/src/agents/cv-local-extractor.ts` | Tier 1: Microsoft `markitdown` CLI via safe `execFile` (`local-markitdown`) -> Tier 2: native `node:zlib` DOCX/PDF `/FlateDecode` -> Tier 3: Gemini vision OCR (`< 30` words or images) + LLMLingua-style line ranker + UU PDP PII scrubber | `0` tokens for text PDF/DOCX/PPTX/RTF/TXT | `< 450 ms` (`markitdown`); `< 35 ms` (JS) |
| **Layer 2: Closed-Loop Step 3 <-> Step 4 Gap Discovery** | `backend/src/agents/agent-skills.ts` (`computeAgentRequiredGaps`) + `frontend/app/api/cv-analyze/route.ts` | Full CV fact detector (`gpa`, `citizenship`, `residenceCountry`, `university`, `major`, `degreeLevel`, `fieldTag`, `highlights`, `birthDate`) + real `Inspector` rules engine (`runCheck` + `inputsNeeded`) + Gemini structured JSON | about 400 to 800 input tokens, `<= 520` output tokens | `< 1.5 s` |
| **Layer 3: Batched Live Agent Office** | `frontend/app/api/run/route.ts` + `backend/src/agents/gemini-client.ts` | Deterministic rules-first baseline (`0` tokens, `< 20 ms`), then **4 batched live calls** for all 7 agents in a staged run, through the model chain `gemini-3.5-flash-lite` -> `gemini-3.1-flash-lite` -> `gemini-3.6-flash` (60 s per-model cooldown on 429/503), with about 300 ms desk stagger and a bilingual data-grounded fallback | 43% fewer calls (4 batched calls instead of 7) | Staged SSE |
| **Layer 4: Live Grounded Companion Chatbot & Plan Reviewer** | `frontend/app/api/chat/route.ts`, `frontend/app/api/review/route.ts` | contact-identifier scrubber (emails, phones, ID numbers; not names or addresses) + deterministic `ChatProposalDiff` (`baseHash` validated) + live Gemini grounded in `dossier`, `tabSummary`, `liveSummary`, and `profileHighlights` + honesty guard | `<= 300` output tokens | `< 1.2 s` |

---

## 2. Multi-Tier Zero-Token CV Extraction & Compression Pipeline

Uploading raw multi-page PDFs directly to a multimodal LLM consumes **1,500 to 6,000+ input tokens per page**, increases latency, and leaks raw PII. Overseas uses a strict 3-tier local-first cascade:

1. **Tier 1: Microsoft MarkItDown CLI (`method: "local-markitdown"`)**:
   - Handles `.pdf`, `.docx`, and `.pptx` binary buffers at **0 LLM tokens** (extracting full multi-page PDFs including complex font/layout layers that pure-JS FlateDecode misses).
   - Security boundary: writes binary buffers to a randomized temp path in `os.tmpdir()` (`overseas-cv-<uuid><safeExt>`), executes `markitdown` via `node:child_process` `execFile` (**never** `exec` or shell interpolation), enforces `timeout: 15_000` (15s for cold-start Python/PDF parsing) and `maxBuffer: 4 MiB` with `PYTHONUTF8=1`, supports Windows fallback (`~/.local/bin/markitdown.exe` on `ENOENT`), and **always** removes the temporary file in `finally`.
2. **Tier 2: Native Zero-Dependency JS Fallback (`local-docx-xml`, `local-pdf-flate`, `local-pdf-text`, `local-rtf`, `local-text`)**:
   - If `markitdown` is unavailable or returns `< 25` words (or during deterministic `VITEST=true` unit runs), falls back cleanly to ZIP Central Directory / Local File Header `word/document.xml` parsing (`zlib.inflateRawSync` with `MAX_INFLATE_OUTPUT_BYTES = 4 MiB`) and PDF `/FlateDecode` `Tj`/`TJ` extraction (`zlib.inflateSync` with `MAX_INFLATE_OUTPUT_BYTES = 4 MiB`).
3. **Tier 3: Gemini Vision OCR (`gemini-vision-ocr`, Last Resort)**:
   - Escalates to multimodal Vision OCR **only** for image files (`image/*`) or scanned documents returning `< 30` local words.
4. **UU PDP PII Scrubbing & LLMLingua-Inspired Compression (`scrubPii`, `compressCvForLlm`)**:
   - Redacts personal email addresses (`[REDACTED_EMAIL]`), 16-digit national IDs/NIK (`[REDACTED_ID]`), and phone numbers (`[REDACTED_PHONE]`) before any text leaves the server.
   - Prioritizes Page 1 top lines plus high-signal scholarship lines (Education, GPA/IPK, University, Location/Indonesia, Experience, Awards, Projects, Skills, and Languages) within `<= 3,000` chars so critical Page 1 facts are never truncated.

---

## 3. Closed-Loop Step 3 (`/start`) <-> Step 4 (7 Agents) Integration

`/api/cv-analyze` extracts all verifiable CV facts deterministically and, when a key is set, via Gemini, then queries Step 4's real `Inspector` engine (`computeAgentRequiredGaps`) so **already-detected fields (such as GPA, Indonesian citizenship, university, major, and STEM track) are never re-asked**:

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

## 4. Batched Live Agent Office (`frontend/app/api/run/route.ts`, `backend/src/agents/gemini-client.ts`)

When a live `GEMINI_API_KEY` is configured (and `OVERSEAS_LLM` is not `off`, outside `VITEST=true`), `/api/run` first computes the deterministic rules-first baseline (`0` tokens, `< 20 ms`). It then streams batched live calls through the model chain `gemini-3.5-flash-lite` -> `gemini-3.1-flash-lite` -> `gemini-3.6-flash` (`DEFAULT_GEMINI_MODEL_CASCADE`; `GEMINI_MODELS` replaces the whole chain, `GEMINI_MODEL` replaces only the first model), with a 60-second per-model cooldown on HTTP `429`/`503`, about 300 ms desk staggers, and a bilingual (`en`/`id`) data-grounded fallback if every model is unavailable.

The `/office` page runs in two stages, 4 live calls in total (43% fewer than 7 separate calls):

- **Stage 1, `phase: "screen"` (1 call)**:
  1. **Inspector (`inspector`)**: rules-first verdicts + `aiSummary` and `aiHighlights` (`{ schemeName, statusNote, nextStep }`).
- **Stage 2, `phase: "delegate"`, first wave (2 calls in parallel, strict per-agent scope isolation)**:
  2. **Examiner (`examiner`)**: quote-backed deterministic CV checks + `aiSummary`, `aiStrengths`, `aiImprovements`, and `aiChecklist`, using the compressed, PII-scrubbed CV.
  3. **Consul (`community`, alias `consul`)**: least-privilege destination, visa, housing, and Indonesian scholar network (`PPI`) briefing (`aiBriefing`, `aiTips`), scoped to target country, degree, start year, and matched scheme names (**no raw CV access**).
- **Stage 2, second wave (1 batched call that consumes the first-wave findings)**:
  4. **Planner (`planner`)**: deduplicated deterministic packing actions + `aiSummary` and prioritized `aiActions` (`{ title, priority, timeframe, reason }`).
  5. **Telegraphist (`telegraphist`)**: ISO-8601 cycle routes + `aiSummary` and honest `aiMilestones` (`basis: "confirmed" | "reference_cycle" | "prep_milestone"`).
  6. **Cartographer (`cartographer`)**: sourced funding rows + `aiSummary` and practical `aiBudgetItems` (`{ category, coverage, estimate, note }`).
  7. **Postmaster (`postmaster`)**: a 2 to 3 sentence `aiBriefing` that combines the specialist findings into one immediate next step.

A `phase: "full"` request (the default when no phase is sent) uses 3 calls: one batched call for Inspector, Planner, Telegraphist and Cartographer, then Examiner with Postmaster and Consul as two parallel calls.

---

## 5. Bilingual Default (`en` / `id`) & Honesty Invariants

- **Default Language**: English (`"en"`), switchable globally to Indonesian (`"id"`). All live API routes (`/api/cv-analyze`, `/api/run`, `/api/chat`, `/api/review`) honor `lang?: "en" | "id"`.
- **Server-Side Honesty Guard**: Every string returned by all 7 live agents and chat passes through `guardLiveAgentText` / `guardLiveChatText` so `%`, `eligible`, `accepted`, `rejected`, and `guaranteed` never leak to the client.
- **Zero-Persistence CV Boundary**: `/api/chat` rejects payloads containing `cvText` with HTTP `400 CV_TEXT_FORBIDDEN_IN_CHAT`, and every API route responds with `Cache-Control: no-store`.


## What is sent to Gemini (W10)

Only when the live model is enabled (`GEMINI_API_KEY` set and `OVERSEAS_LLM` not `off`).

- **Chat (`/api/chat`, open questions only)**: the scrubbed user message (contact identifiers removed, delimiter tags stripped), a FACTS block from the dataset, and a CONTEXT block (JSON with `<` and `>` escaped) holding the last 6 chat turns, the tab and office summaries, CV highlights, and a dossier summary of: target level, study location, prior degree level, GPA, test names and scores, number of work periods, and two booleans `hasBirthDate` / `hasCitizenship`. Birth date, citizenship and residence country are NOT sent: age, nationality and residence questions are answered by the rule engine. Deadline, requirement, gap, count and next-step questions never reach the model.
- **Document review judge (`OVERSEAS_DOC_JUDGE=on` only)**: the scrubbed draft excerpt inside `<document>` (delimiter tags removed) and the rubric and document label as escaped JSON.
- **CV analysis**: the compressed CV text with contact identifiers scrubbed for evidence-grounded extraction. A scanned CV goes to Gemini vision only after the explicit opt-in on `/start`, unredacted (the opt-in text says so).
