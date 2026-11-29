# CV Analysis & Dynamic Follow-Up Question Flow

This document describes the end-to-end architecture of Overseas' CV intake, local-first extraction cascade, contact-identifier redaction, dual-layer profile parsing, and closed-loop follow-up question engine (`/start` → `/api/cv-analyze` → `/office`).

---

## End-to-End Architecture

![CV Analysis & Dynamic Follow-Up Flowchart](./diagrams/cv-analyze-flow.svg)

<details>
<summary>Mermaid source</summary>

```mermaid
flowchart TD
    A["/start UI: Upload CV or Answer Manually"] --> B["POST /api/cv-analyze (round 1..3)"]
    B --> C["1. Security & Consent Gate (CSRF, Session, Rate Limit, 12 MB cap)"]
    C --> D["2. Local-First Text Extraction Cascade (0 LLM tokens)"]
    D --> D1["Plain text / RTF -> direct decode"]
    D --> D2["PDF / DOCX / PPTX -> Tier 1: MarkItDown CLI"]
    D2 --> D3["Fallback -> Tier 2: JS ZIP XML / PDF FlateDecode"]
    D --> D4["Images or scanned PDF (<30 readable words) -> Tier 3: Gemini 2.5 Vision OCR"]
    D1 --> E["3. UU PDP Contact-Identifier Scrubbing & Token Compression (<= 3,000 chars)"]
    D3 --> E
    D4 --> E
    E --> F["4. Dual-Layer Profile Extraction (Regex + User Answers + Gemini JSON)"]
    F --> G["5. Closed-Loop Gap Calculator (Inspector runCheck on top 5 schemes)"]
    G --> H{"status === 'ready' or round >= 3?"}
    H -- "No (needs_more_info)" --> I["Render detected chips + max 4 tailored questions"]
    I --> J["User answers & clicks Continue (round + 1)"]
    J --> B
    H -- "Yes (ready)" --> K["Hydrate Dossier & saveActiveRunSession()"]
    K --> L["Navigate to /office (3D Agent Office)"]
```

</details>

---

## Stage 1: Intake UI (`/start`)

**Source:** `frontend/app/start/page.tsx`

- **Three UI states:** `"upload"` → `"analyzing"` (Koi loading spinner + file preview) → `"followup"` (detected profile chips + dynamic question form).
- **Explicit consent gate:** `consent: true` is required before uploading or invoking `/api/cv-analyze`. Unchecking consent disables file selection and causes the API to reject requests with HTTP `400 CONSENT_REQUIRED`.
- **Two entry paths:**
  1. **Upload CV** (`.pdf`, `.docx`, `.png`, `.jpg`, `.webp`, `.txt`, `.md`, `.rtf`):
     - Plain-text files (`.txt`, `.md`, `.csv`, `.json`, `.rtf`) are read in the browser and sent as `rawText`.
     - Binary files (`.pdf`, `.docx`, images) are converted via `FileReader.readAsDataURL()` and sent as `fileBase64` so the server executes full binary extraction or Vision OCR.
  2. **Manual entry** (`Or answer manually`): skips upload and opens Round 1 with the 3 default intake questions (`destination`, `degreeAndYear`, `gpa`).

---

## Stage 2: Security Gate & Local-First Extraction Cascade

**Sources:** `frontend/app/api/cv-analyze/route.ts`, `backend/src/agents/cv-local-extractor.ts`

### Security & Resource Controls
Before processing any document, `POST /api/cv-analyze` enforces:
1. Same-origin CSRF check (`verifySameOrigin`)
2. Authenticated scholar session (`requireUserSession`)
3. Per-client rate limiting (`enforceRateLimit`: 30 requests / 60 seconds)
4. Payload cap (`MAX_BODY_BYTES = 12_000_000` bytes / 12 MB)
5. Consent check (`body.consent === true`)

### 3-Tier Local-First Document Extraction (`extractDocumentLocally`)
To minimize LLM latency and token usage, extraction runs locally first and escalates to Vision OCR only when necessary:

| Tier | Input Type | Method | Escalation Condition |
| :--- | :--- | :--- | :--- |
| **Direct** | `.txt`, `.md`, `.csv`, `.json`, `.rtf` | Direct UTF-8 / RTF strip in Node (`local-text`, `local-rtf`) | Empty or `< 5` words |
| **Tier 1** | `.pdf`, `.docx`, `.pptx` | Microsoft `markitdown` CLI (`local-markitdown`, 0 LLM tokens) | `< 25` words or fails `isReadableExtractedText()` |
| **Tier 2** | `.docx` | Native `node:zlib` ZIP parser reading `word/document.xml` + headers/footers (`local-docx-xml`) | `< 30` words |
| **Tier 2** | `.pdf` | Native PDF text + `/FlateDecode` stream extraction (`local-pdf-text`, `local-pdf-flate`) | `< 30` words or fails `isReadableExtractedText()` |
| **Tier 3** | Images (`.png`, `.jpg`, `.webp`, `.gif`) or scanned/garbled PDFs | **Gemini 2.5 Flash Vision OCR** (`gemini-vision-ocr`, `inlineData` base64) | Runs only when `needsVisionOcr === true` and Gemini API is enabled |

