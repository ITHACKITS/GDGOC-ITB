"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import "@/styles/about-almanac.css";
import { LazyAsciiCreatureBackdropCanvas as AsciiCreatureBackdropCanvas } from "./lazy";
import { DeleteMyDataButton } from "./DeleteMyDataButton";
import { TopBar } from "./TopBar";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";

export interface AboutDatasetMeta {
  readonly dataVersion: string;
  readonly shortHash: string;
  readonly ruleCount: number;
  readonly verifiedRuleCount: number;
  readonly shippedSchemeCount: number;
  readonly asOf: string;
}

export interface AboutSourceAtlasItem {
  readonly id: string;
  readonly name: string;
  readonly shortName: string;
  readonly providerName: string;
  readonly country: string;
  readonly countryText: string;
  readonly degree: string;
  readonly tier: string;
  readonly ruleCount: number;
  readonly officialUrl: string;
  readonly domain: string;
  readonly screenshotUrl: string;
}

export interface AboutMonographClientProps {
  readonly meta: AboutDatasetMeta;
  readonly sources: readonly AboutSourceAtlasItem[];
  readonly disclaimerLongEn: string;
  readonly nonAffiliationEn: string;
  readonly verificationLiteral: string;
  readonly swarmDisclosureEn: string;
}

type AtlasFilter = "all" | "tier-a" | "listings";

const DISCLAIMER_LONG_ID =
  "Hasil pemeriksaan berasal dari mesin aturan yang menerapkan persyaratan resmi. Setiap syarat menampilkan tautan ke sumber resmi penyelenggara. AI membantu menjelaskan, menyusun rencana, dan menjawab pertanyaan. AI tidak mengambil keputusan, dan penyelenggara beasiswa selalu memegang keputusan akhir.";

const SWARM_DISCLOSURE_ID =
  "Penunjuk animasi hanyalah dekorasi. Aplikasi baru menyimpan perubahan setelah kamu menekan tombol Apply.";

const NON_AFFILIATION_ID =
  "Overseas adalah proyek mahasiswa independen. Proyek ini tidak berafiliasi, didukung, maupun disponsori oleh penyelenggara beasiswa, pemerintah, atau universitas mana pun yang disebutkan. Nama program hanya dipakai untuk identifikasi; selalu pastikan syarat terbaru di situs resmi.";

