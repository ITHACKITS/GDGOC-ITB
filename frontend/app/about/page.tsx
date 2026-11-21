import type { Metadata } from "next";
import Link from "next/link";
import statusData from "@/data/status.json";
import { AsciiCreatureBackdropCanvas } from "@/components/v2/AsciiCreatureBackdropCanvas";
import { DeleteMyDataButton } from "@/components/v2/DeleteMyDataButton";
import { PageTransition } from "@/components/v2/PageTransition";
import { TopBarV2 } from "@/components/v2/TopBarV2";
import { getDatasetMeta } from "@/lib/data";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "About - Overseas",
  description:
    "Honest build status, dataset version, verification counts, AI disclosure, and privacy statement for Overseas.",
};

interface StatusRow {
  readonly capability: string;
  readonly status: string;
  readonly note: string;
}

export default function AboutPage() {
  const meta = getDatasetMeta();
  const rows = statusData.rows as readonly StatusRow[];

  return (
    <PageTransition>
      <div className="pc-shell">
        <AsciiCreatureBackdropCanvas species="dolphins" />
        <TopBarV2 contextLink={{ href: "/plans", label: "Plans" }} />

        <main id="main" tabIndex={-1} className="pc-main">
          <nav aria-label="About navigation" className="pc-button-row" style={{ marginBottom: "24px" }}>
            <Link href="/" transitionTypes={["nav-back"]} className="btn btn--secondary">
              Back to landing
            </Link>
            <Link href="/start" transitionTypes={["nav-forward"]} className="btn btn--primary">
              Start
            </Link>
          </nav>

        <header className="pc-frame" style={{ marginBottom: "24px" }}>
          <span className="pc-crosshair pc-crosshair--tl" aria-hidden="true" />
          <span className="pc-crosshair pc-crosshair--tr" aria-hidden="true" />
          <span className="pc-crosshair pc-crosshair--br" aria-hidden="true" />
          <span className="pc-plans-kicker">ABOUT / HONESTY &amp; PRIVACY</span>
          <h1 style={{ fontSize: "var(--type-28)", marginBottom: "12px" }}>
            {t("about.title")}
          </h1>
          <div className="pc-chip-row" style={{ marginBottom: "12px" }}>
            <span className="pc-chip">0 Verified</span>
            <span className="pc-chip">Unverified</span>
            <span className="pc-chip">Rules engine</span>
            <span className="pc-chip">AI-made</span>
          </div>
          <p data-testid="about-honesty-string" style={{ margin: 0, color: "var(--pc-muted)" }}>
            {t("disclaimer.long")}
          </p>
        </header>

        {/* Card 1 of 3: Dataset & verification summary */}
        <section
          className="pc-card"
          aria-labelledby="about-dataset-heading"
          style={{ marginBottom: "24px" }}
        >
          <h2 id="about-dataset-heading" style={{ fontSize: "var(--type-20)", marginBottom: "12px" }}>
            Dataset and verification summary
          </h2>
          <dl className="about-meta-grid">
            <div className="about-meta-item">
              <dt>Dataset version</dt>
              <dd>{meta.dataVersion}</dd>
            </div>
            <div className="about-meta-item">
              <dt>Data hash (SHA-256)</dt>
              <dd>{meta.shortHash}</dd>
            </div>
            <div className="about-meta-item">
              <dt>Human verification</dt>
              <dd data-testid="about-verified-count">
                {`${meta.verifiedRuleCount} of ${meta.ruleCount} rules verified by a person`}
              </dd>
            </div>
            <div className="about-meta-item">
              <dt>Shipped schemes</dt>
              <dd>{`${meta.shippedSchemeCount} shipped (as of ${meta.asOf})`}</dd>
            </div>
          </dl>
        </section>

        {/* Table: Honest build status from data/status.json */}
        <section aria-labelledby="about-status-heading" style={{ marginBottom: "24px" }}>
          <h2 id="about-status-heading" style={{ fontSize: "var(--type-20)", marginBottom: "8px" }}>
            Honest build status
          </h2>
          <p style={{ margin: "0 0 12px", fontSize: "var(--type-14)" }}>
            {`Rendered verbatim from data/status.json (${statusData.source}, as of ${statusData.asOf}).`}
          </p>

          <div className="about-table-wrap">
            <table className="about-table" data-testid="about-status-table">
              <caption>{`Overseas capability status (${rows.length} rows, as of ${statusData.asOf})`}</caption>
              <thead>
                <tr>
                  <th scope="col">Capability</th>
                  <th scope="col">Status</th>
                  <th scope="col">Note</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.capability}>
                    <td data-label="Capability">{row.capability}</td>
                    <td data-label="Status">{row.status}</td>
                    <td data-label="Note">{row.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Card 2 of 3: AI-use & Sorting Crew disclosure */}
        <section
          className="pc-card"
          aria-labelledby="about-ai-heading"
          style={{ marginBottom: "24px" }}
        >
          <h2 id="about-ai-heading" style={{ fontSize: "var(--type-20)", marginBottom: "12px" }}>
            AI-use and Sorting Crew disclosure
          </h2>
          <p style={{ margin: "0 0 8px" }}>{t("disclaimer.long")}</p>
          <p style={{ margin: "0 0 8px", fontWeight: 600 }} data-testid="about-swarm-disclosure">
            Pointers are decoration. The app makes the change after you press Apply.
          </p>
          <p style={{ margin: 0 }}>Not an eligibility decision.</p>
        </section>

        {/* Card 3 of 3: Privacy, UU PDP consent, and Delete my data */}
        <section className="pc-card" aria-labelledby="about-privacy-heading">
          <h2 id="about-privacy-heading" style={{ fontSize: "var(--type-20)", marginBottom: "12px" }}>
            Privacy and data (UU PDP Law 27/2022)
          </h2>
          <ul style={{ margin: "0 0 12px", paddingLeft: "20px" }}>
            <li>
              <strong>CV and browser storage:</strong> Your PDF file never leaves your browser.
              Extracted text stays in memory only and is never written to{" "}
              <code>localStorage</code> or URL parameters. When a live AI service key is configured,
              extracted text is sent only after you tick the consent checkbox.
            </li>
            <li>
              <strong>Saved plans:</strong> Plans live in browser storage under{" "}
              <code>overseas.v2.plans</code> (up to 20 plans, derived answers only, zero CV text).
            </li>
            <li>
              <strong>Non-affiliation:</strong> {t("about.nonAffiliation")}
            </li>
          </ul>
          <DeleteMyDataButton />
        </section>
        </main>
      </div>
    </PageTransition>
  );
}