> **Readability Guard (`isReadableExtractedText`):** Rejects CID/ToUnicode font-shifted PDF gibberish (checks minimum 15 tokens, `<= 35%` single-character tokens, `>= 25%` real vowel-bearing words, average token length `>= 2.6`) so unreadable PDFs cleanly escalate to Vision OCR instead of silently producing corrupt text.

---

## Stage 3: UU PDP Contact-Identifier Scrubbing & Token Compression

**Source:** `backend/src/agents/cv-local-extractor.ts` (`scrubPii`, `compressCvForLlm`)

Before any text is sent to a text LLM, Overseas runs deterministic contact-identifier redaction and compression (capped at `3,000` characters):

- **Redacted contact-identifier categories:**
  - Email addresses → `[REDACTED_EMAIL]`
  - 16-digit Indonesian NIK / national IDs → `[REDACTED_ID]`
  - Phone numbers (`+62`, `08`, international formats) → `[REDACTED_PHONE]`
  - Indonesian NPWP (`XX.XXX.XXX.X-XXX.XXX`) → `[REDACTED_NPWP]`
  - Labeled passport numbers → `[REDACTED_PASSPORT]`
  - Personal social/profile URLs (LinkedIn, GitHub, Instagram, X/Twitter) → `[REDACTED_URL]`
  - Indonesian street addresses (`Jl.` / `Jalan ... RT/RW`) → `[REDACTED_ADDRESS]`
- **Signal-ranked compression:** Removes decorative rules, page-number footers, and duplicate lines; boosts lines containing high-signal academic/career cues (GPA/IPK, university, degree, IELTS/TOEFL, awards, experience, dates); trims to `3,000` characters while restoring original document line order.

---

## Stage 4: Dual-Layer Profile Extraction

**Source:** `frontend/app/api/cv-analyze/route.ts`

Fields are extracted in strict precedence order (**User follow-up answers > Deterministic local parsers > Gemini 2.5 Flash structured JSON**):

1. **Deterministic local extraction (0 tokens):**
   - `gpa` (4.00 scale from `GPA` / `IPK` / `CGPA` patterns)
   - `englishScore` (`IELTS`, `TOEFL iBT`, `TOEFL ITP`, `PTE Academic`, `Duolingo`, `JLPT`)
   - `fieldTag` (`stem` / `social` / `arts`)
   - `citizenship` & `residenceCountry` (Indonesian university/city/WNI cues → `"ID"`)
   - `university`, `major`, `degreeLevel` (`S1` / `S2` / `S3`), `degreeCompletedOn`
   - `birthDate` (matched only near explicit DOB/TTL labels when scanning full CV text)
   - `workYears`, `hasUnconditionalLoA`, `studyLocation`, and up to 4 non-PII `highlights`
   - `destination`, `degree`, `startYear` (only when explicitly stated in a study objective line)
2. **User follow-up answer merge:**
   - Explicit answers from `userAnswers` take highest priority.
   - Cross-field scanning parses multi-part answers automatically (e.g., entering `"UK Master 2027"` populates `destination`, `degree`, and `startYear` together).
3. **Gemini 2.5 Flash structured extraction:**
   - Receives only the PII-scrubbed, compressed CV text + current state.
   - Populates **only** fields that are still `null` (never overwrites deterministic or user-provided values).

---

## Stage 5: Closed-Loop Dynamic Question Generator

**Source:** `backend/src/agents/agent-skills.ts` (`computeAgentRequiredGaps`)

Instead of showing a static form, `/api/cv-analyze` executes a closed loop with the **real deterministic Inspector rules engine**:

1. Constructs a candidate `Dossier` from all facts extracted so far.
2. Filters matching schemes (`filterSchemesByAnswers`) and runs `runCheck(scheme.id, candidateDossier)` on the **top 5 matching schemes**.
3. Collects every rule verdict with `status === "unknown"` along with its exact `inputsNeeded` fields.
4. Emits **only** missing questions required to resolve those unknown rules, capped at **4 questions per round** (`MAX_QUESTIONS_PER_ROUND = 4`), localized to `en` or `id`, and tailored with the matched scheme names.

### Question Priority Order (15 Supported Question IDs)

