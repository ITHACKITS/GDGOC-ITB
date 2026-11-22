# Overseas research base (verified facts for the spec)

Author: scholarship-researcher (R). Access date for every row: **2026-11-20** unless another date is given. All statuses are "as of 2026-11-20".
Replaces the missing `OVERSEAS_RESEARCH.md` cited in `overseas_enterprise_spec.md` line 6.

## How to read this file

**Confidence**
- `high` = text read on the official provider page (raw HTML/PDF text or a rendered official page).
- `medium` = official page read only through a fetch-tool summary, OR a primary page that conflicts with another primary page, OR a mirror of an official PDF.
- `low` = secondary source only (news, university blog, aggregator).
- `unverified` = could not be reached or not found. Never use as a rule.

**"Read" column (how I read it)**
- `raw` = I downloaded the page/PDF and grepped the text myself.
- `rendered` = I read the page text in a browser snapshot.
- `summary` = WebFetch returned an LLM summary of the page (numbers can be mis-mapped).
- `snippet` = only a web-search result excerpt.
- `mirror` = the file came from a non-provider host.

**Rule-type names** are the spec section 5.3 names: `number_min`, `age_max_on_date`, `born_on_or_after`, `date_valid_on`, `years_since`, `hours_calculator`, `must_not`, `enum_in`, `document_required`, `commitment`, `waiver_if`, `manual_check`, `test_requirement`.

**Re-check before 2026-12-16 (Final Day):** LPDP Tahap 2 results (2026-11-30), TaiwanICDF opening (reported 2026-12-01, unverified), any LPDP 2027 Tahap 1 announcement.

---

## 1. Tier A schemes, rule by rule

### 1.1 LPDP (Indonesia, Kemenkeu) - 2026 structure

**Structure correction.** LPDP 2026 is not "regular / affirmation / targeted". Programmes (the scheme unit): STEM Industri Strategis, SHARE, Kemitraan / Double Degree / Joint Degree, Kerjasama Khusus, Non-Degree. Inside each programme the applicant picks a **criterion** (kriteria): Umum, Umum-dosen tetap, CPNS/PNS, PNS fungsional, TNI/POLRI, Afirmasi (Putra Putri Papua, Daerah Afirmasi, Prasejahtera, Penyandang Disabilitas), plus a funding option (Penuh / Parsial). Model: `scheme = programme`, `track = criterion` (a rule parameter, not a separate scheme). No "targeted" label appears on the official pages.

Sources
| # | URL | Read | Conf. |
|---|---|---|---|
| L1 | https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-share/beasiswa-share/ (SHARE, Tahap 2 2026) | raw (grepped age, GPA, tests, anchor date, LoA waiver) + summary for the rest | high (age, GPA, tests, anchor, waiver); medium (afirmasi sub-rules) |
| L2 | https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-stem-industri-strategis/industri-strategis/ (page title says "Tahap 1" but lists the Tahap 2 dates; stale title) | summary | medium |
| L3 | https://lpdp.kemenkeu.go.id/beasiswa/pendaftaran-beasiswa/ (schedule) | summary | medium |
| L4 | https://lpdp.kemenkeu.go.id/beasiswa/kebijakan-umum/ (lists "Buku Panduan Beasiswa LPDP Tahun 2026"; PDF link not exposed in HTML) | raw (page), summary | medium |
| L5 | https://lpdp-belakang.kemenkeu.go.id/storage/programs/files/gFsullYNXUdvWMhYEFxPW6fP1AAXbO2xQo2raD8K.pdf (Universitas Unggulan booklet, published 2026-06-30) | raw PDF | high (LoA rules only) |

**Main booklet gap.** The page lists "Buku Panduan Beasiswa LPDP Tahun 2026" but I could not obtain that PDF. The programme pages L1/L2 carry the same rules in HTML. `[VERIFY]` booklet text before Final Day if possible.

