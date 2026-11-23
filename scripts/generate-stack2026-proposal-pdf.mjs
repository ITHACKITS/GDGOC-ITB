import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");

function imgDataUri(relPath) {
  const abs = resolve(ROOT, relPath);
  if (!existsSync(abs)) {
    throw new Error(`Missing required image asset: ${relPath}`);
  }
  const buf = readFileSync(abs);
  const ext = relPath.endsWith(".svg") ? "image/svg+xml" : "image/png";
  return `data:${ext};base64,${buf.toString("base64")}`;
}

function readInlineSvg(relPath, extraAttrs = "") {
  const abs = resolve(ROOT, relPath);
  if (!existsSync(abs)) {
    throw new Error(`Missing required SVG asset: ${relPath}`);
  }
  let svg = readFileSync(abs, "utf8").trim();
  svg = svg.replace(/^<\?xml[^>]*\?>\s*/i, "");
  if (extraAttrs) {
    svg = svg.replace("<svg ", `<svg ${extraAttrs} `);
  }
  return svg;
}

async function loadGoogleSansInlineCss() {
  const cachePath = resolve(
    ROOT,
    ".claude/handoff/stack-2026-proposal/google-sans-inline.css",
  );
  if (existsSync(cachePath)) {
    const cached = readFileSync(cachePath, "utf8");
    if (cached.includes("data:font/woff2;base64,")) {
      return cached;
    }
  }

  const cssUrl =
    "https://fonts.googleapis.com/css2?family=Google+Sans:ital,wght@0,400;0,500;0,700;1,400&family=Google+Sans+Mono:wght@400;500&display=swap";
  const ua =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  const res = await fetch(cssUrl, { headers: { "User-Agent": ua } });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google Sans CSS: HTTP ${res.status}`);
  }
  let cssText = await res.text();
  const urlMatches = [...cssText.matchAll(/url\((https:\/\/[^)]+\.woff2)\)/g)];
  const uniqueUrls = [...new Set(urlMatches.map((m) => m[1]))];
  console.log(`Downloading ${uniqueUrls.length} Google Sans WOFF2 font binaries...`);

  for (const fontUrl of uniqueUrls) {
    const fRes = await fetch(fontUrl, { headers: { "User-Agent": ua } });
    if (!fRes.ok) {
      throw new Error(`Failed to fetch font binary ${fontUrl}: HTTP ${fRes.status}`);
    }
    const buf = Buffer.from(await fRes.arrayBuffer());
    const dataUri = `data:font/woff2;base64,${buf.toString("base64")}`;
    cssText = cssText.split(fontUrl).join(dataUri);
  }

  mkdirSync(dirname(cachePath), { recursive: true });
  writeFileSync(cachePath, cssText, "utf8");
  return cssText;
}

const IMG = {
  hero: imgDataUri("docs/screenshots/01-landing-hero.png"),
  cvDrop: imgDataUri("docs/screenshots/04-start-cv-folder.png"),
  office3d: imgDataUri("docs/screenshots/06-agent-office-3d.png"),
  officePicker: imgDataUri("docs/screenshots/07-agent-office-picker.png"),
  tabsCheck: imgDataUri("docs/screenshots/08-scholarship-detail-tabs.png"),
  docReview: imgDataUri("docs/screenshots/09-document-review-workbench.png"),
  koiPond: imgDataUri("docs/screenshots/10-plans-koi-pond.png"),
  worldMap: imgDataUri("docs/screenshots/12-world-map-atlas.png"),
  adminDesk: imgDataUri("docs/screenshots/14-admin-dashboard.png"),
  sourceAtlas: imgDataUri("docs/screenshots/16-about-source-atlas.png"),
};

const ICON_SVG_RAW = readInlineSvg("frontend/app/icon.svg");

function compassIcon(px) {
  return ICON_SVG_RAW.replace(
    "<svg ",
    `<svg width="${px}" height="${px}" style="display:block; flex:0 0 auto;" `,
  );
}

const DIAGRAMS = {
  fig1: imgDataUri(
    ".claude/handoff/stack-2026-proposal/diagrams/fig1-survey-readiness.png",
  ),
  fig2: imgDataUri(
    ".claude/handoff/stack-2026-proposal/diagrams/fig2-overseas-workflow.png",
  ),
  fig3: imgDataUri(
    ".claude/handoff/stack-2026-proposal/diagrams/fig3-architecture-sse.png",
  ),
  fig4: imgDataUri(
    ".claude/handoff/stack-2026-proposal/diagrams/fig4-governance-loop.png",
  ),
};

function coverWavesSvg() {
  return `
  <svg class="cover-bg-svg" viewBox="0 0 794 1123" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <!-- Soft sky-blue outer translucent sweep across top & right -->
    <path d="M0,0 L794,0 L794,760 C720,695 660,590 648,445 C636,295 572,188 455,112 C345,42 195,28 0,58 Z" fill="#C8DFF4" fill-opacity="0.34" />
    <!-- Mid ocean-blue sweeping curve top-right into lower-right -->
    <path d="M185,0 L794,0 L794,685 C730,615 690,505 678,370 C665,228 602,132 480,68 C395,24 295,10 185,0 Z" fill="#6BA8DC" fill-opacity="0.40" />
    <!-- Primary pelagic blue ribbon arc -->
    <path d="M340,0 L794,0 L794,560 C742,485 712,382 698,275 C684,165 620,86 508,34 C455,10 398,2 340,0 Z" fill="#1B6CA8" fill-opacity="0.88" />
    <!-- Seafoam teal accent ribbon gliding along the inner curve -->
    <path d="M435,0 L794,0 L794,455 C754,395 732,310 720,225 C706,128 648,58 552,18 C515,4 475,0 435,0 Z" fill="#147A6F" fill-opacity="0.72" />
    <!-- Deep harbour-navy crowning sweep top-right -->
    <path d="M510,0 L794,0 L794,340 C764,282 746,214 734,148 C722,82 678,34 602,8 C572,-1 540,0 510,0 Z" fill="#07111F" fill-opacity="0.96" />
    <!-- Lower-right soft translucent wave anchor behind bottom badge -->
    <path d="M794,720 C735,792 676,888 612,965 C558,1030 492,1084 415,1123 L794,1123 Z" fill="#C8DFF4" fill-opacity="0.42" />
    <path d="M794,812 C742,882 692,956 626,1022 C580,1068 532,1102 480,1123 L794,1123 Z" fill="#6BA8DC" fill-opacity="0.34" />
    <path d="M794,915 C750,972 706,1024 646,1072 C614,1096 582,1112 552,1123 L794,1123 Z" fill="#1B6CA8" fill-opacity="0.22" />
    <!-- Subtle top-left horizon hairline accent -->
    <path d="M0,48 C145,22 295,28 430,86" fill="none" stroke="#6BA8DC" stroke-width="1.6" stroke-opacity="0.55" />
    <path d="M0,62 C152,36 305,46 445,108" fill="none" stroke="#147A6F" stroke-width="1.1" stroke-opacity="0.35" />
  </svg>`;
}

function interiorHeader(statusLabel) {
  return `
  <header class="page-wave-header">
    <svg class="wave-svg-top" viewBox="0 0 794 84" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M0,0 L794,0 L794,54 C670,78 525,36 392,58 C258,80 124,42 0,66 Z" fill="#C8DFF4" fill-opacity="0.44" />
      <path d="M0,0 L794,0 L794,42 C664,62 532,24 388,46 C246,68 118,30 0,52 Z" fill="#8AB8E6" fill-opacity="0.40" />
      <path d="M0,0 L794,0 L794,28 C668,46 538,14 396,34 C252,54 126,18 0,38 Z" fill="#5A98D6" fill-opacity="0.36" />
    </svg>
    <div class="hdr-brand">
      ${compassIcon(32)}
      <span class="hdr-wordmark">OVERSEAS</span>
    </div>
    <div class="hdr-pill">
      <span class="hdr-pill-kicker">STACK 2026 · Case 1</span>
      <span class="hdr-pill-sep">|</span>
      <strong class="hdr-pill-page">${statusLabel}</strong>
    </div>
  </header>`;
}

function interiorFooter(pageNum) {
  return `
  <footer class="page-wave-footer">
    <svg class="wave-svg-bottom" viewBox="0 0 794 58" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M0,58 L794,58 L794,14 C664,-2 536,34 398,16 C260,-2 132,32 0,14 Z" fill="#C8DFF4" fill-opacity="0.44" />
      <path d="M0,58 L794,58 L794,24 C662,10 532,42 396,26 C258,10 130,42 0,24 Z" fill="#8AB8E6" fill-opacity="0.40" />
      <path d="M0,58 L794,58 L794,35 C664,24 536,50 398,36 C262,22 134,48 0,34 Z" fill="#5A98D6" fill-opacity="0.34" />
    </svg>
    <div class="ftr-page-num">${pageNum}</div>
  </footer>`;
}

function twinMockupPair({
  leftImg,
  leftRoute,
  leftAlt,
  leftPos = "top center",
  rightImg,
  rightRoute,
  rightAlt,
  rightPos = "top center",
  heightMm,
  captionHtml,
}) {
  return `
  <figure class="mockup-block">
    <div class="mockup-pair">
      <div class="device-bezel">
        <div class="bezel-bar">
          <span class="bezel-dots"><i></i><i></i><i></i></span>
          <span class="bezel-url">${leftRoute}</span>
        </div>
        <img src="${leftImg}" alt="${leftAlt}" style="height:${heightMm}mm; object-position:${leftPos};" />
      </div>
      <div class="device-bezel">
        <div class="bezel-bar">
          <span class="bezel-dots"><i></i><i></i><i></i></span>
          <span class="bezel-url">${rightRoute}</span>
        </div>
        <img src="${rightImg}" alt="${rightAlt}" style="height:${heightMm}mm; object-position:${rightPos};" />
      </div>
    </div>
    <figcaption class="fig-caption">${captionHtml}</figcaption>
  </figure>`;
}

function buildHtml(googleSansCss) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Overseas: STACK 2026 Semifinal Proposal (Team digendongtitut)</title>
<style>
  ${googleSansCss}

  @page {
    size: A4 portrait;
    margin: 0;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  html, body {
    width: 210mm;
    background: #FFFFFF;
    color: #1E293B;
    font-family: "Google Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 9.6pt;
    line-height: 1.30;
  }

  .page {
    width: 210mm;
    height: 297mm;
    position: relative;
    overflow: hidden;
    background: #FFFFFF;
    page-break-after: always;
    break-after: page;
  }

  .page:last-of-type {
    page-break-after: auto;
    break-after: auto;
  }

  /* ===================================================================== */
  /* COVER PAGE (PAGE 1): MLAKU-INSPIRED OVERSEAS MARITIME COVER           */
  /* ===================================================================== */
  .cover-bg-svg {
    position: absolute;
    inset: 0;
    width: 210mm;
    height: 297mm;
    display: block;
    z-index: 1;
    pointer-events: none;
  }

  .cover-left {
    position: absolute;
    top: 20mm;
    left: 20mm;
    width: 112mm;
    z-index: 4;
    display: flex;
    flex-direction: column;
  }

  .cover-kicker {
    font-size: 10.2pt;
    font-weight: 700;
    color: #0D253F;
    letter-spacing: 0.01em;
    line-height: 1.25;
    width: 132mm;
    white-space: nowrap;
    margin-bottom: 13mm;
  }

  .cover-brand-lockup {
    display: flex;
    align-items: center;
    gap: 11px;
    margin-bottom: 6.5mm;
  }

  .cover-logo-wrap {
    filter: drop-shadow(0 6px 14px rgba(7, 17, 31, 0.16));
  }

  .cover-brand-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .cover-brand-name {
    font-size: 13pt;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: #0D253F;
    line-height: 1.1;
  }

  .cover-brand-sub {
    font-size: 8.2pt;
    font-weight: 500;
    color: #1B6CA8;
    letter-spacing: 0.03em;
  }

  .cover-title {
    font-size: 20.5pt;
    font-weight: 700;
    line-height: 1.18;
    color: #0D253F;
    max-width: 112mm;
    margin-bottom: 7mm;
  }

  .cover-divider {
    width: 34mm;
    height: 2.6px;
    background: linear-gradient(90deg, #1B6CA8 0%, #147A6F 100%);
    border-radius: 2px;
    margin-bottom: 8mm;
  }

  .cover-team-block {
    max-width: 90mm;
    display: flex;
    flex-direction: column;
    gap: 1.6mm;
  }

  .cover-team-heading {
    font-size: 10.6pt;
    font-weight: 700;
    color: #0D253F;
    margin-bottom: 1mm;
  }

  .cover-member-list {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 1.4mm;
    font-size: 10pt;
    line-height: 1.32;
    color: #1E293B;
    margin-bottom: 4.5mm;
  }

  .cover-member-leader {
    font-style: italic;
    color: #1B6CA8;
    font-weight: 500;
  }

  .cover-meta-line {
    font-size: 8.9pt;
    line-height: 1.42;
    color: #334155;
  }

  .cover-meta-line strong {
    color: #0D253F;
  }

  .cover-meta-line code {
    font-family: "Google Sans Mono", Consolas, monospace;
    font-size: 8.2pt;
    background: #EFF6FC;
    color: #0D253F;
    padding: 1px 4px;
    border-radius: 3px;
  }

  .cover-org-line {
    margin-top: 4.5mm;
    font-size: 9.6pt;
    font-weight: 700;
    color: #0D253F;
    letter-spacing: 0.02em;
  }

  .cover-medallion-upper {
    position: absolute;
    width: 76mm;
    height: 76mm;
    top: 66mm;
    right: -4mm;
    border-radius: 50%;
    overflow: hidden;
    border: 4px solid #FFFFFF;
    box-shadow: 0 10px 26px rgba(7, 17, 31, 0.16);
    background: #07111F;
    z-index: 3;
  }

  .cover-medallion-lower {
    position: absolute;
    width: 108mm;
    height: 108mm;
    top: 132mm;
    right: -10mm;
    border-radius: 50%;
    overflow: hidden;
    border: 5px solid #FFFFFF;
    box-shadow: 0 14px 32px rgba(7, 17, 31, 0.20);
    background: #07111F;
    z-index: 2;
  }

  .cover-medallion-upper img,
  .cover-medallion-lower img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center center;
    display: block;
  }

  .cover-year-quarter {
    position: absolute;
    left: 0;
    bottom: 0;
    width: 52mm;
    height: 52mm;
    z-index: 5;
    line-height: 0;
  }

  .cover-year-quarter svg {
    display: block;
  }

  .cover-bottom-pill {
    position: absolute;
    bottom: 11mm;
    right: 14mm;
    z-index: 5;
    background: #FFFFFF;
    border: 1px solid #D5E4F3;
    border-radius: 999px;
    padding: 5px 15px 5px 8px;
    box-shadow: 0 6px 18px rgba(7, 17, 31, 0.12);
    display: inline-flex;
    align-items: center;
    gap: 9px;
  }

  .cover-pill-brand {
    font-size: 9pt;
    font-weight: 700;
    letter-spacing: 0.13em;
    color: #0D253F;
  }

  .cover-pill-div {
    width: 1px;
    height: 16px;
    background: #CBD5E1;
  }

  .cover-pill-event {
    font-size: 8.4pt;
    font-weight: 700;
    color: #1B6CA8;
  }

  /* ===================================================================== */
  /* INTERIOR PAGES (PAGES 2-14): LAYERED OCEAN-WAVE HEADER & FOOTER       */
  /* ===================================================================== */
  .page-wave-header {
    position: absolute;
    top: 0;
    left: 0;
    width: 210mm;
    height: 22mm;
    z-index: 2;
  }

  .wave-svg-top {
    position: absolute;
    top: 0;
    left: 0;
    width: 210mm;
    height: 22mm;
    display: block;
  }

  .hdr-brand {
    position: absolute;
    left: 14mm;
    top: 3.5mm;
    display: flex;
    align-items: center;
    gap: 7px;
    z-index: 3;
  }

  .hdr-wordmark {
    font-size: 9.6pt;
    font-weight: 700;
    letter-spacing: 0.15em;
    color: #0D253F;
  }

  .hdr-pill {
    position: absolute;
    right: 14mm;
    top: 4.5mm;
    z-index: 3;
    background: rgba(255, 255, 255, 0.94);
    border: 1px solid #C8DFF4;
    border-radius: 999px;
    padding: 3px 11px;
    font-size: 7.5pt;
    line-height: 1.2;
    color: #0D253F;
    box-shadow: 0 2px 6px rgba(13, 37, 63, 0.06);
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .hdr-pill-kicker {
    color: #475569;
    font-weight: 500;
  }

  .hdr-pill-sep {
    color: #CBD5E1;
  }

  .hdr-pill-page {
    color: #0D253F;
    font-weight: 700;
  }

  .page-wave-footer {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 210mm;
    height: 15mm;
    z-index: 2;
  }

  .wave-svg-bottom {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 210mm;
    height: 15mm;
    display: block;
  }

  .ftr-page-num {
    position: absolute;
    bottom: 3.8mm;
    left: 0;
    right: 0;
    text-align: center;
    font-family: "Google Sans", sans-serif;
    font-size: 9.8pt;
    font-weight: 700;
    color: #0D253F;
    z-index: 3;
  }

  .sheet-inner {
    position: absolute;
    top: 24.5mm;
    bottom: 18.5mm;
    left: 21mm;
    right: 21mm;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: 4.5px;
    z-index: 3;
  }

  /* ===================================================================== */
  /* ACADEMIC TYPOGRAPHY, MLAKU OCEAN TABLES, DIAGRAMS & MOCKUPS           */
  /* ===================================================================== */
  h1.sec-title {
    font-family: "Google Sans", sans-serif;
    font-size: 13pt;
    font-weight: 700;
    color: #0D253F;
    line-height: 1.18;
    padding-bottom: 2.5px;
    border-bottom: 1.2px solid #D7E8F9;
    margin-bottom: 1px;
  }

  h2.sub-title {
    font-family: "Google Sans", sans-serif;
    font-size: 10pt;
    font-weight: 700;
    color: #1B6CA8;
    line-height: 1.2;
    margin-top: 2px;
  }

  p.prose {
    font-size: 9.05pt;
    line-height: 1.26;
    color: #1E293B;
    text-align: justify;
  }

  p.prose-sm {
    font-size: 8.6pt;
    line-height: 1.24;
    color: #1E293B;
    text-align: justify;
  }

  p.prose-xs {
    font-size: 7.95pt;
    line-height: 1.20;
    color: #1E293B;
    text-align: justify;
  }

  table.mlaku-tbl {
    width: 100%;
    border-collapse: collapse;
    font-size: 7.75pt;
    line-height: 1.18;
    color: #1E293B;
  }

  table.mlaku-tbl th,
  table.mlaku-tbl td {
    border: 1px solid #94A3B8;
    padding: 3.2px 5.5px;
    vertical-align: top;
    text-align: left;
  }

  table.mlaku-tbl th {
    background: #D7E8F9;
    color: #0D253F;
    font-weight: 700;
  }

  table.mlaku-tbl.tbl-soft th {
    background: #E8F1FB;
  }

  table.mlaku-tbl.tbl-dense {
    font-size: 7.25pt;
    line-height: 1.14;
  }

  table.mlaku-tbl.tbl-dense th,
  table.mlaku-tbl.tbl-dense td {
    padding: 2.3px 4.8px;
  }

  table.mlaku-tbl.tbl-compact {
    font-size: 6.95pt;
    line-height: 1.10;
  }

  table.mlaku-tbl.tbl-compact th,
  table.mlaku-tbl.tbl-compact td {
    padding: 2.0px 4.2px;
  }

  td.key-col {
    background: #F4F8FD;
    font-weight: 700;
    color: #0D253F;
  }

  .note-box {
    background: #F5F9FE;
    border: 1px solid #BFD7F0;
    border-radius: 6px;
    padding: 5px 8px;
    font-size: 8.0pt;
    line-height: 1.22;
    color: #1E293B;
    text-align: justify;
  }

  .two-col {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }

  .three-col {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }

  .three-col p.prose-xs {
    text-align: left;
  }

  .panel-box {
    border: 1px solid #CBD5E1;
    border-radius: 6px;
    padding: 4.5px 7px;
    background: #FFFFFF;
  }

  .panel-box.panel-tint {
    background: #F8FBFF;
    border-color: #C8DFF4;
  }

  .panel-box.panel-warm {
    background: #FDFBF5;
    border-color: #E2D5B5;
  }

  .panel-title {
    font-size: 8.3pt;
    font-weight: 700;
    color: #0D253F;
    margin-bottom: 2px;
  }

  /* High-DPI Diagram Figure Wrapper */
  .diagram-figure {
    border: 1px solid #D5E4F3;
    border-radius: 8px;
    background: #FFFFFF;
    padding: 4px 6px 3.5px 6px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .diagram-img {
    width: 100%;
    height: auto;
    display: block;
    object-fit: contain;
  }

  .fig-caption {
    font-size: 7.45pt;
    line-height: 1.18;
    color: #334155;
    text-align: center;
    margin-top: 3px;
  }

  /* MLAKU-Style Dark-Bezel Twin Tablet/Browser Mockups */
  .mockup-block {
    display: flex;
    flex-direction: column;
    gap: 2.5px;
  }

  .mockup-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  .device-bezel {
    background: #0D1B2A;
    border-radius: 7px;
    padding: 3.5px 4px 4px 4px;
    box-shadow: 0 4px 10px rgba(7, 17, 31, 0.14);
    display: flex;
    flex-direction: column;
  }

  .bezel-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 3px 2.5px 3px;
  }

  .bezel-dots {
    display: inline-flex;
    gap: 2.5px;
  }

  .bezel-dots i {
    display: block;
    width: 3.8px;
    height: 3.8px;
    border-radius: 50%;
    background: #475569;
  }

  .bezel-url {
    font-family: "Google Sans Mono", Consolas, monospace;
    font-size: 6.1pt;
    color: #94A3B8;
    letter-spacing: 0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .device-bezel img {
    width: 100%;
    object-fit: cover;
    object-position: top center;
    display: block;
    border-radius: 3.5px;
    background: #07111F;
  }

  code {
    font-family: "Google Sans Mono", Consolas, monospace;
    font-size: 0.89em;
    background: #EFF5FB;
    padding: 0.5px 2.5px;
    border-radius: 2px;
    color: #0D253F;
  }

  ul.clean-list {
    padding-left: 13px;
    font-size: 7.55pt;
    line-height: 1.16;
    color: #1E293B;
  }

  ul.clean-list li {
    margin-bottom: 1.8px;
  }

  .formula-strip {
    background: #FFFFFF;
    border: 1px solid #CBD5E1;
    border-radius: 4px;
    padding: 3px 6px;
    font-family: "Google Sans Mono", Consolas, monospace;
    font-size: 7.0pt;
    color: #0D253F;
    margin: 2.5px 0;
  }

  .ref-list {
    display: flex;
    flex-direction: column;
    gap: 2.6px;
    font-size: 7.3pt;
    line-height: 1.15;
    color: #1E293B;
    text-align: left;
  }
</style>
</head>
<body>

<!-- ===================================================================== -->
<!-- PAGE 1: BESPOKE OVERSEAS COVER PAGE (EXCLUDED FROM 10-PAGE LIMIT)     -->
<!-- ===================================================================== -->
<section class="page page-cover" id="page-01" data-page="1">
  ${coverWavesSvg()}

  <div class="cover-left">
    <div class="cover-kicker">STACK 2026 Semifinal Proposal · Case 1: Smarter Campus and Learning</div>

    <div class="cover-brand-lockup">
      <div class="cover-logo-wrap">${compassIcon(68)}</div>
      <div class="cover-brand-text">
        <span class="cover-brand-name">OVERSEAS</span>
        <span class="cover-brand-sub">Rules First, AI Second · Scholarship Readiness</span>
      </div>
    </div>

    <h1 class="cover-title">Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner</h1>
    <div class="cover-divider"></div>

    <div class="cover-team-block">
      <div class="cover-team-heading">Team <code>digendongtitut</code>:</div>
      <ul class="cover-member-list">
        <li>Arya Bisma Putra Refman <span class="cover-member-leader">(Leader)</span></li>
        <li>Ica Zika Hamizah</li>
        <li>Ni'mah Fauziyyah Atok</li>
        <li>Aditya Reza Daffansyah</li>
      </ul>

      <div class="cover-meta-line"><strong>Repository:</strong> <code>https://github.com/ITHACKITS/GDGOC-ITB</code></div>
      <div class="cover-meta-line"><strong>Theme:</strong> <em>"Agent of the Ocean: Vibing Beyond the Code"</em></div>
      <div class="cover-meta-line"><strong>Snapshot:</strong> <code>2026.11.20-seed</code> · 184/184 Tests</div>
      <div class="cover-org-line">GDGoC ITB · STACK 2026 · Bandung, 2026</div>
    </div>
  </div>

  <!-- Dual Overlapping Circular Visual Medallions -->
  <div class="cover-medallion-upper">
    <img src="${IMG.office3d}" alt="Overseas 3D Isometric Agent Office" />
  </div>
  <div class="cover-medallion-lower">
    <img src="${IMG.hero}" alt="Overseas Moonlit Horizon Hero" />
  </div>

  <!-- Bottom-Left Deep Harbour Navy Quarter-Circle -->
  <div class="cover-year-quarter">
    <svg viewBox="0 0 196 196" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-label="Year 2026">
      <path d="M0,196 L0,10 A186,186 0 0,1 186,196 Z" fill="#07111F" />
      <path d="M0,196 L0,24 A172,172 0 0,1 172,196" fill="none" stroke="#1B6CA8" stroke-width="1.8" stroke-opacity="0.45" />
      <text x="26" y="128" transform="rotate(-90 26 128)" fill="#93C5FD" font-family="Google Sans, sans-serif" font-size="11.5" font-weight="700" letter-spacing="4.2">YEAR</text>
      <text x="50" y="122" fill="#5BB5E5" font-family="Google Sans, sans-serif" font-size="48" font-weight="700" letter-spacing="-1">20</text>
      <text x="50" y="168" fill="#38BDF8" font-family="Google Sans, sans-serif" font-size="48" font-weight="700" letter-spacing="-1">26</text>
    </svg>
  </div>

  <!-- Bottom-Right Clean White Rounded Pill Badge -->
  <div class="cover-bottom-pill">
    ${compassIcon(28)}
    <span class="cover-pill-brand">OVERSEAS</span>
    <span class="cover-pill-div"></span>
    <span class="cover-pill-event">STACK 2026 · GDGoC ITB</span>
  </div>
</section>

<!-- ===================================================================== -->
<!-- PAGE 2 (CONTENT PAGE 1 OF 10): SECTION 1. PROJECT & TEAM IDENTITY     -->
<!-- ===================================================================== -->
<section class="page" id="page-02" data-page="2">
  ${interiorHeader("Content Page 1 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">1. Project and Team Identity</h1>

    <h2 class="sub-title">1.1 Project, Case, and Registered Team Responsibilities</h2>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:24%;">Identity Attribute</th>
          <th>Verified Submission Detail &amp; Workstream Ownership</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Project Title</td>
          <td><strong>Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner</strong></td>
        </tr>
        <tr>
          <td class="key-col">Team Name &amp; Case</td>
          <td><code>digendongtitut</code> · <strong>Case 1: Smarter Campus and Learning</strong> (Addressing the first challenge problem on Handbook p. 4: <em>"Fragmented scholarship and opportunity information"</em>)</td>
        </tr>
        <tr>
          <td class="key-col">Arya Bisma Putra Refman<br/>(Team Leader &amp; Backend Lead · <code>main</code>)</td>
          <td>Leads system architecture, backend services, the scholarship rules engine, core platform pages, and the admin verification workflow.</td>
        </tr>
        <tr>
          <td class="key-col">Ica Zika Hamizah<br/>(Research &amp; Interactive Frontend Lead · <code>branch: icaz</code>)</td>
          <td>Leads user research and scholarship data curation, designs the interactive multi-agent environment, and builds the conversational assistant interface.</td>
        </tr>
        <tr>
          <td class="key-col">Ni'mah Fauziyyah Atok<br/>(Brand, Visual Design &amp; Media Lead · <code>branch: ninim</code>)</td>
          <td>Leads brand identity, visual assets, accessibility review, and production of the Semifinal explanatory video.</td>
        </tr>
        <tr>
          <td class="key-col">Aditya Reza Daffansyah<br/>(Frontend Workspace &amp; QA Lead · <code>branch: dappen</code>)</td>
          <td>Builds the scholarship readiness workspace and specialist agent views, and leads automated testing and validation.</td>
        </tr>
        <tr>
          <td class="key-col">Repository &amp; Snapshot</td>
          <td><code>https://github.com/ITHACKITS/GDGOC-ITB</code> · Dataset <code>2026.11.20-seed</code> (SHA-256 <code>9084f564</code>) · 16 Vitest suites (184/184 passing)</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">1.2 Executive Summary and Direct Alignment with Case 1 (Handbook p. 4)</h2>
    <p class="prose">
      Page 4 of the STACK 2026 Handbook defines <strong>Case 1: Smarter Campus and Learning</strong> around digital solutions that reduce barriers in the student journey and names <strong>"Fragmented scholarship and opportunity information"</strong> as its first example problem for students, peer mentors, and campus organizations. UNESCO UIS and IIE Open Doors record roughly 59,000 to 62,828 Indonesian tertiary students enrolled abroad annually [21], [22], while Kemdiktisaintek PDDikti tracks over 9.3 to 10.7 million domestic university students [23] competing for selective postgraduate awards such as LPDP, which has funded 54,149 to 58,360 cumulative degree awardees since 2013 against tens of thousands of annual applicants [24].
    </p>
    <p class="prose">
      Applying for scholarships such as <strong>LPDP SHARE and STEM Industri Strategis</strong> [6], [7], <strong>Chevening</strong> [8], <strong>Fulbright Master's</strong> [9], <strong>Australia Awards</strong> [10], <strong>MEXT Research</strong> [11], and <strong>DAAD EPOS</strong> [12] requires satisfying coupled rules across <strong>seven readiness areas</strong>: <em>eligibility, academic standing, standardized tests, work experience, application documents, post-study commitments, and selection stages</em> [1]. In our online survey of <strong><em>N</em> = 54 Indonesian students (7–9 November 2026) [1]</strong>, <strong>69% (37/54)</strong> stated that requirements are scattered across websites, PDFs, and social media, <strong>65% (35/54)</strong> lacked reliable living-cost data, and <strong>48% (26/54)</strong> were confused by conversions such as GPA scales [19], 2-year language validity windows [2], and Chevening's 2,800-hour work threshold [3]. Passive blogs such as INDBeasiswa [4] and Mastersportal [5] leave applicants to self-audit manually, commercial consultancies charge Rp 5 million to Rp 25 million, and generic LLM chatbots frequently hallucinate policy thresholds or fabricated match percentages [31].
    </p>
    <p class="prose">
      <strong>Overseas</strong> turns fragmented scholarship rules into one auditable readiness workspace using a neuro-symbolic <strong>"Rules First, AI Second"</strong> architecture [31], [32]. On <code>/start</code>, after explicit consent under <strong>Indonesian UU PDP (Law No. 27/2022, Art. 20)</strong> [36], a student drops a CV (<code>PDF</code>, <code>DOCX</code>, <code>PNG/JPG/WEBP</code>, or <code>TXT</code>) or selects one of 7 synthetic demo dossiers. Our 3-tier local extraction cascade parses academic, language, and work facts at zero LLM token cost and asks only missing profile fields. Next, our exact-decimal deterministic rules engine evaluates <strong>68 encoded rules</strong> across <strong>13 predicate types</strong> for <strong>15 shipped scholarship schemes</strong> [6]–[20], returning 4-state verdicts (<code>Met</code>, <code>Partly met</code>, <code>Not met</code>, <code>Unknown</code>) with official portal links and transparent verification badges (<code>0 Verified</code> in seed mode). Inside our Three.js <strong>3D Agent Office (<code>/office</code>)</strong>, <code>Postmaster</code> orchestrates 6 domain specialists over a 2-wave batched Gemini 2.5 Flash SSE stream to populate a <strong>6-tab workspace</strong> (<em>Check, To do, Timeline, Costs, Documents, Community</em>), audit essays against rubrics, compare stipends against government living-cost benchmarks (UKVI, JASSO, DAAD) on a <strong>Natural Earth World Map (<code>/map</code>)</strong> [33]–[35], and archive saved plans locally in a <strong>WebGL Butterfly Koi Pond (<code>/plans</code>)</strong>.
    </p>

    <div class="note-box">
      <strong>Honesty and Verification Commitment (Handbook p. 4 &amp; p. 9 Rules 5–7):</strong> Overseas is a preparation workspace, not an official selection authority, and never outputs percentage match scores [31]. All 68 rules in our seed dataset are visibly badged <code>0 Verified</code> and governed by our <strong>§0.5 Effective Severity Cap</strong> so no unverified rule can issue a false hard rejection. We verify Overseas with <strong>184/184 passing automated tests</strong> today and a counterbalanced <strong>20-student synthetic-CV trial (9–14 Dec 2026)</strong> targeting <strong>&ge;50% shorter prep time</strong>, <strong>&ge;90% verdict agreement</strong>, and <strong>&lt;1 hour source-change flagging</strong>.
    </div>
  </div>
  ${interiorFooter(1)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 3 (CONTENT PAGE 2 OF 10): SECTION 2A. PROBLEM & SURVEY (N=54)    -->
<!-- ===================================================================== -->
<section class="page" id="page-03" data-page="3">
  ${interiorHeader("Content Page 2 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">2. Problem and User Analysis: Domain Complexity and Empirical Evidence</h1>

    <h2 class="sub-title">2.1 Macro Mobility Gap, Administrative Burden, and Primary Student Survey (N = 54) [1]</h2>
    <p class="prose-sm">
      In education policy, Herd and Moynihan [25] divide barriers facing scholarship applicants into three dimensions of <strong>administrative burden</strong>: <em>learning costs</em> (finding scattered ministerial and embassy eligibility clauses), <em>compliance costs</em> (converting GPA scales, aggregating work hours, and legalizing documents), and <em>psychological costs</em> (anxiety and self-disqualification under ambiguous rules). Sweller's <strong>Cognitive Load Theory</strong> [26] shows that cross-checking dozens of constraint tables saturates working memory with extraneous load, while Dynarski and Scott-Clayton [27] and Hoxby and Avery [29] demonstrate that eligibility complexity disproportionately deters qualified outer-province and first-generation candidates [23]. To make readiness computable without losing policy nuance, Overseas decomposes every scheme into <strong>seven coupled readiness areas</strong>, grounded in our <strong><em>N</em> = 54 Indonesian student survey (7–9 Nov 2026) [1]</strong> summarized in <strong>Figure 2.1</strong>.
    </p>

    <figure class="diagram-figure">
      <img class="diagram-img" data-diagram="fig1-survey-readiness" src="${DIAGRAMS.fig1}" alt="Primary Student Survey Barriers (N = 54, 7-9 Nov 2026) and Encoded Rule Severity Distribution Across Readiness Areas in data/dataset/rules.json (n = 68)" />
      <figcaption class="fig-caption"><strong>Figure 2.1.</strong> Primary Student Survey Barriers (<em>N</em> = 54, 7–9 Nov 2026) [1] and Encoded Rule Severity Distribution Across Readiness Areas in <code>data/dataset/rules.json</code> (<em>n</em> = 68) <em>(Source: Author's Analysis)</em>.</figcaption>
    </figure>

    <h2 class="sub-title">2.2 Multi-Constraint Scholarship Complexity Across Our 15 Official Portals ([6] to [20])</h2>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:21%;">Scholarship Scheme</th>
          <th style="width:11%;">Rules &amp; Tier</th>
          <th>Interacting Official Constraints and Edge Cases Audited in Overseas</th>
          <th style="width:15%;">Official Source</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">LPDP SHARE &amp; LPDP STEM Industri Strategis</td>
          <td><code>12 + 12 = 24</code><br/>Tier A</td>
          <td>WNI only; 9 tracks (<code>umum</code>, <code>umum_dosen</code>, <code>cpns_pns</code>, <code>pns_fungsional</code>, <code>tni_polri</code>, <code>afirmasi_papua</code>, <code>afirmasi_daerah</code>, <code>afirmasi_prasejahtera</code>, <code>afirmasi_disabilitas</code>); Umum age caps <strong>35</strong> (S2) / <strong>40</strong> (S3) on Dec 31 (up to <strong>42–50</strong> for affirmation/lecturers); Umum GPA <strong>3.00</strong> (S2) / <strong>3.25</strong> (S3) (<strong>2.50/3.00</strong> affirmation); Overseas IELTS <strong>6.5/7.0</strong> or iBT <strong>80/94</strong> valid &le;2 years from <code>2026-09-22</code> (waived by Unconditional LoA); Indonesia return service [2], [6], [7], [24].</td>
          <td>LPDP Kemenkeu RI [6], [7]</td>
        </tr>
        <tr>
          <td class="key-col">Chevening Scholarships (UK FCDO)</td>
          <td><code>10 rules</code><br/>Tier A</td>
          <td>Indonesian citizen residing in ODA country; no dual British citizenship or UK government employment link; S1 completed &ge;2 years before <code>2026-10-06</code> close; <strong>&ge;2,800 hours</strong> post-graduation work experience across &ge;24 months (up to 15 periods across full-time, part-time, voluntary, or internship roles); 3 UK master's choices; unconditional offer by <code>2027-07-08</code>; 2-year return commitment [3], [8].</td>
          <td>Chevening Portal [3], [8]</td>
        </tr>
        <tr>
          <td class="key-col">Fulbright Master's (AMINEF)</td>
          <td><code>10 rules</code><br/>Tier A</td>
          <td>Indonesian citizen residing in Indonesia (not US PR/citizen); S1 GPA <strong>&ge;3.00/4.00</strong>; baseline English <strong>TOEFL ITP 550, TOEFL iBT 80, IELTS 6.5, or Duolingo 125</strong> dated &lt;2 years before submission; 3 reference letters; J-1 two-year home-country residency commitment; active cycle deadline <code>2027-02-15 23:59 WIB</code> [9].</td>
          <td>AMINEF Indonesia [9]</td>
        </tr>
        <tr>
          <td class="key-col">Australia Awards &amp; LPDP-AAI Joint</td>
          <td><code>7 + 3 = 10</code><br/>Tier A &amp; B</td>
          <td><strong>Australia Awards</strong> [10] separates <code>goi</code>, <code>etg</code> (Equity Target Groups), and <code>non_targeted</code> tracks: Masters GPA <strong>2.90</strong> (<strong>2.75</strong> <code>etg</code>), PhD <strong>3.00</strong> (<strong>2.75</strong> <code>etg</code>); IELTS <strong>6.0</strong> (<strong>4.5</strong> Masters <code>etg</code>, <strong>6.5</strong> PhD <code>non_targeted</code>) valid on <code>2028-01-01</code>. Separate joint <strong>LPDP-Australia Awards</strong> [13] enforces GPA <strong>3.00</strong>, IELTS <strong>6.5</strong> (no band &lt;6.0), and max age <strong>42</strong> on Dec 31.</td>
          <td>Australia Awards ID [10], [13]</td>
        </tr>
        <tr>
          <td class="key-col">MEXT Research &amp; DAAD EPOS</td>
          <td><code>10 + 4 = 14</code><br/>Tier A</td>
          <td><strong>MEXT Research</strong> [11]: born on/after <code>1992-04-02</code>, Indonesia embassy GPA <strong>&ge;3.20/4.00</strong>, iBT <strong>72</strong> / IELTS <strong>5.5</strong> / JLPT <strong>N2</strong> issued on/after <code>2024-07-01</code> (ITP/Duolingo excluded), health certificate, no service bond, JPY 143k–145k/mo stipend. <strong>DAAD EPOS</strong> [12]: degree &le;6 years old, <strong>&ge;2 years</strong> relevant post-degree work experience.</td>
          <td>Embassy of Japan [11], DAAD [12]</td>
        </tr>
        <tr>
          <td class="key-col">7 Tier C Reference Schemes</td>
          <td><code>0 rules</code><br/>Tier C</td>
          <td><strong>Fulbright PhD</strong> [14], <strong>Manaaki NZ</strong> [15], <strong>Stipendium Hungaricum</strong> [16], <strong>Türkiye Bursları</strong> [17], <strong>Erasmus Mundus</strong> [18], <strong>GKS-U Korea</strong> (publishes CGPA equivalence table: <code>2.64/4.0</code>, <code>2.80/4.3</code>, <code>80/100</code>) [19], and <strong>Humphrey Fellowship</strong> [20].</td>
          <td>Official Portals [14]–[20]</td>
        </tr>
      </tbody>
    </table>

    <div class="note-box">
      <strong>Methodological Honesty Disclosure (Handbook p. 9 Rule 5):</strong> As reported in our Preliminary Abstract [1], the <em>N</em> = 54 online survey (7–9 Nov 2026) is a <strong>non-random convenience sample with self-reported responses</strong> across Indonesian student networks. Exact fractions (<code>37/54</code> = 69%, <code>35/54</code> = 65%, <code>26/54</code> = 48%) are reported transparently as directional problem validation rather than a national census.
    </div>
  </div>
  ${interiorFooter(2)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 4 (CONTENT PAGE 3 OF 10): SECTION 2B. PERSONAS & ALTERNATIVES    -->
<!-- ===================================================================== -->
<section class="page" id="page-04" data-page="4">
  ${interiorHeader("Content Page 3 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">2. Problem and User Analysis: Target Users and Competitive Landscape</h1>

    <h2 class="sub-title">2.3 Target User Personas Across the Case 1 Student Journey</h2>
    <p class="prose-sm">
      In direct alignment with <strong>Case 1: Smarter Campus and Learning</strong> (serving students, student organizations, peer mentors, and campus service users), Overseas supports three primary Indonesian applicant personas, each represented in our 7 synthetic demo dossiers on <code>/start</code>:
    </p>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:22%;">Target User Persona</th>
          <th style="width:26%;">Candidate Profile &amp; Target Schemes</th>
          <th style="width:25%;">Core Readiness Bottleneck Today</th>
          <th>How Overseas Solves Their Workflow</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Persona 1: High School Graduate / S1 Applicant</td>
          <td>18-year-old SMA graduate (mean report score 86/100, preparing first English exam) targeting <strong>GKS-U Korea</strong> [19], <strong>Stipendium Hungaricum</strong> [16], or <strong>Türkiye Bursları</strong> [17].</td>
          <td>Cannot tell how an 86/100 high school grade maps to GKS-U's <code>80/100</code> or <code>2.64/4.0</code> CGPA equivalence table [19] or when bilateral ministry routes open.</td>
          <td>Normalizes 100-point and 4.00 scales, distinguishes Tier C listing-only schemes from Tier A rule-encoded schemes, and builds a 12-month backward-scheduled prep timeline [30].</td>
        </tr>
        <tr>
          <td class="key-col">Persona 2: Final-Year University Undergraduate</td>
          <td>22-year-old S1 Informatics senior (GPA 3.48/4.00, TOEFL ITP 560, 8 months part-time internship) targeting <strong>LPDP SHARE/STEM</strong> [6], [7], <strong>Chevening</strong> [8], or <strong>Erasmus Mundus</strong> [18].</td>
          <td>Unsure whether TOEFL ITP 560 qualifies for overseas LPDP tracks and how part-time internship hours accumulate toward Chevening's 2,800-hour threshold [3], [8].</td>
          <td>Flags TOEFL ITP 560 as <code>Met</code> for domestic LPDP but <code>Not met</code> for overseas Master's (needs IELTS &ge;6.5 or iBT &ge;80); computes exact remaining work-hour deficit for Chevening; compares UKVI London (<code>GBP 1,529/mo</code>) vs. outer-UK (<code>GBP 1,171/mo</code>) costs [33].</td>
        </tr>
        <tr>
          <td class="key-col">Persona 3: Young Professional, Equity Applicant &amp; Peer Mentor</td>
          <td>26-year-old researcher or outer-province / affirmation applicant (3.2 yrs work, GPA 2.88–3.35) targeting <strong>LPDP Afirmasi</strong> [6], <strong>Australia Awards ETG</strong> [10], <strong>Fulbright</strong> [9], <strong>MEXT</strong> [11], or <strong>DAAD EPOS</strong> [12].</td>
          <td>Outer-province candidates often self-disqualify under general GPA floors (<code>3.00</code>) without realizing they satisfy affirmation/ETG floors (<code>2.50–2.75</code>) [6], [10], [29].</td>
          <td>Evaluates track-specific affirmation and ETG rules (<code>afirmasi_daerah</code>, <code>afirmasi_papua</code>, <code>etg</code>), checks essays and referee counts in <code>Examiner</code>, and lets campus peer mentors save up to 20 mentee plans locally in <code>/plans</code>.</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">2.4 Empirical Failure of Passive Directories and 8-Dimension Competitive Matrix</h2>
    <p class="prose-sm">
      In a randomized field experiment in <em>The Quarterly Journal of Economics</em>, Bettinger et al. [28] proved that providing students with <strong>passive financial-aid information directories alone produced zero statistically significant increase</strong> in application submission, whereas combining <strong>personalized eligibility calculation with guided filing assistance</strong> lifted submission and enrollment by 8 percentage points (~29% relative gain). Castleman and Page [30] similarly demonstrated that concrete, deadline-anchored task breakdowns reduce multi-stage application attrition. Existing tools fail to unify deterministic profile verification with actionable planning:
    </p>
    <table class="mlaku-tbl tbl-soft tbl-dense">
      <thead>
        <tr>
          <th style="width:22%;">Capability Dimension</th>
          <th style="width:14%;">INDBeasiswa [4]</th>
          <th style="width:14%;">Mastersportal [5]</th>
          <th style="width:15%;">Commercial Agencies</th>
          <th style="width:15%;">Generic LLM Chatbots</th>
          <th style="width:20%;">Overseas (<code>digendongtitut</code>)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">1. CV-Grounded Audit Across 7 Readiness Areas</td>
          <td>No (static blog articles only)</td>
          <td>Partial (degree and country filters)</td>
          <td>Manual review by human consultant</td>
          <td>Ad-hoc prompt replies; misses sub-clauses</td>
          <td><strong>Yes:</strong> 4-format local CV intake + 68 rules across 7 areas [6]–[13]</td>
        </tr>
        <tr>
          <td class="key-col">2. Deterministic Math &amp; Zero Hallucinated <code>%</code> Scores</td>
          <td>Not applicable</td>
          <td>Not applicable</td>
          <td>Depends on individual mentor</td>
          <td><strong>Fails:</strong> Intrinsic &amp; extrinsic hallucinations [31]; invents <code>%</code> odds</td>
          <td><strong>Yes:</strong> Exact-decimal TS rules engine + server regex honesty guard [32]</td>
        </tr>
        <tr>
          <td class="key-col">3. Direct Official URL Citation &amp; Verification Badge</td>
          <td>General link at bottom of post</td>
          <td>Summary pages often lag official updates</td>
          <td>Proprietary internal sheets</td>
          <td><strong>Fails:</strong> Omits or fabricates source URLs [31]</td>
          <td><strong>Yes:</strong> Rule ID, official URL, <code>asOf</code> date, and <code>0 Verified</code> badge</td>
        </tr>
        <tr>
          <td class="key-col">4. Outer-Province Equity &amp; Affirmation Track Rules</td>
          <td>Prose mentions only</td>
          <td>No Indonesian affirmation logic</td>
          <td>Primarily serves urban general tracks</td>
          <td>Conflates general and affirmation cut-offs</td>
          <td><strong>Yes:</strong> Encodes LPDP 9 criteria (<code>afirmasi_*</code>) &amp; Australia Awards <code>etg</code> [6], [10], [29]</td>
        </tr>
        <tr>
          <td class="key-col">5. Gap-to-Action Roadmap &amp; Cycle Timeline</td>
          <td>No</td>
          <td>Single deadline date only</td>
          <td>Manual coaching spreadsheet</td>
          <td>Unprioritized bullet lists</td>
          <td><strong>Yes:</strong> Deduplicated <code>To do</code> actions + ISO-8601 <code>Timeline</code> stages [30]</td>
        </tr>
        <tr>
          <td class="key-col">6. Quote-Backed Document &amp; Essay Rubric Workbench</td>
          <td>No</td>
          <td>No</td>
          <td>Yes (high consultancy fee)</td>
          <td>Generic critique without scheme bounds</td>
          <td><strong>Yes:</strong> <code>Examiner</code> word/referee checks + verbatim quote verification</td>
        </tr>
        <tr>
          <td class="key-col">7. Government-Benchmarked Living-Cost Map Studio</td>
          <td>No</td>
          <td>Broad tuition ranges only</td>
          <td>Informal anecdotal advice</td>
          <td>Uncited cost guesses</td>
          <td><strong>Yes:</strong> Natural Earth <code>/map</code> citing UKVI, JASSO &amp; DAAD benchmarks [33]–[35]</td>
        </tr>
        <tr>
          <td class="key-col">8. UU PDP Law 27/2022 Privacy &amp; Student Cost</td>
          <td>Public website<br/><strong>Free (Rp 0)</strong></td>
          <td>Cloud account<br/><strong>Free / Freemium</strong></td>
          <td>CV shared via email<br/><strong>Rp 5M – 25M</strong></td>
          <td>Cloud prompt logs<br/><strong>Free – Rp 320k/mo</strong></td>
          <td>Browser-local zero-CV-storage + PII scrub [36]<br/><strong>100% Free (Rp 0)</strong></td>
        </tr>
      </tbody>
    </table>
  </div>
  ${interiorFooter(3)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 5 (CONTENT PAGE 4 OF 10): SECTION 3A. SOLUTION & WORKFLOW        -->
<!-- ===================================================================== -->
<section class="page" id="page-05" data-page="5">
  ${interiorHeader("Content Page 4 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">3. Proposed Solution: Neuro-Symbolic Workflow and Core Journey</h1>

    <h2 class="sub-title">3.1 Neuro-Symbolic Value Proposition: "Rules First, AI Second"</h2>
    <p class="prose-sm">
      Large language models suffer from <em>intrinsic hallucination</em> (misreading candidate numbers or negations) and <em>extrinsic hallucination</em> (inventing unverified thresholds or admission odds), as documented by Ji et al. [31]. Overseas eliminates both failure modes with a <strong>neuro-symbolic architecture</strong> [32] governed by <strong>"Rules First, AI Second"</strong> (<strong>Figure 3.1</strong>): (1) our deterministic TypeScript engine evaluates all 68 rules across 13 predicates in &lt;20 ms at zero token cost, returning 4-state verdicts (<code>Met</code>, <code>Partly met</code>, <code>Not met</code>, <code>Unknown</code>) linked to official portals [6]–[20] without percentage match scores; (2) student CVs are extracted locally after <strong>UU PDP Art. 20</strong> consent [36] with zero raw CV persistence; and (3) 7 Gemini 2.5 Flash agents synthesize gap actions, timelines, living-cost comparisons, and rubric feedback bounded strictly by deterministic verdicts under server regex guard <code>FORBIDDEN_WORD_RE</code>.
    </p>

    <figure class="diagram-figure">
      <img class="diagram-img" data-diagram="fig2-overseas-workflow" src="${DIAGRAMS.fig2}" alt="Overseas End-to-End Neuro-Symbolic Workflow: Rules First, AI Second with Hub-and-Spoke Multi-Agent Office and Maritime Lighthouse Metaphor" />
      <figcaption class="fig-caption"><strong>Figure 3.1.</strong> Overseas End-to-End Neuro-Symbolic Workflow: "Rules First, AI Second" from Local CV Intake &amp; UU PDP Consent Gate to the 6+1 Multi-Agent Office and 6-Tab Readiness Plan <em>(Source: Author's Illustration)</em>.</figcaption>
    </figure>

    <h2 class="sub-title">3.2 Interactive Prototype Walkthrough: Stage 1 (Horizon Landing) &amp; Stage 2 (Local CV Intake)</h2>
    <p class="prose-sm">
      <strong>Stage 1 (<code>/</code>, Arya Bisma Putra Refman <code>main</code> &amp; Ni'mah Fauziyyah Atok <code>ninim</code>, 24 Nov 2026):</strong> Visitors enter a Canvas 2D ocean horizon featuring true-color photo-ASCII landmarks (Mount Fuji, Eiffel Tower, Statue of Liberty, Big Ben, Sydney Opera House), our maritime compass emblem, 4 real-time sky themes (<code>Morning</code>, <code>Afternoon</code>, <code>Evening</code>, <code>Night</code>), a 5-step pelagic video walkthrough, and an upfront honesty notice (<code>0 Verified</code> seed status). <strong>Stage 2 (<code>/login</code> &rarr; <code>/start</code>):</strong> Signing in issues a signed <code>HttpOnly</code> HMAC-SHA256 session [38]. Per <strong>UU PDP Art. 20</strong> [36], the frosted folder dropzone stays locked until the student checks informed consent (or loads 1 of 7 synthetic demos). Dropping a <code>PDF</code>, <code>DOCX</code>, <code>PNG/JPG/WEBP</code>, or <code>TXT</code> CV runs our 3-tier local extraction cascade and queries <code>Inspector</code> (<code>computeAgentRequiredGaps</code>) so the applicant answers only genuinely missing fields (<strong>Figure 3.2</strong>).
    </p>

    ${twinMockupPair({
      leftImg: IMG.hero,
      leftRoute: "overseas.app/ · Stage 1 Horizon Landing",
      leftAlt: "Stage 1 Interactive 4-Theme Photo-ASCII Horizon Landing World",
      rightImg: IMG.cvDrop,
      rightRoute: "overseas.app/start · Stage 2 Local CV Dropzone",
      rightAlt: "Stage 2 UU PDP Art. 20 Consent Gate and 4-Format Local CV Dropzone",
      heightMm: 43,
      captionHtml:
        "<strong>Figure 3.2.</strong> Live Prototype Captures: Stage 1 Interactive 4-Theme Horizon Landing World (<code>/</code>, left) and Stage 2 UU PDP Art. 20 Consent Gate with 4-Format Local CV Dropzone (<code>/start</code>, right) <em>(Source: Author's Documentation)</em>.",
    })}
  </div>
  ${interiorFooter(4)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 6 (CONTENT PAGE 5 OF 10): SECTION 3B. WALKTHROUGH (3-6) & SCOPE  -->
<!-- ===================================================================== -->
<section class="page" id="page-06" data-page="6">
  ${interiorHeader("Content Page 5 of 10")}
  <div class="sheet-inner" style="gap:3.6px;">
    <h1 class="sec-title">3. Proposed Solution: Interactive Prototype Walkthrough and Scope</h1>

    <h2 class="sub-title">3.3 Stages 3 to 6: 3D Agent Office, Six-Tab Workspace, World Map &amp; Koi Pond Archive</h2>
    <p class="prose-xs">
      Clicking <strong>Continue to Agent Office</strong> mounts our Three.js 3D isometric <strong>Agent Office (<code>/office</code>, Ica Zika Hamizah <code>icaz</code>, 25 Nov 2026)</strong> synced to a 7-event SSE stream where <code>Postmaster</code> briefs <code>Inspector</code> to open the <strong>42/58 Master-Detail Scholarship Picker</strong> (<strong>Figure 3.3</strong>). Pressing <strong>Assign to team</strong> dispatches tasks across six specialist workstations (<code>/office/[agent]</code>, <strong>Aditya Reza Daffansyah <code>dappen</code>, 26 Nov 2026</strong>) into the <strong>6-tab workspace (<code>/plans/[id]</code>)</strong> and <strong>Examiner</strong> rubric workbench (<strong>Figure 3.4</strong>), backed by our bilingual <strong>Koi Mascot Swarm Chatbot</strong> (<code>icaz</code>, 26 Nov), the <strong>Natural Earth <code>/map</code> studio</strong> (citing UKVI [33], JASSO [34], DAAD [35]), the <strong>WebGL Butterfly Koi Pond (<code>/plans</code>)</strong>, and the RBAC/SSRF-guarded <strong><code>/admin</code></strong> desk (<strong>Arya Bisma Putra Refman <code>main</code>, 24 Nov 2026</strong>; <strong>Figure 3.5</strong>).
    </p>

    ${twinMockupPair({
      leftImg: IMG.office3d,
      leftRoute: "overseas.app/office · 3D Isometric Agent Office",
      leftAlt: "Stage 3 Live Three.js 3D Isometric Agent Office",
      rightImg: IMG.officePicker,
      rightRoute: "overseas.app/office · 42/58 Scholarship Picker",
      rightAlt: "Stage 3 Inspector 42/58 Master-Detail Scholarship Picker Modal",
      heightMm: 27.5,
      captionHtml:
        "<strong>Figure 3.3.</strong> Stage 3 Live Three.js 3D Isometric Agent Office (<code>/office</code>, left) and 42/58 Master-Detail Scholarship Picker Modal (right) <em>(Source: Author's Documentation)</em>.",
    })}

    ${twinMockupPair({
      leftImg: IMG.tabsCheck,
      leftRoute: "overseas.app/plans/[id] · 6-Tab Workspace",
      leftAlt: "Stage 4 Six-Tab Scholarship Readiness Workspace",
      rightImg: IMG.docReview,
      rightRoute: "overseas.app/office/examiner · Rubric Workbench",
      rightAlt: "Stage 5 AI Examiner Document Rubric Workbench",
      rightPos: "center 86%",
      heightMm: 27.5,
      captionHtml:
        "<strong>Figure 3.4.</strong> Stage 4 Six-Tab Scholarship Readiness Workspace (<code>/plans/[id]</code>, left) and Stage 5 AI Examiner Verbatim Quote &amp; Rubric Workbench (<code>/office/examiner</code>, right) <em>(Source: Author's Documentation)</em>.",
    })}

    ${twinMockupPair({
      leftImg: IMG.worldMap,
      leftRoute: "overseas.app/map · Natural Earth Cost Studio",
      leftAlt: "Stage 5 Natural Earth 110m Cartographic Living-Cost Studio",
      rightImg: IMG.koiPond,
      rightRoute: "overseas.app/plans · WebGL Butterfly Koi Pond",
      rightAlt: "Stage 6 Saved Plans Exterior WebGL Butterfly Koi Pond",
      heightMm: 27.5,
      captionHtml:
        "<strong>Figure 3.5.</strong> Stage 5 Natural Earth 110m Living-Cost Studio (<code>/map</code>, left) and Stage 6 Saved Plans WebGL Butterfly Koi Pond (<code>/plans</code>, right; plus <code>/about</code> &amp; <code>/admin</code>) <em>(Source: Author's Documentation)</em>.",
    })}

    <h2 class="sub-title">3.4 Distinguishing Features and Explicit Prototype Scope Boundaries</h2>
    <table class="mlaku-tbl tbl-compact">
      <thead>
        <tr>
          <th style="width:23%;">Distinguishing Feature</th>
          <th style="width:43%;">Implemented Capability in Overseas</th>
          <th>Explicit Scope Boundary (Honesty Guardrail)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">1. Neuro-Symbolic Engine + §0.5 Cap</td>
          <td>68 rules across 13 predicates [6]–[13]; unverified <code>blocker</code> rules auto-capped to <code>required</code> so no unverified seed rule false-rejects an applicant [32].</td>
          <td>Not an official scholarship decision; never outputs percentage match scores or admission guarantees [31].</td>
        </tr>
        <tr>
          <td class="key-col">2. 3-Tier Zero-Token Local CV Intake</td>
          <td>Extracts <code>PDF</code>/<code>DOCX</code>/<code>IMG</code>/<code>TXT</code> via <code>MarkItDown</code> CLI + native JS + Vision OCR fallback; asks only missing profile inputs.</td>
          <td>Raw CV text stays in transient memory only; never saved to disk, server DB, URLs, or browser <code>localStorage</code> [36].</td>
        </tr>
        <tr>
          <td class="key-col">3. Propose-Only Swarm Diff Chatbot</td>
          <td>Sculpted Koi mascot chatbot proposes closed 6-op plan diffs (<code>Apply</code>/<code>Dismiss</code>/<code>Undo</code>) validated by <code>baseHash</code> concurrency checks.</td>
          <td>Chatbot cannot silently overwrite user plans or alter deterministic rule verdicts (<code>guardLiveChatText</code> enforced).</td>
        </tr>
        <tr>
          <td class="key-col">4. Quote-Backed Document Examiner</td>
          <td>Audits uploaded essays, LoRs, and CVs for word/page limits, referee counts, and verbatim quotes (<code>Checked</code> vs. <code>Cannot verify</code>).</td>
          <td>Never ghostwrites essays or fabricates personal achievements (preserves applicant academic integrity).</td>
        </tr>
        <tr>
          <td class="key-col">5. Government-Cited Living-Cost Map</td>
          <td>Natural Earth 110m <code>/map</code> with Indonesia flight arcs and cited UKVI, JASSO, and DAAD maintenance benchmarks [33]–[35].</td>
          <td>Excludes unlicensed scraped feeds (Numbeo ToS compliance [35]); benchmarks are reference estimates (<code>asOf: 2026-11-20</code>).</td>
        </tr>
        <tr>
          <td class="key-col">6. Source-Change Diff &amp; RBAC Admin</td>
          <td>Flags source mutations into <code>Changed</code>, <code>Missing</code>, and <code>Next</code> plan advisories; RBAC <code>/admin</code> console with OWASP SSRF protection [38].</td>
          <td>Prototype change check runs against local snapshot fixtures (<code>simulated: true</code>); human verification is <code>0/68</code> in seed.</td>
        </tr>
      </tbody>
    </table>
  </div>
  ${interiorFooter(5)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 7 (CONTENT PAGE 6 OF 10): SECTION 4A. ARCHITECTURE & EVOLUTION   -->
<!-- ===================================================================== -->
<section class="page" id="page-07" data-page="7">
  ${interiorHeader("Content Page 6 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">4. Technical Design: System Architecture, Evolution, and Dataset</h1>

    <h2 class="sub-title">4.1 Four-Layer Monorepo Architecture and 2-Wave Batched SSE Pipeline</h2>
    <p class="prose-sm">
      Architected by <strong>Arya Bisma Putra Refman (<code>main</code>, 24–26 Nov 2026)</strong>, Overseas is organized as a strictly typed <code>pnpm</code> monorepo (<code>frontend/</code>, <code>backend/</code>, <code>shared/</code>, <code>data/</code>) running on Next.js 16.4.6, React 19.3.1, TypeScript 6.0.3, and Zod v4. <strong>Figure 4.1</strong> illustrates how transient local CV extraction (<code>MarkItDown</code> CLI &rarr; native <code>node:zlib</code> &rarr; Vision OCR + <code>scrubPii</code> [36], zero disk or database retention) feeds our zero-token deterministic rules engine (&lt;20 ms) before 2-wave batched Gemini 2.5 Flash synthesis cuts live LLM HTTP calls by <strong>~70%</strong> (2 waves vs. 7 serial calls) with 60s <code>429/503</code> cooldowns and offline fallback.
    </p>

    <figure class="diagram-figure">
      <img class="diagram-img" data-diagram="fig3-architecture-sse" src="${DIAGRAMS.fig3}" alt="Overseas 4-Layer Monorepo System Architecture and 2-Wave Batched Google Gemini 2.5 Flash SSE Pipeline" />
      <figcaption class="fig-caption"><strong>Figure 4.1.</strong> Overseas 4-Layer Monorepo System Architecture (<code>frontend</code>, <code>backend</code>, <code>shared</code>, <code>data</code>) and 2-Wave Batched Google Gemini 2.5 Flash SSE Pipeline <em>(Source: Author's Illustration)</em>.</figcaption>
    </figure>

    <h2 class="sub-title">4.2 Transparent Architectural Evolution (Preliminary Abstract vs. Semifinal Prototype)</h2>
    <table class="mlaku-tbl tbl-soft tbl-dense">
      <thead>
        <tr>
          <th style="width:18%;">Subsystem</th>
          <th style="width:23%;">Preliminary Abstract Plan (10 Nov)</th>
          <th style="width:28%;">Implemented Semifinal Prototype (30 Nov)</th>
          <th>Engineering Justification &amp; Measurable Advantage</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">1. Web &amp; Rules Stack</td>
          <td>Next.js web app; requirements stored as editable data, not code.</td>
          <td><strong>Next.js 16.4.6 + React 19.3.1 + TypeScript 6.0.3 + Zod v4</strong> monorepo; rules in <code>data/dataset/rules.json</code>.</td>
          <td>Enforces compile-time and runtime contract safety (<code>D-1..D-14</code>, <code>G-CYC-1..8</code>) while keeping all 68 rules as pure editable JSON data outside UI code.</td>
        </tr>
        <tr>
          <td class="key-col">2. Storage &amp; Privacy</td>
          <td>Firebase cloud backend for user profiles and saved plans.</td>
          <td><strong>Stateless Server (<code>Cache-Control: no-store</code>) + Browser <code>localStorage</code> (<code>overseas.plans</code>) + Signed HMAC-SHA256 Auth.</strong></td>
          <td>Eliminates third-party cloud retention of student CVs and 16-digit NIKs, achieving strict <strong>UU PDP Law 27/2022 (Art. 16 &amp; 20)</strong> data minimization [36] and instant offline loading.</td>
        </tr>
        <tr>
          <td class="key-col">3. Map &amp; Visual Studio</td>
          <td>Leaflet 2D tile map for destination locations and living costs.</td>
          <td><strong>Natural Earth 110m SVG Studio (<code>/map</code>) + Self-Hosted Three.js 3D Agent Office (<code>/office</code>) + WebGL Koi Pond.</strong></td>
          <td>Removes third-party raster tile dependencies, renders curved Indonesia (<code>ID</code>) flight arcs with a UKVI/JASSO/DAAD cost comparator [33]–[35], and visualizes multi-agent delegation in 3D.</td>
        </tr>
        <tr>
          <td class="key-col">4. Multi-Agent LLM API</td>
          <td>Claude API coordinating 6 agents via chatbot tool calling.</td>
          <td><strong>2-Wave Batched Google Gemini 2.5 Flash Cascade (<code>2.5-flash &rarr; 3.5-lite &rarr; 3.1-lite &rarr; gemma-4</code>) + Deterministic Fallback.</strong></td>
          <td>Aligns with the Google Developer ecosystem, cuts live HTTP calls by <strong>~70%</strong>, survives <code>429/503</code> quota limits via 60s cooldowns, and runs 100% offline without an API key.</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">4.3 Curated Dataset Architecture (15 Shipped Schemes, 68 Rules, Version 2026.11.20-seed)</h2>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:16%;">Dataset Tier</th>
          <th style="width:48%;">Shipped Schemes in Client Bundle (<code>data/dataset/schemes.json</code>; 3 Held Excluded by <code>D-4</code>)</th>
          <th style="width:13%;">Rule Count</th>
          <th>Verification &amp; Provenance Policy</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Tier A (7 Schemes)</td>
          <td><code>lpdp-share</code> (12) [6], <code>lpdp-stem</code> (12) [7], <code>chevening</code> (10) [8], <code>fulbright-masters</code> (10) [9], <code>mext-research</code> (10) [11], <code>australia-awards</code> (7) [10], <code>daad-epos</code> (4) [12]</td>
          <td><strong>65 rules</strong></td>
          <td>Full 7-area predicates; all badged <code>0 Verified</code> in seed until human curator sign-off on <code>/admin</code>.</td>
        </tr>
        <tr>
          <td class="key-col">Tier B (1 Scheme)</td>
          <td><code>lpdp-australia-awards</code> (LPDP–Australia Awards Joint Scholarship: 3 core rules) [13]</td>
          <td><strong>3 rules</strong></td>
          <td>Core age/GPA/IELTS sub-band rules encoded; badged <code>0 Verified</code>; full expansion reserved for Final Day FD-2.</td>
        </tr>
        <tr>
          <td class="key-col">Tier C (7 Schemes)</td>
          <td><code>fulbright-phd</code> [14], <code>manaaki-nz</code> [15], <code>stipendium-hungaricum</code> [16], <code>turkiye-burslari</code> [17], <code>erasmus-mundus</code> [18], <code>gks-undergraduate</code> [19], <code>humphrey-fellowship</code> [20]</td>
          <td><strong>0 rules</strong> (Listing-only)</td>
          <td>Curated official portal URLs, country flags, and reference cycle notices; clearly badged <em>Listing only</em> in UI.</td>
        </tr>
      </tbody>
    </table>
  </div>
  ${interiorFooter(6)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 8 (CONTENT PAGE 7 OF 10): SECTION 4B. ENGINE, GOVERNANCE & SEC   -->
<!-- ===================================================================== -->
<section class="page" id="page-08" data-page="8">
  ${interiorHeader("Content Page 7 of 10")}
  <div class="sheet-inner" style="gap:3.6px;">
    <h1 class="sec-title">4. Technical Design: Rules Engine, Source Governance, and Security</h1>

    <h2 class="sub-title">4.4 Exact-Decimal 68-Rule Engine, §0.5 Severity Cap, and Governance Loop</h2>
    <div class="two-col">
      <div class="panel-box panel-tint">
        <div class="panel-title">13 Typed Predicates &amp; Exact Decimal Arithmetic (&lt;20 ms) [32]</div>
        <ul class="clean-list" style="font-size:7.15pt; line-height:1.12;">
          <li><strong>Predicates (<code>predicates.ts</code>):</strong> <code>citizenship_in</code>, <code>age_max</code>, <code>age_max_by_degree</code>, <code>gpa_min</code>, <code>test_score_min</code>, <code>work_hours_min</code>, <code>work_months_min</code>, <code>degree_held_in</code>, <code>field_alignment</code>, <code>loa_status</code>, <code>return_commitment</code>, <code>document_checklist</code>, and <code>self_check</code>.</li>
          <li><strong>Zero Drift Math (<code>gpa.ts</code>, <code>dates.ts</code>):</strong> Scales GPAs to integer ten-thousandths (<code>Math.round(v * 10000)</code>) and checks age/test-validity floors against explicit ISO-8601 anchors (<code>2026-12-31</code>, <code>1992-04-02</code>, <code>2024-09-22</code>) [6], [11].</li>
          <li><strong>4-State Verdict Lattice:</strong> Resolves applicable rules to <code>met</code>, <code>partly_met</code>, <code>missing</code> (<code>Not met</code>), or <code>unknown</code> (<code>Confirm</code>), plus <code>not_applicable</code> for other tracks.</li>
        </ul>
      </div>
      <div class="panel-box panel-warm">
        <div class="panel-title">§0.5 Effective Severity Cap Safety Invariant (<code>stamp.ts</code>)</div>
        <p class="prose-xs" style="font-size:7.2pt; line-height:1.13;">
          In seed mode (<code>verifiedRuleCount = 0 / 68</code>), rules declare <strong><code>46 blocker</code>, <code>16 required</code>, and <code>6 advisory</code></strong> severities. Specification §0.5 prevents any unverified seed rule from issuing a false hard rejection:
        </p>
        <div class="formula-strip">effectiveSeverity(r) = (r.severity === "blocker" &amp;&amp; !isRuleHumanVerified(r)) ? "required" : r.severity</div>
        <p class="prose-xs" style="font-size:7.2pt; line-height:1.13;">
          <strong>Runtime Guarantee:</strong> While <code>verifiedRuleCount === 0</code>, effective severity is capped at <strong><code>0 blocker</code>, <code>62 required</code>, and <code>6 advisory</code></strong> until human curator sign-off in <code>/admin</code> unlocks <code>blocker</code> severity.
        </p>
      </div>
    </div>

    <figure class="diagram-figure">
      <img class="diagram-img" data-diagram="fig4-governance-loop" src="${DIAGRAMS.fig4}" alt="Closed-Loop Official Source Governance, RBAC Admin Curator Verification Desk, and Section 0.5 Effective Severity Cap Invariant" />
      <figcaption class="fig-caption"><strong>Figure 4.2.</strong> Closed-Loop Official Source Governance, RBAC <code>/admin</code> Curator Verification Desk, and §0.5 Effective Severity Cap Invariant (<code>0 Verified</code> Seed Protection) <em>(Source: Author's Illustration)</em>.</figcaption>
    </figure>

    <h2 class="sub-title">4.5 Seven-Agent Execution Topology &amp; Least-Privilege Privacy Boundaries</h2>
    <table class="mlaku-tbl tbl-compact">
      <thead>
        <tr>
          <th style="width:19%;">Agent &amp; Route</th>
          <th style="width:14%;">Wave / API</th>
          <th style="width:33%;">Deterministic Baseline (0 LLM Tokens)</th>
          <th>Live Gemini Synthesis &amp; Privacy Guard</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">1. <code>Inspector</code> (<code>/office/inspector</code>)</td>
          <td>Wave 1 (<code>/api/run</code>)</td>
          <td>Evaluates 68 rules across 7 areas; attaches rule IDs, URLs [6]–[20] &amp; <code>0 Verified</code> badges.</td>
          <td>Synthesizes <code>aiSummary</code> &amp; <code>aiHighlights</code> from PII-scrubbed profile summary.</td>
        </tr>
        <tr>
          <td class="key-col">2. <code>Planner</code> (<code>/office/planner</code>)</td>
          <td>Wave 1 (<code>/api/run</code>)</td>
          <td>Deduplicates <code>gapAction</code> items by ID; sorts <code>blocking &rarr; required &rarr; recommended</code> [28].</td>
          <td>Produces sequenced <code>aiActions</code> (<code>title</code>, <code>priority</code>, <code>timeframe</code>, <code>reason</code>).</td>
        </tr>
        <tr>
          <td class="key-col">3. <code>Telegraphist</code> (<code>/office/telegraphist</code>)</td>
          <td>Wave 1 (<code>/api/run</code>)</td>
          <td>Builds ISO-8601 cycle stages (<code>confirmed</code>, <code>reference_cycle</code>, <code>prep_milestone</code>) [30].</td>
          <td>Adds milestone prep guidance; strictly blocked from inventing unannounced dates [31].</td>
        </tr>
        <tr>
          <td class="key-col">4. <code>Cartographer</code> (<code>/office/cartographer</code>)</td>
          <td>Wave 1 (<code>/api/run</code>)</td>
          <td>Joins scheme stipends with cited UKVI, JASSO, and DAAD monthly city cost rows [33]–[35].</td>
          <td>Synthesizes <code>aiBudgetItems</code> comparing stipends against rent, food, and insurance.</td>
        </tr>
        <tr>
          <td class="key-col">5. <code>Examiner</code> (<code>/office/examiner</code>)</td>
          <td>Wave 2 &amp; <code>/api/document-review</code></td>
          <td>Checks essay word/page caps, referee counts &amp; verbatim quotes (<code>Checked</code>/<code>Cannot verify</code>).</td>
          <td>Critiques uploaded drafts against rubrics (<code>aiStrengths</code>, <code>aiImprovements</code>).</td>
        </tr>
        <tr>
          <td class="key-col">6. <code>Consul</code> (<code>/office/community</code>)</td>
          <td>Wave 2 (<code>/api/run</code>)</td>
          <td>Surfaces destination visa, arrival &amp; PPI student association reference cards.</td>
          <td><strong>Least-Privilege:</strong> receives only country, degree, intake &amp; scheme names (<strong>0 CV access</strong> [36]).</td>
        </tr>
        <tr>
          <td class="key-col">7. <code>Postmaster</code> (Lead / <code>FlyingChatbot</code>)</td>
          <td>Wave 2 &amp; <code>/api/chat</code></td>
          <td>Streams 7-event SSE &amp; validates closed 6-op <code>ChatProposalDiff</code> (<code>baseHash</code> + Undo).</td>
          <td>Writes executive brief &amp; bilingual replies guarded by <code>guardLiveAgentText</code> [31].</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">4.6 Defense-in-Depth Enterprise Security Controls (OWASP ASVS &amp; SSRF Prevention) [38]</h2>
    <div class="three-col">
      <div class="panel-box panel-tint">
        <div class="panel-title">1. Salted <code>scrypt</code> &amp; HMAC-SHA256</div>
        <p class="prose-xs" style="font-size:7.05pt; line-height:1.13;">
          <code>auth-server.ts</code> hashes passwords with 16-byte random salts via <code>crypto.scryptSync</code> (<code>N=16384, r=8, p=1</code>) and <code>timingSafeEqual</code>. Sessions use signed <code>HttpOnly</code> HMAC-SHA256 cookies with Open-Redirect sanitization on <code>?next=</code> [38].
        </p>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">2. Scholar vs. Admin RBAC &amp; CSRF</div>
        <p class="prose-xs" style="font-size:7.05pt; line-height:1.13;">
          Next.js 16 <code>proxy.ts</code> gates <code>/start</code>, <code>/office</code>, <code>/plans</code>, and <code>/map</code>, while isolating <code>/admin</code> and <code>/api/admin/*</code> behind a dedicated <code>SameSite=Strict</code> admin cookie (<code>307</code>/<code>401</code> scholar block) plus Same-Origin CSRF checks.
        </p>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">3. Public-DNS SSRF &amp; Rate Limits</div>
        <p class="prose-xs" style="font-size:7.05pt; line-height:1.13;">
          Per <strong>OWASP SSRF guidelines</strong> [38], <code>admin-sources.ts</code> enforces HTTPS-only URLs, resolves all A/AAAA DNS records, and blocks RFC 1918 (<code>10/8</code>, <code>172.16/12</code>, <code>192.168/16</code>), loopback (<code>127/8</code>, <code>::1</code>), cloud metadata (<code>169.254.0.0/16</code>), CGNAT, and IPv6 ULA ranges.
        </p>
      </div>
    </div>
  </div>
  ${interiorFooter(7)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 9 (CONTENT PAGE 8 OF 10): SECTION 5. DEVELOPMENT PLAN & LEDGER   -->
<!-- ===================================================================== -->
<section class="page" id="page-09" data-page="9">
  ${interiorHeader("Content Page 8 of 10")}
  <div class="sheet-inner" style="gap:3.6px;">
    <h1 class="sec-title">5. Development Plan: Milestones, Branch Topology, and Final Day Plan</h1>

    <h2 class="sub-title">5.1 Competition Milestone Schedule (20 October to 16 December 2026)</h2>
    <table class="mlaku-tbl tbl-compact">
      <thead>
        <tr>
          <th style="width:17%;">Date Window</th>
          <th style="width:20%;">Competition Stage</th>
          <th>Executed and Scheduled Engineering, Research &amp; Validation Milestones</th>
          <th style="width:12%;">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">20 Oct – 10 Nov 2026</td>
          <td>Preliminary Phase</td>
          <td>Team registration, Case 1 selection, online survey of <em>N</em> = 54 students (7–9 Nov) [1], Preliminary Abstract submission (10 Nov).</td>
          <td><strong>Completed</strong></td>
        </tr>
        <tr>
          <td class="key-col">18 – 22 Nov 2026</td>
          <td>Sprint 1: Schema &amp; Data</td>
          <td>7-area Zod schemas (<code>@overseas/shared</code>), 15-scheme &amp; 68-rule curation [6]–[20], Proposal Section 2 Problem &amp; User Analysis draft (22 Nov).</td>
          <td><strong>Completed</strong></td>
        </tr>
        <tr>
          <td class="key-col">23 – 28 Nov 2026</td>
          <td>Sprint 2: Parallel Branches, Proposal &amp; Video</td>
          <td>Parallel delivery across <code>main</code>, <code>branch: ninim</code>, <code>branch: icaz</code>, and <code>branch: dappen</code> (all 8 routes, 6 workstations, 3D Office, Koi Pond, <code>/map</code>, <code>/admin</code>, 184 tests, Proposal Sections 1–7 by 26 Nov, and 1080p video by 28 Nov).</td>
          <td><strong>Completed</strong></td>
        </tr>
        <tr>
          <td class="key-col">1 – 14 Dec 2026</td>
          <td>Sprint 3 &amp; 4: Audit &amp; Trial</td>
          <td>Tier A raw portal audit snapshot prep (1–8 Dec) and counterbalanced 20-student synthetic-CV validation trial (9–14 Dec).</td>
          <td><strong>Scheduled</strong></td>
        </tr>
        <tr>
          <td class="key-col">16 Dec 2026</td>
          <td>Final Day (Bandung)</td>
          <td>On-site Build Session executing Tasks <strong>FD-1, FD-2, FD-3</strong>, README commit log, 15-slide deck, and 10+10 min live pitch.</td>
          <td><strong>Reserved</strong></td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">5.2 Honest Progress Ledger: Completed vs. Simulated / Unverified Elements (Handbook p. 9 Rules 5–7)</h2>
    <div class="two-col">
      <div class="panel-box panel-tint">
        <div class="panel-title">Completed and Automated-Test Verified Today</div>
        <ul class="clean-list" style="font-size:7.15pt; line-height:1.12;">
          <li><strong>All 8 Core Routes &amp; 6 Workstations Live:</strong> <code>/</code>, <code>/login</code>, <code>/start</code>, <code>/office</code>, <code>/office/[agent]</code>, <code>/plans</code>, <code>/map</code>, <code>/about</code>, and <code>/admin</code> build with 0 errors.</li>
          <li><strong>Deterministic Engine &amp; Dataset:</strong> 15 shipped schemes, 68 encoded rules across 13 predicates [6]–[20], §0.5 cap, and <code>pnpm validate-data</code> (<code>D-1..D-14</code>) passing.</li>
          <li><strong>Local CV Intake, 3D Office &amp; Workstations:</strong> 4-format CV parsing, UU PDP Art. 20 consent [36], Three.js 3D Agent Office, 42/58 Picker, and 6-tab workspace.</li>
          <li><strong>Examiner, Map, Koi Pond &amp; Security:</strong> Quote-backed document review, UKVI/JASSO/DAAD <code>/map</code> [33]–[35], WebGL Koi Pond, salted <code>scrypt</code> RBAC, CSRF &amp; OWASP SSRF guards [38].</li>
          <li><strong>184/184 Passing Tests:</strong> 16 Vitest suites + 48/48 WCAG 2.2 contrast checks [37].</li>
        </ul>
      </div>
      <div class="panel-box panel-warm">
        <div class="panel-title">Explicitly Identified Simulated / Unverified Features</div>
        <ul class="clean-list" style="font-size:7.15pt; line-height:1.12;">
          <li><strong>1. Seed Rule Verification (<code>0 / 68 Verified</code>):</strong> All 68 rules carry <code>verifiedRuleCount: 0</code> in <code>data/dataset/manifest.json</code>. Every UI surface (<code>/about</code>, <code>/admin</code>, <code>Check</code> tab) visibly badges rules as <code>0 Verified</code> / <code>Unverified</code>.</li>
          <li><strong>2. Source-Change Check (<code>simulated: true</code>):</strong> <code>scripts/check-sources.ts</code> and <code>docs/evidence/source-check-latency.json</code> compare against local snapshot fixtures (<code>data/changes.json</code>), not live external cron polling.</li>
          <li><strong>3. No-API-Key Replay Mode (<code>Simulated</code> Badge):</strong> When <code>GEMINI_API_KEY</code> is unset, <code>/api/run</code>, <code>/api/chat</code>, and <code>/api/document-review</code> stream deterministic data-grounded fallbacks badged <code>Simulated</code>.</li>
          <li><strong>4. Decorative Sorting Crew &amp; Consul Scope:</strong> Manicule cursor replay on chat <code>Apply</code>/<code>Undo</code> is disclosed on <code>/about</code> as visual replay; <code>Consul</code> shows scoped visa/PPI notes while verified mentor directories remain planned.</li>
          <li><strong>5. Synthetic Demo Dossiers:</strong> <code>Try a demo</code> on <code>/start</code> loads 7 synthetic profiles (<code>simulated: true</code>).</li>
        </ul>
      </div>
    </div>

    <h2 class="sub-title">5.3 Individual Member Contributions, Git Branches, and November 22–28 Completion Schedule</h2>
    <table class="mlaku-tbl tbl-soft tbl-compact">
      <thead>
        <tr>
          <th style="width:21%;">Team Member &amp; Branch</th>
          <th style="width:32%;">Workstream A &amp; B: Proposal Sections &amp; 1080p Video</th>
          <th>Workstream C: Prototype Engineering &amp; Feature-Branch Deliverables</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Arya Bisma Putra Refman<br/>(Team Leader · <code>main</code>)</td>
          <td>• <strong>Section 1:</strong> Project and Team Identity (<em>24 Nov 2026</em>)<br/>• <strong>Section 4:</strong> Technical Design (<em>26 Nov 2026</em>)</td>
          <td>• <strong>Backend, Rules Engine &amp; APIs:</strong> <code>@overseas/backend</code> 68-rule engine, §0.5 cap &amp; <code>/api/*</code> routes (<em>24 Nov 2026</em>)<br/>• <strong>Landing Page (<code>/</code>) &amp; Saved Plans Pond (<code>/plans</code>):</strong> 4-theme horizon, pelagic walkthrough, Antarctic footer &amp; WebGL Butterfly Koi Pond archive (<em>24 Nov 2026</em>)<br/>• <strong>Admin Verification Console (<code>/admin</code>):</strong> RBAC/SSRF-guarded source curation desk (<em>24 Nov 2026</em>)</td>
        </tr>
        <tr>
          <td class="key-col">Ica Zika Hamizah<br/>(Member 2 · <code>branch: icaz</code>)</td>
          <td>• <strong>Section 2:</strong> Problem and User Analysis (<em>22 Nov 2026</em>)<br/>• <strong>Section 3:</strong> Proposed Solution (<em>24 Nov 2026</em>)</td>
          <td>• <strong>3D Isometric Agent Office (<code>/office</code>):</strong> Spatial environment, floorplan prop architecture &amp; camera bridge (<em>25 Nov 2026</em>)<br/>• <strong>Contextual Koi Chatbot &amp; Swarm Effects:</strong> Interactive speech bubbles, <code>FlyingChatbot</code>, <code>GlobalMascotChatbot</code> &amp; multi-agent swarm web effects (<em>26 Nov 2026</em>)</td>
        </tr>
        <tr>
          <td class="key-col">Ni'mah Fauziyyah Atok<br/>(Member 3 · <code>branch: ninim</code>)</td>
          <td>• <strong>Section 5:</strong> Development Plan (<em>24 Nov 2026</em>)<br/>• <strong>Workstream B (1080p Video):</strong> End-to-end video production, storyboarding, narration &amp; walkthrough capture (<em>28 Nov 2026</em>)</td>
          <td>• <strong>Brand Identity &amp; Visual System:</strong> Overseas brand identity, maritime compass emblem logo, sculpted graduate Koi mascot visual system &amp; WCAG 2.2 AA/AAA contrast compliance (48/48 pairs) [37] (<em>24 Nov 2026</em>)</td>
        </tr>
        <tr>
          <td class="key-col">Aditya Reza Daffansyah<br/>(Member 4 · <code>branch: dappen</code>)</td>
          <td>• <strong>Section 6:</strong> Validation and Impact (<em>24 Nov 2026</em>)<br/>• <strong>Section 7:</strong> References and Declaration (<em>26 Nov 2026</em>)</td>
          <td>• <strong>Six Specialist Agent Workstations &amp; Plan Workspace UI:</strong> <code>/office/inspector</code>, <code>/office/planner</code>, <code>/office/telegraphist</code>, <code>/office/cartographer</code>, <code>/office/examiner</code>, <code>/office/community</code> &amp; 6-tab plan workspace UI refinement (<code>/plans/[id]</code>) (<em>26 Nov 2026</em>)</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">5.4 Three Substantive Tasks Reserved for Final Day Build Session (16 Dec 2026) (Handbook p. 13 Rule 4)</h2>
    <div class="three-col">
      <div class="panel-box panel-tint">
        <div class="panel-title">Task FD-1: Live Tier A Audit &amp; §0.5 Unlock</div>
        <p class="prose-xs" style="font-size:7.1pt; line-height:1.13;">
          Promote core Tier A rules (LPDP SHARE/STEM, Chevening, Fulbright Master's) [6]–[9] from <code>0 Verified</code> seed status to human-verified status via side-by-side clause diffing in <code>/admin</code>, persisting curator audit signatures and unlocking §0.5 cap live.
        </p>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">Task FD-2: Score Converter &amp; Tier B/C Rules</div>
        <p class="prose-xs" style="font-size:7.1pt; line-height:1.13;">
          Build an interactive <em>"What-If"</em> GPA (4.00/4.30/100) and IELTS/TOEFL sub-band sensitivity workbench inside the <code>Check</code> tab, and expand full 7-area rule predicates for <code>lpdp-australia-awards</code> [13] and <code>gks-undergraduate</code> [19].
        </p>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">Task FD-3: Trial Fixes &amp; Offline Bundle</div>
        <p class="prose-xs" style="font-size:7.1pt; line-height:1.13;">
          Integrate CV parser edge-case fixes and UX refinements measured during the 9–14 Dec 20-student trial, and package a zero-network-dependency local demonstration bundle for live Final Day judging in Bandung.
        </p>
      </div>
    </div>
  </div>
  ${interiorFooter(8)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 10 (CONTENT PAGE 9 OF 10): SECTION 6A. VALIDATION & 20-STUDENT   -->
<!-- ===================================================================== -->
<section class="page" id="page-10" data-page="10">
  ${interiorHeader("Content Page 9 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">6. Validation and Impact: Automated Verification and 20-Student Trial</h1>

    <h2 class="sub-title">6.1 Actual Early Verification Results: 184/184 Automated Tests and Pipeline Benchmarks</h2>
    <p class="prose-sm">
      Authored and verified by <strong>Aditya Reza Daffansyah (<code>branch: dappen</code>, 24–26 Nov 2026)</strong>. In accordance with Semifinal Evaluation Criterion 4 (<strong>Execution and Validation, 20%</strong>, Handbook p. 17) and General Rule 5, Overseas is backed by an executable verification suite spanning unit, golden, property-based, security, accessibility, and latency benchmarks:
    </p>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:24%;">Verification Suite &amp; Command</th>
          <th style="width:50%;">Technical Scope &amp; Invariants Verified</th>
          <th>Measured Result (30 Nov 2026)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">1. Golden Rules Engine Suite<br/><code>tests/unit/engine.golden.test.ts</code></td>
          <td>Evaluates 111 hand-audited candidate-rule scenarios across all 13 predicates, age anchor cut-offs (<code>2026-12-31</code>, <code>1992-04-02</code>), 2-year test validity floors, GPA scale conversions, and §0.5 severity capping (<code>0</code> effective blockers while <code>0 Verified</code>) [6]–[13], [32].</td>
          <td><strong>111 / 111 Golden Tests Passing</strong><br/>(&lt;25 ms engine execution)</td>
        </tr>
        <tr>
          <td class="key-col">2. Property-Based Invariants<br/><code>tests/unit/engine.property.test.ts</code></td>
          <td>Uses <code>fast-check</code> randomized property generators to prove engine determinism, rule-order permutation invariance, threshold monotonicity, and zero forbidden eligibility words (<code>FORBIDDEN_WORD_RE</code>) [31], [32].</td>
          <td><strong>5 / 5 Property Suites Passing</strong><br/>(0 counterexamples)</td>
        </tr>
        <tr>
          <td class="key-col">3. Dataset Integrity Gate<br/><code>pnpm validate-data</code></td>
          <td>Enforces <code>D-1..D-14</code> and <code>G-CYC-1..G-CYC-8</code>: unique IDs across providers/sources/schemes/cycles/rules, SHA-256 hash match (<code>9084f564</code>), zero held schemes in client bundle (<code>D-4</code>), and reason code template coverage (<code>D-8</code>).</td>
          <td><strong>15 Schemes · 68 Rules</strong><br/>(0 schema or bundle errors)</td>
        </tr>
        <tr>
          <td class="key-col">4. OWASP Security &amp; RBAC<br/><code>tests/unit/security-enterprise.test.ts</code></td>
          <td>Tests salted <code>scrypt</code> password verification, <code>HttpOnly</code> HMAC-SHA256 session tampering rejection, scholar vs. admin RBAC route isolation (<code>401</code>/<code>307</code>), Same-Origin CSRF checks, and DNS SSRF private-IP blocking [38].</td>
          <td><strong>8 / 8 Security Suites Passing</strong><br/>(100% boundary enforcement)</td>
        </tr>
        <tr>
          <td class="key-col">5. Multi-Agent, Chat Diff &amp; WCAG 2.2<br/><code>pnpm test</code> &amp; <code>pnpm contrast</code></td>
          <td>Verifies 2-wave SSE event reducer, closed 6-op <code>ChatProposalDiff</code> (<code>baseHash</code> + 10-step Undo), PII redaction (<code>scrubPii</code>) [36], and <strong>WCAG 2.2 Level AA/AAA</strong> contrast ratios across all design tokens (&ge;4.5:1 text, &ge;3.0:1 UI) [37].</td>
          <td><strong>184 / 184 Vitest Tests Passing</strong><br/><strong>48 / 48 WCAG 2.2 Contrast Pairs</strong></td>
        </tr>
        <tr>
          <td class="key-col">6. Source-Change Latency Benchmark<br/><code>docs/evidence/source-check-latency.json</code></td>
          <td>Measures <code>scripts/check-sources.ts</code> diffing 27 monitored source endpoints (5 changed, 2 unchanged, 20 unchecked) against local snapshot fixtures (<code>simulated: true</code>) and generating Plan Reviewer diffs.</td>
          <td><strong>36.2 ms Total Duration</strong><br/>(<code>maxSourceLatencyMs: 6.262 ms</code>)</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">6.2 Counterbalanced 20-Student Synthetic-CV Trial Protocol (9 to 14 December 2026)</h2>
    <p class="prose-sm">
      In our Preliminary Abstract (10 November 2026), we committed to running an empirical validation trial with <strong>20 Indonesian students using synthetic CVs</strong> during <strong>9 to 14 December 2026</strong> against three quantitative acceptance targets grounded in Cognitive Load Theory [26] and financial-aid assistance research [28]:
    </p>
    <div class="two-col">
      <div class="panel-box panel-tint">
        <div class="panel-title">Experimental Design &amp; Synthetic-CV Privacy Safety</div>
        <ul class="clean-list">
          <li><strong>Cohort (<em>N</em> = 20):</strong> 20 Indonesian students and recent graduates (undergraduate seniors, fresh graduates, and young professionals across STEM and social sciences).</li>
          <li><strong>Synthetic Dossiers (Handbook p. 10 Rule 8 &amp; UU PDP [36]):</strong> Every participant receives standardized synthetic CV files (<code>PDF</code>/<code>DOCX</code> mirroring Indonesian GPA, TOEFL/IELTS, and internship patterns) so <strong>zero personal participant PII is collected or exposed</strong>.</li>
          <li><strong>2&times;2 Counterbalanced Crossover:</strong> Participants are randomized into Group AB (<em>Manual &rarr; Overseas</em>) and Group BA (<em>Overseas &rarr; Manual</em>) across two balanced 3-scheme task sets (Set 1: <em>LPDP SHARE [6], Chevening [8], MEXT [11]</em>; Set 2: <em>LPDP STEM [7], Fulbright Master's [9], Australia Awards [10]</em>) to eliminate order effects.</li>
        </ul>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">Task Protocol per Condition</div>
        <ul class="clean-list">
          <li><strong>Condition M (Manual Baseline):</strong> Using standard web search, official scholarship portals, and a structured worksheet, the participant checks eligibility across all 7 areas for 3 schemes, lists missing documents/tests, and compares stipend vs. city living costs.</li>
          <li><strong>Condition O (Overseas Assisted):</strong> The participant drops the assigned synthetic CV on <code>/start</code>, completes adaptive follow-up chips, reviews the <code>/office</code> 3D screening and 6-tab workspace (<code>Check</code>, <code>To do</code>, <code>Timeline</code>, <code>Costs</code>, <code>Documents</code>), and checks <code>/map</code>.</li>
          <li><strong>Recorded Telemetry:</strong> Task completion time (stopwatch seconds), cell-by-cell rule verdict matrix (21 area judgments per participant), and System Usability Scale (SUS) + trust questionnaire.</li>
        </ul>
      </div>
    </div>

    <table class="mlaku-tbl tbl-soft tbl-dense">
      <thead>
        <tr>
          <th style="width:25%;">Quantitative Target (From Abstract)</th>
          <th style="width:49%;">Formal Metric Definition &amp; Evaluation Method</th>
          <th>Acceptance Criterion</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Target 1: Preparation Time (&ge;50% Shorter) [26]</td>
          <td>Within-subject percentage time reduction &Delta;<em>T<sub>i</sub></em> = (<em>T</em><sub>manual,<em>i</em></sub> &minus; <em>T</em><sub>overseas,<em>i</em></sub>) / <em>T</em><sub>manual,<em>i</em></sub> across all 20 participants completing the 3-scheme readiness &amp; living-cost audit.</td>
          <td><strong>Median &Delta;<em>T</em> &ge; 50%</strong><br/>(Wilcoxon signed-rank <em>p</em> &lt; 0.01)</td>
        </tr>
        <tr>
          <td class="key-col">Target 2: Rule Verdict Agreement (&ge;90%) [28]</td>
          <td>Concordance rate between Overseas deterministic rule verdicts (<code>Met</code>, <code>Partly met</code>, <code>Not met</code>, <code>Unknown</code>) and a dual-annotated manual ground-truth audit of the official provider portals [6]–[11].</td>
          <td><strong>Agreement &ge; 90.0%</strong><br/>(Point-by-point clause audit)</td>
        </tr>
        <tr>
          <td class="key-col">Target 3: Source-Change Flagging (&lt;1 Hour)</td>
          <td>Elapsed latency from injecting a controlled requirement change into the monitored source snapshot fixture to the amber warning lamp illuminating on <code>/plans</code> and surfacing the 3-part diff (<code>Changed</code>, <code>Missing</code>, <code>Next</code>).</td>
          <td><strong>Latency &lt; 1 Hour</strong><br/>(Local pipeline: <code>36.2 ms</code>, simulated)</td>
        </tr>
      </tbody>
    </table>
  </div>
  ${interiorFooter(9)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 11 (CONTENT PAGE 10 OF 10): SECTION 6B. IMPACT, RISKS & UU PDP   -->
<!-- ===================================================================== -->
<section class="page" id="page-11" data-page="11">
  ${interiorHeader("Content Page 10 of 10")}
  <div class="sheet-inner">
    <h1 class="sec-title">6. Validation and Impact: Benefit, Risks, Privacy (UU PDP), and Sustainability</h1>

    <h2 class="sub-title">6.3 Expected Benefit for Indonesian Students and Campus Ecosystems (Case 1 Impact)</h2>
    <div class="three-col">
      <div class="panel-box panel-tint">
        <div class="panel-title">1. Individual Applicants [25], [26]</div>
        <p class="prose-xs" style="font-size:7.45pt;">
          Cuts multi-portal scholarship screening from hours to <strong>&lt;3 minutes</strong>. Students immediately see which requirements are <code>Met</code>, which need confirmation, what exact GPA/test/work-hour gap remains [3], [19], and how stipends compare against UKVI, JASSO, and DAAD monthly living-cost benchmarks [33]–[35].
        </p>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">2. Campus Mentors &amp; Clubs</div>
        <p class="prose-xs" style="font-size:7.45pt;">
          Equips GDGoC chapters, university BEM scholarship desks, and PPI study-abroad mentors with an auditable advising workbench where every rule cites its official ministerial or embassy URL [6]–[20] and displays a transparent verification badge (<code>0 Verified</code> vs. verified).
        </p>
      </div>
      <div class="panel-box panel-tint">
        <div class="panel-title">3. Regional &amp; Financial Equity [29]</div>
        <p class="prose-xs" style="font-size:7.45pt;">
          Evaluates outer-province and affirmation tracks (<code>LPDP Afirmasi</code> [6] and <code>Australia Awards ETG</code> [10]), provides quote-backed essay/CV checks (<code>Examiner</code>), and delivers bilingual (EN/ID) guidance at <strong>Rp 0 cost</strong> compared to Rp 5–25M commercial agencies.
        </p>
      </div>
    </div>

    <h2 class="sub-title">6.4 Technical, Operational, and Legal Risk Matrix</h2>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:23%;">Risk Factor</th>
          <th style="width:10%;">Severity</th>
          <th>Implemented Architectural Mitigation in Overseas</th>
          <th style="width:16%;">Risk Owner</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">R1. Outdated or Misread Scholarship Guidelines</td>
          <td><strong>High</strong></td>
          <td>Every rule links directly to its official portal with an <code>asOf</code> date (<code>2026-11-20</code>) [6]–[20]; unverified rules are badged <code>0 Verified</code> and capped by <strong>§0.5</strong> (<code>0</code> effective blockers); source changes trigger the 3-part Plan Reviewer and require human curator approval on <code>/admin</code> before promotion.</td>
          <td>Ica Zika H.<br/>(Data Lead)</td>
        </tr>
        <tr>
          <td class="key-col">R2. LLM Hallucination [31] or API Quota (<code>429/503</code>) Exhaustion</td>
          <td><strong>High</strong></td>
          <td>Symbolic engine computes all rule verdicts [32]; <code>guardLiveAgentText</code> strips <code>%</code>, <code>eligible</code>, <code>guaranteed</code>; 2-wave batching cuts calls by ~70% across a 4-model Gemini cascade (<code>2.5-flash &rarr; 3.5-lite &rarr; 3.1-lite &rarr; gemma-4</code>) with 60s cooldowns + 100% deterministic offline fallback.</td>
          <td>Aditya Reza D.<br/>(AI/QA Lead)</td>
        </tr>
        <tr>
          <td class="key-col">R3. Noisy, Multi-Column, or Scanned Student CVs</td>
          <td><strong>Medium</strong></td>
          <td>3-tier extraction cascade (Microsoft <code>MarkItDown</code> CLI &rarr; native <code>node:zlib</code> DOCX/PDF &rarr; Gemini Vision OCR fallback for &lt;30 words/images) paired with editable extracted profile chips on <code>/start</code> so users can correct any field before screening.</td>
          <td>Ni'mah F. A. &amp;<br/>Aditya Reza D.</td>
        </tr>
        <tr>
          <td class="key-col">R4. Student Personal Data / NIK Exposure [36]</td>
          <td><strong>High</strong></td>
          <td>Stateless API (<code>Cache-Control: no-store</code>), zero raw CV persistence in <code>localStorage</code> or server disk, automated regex PII redaction (<code>scrubPii</code> strips 16-digit NIKs, phones, emails), and HTTP <code>400 CV_TEXT_FORBIDDEN_IN_CHAT</code> guard on <code>/api/chat</code>.</td>
          <td>Arya Bisma P. R.<br/>(Security Lead)</td>
        </tr>
        <tr>
          <td class="key-col">R5. SSRF or Unauthorized Source Registry Tampering [38]</td>
          <td><strong>Medium</strong></td>
          <td><code>/admin</code> and <code>/api/admin/*</code> enforce signed <code>HttpOnly</code> admin RBAC cookies, Same-Origin CSRF checks, sliding-window rate limits, and DNS-resolving SSRF filters blocking RFC 1918, loopback, link-local (<code>169.254.0.0/16</code>), CGNAT, and IPv6 private ranges [38].</td>
          <td>Arya Bisma P. R.<br/>(Security Lead)</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">6.5 Indonesian UU PDP (Law No. 27/2022) Statutory Compliance Matrix [36] and Sustainability</h2>
    <table class="mlaku-tbl tbl-soft tbl-dense">
      <thead>
        <tr>
          <th style="width:28%;">UU PDP Provision (Law No. 27 of 2022) [36]</th>
          <th>Implemented Technical Control in Overseas</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Article 16 (Data Minimization &amp; Retention)</td>
          <td>Raw CV files and extracted text exist only in transient memory (temp files deleted in <code>finally</code>). Saved plans in <code>localStorage["overseas.plans"]</code> (capped at 20) store only structured verdicts and action items, never raw CV text.</td>
        </tr>
        <tr>
          <td class="key-col">Article 20 (Explicit Prior Informed Consent)</td>
          <td><code>/start</code> blocks CV file selection until the student actively ticks the bilingual consent checkbox explaining local extraction and PII-scrubbed processing.</td>
        </tr>
        <tr>
          <td class="key-col">Article 34 (Automated Profiling Safeguard)</td>
          <td>Deterministic rules engine + §0.5 severity cap prevents automated hard rejection on unverified rules; every rule exposes its official source URL for human inspection.</td>
        </tr>
        <tr>
          <td class="key-col">Article 44 (Right to Erasure / Deletion)</td>
          <td>One-click <strong>Delete CV</strong> on <code>/start</code> and <strong>Delete My Data</strong> on <code>/about</code> immediately wipe <code>overseas.plans</code>, <code>overseas.personal</code>, and session state.</td>
        </tr>
        <tr>
          <td class="key-col">Article 56 (Cross-Border Transfer Safeguard)</td>
          <td><code>scrubPii</code> and <code>scrubUserMessage</code> redact 16-digit Indonesian NIKs, phone numbers, and emails before any outbound Gemini request, and <code>Consul</code> receives zero CV text.</td>
        </tr>
      </tbody>
    </table>

    <div class="note-box">
      <strong>6.6 Sustainability and Post-Competition Handover:</strong> Because Tier-1/2 CV parsing (<code>MarkItDown</code> CLI + native JS) and deterministic rule evaluation consume <strong>0 LLM tokens</strong> and &lt;50 ms of CPU time, and 2-wave Gemini Flash batching cuts live token usage by ~70% with full offline fallback, Overseas operates at near-zero hosting cost. Declarative JSON rules (<code>data/research/schemes.json</code>) paired with <code>/admin</code> allow GDGoC ITB and campus scholarship clubs to audit semi-annual cycle updates without rewriting code.
    </div>
  </div>
  ${interiorFooter(10)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 12: SECTION 7A, 7B & REFERENCES [1]-[11] (EXCLUDED FROM LIMIT)   -->
<!-- ===================================================================== -->
<section class="page" id="page-12" data-page="12">
  ${interiorHeader("References (1/2) · Excluded")}
  <div class="sheet-inner">
    <h1 class="sec-title">7. Third-Party Resources, Material AI Disclosure, and References (Part 1)</h1>

    <h2 class="sub-title">7.1 Third-Party Resources, Frameworks, Fonts, and Datasets Attribution (Handbook p. 8–9, 12)</h2>
    <p class="prose-sm">
      All substantive product logic (including the deterministic 68-rule engine, 13 predicate evaluators, §0.5 severity cap, 3-tier local CV extractor, 2-wave multi-agent SSE orchestrator, 6 specialist workstations, 6-tab readiness workspace, Natural Earth SVG cartographic studio, and OWASP RBAC/SSRF security boundary) was built originally by Team <code>digendongtitut</code> for STACK 2026. Open-source libraries and public assets are attributed below (complete register in <code>docs/credits.md</code>):
    </p>
    <table class="mlaku-tbl tbl-dense">
      <thead>
        <tr>
          <th style="width:19%;">Category</th>
          <th style="width:36%;">Third-Party Resource &amp; Upstream Author</th>
          <th style="width:15%;">License</th>
          <th>Usage &amp; Integration in Overseas</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="key-col">Web, Schema &amp; QA Stack</td>
          <td>Next.js 16.4.6 &amp; React 19.3.1 (Vercel/Meta), TypeScript 6.0.3 (Microsoft), Zod v4 (Colinhacks), Vitest &amp; <code>fast-check</code>, Playwright</td>
          <td>MIT / Apache-2.0</td>
          <td>App Router frontend/API runtime, shared schema contracts, 184 unit/property tests, and E2E/PDF verification.</td>
        </tr>
        <tr>
          <td class="key-col">3D Engine &amp; Office Scene</td>
          <td>Three.js &amp; <code>OrbitControls</code> (Three.js Authors); <code>agent-office</code> / <code>agentic-office</code> 3D floorplan engine (<code>niklan1110</code>)</td>
          <td>MIT License</td>
          <td>Self-hosted WebGL 3D renderer in <code>public/agent-office/</code>, bridged by our original <code>overseas-office.js</code> to the 7 Overseas agents.</td>
        </tr>
        <tr>
          <td class="key-col">Local Document CLI</td>
          <td>Microsoft <code>MarkItDown</code> CLI (<code>github.com/microsoft/markitdown</code>)</td>
          <td>MIT License</td>
          <td>Tier-1 zero-token local PDF/DOCX text extraction via sandboxed <code>execFile</code>.</td>
        </tr>
        <tr>
          <td class="key-col">Typography &amp; Icons</td>
          <td><code>Google Sans</code> &amp; <code>Google Sans Mono</code>, <code>Fraunces</code>, <code>Nunito</code>, <code>Source Serif 4</code>, <code>IM Fell English</code>, <code>Pixelify Sans</code>; <code>Lucide Icons</code></td>
          <td>SIL OFL 1.1 / Apache-2.0 / ISC</td>
          <td>Proposal and web typography (<code>frontend/app/fonts/</code>) with bundled license texts and single 24&times;24 icon set.</td>
        </tr>
        <tr>
          <td class="key-col">Cartography &amp; Visuals</td>
          <td>Natural Earth 110m Vectors (<code>naturalearthdata.com</code>); Wikimedia Commons &amp; Sketchfab pre-rendered ASCII grids; Koi study sprites (M. Budarina)</td>
          <td>CC0, CC BY / BY-SA, Study Asset</td>
          <td>Pre-projected SVG world coastlines on <code>/map</code>, quantized true-color ASCII horizon/marine life on <code>/</code>, and WebGL koi pond on <code>/plans</code>.</td>
        </tr>
      </tbody>
    </table>

    <h2 class="sub-title">7.2 Material AI Assistance Disclosure (STACK 2026 Handbook, p. 10 Rules 4–5 &amp; p. 12)</h2>
    <div class="note-box">
      <p style="margin-bottom:3px;">
        <strong>1. In-Product Runtime AI (Google Gemini API):</strong> Overseas calls the Google Generative Language API (<code>gemini-2.5-flash</code> primary, cascading on HTTP <code>429/503</code> to <code>gemini-3.5-flash-lite</code>, <code>gemini-3.1-flash-lite</code>, and <code>gemma-4-26b-a4b-it</code>) in <code>/api/cv-analyze</code> (structured profile JSON &amp; Tier-3 Vision OCR fallback), <code>/api/run</code> (2-wave batched synthesis across the 7 agents), <code>/api/document-review</code> (<code>Examiner</code> rubric feedback), and <code>/api/chat</code> (bilingual <code>Postmaster</code> assistant). Runtime AI never computes rule eligibility verdicts [31], [32], receives only PII-scrubbed text (<code>scrubPii</code>) [36], is filtered by <code>guardLiveAgentText</code>, and falls back to deterministic templates (badged <code>Simulated</code>) when <code>GEMINI_API_KEY</code> is unset.
      </p>
      <p>
        <strong>2. Development-Time AI Assistance (Claude Code / Anthropic Claude &amp; Google Gemini):</strong> Used during development to assist with initial scholarship portal research summarization (<code>data/research/overseas_research.md</code>), TypeScript refactoring, test scaffolding, and documentation proofreading. Per <strong>Handbook p. 10 Rule 5</strong>, all four registered members of Team <code>digendongtitut</code> reviewed, tested, and verified every rule predicate, architectural module, security guard, and test suite, and accept full responsibility for the work.
      </p>
    </div>

    <h2 class="sub-title">7.3 Numbered IEEE/ACM References ([1] to [11]: Preliminary Abstract Core &amp; Tier A Official Portals)</h2>
    <div class="ref-list" style="gap:2.5px; font-size:7.35pt; line-height:1.15;">
      <div><strong>[1]</strong> Team <code>digendongtitut</code>, "Team survey of 54 Indonesian students on scholarship preparation," Online convenience sample (<em>N</em> = 54; 37 [69%] reported scattered information, 35 [65%] lacked reliable living-cost data, 26 [48%] reported confusion over requirement conversions), 7–9 Nov. 2026.</div>
      <div><strong>[2]</strong> Monash University Indonesia, "Differences Between LPDP Regular and Affirmation Scholarships," <em>Monash University Indonesia News</em>, <code>https://www.monash.edu/indonesia/news/differences-between-lpdp-regular-and-affirmation-scholarships-lpdpcampaignen</code>, accessed 10 Nov. 2026.</div>
      <div><strong>[3]</strong> Chevening Scholarships (UK Foreign, Commonwealth &amp; Development Office), "Work experience: Who can apply," <em>Chevening Official Portal</em>, <code>https://www.chevening.org/scholarships/who-can-apply/work-experience/</code>, accessed 10 Nov. 2026.</div>
      <div><strong>[4]</strong> INDBeasiswa, "About Us: Informasi Beasiswa Terbaru," <em>INDBeasiswa Portal</em>, <code>https://indbeasiswa.com/about-us/</code>, accessed 9 Nov. 2026.</div>
      <div><strong>[5]</strong> Mastersportal (Studyportals B.V.), "Find Scholarships to Finance Your Study" (cited in Preliminary Abstract as <em>Masterportals</em>), <em>Mastersportal Scholarship Directory</em>, <code>https://www.mastersportal.com/scholarships/</code>, accessed 9 Nov. 2026.</div>
      <div><strong>[6]</strong> Lembaga Pengelola Dana Pendidikan (LPDP), Ministry of Finance of the Republic of Indonesia, "Beasiswa SHARE (Social, Humanities, Art for People, Religious Study, Economics): Kebijakan dan Persyaratan Tahap 2 Tahun 2026," <em>LPDP Official Portal</em>, <code>https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-share/beasiswa-share/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[7]</strong> Lembaga Pengelola Dana Pendidikan (LPDP), Ministry of Finance of the Republic of Indonesia, "Beasiswa STEM Industri Strategis: Persyaratan Umum dan Khusus," <em>LPDP Official Portal</em>, <code>https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-stem-industri-strategis/industri-strategis/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[8]</strong> Chevening Scholarships (UK FCDO), "Chevening in Indonesia &amp; Eligibility Criteria (2027/28 Application Cycle)," <em>Chevening Official Portal</em>, <code>https://www.chevening.org/scholarship/indonesia/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[9]</strong> American Indonesian Exchange Foundation (AMINEF / Fulbright Indonesia), "Fulbright Master's Degree Scholarship: Eligibility and Application Guidelines (2027 Cycle)," <em>AMINEF Official Portal</em>, <code>https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[10]</strong> Australia Awards in Indonesia (DFAT, Australian Government), "Australia Awards Scholarships (PhD and Masters): General Requirements, Supporting Documents, and Important Dates (2028 Intake)," <em>Australia Awards Indonesia Official Portal</em>, <code>https://www.australiaawardsindonesia.org/content/158/12/general-requirements?sub=true</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[11]</strong> Embassy of Japan in Indonesia &amp; Ministry of Education, Culture, Sports, Science and Technology (MEXT), "Beasiswa Pemerintah Jepang (MEXT): Research Students (Embassy Recommendation FY2027 Guidelines)," <em>Embassy of Japan in Indonesia Official Portal</em>, <code>https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html</code>, accessed 20 Nov. 2026.</div>
    </div>
  </div>
  ${interiorFooter(11)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 13: SECTION 7C CONTINUED: REFERENCES [12]-[38] (EXCLUDED)        -->
<!-- ===================================================================== -->
<section class="page" id="page-13" data-page="13">
  ${interiorHeader("References (2/2) · Excluded")}
  <div class="sheet-inner">
    <h1 class="sec-title">7. Numbered IEEE/ACM References (Part 2: [12] to [38])</h1>

    <h2 class="sub-title">7.3 Numbered References Continued (Official Portals [12]–[20], Academic Literature [21]–[32] &amp; Standards [33]–[38])</h2>
    <div class="ref-list" style="gap:2.5px; font-size:7.2pt; line-height:1.14;">
      <div><strong>[12]</strong> German Academic Exchange Service (DAAD), "Development-Related Postgraduate Courses (EPOS): Programme Brochure 2026/27," <em>DAAD Official Portal</em>, <code>https://www.daad.de/epos-info</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[13]</strong> Lembaga Pengelola Dana Pendidikan (LPDP) &amp; Australia Awards in Indonesia, "LPDP-Australia Awards Scholarship: General Requirements," <em>Australia Awards Indonesia Official Portal</em>, <code>https://www.australiaawardsindonesia.org/content/1000279/12/general-requirements?sub=true</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[14]</strong> American Indonesian Exchange Foundation (AMINEF), "Fulbright Doctoral Degree (PhD) Scholarship: Deadlines &amp; Timeline," <em>AMINEF Official Portal</em>, <code>https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[15]</strong> Kementerian Pendidikan Tinggi, Sains, dan Teknologi RI (Kemdiktisaintek) &amp; New Zealand MFAT, "Pembukaan Manaaki New Zealand Scholarship Programme Intake 2027," <em>Kemdiktisaintek Official Announcement</em>, <code>https://kemdiktisaintek.go.id/announcement/article/pembukaan-manaaki-new-zealand-scholarship-programme-intake-2027</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[16]</strong> Direktorat Jenderal Pendidikan Tinggi (Ditjen Dikti, Kemdiktisaintek) &amp; Tempus Public Foundation, "Surat Pengumuman Hasil Seleksi Beasiswa Stipendium Hungaricum Tahun 2026," <em>Ditjen Dikti Official Announcement PDF</em>, <code>https://dikti.go.id/api/file/humas-production/announcements/2026/6/files/cc2bbf9d-07e6-4d5e-92ea-ba6bffb6e210/20260629174021Surat_Pengumuman_SH_2026.pdf</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[17]</strong> Presidency for Turks Abroad and Related Communities (YTB), "Türkiye Scholarships 2026 Applications," <em>Türkiye Bursları Official Portal</em>, <code>https://turkiyeburslari.gov.tr/announcements/turkiye-scholarships-2026-applications-121</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[18]</strong> European Commission, "Erasmus Mundus Joint Masters: Opportunities for Individuals (Students)," <em>Erasmus+ Official Portal</em>, <code>https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[19]</strong> Embassy of the Republic of Korea in Indonesia &amp; National Institute for International Education (NIIED), "Global Korea Scholarship Undergraduate (GKS-U) 2026 Selection Notice for Indonesian Applicants," <em>Ministry of Foreign Affairs Republic of Korea Embassy in Indonesia</em>, <code>https://id.mofa.go.kr/id-id/brd/m_2707/view.do?seq=761620</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[20]</strong> American Indonesian Exchange Foundation (AMINEF / Fulbright Indonesia), "Hubert H. Humphrey Fellowship Program for Mid-Career Professionals," <em>AMINEF Official Portal</em>, <code>https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/fellowships/hubert-h-humphrey-fellowship-program-mid-career-professionals/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[21]</strong> UNESCO Institute for Statistics (UIS), "Global Flow of Tertiary-Level Students: Outbound Internationally Mobile Students from Indonesia," <em>UNESCO UIS Data Browser: Education &amp; Outbound Mobility Indicators</em>, Montreal, Canada, 2024. Available: <code>https://databrowser.uis.unesco.org/</code></div>
      <div><strong>[22]</strong> Institute of International Education (IIE), <em>Open Doors Report on International Educational Exchange: Indonesia Country Fact Sheet (2023/2024)</em>, Sponsored by the U.S. Department of State Bureau of Educational and Cultural Affairs, New York, NY, USA: IIE, 2024. Available: <code>https://opendoorsdata.org/</code></div>
      <div><strong>[23]</strong> Kementerian Pendidikan Tinggi, Sains, dan Teknologi Republik Indonesia (Kemdiktisaintek) &amp; Badan Pusat Statistik (BPS), <em>Statistik Pendidikan Tinggi (Higher Education Statistical Yearbook) / Pangkalan Data Pendidikan Tinggi (PDDikti)</em>, Jakarta, Indonesia: Sekretariat Direktorat Jenderal Pendidikan Tinggi, 2024. Available: <code>https://pddikti.kemdiktisaintek.go.id/</code></div>
      <div><strong>[24]</strong> Lembaga Pengelola Dana Pendidikan (LPDP), <em>Laporan Tahunan LPDP (LPDP Annual Report): Transformasi Sumber Daya Manusia menuju Indonesia Emas 2045</em>, Jakarta, Indonesia: Ministry of Finance of the Republic of Indonesia, 2024/2025. Available: <code>https://lpdp.kemenkeu.go.id/</code></div>
      <div><strong>[25]</strong> P. Herd and D. P. Moynihan, <em>Administrative Burden: Policymaking by Other Means</em>. New York, NY, USA: Russell Sage Foundation, 2018. Available: <code>https://www.russellsage.org/publications/administrative-burden</code></div>
      <div><strong>[26]</strong> J. Sweller, "Cognitive load during problem solving: Effects on learning," <em>Cognitive Science</em>, vol. 12, no. 2, pp. 257–285, Apr.–Jun. 1988, doi: <code>10.1207/s15516709cog1202_4</code>.</div>
      <div><strong>[27]</strong> S. M. Dynarski and J. E. Scott-Clayton, "The cost of complexity in federal student aid: Lessons from optimal tax theory and behavioral economics," <em>National Tax Journal</em>, vol. 59, no. 2, pp. 319–356, Jun. 2006, doi: <code>10.17310/ntj.2006.2.07</code>.</div>
      <div><strong>[28]</strong> E. P. Bettinger, B. T. Long, P. Oreopoulos, and L. Sanbonmatsu, "The role of application assistance and information in college decisions: Results from the H&amp;R Block FAFSA experiment," <em>The Quarterly Journal of Economics</em>, vol. 127, no. 3, pp. 1205–1242, Aug. 2012, doi: <code>10.1093/qje/qjs017</code>.</div>
      <div><strong>[29]</strong> C. Hoxby and C. Avery, "The missing 'one-offs': The hidden supply of high-achieving, low-income students," <em>Brookings Papers on Economic Activity</em>, vol. 2013, no. 1, pp. 1–65, Spring 2013, doi: <code>10.1353/eca.2013.0000</code>.</div>
      <div><strong>[30]</strong> B. L. Castleman and L. C. Page, "Summer melt: Supporting low-income students through the transition to college," <em>Journal of Human Resources</em>, vol. 50, no. 1, pp. 104–138, Winter 2015, doi: <code>10.3368/jhr.50.1.104</code>.</div>
      <div><strong>[31]</strong> Z. Ji, N. Lee, R. Frieske, T. Yu, D. Su, Y. Xu, E. Ishii, Y. Bang, A. Madotto, and P. Fung, "Survey of hallucination in natural language generation," <em>ACM Computing Surveys</em>, vol. 55, no. 12, Art. no. 248, pp. 1–38, Mar. 2023, doi: <code>10.1145/3571730</code>.</div>
      <div><strong>[32]</strong> A. d'Avila Garcez and L. C. Lamb, "Neurosymbolic AI: The 3rd wave," <em>Artificial Intelligence Review</em>, vol. 56, no. 11, pp. 12387–12406, Nov. 2023, doi: <code>10.1007/s10462-023-10448-w</code>.</div>
      <div><strong>[33]</strong> UK Visas and Immigration (UKVI), Home Office, United Kingdom, "Student visa: Money you need (Maintenance funds requirement)," <em>GOV.UK Official Guidance</em> (licensed under Open Government Licence v3.0), <code>https://www.gov.uk/student-visa/money</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[34]</strong> Japan Student Services Organization (JASSO) &amp; Study in Japan, "Cost of Living &amp; Result of Lifestyle Survey of Privately Financed International Students," <em>Study in Japan Official Portal (MEXT/JASSO)</em>, <code>https://www.studyinjapan.go.jp/en/life/cost-of-living/</code>, accessed 20 Nov. 2026.</div>
      <div><strong>[35]</strong> German Academic Exchange Service (DAAD), "Study in Germany: Cost of Living and Proof of Financial Resources (Sperrkonto / BAföG Benchmark)" (<code>https://www.daad.de/de/in-deutschland-studieren/leben-in-deutschland/finanzen/</code>) and Numbeo, "Terms of Use: Automated Scraping Prohibition and Licensing Policy" (<code>https://www.numbeo.com/common/terms_of_use.jsp</code>), accessed 20 Nov. 2026.</div>
      <div><strong>[36]</strong> Republic of Indonesia, <em>Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (Law No. 27 of 2022 on Personal Data Protection / UU PDP)</em>, State Gazette of the Republic of Indonesia Year 2022 No. 196, promulgated 17 Oct. 2022 (full enforcement effective 17 Oct. 2024 per Art. 74). Available: <code>https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022</code></div>
      <div><strong>[37]</strong> World Wide Web Consortium (W3C), <em>Web Content Accessibility Guidelines (WCAG) 2.2</em>, W3C Recommendation, C. Adams, A. Campbell, M. Cooper, and A. Kirkpatrick, Eds., 5 Oct. 2023. Available: <code>https://www.w3.org/TR/WCAG22/</code></div>
      <div><strong>[38]</strong> Open Worldwide Application Security Project (OWASP), <em>OWASP Server-Side Request Forgery (SSRF) Prevention Cheat Sheet</em> and <em>OWASP Application Security Verification Standard (ASVS) v4.0.3</em>, OWASP Foundation, 2024. Available: <code>https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html</code></div>
    </div>
  </div>
  ${interiorFooter(12)}
</section>

<!-- ===================================================================== -->
<!-- PAGE 14: APPENDIX: SIGNED DECLARATION OF ORIGINALITY (EXCLUDED)       -->
<!-- ===================================================================== -->
<section class="page" id="page-14" data-page="14">
  ${interiorHeader("Appendix · Excluded")}
  <div class="sheet-inner" style="justify-content: space-between;">
    <div style="display:flex; flex-direction:column; gap:7px;">
      <h1 class="sec-title">Appendix: Signed Declaration of Originality</h1>

      <table class="mlaku-tbl tbl-soft">
        <tbody>
          <tr>
            <td class="key-col" style="width:24%;">Team Name</td>
            <td><strong>digendongtitut</strong></td>
            <td class="key-col" style="width:22%;">Submission Phase</td>
            <td>Semifinal Phase (30 November 2026)</td>
          </tr>
          <tr>
            <td class="key-col">Project Title</td>
            <td colspan="3"><strong>Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner</strong></td>
          </tr>
          <tr>
            <td class="key-col">Selected Primary Case</td>
            <td>Case 1: Smarter Campus and Learning</td>
            <td class="key-col">Official Repository</td>
            <td><code>https://github.com/ITHACKITS/GDGOC-ITB</code></td>
          </tr>
        </tbody>
      </table>

      <p class="prose">
        We, the undersigned registered members of Team <strong><code>digendongtitut</code></strong>, hereby formally declare and certify to the Organizing Committee and Panel of Judges of <strong>STACK 2026 (Solution Technology Arena for Coding &amp; Knowledge)</strong> organized by <strong>Google Developer Group on Campus Institut Teknologi Bandung (GDGoC ITB)</strong> that:
      </p>

      <div class="panel-box panel-tint" style="display:flex; flex-direction:column; gap:6px; padding:8px 10px;">
        <p class="prose-sm">
          <strong>1. Newly Created Original Work (Handbook p. 8–9):</strong> The project <em>Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner</em>, including its source code repository, deterministic rules engine, 68 encoded scholarship predicates, multi-agent workflow, Semifinal Proposal, and explanatory video, is our own original work newly created during STACK 2026. It has never been submitted to any previous competition, academic capstone, or pre-existing product, nor copied or outsourced from any other team.
        </p>
        <p class="prose-sm">
          <strong>2. Project Continuity Through Final Phase (Handbook p. 9 &amp; p. 12):</strong> We have continuously developed the same original project and primary challenge case (<em>Case 1: Smarter Campus and Learning</em>) submitted in our Preliminary Abstract on 10 November 2026, and we retain substantive, traceable engineering tasks (Tasks FD-1, FD-2, and FD-3 in Section 5.4) for the Final Day Build Session on 16 December 2026.
        </p>
        <p class="prose-sm">
          <strong>3. Truthful Reporting and Identification of Simulated Features (Handbook p. 9 Rules 5–7):</strong> All research findings (our <em>N</em> = 54 student convenience survey [1]), test metrics (<code>184/184</code> passing Vitest tests, <code>48/48</code> WCAG 2.2 contrast checks [37]), dataset figures (<code>15</code> shipped schemes, <code>68</code> rules [6]–[20]), and development progress are reported accurately. Every unverified or simulated element (specifically the <code>0/68</code> human-verified status in our seed dataset, local snapshot fixture comparison <code>simulated: true</code> in <code>scripts/check-sources.ts</code>, no-API-key deterministic replay fallbacks, and synthetic demo dossiers) is transparently identified in Section 5.2 and inside the product UI.
        </p>
        <p class="prose-sm">
          <strong>4. Third-Party Attribution, Material AI Disclosure, and Team Responsibility (Handbook p. 8–10):</strong> All public frameworks, libraries, fonts, icons, and datasets are used in compliance with their licenses and attributed in Section 7.1 and <code>docs/credits.md</code>. All material AI assistance (both runtime Google Gemini API synthesis and development-time AI coding and research assistance) is disclosed in Section 7.2 and <code>README.md</code>. Every team member understands, tests, and takes full responsibility for our work.
        </p>
      </div>

      <h2 class="sub-title">Executed by All Four Registered Members of Team digendongtitut (Bandung, 30 November 2026)</h2>
      <table class="mlaku-tbl" style="font-size:8.2pt;">
        <thead>
          <tr>
            <th style="width:22%;">Role &amp; Git Branch</th>
            <th style="width:27%;">Registered Member Name</th>
            <th style="width:23%;">Eligibility Status</th>
            <th>Digital Signature &amp; Execution Date</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td class="key-col">Team Leader (<code>main</code>)</td>
            <td><strong>Arya Bisma Putra Refman</strong></td>
            <td>Active University Student · WNI</td>
            <td><em>Signed:</em> <strong>Arya Bisma Putra Refman</strong> · 30 November 2026</td>
          </tr>
          <tr>
            <td class="key-col">Member 2 (<code>branch: icaz</code>)</td>
            <td><strong>Ica Zika Hamizah</strong></td>
            <td>Active University Student · WNI</td>
            <td><em>Signed:</em> <strong>Ica Zika Hamizah</strong> · 30 November 2026</td>
          </tr>
          <tr>
            <td class="key-col">Member 3 (<code>branch: ninim</code>)</td>
            <td><strong>Ni'mah Fauziyyah Atok</strong></td>
            <td>Active University Student · WNI</td>
            <td><em>Signed:</em> <strong>Ni'mah Fauziyyah Atok</strong> · 30 November 2026</td>
          </tr>
          <tr>
            <td class="key-col">Member 4 (<code>branch: dappen</code>)</td>
            <td><strong>Aditya Reza Daffansyah</strong></td>
            <td>Active University Student · WNI</td>
            <td><em>Signed:</em> <strong>Aditya Reza Daffansyah</strong> · 30 November 2026</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="note-box">
      <strong>Administrative Compliance Note (STACK 2026 Handbook, p. 8 &amp; p. 11):</strong> Per the STACK 2026 Handbook (<em>"Each semifinalist team must attach a signed Declaration of Originality to its proposal (template will be given later)"</em>), this signed appendix is embedded directly within the proposal PDF. Team <code>digendongtitut</code> will also execute and attach the committee's official standalone declaration template upon release.
    </div>
  </div>
  ${interiorFooter(13)}
</section>

</body>
</html>`;
}

