/**
 * Builds .claude/handoff/release-readiness/accuracy-agents-e2e.md from
 *  - accuracy-agents-e2e.json (scripts/eval-agents-e2e.ts)
 *  - Playwright JSON results: PW_NEW_DESKTOP, PW_NEW_MOBILE (tests/e2e/features/agents-e2e.spec.ts, w9-behaviour.spec.ts, w9-ui.spec.ts),
 *    PW_EXISTING (rest of the features project), PW_BROWSERS (chromium / firefox / webkit project runs, summary only)
 * and the hand-written coverage rows below (inventory read from frontend/app, frontend/components, api routes).
 * Each PW_* variable may list several JSON files, comma separated; a later file wins for the same test title.
 * Usage: PW_NEW_DESKTOP=a.json,b.json PW_NEW_MOBILE=... PW_EXISTING=... PW_BROWSERS=... npx tsx scripts/report-agents-e2e.ts
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, ".claude/handoff/release-readiness");
// biome-ignore lint: loose json
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

interface T { title: string; status: string; err: string; file: string }
function loadPw(file?: string): T[] {
  if (!file || !existsSync(file)) return [];
  const j = JSON.parse(readFileSync(file, "utf8")) as Any;
  const out: T[] = [];
  const walk = (s: Any, file: string) => {
    for (const sp of s.specs ?? []) {
      for (const t of sp.tests ?? []) {
        const r = (t.results ?? []).slice(-1)[0] ?? {};
        const st = t.status === "skipped" ? "skipped" : r.status === "passed" || t.status === "expected" ? "passed" : r.status === "timedOut" ? "failed" : (r.status ?? "failed");
        out.push({ title: sp.title, status: st === "expected" ? "passed" : st, err: (r.error?.message ?? "").split("\n")[0].replace(/\u001b\[[0-9;]*m/g, "").slice(0, 220), file: sp.file ?? file });
      }
    }
    for (const c of s.suites ?? []) walk(c, c.file ?? file);
  };
  for (const s of j.suites ?? []) walk(s, s.file ?? "");
  return out;
}
function loadMany(list?: string): T[] {
  const byTitle = new Map<string, T>();
  for (const f of (list ?? "").split(",").map((x) => x.trim()).filter(Boolean)) for (const t of loadPw(f)) byTitle.set(t.title, t);
  return [...byTitle.values()];
}
const desk = loadMany(process.env.PW_NEW_DESKTOP);
// Old manual overrides (W8, low-memory runs) are ignored unless explicitly requested.
const ov = process.env.PW_USE_OVERRIDES === "1" && existsSync(path.join(OUT, "agents-e2e-pw-overrides.json")) ? (JSON.parse(readFileSync(path.join(OUT, "agents-e2e-pw-overrides.json"), "utf8")) as Any).overrides : [];
for (const t of desk) for (const o of ov) if (new RegExp(o.match).test(t.title)) { t.status = o.status; t.err = o.err; }
const mob = loadMany(process.env.PW_NEW_MOBILE);
const exist = loadMany(process.env.PW_EXISTING);
const browsers = (process.env.PW_BROWSERS ?? "").split(",").map((x) => x.trim()).filter(Boolean).map((f) => {
  const ts = loadPw(f);
  return { file: path.basename(f), n: ts.length, passed: ts.filter((t) => t.status === "passed").length, skipped: ts.filter((t) => t.status === "skipped").length, failed: ts.filter((t) => t.status !== "passed" && t.status !== "skipped") };
});

type Kind = "page" | "api" | "component" | "feature";
interface Row { existing?: boolean; id: string; kind: Kind; feature: string; where: string; tests: string[]; note?: string; blocked?: string; mobile?: boolean }
// tests: regexes (as strings) matched against Playwright spec titles
const ROWS: Row[] = [
  // ------------------------------------------------------------ pages
  { id: "P01", kind: "page", feature: "Landing: hero, koi frame, start CTA target, about link", where: "/ (app/page.tsx, LandingHero)", tests: ["\\[R01\\]"], mobile: true },
  { id: "P02", kind: "page", feature: "Landing: EN/ID toggle changes copy and persists across reload", where: "LandingHero landing-lang-toggle", tests: ["\\[R01\\]"], mobile: true },
  { id: "P03", kind: "page", feature: "Landing: time-of-day theme toggle changes data-time-theme; live clock", where: "LandingHero landing-theme-toggle/landing-live-clock", tests: ["\\[R01\\]"], mobile: true },
  { id: "P04", kind: "page", feature: "Landing walkthrough: play/pause, expand lightbox + close, folders/pond toggles", where: "LandingWalkthrough", tests: ["\\[R02\\]"], mobile: true },
  { id: "P05", kind: "page", feature: "Landing footer: start CTA, social status, sign-out only when signed in (and ends session)", where: "LandingFooter", tests: ["\\[R03\\]"], mobile: true },
  { id: "P06", kind: "page", feature: "/about: honesty string, source atlas rows, verified count, delete-my-data present", where: "app/about + AboutMonographClient", tests: ["\\[R04\\]"], mobile: true },
  { existing: true, id: "P07", kind: "page", feature: "/login: wrong password error stays on page; register->start->logout->bounce->login", where: "app/login", tests: ["register -> /start -> logout -> protected page bounces -> login", "login: wrong password shows an error and stays on /login"] },
  { existing: true, id: "P08", kind: "page", feature: "/register: confirm-mismatch blocks, success lands on /start", where: "app/register", tests: ["mismatched confirm blocks register", "register -> /start -> logout"] },
  { existing: true, id: "P09", kind: "page", feature: "/start: consent unticked by default, upload disabled without consent", where: "app/start", tests: ["consent starts unticked", "un-ticking consent disables upload"] },
  { id: "P10", kind: "page", feature: "/start: upload file (pdf/docx/txt) -> badges -> follow-up rounds -> /office", where: "app/start + /api/cv-analyze", tests: ["upload cv50/cv01.pdf", "upload cv50/cv03.docx", "upload cv50/cv17.txt", "\\[R40\\] journey"], mobile: true },
  { existing: true, id: "P11", kind: "page", feature: "/start: manual path (skip CV), empty submit rejected, follow-ups answered", where: "start skip-cv-button", tests: ["skip CV, answer follow-ups"] },
  { existing: true, id: "P12", kind: "page", feature: "/start: delete CV resets to upload state and clears profile", where: "delete-cv-button", tests: ["delete CV resets the form"] },
  { id: "P13", kind: "page", feature: "/start: CV file preview card + preview toggle", where: "CvFolderDropzone", tests: ["\\[R43\\]"], mobile: true },
  { existing: true, id: "P14", kind: "page", feature: "/start: hostile file name / markup rendered as text", where: "app/start", tests: ["hostile file name"] },
  { id: "P15", kind: "page", feature: "/start: language switch EN<->ID translates the follow-up questions", where: "TopBar + QUESTION_I18N", tests: ["\\[R12\\]"], mobile: true },
  { id: "P16", kind: "page", feature: "/office: voyage, picker lists candidates, pick + delegate, open summary", where: "app/office/page.tsx", tests: ["\\[R40\\] journey 1/8", "skip CV, answer follow-ups"], mobile: true },
  { id: "P17", kind: "page", feature: "/office: six agent desks listed, Postmaster briefing/summary bar", where: "AgentOffice3DFrame + postmaster-summary-bar", tests: ["\\[R42\\]"], mobile: true },
  { id: "P18", kind: "page", feature: "/office: SSE unreachable -> client replay path delivers every tab", where: "buildLocalRunEvents", tests: ["\\[R41\\]", "\\[R40\\] journey 8/8"], mobile: true },
  { id: "P19", kind: "page", feature: "/office/[agent] Check tab (Inspector): rows <= encoded rules, GPA chip equals CV truth", where: "AgentDetailView tab-inspector", tests: ["\\[R40\\] journey"], mobile: true },
  { id: "P20", kind: "page", feature: "/office/[agent] To do tab (Planner): rule rows or honest empty state", where: "tab-planner", tests: ["\\[R40\\] journey"], mobile: true },
  { id: "P21", kind: "page", feature: "/office/[agent] Timeline tab (Telegraphist): cycle label + timezone equal cycles.json", where: "tab-telegraphist", tests: ["\\[R40\\] journey"], mobile: true },
  { id: "P22", kind: "page", feature: "/office/[agent] Costs tab (Cartographer): ledger rows + net balance equals hand table (USD)", where: "tab-cartographer + LivingCostComparisonCard", tests: ["\\[R40\\] journey"], mobile: true },
  { id: "P23", kind: "page", feature: "/office/[agent] Documents tab (Examiner): workbench rendered", where: "tab-examiner", tests: ["\\[R40\\] journey"], mobile: true },
  { id: "P24", kind: "page", feature: "/office/[agent] Community (Consul) tab", where: "AGENT_ROSTER community shuttered:true", tests: [], blocked: "Feature is shuttered in code (AGENT_ROSTER.community.shuttered=true, no tab in TAB_AGENTS); substitute: the SSE community result is asserted 'Not open yet' by the harness" },
  { id: "P25", kind: "page", feature: "/plans: empty state, seeded plans listed, list-view toggle, search filter", where: "app/plans", tests: ["\\[R20\\]", "empty state, seeded plan listed"], mobile: true },
  { id: "P26", kind: "page", feature: "/plans: pond koi per plan + folder delete removes exactly that plan", where: "PlanFolderCard / koi-pond", tests: ["\\[R23\\]"], mobile: true },
  { id: "P27", kind: "page", feature: "/plans/[id]: shows the saved plan name/tabs/timeline; delete removes it from storage", where: "app/plans/[id]", tests: ["\\[R20\\]"], mobile: true },
  { id: "P28", kind: "page", feature: "/plans/[id]: unknown id shows plan-not-found; plan reviewer output", where: "plan-not-found, plan-reviewer-output", tests: ["\\[R21\\]", "does not exist does not crash"], mobile: true },
  { id: "P29", kind: "page", feature: "/map: degree filter S1/S2/S3/all equals cost-table degreeLevels; directory lists exactly those schemes", where: "MapExplorerClient", tests: ["\\[R30\\]"], mobile: true },
  { id: "P30", kind: "page", feature: "/map: budget filter 'Covered' equals schemes with net>=0; pin click shows scheme info; currency IDR/USD changes figures; zoom", where: "MapExplorerClient + ScholarshipWorldMap", tests: ["\\[R30\\]"], mobile: true },
  { id: "P31", kind: "page", feature: "/map: compare two schemes shows hand-computed net in the cost card", where: "LivingCostComparisonCard", tests: ["\\[R31\\]"], mobile: true },
  { existing: true, id: "P32", kind: "page", feature: "/admin: anonymous and user sessions cannot open it", where: "proxy + admin page", tests: ["anonymous and user sessions cannot open /admin"] },
  { id: "P33", kind: "page", feature: "/admin: KPI strip, registry table, search + reset, ledger/gallery toggle", where: "AdminDashboardClient", tests: ["\\[R70\\]"], mobile: true },
  { id: "P34", kind: "page", feature: "/admin: inspector panel verify toggle persists in /api/admin/sources; close; sign-out ends the session", where: "AdminDashboardClient modal", tests: ["\\[R70\\]"], mobile: true },
  { id: "P35", kind: "page", feature: "/admin: discover URL rejects private/SSRF target with a visible error", where: "admin-url-input / admin-inspect-url-btn", tests: ["\\[R71\\]"], mobile: true },
  { id: "P36", kind: "page", feature: "/admin: custom source upsert + delete (admin-save-catalog-btn)", where: "AdminDashboardClient", tests: ["\\[R36\\]"], mobile: true, note: "UI form publishes and deletes against the real API; only the server-side fetch of the public page ('preview') is stubbed (no internet in the test)" },
  { existing: true, id: "P37", kind: "page", feature: "not-found page: status 404 with a way home", where: "app/not-found.tsx", tests: ["unknown route renders the custom 404", "404 for unknown route", "\\[R90\\]"] },
  { id: "P38", kind: "page", feature: "error.tsx / global-error.tsx render boundary", where: "app/error.tsx, app/global-error.tsx", tests: [], blocked: "Cannot force a React render error in a production build without editing app source or injecting code; substitute [R90]: malformed saved-plans JSON does not trigger the boundary" },
  { id: "P39", kind: "page", feature: "opengraph-image, icon.svg, robots.txt, sitemap.xml", where: "app/opengraph-image.tsx etc", tests: ["\\[R91\\]", "robots.txt and sitemap.xml are served"] },
  { existing: true, id: "P40", kind: "page", feature: "Session expiry / revoked cookie: pages redirect to /login?next=, APIs 401", where: "frontend/proxy.ts", tests: ["\\[R80\\]", "without session -> /login\\?next=", "forged session cookie"], mobile: true },
  { existing: true, id: "P41", kind: "page", feature: "Open-redirect via ?next= neutralised", where: "login", tests: ["open redirect via \\?next="] },
  // ------------------------------------------------------------ api
  { existing: true, id: "A01", kind: "api", feature: "POST /api/auth/register (validation, duplicate, reserved admin, rate limit, concurrency)", where: "app/api/auth/register", tests: ["register validation", "register is rate limited", "concurrent registrations"] },
  { existing: true, id: "A02", kind: "api", feature: "POST /api/auth/login (generic 401, lockout 429, demo account blocked in prod)", where: "app/api/auth/login", tests: ["login: wrong password and unknown user", "login locks out", "demo account is blocked"] },
  { existing: true, id: "A03", kind: "api", feature: "POST /api/auth/logout revokes the token", where: "app/api/auth/logout", tests: ["register, session, logout revokes the token"] },
  { existing: true, id: "A04", kind: "api", feature: "GET /api/auth/session", where: "app/api/auth/session", tests: ["register, session, logout revokes the token"] },
  { id: "A05", kind: "api", feature: "POST /api/admin/auth/login | logout | GET session", where: "app/api/admin/auth/*", tests: ["wrong admin password fails, right one opens", "\\[R70\\]"] },
  { id: "A06", kind: "api", feature: "/api/admin/sources GET/POST/PATCH/DELETE (auth, CSRF, SSRF)", where: "app/api/admin/sources", tests: ["admin writes need same-origin and reject SSRF", "anonymous and user sessions cannot open", "\\[R70\\]", "\\[R36\\]"] },
  { existing: true, id: "A07", kind: "api", feature: "POST /api/cv-analyze: rounds, consent, hardening, rate limit, accuracy", where: "app/api/cv-analyze", tests: ["reaches ready within 3 rounds", "consent is mandatory", "CV upload hardening", "cv-analyze rate limit", "traps are not read as facts"] },
  { existing: true, id: "A08", kind: "api", feature: "POST /api/run SSE (screen/full/delegate), auth, validation, no % claims", where: "app/api/run", tests: ["office run \\(SSE\\)", "screen phase streams events", "full run completes", "W3-1 /api/run accepts", "invalid answers, missing consent"] },
  { id: "A09", kind: "api", feature: "POST /api/chat deterministic answers, PII scrub, injection, invalid bodies", where: "app/api/chat", tests: ["chat answers deterministically", "prompt-injection", "chat: empty/oversize", "\\[R50\\]", "\\[R51\\]"] },
  { id: "A10", kind: "api", feature: "POST /api/document-review (paste, txt upload, bad type, oversize)", where: "app/api/document-review", tests: ["document review: too short", "document review rejects bad upload", "\\[R60\\]"] },
  { id: "A11", kind: "api", feature: "POST /api/review (plan snapshot validation) + UI reviewer", where: "app/api/review", tests: ["review route validates the plan snapshot", "\\[R21\\]"] },
  { existing: true, id: "A12", kind: "api", feature: "GET /api/health leaks nothing secret", where: "app/api/health", tests: ["GET /api/health is ok"] },
  { existing: true, id: "A13", kind: "api", feature: "Every data API 401 without a session; CSRF cross-origin rejected", where: "api-security", tests: ["-> 401 without a session", "cross-origin POST to", "Sec-Fetch-Site cross-site", "same-origin request passes"] },
  // ------------------------------------------------------------ components / features
  { id: "C01", kind: "component", feature: "TopBar: nav icons home/map/start/plans route correctly", where: "TopBar", tests: ["\\[R10\\]"], mobile: true },
  { id: "C02", kind: "component", feature: "TopBar: language toggle flips html lang; motion toggle flips data-motion; logout ends session and bounces", where: "TopBar", tests: ["\\[R10\\]"], mobile: true },
  { id: "C03", kind: "component", feature: "Theme via ?theme= for all four periods; prefers-reduced-motion respected", where: "time-theme", tests: ["\\[R11\\]"], mobile: true },
  { id: "C04", kind: "component", feature: "GlobalMascotChatbot: open, send, dated grounded reply, PII scrub notice, reset, close", where: "GlobalMascotChatbot", tests: ["\\[R50\\]"], mobile: true },
  { id: "C05", kind: "component", feature: "FlyingChatbot (office): open, starters, deadline answered, 'My GPA is 3.9' creates a proposal card, dismiss, close", where: "FlyingChatbot", tests: ["\\[R51\\]"], mobile: true },
  { id: "C06", kind: "component", feature: "CursorSwarmOverlay", where: "CursorSwarmOverlay", tests: ["\\[R51\\]"], note: "attached only on Apply; see R51 assertion" },
  { id: "C07", kind: "component", feature: "DeleteMyDataButton: clears local/session storage AND removes the user from users.json", where: "DeleteMyDataButton + ConfirmDeleteModal", tests: ["\\[R22\\] "], mobile: true },
  { id: "C07b", kind: "component", feature: "DeleteMyData erases the server-side account (users.json) and ends the session (UU PDP erasure)", where: "DeleteMyDataButton -> /api/auth/delete-account", tests: ["\\[R22b\\]", "\\[W9\\] Delete my data erases|users.json record is gone"] },
  { id: "C08", kind: "component", feature: "DocumentReviewWorkbench: sample/paste, submit, result, rerun, edit draft, clear, file upload", where: "DocumentReviewWorkbench", tests: ["\\[R60\\]"], mobile: true },
  { id: "C09", kind: "component", feature: "WhatIfSimulatorCard: GPA slider changes the simulated value", where: "WhatIfSimulatorCard", tests: ["\\[R61\\]"], mobile: true },
  { id: "C10", kind: "component", feature: "LivingCostComparisonCard currency toggle + net balance equals hand table", where: "LivingCostComparisonCard", tests: ["\\[R30\\]", "\\[R31\\]", "\\[R40\\] journey"], mobile: true },
  { id: "C11", kind: "component", feature: "Decorative canvases (ASCII koi, meadow, antarctic footer, mascot canvas): no console/page errors", where: "Ascii*/Meadow*/Antarctic*", tests: ["\\[R01\\]", "\\[R40\\] journey"], note: "behaviour is visual only; asserted as no console error during page tests (WebGL warnings allow-listed)" },
  { id: "C12", kind: "component", feature: "Bookmarks", where: "n/a", tests: [], blocked: "No bookmark feature exists in frontend/app or frontend/components (grep 'bookmark' returns nothing); substitute: saved plans (/plans), the only saved items, covered by P25-P28" },
  { id: "C13", kind: "component", feature: "ThemedSelect (plans page select): options, selection filters plans, aria-selected, Escape/Home/Enter keyboard", where: "ThemedSelect", tests: ["\\[R13\\]"], mobile: true },
  // ------------------------------------------------------------ W9 / W10 features
  { id: "W01", kind: "feature", feature: "POST /api/auth/delete-account: users.json record erased, old cookie rejected, cannot log in again, protected API 401", where: "app/api/auth/delete-account", tests: ["\\[W9-DEL\\] erases"] },
  { id: "W02", kind: "feature", feature: "delete-account: every other token of the account revoked", where: "revokeSessionSubject + deletedIds tombstone", tests: ["\\[W9-DEL\\] every other token"] },
  { id: "W03", kind: "feature", feature: "delete-account: confirm word required (missing/wrong/malformed -> 400, nothing erased)", where: "delete-account route", tests: ["\\[W9-DEL\\] the confirmation word"] },
  { id: "W04", kind: "feature", feature: "delete-account: CSRF (cross-origin Origin, Sec-Fetch-Site cross-site -> 403) and no session -> 401", where: "api-security", tests: ["\\[W9-DEL\\] CSRF"] },
  { id: "W05", kind: "feature", feature: "delete-account: 5 per signed-in user then 429 from any address; anonymous calls do not block a real user (W10 L1)", where: "delete-account route", tests: ["\\[W9-DEL\\] rate limit"] },
  { id: "W06", kind: "feature", feature: "Erased user's token on protected page shells (/plans /start /office /map): every API call answers 401 (W10 M1 limit)", where: "proxy.ts + getUserSessionFromRequest", tests: ["\\[W9-DEL-SHELL\\]"], mobile: true },
  { id: "W07", kind: "feature", feature: "/start test-detail questions lowestBand / testDate / testIssuedDate: real answers stored (month-year -> 1st), 'Not sure' -> null never re-asked, no fabricated dates (3 CVs)", where: "agent-skills + english-test.ts + /start", tests: ["\\[W9-Q\\]"], mobile: true },
  { id: "W08", kind: "feature", feature: "Office tabs Examiner / Planner / Telegraphist / Cartographer / Postmaster (summary + chat gaps/counts) after a real flow, 4 CVs", where: "AgentDetailView + FlyingChatbot", tests: ["\\[W9-TABS\\]"], mobile: true },
  { id: "W09", kind: "feature", feature: "Mascot speech bubble never covers a button; delegate button takes a real click (desktop 1280x900 and mobile 390x844, both in one spec)", where: "MascotSpeechBubble + mascot-avoid", tests: ["mascot bubble vs primary buttons|the bubble never sits on a button"] },
];