Rules (SHARE and STEM pages agree on every value below except where noted)
| Area | Rule | Values | Rule type | Conf. |
|---|---|---|---|---|
| Eligibility | Citizenship | WNI (Indonesian citizen) | `enum_in` | high |
| Eligibility | Age on **31 Dec of registration year** (2026-12-31) | Umum 35 (S2) / 40 (S3); Umum dosen tetap (NIDN/NUPTK) 42 / 47; CPNS/PNS 37 / 42; PNS fungsional (peneliti, perekayasa, medis, paramedis, pendidik) 42 / 47; TNI/POLRI 40 / 45; Afirmasi Papua 47 / 50; Afirmasi Daerah Afirmasi 47 / 50; Afirmasi Prasejahtera 42 (all levels); Afirmasi Disabilitas 42 / 47; Parsial = Umum limits (dosen 42/47). STEM adds Entrepreneurship track 35 / 40. SHARE page raw-confirms Umum 35 only; full table is summary-level | `age_max_on_date` (param: criterion, level) | high (Umum 35), medium (rest) |
| Academic | Prior degree | S2 applicant needs D4/S1; S3 applicant needs S2 / specialist; S2 holder cannot apply for S2; S3 holder cannot apply for S3; direct S1 to S3 needs Unconditional LoA | `must_not` + `enum_in` | medium |
| Academic | IPK (scale 4.00) | Umum S2 3.00, S3 3.25; CPNS/PNS/TNI/POLRI same (TNI/POLRI S3 3.00); Afirmasi Papua none; Daerah Afirmasi 2.50 / 3.00; Prasejahtera 3.00; Disabilitas 2.50 / 3.00; Parsial 3.00 / 3.25; STEM Entrepreneurship 2.50 (S1) / 3.25 (S2). Raw-confirmed: Umum S2 3.00, S3 3.25 "or equivalent" | `number_min` | high (Umum), medium (rest) |
| Tests | Accepted | TOEFL ITP/iBT (ETS), PTE Academic, IELTS, TOEP, Duolingo (and approved internal university tests, domestic only) | `test_requirement` | high |
| Tests | Minimums, Umum | Domestic S2: ITP 500 / iBT 61 / PTE 50 / IELTS 6.0 / Duolingo 105 / TOEP 500. Overseas S2: iBT 80 / PTE 58 / IELTS 6.5 / Duolingo 120. Domestic S3: ITP 530 / iBT 70 / PTE 50 / IELTS 6.0 / Duolingo 110 / TOEP 530. Overseas S3: iBT 94 / PTE 65 / IELTS 7.0 / Duolingo 130 (raw-confirmed for Umum). CPNS/PNS/TNI/POLRI overseas S3 shown as iBT 80 / PTE 58 / IELTS 6.5 / Duolingo 120 on both pages: the pages are internally inconsistent here; the page itself flags it `[VERIFY]`. Afirmasi (Daerah, Prasejahtera, Disabilitas) overseas: ITP 500 / iBT 61 / PTE 50 / IELTS 6.0 / Duolingo 95 / TOEP 500. Hearing-impaired: ITP avg 50 / IELTS avg 6.0 excluding listening | `test_requirement` | high (Umum), medium (others) |
| Tests | **Validity anchor** | Certificate must be no older than **2 years, counted up to the objection-results date of the running cycle = 2026-09-22** (Tahap 2 2026). So earliest acceptable test date is 2024-09-22. Anchor changes every cycle; store it in the cycle record. (The original spec's 2026-04-10 anchor for Tahap I is **not verified**) | `date_valid_on` (anchor = cycle.objectionResultsDate, window 2 years) | high (raw) |
| Tests | Waiver | An Unconditional LoA (per LPDP rules) removes the certificate duty for **any** applicant, domestic or overseas. Afirmasi Daerah/Prasejahtera/Disabilitas studying domestically: no test. Afirmasi Papua: no test | `waiver_if` | high (LoA waiver, raw); medium (afirmasi) |
| Experience | Work experience | No minimum on the SHARE or STEM pages. Only criterion-specific status (active CPNS/PNS/TNI/POLRI, no disciplinary sanction) | n/a | high |
| Documents | Core | KTP, ijazah or SKL (original/legalised), official transcript, foreign-degree holders: equivalence + IPK conversion from Kemendiktisaintek or Kemenag (a screenshot of the submitted request is accepted if not pending/rejected), English certificate (unless exempt), commitment/post-study essay 1,500-2,000 words (SHARE), research proposal 1,500-2,500 words (S3), LoA if any. Recommendation letters **optional** (issued no more than 1 year before, same month as registration). CPNS/PNS/TNI/POLRI: usulan letter from eselon II (HR) official | `document_required` | medium |
| Documents | LoA rules | Unconditional LoA must show full name, level, programme, start date; conditions on sponsor funding, physical diploma/transcript, deposits due after final announcement are not acceptable; mismatched start date needs a deferral letter | `document_required` + `manual_check` | high (L5 raw) |
| Commitment | Return and serve | Recipients must return to Indonesia and serve after graduation "per LPDP rules". **The official pages give no duration.** News reports say 2N+1 for older contracts and 2N from 2026 `[VERIFY]` (secondary only). Do not encode a number | `commitment` (no numeric param) | high (existence), unverified (duration) |
| Must-not | Class types | Not allowed: executive, special, employee, distance classes; classes outside the parent institution; international classes for domestic study; classes across more than one country | `must_not` | medium |
| Must-not | Funding | Partial scheme: self-funded part must not come from APBN/APBD (SPTJM statement) | `must_not` | medium |
| Must-not | Fraud | False documents: termination, repayment, ban on later LPDP programmes | n/a (info) | medium |
| Selection | Stages | 1 Administrasi, 2 Seleksi Bakat Skolastik (SBS; compulsory simulation), 3 Substansi. Unconditional-LoA holders (STEM/SHARE) and Afirmasi Disabilitas skip SBS | stage list | high |
| Destination | Choice | No LoA: up to 3 programmes from the LPDP list; with LoA: exactly 1. Domestic outside list: BAN-PT A/Unggul and QS top 1,200 | `manual_check` | medium |

Cycle record (Tahap 2 2026). Timezone not stated on pages (assume WIB, `[VERIFY]`).
| Event | Date |
|---|---|
| Registration | 2026-06-30 to 2026-07-31 |
| Administrative selection | 2026-08-03 to 2026-08-27; results 2026-08-28 |
| Objection (sanggah) | 2026-08-29 to 2026-09-01; results **2026-09-22** |
| SBS simulation / test / results | 2026-09-27..28 / 2026-09-29..10-04 / 2026-10-09 |
| Substantive selection | 2026-10-14 to 2026-11-20 |
| Final results | **2026-11-30** |
| Earliest study start | 2027-01 |

**Status on 2026-11-20:** Tahap 2 registration **closed** (2026-07-31); selection running; results 2026-11-30. The registration page still showed a "Dibuka" (open) label in a fetch summary while its own schedule says registration ended 2026-07-31: treat the label as stale. **Tahap 1 2027 not announced** on the official site (a secondary source dated 2026-11-07 says no 2027 date set; Tahap 1 2026 ran 2026-01-22 to 2026-02-23, secondary). Stamp state = `expected` / `unconfirmed`, no invented dates. Secondary reports also show LPDP moved result dates during 2026 (for example final-announcement dates reported as 2026-10-23 vs the official 2026-11-30), a reason to flag volatility.

### 1.2 Chevening (UK FCDO) - cycle labelled "2027/28" on the Indonesia page

| # | URL | Read | Conf. |
|---|---|---|---|
| C1 | https://www.chevening.org/scholarships/who-can-apply/eligibility/ | summary | medium-high |
| C2 | https://www.chevening.org/scholarships/who-can-apply/work-experience/ | summary | medium-high |
| C3 | https://www.chevening.org/scholarship/indonesia/ | summary: "2027-2028 applications are now closed" | high (status) |
| C4 | https://www.chevening.org/scholarships/application-timeline/ | summary; labels the same cycle "2026-27" (applications 2026, study 2027) | medium |
| C5 | https://www.chevening.org/resource-hub/guidance/references/ | summary | medium |
| C6 | https://www.chevening.org/are-you-ready | summary | medium |
| C7 | https://www.chevening.org/faqs/work-experience-relevance/ | summary | medium |

Naming conflict: C3 calls the cycle 2027-2028, C4 calls it 2026-27. Use "2027/28 (applications 2026, study from Sep/Oct 2027)" and cite both.

| Area | Rule | Values | Rule type | Conf. |
|---|---|---|---|---|
| Eligibility | Citizenship | Citizen of a Chevening-eligible country (Indonesia is). ODA rule: must reside in an ODA-eligible country | `enum_in` | high |
| Eligibility | Return | Return to home country for **at least 2 years** after the award | `commitment` (min 2 years) | high |
| Academic | Degree | Undergraduate degree that qualifies for a UK master's; finished **at least 2 years before the application deadline** (current cycle: finished by Oct 2024); may apply before the certificate, must hold it by interview | `years_since` (anchor = deadline) | high |
| Experience | Hours | At least **2,800 hours** (about 2 years full time at 35 h/week) acquired **after completing the undergraduate degree**, over a minimum of 2 years; counts: full-time, part-time, voluntary, paid/unpaid internships; up to 15 employment periods; hours = weeks x hours per week | `hours_calculator` (min 2,800 h, min span 24 months, max 15 periods, include types) | high-medium |
| Experience | **Source conflict** | C1/C2/C7 say experience must come after completing the degree (C7: before/during does not count). A search-result summary of a Chevening news article claims before/during/after all count and mandatory course work is excluded; I could not open that article (404 on fetch). Make the **inclusion window a parameter** `[VERIFY]` and default to the official eligibility page (after degree) | `hours_calculator.includeWindow` | medium |
| Must-not | Ineligible if | British/dual British citizen (exceptions: BOT citizens, BN(O) from Hong Kong); refugee in a non-eligible country; resident in the UK; employee, relative, or recent ex-employee (within 2 years of application opening) of a UK government department, British Council, partner UK university; prior UK-government-funded scholarship (former Chevening: 5 years after fellowship) | `must_not` | high |
| Documents | Courses | Three different eligible UK courses; at least one **unconditional offer by the offer deadline** (cycle shown: 2027-07-08 17:00 BST) | `document_required` | high |
| Documents | References | **2 referees** (two professional, two academic, or one each); not friends/relatives; letters in English or with notarised translation; uploaded at least 7 working days before interview | `document_required` (count = 2) | medium |
| Tests | English | Chevening itself sets no English test (university-specific). From search excerpt only | `manual_check` | low-medium |
| Selection | Stages | Eligibility sift (Oct 2026) -> reading committee (mid-Oct 2026 to Jan 2027) -> shortlist (mid-Feb 2027) -> interviews (Mar-Apr 2027) -> results from mid-Jun 2027 -> offers by 2027-07-08 | stage list | medium |

Deadline: **2026-10-06 11:00 UTC** reported by a search result of the Indonesia page; the fetched Indonesia page showed no date, and C4 says "October 2026, 11:00 UTC" without a day. Mark `medium`. **Status: closed.** Next cycle: C4 pattern suggests applications open about August 2027 (inference, `unconfirmed`).

Chevening self-check (competitor note): C6 is a mixed quiz. Some items check eligibility (citizenship, 2,800 h, degree before Oct 2024, UK-government employment) with Yes/No/Not sure, the rest are self-reflection (motivation, career plan, leadership examples). The page states no score or pass/fail output. A separate, real eligibility checker sits inside the application portal (search excerpt: pass/fail shown immediately, two retries).

### 1.3 Fulbright Master's (AMINEF) - OPEN

| # | URL | Read | Conf. |
|---|---|---|---|
| F1 | https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/ | summary | medium-high |
| F2 | https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/ (page updated 2026-03-12; says only "February 15", no year) | summary | medium |

| Area | Rule | Values | Rule type | Conf. |
|---|---|---|---|---|
| Deadline | Closes | **2027-02-15 23:59 WIB (GMT+7)**, 2027 application cycle (study starts fall of the following year; the page does not state the year). Referees may submit up to 2 weeks after the deadline. **Status: open** | cycle | medium-high |
| Eligibility | Citizenship | Indonesian citizen; not a US citizen; has not applied for US permanent residency. The page also lists "non-U.S. citizens living in the United States" as ineligible and contains a garbled sentence about US permanent residents `[VERIFY with AMINEF]` | `enum_in` + `must_not` | medium |
| Eligibility | Residence | Must **not** be studying, residing, or working outside Indonesia | `must_not` | medium |
| Academic | Degree + GPA | S1 degree; GPA at least **3.0 / 4.0** | `number_min` | high-medium |
| Tests | English | TOEFL ITP 550, TOEFL iBT 80, IELTS 6.5, Duolingo 125; "minimums vary by field" (field table not read); a second iBT figure "4.0 (1.0-6.0)" appears without explanation (probably the new 1-6 scale: store two scales per test). Certificate dated **less than 2 years before submission** (anchor = submission date, not deadline). After selection: official TOEFL iBT, GRE (all but law and business), GMAT (business, finance, accounting) | `test_requirement` + `date_valid_on` (anchor = submission) | medium |
| Experience | Work | No minimum years; leadership and community service expected; preference for no recent substantial US experience / no prior Fulbright | `manual_check` | medium |
| Documents | Letters | **3 reference letters** (employer or lecturer) | `document_required` (count 3) | medium |
| Documents | Other | Form, 1-page study objective, 1-page personal statement, academic writing sample, legalised transcript and diploma with English translation, ID (KTP/passport), CV | `document_required` | medium |
| Must-not | Disqualifiers | In an academic/training/research programme in the US now; US-government exchange within the last 3 years; criminal record (minor traffic excepted); local employee of US missions (and 1 year after); employee/close family/dependent of AMINEF, US Embassy, State Dept; pursuing another degree or holding another scholarship at application | `must_not` (x6) | medium |
| Commitment | Return | "Firm commitment to return to Indonesia"; no duration on the page | `commitment` | medium |
| Selection | Stages | Submission -> internal screening (Mar-May) -> interviews (Jun-Jul) -> shortlist (Jul-Aug) -> placement, TOEFL, GRE/GMAT, orientation (Aug to following Jun) | stage list | medium |
| Funding | Grant | Up to USD 52,000 per year; 1-2 years; most fields except clinical medicine with direct patient care | info | medium |

### 1.4 Australia Awards Scholarships Indonesia (AAI), PhD and Masters - 2028 intake

| # | URL | Read | Conf. |
|---|---|---|---|
| A1 | https://www.australiaawardsindonesia.org/content/158/12/general-requirements?sub=true | **raw** (GPA and test tables, citizenship, degree prerequisites). **Still shows 2027-intake values** (valid on 1 Jan 2027; test date "no later than 1 Jan 2025") | high for the table structure; stale for dates |
| A2 | https://www.australiaawardsindonesia.org/content/34/12/supporting-documents?sub=true | summary: valid on **1 Jan 2028**; test date "no later than 1 Jan 2026" | medium |
| A3 | https://www.australiaawardsindonesia.org/content/31/12/important-dates?sub=true | summary: study starting 2028; opens **2027-02-01**, closes **2027-04-28 11:00 WIB** | medium |
| A4 | https://www.australiaawardsindonesia.org/content/35/12/how-to-apply?sub=true | summary: "2028 Intake" form; deadline 28 April 2027 11.00 WIB | medium |
| A5 | https://www.australiaawardsindonesia.org/content/32/12/targeting-of-awards?sub=true | summary | medium |
| A6 | https://www.australiaawardsindonesia.org/content/38/12/application-faqs?sub=true | summary | medium |

**Do not mix up:** `.../content/1000279/12/general-requirements` is the **LPDP-Australia Awards** page (GPA 3.0, IELTS 6.5 no band below 6.0, age at most 42 on 31 Dec of application year). It is a separate scheme; do not apply its age rule to AAS. Raw-verified heading text.

| Area | Rule | Values | Rule type | Conf. |
|---|---|---|---|---|
| Eligibility | Citizenship/residence | Indonesian citizen, residing in and applying from Indonesia; able to meet DFAT student-visa requirements | `enum_in` | high |
| Eligibility | Track | Government of Indonesia (PNS only, not state-owned enterprises), Equity Target Groups (disability; women from disadvantaged backgrounds; equity provinces NTT, NTB, Maluku, Maluku Utara, Papua group, Sulawesi Barat, Kalimantan Barat, Gorontalo, Sulawesi Tengah, Lampung), Non-Targeted | `enum_in` (track param) | medium |
| Academic | GPA (4.0) | Masters: GoI 2.9, ETG 2.75, Non-Targeted 2.9. PhD: GoI 3.0, ETG 2.75, Non-Targeted 3.0. Overseas degree: no GPA needed, transcript and award suffice (A6) | `number_min` | high (A1 raw; **2027-intake page, confirm for 2028**) |
| Tests | Accepted | IELTS, TOEFL ITP, TOEFL iBT, PTE Academic. TOEFL prediction and other tests rejected | `test_requirement` | high |
| Tests | Minimums | Masters GoI and Non-Targeted: IELTS 6.0 / ITP 552 / iBT 80 / PTE 56. Masters ETG: IELTS 4.5 / ITP 425 / iBT 33 / PTE 32. PhD GoI and ETG: IELTS 6.0 / ITP 552 / iBT 80 / PTE 56. PhD Non-Targeted: IELTS 6.5 / ITP 570 / iBT 88 / PTE 61 | `test_requirement` | high (A1 raw) |
| Tests | Validity | **2028 intake: result valid on 2028-01-01**; two-year validity means the earliest test date is 2026-01-01. The provider writes "no later than 1 January 2026" (2028 text) and "no later than 1 January 2025" (2027 text): this wording is backwards for a validity floor; treat as a provider wording error and model `date_valid_on(anchor = 2028-01-01, window = 2 years)`. A6 FAQ: results within 2 years of the round | `date_valid_on` | medium (A2); wording issue |
| Must-not | Rules | Not married or engaged to a person eligible for Australian/NZ citizenship or PR; not applying for a visa to live in Australia; no long-term Australia Awards scholarship in the previous four years; not current-serving military | `must_not` (x4) | high-medium |
| Academic | Degree | Masters needs an undergraduate degree; PhD needs a Masters (a specialisation/professional certificate does not count); must not hold an equal or lower qualification in the same level; priority fields of study only; PhD limited to staff of universities, research institutes, key policymakers and targeted agencies | `must_not` + `enum_in` | high |
| Documents | Referees | Masters by Research: 2 academic reports; Masters by Coursework: 1 academic + at least 1 other; PhD: 2 academic. Also certificates and transcripts (certified), birth certificate, KTP, CV (English), English test, GoI: nominating agency declaration + SK PNS | `document_required` | medium |
| Commitment | Other | Available for full-time English for Academic Purposes in Indonesia (6 weeks to 12 months, Mon-Fri 8-4). Return commitment: **not on the pages read**, `[VERIFY]` in the Scholarships Policy Handbook | `commitment` | unverified |
| Age / work | Limits | **Not stated** on any AAS Indonesia page read. `[VERIFY]` in the Policy Handbook (do not copy the LPDP-AA age 42 rule) | n/a | unverified |
| Waiver | English | AAI site mentions an English Language Training Assistance (ELTA) page and a waiver route in a search excerpt; ELTA content not read | `waiver_if` | unverified |

**Status on 2026-11-20:** 2027 intake closed (2026-04-30 per DFAT FAQ excerpt). 2028 intake **not yet open**; opens 2027-02-01, closes 2027-04-28 11:00 WIB. Stamp = `expected` with published dates (medium).

### 1.5 MEXT Research Students - Embassy recommendation, Indonesia (FY2027 shown; FY2028 unannounced)

| # | URL | Read | Conf. |
|---|---|---|---|
| M1 | https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html (Indonesian-language embassy page; plain fetch is blocked with 403; read in a browser; page title and URL confirmed) | rendered | high |
| M2 | https://www.studyinjapan.go.jp/en/_mt/2026/04/01-2027_Research_Guidelines_E.pdf (FY2027 global guidelines) | raw PDF | high |
| M3 | https://www.studyinjapan.go.jp/en/smap-stopj-applications-research.html | summary | medium |

| Area | Rule | Values | Rule type | Conf. |
|---|---|---|---|---|
| Eligibility | Citizenship | Nationality of a country with diplomatic relations with Japan; not Japanese | `enum_in` | high (M2) |
| Eligibility | Age | Global: born on or after 1992-04-02 (limited exceptions). Indonesia page: max 34 on 2027-04-01 (born on or after 1992-04-02) | `born_on_or_after` (1992-04-02) | high |
| Academic | Degree | Indonesia: D4 / S1 / S2 graduate; field in the same group as the previous degree. Global: 16 years of schooling or a 3-year-plus degree (master's); doctorate details in M2 | `enum_in` + `manual_check` | high |
| Academic | **GPA** | **Final GPA of previous degree at least 3.2** (Indonesia page only; the global guidelines set no GPA floor) | `number_min` (embassy-specific) | high |
| Tests | Minimums | One of: TOEFL iBT 72, IELTS 5.5, TOEIC L&R 785, TOEIC S&W 310, JLPT N2. ETS-issued TOEFL/TOEIC only (no TOEFL-like, no prediction); IELTS only from Cambridge, British Council, IALF, IDP; no Duolingo, NAT-TEST or J-TEST. Certificates **issued on or after July 2024** (embassy); global guideline: issue date no more than two years before application | `test_requirement` + `date_valid_on` (fixed floor 2024-07-01) | high |
| Must-not | Rules | Military personnel or military civilian employees on arrival or during payment; unable to arrive in the window; other non-approved scholarships; dual Japanese nationality not renounced; plan to hold a status other than Student | `must_not` | high (M2) |
| Health | Certificate | Doctor-signed health certificate | `document_required` | high |
| Documents | Indonesia | Application form, research plan (max 2 pages), transcripts, diploma/graduation certificate, recommendation from rector/dean/head of department/lecturer at last university, employer recommendation if employed, language certificate, optional portfolio and supporting documents | `document_required` | high (partial) |
| Commitment | Service | "Tanpa ikatan dinas" (no service bond) per the embassy page | `commitment` (none) | high |
| Selection | Stages | Online registration -> document screening -> written exam (English and Japanese) -> interview (Jakarta) -> MEXT secondary screening -> LoA search with universities -> arrival Apr 2027 or Sep/Oct 2027 | stage list | high |
| Funding | Stipend | About JPY 143,000 per month (research students), 144,000 (master's), 145,000 (doctoral); tuition covered; airfare; may change with the 2027 fiscal budget | cost datum, type `stipend` | high (M1 rendered) |

Cycle record FY2027 (Indonesia): registration 2026-04-01 to 2026-04-22 (documents must arrive 2026-04-22 23:59 WIB); document results 2026-06-08; written exam results 2026-07-03; interviews Jul/Aug 2026; secondary screening results by Mar 2027. **Status on 2026-11-20: closed.** FY2028 call not announced; the pattern (April) is an inference.

### 1.6 DAAD - Development-Related Postgraduate Courses (EPOS) as the "selected programme"

| # | URL | Read | Conf. |
|---|---|---|---|
| D1 | https://utp.ac.pa/sites/default/files/daad_programmbroschuere_epos_2026-27.pdf (DAAD EPOS brochure 2026/27 hosted on a university mirror) | raw PDF, mirror | medium |
| D2 | https://www.daad.de/epos-info (official list; not fetched) | not read | unverified |

| Area | Rule | Values | Rule type | Conf. |
|---|---|---|---|---|
| Eligibility | Nationality | National of a country on the OECD-DAC list (minus a few named exceptions). **Indonesia on that list was not shown in anything I read: `[VERIFY]`** | `enum_in` | medium / unverified for Indonesia |
| Academic | Degree age | Academic degrees **no more than 6 years old** | `years_since` (max 6) | medium |
| Academic | Grades | "Far above average (upper third)" | `manual_check` (class rank) | medium |
| Experience | Work | At least **2 years** related professional experience after the first degree; proof: employment certificates and employer reference letter, ideally guaranteeing re-employment | `years_since` / `hours_calculator` | medium |
| Tests | Language | Per course (English or German). German-taught: B1 certificate no older than 2 years plus a 6-month preparatory course | `test_requirement` + `date_valid_on` | medium |
| Documents | Motivation letter, employer letter | | `document_required` | medium |
| Deadlines | | Set **per university/course** (brochure points to each course site). The "intake every two years - next intake 2026" line applies to one listed course, not to the programme | cycle per course | medium |

Use EPOS to exercise `years_since` (degree age) and `enum_in` (OECD-DAC). Other DAAD routes (in-region SEARCA-DAAD, closed 2026-01-30 per a search excerpt) are Tier C.

### 1.7 Rule-type coverage across Tier A

`number_min` (LPDP, AAS, MEXT-ID, Fulbright), `age_max_on_date` (LPDP), `born_on_or_after` (MEXT), `date_valid_on` (LPDP anchor 2026-09-22, AAS 2028-01-01, Fulbright anchor = submission, MEXT floor 2024-07), `years_since` (Chevening degree, EPOS degree age/work), `hours_calculator` (Chevening), `must_not` (all), `enum_in` (all), `document_required` (Fulbright 3 letters, Chevening 2 referees, AAS referee counts), `commitment` (Chevening min 2 y; LPDP no number; MEXT none), `waiver_if` (LPDP LoA), `test_requirement` (all), `manual_check` (selection, upper-third, field fit). `date_valid_within_window` in spec section 5.3 is the same pattern as LPDP's rule; merge it into `date_valid_on` with `windowYears` if desired.

---

## 2. Proposed prototype catalogue (18 stamps)

Only schemes where I saw an official or government source that includes Indonesians are listed. "Status" = state of the cycle on 2026-11-20.

| # | Scheme | Level | Tier | Verified open to Indonesians (source) | Status 2026-11-20 | Conf. |
|---|---|---|---|---|---|---|
| 1 | LPDP SHARE | S2/S3 | A | L1 | closed; results 2026-11-30; 2027 expected | high |
| 2 | LPDP STEM Industri Strategis | S2/S3 | A | L2 | closed; results 2026-11-30 | medium |
| 3 | Chevening | UK master's | A | C1, C3 | closed (2026-10-06); next ~Aug 2027 unconfirmed | status high; rules medium-high |
| 4 | Fulbright Master's | US master's | A | F1 | **open until 2027-02-15 23:59 WIB** | medium-high |
| 5 | Australia Awards Scholarships (Masters/PhD, 2028 intake) | AU master's/PhD | A | A1-A5 | expected; opens 2027-02-01 | high / medium |
| 6 | MEXT Research Students (Embassy) | JP master's/PhD | A | M1 | closed (FY2027); FY2028 unannounced | high |
| 7 | DAAD EPOS (selected programmes) | DE postgraduate | A (limited fields) | D1 (Indonesia in DAC list `[VERIFY]`) | per course; unknown | medium |
| 8 | LPDP-Australia Awards | AU master's/PhD | B | page content/1000279 raw (GPA 3.0, IELTS 6.5, age 42) | check AAI Important Dates | high (rules), unverified (dates) |
| 9 | Fulbright PhD | US PhD | C | https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/ (Feb 15; summary) | `unconfirmed`: deadlines page says "February 15" with no year `[VERIFY]` | medium |
| 10 | Manaaki New Zealand | NZ master's/PhD | C | https://kemdiktisaintek.go.id/announcement/article/pembukaan-manaaki-new-zealand-scholarship-programme-intake-2027 (dated 2026-03-10: intake 2027, registration to 2026-03-31; summary) | closed; next intake unannounced | medium |
| 11 | Stipendium Hungaricum | HU all levels | C | https://dikti.go.id/api/file/humas-production/announcements/2026/6/files/cc2bbf9d-07e6-4d5e-92ea-ba6bffb6e210/20260629174021Surat_Pengumuman_SH_2026.pdf (2026-06-29 results letter; raw PDF; contains applicant names, route evidence only); 2027/28 call not published (a guide guesses 2027-01-15, snippet) | expected, unconfirmed | medium |
| 12 | Turkiye Burslari | TR all levels | C | https://turkiyeburslari.gov.tr/announcements/turkiye-scholarships-2026-applications-121 ("all countries", 2026 window 2026-01-10 to 2026-02-20; summary) | closed; next unannounced | medium |
| 13 | Erasmus Mundus Joint Masters | EU master's | C | https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters (all-world students; apply per programme; usually Oct-Jan; summary) | many programmes open now | medium |
| 14 | GKS-U (Korea, undergraduate) | KR bachelor's | C | https://id.mofa.go.kr/id-id/brd/m_2707/view.do?seq=761620 (2026-cycle notice dated 2025-10-06; quota 4; deadline 2025-10-17; summary) | last verified cycle = 2026; 2027 cycle status unverified | medium |
| 15 | GKS-G (Korea, graduate) | KR master's/PhD | C | **Indonesia 2027 notice not found**; only older notices | unverified | unverified |
| 16 | TaiwanICDF Higher Education | TW master's/PhD | C | snippet only: https://indbeasiswa.com/beasiswa-taiwan-icdf/ and https://leapscholar.com/blog/?p=81584 list Indonesia; reported window 2026-12-01 to 2027-03-15; official icdf.org.tw not read | unverified | low |
| 17 | Fulbright / Humphrey Fellowship (mid-career) | US non-degree | C | https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/fellowships/hubert-h-humphrey-fellowship-program-mid-career-professionals/ (deadline July 15 on the deadlines page; summary) | listing only | medium |
| 18 | Singapore MOE ASEAN Scholarship | SG pre-university/UG `[VERIFY level]` | C | https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarships/indonesia (snippet: 2026 closed; mailing list for 2027) | closed | low-medium |

Tier A set for deep rules: LPDP (SHARE + STEM as two programme records), Chevening, Fulbright Master's, Australia Awards, MEXT, DAAD EPOS = **6 providers**. Tier B: LPDP-AA. Tier C: the rest. If the abstract's "15-20" must hold, items 15, 16 and 18 can be dropped for 15 and still keep the number inside range.

**Excluded on purpose:** KNB, TIAS, Darmasiswa (bring foreigners to Indonesia); Commonwealth Master's (Indonesia is not a Commonwealth member: general knowledge, the CSC country list was not read to confirm); scholarship aggregator listings.

**Catalogue-wide timing finding.** On 2026-11-20 only Fulbright Master's (and some Erasmus Mundus programmes) are open among the above. The original spec's line 79 is true for Tier A only.

---

## 3. GPA conversion

| Provider | What they say | Source | Conf. |
|---|---|---|---|
| LPDP | Thresholds are stated on the Indonesian 4.00 scale "or equivalent". Foreign-degree holders must submit an official **equivalence and IPK conversion** from Kemendiktisaintek or Kemenag (screenshot of the request accepted) | L1, L2 | high / medium |
| AAS Indonesia | Thresholds on a 4.0 scale; overseas undergraduate: no GPA needed, transcript and award suffice | A1, A6 | high / medium |
| Fulbright | 3.0 on a 4.0 scale; no conversion table seen | F1 | medium |
| MEXT Indonesia | GPA at least 3.2 (embassy rule); global guidelines require transcripts "showing the grade scale applied", no conversion table | M1, M2 | high |
| Chevening | No GPA threshold; degree must qualify for a UK master's | C1 | medium |
| DAAD EPOS | "Upper third" ranking, no scale conversion | D1 | medium |
| **GKS (Korea)** | Publishes its **own equivalence table** for the minimum CGPA: 2.64/4.0, 2.80/4.3, 2.91/4.5, 3.23/5.0, or 80% on a 100-point scale, or top 20% of class (GKS-U 2026 announcement; graduate guidelines not read) | Korean embassy page, summary | medium |

Product implication: store each scheme's threshold on the scale the provider uses; if the student's scale differs and the provider publishes no table, return `unknown`. Never apply a generic WES-style conversion.

---

## 4. Living-cost data: legal sources and ToS

**Principle:** every cost row carries `type` in {stipend, university_estimate, government_minimum}, `scope` in {city, country, national-average}, source URL, asOf date. A national figure must not be drawn as a city cost.

| Destination | Datum | Type / scope | Source | Read | Conf. |
|---|---|---|---|---|---|
| London | GBP 1,529 per month for up to 9 months (maintenance funds for a UK student visa, London) | government_minimum, city (London = City + 32 boroughs) | https://www.gov.uk/student-visa/money (Open Government Licence current.0, stated on the site) | summary | high |
| UK outside London | GBP 1,171 per month up to 9 months | government_minimum, region (not city-specific) | same | summary | high |
| Japan | JPY 105,000 average monthly expenditure; housing 41,000 national, **57,000 Tokyo**; 2023 JASSO Lifestyle Survey of Privately Financed International Students | national average; Tokyo housing only | https://studyinjapan.go.jp/en/life/cost-of-living/ | summary | medium-high |
| Japan | MEXT stipend about JPY 143,000 / 144,000 / 145,000 per month (research / master's / doctoral) | stipend | embassy page M1 | rendered | high |
| Germany | EUR 992 per month, EUR 11,904 per year expected as proof of funds (BAföG-based), in force since 2025-01-01 per DAAD; 2026 value not confirmed on an official page | government_minimum, country | DAAD "Ziel Deutschland" page via search excerpt; Auswaertiges Amt page states no fixed amount | snippet | medium-low |
| Australia | AUD 29,710 per year financial capacity (third-party sources only) | government_minimum, country | official Home Affairs page returned 403; instrument not read | snippet | **unverified** |
| United States | Fulbright grant up to USD 52,000 per year | scheme ceiling, not a city cost | F1 | summary | medium |
| Others (Seoul, Budapest, Wellington, Amsterdam, Taipei) | no verified figure collected | | | | **none** |

**Licence / ToS checks**
- Numbeo (ToS page, summary read): automated collection ("scraping or crawling") is strictly prohibited without written permission; commercial use only with a paid Data License / API plan; republishing through other feeds needs consent; personal/academic/media use allowed with credit. Verdict: **excluded**; use only with a paid licence. https://www.numbeo.com/common/terms_of_use.jsp (high-medium)
- gov.uk: Open Government Licence current.0 stated on the page (permits reuse with attribution). high
- JASSO / Study in Japan, DAAD, Home Affairs, TETO, other official sites: reuse terms **not checked** `[VERIFY]` before bulk copying. Rule for the prototype: hand-enter a few figures with a source link and an "as of" date; do not bulk-scrape.
- OECD / World Bank open indices: licence not checked `[VERIFY]`.

**Prototype map: 8-10 cities** (tie each to scheme coverage; show "no verified figure yet" instead of a guess)
1 London (Chevening; city figure), 2 Manchester or Edinburgh (UK outside London; regional figure only), 3 Tokyo (MEXT; housing + stipend), 4 Kyoto or Osaka (MEXT; no city figure verified), 5 Melbourne, 6 Canberra or Sydney (AAS; country figure unverified), 7 Berlin or Munich (DAAD; country figure), 8 Boston or New York (Fulbright; no city figure), 9 Seoul (GKS; none), 10 Budapest (Stipendium Hungaricum; none). Cities 1 and 3 are the only ones with a verified city-level datum today.

---

## 5. Competitors (what each does today, access 2026-11-20)

| Product | What the page shows | Source | Read | Conf. |
|---|---|---|---|---|
| INDBeasiswa | Information site since early 2015: news, listings of scholarships, exchanges, grants, training; domestic and overseas; includes a scam warning (people asking for money); no eligibility checker or AI mentioned; no owner named; no monetisation described | https://indbeasiswa.com/about-us/ | summary | medium-high |
| Mastersportal (Studyportals) | Scholarship hub with filters (country, level, discipline, type); free account with profile, wishlist, suggested matches; nationality/currency personalisation; an AI tool "Sophia" for personalised study advice; each listing has an eligibility section; no scholarship eligibility checker mentioned | https://www.mastersportal.com/scholarships/ | summary | medium |
| Chevening "Are you ready?" | Mixed quiz: some Yes/No/Not-sure eligibility questions and self-reflection items; no stated score; the real checker is inside the application portal | https://www.chevening.org/are-you-ready | summary | medium |
| Scholarship-Positions | `scholarship-positions.com` **301-redirected to `cloudflare.vc`** on 2026-11-20; I did not follow it. Only dated third-party descriptions (free aggregator since 2007). Do not cite as a current competitor | fetch result | redirect | unverified |
| Scholarships.com | Site returned 403; not verified | | | unverified |
| Indonesian student apps with eligibility checks | A search for AI scholarship matchers aimed at Indonesian students found none; only provider-side AI form tools (Jotform) and listing sites | search 2026-11-20 | snippet | low |

Defensible differentiation statement (no "first" claim): "Among the sources we reviewed on 2026-11-20 (INDBeasiswa, Mastersportal, the Chevening quiz), none presented per-requirement, per-student verdicts for Indonesian applicants against provider rules with dated source links. This is limited to our review, not a market-wide claim." Absence of evidence is not proof; keep the sentence scoped.

---

## 6. UU PDP (Law No. 27 of 2022) - obligations relevant to student CV and transcript processing

Primary text read raw: https://jdih.kemenkeu.go.id/download/46c17b53-4a45-411c-9b76-c6799e5769fc/UU_Nomor_27_Tahun_2022%20Perlindungan%20Data%20Pribadi.pdf (OCR text; article numbers confirmed). Metadata page: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022 (in force from 2022-10-17).

| Obligation | Article | Relevance to Overseas | Conf. |
|---|---|---|---|
| Lawful basis required (explicit consent for stated purposes, contract, legal duty, vital interest, public interest, legitimate interest) | Art. 20 | CV/transcript upload needs explicit consent per purpose; separate consent for LLM processing | high (raw) |
| Specific personal data includes health, biometric, genetic, criminal records, **children's data**, personal finance | Art. 4(2) | Transcripts and IDs are general data but a CV may reveal health/disability (Afirmasi Disabilitas, medical certificate) -> specific data | high |
| Children's data processed "specially"; **parent/guardian consent** required | Art. 25 | The target audience includes high-school graduates; some may be under 18 `[VERIFY with counsel]` the age threshold used | high (raw) |
| Impact assessment (DPIA) for high-risk processing, including automated decisions with legal or significant effect and processing of specific data | Art. 34 | Eligibility verdicts could be argued to be "automated decisions with significant effect"; do a DPIA | high (raw) |
| Breach notification in writing to data subjects and the authority within **3 x 24 hours** | Art. 46 | Incident process | high (raw) |
| Appoint a DPO when processing for public service or large-scale systematic monitoring or large-scale specific data | Art. 53 (Constitutional Court decision 151/PUU-XXII/2024 struck the word "dan" (and) from 53(1)(b); the spec has the corrected wording) | Probably small at prototype scale `[VERIFY]` | medium |
| **Cross-border transfer**: ensure equal or higher protection in the destination country, else adequate binding safeguards, else data-subject consent | Art. 56 | Calls to the Claude API (a processor outside Indonesia `[VERIFY]` hosting location) are transfers; rely on the vendor DPA and consent | high (raw) |
| Transition: comply within 2 years of promulgation | Art. 74 | Obligations have applied since **2024-10-17** | high (raw) |
| Administrative sanctions; criminal provisions | Art. 57 ff. | | high |

Implementing regulation and enforcement (secondary sources only; mark `medium`/`low`)
- **PP No. 33 of 2026** (implementing regulation) reported as signed 2026-07-16 and effective **2027-01-16** (six months later); 225 articles; covers DPIA, objections to automated processing, compensation, stronger rules on children's data; administrative fines up to 2% of annual revenue (Art. 185, reported by Bisnis). Sources: https://teknologi.bisnis.com/read/20260901/84/2000533/ (403 on direct fetch; seen via search), https://katadata.co.id/finansial/makro/6a9979b7c5745/pp-pelindungan-data-pribadi-berlaku-januari-2027-ini-aturan-baru-data-anak, https://siplawfirm.id/resources/pp-33-2026-pelindungan-data-pribadi. I did not read the official gazette text. `[VERIFY with counsel]`.
- **Supervisory authority (Lembaga PDP):** not yet established as of the latest reports (a Constitutional Court hearing on 2026-07-27 says the draft Perpres was still under discussion; Bisnis in September 2026 says experts see the rules as not effective without it). Status after 2026-09 not confirmed.
- A Constitutional Court review of Arts. 58(5) and 61 was filed 2026-04-27; outcome not found.

Product consequences (all `[VERIFY with counsel]`): consent screens per purpose, a "synthetic CV only" demo mode, age gate and parent-consent flow or an 18+ only statement, DPIA document, breach runbook (3x24 h), data processing register, deletion on request.

---

## 7. Claude API data handling (official Anthropic documents)

| Claim | Source | Read | Conf. |
|---|---|---|---|
| Commercial Terms, Section B: Anthropic **may not train models on Customer Content** (inputs and outputs) from the Services; data submitted is processed under the Anthropic DPA (Section C) | https://www.anthropic.com/legal/commercial-terms | summary | high |
| Retention page commitments: retained data never used for training without express permission; "conversation content is not retained by default" except Covered Models (30-day retention required; includes Fable 5.x and Mythos 5.x; not available under ZDR unless authorised) | https://platform.claude.com/docs/en/manage-claude/api-and-data-retention | raw (saved page) | high |
| Commercial data-retention article: inputs/outputs auto-deleted within **30 days** of receipt, with exceptions; content flagged under the Usage Policy may be kept up to 2 years (classifier scores up to 7 years); article dated 2026-07-01. This conflicts in wording with "not retained by default" on the platform page; both are official; resolve by choosing a model and reading the current page, or use ZDR | https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data | summary | medium |
| Files API stores files until deleted/expired and is outside ZDR; inline PDFs via Messages are eligible | retention page feature table | raw | high |
| ZDR is arranged per organisation through Anthropic sales | retention page | raw | high |

Spec guidance: do not upload CVs through the Files API unless a deletion step is implemented; prefer inline processing; add a user-visible statement that data goes to a processor outside Indonesia `[VERIFY]` hosting location; treat the exact retention days as `[VERIFY]` at build time.

---

## 8. Survey numbers (abstract section 3)

54 respondents (non-random, self-reported, 2026-11-07 to 2026-11-09, per the abstract):
- 37 / 54 = 68.52% -> 69% (matches)
- 35 / 54 = 64.81% -> 65% (matches)
- 26 / 54 = 48.15% -> 48% (matches)

The percentages are correct as rounded. Report n = 54 beside each figure, and label them "team survey, convenience sample".

---

## 9. Corrections to the original spec (and abstract)

| Where | Problem | Fix |
|---|---|---|
| Spec L6 | Cites `OVERSEAS_RESEARCH.md` (does not exist) | Cite `data/research/overseas_research.md` |
| Spec L79 | "only Fulbright Master's open among those checked" | True for Tier A. False for the catalogue: many Erasmus Mundus programmes accept applications Oct-Jan. Also LPDP's stale "Dibuka" label contradicts its own schedule |
| Spec L189 | "LPDP-SHARE general, LPDP-STEM, LPDP-Affirmation" | Affirmation is a criterion inside each programme, not a scheme. Real 2026 programmes: STEM Industri Strategis, SHARE, Kemitraan/DD/JD, Kerjasama Khusus, Non-Degree. Australia Awards tracks: Government of Indonesia, Equity Target Groups, Non-Targeted |
| Spec L200 | "LPDP anchored to 10 Apr 2026 (Tahap I) and 22 Sep 2026 (Tahap II)" | 22 Sep 2026 verified. 10 Apr 2026 not verified. "AA valid on 1 Jan 2027" is the **2027 intake**; the 2028 intake (opens 2027-02-01) uses 2028-01-01 |
| Spec L212 | "within 15% of 2,800 hours is not official" | Correct: nothing on the Chevening pages defines a partial band |
| Spec L218 | Fulbright "ITP 550 / iBT 80 / IELTS 6.5 / Duolingo 125, varies by field" | Values match; "varies by field" is stated by the page but the field table was not read. A second iBT figure on a 1.0-6.0 scale also appears |
| Spec L219 | AA "valid on 1 Jan 2027, test date no later than 1 Jan 2025" | Outdated (2027 intake). 2028 intake: valid on 2028-01-01, earliest test 2026-01-01. Provider text "no later than" is a wording error; model as validity floor |
| Spec L220 | LPDP "valid up to the objection-results date, max 2 years" | Correct (anchor 2026-09-22 this cycle) |
| Spec L221 | "LPDP: age on 31 Dec of registration year" | Correct; add that limits vary by criterion (35/37/40/42/45/47/50) |
| Spec L222 | MEXT cutoff "reported by university call" | The cutoff is in the FY2027 guidelines and the Indonesia embassy page: born on or after 1992-04-02; GPA 3.2 is an embassy-specific rule (not in the global guidelines) |
| Spec L224 | "Chevening: mandatory degree work excluded" | The official eligibility pages say only experience gained **after completing the degree** counts; the "mandatory course work excluded" claim comes from a search excerpt I could not confirm. Parameterise |
| Spec L225 | Fulbright must_not "currently studying/working outside Indonesia; receiving another scholarship" | Correct and incomplete: add US-government exchange in last 3 years, US mission staff, AMINEF/State Dept relatives, criminal record, current US programme |
| Spec L229 | "LPDP affirmation: no language certificate with Unconditional LoA" | Imprecise. An Unconditional LoA exempts **any** applicant; afirmasi (Daerah, Prasejahtera, Disabilitas) are exempt for **domestic** study; Papua afirmasi exempt entirely |
| Spec L228 | "Fulbright return commitment" | Page states a firm commitment to return, no duration |
| Spec L268 | "Fulbright 23:59 WIB" | Verified for 2027-02-15 |
| Spec L280, L526, L700 | Numbeo scraping/licence | Verified from Numbeo's ToS |
| Spec L41 | Mastersportal "recommend by nationality, offers an AI advisor" | Page shows personalisation prompts and an AI study advisor (Sophia); "recommend by nationality" not shown on the page read. Chevening "Are you ready?" is a mixed self-report quiz |
| Spec L698 | INDBeasiswa warns about scams | Verified on its About page |
| Spec L817 | "Current LPDP booklets per scheme" still open | Programme pages read; the Buku Panduan 2026 PDF link still not obtained |
| Spec L591 | UU PDP `[VERIFY]` | Add the article table in section 6 and PP 33/2026 (effective 2027-01-16, secondary) |
| Spec, LPDP return period | If a number appears (2N / 2N+1) | Only news sources; official page gives no duration; do not encode |
| Spec, Chevening deadline | 6 Oct 2026 | Seen via search excerpt; the fetched Indonesia page shows no date; mark medium. Cycle label 2027/28 |
| Abstract [2] | Cites a Monash article | Monash page returned 403 to my fetch; replace with the official LPDP programme page (L1), which states the age limits, the 2-year language validity and the return duty |
| Abstract [5] | "Masterportals" typo | "Mastersportal" |
| Abstract section 6 | Re-read every six months | Cycles move on event dates (LPDP shifted announcement dates in 2026; AAS 2028 page conflicts with a stale requirements page). Recommend event-driven checks plus weekly checks during open windows. This is a product observation, not a sourced rule |

---

## 10. Unverified items and open questions

1. LPDP Buku Panduan 2026 PDF (link not exposed); LPDP return period; LPDP 2027 Tahap 1 dates; LPDP timezone.
2. Chevening 2026-10-06 date and 11:00 UTC (medium); the work-experience inclusion window; Chevening news article (404).
3. Fulbright: field-specific minimum scores; the US-permanent-resident sentence; the year of study start.
4. AAS: age, work experience, return commitment, ELTA waiver; 2028-intake GPA/test table may differ from the 2027 table read.
5. MEXT FY2028 Indonesia dates.
6. DAAD EPOS: Indonesia on the OECD-DAC list; official daad.de brochure copy; per-course deadlines.
7. GKS-G Indonesia 2027; TaiwanICDF official dates; Singapore ASEAN scholarship level.
8. Australia living-cost figure (AUD 29,710); Germany 2026 amount on an official page; reuse terms of JASSO, DAAD, Home Affairs.
9. PP 33/2026 official text; the PDP authority status after 2026-09; the age of "child" used by counsel.
10. Anthropic standard commercial retention: two official pages word it differently.
11. Competitor claims for Scholarships.com and Scholarship-Positions (unreachable).

## 11. Full URL index (all accessed 2026-11-20; read method as in the rows above)

LPDP
- https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-share/beasiswa-share/ (raw)
- https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-stem-industri-strategis/industri-strategis/ (summary)
- https://lpdp.kemenkeu.go.id/beasiswa/pendaftaran-beasiswa/ (summary)
- https://lpdp.kemenkeu.go.id/beasiswa/kebijakan-umum/ (raw page + summary)
- https://lpdp-belakang.kemenkeu.go.id/storage/programs/files/gFsullYNXUdvWMhYEFxPW6fP1AAXbO2xQo2raD8K.pdf (raw PDF)

Chevening
- https://www.chevening.org/scholarships/who-can-apply/eligibility/
- https://www.chevening.org/scholarships/who-can-apply/work-experience/
- https://www.chevening.org/scholarship/indonesia/
- https://www.chevening.org/scholarships/application-timeline/
- https://www.chevening.org/resource-hub/guidance/references/
- https://www.chevening.org/are-you-ready
- https://www.chevening.org/faqs/work-experience-relevance/
- https://www.chevening.org/news/everything-you-need-to-know-about-the-chevening-work-experience-requirement/ (404 on fetch; claim only seen in a search excerpt)

Fulbright / AMINEF
- https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/
- https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/
- https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/fellowships/hubert-h-humphrey-fellowship-program-mid-career-professionals/

Australia Awards Indonesia
- https://www.australiaawardsindonesia.org/content/158/12/general-requirements?sub=true (raw; still shows 2027-intake dates)
- https://www.australiaawardsindonesia.org/content/34/12/supporting-documents?sub=true
- https://www.australiaawardsindonesia.org/content/31/12/important-dates?sub=true
- https://www.australiaawardsindonesia.org/content/35/12/how-to-apply?sub=true
- https://www.australiaawardsindonesia.org/content/32/12/targeting-of-awards?sub=true
- https://www.australiaawardsindonesia.org/content/38/12/application-faqs?sub=true
- https://www.australiaawardsindonesia.org/content/1000279/12/general-requirements?sub=true (raw; this is LPDP-Australia Awards, not AAS)

MEXT
- https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html (rendered; plain fetch 403)
- https://www.studyinjapan.go.jp/en/_mt/2026/04/01-2027_Research_Guidelines_E.pdf (raw)
- https://www.studyinjapan.go.jp/en/smap-stopj-applications-research.html (summary)

DAAD
- https://utp.ac.pa/sites/default/files/daad_programmbroschuere_epos_2026-27.pdf (raw, mirror)
- https://www.daad.de/epos-info (not read)

Tier B/C schemes
- https://kemdiktisaintek.go.id/announcement/article/pembukaan-manaaki-new-zealand-scholarship-programme-intake-2027
- https://dikti.go.id/api/file/humas-production/announcements/2026/6/files/cc2bbf9d-07e6-4d5e-92ea-ba6bffb6e210/20260629174021Surat_Pengumuman_SH_2026.pdf (contains applicant names; route evidence only)
- https://turkiyeburslari.gov.tr/announcements/turkiye-scholarships-2026-applications-121
- https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters
- https://id.mofa.go.kr/id-id/brd/m_2707/view.do?seq=761620
- https://www.moe.gov.sg/financial-matters/awards-scholarships/asean-scholarships/indonesia (snippet)
- https://indbeasiswa.com/beasiswa-taiwan-icdf/ and https://leapscholar.com/blog/?p=81584 (snippet)

Costs and licences
- https://www.gov.uk/student-visa/money (summary; OGL current.0 stated)
- https://studyinjapan.go.jp/en/life/cost-of-living/ (summary)
- https://www.daad.de/de/in-deutschland-studieren/leben-in-deutschland/finanzen/ and https://www.auswaertiges-amt.de/de/service/visa-und-aufenthalt/nationale-visa/visa-schule-studium-sprachkurs/sperrkonto (snippet)
- https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500 (403) and https://www.idp.com/australia/international-student-services/student-visa-500/ (third-party snippet for AUD 29,710)
- https://www.numbeo.com/common/terms_of_use.jsp (summary)

Competitors
- https://indbeasiswa.com/about-us/ ; https://www.mastersportal.com/scholarships/ ; https://www.chevening.org/are-you-ready (summaries)
- https://www.scholarship-positions.com/ (301 to cloudflare.vc; not followed); https://www.scholarships.com/ (403)

Law
- https://jdih.kemenkeu.go.id/download/46c17b53-4a45-411c-9b76-c6799e5769fc/UU_Nomor_27_Tahun_2022%20Perlindungan%20Data%20Pribadi.pdf (raw)
- https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022 (summary)
- https://teknologi.bisnis.com/read/20260901/84/2000533/uu-pdp-perusahaan-pelanggar-bisa-didenda-2-dari-pendapatan-ini-mekanismenya (403; via search)
- https://katadata.co.id/finansial/makro/6a9979b7c5745/pp-pelindungan-data-pribadi-berlaku-januari-2027-ini-aturan-baru-data-anak (snippet)
- https://siplawfirm.id/resources/pp-33-2026-pelindungan-data-pribadi (snippet)

Anthropic
- https://www.anthropic.com/legal/commercial-terms (summary)
- https://platform.claude.com/docs/en/manage-claude/api-and-data-retention (raw)
- https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data (summary)
