"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AsciiCreatureBackdropCanvas } from "./AsciiCreatureBackdropCanvas";
import { DeleteMyDataButton } from "./DeleteMyDataButton";
import { TopBarV2 } from "./TopBarV2";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";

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

export interface AboutMonographClientProps {
  readonly meta: AboutDatasetMeta;
  readonly statusSource: string;
  readonly statusAsOf: string;
  readonly rows: readonly AboutStatusRow[];
  readonly disclaimerLongEn: string;
  readonly nonAffiliationEn: string;
  readonly verificationLiteral: string;
  readonly swarmDisclosureEn: string;
}

type StatusCategory = "done" | "simulated" | "shuttered" | "planned";
type StatusFilter = "all" | StatusCategory;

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
    .replace(/\bLocal-only\b/gi, "Lokal saja")
    .replace(/\bSimulated\b/gi, "Simulasi")
    .replace(/\bShuttered\b/gi, "Tertutup")
    .replace(/\bPlanned\b/gi, "Direncanakan")
    .replace(/\bDone\b/g, "Selesai");
}

function localizeStatusNote(note: string, isId: boolean): string {
  if (!isId) return note;
  if (!note) return "Tidak ada catatan.";
  return note
    .replace(/\bResearch only; read by AI agents; no person has re-read the rules yet; 0 of 68 rules human-verified\b/i, "Khusus riset; dibaca agen AI; belum ada peninjauan manusia; 0 dari 68 aturan terverifikasi manusia")
    .replace(/\bUpdated for Overseas v2 redesign/gi, "Diperbarui untuk desain ulang Overseas v2")
    .replace(/\bhuman team review Planned\b/gi, "tinjauan tim manusia direncanakan")
    .replace(/\bConvenience sample\b/gi, "Sampel konveniens")
    .replace(/\b15 shipped schemes, 68 rules \(0 Verified\)/gi, "15 skema aktif, 68 aturan (0 Terverifikasi)")
    .replace(/\bDeterministic TypeScript engine in backend and lib\/engine; all golden and invariant suites passing\b/gi, "Mesin TypeScript deterministik di backend dan lib/engine; seluruh uji golden dan invarian lolos")
    .replace(/\bNot in the prototype; all plans stay in browser localStorage\b/gi, "Tidak ada di prototipe; semua rencana tersimpan di localStorage browser")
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
  disclaimerLongEn,
  nonAffiliationEn,
  verificationLiteral,
  swarmDisclosureEn,
}: AboutMonographClientProps) {
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [activeFilter, setActiveFilter] = useState<StatusFilter>("all");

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

  const navItems = [
    { href: "#dataset", num: "01", label: isId ? "Ringkasan" : "Summary" },
    { href: "#build-status", num: "02", label: isId ? "Status progres" : "Build status" },
    { href: "#ai-disclosure", num: "03", label: "AI & Sorting Crew" },
    { href: "#privacy", num: "04", label: isId ? "Privasi & UU PDP" : "Privacy & UU PDP" },
  ] as const;

  return (
    <div className="pc-shell about-shell" data-time-theme={activeTheme}>
      <AsciiCreatureBackdropCanvas species="dolphins" />
      <TopBarV2 contextLink={{ href: "/plans", label: isId ? "Rencana" : "Plans" }} />

      <main id="main" tabIndex={-1} className="about-broadsheet">
        {/* Left Sticky Colophon Rail (32%, single blur surface per R-10) */}
        <aside className="about-rail" aria-label={isId ? "Ringkasan kolofon" : "Colophon summary"}>
          <header className="about-rail__head">
            <h1 className="about-rail__title">
              {isId ? "Tentang Overseas" : "About Overseas"}
            </h1>
            <p className="about-rail__status-line">
              <span className="about-rail__verified-mark">{verificationBadgeText}</span>
              <span className="about-rail__status-note">
                {isId ? "Mesin aturan + bantuan AI opsional" : "Rules engine + optional AI assist"}
              </span>
            </p>
            <p className="about-rail__honesty" data-testid="about-honesty-string">
              {isId ? DISCLAIMER_LONG_ID : disclaimerLongEn}
            </p>
          </header>

          <dl className="about-rail__ledger" aria-label={isId ? "Metadata cepat" : "Quick dataset metadata"}>
            <div className="about-rail__datum">
              <dt>{isId ? "Versi dataset" : "Dataset version"}</dt>
              <dd className="about-tabular">{meta.dataVersion}</dd>
            </div>
            <div className="about-rail__datum">
              <dt>SHA-256</dt>
              <dd className="about-tabular">{meta.shortHash}</dd>
            </div>
            <div className="about-rail__datum">
              <dt>{isId ? "Verifikasi manusia" : "Human verification"}</dt>
              <dd className="about-tabular">
                {isId
                  ? `${meta.verifiedRuleCount} / ${meta.ruleCount} aturan`
                  : `${meta.verifiedRuleCount} / ${meta.ruleCount} rules`}
              </dd>
            </div>
            <div className="about-rail__datum">
              <dt>{isId ? "Skema aktif" : "Shipped schemes"}</dt>
              <dd className="about-tabular">{meta.shippedSchemeCount}</dd>
            </div>
          </dl>

          <nav
            className="about-rail__nav"
            aria-label={isId ? "Navigasi bagian halaman" : "On this page"}
          >
            {navItems.map((item) => (
              <a key={item.href} href={item.href} className="about-rail__jump">
                <span className="about-rail__jump-num">{item.num}</span>
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          <div className="about-rail__actions">
            <Link
              href="/start"
              transitionTypes={["nav-forward"]}
              className="about-pill-btn about-pill-btn--primary"
            >
              {isId ? "Mulai" : "Start"}
            </Link>
            <Link
              href="/"
              transitionTypes={["nav-back"]}
              className="about-pill-btn about-pill-btn--secondary"
            >
              {isId ? "Kembali ke beranda" : "Back to landing"}
            </Link>
          </div>
        </aside>

        {/* Right Continuous Matte Monograph Folio (68%, 0 blur, hairline-divided sections) */}
        <article className="about-folio">
          {/* Section 01: Dataset & Verification Ledger */}
          <section
            id="dataset"
            className="about-band"
            aria-labelledby="about-dataset-heading"
          >
            <div className="about-band__header">
              <span className="about-band__num" aria-hidden="true">01</span>
              <h2 id="about-dataset-heading" className="about-band__heading">
                {isId ? "Ringkasan dataset dan verifikasi" : "Dataset and verification summary"}
              </h2>
            </div>

            <dl className="about-datum-strip">
              <div className="about-datum-cell">
                <dt>{isId ? "Versi dataset" : "Dataset version"}</dt>
                <dd className="about-tabular">{meta.dataVersion}</dd>
              </div>
              <div className="about-datum-cell">
                <dt>{isId ? "Hash data (SHA-256)" : "Data hash (SHA-256)"}</dt>
                <dd className="about-tabular">{meta.shortHash}</dd>
              </div>
              <div className="about-datum-cell">
                <dt>{isId ? "Verifikasi manusia" : "Human verification"}</dt>
                <dd data-testid="about-verified-count">
                  {isId
                    ? `${meta.verifiedRuleCount} dari ${meta.ruleCount} aturan diverifikasi manusia`
                    : `${meta.verifiedRuleCount} of ${meta.ruleCount} rules verified by a person`}
                </dd>
              </div>
              <div className="about-datum-cell">
                <dt>{isId ? "Skema tersedia" : "Shipped schemes"}</dt>
                <dd>
                  {isId
                    ? `${meta.shippedSchemeCount} skema aktif (per ${meta.asOf})`
                    : `${meta.shippedSchemeCount} shipped (as of ${meta.asOf})`}
                </dd>
              </div>
            </dl>
          </section>

          {/* Section 02: Honest Build Status Ledger */}
          <section
            id="build-status"
            className="about-band"
            aria-labelledby="about-status-heading"
          >
            <div className="about-band__header">
              <span className="about-band__num" aria-hidden="true">02</span>
              <h2 id="about-status-heading" className="about-band__heading">
                {isId ? "Status pengembangan terbuka" : "Honest build status"}
              </h2>
            </div>

            <p className="about-band__lead">
              {isId
                ? `Ditampilkan apa adanya dari data/status.json (${statusSource}, per ${statusAsOf}). Ringkasan: ${counts.done} Selesai, ${counts.simulated} Disimulasikan, ${counts.shuttered} Tertutup, ${counts.planned} Direncanakan.`
                : `Rendered verbatim from data/status.json (${statusSource}, as of ${statusAsOf}). Counts: ${counts.done} Done, ${counts.simulated} Simulated, ${counts.shuttered} Shuttered, ${counts.planned} Planned.`}
            </p>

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
                    <span className="about-filter-pill__count">({item.count})</span>
                  </button>
                );
              })}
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
                        <td
                          className="about-ledger-cap"
                          data-label={isId ? "Kapabilitas" : "Capability"}
                        >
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
                        <td
                          className="about-ledger-note"
                          data-label={isId ? "Catatan" : "Note"}
                        >
                          {localizeStatusNote(row.note, isId)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 03: AI-Use & Sorting Crew Disclosure */}
          <section
            id="ai-disclosure"
            className="about-band"
            aria-labelledby="about-ai-heading"
          >
            <div className="about-band__header">
              <span className="about-band__num" aria-hidden="true">03</span>
              <h2 id="about-ai-heading" className="about-band__heading">
                {isId
                  ? "Keterbukaan penggunaan AI dan Sorting Crew"
                  : "AI use and Sorting Crew disclosure"}
              </h2>
            </div>

            <blockquote className="about-pullquote">
              <p data-testid="about-swarm-disclosure">
                {isId ? SWARM_DISCLOSURE_ID : swarmDisclosureEn}
              </p>
            </blockquote>

            <div className="about-boundary-grid">
              <div className="about-boundary-col">
                <h3 className="about-boundary-col__title">
                  {isId ? "Mesin aturan deterministik" : "Deterministic rules engine"}
                </h3>
                <p className="about-boundary-col__body">
                  {isId
                    ? "Persyaratan beasiswa yang dipublikasikan dievaluasi oleh kode TypeScript berdasarkan jawabanmu. Setiap syarat mencantumkan tautan sumber resmi serta status apakah manusia sudah meninjaunya ulang."
                    : "Published scholarship criteria are evaluated in TypeScript against your answers. Every requirement links to its official source URL and displays whether a human has re-read it."}
                </p>
              </div>
              <div className="about-boundary-col">
                <h3 className="about-boundary-col__title">
                  {isId ? "Bantuan AI opsional" : "Optional AI assistance"}
                </h3>
                <p className="about-boundary-col__body">
                  {isId
                    ? "AI menyusun penjelasan sederhana, tinjauan dokumen, dan usulan perubahan lewat chat. Usulan tidak pernah mengubah rencanamu secara diam-diam, dan tidak ada keluaran Overseas yang merupakan keputusan kelayakan."
                    : "AI drafts plain-language explanations, document checks, and chat edit proposals. Proposals never mutate your plan silently, and nothing on Overseas is an eligibility decision."}
                </p>
              </div>
            </div>

            <p className="about-fact-line">
              {isId ? "Bukan keputusan kelayakan resmi." : "Not an eligibility decision."}
            </p>
          </section>

          {/* Section 04: Privacy, UU PDP (Law 27/2022) & Data Removal */}
          <section
            id="privacy"
            className="about-band"
            aria-labelledby="about-privacy-heading"
          >
            <div className="about-band__header">
              <span className="about-band__num" aria-hidden="true">04</span>
              <h2 id="about-privacy-heading" className="about-band__heading">
                {isId
                  ? "Privasi dan data (UU PDP No. 27 Tahun 2022)"
                  : "Privacy and data (UU PDP Law 27/2022)"}
              </h2>
            </div>

            <dl className="about-clauses">
              <div className="about-clause">
                <dt>{isId ? "File CV dan memori browser" : "CV files and browser memory"}</dt>
                <dd>
                  {isId ? (
                    <>
                      File PDF milikmu tetap berada di dalam browser. Teks hasil ekstraksi hanya
                      disimpan di memori halaman dan tidak pernah ditulis ke{" "}
                      <code>localStorage</code> maupun parameter URL. Jika kunci layanan AI aktif
                      dikonfigurasi, teks hanya dikirim setelah kamu mencentang kotak persetujuan
                      secara sadar.
                    </>
                  ) : (
                    <>
                      Your PDF file stays inside your browser. Extracted text lives in page memory
                      only and is never written to <code>localStorage</code> or URL parameters.
                      When a live AI service key is configured, extracted text leaves your browser
                      only after you tick the explicit consent box.
                    </>
                  )}
                </dd>
              </div>

              <div className="about-clause">
                <dt>
                  {isId ? "Rencana tersimpan di localStorage" : "Saved plans in localStorage"}
                </dt>
                <dd>
                  {isId ? (
                    <>
                      Rencana beasiswa tersimpan secara lokal di perangkatmu pada kunci{" "}
                      <code>overseas.v2.plans</code> dengan batas maksimal 20 rencana. Penyimpanan
                      ini hanya memuat jawaban turunan tanpa teks CV mentah.
                    </>
                  ) : (
                    <>
                      Saved scholarship plans are stored locally on your device under the key{" "}
                      <code>overseas.v2.plans</code>, capped at 20 plans. Storage keeps derived
                      answers only and stores zero raw CV text.
                    </>
                  )}
                </dd>
              </div>

              <div className="about-clause">
                <dt>
                  {isId ? "Proyek mahasiswa independen" : "Independent student project"}
                </dt>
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
        </article>
      </main>
    </div>
  );
}
