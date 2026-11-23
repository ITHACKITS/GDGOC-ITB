import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const OUT_DIR = resolve(ROOT, ".claude/handoff/stack-2026-proposal/docx-assets");
mkdirSync(OUT_DIR, { recursive: true });

function imgDataUri(relPath) {
  const abs = resolve(ROOT, relPath);
  if (!existsSync(abs)) throw new Error(`Missing image: ${relPath}`);
  const buf = readFileSync(abs);
  const ext = relPath.endsWith(".svg") ? "image/svg+xml" : "image/png";
  return `data:${ext};base64,${buf.toString("base64")}`;
}

function readSvg(relPath) {
  const abs = resolve(ROOT, relPath);
  return readFileSync(abs, "utf8").trim().replace(/^<\?xml[^>]*\?>\s*/i, "");
}

const googleSansCss = readFileSync(
  resolve(ROOT, ".claude/handoff/stack-2026-proposal/google-sans-inline.css"),
  "utf8",
);

const IMG = {
  hero: imgDataUri("docs/screenshots/01-landing-hero.png"),
  cvDrop: imgDataUri("docs/screenshots/04-start-cv-folder.png"),
  office3d: imgDataUri("docs/screenshots/06-agent-office-3d.png"),
  officePicker: imgDataUri("docs/screenshots/07-agent-office-picker.png"),
  tabsCheck: imgDataUri("docs/screenshots/08-scholarship-detail-tabs.png"),
  docReview: imgDataUri("docs/screenshots/09-document-review-workbench.png"),
  koiPond: imgDataUri("docs/screenshots/10-plans-koi-pond.png"),
  worldMap: imgDataUri("docs/screenshots/12-world-map-atlas.png"),
};

