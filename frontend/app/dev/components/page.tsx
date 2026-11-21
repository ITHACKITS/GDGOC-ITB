import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Postmark } from "@/components/Postmark";
import { StampArtwork } from "@/components/StampArtwork";
import { StampCard } from "@/components/StampCard";
import { VerdictChip } from "@/components/VerdictChip";
import type { V1StampMotif, V1StampPalette, VerdictStatus } from "@/components/types";
import {
  AgentCharacter,
  DriftingKoi,
  LucideIcon,
  PostcardPaletteDots,
  PostcardTabEmblem,
  StatusLamp,
} from "@/components/v2/PostcardArt";
import { TopBarV2 } from "@/components/v2/TopBarV2";
import { AGENT_ROSTER, TAB_AGENTS, type KoiPattern } from "@/components/v2/v2-runtime";
import {
  ExplainInteractivePreview,
  ToastInteractivePreview,
} from "./ComponentsWorkbenchClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Components — Overseas (dev)",
  description: "Developer component workbench for Overseas Postcard v2 and v1 visual checks.",
  robots: { index: false, follow: false },
};

const POSTMARK_CASES: {
  status: VerdictStatus;
  testId: string;
  shapeNote: string;
  labelNote: string;
}[] = [
  { status: "met", testId: "postmark-met", shapeNote: "Circle, double ring", labelNote: "Met" },
  { status: "partly", testId: "postmark-partly", shapeNote: "Circle, dashed outer ring", labelNote: "Partly met (two lines)" },
  { status: "not_met", testId: "postmark-not_met", shapeNote: "Rounded-square frame", labelNote: "Missing" },
  { status: "unknown", testId: "postmark-unknown", shapeNote: "Circle, dotted ring", labelNote: "Unknown" },
  { status: "not_applicable", testId: "postmark-not_applicable", shapeNote: "Single thin ring", labelNote: "N/A" },
];

const V1_PALETTES: V1StampPalette[] = ["sage", "rose", "navy"];
const V1_MOTIFS: V1StampMotif[] = ["sea", "mountain", "skyline", "plain"];
const KOI_PATTERNS: KoiPattern[] = ["vermilion", "harbour", "teal", "gold"];