| Priority | Question ID | Category | Trigger Condition |
| :---: | :--- | :--- | :--- |
| 1 | `destination` | Core intake | `profile.destination` is missing |
| 2 | `degreeAndYear` | Core intake | `profile.degree` or `profile.startYear` is missing |
| 3 | `gpa` | Core intake | `profile.gpa` is missing |
| 4 | `englishScore` | Core intake | `profile.englishScore` is missing |
| 5 | `citizenship` | Core intake | `profile.citizenship` is missing |
| 6 | `degreeLevel` | Rule-triggered | Destination set, `profile.degreeLevel` is empty (the CV gave no degree cue, never defaulted to S1) + a matching scheme has a `degree.level` rule. Answer parsed from S1/S2/S3, Bachelor, Master, PhD, Sarjana, Magister, Doktor |
| 6a | `lowestBand` | Rule-triggered | The student named an IELTS score and a matching scheme has a lowest-band rule that is unknown (`tests.lowestBand`). Never copied from the overall score. "Not sure" is stored as unknown (`null`) and not asked again |
| 6b | `testDate` | Rule-triggered | A test is named and a matching test-validity rule is unknown for `tests.takenOn`. ISO date, `15 March 2025` or `March 2025` (month and year are read as the 1st of that month, the cautious end). Never defaulted |
| 6c | `testIssuedDate` | Rule-triggered | Same, for `tests.issuedOn` (fixed issue-date floors such as MEXT). Never defaulted |
| 7 | `birthDate` | Rule-triggered | Destination set + matching scheme has unknown `age` / `birthDate` rule (e.g., LPDP, MEXT) |
| 8 | `scholarshipCriterion` | Rule-triggered | LPDP relevant + unknown `plan.criterion` rule (Umum / PNS / Dosen / Afirmasi) |
| 9 | `studyLocation` | Rule-triggered | Destination is `ID` or `ANY` + unknown `plan.studyLocation` rule |
| 10 | `workYears` | Rule-triggered | Destination set + unknown `experience` / `work` rule (e.g., Chevening, DAAD, AAS) |
| 11 | `graduationYear` | Rule-triggered | Destination set + unknown `degree.completedOn` / `firstCompletedOn` rule |
| 12 | `hasLoA` | Rule-triggered | Destination set + unknown `flags.hasUnconditionalLoA` rule |

Any question whose corresponding field is already populated is filtered out by `isQuestionAlreadyAnswered()`.

---

## Stage 6: Multi-Round Loop, Safety Exit & Handoff to `/office`

**Sources:** `frontend/app/api/cv-analyze/route.ts`, `frontend/app/start/page.tsx`

### Loop & Exit Rules
- While `status === "needs_more_info"`, `/start` displays:
  - A concise summary line + detected profile chips (`university`, `major`, `gpa`, `englishScore`, `citizenship`, `workYears`, `destination`, `degree`, `startYear`, `birthDate`, `LoA`).
  - Up to 4 dynamic text inputs (all shown inputs must be filled to click **Continue**).
- Submitting increments `round` (`round + 1`) and posts the accumulated profile + `userAnswers` back to `/api/cv-analyze`.
- **Ready condition (`status === "ready"`):**
  - `remainingQuestions.length === 0` and core fields (`destination`, `degree`, `startYear`, `gpa`) are present; **OR**
  - **Round ≥ 3 safety exit:** Prevents infinite question loops by stopping further prompts at round 3. Only routing defaults (`destination: "ANY"`, `degree: "Master"`, `startYear: 2027`) are filled if absent; missing credentials such as GPA or English scores are **never fabricated** and remain honestly `unknown` in the rules engine.

### Dossier Hydration & Storage Boundaries (`startRunAndNavigate`)
Once ready, `/start`:
1. Hydrates a complete `Dossier` (citizenship, residence, `birthDate`, `plan.level`, `plan.studyLocation`, `plan.criterion`, `plan.track`, `degree` + `gpa`, parsed language `tests`, synthetic `work` period from `workYears`, and boolean `flags` such as `noEnglishTestYet`, `noPostGradWorkExperience`, `hasUnconditionalLoA`).
2. Stores the extracted profile in `sessionStorage` (`overseas.extracted_profile`) and saves the active run session via `saveActiveRunSession()`.
3. Keeps raw CV text strictly in browser memory (`setInMemoryCv` — never written to `localStorage`).
4. Navigates to `/office` to launch the 7-agent scholarship workflow.

---

## `/api/cv-analyze` Contract Summary

### Request (`POST /api/cv-analyze`)
```json
{
  "consent": true,
  "lang": "en",
  "fileName": "applicant-cv.pdf",
  "mimeType": "application/pdf",
  "fileBase64": "data:application/pdf;base64,...",
  "rawText": "optional plain text or prior extracted text",
  "extractedSoFar": {},
  "userAnswers": { "destination": "UK", "degreeAndYear": "Master 2027" },
  "round": 1
}
```

### Response (`200 OK`, `Cache-Control: no-store`)
```json
{
  "ok": true,
  "status": "needs_more_info | ready",
  "round": 1,
  "lang": "en",
  "mode": "live | simulated",
  "provider": "gemini-2.5-flash | local-deterministic",
  "ocrSummary": "Found in your CV: ...",
  "wordCount": 312,
  "extractedText": "...",
  "extractedProfile": { "...": "..." },
  "questions": [
    { "id": "destination", "question": "...", "label": "...", "placeholder": "..." }
  ],
  "agentGaps": {
    "missingFields": ["destination"],
    "matchedSchemeNames": ["LPDP SHARE", "Chevening"],
    "matchedSchemeCount": 6,
    "inspectorUnknownRulesCount": 4
  },
  "tokenSavings": {
    "extractionMethod": "local-markitdown",
    "originalChars": 4200,
    "compressedChars": 2450,
    "savedPercent": 42,
    "scrubbedPiiCount": 3
  }
}
```