export function AboutMonographClient({
  meta,
  sources,
  disclaimerLongEn,
  nonAffiliationEn,
  verificationLiteral,
  swarmDisclosureEn,
}: AboutMonographClientProps) {
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [atlasFilter, setAtlasFilter] = useState<AtlasFilter>("all");

  const visibleSources = useMemo(() => {
    if (atlasFilter === "tier-a") return sources.filter((s) => s.tier === "A");
    if (atlasFilter === "listings") return sources.filter((s) => s.tier !== "A");
    return sources;
  }, [atlasFilter, sources]);

  const heroSources = useMemo(() => {
    const wanted = ["chevening", "lpdp-share", "fulbright-masters"];
    const picked = wanted
      .map((id) => sources.find((s) => s.id === id))
      .filter((s): s is AboutSourceAtlasItem => Boolean(s));
    return picked.length === 3 ? picked : sources.slice(0, 3);
  }, [sources]);

  const verificationBadgeText =
    meta.verifiedRuleCount === 0
      ? isId
        ? `0 Terverifikasi (${verificationLiteral})`
        : verificationLiteral
      : isId
        ? `${meta.verifiedRuleCount} Terverifikasi`
        : `${meta.verifiedRuleCount} Verified`;

  const tierACount = sources.filter((s) => s.tier === "A").length;
  const listingsCount = sources.length - tierACount;

  return (
    <div className="pc-shell about-shell" data-time-theme={activeTheme}>
      <AsciiCreatureBackdropCanvas species="dolphins" />
      <TopBar contextLink={{ href: "/plans", label: isId ? "Rencana" : "Plans" }} />

      <main id="main" tabIndex={-1} className="almanac-main">
        {/* Opening Editorial Spread */}
        <section className="almanac-hero" aria-labelledby="almanac-title">
          <div className="almanac-hero__copy">
            <h1 id="almanac-title" className="almanac-hero__title">
              {isId
                ? "Dibangun terbuka, berakar pada portal beasiswa resmi."
                : "Built in the open, grounded in official portals."}
            </h1>

            <p className="almanac-hero__honesty" data-testid="about-honesty-string">
              {isId ? DISCLAIMER_LONG_ID : disclaimerLongEn}
            </p>

            <div className="almanac-hero__actions">
              <Link
                href="/start"
                transitionTypes={["nav-forward"]}
                className="about-pill-btn about-pill-btn--primary"
              >
                {isId ? "Mulai pemeriksaan" : "Start a check"}
              </Link>
              <Link
                href="/"
                transitionTypes={["nav-back"]}
                className="about-pill-btn about-pill-btn--secondary"
              >
                {isId ? "Kembali ke beranda" : "Back to landing"}
              </Link>
            </div>
          </div>

          <div className="almanac-hero__provenance">
            <div className="almanac-collage" aria-hidden="true">
              {heroSources.map((src, idx) => (
                <figure
                  key={src.id}
                  className={`almanac-collage__tile almanac-collage__tile--${idx}`}
                >
                  <img src={src.screenshotUrl} alt="" className="almanac-collage__img" />
                  <figcaption className="about-tabular">{src.shortName}</figcaption>
                </figure>
              ))}
            </div>

            <dl className="almanac-stamp-ledger">
              <div>
                <dt>{isId ? "Portal Beasiswa" : "Scholarship Portals"}</dt>
                <dd className="about-tabular">
                  {meta.shippedSchemeCount} {isId ? "program resmi" : "official programmes"}
                </dd>
              </div>
              <div>
                <dt>{isId ? "Persyaratan Terbaca" : "Published Criteria"}</dt>
                <dd className="about-tabular">
                  {meta.ruleCount} {isId ? "aturan tercatat" : "published rules"}
                </dd>
              </div>
              <div>
                <dt>{isId ? "Tinjauan Sumber" : "Independent Review"}</dt>
                <dd data-testid="about-verified-count">
                  <span className="almanac-caution-mark">{verificationBadgeText}</span>
                  {" · "}
                  {isId ? "Selalu cek portal resmi" : "Always confirm at source"}
                </dd>
              </div>
              <div>
                <dt>{isId ? "Pembaruan Katalog" : "Catalogue Updated"}</dt>
                <dd className="about-tabular">{meta.asOf}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Official Scholarship Source Portal Atlas (Live Website Captures) */}
        <section
          id="source-atlas"
          className="almanac-section"
          aria-labelledby="almanac-atlas-heading"
          data-testid="about-source-atlas"
        >
          <div className="almanac-section__head">
            <div>
              <h2 id="almanac-atlas-heading" className="almanac-section__title">
                {isId ? "Atlas Portal Beasiswa Resmi" : "Official Scholarship Portal Atlas"}
              </h2>
              <p className="almanac-section__lead">
                {isId
                  ? "Setiap program di Overseas tertaut langsung ke situs resmi penyelenggara. Pratinjau halaman di bawah memudahkan kamu memeriksa pedoman langsung dari sumbernya."
                  : "Every scholarship in Overseas links directly to its official provider website. Browse live previews of all 15 portals below and confirm requirements directly at the source."}
              </p>
            </div>

            <div className="about-filter-bar" role="group" aria-label="Filter scholarship portals">
              <button
                type="button"
                className={`about-filter-pill${atlasFilter === "all" ? " is-active" : ""}`}
                onClick={() => setAtlasFilter("all")}
              >
                <span>{isId ? "Semua" : "All"}</span>
                <span className="about-filter-pill__count">{sources.length}</span>
              </button>
              <button
                type="button"
                className={`about-filter-pill${atlasFilter === "tier-a" ? " is-active" : ""}`}
                onClick={() => setAtlasFilter("tier-a")}
              >
                <span>{isId ? "Aturan Lengkap" : "Full Rule Checks"}</span>
                <span className="about-filter-pill__count">{tierACount}</span>
              </button>
              <button
                type="button"
                className={`about-filter-pill${atlasFilter === "listings" ? " is-active" : ""}`}
                onClick={() => setAtlasFilter("listings")}
              >
                <span>{isId ? "Direktori Portal" : "Portal Directory"}</span>
                <span className="about-filter-pill__count">{listingsCount}</span>
              </button>
            </div>
          </div>

          <div className="almanac-atlas-grid">
            {visibleSources.map((src) => (
              <article key={src.id} className="almanac-source-card" data-testid={`about-source-${src.id}`}>
                <a
                  href={src.officialUrl || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="almanac-source-card__frame"
                  title={`Open official ${src.name} website`}
                >
                  <div className="almanac-source-card__bar">
                    <span className="about-tabular almanac-source-card__domain">{src.domain}</span>
                    <span className="about-tabular almanac-source-card__tier">
                      {src.countryText}
                    </span>
                  </div>
                  <img
                    src={src.screenshotUrl}
                    alt={`${src.name} official website preview`}
                    loading="lazy"
                    className="almanac-source-card__img"
                  />
                </a>

                <div className="almanac-source-card__body">
                  <div className="almanac-source-card__top">
                    <h3 className="almanac-source-card__name">{src.name}</h3>
                    <span className="about-tabular almanac-source-card__country">
                      {src.country}
                    </span>
                  </div>
                  <p className="almanac-source-card__meta">
                    {src.providerName} · {src.degree}
                    {src.ruleCount > 0
                      ? ` · ${src.ruleCount} ${isId ? "syarat tercatat" : "published criteria"}`
                      : isId
                        ? " · Tautan resmi"
                        : " · Official directory"}
                  </p>

                  <div className="almanac-source-card__actions">
                    {src.officialUrl && (
                      <a
                        href={src.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="almanac-link"
                      >
                        {isId ? "Kunjungi situs resmi" : "Visit official site"}
                      </a>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* How Rules & AI Work Together */}
        <section
          id="ai-disclosure"
          className="almanac-section almanac-boundary-section"
          aria-labelledby="about-ai-heading"
        >
          <div className="almanac-boundary-split">
            <div className="almanac-boundary-quote-col">
              <h2 id="about-ai-heading" className="almanac-section__title">
                {isId
                  ? "Cara kerja pemeriksaan aturan dan AI"
                  : "How rule checks and AI work together"}
              </h2>
              <blockquote className="about-pullquote">
                <p data-testid="about-swarm-disclosure">
                  {isId ? SWARM_DISCLOSURE_ID : swarmDisclosureEn}
                </p>
              </blockquote>
              <p className="about-fact-line">
                {isId ? "Bukan keputusan kelayakan resmi." : "Not an eligibility decision."}
              </p>
            </div>

            <div className="almanac-boundary-pillars">
              <div className="almanac-pillar">
                <h3>{isId ? "Pemeriksaan berbasis syarat resmi" : "Published criteria checking"}</h3>
                <p>
                  {isId
                    ? "Setiap persyaratan beasiswa dicocokkan langsung dengan profil studimu dan disertai tautan ke halaman resmi penyelenggara agar mudah kamu verifikasi ulang."
                    : "Published scholarship criteria are checked consistently against your study profile, with every requirement linked back to its official provider page for direct verification."}
                </p>
              </div>
              <div className="almanac-pillar">
                <h3>{isId ? "Pendampingan AI yang transparan" : "Transparent AI assistance"}</h3>
                <p>
                  {isId
                    ? "AI membantu merangkum langkah persiapan, memberi masukan esai, dan mengusulkan pembaruan rencana. Perubahan hanya disimpan jika kamu sendiri yang menekan Apply."
                    : "AI drafts plain-language explanations, document feedback, and suggested updates. Nothing changes your plan automatically, and Overseas never outputs percentage admission odds."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Privacy, UU PDP & Local Data Removal */}
        <section
          id="privacy"
          className="almanac-section"
          aria-labelledby="about-privacy-heading"
        >
          <h2 id="about-privacy-heading" className="almanac-section__title">
            {isId
              ? "Privasi dan kendali data (UU PDP No. 27 Tahun 2022)"
              : "Privacy and your data (UU PDP Law 27/2022)"}
          </h2>

          <dl className="almanac-privacy-grid">
            <div className="almanac-privacy-item">
              <dt>{isId ? "Dokumen CV tetap di perangkatmu" : "Your CV stays on your device"}</dt>
              <dd>
                {isId
                  ? "Berkas CV diproses di browser kamu. Teks CV tidak pernah disimpan permanen di penyimpanan perangkat atau dibagikan tanpa kotak persetujuan yang kamu centang sendiri."
                  : "Your CV is processed in your browser. Raw CV text is never saved permanently on your device or shared externally without your explicit consent."}
              </dd>
            </div>

            <div className="almanac-privacy-item">
              <dt>{isId ? "Rencana tersimpan di browser" : "Saved plans stay in your browser"}</dt>
              <dd>
                {isId
                  ? "Kamu bisa menyimpan hingga 20 rencana beasiswa langsung di browser perangkat ini, hanya memuat ringkasan jawaban studimu tanpa menyimpan teks CV mentah."
                  : "You can save up to 20 scholarship plans directly on this browser, keeping only your study answers and milestones with zero raw CV text."}
              </dd>
            </div>

            <div className="almanac-privacy-item">
              <dt>{isId ? "Proyek mahasiswa independen" : "Independent student project"}</dt>
              <dd>{isId ? NON_AFFILIATION_ID : nonAffiliationEn}</dd>
            </div>
          </dl>

          <div className="about-data-control">
            <p className="about-data-control__note">
              {isId
                ? "Hapus semua rencana tersimpan dan preferensi pribadi dari browser ini kapan saja."
                : "Remove all saved plans and personal preferences from this browser anytime."}
            </p>
            <DeleteMyDataButton />
          </div>
        </section>
      </main>
    </div>
  );
}