async function main() {
  const outRefPdf = resolve(ROOT, "docs/reference/Proposal_Overseas_Digendongtitut.pdf");
  const outDocsPdf = resolve(ROOT, "docs/Proposal_Overseas_Digendongtitut.pdf");
  const mdPath = resolve(ROOT, "docs/Proposal_Overseas_Digendongtitut.md");
  const previewDir = resolve(ROOT, ".claude/handoff/stack-2026-proposal/pages");
  mkdirSync(dirname(outRefPdf), { recursive: true });
  mkdirSync(previewDir, { recursive: true });

  const googleSansCss = await loadGoogleSansInlineCss();
  const html = buildHtml(googleSansCss);
  const mdText = readFileSync(mdPath, "utf8");

  // Anti-slop, stationery-free, high-DPI PNG diagram & citation programmatic gates
  if (html.includes("\u2014") || mdText.includes("\u2014")) {
    throw new Error("Anti-slop violation: em-dash (U+2014) detected in HTML or Markdown!");
  }
  if (html.includes("handbook-1.png") || html.includes("handbook-2.png")) {
    throw new Error("Design violation: legacy competition handbook stationery detected in HTML!");
  }
  const expectedDiagrams = [
    "fig1-survey-readiness",
    "fig2-overseas-workflow",
    "fig3-architecture-sse",
    "fig4-governance-loop",
  ];
  for (const id of expectedDiagrams) {
    const marker = `data-diagram="${id}" src="data:image/png;base64,`;
    if (!html.includes(marker)) {
      throw new Error(`Missing high-DPI PNG diagram embedding: ${id}`);
    }
  }
  for (let i = 1; i <= 38; i++) {
    const tag = `[${i}]`;
    if (!html.includes(tag)) {
      throw new Error(`Missing citation ${tag} in rendered HTML!`);
    }
    if (!mdText.includes(tag)) {
      throw new Error(`Missing citation ${tag} in Proposal_Overseas_Digendongtitut.md!`);
    }
  }
  console.log("Verified: 0 em-dashes, 4 MLAKU-style high-DPI PNG figures embedded, 0 legacy handbook assets, and all 38 citations [1]..[38] present.");

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 794, height: 1123 },
      deviceScaleFactor: 2,
    });

    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);

    const diagramStats = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll("img.diagram-img"));
      return imgs.map((img) => ({
        id: img.getAttribute("data-diagram"),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        renderedWidth: Math.round(img.getBoundingClientRect().width),
        renderedHeight: Math.round(img.getBoundingClientRect().height),
      }));
    });
    console.log("Embedded High-DPI Diagram Figures Verification:");
    console.table(diagramStats);
    if (diagramStats.length !== 4) {
      throw new Error(`Expected 4 high-DPI PNG figures, found ${diagramStats.length}`);
    }
    for (const d of diagramStats) {
      if (!d.complete || d.naturalWidth < 2000 || d.naturalHeight < 800) {
        throw new Error(`High-DPI diagram failed resolution/load gate: ${JSON.stringify(d)}`);
      }
    }

    const metrics = await page.evaluate(() => {
      const sections = Array.from(document.querySelectorAll("section.page"));
      return sections.map((sec, idx) => {
        const inner = sec.querySelector(".sheet-inner");
        const overflowPx = Math.max(
          0,
          sec.scrollHeight - sec.clientHeight,
          inner ? inner.scrollHeight - inner.clientHeight : 0,
        );
        const headroomPx = inner
          ? inner.clientHeight - inner.scrollHeight
          : sec.clientHeight - sec.scrollHeight;
        return {
          pageNumber: idx + 1,
          id: sec.id,
          innerClientHeight: inner ? inner.clientHeight : sec.clientHeight,
          innerScrollHeight: inner ? inner.scrollHeight : sec.scrollHeight,
          headroomPx,
          overflowPx,
        };
      });
    });

    console.log("Page Layout Verification Metrics (14 A4 Pages · Overseas Maritime v4):");
    console.table(metrics);

    if (metrics.length !== 14) {
      throw new Error(`Expected exactly 14 .page sections, found ${metrics.length}`);
    }

    const overflowing = metrics.filter((m) => m.overflowPx > 0);
    if (overflowing.length > 0) {
      throw new Error(
        `Vertical overflow detected on pages: ${JSON.stringify(overflowing)}`,
      );
    }

    for (const m of metrics) {
      const locator = page.locator(`#${m.id}`);
      const num = String(m.pageNumber).padStart(2, "0");
      await locator.screenshot({
        path: resolve(previewDir, `page-${num}.png`),
      });
    }

    await page.pdf({
      path: outRefPdf,
      format: "A4",
      printBackground: true,
      margin: { top: "0mm", right: "0mm", bottom: "0mm", left: "0mm" },
      preferCSSPageSize: true,
    });

    copyFileSync(outRefPdf, outDocsPdf);

    const pdfRaw = readFileSync(outRefPdf, "latin1");
    const pageMatches = pdfRaw.match(/\/Type\s*\/Page\b/g) || [];
    console.log(`Generated PDF page objects count: ${pageMatches.length}`);
    if (pageMatches.length !== 14) {
      throw new Error(`Expected 14 PDF pages in output file, found ${pageMatches.length}`);
    }

    console.log("SUCCESS: Generated 14-page A4 proposal PDF (v4 Overseas Maritime + 4 MLAKU High-DPI PNG Figures):");
    console.log(` - ${outRefPdf}`);
    console.log(` - ${outDocsPdf}`);
    console.log(` - Page PNG previews: ${previewDir}/page-01.png .. page-14.png`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
