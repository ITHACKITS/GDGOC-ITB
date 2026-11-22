"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import "@/styles/about-almanac.css";
import { AsciiCreatureBackdropCanvas } from "./AsciiCreatureBackdropCanvas";
import { DeleteMyDataButton } from "./DeleteMyDataButton";
import { TopBar } from "./TopBar";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";

export interface AboutStatusRow {
  readonly capability: string;
  readonly status: string;
  readonly note: string;
}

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
  readonly summaryNote: string;
}

export interface AboutMonographClientProps {
  readonly meta: AboutDatasetMeta;
  readonly statusSource: string;
  readonly statusAsOf: string;
  readonly rows: readonly AboutStatusRow[];
  readonly sources: readonly AboutSourceAtlasItem[];
  readonly disclaimerLongEn: string;
  readonly nonAffiliationEn: string;
  readonly verificationLiteral: string;
  readonly swarmDisclosureEn: string;
}

type StatusCategory = "done" | "simulated" | "shuttered" | "planned";
type StatusFilter = "all" | StatusCategory;
type AtlasFilter = "all" | "tier-a" | "listings";

function classifyStatus(status: string): StatusCategory {
  if (/planned/i.test(status)) return "planned";
  if (/shuttered/i.test(status)) return "shuttered";
  if (/simulated/i.test(status)) return "simulated";
  return "done";
}

function statusGlyph(category: StatusCategory): string {
  if (category === "done") return "●";
  if (category === "simulated") return "◐";
  return "○";
}

function localizeStatusLabel(status: string, isId: boolean): string {
  if (!isId) return status;
  return status
    .replace(/\bDone, Simulated \(without API key\)/gi, "Selesai, Simulasi (tanpa kunci API)")
    .replace(/\bDone, Simulated \(decorative Runners\)/gi, "Selesai, Simulasi (Pelari dekoratif)")
    .replace(/\bDone, Simulated in the trial\)/gi, "Selesai, Simulasi pada uji coba")
    .replace(/\bDone, Simulated in the trial\b/gi, "Selesai, Simulasi pada uji coba")
    .replace(/\bDone, Simulated\b/gi, "Selesai, Simulasi")
    .replace(/\bDone \(automated axe \+ keyboard\)/gi, "Selesai (axe otomatis + keyboard)")
    .replace(/\bDone \(shuttered placeholder\)/gi, "Selesai (placeholder tertutup)")
    .replace(/\bPlanned \(full product only\)/gi, "Direncanakan (produk penuh saja)")
    .replace(/\bVerified\b/g, "Terverifikasi")
    .replace(/\bUnverified\b/g, "Belum diverifikasi")
    .replace(/\bLocal-only\b/g, "Lokal saja")
    .replace(/\bSimulated\b/g, "Simulasi")
    .replace(/\bShuttered\b/g, "Tertutup")
    .replace(/\bPlanned\b/g, "Direncanakan")
    .replace(/\bDone\b/g, "Selesai");
}

function localizeStatusNote(note: string, isId: boolean): string {
  if (!isId) return note;
  if (!note) return "Tidak ada catatan.";
  return note
    .replace(
      /\bResearch only; read by AI agents; no person has re-read the rules yet; 0 of 68 rules human-verified\b/i,
      "Khusus riset; dibaca agen AI; belum ada peninjauan manusia; 0 dari 68 aturan terverifikasi manusia",
    )
    .replace(/\bUpdated for Overseas redesign/gi, "Diperbarui untuk desain Overseas")
    .replace(/\bhuman team review Planned\b/gi, "tinjauan tim manusia direncanakan")
    .replace(/\bConvenience sample\b/gi, "Sampel konveniens")
    .replace(/\b15 shipped schemes, 68 rules \(0 Verified\)/gi, "15 skema aktif, 68 aturan (0 Terverifikasi)")
    .replace(
      /\bDeterministic TypeScript engine in backend and lib\/engine; all golden and invariant suites passing\b/gi,
      "Mesin TypeScript deterministik di backend dan lib/engine; seluruh uji golden dan invarian lolos",
    )
    .replace(
      /\bNot in the prototype; all plans stay in browser localStorage\b/gi,
      "Tidak ada di prototipe; semua rencana tersimpan di localStorage browser",
    )
    .replace(/\bVerified by\b/gi, "Diverifikasi oleh")
    .replace(/\b0 Verified\b/g, "0 Terverifikasi")
    .replace(/\bPlanned\b/g, "Direncanakan")
    .replace(/\bSimulated\b/g, "Simulasi");
}