type St = "pass" | "fail" | "untested" | "blocked" | "carried";
function status(r: Row, set: T[]): { st: St; detail: string; n: number } {
  if (r.blocked) return { st: "blocked", detail: r.blocked, n: 0 };
  const hits = set.filter((t) => r.tests.some((p) => new RegExp(p, "i").test(t.title)));
  if (hits.length === 0 && r.existing) return { st: "carried", detail: "evidence = existing features suite (not re-run in this round)", n: 0 };
  if (hits.length === 0) return { st: "untested", detail: r.tests.length ? "no matching test result" : "no test", n: 0 };
  const unt = hits.filter((h) => h.status === "untested");
  if (unt.length && !hits.some((h) => h.status === "failed")) return { st: "untested", detail: unt[0].err, n: hits.length };
  const bad = hits.filter((h) => h.status !== "passed" && h.status !== "untested");
  if (bad.length) return { st: "fail", detail: bad.map((b) => `${b.title.slice(0, 60)}: ${b.err}`).join(" | ").slice(0, 400), n: hits.length };
  return { st: "pass", detail: `${hits.length} test(s)`, n: hits.length };
}

const A = JSON.parse(readFileSync(path.join(OUT, "accuracy-agents-e2e.json"), "utf8")) as Any;
const m = A.metrics as Any;
const all = [...exist, ...desk];
const matrix = ROWS.map((r) => {
  const d = status(r, all);
  const mb = r.mobile ? status({ ...r, existing: false }, mob) : { st: "n/a" as const, detail: "", n: 0 };
  return { ...r, desktop: d, mobileRes: mb };
});
const count = (f: (x: Any) => boolean) => matrix.filter(f).length;
const total = matrix.length;
const okRow = (x: Any) => (x.desktop.st === "pass" || x.desktop.st === "carried") && (x.mobileRes.st === "pass" || x.mobileRes.st === "n/a");
const carried = count((x) => x.desktop.st === "carried");
const passed = count(okRow);
const failed = count((x) => x.desktop.st === "fail" || x.mobileRes.st === "fail");
const blocked = count((x) => x.desktop.st === "blocked");
const untested = count((x) => x.desktop.st === "untested" || x.mobileRes.st === "untested");
const tested = total - blocked - untested;
const nonPass = matrix.filter((x) => !okRow(x));

