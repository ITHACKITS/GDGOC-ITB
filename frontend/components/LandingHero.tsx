import Link from "next/link";
import {
  getCurrentCycle,
  getDatasetMeta,
  getRulesForScheme,
  getSchemeById,
  getSourceChanges,
  isRuleHumanVerified,
  isSchemeSourceChanged,
} from "@/lib/data";
import { cycleStatus } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { c } from "./copy";
import { SpriteUse } from "./Sprite";
import { LandingClerkPreview, LandingMotionToggle } from "./LandingMotionControl";
import { StampArtwork } from "./StampArtwork";

const PREVIEW_SCHEME_IDS = ["fulbright-masters", "australia-awards", "lpdp-share"] as const;

/**
 * Step 8a — Static Landing Hero (Beat B0 only, zero scroll-linked motion).
 * Server Component: renders directly into static SSR HTML so the H1 is the LCP element,
 * with ONLY one tiny client island (LandingMotionControl) for the Motion switch and clerk preview.
 */
export function LandingHero() {
  const meta = getDatasetMeta();
  const sourceChanges = getSourceChanges();
  const asOfIso = `${meta.asOf}T12:00:00Z`;

  const previewStamps = PREVIEW_SCHEME_IDS.flatMap((id) => {
    const scheme = getSchemeById(id);
    if (!scheme) return [];
    const rules = getRulesForScheme(scheme.id);
    const cycle = getCurrentCycle(scheme.id);
    const status = cycle ? cycleStatus(cycle, asOfIso) : "unconfirmed";
    const verified = rules.filter((r) => isRuleHumanVerified(r)).length;
    const changed = isSchemeSourceChanged(scheme.id);
    const statusLabel =
      status === "open"
        ? "Open"
        : status === "expected"
          ? "Expected"
          : status === "closed"
            ? "Closed"
            : "Unconfirmed";

    return [
      {
        scheme,
        ruleCount: rules.length,
        verified,
        status,
        statusLabel,
        changed,
      },
    ];
  });

  const lighthouseLabel = `Harbour Sorting Hall · ${meta.shippedSchemeCount} stamps · ${meta.verifiedRuleCount} verified`;

  return (
    <div className="landing-page">
      {/* Top navigation bar (Motion switch, List view, About — no Pause button since no autoplay motion) */}
      <header className="landing-topbar">
        <div className="landing-topbar__inner">
          <Link href="/" className="landing-brand">
            <SpriteUse id="sym-stamp-outline" size={16} decorative />
            <span className="landing-brand__name">{t("site.name")}</span>
            <span className="landing-brand__sub">Post Office</span>
          </Link>

          <nav aria-label="Primary navigation" className="landing-nav">
            <LandingMotionToggle />
            <Link href="/hall?view=list" className="landing-nav__link">
              {t("cta.listView")}
            </Link>
            <Link href="/about" className="landing-nav__link">
              {t("nav.about")}
            </Link>
          </nav>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        {/* Beat B0 Static Layered Hero (100svh with 100vh fallback, zero scroll-linked motion) */}
        <section
          className="landing-hero"
          aria-labelledby="landing-hero-heading"
          data-testid="landing-hero"
        >
          <div className="landing-hero__frame">
            {/* Layered Harbour Post Office static composition (L0, L2, L4, L6) */}
            <div
              className="landing-hero__layers"
              data-testid="landing-hero-layers"
              aria-hidden="true"
            >
              {/* L0: Dawn sky gradient (CSS only) */}
              <div className="landing-layer landing-layer--sky" />

              {/* L2 + L4 + L6: Original engraved Harbour Post Office SVG backdrop */}
              <svg
                viewBox="0 0 1200 680"
                preserveAspectRatio="xMidYMax slice"
                className="landing-hero__svg"
                focusable="false"
              >
                <defs>
                  <pattern
                    id="landing-sky-hatch"
                    width="9"
                    height="9"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="9"
                      stroke="var(--ink-soft)"
                      strokeWidth="0.7"
                      strokeOpacity="0.16"
                    />
                  </pattern>
                  <pattern
                    id="landing-sea-hatch"
                    width="34"
                    height="12"
                    patternUnits="userSpaceOnUse"
                  >
                    <rect width="34" height="12" fill="var(--harbour)" />
                    <path
                      d="M0 6 Q8.5 2 17 6 T34 6"
                      fill="none"
                      stroke="var(--parch)"
                      strokeWidth="1.1"
                      strokeOpacity="0.32"
                    />
                  </pattern>
                </defs>

                {/* L0 engraved sky hatch & dawn sun disc */}
                <rect x="0" y="0" width="1200" height="390" fill="url(#landing-sky-hatch)" />
                <circle
                  cx="920"
                  cy="148"
                  r="58"
                  fill="var(--partly-fill)"
                  stroke="var(--mustard)"
                  strokeWidth="2.5"
                />
                <circle
                  cx="920"
                  cy="148"
                  r="42"
                  fill="var(--gum)"
                  fillOpacity="0.65"
                />

                {/* L2: Horizon & engraved harbour sea band */}
                <path
                  d="M0 370 Q280 356 600 370 T1200 364 L1200 680 L0 680 Z"
                  fill="url(#landing-sea-hatch)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                {/* Quiet distant ship silhouettes (static in Step 8a) */}
                <g transform="translate(650, 356)">
                  <path d="M0 10 L54 10 L46 20 L8 20 Z" fill="var(--mustard)" stroke="var(--ink)" strokeWidth="1.4" />
                  <path d="M18 10 L18 -8 L32 10 Z M34 10 L34 -14 L46 10 Z" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.2" />
                </g>
                <g transform="translate(770, 366)">
                  <path d="M0 8 L38 8 L32 16 L6 16 Z" fill="var(--rose-fill)" stroke="var(--ink)" strokeWidth="1.2" />
                  <path d="M14 8 L14 -5 L26 8 Z" fill="var(--gum)" stroke="var(--ink)" strokeWidth="1.1" />
                </g>

                {/* L4: Coastal headland & Harbour Lighthouse (freshness motif) */}
                <path
                  d="M840 420 Q950 326 1120 344 L1200 358 L1200 520 L820 520 Z"
                  fill="var(--sage-fill)"
                  stroke="var(--ink)"
                  strokeWidth="2"
                />
                {/* Lighthouse tower */}
                <g transform="translate(996, 198)">
                  <polygon
                    points="22,38 42,38 50,152 14,152"
                    fill="var(--gum)"
                    stroke="var(--ink)"
                    strokeWidth="2.2"
                  />
                  <polygon points="19,74 45,74 47,96 17,96" fill="var(--airmail-red)" />
                  <polygon points="16,118 48,118 50,136 14,136" fill="var(--airmail-red)" />
                  <rect x="20" y="20" width="24" height="18" fill="var(--partly-fill)" stroke="var(--ink)" strokeWidth="1.8" />
                  <polygon points="16,20 32,4 48,20" fill="var(--harbour)" stroke="var(--ink)" strokeWidth="1.8" />
                  {/* Static beacon light beam wedge */}
                  <polygon
                    points="20,24 -120,-6 -120,58 20,34"
                    fill="var(--partly-fill)"
                    fillOpacity="0.28"
                  />
                </g>

                {/* L6: Post-office harbour quay wall & archway silhouette */}
                <path
                  d="M0 510 L1200 510 L1200 680 L0 680 Z"
                  fill="var(--parch-2)"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                />
                {/* Arched post-office stonework along quay */}
                <path
                  d="M40 680 L40 564 A54 54 0 0 1 148 564 L148 680 Z M208 680 L208 564 A54 54 0 0 1 316 564 L316 680 Z M884 680 L884 564 A54 54 0 0 1 992 564 L992 680 Z"
                  fill="var(--harbour-deep)"
                  fillOpacity="0.22"
                  stroke="var(--ink-soft)"
                  strokeWidth="1.6"
                />
                {/* Harbour bollards */}
                <rect x="372" y="492" width="18" height="24" rx="4" fill="var(--harbour)" stroke="var(--ink)" strokeWidth="1.6" />
                <rect x="780" y="492" width="18" height="24" rx="4" fill="var(--harbour)" stroke="var(--ink)" strokeWidth="1.6" />
              </svg>
            </div>

            {/* L7: Foreground Editorial Panel (LCP = H1 text, rendered directly in SSR HTML) */}
            <div className="landing-hero__content">
              <div className="landing-hero__editorial">
                <p className="landing-lighthouse-badge" data-testid="landing-lighthouse-label">
                  <span className="landing-lighthouse-badge__dot" aria-hidden="true" />
                  <span>{lighthouseLabel}</span>
                </p>

                <h1 id="landing-hero-heading" className="landing-hero__title">
                  {c("landing.h1")}
                </h1>

                <p className="landing-hero__lede">
                  {c("landing.lede")}
                </p>

                <div className="landing-hero__ctas">
                  <Link
                    href="/hall"
                    className="btn btn--primary"
                    data-testid="landing-enter-hall"
                  >
                    {t("cta.enterHall")}
                  </Link>
                  <Link
                    href="/hall?place=drawer"
                    className="btn btn--secondary"
                    data-testid="landing-quick-check"
                  >
                    {t("cta.quickCheck")}
                  </Link>
                  <Link
                    href="/hall?view=list"
                    className="landing-textlink"
                    data-testid="landing-open-list-view"
                  >
                    {t("cta.openListView")}
                  </Link>
                </div>

                <p className="landing-hero__footnote">
                  {c("landing.footnote")}
                </p>
              </div>

              {/* Static sample postage stamp previews using procedural StampArtwork */}
              <aside
                className="landing-hero__stamps"
                aria-label="Sample scholarship stamps from the catalogue"
              >
                <p className="landing-hero__stamps-label">
                  {c("landing.stampsLabel")}
                </p>
                <div className="landing-stamp-row">
                  {previewStamps.map(({ scheme, ruleCount, verified, status, statusLabel, changed }) => (
                    <div key={scheme.id} className="landing-mini-stamp">
                      <div className="landing-mini-stamp__face">
                        <div className="landing-mini-stamp__top">
                          <span className="landing-mini-stamp__country">
                            {scheme.stamp.countryText}
                          </span>
                          <span className="landing-mini-stamp__status">{statusLabel}</span>
                        </div>
                        <div className="landing-mini-stamp__art">
                          <StampArtwork
                            schemeId={scheme.id}
                            palette={scheme.stamp.palette}
                            motif={scheme.stamp.motif}
                            seed={scheme.stamp.seed}
                            showKillerBars={status === "closed"}
                            showUnverifiedWatermark={status === "unconfirmed"}
                          />
                        </div>
                        <div className="landing-mini-stamp__bottom">
                          <p className="landing-mini-stamp__name">{scheme.shortName}</p>
                          <p className="landing-mini-stamp__meta">
                            {`${t("rules.count", { count: ruleCount })} · ${t("stamps.verified", { count: verified })}`}
                          </p>
                          {changed ? (
                            <p className="landing-mini-stamp__slip">
                              Source changed, re-verify pending
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* Below-the-fold Section 1: How the Sorting Hall works */}
        <section
          className="landing-section"
          aria-labelledby="landing-how-heading"
          data-testid="landing-how-section"
        >
          <div className="landing-section__inner">
            <div className="landing-section__header">
              <h2 id="landing-how-heading" className="landing-section__title">
                {c("landing.howTitle")}
              </h2>
              <p className="landing-section__subtitle">
                {c("landing.howSub")}
              </p>
            </div>

            <LandingClerkPreview />

            <p className="landing-shuttered-note">
              Planned for later versions (shuttered in the Hall): Postmaster&apos;s Counter (AI
              assistant), Document Desk (Examiner, AI assistant), Chart Table (Cartographer), and
              Consular Window (Consul).
            </p>
          </div>
        </section>

        {/* Below-the-fold Section 2: Honest status & transparency strip */}
        <section
          className="landing-transparency"
          aria-labelledby="landing-transparency-heading"
          data-testid="landing-transparency-section"
        >
          <div className="landing-section__inner">
            <h2 id="landing-transparency-heading" className="landing-section__title">
              {c("landing.honestTitle")}
            </h2>

            <blockquote className="landing-disclaimer" data-testid="landing-disclaimer">
              {t("disclaimer.long")}
            </blockquote>

            <dl className="landing-facts">
              <div className="landing-fact">
                <dt>Human verification</dt>
                <dd>{`${meta.verifiedRuleCount} of ${meta.ruleCount} rules verified by a person`}</dd>
              </div>
              <div className="landing-fact">
                <dt>Shipped catalogue</dt>
                <dd>{`${meta.shippedSchemeCount} shipped stamps (data ${meta.dataVersion})`}</dd>
              </div>
              <div className="landing-fact">
                <dt>Source monitor (Step 5b)</dt>
                <dd>
                  {`${sourceChanges.summary.changed} simulated source changes pending re-verify · ${sourceChanges.summary.unchecked} sources unchecked`}
                </dd>
              </div>
              <div className="landing-fact">
                <dt>Privacy</dt>
                <dd>Browser-local storage only. No account, no server database.</dd>
              </div>
            </dl>

            <div className="landing-transparency__actions">
              <Link href="/hall" className="btn btn--primary">
                {t("cta.enterHall")}
              </Link>
              <Link href="/about" className="btn btn--secondary">
                Read full status &amp; sources on About
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <p className="landing-footer__copy">{t("disclaimer.short")}</p>
          <nav aria-label="Footer links" className="landing-footer__links">
            <Link href="/hall">Sorting Hall</Link>
            <Link href="/hall?view=list">List view</Link>
            <Link href="/about">About</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