export default function DevComponentsPage() {
  if (process.env.OVERSEAS_DEV_PAGES !== "1") {
    notFound();
  }

  const PIXEL_TOKENS = [
    { name: "Obsidian Ground", hex: "#090A0D" },
    { name: "Pixel Grid", hex: "#14161D" },
    { name: "Dark Glass", hex: "#0F1117" },
    { name: "Warm Cream Ink", hex: "#F4ECE0" },
    { name: "Muted Silver", hex: "#B4BCC8" },
    { name: "Harbour Cyan", hex: "#64B5D6" },
    { name: "Vermilion Accent", hex: "#E0531F" },
    { name: "Gold Pixel", hex: "#E8B84B" },
    { name: "Teal Done LED", hex: "#379C95" },
    { name: "Copper Koi", hex: "#C87A42" },
  ] as const;

  return (
    <div className="pc-shell">
      <TopBarV2 contextLink={{ href: "/plans", label: "Plans" }} secondaryLink={{ href: "/about", label: "About" }} />
      <main id="main" className="dev-page">
      <header className="pc-frame" style={{ marginBottom: "24px" }}>
        <span className="pc-crosshair pc-crosshair--tl" aria-hidden="true" />
        <span className="pc-crosshair pc-crosshair--tr" aria-hidden="true" />
        <span className="pc-crosshair pc-crosshair--br" aria-hidden="true" />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "8px" }}>
          <span className="pc-plans-kicker">UNIFIED DARK PIXEL-ART / ASCII-GRID SYSTEM</span>
          <PostcardPaletteDots orientation="horizontal" />
        </div>
        <h1 style={{ fontSize: "var(--type-28)", marginBottom: "8px" }}>
          Overseas components workbench (dev only)
        </h1>
        <p style={{ margin: 0, color: "var(--pc-muted)" }}>
          Unified obsidian pixel-art design system (#090A0D ground, #14161D 12px grid, #0F1117 dark glass,
          #F4ECE0 cream ink, #B4BCC8 muted, #64B5D6 harbour cyan, #E0531F vermilion, #E8B84B gold, #379C95 teal, #C87A42 copper)
          + ONE 48px button system.
        </p>
      </header>

      {/* Unified Dark Pixel-Art Palette Tokens */}
      <section className="dev-section" aria-labelledby="sec-v2-tokens" data-testid="v2-tokens-showcase">
        <h2 id="sec-v2-tokens" className="dev-section__title">
          Dark Pixel-Art Palette Tokens
        </h2>
        <div className="dev-token-grid">
          {PIXEL_TOKENS.map((tok) => (
            <div key={tok.hex} className="dev-token-swatch">
              <div className="dev-token-swatch__chip" style={{ backgroundColor: tok.hex }} />
              <strong style={{ fontSize: "var(--type-14)" }}>{tok.name}</strong>
              <code style={{ alignSelf: "flex-start" }}>{tok.hex}</code>
            </div>
          ))}
        </div>
      </section>

      {/* Postcard v2 Section A: The ONE 48px Button System (b2) */}
      <section className="dev-section" aria-labelledby="sec-v2-buttons" data-testid="v2-button-showcase">
        <h2 id="sec-v2-buttons" className="dev-section__title">
          The ONE 48px button system (b2)
        </h2>
        <div className="pc-button-row" style={{ marginTop: "12px" }}>
          <button type="button" className="btn btn--primary" data-testid="dev-btn-primary">
            Start
          </button>
          <button type="button" className="btn btn--secondary" data-testid="dev-btn-secondary">
            Save plan
          </button>
          <button type="button" className="btn btn--quiet" data-testid="dev-btn-quiet">
            Skip animation
          </button>
          <button
            type="button"
            className="btn btn--quiet btn--icon"
            aria-label="Toggle motion"
            data-testid="dev-btn-icon"
          >
            <LucideIcon name="pause" size={20} />
          </button>
        </div>
      </section>

      {/* Pixel-Art Tab Emblems */}
      <section className="dev-section" aria-labelledby="sec-v2-emblems" data-testid="v2-emblems-showcase">
        <h2 id="sec-v2-emblems" className="dev-section__title">
          6 Pixel-Art Tab Emblems
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
            gap: "12px",
            marginTop: "12px",
          }}
        >
          {TAB_AGENTS.map((tab) => (
            <div
              key={tab.id}
              className="pc-desk"
              style={{ gap: "8px" }}
            >
              <PostcardTabEmblem tabId={tab.id} />
              <strong>{tab.displayName}</strong>
              <span style={{ fontSize: "var(--type-14)", color: "var(--pc-muted)" }}>{tab.tabLabel}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Postcard v2 Section B: 4 Drifting Koi Variants */}
      <section className="dev-section" aria-labelledby="sec-v2-koi" data-testid="v2-koi-showcase">
        <h2 id="sec-v2-koi" className="dev-section__title">
          Postcard v2 — 4 country koi patterns
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: "16px",
            marginTop: "12px",
          }}
        >
          {KOI_PATTERNS.map((pat) => (
            <div
              key={pat}
              className="pc-frame"
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}
            >
              <DriftingKoi pattern={pat} size={136} interactive={false} testId={`dev-koi-${pat}`} />
              <strong>{pat}</strong>
            </div>
          ))}
        </div>
      </section>

      {/* Postcard v2 Section C: 7 Agent Characters & Lamps */}
      <section className="dev-section" aria-labelledby="sec-v2-agents" data-testid="v2-agent-showcase">
        <h2 id="sec-v2-agents" className="dev-section__title">
          Postcard v2 — 7 Agent Office characters & status lamps
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: "16px",
            marginTop: "12px",
          }}
        >
          {AGENT_ROSTER.map((agent, idx) => (
            <div key={agent.id} className="pc-desk">
              <AgentCharacter
                agentId={agent.id}
                status={idx === 0 ? "Working" : idx === 6 ? "Waiting" : "Done"}
              />
            </div>
          ))}
        </div>
        <div className="pc-chip-row" style={{ marginTop: "12px" }}>
          <StatusLamp status="Waiting" />
          <StatusLamp status="Working" />
          <StatusLamp status="Done" />
          <StatusLamp status="Error" />
          <StatusLamp status="Check again" />
        </div>
      </section>

      {/* Postcard v2 Section D: Sorting Crew Runner Preview */}
      <section className="dev-section" aria-labelledby="sec-v2-crew" data-testid="v2-crew-showcase">
        <h2 id="sec-v2-crew" className="dev-section__title">
          Postcard v2 — Sorting Crew manicule runner & slips
        </h2>
        <div className="pc-chip-row" style={{ marginTop: "12px" }}>
          <span className="pc-slip-badge">Changed</span>
          <span className="pc-slip-badge">Restored</span>
          <span className="pc-chip">Pointers are decoration. The app makes the change after you press Apply.</span>
        </div>
      </section>

      {/* 1. StampCard — all 4 required conditions + expected + listing-only + source-changed/out-of-date */}
      <section className="dev-section" aria-labelledby="sec-stamps">
        <h2 id="sec-stamps" className="dev-section__title">Stamp cards</h2>
        <div className="stamp-tray">
          <div className="stamp-grid">
            <StampCard
              testId="stamp-open"
              schemeId="fulbright-masters"
              title="Fulbright Master's (AMINEF)"
              countryText="United States"
              condition="open"
              conditionText="Open until 2027-02-15 23:59 WIB"
              encodedRulesCount={10}
              verifiedCount={0}
              palette="navy"
              motif="sea"
              href="#sec-postmarks"
            />
            <StampCard
              testId="stamp-closing-soon"
              schemeId="chevening"
              title="Chevening Scholarships"
              countryText="United Kingdom"
              condition="closing_soon"
              conditionText="Closing soon: 2026-10-06 11:00 UTC"
              encodedRulesCount={10}
              verifiedCount={0}
              palette="rose"
              motif="skyline"
              href="#sec-postmarks"
            />
            <StampCard
              testId="stamp-closed"
              schemeId="lpdp-share"
              title="LPDP SHARE"
              countryText="Indonesia"
              condition="closed"
              conditionText="Closed 2026-07-31 (Tahap 2 2026)"
              encodedRulesCount={12}
              verifiedCount={0}
              palette="sage"
              motif="mountain"
              postmark={{ status: "not_met", date: "2026-08-28" }}
              href="#sec-explain"
            />
            <StampCard
              testId="stamp-unconfirmed"
              schemeId="daad-epos"
              title="DAAD EPOS Postgraduate"
              countryText="Germany"
              condition="unconfirmed"
              conditionText="Dates not confirmed (per course)"
              encodedRulesCount={4}
              verifiedCount={0}
              palette="navy"
              motif="plain"
              href="#sec-postmarks"
            />
            <StampCard
              testId="stamp-expected"
              schemeId="australia-awards"
              title="Australia Awards Indonesia"
              countryText="Australia"
              condition="expected"
              conditionText="Opens 2027-02-01 (2028 intake)"
              encodedRulesCount={7}
              verifiedCount={0}
              palette="sage"
              motif="sea"
              href="#sec-postmarks"
            />
            <StampCard
              testId="stamp-listing-only"
              schemeId="turkiye-burslari"
              title="Türkiye Scholarships"
              titleLang="tr"
              countryText="Türkiye"
              condition="closed"
              conditionText="Closed 2026-02-20 (last cycle)"
              encodedRulesCount={0}
              verifiedCount={0}
              listingOnly
              palette="rose"
              motif="mountain"
            />
            <StampCard
              testId="stamp-source-changed"
              schemeId="lpdp-stem"
              title="LPDP STEM Industri Strategis"
              countryText="Indonesia"
              condition="closed"
              conditionText="Closed 2026-07-31 (Tahap 2 2026)"
              encodedRulesCount={12}
              verifiedCount={0}
              palette="sage"
              motif="skyline"
              sourceChanged
              staleDays={194}
              outOfDate
              postmark={{ status: "unknown", date: "2026-08-28" }}
            />
          </div>
        </div>
      </section>

      {/* 2. Minimal procedural stamp generator v1 matrix */}
      <section className="dev-section" aria-labelledby="sec-generator">
        <h2 id="sec-generator" className="dev-section__title">Minimal procedural stamp generator v1</h2>
        <div className="dev-motif-grid" data-testid="stamp-generator-matrix">
          {V1_PALETTES.flatMap((palette) =>
            V1_MOTIFS.map((motif) => {
              const id = `sample-${palette}-${motif}`;
              return (
                <div key={id} className="dev-motif-cell">
                  <StampArtwork schemeId={id} palette={palette} motif={motif} />
                  <p className="dev-motif-cell__caption">
                    {palette} / {motif}
                  </p>
                </div>
              );
            }),
          )}
        </div>
      </section>

      {/* 3. VerdictChip — all 5 verdicts */}
      <section className="dev-section" aria-labelledby="sec-chips">
        <h2 id="sec-chips" className="dev-section__title">Verdict chips</h2>
        <div className="dev-chip-row" data-testid="verdict-chips-row">
          <VerdictChip status="met" testId="chip-met" />
          <VerdictChip status="partly" detail="2 of 3 documents" testId="chip-partly" />
          <VerdictChip status="not_met" testId="chip-not_met" />
          <VerdictChip status="unknown" testId="chip-unknown" />
          <VerdictChip status="not_applicable" testId="chip-not_applicable" />
        </div>
      </section>

      {/* 4. Five Postmark templates */}
      <section className="dev-section" aria-labelledby="sec-postmarks">
        <h2 id="sec-postmarks" className="dev-section__title">Five postmark templates</h2>
        <div className="dev-postmark-grid">
          {POSTMARK_CASES.map((item) => (
            <div key={item.status} className="dev-postmark-tile">
              <Postmark
                status={item.status}
                date="2026-08-28"
                size="lg"
                surface="gum"
                testId={item.testId}
              />
              <p className="dev-postmark-tile__label">{item.labelNote}</p>
              <p className="dev-postmark-tile__meta">{item.shapeNote}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. ExplainPanel */}
      <section className="dev-section" aria-labelledby="sec-explain">
        <h2 id="sec-explain" className="dev-section__title">Explain panel (Inspector&apos;s notes)</h2>
        <ExplainInteractivePreview />
      </section>

      {/* 6. Toasts */}
      <section id="section-toasts" className="dev-section" aria-labelledby="sec-toasts">
        <h2 id="sec-toasts" className="dev-section__title">Toasts</h2>
        <ToastInteractivePreview />
      </section>
      </main>
    </div>
  );
}