const L: string[] = [];
const P = (s = "") => L.push(s);
const f = (v: Any) => (v === null || v === undefined ? "n/a" : String(v));
const pctS = (a: number, b: number) => (b ? Math.round((1000 * a) / b) / 10 : 0);
P("# Step-2 agents end to end: accuracy + coverage (W8, rerun after W9/W10)");
P();
P(`Generated ${new Date().toISOString()}. Deterministic offline mode is the main result (LLM off). Live Gemini was **not run** (optional; the deterministic result is complete). Real today = ${A.today}; office tabs use the real date since W9 (getToday).`);
P("Files: fixture `tests/fixtures/eval/agents-e2e.json` (built by `scripts/gen-agents-e2e.py` from data/dataset/*.json, the hand rules oracle of gen-eval-rules.py, living-costs.ts read as text), harness `scripts/eval-agents-e2e.ts`, UI `tests/e2e/features/agents-e2e.spec.ts` + `w9-behaviour.spec.ts` + `w9-ui.spec.ts`, report `scripts/report-agents-e2e.ts`, raw numbers `accuracy-agents-e2e.json`.");
P();
P("## Headline");
P();
P("| agent | metric | result |");
P("|---|---|---|");
P(`| Flow (upload + answers) | CVs completed (cv50 incl. 5 scanned via manual path, holdout2 25) | ${m.flow.completed}/${m.flow.cvs}; rounds 2:${m.flow.rounds["2"] ?? 0} 3:${m.flow.rounds["3"] ?? 0}; unexpected question ids ${m.flow.unexpectedQuestionIds.length} |`);
P(`| Inspector | strict / accepted verdict accuracy vs hand oracle, ${m.inspector.checked} rule verdicts | ${m.inspector.strictPct}% / ${m.inspector.acceptedPct}% (over-confident ${m.inspector.overConfident}, over-cautious ${m.inspector.overCautious}, wrong ${m.inspector.wrong}) |`);
P(`| Planner | 30 hand-labelled dossiers x 8 schemes: required items found / phantom | ${m.planner.handLabelled30.completenessPct}% (${m.planner.handLabelled30.found}/${m.planner.handLabelled30.mustHave}) / ${m.planner.handLabelled30.phantom} |`);
P(`| Planner | after the real flow, 75 CVs: required items found / phantom / empty list (honest empty state) | ${m.planner.flow.completenessPct}% / ${m.planner.flow.phantom} / ${m.planner.flow.emptyListCvs} |`);
P(`| Telegraphist | status / dated stops / days-left / timezone over ${m.telegraphist.cases} scheme x today cases (oracle: spec 0.13 item 10, 120-day close-only window) | ${m.telegraphist.statusPct}% / ${m.telegraphist.datedPct}% / ${m.telegraphist.daysLeftPct}% / ${m.telegraphist.tzPct}% |`);
P(`| Cartographer | total / net / tier / IDR / 10 comparison pairs | ${m.cartographer.totalPct}% / ${m.cartographer.netPct}% / ${m.cartographer.tierPct}% / ${m.cartographer.idrPct}% / ${m.cartographer.pairsPct}% |`);
P(`| Examiner | section presence vs hand labels / quotes verbatim in the uploaded CV | ${m.examiner.presencePct}% / ${m.examiner.quoteVerbatimPct}% |`);
P(`| Postmaster | deadline answers: date / status / day count vs cycles.json | ${m.postmaster.datePct}% / ${m.postmaster.statusPct}% / ${m.postmaster.daysPct}% (${m.postmaster.deadlineAsked - m.postmaster.undatedAsked} dated turns; undated schemes hedged ${m.postmaster.undatedHedged}/${m.postmaster.undatedAsked}) |`);
P(`| Postmaster | gap question grounded / counts question answered with the Inspector counts | ${m.postmaster.gapsGroundedPct}% / ${m.postmaster.countsPct}% |`);
P(`| Cross-agent | Planner covers Inspector gaps / Telegraphist actions subset of Planner / chat deadline == Telegraphist / SSE == tab | ${m.consistency.plannerCoversInspectorPct}% / ${m.consistency.telegraphActionsPct}% / ${m.consistency.deadlineAgreePct}% / ${m.consistency.sseVsTabPct}% |`);
P();
P("Sets: cv50 is tuned-against, holdout2 is independent. Inspector by set: " + Object.entries(m.inspector.bySet).map(([k, v]: [string, Any]) => `${k} ${v.n} checks, strict ${pctS(v.strict, v.n)}%, accepted ${pctS(v.accepted, v.n)}%`).join("; ") + ".");
P();
P("## Per-agent detail and failure categories");
P();
P("### Flow (dossier built from the answered flow vs hand-built expected dossier)");
P("Field mismatches: " + JSON.stringify(m.flow.dossierFieldMismatches) + ".");
P("Question ids asked: " + JSON.stringify(m.flow.questionIdsAsked) + ".");
P();
P("### Inspector");
P(`Top wrong rules: ${JSON.stringify(m.inspector.topRuleErrors)}. Over-confident verdicts ('met' where only 'unknown' is defensible): ${m.inspector.overConfident}. By scheme: ${JSON.stringify(m.inspector.byScheme)}.`);
P();
P("### Planner");
P(`Flow: required ${m.planner.flow.mustHave}, found ${m.planner.flow.mustHaveFound}. Phantom ${m.planner.flow.phantom} (${JSON.stringify(m.planner.flow.phantomItems)}). Contradicts Inspector: ${m.planner.flow.contradictsInspector}. Duplicates: ${m.planner.flow.duplicates}. Invented lead times: ${m.planner.flow.leadTimeInvented}. Ordering: verdict order (blocker-after-lower-severity violations ${m.planner.handLabelled30.blockerFirstViolations}).`);
P();
P("### Telegraphist");
P(`Status wrong: ${JSON.stringify(m.telegraphist.statusWrongKinds)}. Oracle (spec 0.13 item 10, W10 M4): a close date alone is 'open' only within 120 days of the close; further out it is 'unconfirmed' and the real close date is still a dated stop ('opening date not published'). Slack/prepDays arithmetic ${m.telegraphist.slackIdentityOk}/${m.telegraphist.slackIdentityN}. Client path == server path ${m.telegraphist.clientVsServerPct}%. Invented dates for unannounced schemes: ${m.telegraphist.inventedDates.length}. Per 'today': ${JSON.stringify(m.telegraphist.byToday)}.`);
P();
P("### Cartographer");
P(`Cost table arithmetic exact for ${m.cartographer.entries} entries. FX spread per currency (%): ${JSON.stringify(Object.fromEntries(Object.entries(m.cartographer.fxSpread).map(([k, v]: [string, Any]) => [k, v.spreadPct])))}. SSE cost rows: ${m.cartographer.sseRows}, numbers inside rows ${m.cartographer.sseRowsWithDigits}. Currency strings in the SSE cartographer payload: ${m.cartographer.inventedFigureCount}. Funding-profile mismatches vs cost table: ${JSON.stringify(m.cartographer.fundingProfile.mismatches)}. Focus schemes exercised: ${m.cartographer.focusSchemesTested}.`);
P();
P("### Examiner");
P(`Language section Checked although the CV states no test: ${m.examiner.falsePos.length}. Quotes found only in server-appended lines: ${m.examiner.serverQuoteOnlyInEnriched}/${m.examiner.quotes}.`);
P();
P("### Postmaster");
P(`Gap question generic ${m.postmaster.gapsGeneric}/${m.postmaster.gapsAsked}, counts question generic ${m.postmaster.countsGenericReply}/${m.postmaster.countsAsked}. Percent/eligibility claims: ${m.postmaster.noPct}. Reply dates not in cycles.json: ${m.postmaster.invented.length}.`);
P();
P("## Bugs");
P();
P("Open bugs from the harness (this run):");
P();
P("| id | agent | severity | count | title | repro |");
P("|---|---|---|---|---|---|");
if (!(A.bugs as Any[]).length) P("| none | | | | | |");
for (const b of A.bugs as Any[]) P(`| ${b.id} | ${b.agent} | ${b.severity} | ${f(b.count)} | ${b.title.replace(/\|/g, "/")} | ${b.repro.replace(/\|/g, "/").slice(0, 330)} |`);
P();
P("UI bugs filed in W8, status after W9/W10 (verified by the Playwright rows named):");
P();
P("| id | severity | title | status |");
P("|---|---|---|---|");
P("| B-UI-MASCOT-OVERLAP | Medium | Mascot speech bubble covered 'Delegate to team' and intercepted clicks | fixed W9; verified by W09 and every journey (real click, no dispatchEvent) |");
P("| B-PDP-ACCOUNT-REMAINS | Medium | 'Delete my data' left the users.json record and a valid session | fixed W9/W10; verified by C07b, W01-W06 |");
P("| B-DOC-RERUN-DRAFT | Low | 'Rerun' returned an empty editor | fixed W9; verified by C08 / R60 (second POST, draft kept) |");
P("| B-TAB-DEFAULT-TODAY | Low | Office tabs used DEFAULT_TODAY 2026-08-28 | fixed W9 (getToday) |");
P("| B-TELE-NOOPEN (title) | n/a | Old title 'future close date reported unconfirmed, shown as a last-cycle reference stop' no longer applies after W10 M4; oracle updated to spec 0.13 item 10 (close date alone = open only within 120 days; Chevening on 2026-04-21/22 = unconfirmed with the real close date shown as 'opening date not published') | closed: Telegraphist status / dated stops / days-left / client vs server all 100% against the updated oracle |");
P("| B-MAP-PIN-OCCLUDED (found W10 QA) | Medium | /map on mobile 390x844: the Chevening pin centre was covered by the DAAD pin / map layer, so a real tap selected another scheme | closed: fixed by UI Designer (frontend/lib/pin-layout.ts collision-free placement + leader lines, 4:3 phone stage); verified by R30 (real tap + every pin centre uncovered) on 390x844 and 1280x900, a11y-and-viewports (chromium), and a QA probe: 0 overlaps / 0 covered pins in the default view, after selecting each of 15 pins (0 pins moved) and zoomed in; layout identical after a resize round-trip |");
P();
P("Severity rubric: High = a wrong fact shown as truth; Medium = invented-but-labelled content or two agents contradicting each other; Low = cosmetic or latent.");
P();
P("## Coverage matrix");
P();
P(`Inventory read from code: every page under frontend/app, all api routes, every interactive component, plus the W9/W10 features. Browsers: chromium desktop 1280x900 for every row; rows with a mobile column also ran at 390x844 touch (E2E_MOBILE=1). Playwright result sources: new specs desktop ${desk.length} tests, mobile ${mob.length}, existing features suite ${exist.length}.`);
P();
P(`**Totals: rows ${total}, tested ${tested}, passed ${passed}${carried ? ` (incl. ${carried} carried, not re-run)` : ""}, failed ${failed}, blocked ${blocked}, untested ${untested}.**`);
if (browsers.length) {
  P();
  P("Cross-browser regression (projects chromium, firefox, webkit; workers=1, one engine at a time): " + browsers.map((b) => `${b.file}: ${b.passed}/${b.n} passed${b.skipped ? `, ${b.skipped} skipped` : ""}${b.failed.length ? `, failed: ${b.failed.map((x) => x.title.slice(0, 80) + " (" + x.err.slice(0, 120) + ")").join("; ")}` : ""}`).join(" | ") + ".");
}
P();
P("| id | kind | feature | route / component | desktop | mobile | tests | gap / note |");
P("|---|---|---|---|---|---|---|---|");
for (const r of matrix) P(`| ${r.id} | ${r.kind} | ${r.feature.replace(/\|/g, "/")} | ${r.where.replace(/\|/g, "/")} | ${r.desktop.st} | ${r.mobileRes.st} | ${r.tests.map((t) => t.replace(/\\/g, "")).join("; ").slice(0, 90).replace(/\|/g, "/")} | ${(!okRow(r) ? r.desktop.detail + (r.mobileRes.st === "fail" || r.mobileRes.st === "untested" ? " / mobile: " + r.mobileRes.detail : "") : r.note ?? "").replace(/\|/g, "/").slice(0, 300)} |`);
P();
P("### Non-passing rows");
if (nonPass.length === 0) P("none");
for (const r of nonPass) P(`- ${r.id} ${r.feature}: desktop ${r.desktop.st}${r.mobileRes.st !== "n/a" ? `, mobile ${r.mobileRes.st}` : ""}. ${r.desktop.detail.slice(0, 300)}${r.mobileRes.st === "fail" || r.mobileRes.st === "untested" ? " / mobile: " + r.mobileRes.detail.slice(0, 200) : ""}`);
P();
P("### Failing Playwright tests (all runs)");
const extra = [...desk, ...mob.map((t) => ({ ...t, title: "(mobile) " + t.title })), ...exist].filter((t) => t.status !== "passed" && t.status !== "skipped");
if (extra.length === 0) P("none");
for (const t of extra) P(`- ${t.title.slice(0, 120)}: ${t.status}: ${t.err}`);
writeFileSync(path.join(OUT, "accuracy-agents-e2e.md"), L.join("\n"));
writeFileSync(path.join(OUT, "accuracy-agents-e2e-coverage.json"), JSON.stringify({ totals: { total, tested, passed, failed, blocked, untested }, rows: matrix.map((r) => ({ id: r.id, kind: r.kind, feature: r.feature, where: r.where, desktop: r.desktop.st, mobile: r.mobileRes.st, detail: r.desktop.detail, mobileDetail: r.mobileRes.detail, note: r.note ?? null })) }, null, 1));
console.log({ total, tested, passed, failed, blocked, untested, desk: desk.length, mob: mob.length, exist: exist.length });