const DISCLAIMER_LONG_ID =
  "Hasil pemeriksaan berasal dari mesin aturan yang menerapkan persyaratan resmi. Setiap syarat menampilkan sumber dan status peninjauan oleh manusia. AI membantu menjelaskan, menyusun rencana, dan menjawab pertanyaan. AI tidak mengambil keputusan, dan penyelenggara beasiswa selalu memegang keputusan akhir.";

const SWARM_DISCLOSURE_ID =
  "Penunjuk animasi hanyalah dekorasi. Aplikasi baru menyimpan perubahan setelah kamu menekan tombol Apply.";

const NON_AFFILIATION_ID =
  "Overseas adalah proyek mahasiswa independen. Proyek ini tidak berafiliasi, didukung, maupun disponsori oleh penyelenggara beasiswa, pemerintah, atau universitas mana pun yang disebutkan. Nama program hanya dipakai untuk identifikasi. Ringkasan aturan ditulis ulang beserta tautan ke halaman resmi; selalu pastikan ulang di situs resmi.";

export function AboutMonographClient({
  meta,
  statusSource,
  statusAsOf,
  rows,
  sources,
  disclaimerLongEn,
  nonAffiliationEn,
  verificationLiteral,
  swarmDisclosureEn,
}: AboutMonographClientProps) {
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [activeFilter, setActiveFilter] = useState<StatusFilter>("all");
  const [atlasFilter, setAtlasFilter] = useState<AtlasFilter>("all");
  const [expandedSourceId, setExpandedSourceId] = useState<string | null>(null);

  const classifiedRows = useMemo(
    () => rows.map((row) => ({ row, category: classifyStatus(row.status) })),
    [rows],
  );

  const counts = useMemo(() => {
    const tally = {
      all: classifiedRows.length,
      done: 0,
      simulated: 0,
      shuttered: 0,
      planned: 0,
    };
    for (const item of classifiedRows) {
      tally[item.category] += 1;
    }
    return tally;
  }, [classifiedRows]);

  const visibleRows = useMemo(() => {
    if (activeFilter === "all") return classifiedRows;
    return classifiedRows.filter((item) => item.category === activeFilter);
  }, [activeFilter, classifiedRows]);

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

  const filterItems: readonly {
    readonly id: StatusFilter;
    readonly label: string;
    readonly count: number;
  }[] = [
    { id: "all", label: isId ? "Semua" : "All", count: counts.all },
    { id: "done", label: isId ? "Selesai" : "Done", count: counts.done },
    { id: "simulated", label: isId ? "Simulasi" : "Simulated", count: counts.simulated },
    { id: "shuttered", label: isId ? "Tertutup" : "Shuttered", count: counts.shuttered },
    { id: "planned", label: isId ? "Rencana" : "Planned", count: counts.planned },
  ];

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
                <dt>{isId ? "Versi Dataset" : "Dataset Edition"}</dt>
                <dd className="about-tabular">{meta.dataVersion}</dd>
              </div>
              <div>
                <dt>SHA-256</dt>
                <dd className="about-tabular">{meta.shortHash}</dd>
              </div>
              <div>
                <dt>{isId ? "Status Verifikasi" : "Human Review"}</dt>
                <dd data-testid="about-verified-count">
                  <span className="almanac-caution-mark">{verificationBadgeText}</span>
                  {" · "}
                  {isId
                    ? `${meta.verifiedRuleCount} dari ${meta.ruleCount} aturan diverifikasi manusia`
                    : `${meta.verifiedRuleCount} of ${meta.ruleCount} rules verified by a person`}
                </dd>
              </div>
              <div>
                <dt>{isId ? "Portal Terindeks" : "Indexed Portals"}</dt>
                <dd className="about-tabular">
                  {meta.shippedSchemeCount} ({meta.asOf})
                </dd>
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
                  ? "Setiap skema di Overseas tertaut langsung ke situs resmi penyelenggara. Pratinjau tangkapan layar di bawah membantu memverifikasi sumber sebelum melamar."
                  : "Every scheme in Overseas links directly to its official provider page. Inspect live captures of all 15 source portals below and verify guidelines directly at the source."}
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
                <span>{isId ? "Aturan Penuh (Tier A)" : "Full Rules (Tier A)"}</span>
                <span className="about-filter-pill__count">{tierACount}</span>
              </button>
              <button
                type="button"
                className={`about-filter-pill${atlasFilter === "listings" ? " is-active" : ""}`}
                onClick={() => setAtlasFilter("listings")}
              >
                <span>{isId ? "Daftar Resmi (Tier B/C)" : "Listings (Tier B/C)"}</span>
                <span className="about-filter-pill__count">{listingsCount}</span>
              </button>
            </div>
          </div>

          <div className="almanac-atlas-grid">
            {visibleSources.map((src) => {
              const isOpen = expandedSourceId === src.id;
              return (
                <article key={src.id} className="almanac-source-card" data-testid={`about-source-${src.id}`}>
                  <a
                    href={src.officialUrl || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="almanac-source-card__frame"
                    aria-label={`Open official ${src.name} website`}
                  >
                    <div className="almanac-source-card__bar">
                      <span className="about-tabular almanac-source-card__domain">{src.domain}</span>
                      <span className="about-tabular almanac-source-card__tier">
                        Tier {src.tier}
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
                        ? ` · ${src.ruleCount} ${isId ? "aturan terkode" : "encoded rules"}`
                        : isId
                          ? " · Daftar referensi"
                          : " · Reference listing"}
                    </p>

                    {isOpen && src.summaryNote && (
                      <p className="almanac-source-card__note">{src.summaryNote}</p>
                    )}

                    <div className="almanac-source-card__actions">
                      {src.officialUrl && (
                        <a
                          href={src.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="almanac-link"
                        >
                          {isId ? "Kunjungi portal resmi" : "Visit official portal"}
                        </a>
                      )}
                      {src.summaryNote && (
                        <button
                          type="button"
                          className="almanac-note-toggle"
                          onClick={() => setExpandedSourceId(isOpen ? null : src.id)}
                          aria-expanded={isOpen}
                        >
                          {isOpen
                            ? isId
                              ? "Tutup catatan"
                              : "Hide note"
                            : isId
                              ? "Catatan verifikasi"
                              : "Audit note"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Architecture & AI Boundary Split */}
        <section
          id="ai-disclosure"
          className="almanac-section almanac-boundary-section"
          aria-labelledby="about-ai-heading"
        >
          <div className="almanac-boundary-split">
            <div className="almanac-boundary-quote-col">
              <h2 id="about-ai-heading" className="almanac-section__title">
                {isId
                  ? "Batas tegas antara mesin aturan dan AI"
                  : "A strict line between rules and AI"}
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
                <h3>{isId ? "Mesin aturan deterministik" : "Deterministic rules engine"}</h3>
                <p>
                  {isId
                    ? "Persyaratan beasiswa yang dipublikasikan dievaluasi oleh kode TypeScript berdasarkan jawabanmu. Setiap syarat mencantumkan tautan sumber resmi serta status apakah manusia sudah meninjaunya ulang."
                    : "Published scholarship criteria are evaluated in deterministic TypeScript against your answers. Every requirement links to its official source URL and displays whether a human has re-read it."}
                </p>
              </div>
              <div className="almanac-pillar">
                <h3>{isId ? "Bantuan AI opsional" : "Optional AI assistance"}</h3>
                <p>
                  {isId
                    ? "AI menyusun penjelasan sederhana, tinjauan dokumen, dan usulan perubahan lewat chat. Usulan tidak pernah mengubah rencanamu secara diam-diam, dan tidak ada keluaran Overseas yang merupakan keputusan kelayakan."
                    : "AI drafts plain-language explanations, document checks, and chat edit proposals. Proposals never mutate your plan silently, and nothing on Overseas is an eligibility decision."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Honest Build Status Ledger */}
        <section
          id="build-status"
          className="almanac-section"
          aria-labelledby="about-status-heading"
        >
          <div className="almanac-section__head">
            <div>
              <h2 id="about-status-heading" className="almanac-section__title">
                {isId ? "Status pengembangan terbuka" : "Honest build status"}
              </h2>
              <p className="almanac-section__lead">
                {isId
                  ? `Ditampilkan langsung dari data/status.json (${statusSource}, per ${statusAsOf}). ${counts.done} Selesai, ${counts.simulated} Simulasi, ${counts.shuttered} Tertutup, ${counts.planned} Direncanakan.`
                  : `Rendered verbatim from data/status.json (${statusSource}, as of ${statusAsOf}). ${counts.done} Done, ${counts.simulated} Simulated, ${counts.shuttered} Shuttered, ${counts.planned} Planned.`}
              </p>
            </div>

            <div
              className="about-filter-bar"
              role="group"
              aria-label={isId ? "Filter status kapabilitas" : "Filter capability status"}
            >
              {filterItems.map((item) => {
                const isSelected = activeFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`about-filter-pill${isSelected ? " is-active" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => setActiveFilter(item.id)}
                    data-testid={`about-status-filter-${item.id}`}
                  >
                    <span>{item.label}</span>
                    <span className="about-filter-pill__count">{item.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="about-ledger-wrap">
            <table className="about-ledger-table" data-testid="about-status-table">
              <caption>
                {isId
                  ? `Status kapabilitas Overseas (${visibleRows.length} dari ${rows.length} baris, per ${statusAsOf})`
                  : `Overseas capability status (${visibleRows.length} of ${rows.length} rows, as of ${statusAsOf})`}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{isId ? "Kapabilitas" : "Capability"}</th>
                  <th scope="col">Status</th>
                  <th scope="col">{isId ? "Catatan" : "Note"}</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="about-ledger-empty">
                      {isId
                        ? "Tidak ada kapabilitas yang cocok dengan filter ini."
                        : "No capabilities match this filter."}
                    </td>
                  </tr>
                ) : (
                  visibleRows.map(({ row, category }) => (
                    <tr key={row.capability}>
                      <td className="about-ledger-cap" data-label={isId ? "Kapabilitas" : "Capability"}>
                        {row.capability}
                      </td>
                      <td
                        className={`about-ledger-status about-ledger-status--${category}`}
                        data-label="Status"
                      >
                        <span className="about-ledger-status__glyph" aria-hidden="true">
                          {statusGlyph(category)}
                        </span>
                        <span>{localizeStatusLabel(row.status, isId)}</span>
                      </td>
                      <td className="about-ledger-note" data-label={isId ? "Catatan" : "Note"}>
                        {localizeStatusNote(row.note, isId)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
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
              ? "Privasi dan data (UU PDP No. 27 Tahun 2022)"
              : "Privacy and data (UU PDP Law 27/2022)"}
          </h2>

          <dl className="almanac-privacy-grid">
            <div className="almanac-privacy-item">
              <dt>{isId ? "File CV dan memori browser" : "CV files and browser memory"}</dt>
              <dd>
                {isId ? (
                  <>
                    File CV tetap berada di dalam browser. Teks hasil ekstraksi hanya disimpan di
                    memori halaman dan tidak pernah ditulis ke <code>localStorage</code> maupun
                    parameter URL. Jika layanan AI aktif, teks hanya dikirim setelah kotak
                    persetujuan dicentang secara sadar.
                  </>
                ) : (
                  <>
                    Your CV stays inside your browser. Extracted text lives in page memory only and
                    is never written to <code>localStorage</code> or URL parameters. When a live AI
                    key is configured, text leaves your browser only after you tick explicit consent.
                  </>
                )}
              </dd>
            </div>

            <div className="almanac-privacy-item">
              <dt>{isId ? "Rencana tersimpan di localStorage" : "Saved plans in localStorage"}</dt>
              <dd>
                {isId ? (
                  <>
                    Rencana beasiswa tersimpan lokal pada perangkatmu di bawah kunci{" "}
                    <code>overseas.plans</code> (maksimal 20 rencana), hanya memuat jawaban turunan
                    tanpa teks CV mentah.
                  </>
                ) : (
                  <>
                    Saved plans stay locally on your device under <code>overseas.plans</code>,
                    capped at 20 plans, containing derived answers only with zero raw CV text.
                  </>
                )}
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
                ? "Hapus semua rencana lokal, sesi kantor agen aktif, dan preferensi dari browser ini."
                : "Remove all locally saved plans, active office runs, and preferences from this browser."}
            </p>
            <DeleteMyDataButton />
          </div>
        </section>
      </main>
    </div>
  );
}