function twinMockupHtml({ leftImg, leftRoute, leftPos = "top center", rightImg, rightRoute, rightPos = "top center", heightPx = 210 }) {
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
    ${googleSansCss}
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #FFFFFF; padding: 4px; width: 820px; font-family: "Google Sans", sans-serif; }
    .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .bezel { background: #0D1B2A; border-radius: 10px; padding: 6px 7px 7px 7px; box-shadow: 0 4px 12px rgba(7,17,31,0.16); }
    .bar { display: flex; align-items: center; gap: 8px; padding: 0 4px 5px 4px; }
    .dots { display: inline-flex; gap: 4px; }
    .dots i { width: 5.5px; height: 5.5px; border-radius: 50%; background: #475569; display: block; }
    .url { font-family: "Google Sans Mono", Consolas, monospace; font-size: 9.5px; color: #94A3B8; white-space: nowrap; }
    img { width: 100%; height: ${heightPx}px; object-fit: cover; border-radius: 5px; display: block; background: #07111F; }
  </style></head><body>
    <div id="target" class="pair">
      <div class="bezel">
        <div class="bar"><span class="dots"><i></i><i></i><i></i></span><span class="url">${leftRoute}</span></div>
        <img src="${leftImg}" style="object-position:${leftPos};" />
      </div>
      <div class="bezel">
        <div class="bar"><span class="dots"><i></i><i></i><i></i></span><span class="url">${rightRoute}</span></div>
        <img src="${rightImg}" style="object-position:${rightPos};" />
      </div>
    </div>
  </body></html>`;
}

async function renderSelector(page, html, selector, outFile, width = 840, height = 400) {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(selector).screenshot({ path: resolve(OUT_DIR, outFile) });
  console.log(`Rendered ${outFile}`);
}

async function main() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ deviceScaleFactor: 2.5 });

    // 1. Compass logo PNG (transparent)
    const iconSvg = readSvg("frontend/app/icon.svg");
    await page.setViewportSize({ width: 128, height: 128 });
    await page.setContent(
      `<!DOCTYPE html><html><body style="margin:0;padding:0;background:transparent;"><div id="t" style="width:96px;height:96px;">${iconSvg.replace("<svg ", '<svg width="96" height="96" ')}</div></body></html>`,
      { waitUntil: "load" },
    );
    await page.locator("#t").screenshot({
      path: resolve(OUT_DIR, "overseas-compass.png"),
      omitBackground: true,
    });
    console.log("Rendered overseas-compass.png");

    // 2. Cover top ocean-wave ribbon banner
    const waveBannerHtml = `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#FFFFFF;">
      <div id="t" style="width:820px;height:86px;overflow:hidden;background:#FFFFFF;">
        <svg viewBox="0 0 820 86" width="820" height="86" xmlns="http://www.w3.org/2000/svg">
          <path d="M0,0 L820,0 L820,66 C685,84 540,34 398,56 C256,78 122,36 0,58 Z" fill="#C8DFF4" fill-opacity="0.52"/>
          <path d="M0,0 L820,0 L820,52 C680,68 545,22 394,44 C248,66 118,26 0,44 Z" fill="#6BA8DC" fill-opacity="0.55"/>
          <path d="M180,0 L820,0 L820,38 C695,52 560,14 420,30 C320,42 245,16 180,0 Z" fill="#1B6CA8" fill-opacity="0.88"/>
          <path d="M380,0 L820,0 L820,26 C725,36 620,10 510,20 C455,25 415,12 380,0 Z" fill="#147A6F" fill-opacity="0.78"/>
          <path d="M540,0 L820,0 L820,16 C755,22 675,6 595,12 C568,14 552,6 540,0 Z" fill="#07111F" fill-opacity="0.96"/>
        </svg>
      </div>
    </body></html>`;
    await renderSelector(page, waveBannerHtml, "#t", "cover-wave-banner.png", 840, 120);

    // 3. Cover overlapping dual circular medallions visual
    const medallionsHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { background: #FFFFFF; }
      #t { width: 320px; height: 470px; position: relative; background: #FFFFFF; overflow: hidden; }
      .arc { position: absolute; inset: 0; width: 320px; height: 470px; }
      .c1 { position: absolute; width: 196px; height: 196px; top: 18px; left: 96px; border-radius: 50%; overflow: hidden; border: 5px solid #FFFFFF; box-shadow: 0 8px 22px rgba(7,17,31,0.18); background: #07111F; z-index: 3; }
      .c2 { position: absolute; width: 266px; height: 266px; top: 184px; left: 26px; border-radius: 50%; overflow: hidden; border: 6px solid #FFFFFF; box-shadow: 0 12px 28px rgba(7,17,31,0.22); background: #07111F; z-index: 2; }
      img { width: 100%; height: 100%; object-fit: cover; object-position: center; display: block; }
    </style></head><body>
      <div id="t">
        <svg class="arc" viewBox="0 0 320 470" xmlns="http://www.w3.org/2000/svg">
          <path d="M135,0 L320,0 L320,470 L185,470 C235,380 262,275 245,165 C232,85 190,32 135,0 Z" fill="#C8DFF4" fill-opacity="0.45"/>
          <path d="M195,0 L320,0 L320,420 C275,345 278,245 266,150 C256,78 232,28 195,0 Z" fill="#1B6CA8" fill-opacity="0.82"/>
          <path d="M242,0 L320,0 L320,310 C294,242 292,162 282,92 C276,48 262,18 242,0 Z" fill="#147A6F" fill-opacity="0.72"/>
          <path d="M274,0 L320,0 L320,195 C304,138 300,72 274,0 Z" fill="#07111F" fill-opacity="0.92"/>
        </svg>
        <div class="c1"><img src="${IMG.office3d}" /></div>
        <div class="c2"><img src="${IMG.hero}" /></div>
      </div>
    </body></html>`;
    await renderSelector(page, medallionsHtml, "#t", "cover-medallions.png", 360, 500);

    // 4. All 4 SVG diagrams rendered cleanly with embedded Google Sans
    const diagrams = [
      ["fig1-survey-readiness.svg", "fig1-survey-readiness.png", 820, 265],
      ["fig2-overseas-workflow.svg", "fig2-overseas-workflow.png", 820, 310],
      ["fig3-architecture-sse.svg", "fig3-architecture-sse.png", 820, 300],
      ["fig4-governance-loop.svg", "fig4-governance-loop.png", 820, 250],
    ];
    for (const [src, dst, w, h] of diagrams) {
      const svg = readSvg(`.claude/handoff/stack-2026-proposal/diagrams/${src}`);
      const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><style>
        ${googleSansCss}
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #FFFFFF; }
        #t { width: ${w}px; border: 1px solid #D5E4F3; border-radius: 8px; padding: 6px; background: #FFFFFF; }
        svg { width: 100%; height: auto; display: block; }
      </style></head><body><div id="t">${svg}</div></body></html>`;
      await renderSelector(page, html, "#t", dst, w + 40, h + 60);
    }

    // 5. All 4 dark-bezel twin mockup pairs
    await renderSelector(
      page,
      twinMockupHtml({
        leftImg: IMG.hero,
        leftRoute: "overseas.app/ · Stage 1 Horizon Landing",
        rightImg: IMG.cvDrop,
        rightRoute: "overseas.app/start · Stage 2 Local CV Dropzone",
        heightPx: 205,
      }),
      "#target",
      "mockup-3-2.png",
      850,
      300,
    );
    await renderSelector(
      page,
      twinMockupHtml({
        leftImg: IMG.office3d,
        leftRoute: "overseas.app/office · 3D Isometric Agent Office",
        rightImg: IMG.officePicker,
        rightRoute: "overseas.app/office · 42/58 Scholarship Picker",
        heightPx: 185,
      }),
      "#target",
      "mockup-3-3.png",
      850,
      280,
    );
    await renderSelector(
      page,
      twinMockupHtml({
        leftImg: IMG.tabsCheck,
        leftRoute: "overseas.app/plans/[id] · 6-Tab Workspace",
        rightImg: IMG.docReview,
        rightRoute: "overseas.app/office/examiner · Rubric Workbench",
        rightPos: "center 86%",
        heightPx: 185,
      }),
      "#target",
      "mockup-3-4.png",
      850,
      280,
    );
    await renderSelector(
      page,
      twinMockupHtml({
        leftImg: IMG.worldMap,
        leftRoute: "overseas.app/map · Natural Earth Cost Studio",
        rightImg: IMG.koiPond,
        rightRoute: "overseas.app/plans · WebGL Butterfly Koi Pond",
        heightPx: 185,
      }),
      "#target",
      "mockup-3-5.png",
      850,
      280,
    );

    console.log("ALL 11 high-DPI DOCX visual assets exported successfully.");
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
