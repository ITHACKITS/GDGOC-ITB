"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import "@/styles/admin-broadsheet.css";
import { AsciiCreatureBackdropCanvas } from "./AsciiCreatureBackdropCanvas";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { TopBarV2 } from "./TopBarV2";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";
import type {
  AdminBuiltInSchemeRow,
  AdminCatalogSnapshot,
  CustomScholarshipSource,
  DiscoveredScholarshipPreview,
} from "@/frontend/lib/v2/admin-sources";

export interface AdminDashboardClientProps {
  readonly initialSnapshot: AdminCatalogSnapshot;
}

type RegistryFilter = "all" | "built-in" | "custom" | "verified" | "unverified";

interface UnifiedRegistryRow {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly country: string;
  readonly degree: string;
  readonly url: string;
  readonly domain: string;
  readonly origin: "built-in" | "custom";
  readonly ruleCount: number | null;
  readonly verifiedRuleCount: number | null;
  readonly humanVerified: boolean;
  readonly verifiedAt: string | null;
  readonly lastCheckedAt: string;
  readonly status: "active" | "archived";
  readonly summary: string;
  readonly deadlineHint: string;
  readonly fundingHint: string;
  readonly note: string;
  readonly mediaImages: readonly string[];
  readonly listingNotes: readonly string[];
  readonly httpStatus: number | null;
}

interface PreviewDraft {
  url: string;
  canonicalUrl: string;
  domain: string;
  httpStatus: number;
  name: string;
  provider: string;
  country: string;
  degree: string;
  summary: string;
  deadlineHint: string;
  fundingHint: string;
  mediaImages: string[];
}

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "N/A";
  return iso.slice(0, 10);
}

function toUnifiedBuiltIn(row: AdminBuiltInSchemeRow): UnifiedRegistryRow {
  return {
    id: row.id,
    name: row.name,
    provider: row.providerName,
    country: row.country,
    degree: row.degree,
    url: row.url,
    domain: row.domain,
    origin: "built-in",
    ruleCount: row.ruleCount,
    verifiedRuleCount: row.verifiedRuleCount,
    humanVerified: row.humanVerified,
    verifiedAt: row.verifiedAt,
    lastCheckedAt: row.lastCheckedAt,
    status: "active",
    summary: row.listingNotes[0] ?? "",
    deadlineHint: "",
    fundingHint: "",
    note: row.note,
    mediaImages: [],
    listingNotes: row.listingNotes,
    httpStatus: null,
  };
}

function toUnifiedCustom(row: CustomScholarshipSource): UnifiedRegistryRow {
  let domain = row.provider;
  try {
    domain = new URL(row.url).hostname.replace(/^www\./, "");
  } catch {
    // Keep provider fallback
  }
  return {
    id: row.id,
    name: row.name,
    provider: row.provider,
    country: row.country,
    degree: row.degree,
    url: row.url,
    domain,
    origin: "custom",
    ruleCount: null,
    verifiedRuleCount: null,
    humanVerified: row.humanVerified,
    verifiedAt: row.verifiedAt ?? null,
    lastCheckedAt: row.lastCheckedAt,
    status: row.status,
    summary: row.summary,
    deadlineHint: row.deadlineHint,
    fundingHint: row.fundingHint,
    note: row.note ?? "",
    mediaImages: row.mediaImages,
    listingNotes: [],
    httpStatus: row.httpStatus,
  };
}

export function AdminDashboardClient({ initialSnapshot }: AdminDashboardClientProps) {
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const isId = lang === "id";

  const [snapshot, setSnapshot] = useState<AdminCatalogSnapshot>(initialSnapshot);
  const [urlInput, setUrlInput] = useState<string>("");
  const [inspectLoading, setInspectLoading] = useState<boolean>(false);
  const [saveLoading, setSaveLoading] = useState<boolean>(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [previewDraft, setPreviewDraft] = useState<PreviewDraft | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState<RegistryFilter>("all");
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedRegistryRow | null>(null);

  const allRows = useMemo<UnifiedRegistryRow[]>(() => {
    const custom = snapshot.customSources.map(toUnifiedCustom);
    const builtIn = snapshot.builtInSchemes.map(toUnifiedBuiltIn);
    return [...custom, ...builtIn];
  }, [snapshot]);

  const filterCounts = useMemo(() => {
    let builtIn = 0;
    let custom = 0;
    let verified = 0;
    let unverified = 0;
    for (const row of allRows) {
      if (row.origin === "built-in") builtIn += 1;
      else custom += 1;
      if (row.humanVerified) verified += 1;
      else unverified += 1;
    }
    return { all: allRows.length, builtIn, custom, verified, unverified };
  }, [allRows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows.filter((row) => {
      if (activeFilter === "built-in" && row.origin !== "built-in") return false;
      if (activeFilter === "custom" && row.origin !== "custom") return false;
      if (activeFilter === "verified" && !row.humanVerified) return false;
      if (activeFilter === "unverified" && row.humanVerified) return false;

      if (!q) return true;
      const haystack = [
        row.name,
        row.provider,
        row.country,
        row.degree,
        row.domain,
        row.url,
        row.summary,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allRows, activeFilter, searchQuery]);

  const handleInspectUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setInspectError(
        isId
          ? "Masukkan tautan HTTPS resmi halaman beasiswa."
          : "Enter a public HTTPS scholarship page link.",
      );
      return;
    }

    setInspectError(null);
    setStatusNotice(null);
    setInspectLoading(true);
    try {
      const res = await fetch("/api/admin/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", url: trimmed }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        preview?: DiscoveredScholarshipPreview;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.preview) {
        setInspectError(
          data.message ??
            (isId
              ? "Tautan tidak dapat diperiksa. Pastikan memakai halaman HTTPS publik."
              : "Could not inspect that link. Enter a public HTTPS scholarship page."),
        );
        setPreviewDraft(null);
        return;
      }
      const p = data.preview;
      setPreviewDraft({
        url: p.url,
        canonicalUrl: p.canonicalUrl,
        domain: p.domain,
        httpStatus: p.httpStatus,
        name: p.name,
        provider: p.provider,
        country: p.country,
        degree: p.degree,
        summary: p.summary,
        deadlineHint: p.deadlineHint,
        fundingHint: p.fundingHint,
        mediaImages: [...p.mediaImages],
      });
    } catch {
      setInspectError(
        isId
          ? "Gagal menghubungi server pemeriksaan URL. Coba lagi."
          : "Network error while inspecting URL. Please try again.",
      );
    } finally {
      setInspectLoading(false);
    }
  };

  const handleSaveToCatalog = async () => {
    if (!previewDraft) return;
    setInspectError(null);
    setStatusNotice(null);
    setSaveLoading(true);
    try {
      const res = await fetch("/api/admin/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          url: previewDraft.canonicalUrl,
          name: previewDraft.name,
          provider: previewDraft.provider,
          country: previewDraft.country,
          degree: previewDraft.degree,
          summary: previewDraft.summary,
          deadlineHint: previewDraft.deadlineHint,
          fundingHint: previewDraft.fundingHint,
          mediaImages: previewDraft.mediaImages,
          httpStatus: previewDraft.httpStatus,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
        message?: string;
      };
      if (!res.ok || !data.ok || !data.snapshot) {
        setInspectError(
          data.message ??
            (isId
              ? "Gagal menyimpan sumber beasiswa ke katalog."
              : "Could not save scholarship source to catalog."),
        );
        return;
      }
      setSnapshot(data.snapshot);
      setPreviewDraft(null);
      setUrlInput("");
      setStatusNotice(
        isId
          ? `Sumber "${previewDraft.name}" berhasil disimpan ke katalog runtime.`
          : `Saved "${previewDraft.name}" to the live catalog overlay.`,
      );
    } catch {
      setInspectError(
        isId
          ? "Terjadi gangguan jaringan saat menyimpan sumber."
          : "Network error while saving source to catalog.",
      );
    } finally {
      setSaveLoading(false);
    }
  };

  const handleToggleVerified = async (row: UnifiedRegistryRow) => {
    setBusyRowId(row.id);
    setStatusNotice(null);
    try {
      const res = await fetch("/api/admin/sources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          humanVerified: !row.humanVerified,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
      }
    } finally {
      setBusyRowId(null);
    }
  };

  const handleToggleArchive = async (row: UnifiedRegistryRow) => {
    if (row.origin !== "custom") return;
    setBusyRowId(row.id);
    try {
      const res = await fetch("/api/admin/sources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          status: row.status === "active" ? "archived" : "active",
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
      }
    } finally {
      setBusyRowId(null);
    }
  };

  const handleSaveNote = async (row: UnifiedRegistryRow) => {
    const noteText = noteDrafts[row.id] ?? row.note;
    setBusyRowId(row.id);
    try {
      const res = await fetch("/api/admin/sources", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          note: noteText,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        setStatusNotice(
          isId
            ? `Catatan verifikasi untuk ${row.name} diperbarui.`
            : `Verification note updated for ${row.name}.`,
        );
      }
    } finally {
      setBusyRowId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusyRowId(target.id);
    try {
      const res = await fetch(
        `/api/admin/sources?id=${encodeURIComponent(target.id)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        if (expandedRowId === target.id) {
          setExpandedRowId(null);
        }
        setStatusNotice(
          isId
            ? `Sumber "${target.name}" dihapus dari katalog.`
            : `Removed "${target.name}" from the catalog.`,
        );
      }
    } finally {
      setBusyRowId(null);
    }
  };

  const filterItems: readonly {
    readonly id: RegistryFilter;
    readonly label: string;
    readonly count: number;
  }[] = [
    { id: "all", label: isId ? "Semua" : "All", count: filterCounts.all },
    { id: "built-in", label: isId ? "Bawaan" : "Built-in", count: filterCounts.builtIn },
    {
      id: "custom",
      label: isId ? "Temuan Web" : "Web Discovered",
      count: filterCounts.custom,
    },
    { id: "verified", label: isId ? "Terverifikasi" : "Verified", count: filterCounts.verified },
    {
      id: "unverified",
      label: isId ? "Belum diverifikasi" : "Unverified",
      count: filterCounts.unverified,
    },
  ];

  const { kpis } = snapshot;

  return (
    <div
      className="pc-shell admin-shell"
      data-time-theme={activeTheme}
      data-testid="admin-dashboard-page"
    >
      <AsciiCreatureBackdropCanvas species="dolphins" />
      <TopBarV2 contextLink={{ href: "/about", label: isId ? "Tentang" : "About" }} />

      <main id="main" tabIndex={-1} className="admin-broadsheet">
        {/* Masthead */}
        <header className="admin-masthead">
          <div className="admin-masthead__top">
            <div className="admin-masthead__titles">
              <p className="admin-masthead__kicker">
                {isId ? "REGISTRASI SUMBER BEASISWA" : "SCHOLARSHIP SOURCE REGISTRY"}
              </p>
              <h1 className="admin-masthead__title">
                {isId
                  ? "Registri Sumber dan Verifikasi Beasiswa"
                  : "Scholarship Source and Verification Registry"}
              </h1>
              <p className="admin-masthead__lead">
                {isId
                  ? "Periksa halaman resmi beasiswa melalui fetch HTTPS aman, tambahkan sumber baru ke katalog runtime, dan catat status verifikasi manusia tanpa mengubah hash dataset inti."
                  : "Inspect official scholarship pages with SSRF-safe HTTPS discovery, add live sources to the runtime catalog overlay, and record human verification without mutating the core dataset hash."}
              </p>
            </div>
            <div className="admin-masthead__meta">
              <span className="admin-tabular admin-masthead__edition">
                {isId ? `Edisi ${kpis.dataVersion}` : `Edition ${kpis.dataVersion}`}
              </span>
              <div className="admin-masthead__links">
                <Link href="/about" className="admin-pill-btn admin-pill-btn--secondary">
                  {isId ? "Tentang dataset" : "About dataset"}
                </Link>
                <Link href="/start" className="admin-pill-btn admin-pill-btn--primary">
                  {isId ? "Mulai dengan CV" : "Open Start"}
                </Link>
              </div>
            </div>
          </div>

          {/* Broadsheet KPI Ledger Strip */}
          <dl
            className="admin-kpi-strip"
            aria-label={isId ? "Ringkasan metrik katalog" : "Catalog ledger metrics"}
            data-testid="admin-kpi-strip"
          >
            <div className="admin-kpi-cell">
              <dt>{isId ? "Skema bawaan" : "Shipped schemes"}</dt>
              <dd className="admin-tabular">
                {kpis.shippedSchemes}
                <span className="admin-kpi-sub">
                  {isId ? ` (+${kpis.heldSchemes} tertahan)` : ` (+${kpis.heldSchemes} held)`}
                </span>
              </dd>
            </div>
            <div className="admin-kpi-cell">
              <dt>{isId ? "Sumber web kustom" : "Custom web sources"}</dt>
              <dd className="admin-tabular" data-testid="admin-kpi-custom">
                {kpis.customSourcesCount}
                <span className="admin-kpi-sub">
                  {isId ? ` (${kpis.activeCustomSourcesCount} aktif)` : ` (${kpis.activeCustomSourcesCount} active)`}
                </span>
              </dd>
            </div>
            <div className="admin-kpi-cell">
              <dt>{isId ? "Item terverifikasi" : "Verified items"}</dt>
              <dd className="admin-tabular" data-testid="admin-kpi-verified">
                {kpis.verifiedItemsCount}
                <span className="admin-kpi-sub">
                  {isId
                    ? ` (${kpis.verifiedRulesCount}/${kpis.totalRules} aturan)`
                    : ` (${kpis.verifiedRulesCount}/${kpis.totalRules} rules)`}
                </span>
              </dd>
            </div>
            <div className="admin-kpi-cell">
              <dt>{isId ? "Menunggu verifikasi" : "Pending verification"}</dt>
              <dd className="admin-tabular">{kpis.pendingItemsCount}</dd>
            </div>
            <div className="admin-kpi-cell">
              <dt>{isId ? "Dataset per tanggal" : "Dataset as of"}</dt>
              <dd className="admin-tabular">{kpis.asOf}</dd>
            </div>
          </dl>
        </header>

        {/* Section 01: Live Web Source Discovery & Proof Panel */}
        <section
          className="admin-band"
          aria-labelledby="admin-discover-heading"
          data-testid="admin-discover-section"
        >
          <div className="admin-band__header">
            <span className="admin-band__num" aria-hidden="true">01</span>
            <h2 id="admin-discover-heading" className="admin-band__heading">
              {isId
                ? "Penemuan dan pembuktian sumber web langsung"
                : "Live web source discovery and proof"}
            </h2>
          </div>

          <p className="admin-band__lead">
            {isId
              ? "Tempel tautan HTTPS resmi beasiswa. Server memvalidasi DNS publik, memblokir jaringan privat, dan mengekstrak judul, negara, jenjang, ringkasan, serta poster halaman sebelum disimpan."
              : "Paste an official scholarship HTTPS URL. The server validates public DNS resolution, blocks private networks, and extracts the title, country, degree, summary, and poster image before saving."}
          </p>

          <form onSubmit={handleInspectUrl} className="admin-discover-form">
            <label htmlFor="admin-source-url-input" className="admin-sr-only">
              {isId ? "URL halaman beasiswa resmi" : "Official scholarship page URL"}
            </label>
            <input
              id="admin-source-url-input"
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (inspectError) setInspectError(null);
              }}
              placeholder="https://www.chevening.org/scholarships/"
              className="admin-input admin-discover-form__input"
              disabled={inspectLoading || saveLoading}
              data-testid="admin-url-input"
            />
            <button
              type="submit"
              className="admin-pill-btn admin-pill-btn--primary"
              disabled={inspectLoading || saveLoading}
              data-testid="admin-inspect-url-btn"
            >
              {inspectLoading
                ? isId
                  ? "Memeriksa URL..."
                  : "Inspecting URL..."
                : isId
                  ? "Periksa URL"
                  : "Inspect URL"}
            </button>
          </form>

          {inspectError && (
            <div
              role="alert"
              className="admin-alert admin-alert--error"
              data-testid="admin-inspect-error"
            >
              {inspectError}
            </div>
          )}

          {statusNotice && (
            <div
              role="status"
              aria-live="polite"
              className="admin-alert admin-alert--success"
              data-testid="admin-status-notice"
            >
              {statusNotice}
            </div>
          )}

          {previewDraft && (
            <div className="admin-proof-pane" data-testid="admin-proof-pane">
              <div className="admin-proof-pane__head">
                <div>
                  <p className="admin-proof-pane__eyebrow">
                    {isId ? "PRATINJAU PEMBUKTIAN INGESTI" : "INGESTION PROOF PREVIEW"}
                  </p>
                  <p className="admin-proof-pane__meta admin-tabular">
                    {previewDraft.domain} · HTTP {previewDraft.httpStatus}
                  </p>
                </div>
                <a
                  href={previewDraft.canonicalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="admin-ext-link"
                >
                  {isId ? "Buka portal ↗" : "Open portal ↗"}
                </a>
              </div>

              <div className="admin-proof-pane__body">
                {previewDraft.mediaImages[0] ? (
                  <div className="admin-proof-thumb">
                    <img
                      src={previewDraft.mediaImages[0]}
                      alt={previewDraft.name}
                      width={260}
                      height={162}
                      className="admin-proof-thumb__img"
                    />
                  </div>
                ) : (
                  <div className="admin-proof-thumb admin-proof-thumb--empty">
                    <span className="admin-tabular">{previewDraft.country}</span>
                    <small>
                      {isId ? "Tanpa poster og:image" : "No og:image found"}
                    </small>
                  </div>
                )}

                <div className="admin-proof-fields">
                  <div className="admin-field-grid">
                    <label className="admin-field">
                      <span>{isId ? "Nama beasiswa" : "Scholarship name"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.name}
                        onChange={(e) =>
                          setPreviewDraft({ ...previewDraft, name: e.target.value })
                        }
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Penyelenggara" : "Provider"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.provider}
                        onChange={(e) =>
                          setPreviewDraft({ ...previewDraft, provider: e.target.value })
                        }
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Kode negara" : "Country code"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.country}
                        onChange={(e) =>
                          setPreviewDraft({ ...previewDraft, country: e.target.value })
                        }
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Jenjang" : "Degree level"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.degree}
                        onChange={(e) =>
                          setPreviewDraft({ ...previewDraft, degree: e.target.value })
                        }
                      />
                    </label>
                  </div>

                  <label className="admin-field">
                    <span>{isId ? "Ringkasan sumber" : "Source summary"}</span>
                    <textarea
                      rows={2}
                      className="admin-textarea"
                      value={previewDraft.summary}
                      onChange={(e) =>
                        setPreviewDraft({ ...previewDraft, summary: e.target.value })
                      }
                    />
                  </label>

                  <div className="admin-field-grid">
                    <label className="admin-field">
                      <span>{isId ? "Petunjuk tenggat" : "Deadline hint"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.deadlineHint}
                        onChange={(e) =>
                          setPreviewDraft({ ...previewDraft, deadlineHint: e.target.value })
                        }
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Cakupan pendanaan" : "Funding hint"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.fundingHint}
                        onChange={(e) =>
                          setPreviewDraft({ ...previewDraft, fundingHint: e.target.value })
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-proof-pane__actions">
                <button
                  type="button"
                  className="admin-pill-btn admin-pill-btn--secondary"
                  onClick={() => setPreviewDraft(null)}
                  disabled={saveLoading}
                >
                  {isId ? "Batalkan" : "Discard"}
                </button>
                <button
                  type="button"
                  className="admin-pill-btn admin-pill-btn--primary"
                  onClick={handleSaveToCatalog}
                  disabled={saveLoading}
                  data-testid="admin-save-catalog-btn"
                >
                  {saveLoading
                    ? isId
                      ? "Menyimpan..."
                      : "Saving..."
                    : isId
                      ? "Simpan ke katalog"
                      : "Save to catalog"}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Section 02: Filterable Hairline Source Registry Table */}
        <section
          className="admin-band"
          aria-labelledby="admin-registry-heading"
          data-testid="admin-registry-section"
        >
          <div className="admin-band__header">
            <span className="admin-band__num" aria-hidden="true">02</span>
            <h2 id="admin-registry-heading" className="admin-band__heading">
              {isId
                ? "Registri skema dan sumber beasiswa"
                : "Scholarship and source registry"}
            </h2>
          </div>

          <div className="admin-controls">
            <div className="admin-search-wrap">
              <label htmlFor="admin-registry-search" className="admin-sr-only">
                {isId ? "Cari skema atau sumber" : "Search schemes or sources"}
              </label>
              <input
                id="admin-registry-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isId
                    ? "Cari nama skema, penyelenggara, negara, atau domain..."
                    : "Filter by name, provider, country, or domain..."
                }
                className="admin-input admin-search-input"
                data-testid="admin-search-input"
              />
            </div>

            <div
              className="admin-filter-bar"
              role="group"
              aria-label={isId ? "Filter asal dan status" : "Filter origin and verification"}
            >
              {filterItems.map((item) => {
                const selected = activeFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`admin-filter-pill${selected ? " is-active" : ""}`}
                    aria-pressed={selected}
                    onClick={() => setActiveFilter(item.id)}
                    data-testid={`admin-filter-${item.id}`}
                  >
                    <span>{item.label}</span>
                    <span className="admin-filter-pill__count">({item.count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="admin-ledger-wrap">
            <table className="admin-ledger-table" data-testid="admin-registry-table">
              <caption>
                {isId
                  ? `Menampilkan ${visibleRows.length} dari ${allRows.length} sumber katalog (${kpis.totalSources} sumber aturan bawaan, ${kpis.totalRules} aturan).`
                  : `Showing ${visibleRows.length} of ${allRows.length} catalog entries (${kpis.totalSources} shipped sources, ${kpis.totalRules} rules).`}
              </caption>
              <thead>
                <tr>
                  <th scope="col">{isId ? "Skema dan domain" : "Scheme and domain"}</th>
                  <th scope="col">{isId ? "Negara" : "Country"}</th>
                  <th scope="col">{isId ? "Jenjang" : "Level"}</th>
                  <th scope="col">{isId ? "Asal / Aturan" : "Origin / Rules"}</th>
                  <th scope="col">{isId ? "Verifikasi" : "Verification"}</th>
                  <th scope="col">{isId ? "Aksi" : "Actions"}</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="admin-ledger-empty">
                      <p>
                        {isId
                          ? `Tidak ada sumber yang cocok dengan filter saat ini. Reset filter untuk melihat semua ${allRows.length} sumber.`
                          : `No schemes match your current filter. Reset filters to view all ${allRows.length} catalog entries.`}
                      </p>
                      <button
                        type="button"
                        className="admin-pill-btn admin-pill-btn--secondary"
                        onClick={() => {
                          setSearchQuery("");
                          setActiveFilter("all");
                        }}
                        data-testid="admin-reset-filters-btn"
                      >
                        {isId ? "Reset filter" : "Reset filters"}
                      </button>
                    </td>
                  </tr>
                ) : (
                  visibleRows.map((row) => {
                    const isExpanded = expandedRowId === row.id;
                    const isBusy = busyRowId === row.id;
                    const noteValue = noteDrafts[row.id] ?? row.note;
                    return (
                      <React.Fragment key={row.id}>
                        <tr className={row.status === "archived" ? "is-archived" : undefined}>
                          <td
                            className="admin-cell-scheme"
                            data-label={isId ? "Skema" : "Scheme"}
                          >
                            <div className="admin-scheme-name">{row.name}</div>
                            <div className="admin-scheme-sub">
                              <span>{row.provider}</span>
                              {row.domain && (
                                <span className="admin-tabular"> · {row.domain}</span>
                              )}
                            </div>
                          </td>
                          <td
                            className="admin-tabular"
                            data-label={isId ? "Negara" : "Country"}
                          >
                            {row.country}
                          </td>
                          <td data-label={isId ? "Jenjang" : "Level"}>{row.degree}</td>
                          <td
                            className="admin-tabular"
                            data-label={isId ? "Asal / Aturan" : "Origin / Rules"}
                          >
                            {row.origin === "built-in" ? (
                              <span>
                                {isId
                                  ? `${row.ruleCount ?? 0} aturan`
                                  : `${row.ruleCount ?? 0} rules`}
                              </span>
                            ) : (
                              <span>
                                {row.status === "archived"
                                  ? isId
                                    ? "Web (Arsip)"
                                    : "Web (Archived)"
                                  : isId
                                    ? "Temuan Web"
                                    : "Web source"}
                              </span>
                            )}
                          </td>
                          <td
                            className={`admin-status ${
                              row.humanVerified
                                ? "admin-status--verified"
                                : "admin-status--unverified"
                            }`}
                            data-label={isId ? "Verifikasi" : "Verification"}
                          >
                            <span aria-hidden="true">
                              {row.humanVerified ? "●" : "◐"}
                            </span>
                            <span>
                              {row.humanVerified
                                ? isId
                                  ? "Terverifikasi"
                                  : "Verified"
                                : isId
                                  ? "Belum diverifikasi"
                                  : "Unverified"}
                            </span>
                          </td>
                          <td
                            className="admin-cell-actions"
                            data-label={isId ? "Aksi" : "Actions"}
                          >
                            <div className="admin-row-actions">
                              <button
                                type="button"
                                className="admin-action-btn"
                                onClick={() =>
                                  setExpandedRowId(isExpanded ? null : row.id)
                                }
                                aria-expanded={isExpanded}
                                data-testid={`admin-inspect-row-${row.id}`}
                              >
                                {isExpanded
                                  ? isId
                                    ? "Tutup"
                                    : "Close"
                                  : isId
                                    ? "Rincian"
                                    : "Inspect"}
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn admin-action-btn--accent"
                                disabled={isBusy}
                                onClick={() => handleToggleVerified(row)}
                                data-testid={`admin-verify-toggle-${row.id}`}
                              >
                                {row.humanVerified
                                  ? isId
                                    ? "Batal verifikasi"
                                    : "Unverify"
                                  : isId
                                    ? "Tandai terverifikasi"
                                    : "Mark verified"}
                              </button>
                              {row.origin === "custom" && (
                                <button
                                  type="button"
                                  className="admin-action-btn admin-action-btn--danger"
                                  disabled={isBusy}
                                  onClick={() => setDeleteTarget(row)}
                                  data-testid={`admin-delete-row-${row.id}`}
                                >
                                  {isId ? "Hapus" : "Delete"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="admin-drawer-row">
                            <td colSpan={6} className="admin-drawer-cell">
                              <div className="admin-drawer">
                                <div className="admin-drawer__meta">
                                  <div>
                                    <strong>{isId ? "Portal resmi:" : "Official portal:"}</strong>{" "}
                                    {row.url ? (
                                      <a
                                        href={row.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="admin-ext-link"
                                      >
                                        {row.url} ↗
                                      </a>
                                    ) : (
                                      <span>{isId ? "Tidak tersedia" : "Unavailable"}</span>
                                    )}
                                  </div>
                                  <div className="admin-tabular">
                                    <strong>{isId ? "Terakhir diperiksa:" : "Last checked:"}</strong>{" "}
                                    {formatShortDate(row.lastCheckedAt)}
                                    {row.verifiedAt
                                      ? ` · ${isId ? "Diverifikasi" : "Verified"} ${formatShortDate(row.verifiedAt)}`
                                      : ""}
                                  </div>
                                </div>

                                {row.summary && (
                                  <p className="admin-drawer__summary">{row.summary}</p>
                                )}

                                {(row.deadlineHint || row.fundingHint) && (
                                  <div className="admin-drawer__hints">
                                    {row.deadlineHint && (
                                      <span>
                                        <strong>{isId ? "Tenggat:" : "Deadline:"}</strong>{" "}
                                        {row.deadlineHint}
                                      </span>
                                    )}
                                    {row.fundingHint && (
                                      <span>
                                        <strong>{isId ? "Pendanaan:" : "Funding:"}</strong>{" "}
                                        {row.fundingHint}
                                      </span>
                                    )}
                                  </div>
                                )}

                                {row.mediaImages.length > 0 && (
                                  <div className="admin-drawer__gallery">
                                    {row.mediaImages.map((imgUrl) => (
                                      <img
                                        key={imgUrl}
                                        src={imgUrl}
                                        alt={row.name}
                                        width={160}
                                        height={100}
                                        className="admin-drawer__thumb"
                                      />
                                    ))}
                                  </div>
                                )}

                                <div className="admin-drawer__note-row">
                                  <label className="admin-field admin-drawer__note-field">
                                    <span>
                                      {isId ? "Catatan peninjau manusia" : "Human reviewer note"}
                                    </span>
                                    <input
                                      type="text"
                                      className="admin-input"
                                      value={noteValue}
                                      onChange={(e) =>
                                        setNoteDrafts((prev) => ({
                                          ...prev,
                                          [row.id]: e.target.value,
                                        }))
                                      }
                                      placeholder={
                                        isId
                                          ? "Tambahkan catatan verifikasi..."
                                          : "Add verification note..."
                                      }
                                    />
                                  </label>
                                  <button
                                    type="button"
                                    className="admin-pill-btn admin-pill-btn--secondary"
                                    disabled={isBusy}
                                    onClick={() => handleSaveNote(row)}
                                  >
                                    {isId ? "Simpan catatan" : "Save note"}
                                  </button>
                                  {row.origin === "custom" && (
                                    <button
                                      type="button"
                                      className="admin-pill-btn admin-pill-btn--secondary"
                                      disabled={isBusy}
                                      onClick={() => handleToggleArchive(row)}
                                    >
                                      {row.status === "active"
                                        ? isId
                                          ? "Arsipkan"
                                          : "Archive"
                                        : isId
                                          ? "Aktifkan kembali"
                                          : "Restore"}
                                    </button>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={isId ? "Hapus sumber beasiswa?" : "Delete scholarship source?"}
        description={
          deleteTarget
            ? isId
              ? `Sumber "${deleteTarget.name}" akan dihapus permanen dari katalog runtime.`
              : `This permanently removes "${deleteTarget.name}" from the runtime catalog overlay.`
            : ""
        }
        confirmLabel={isId ? "Hapus sumber" : "Delete source"}
        cancelLabel={isId ? "Batal" : "Cancel"}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
        dialogTestId="admin-confirm-delete-dialog"
        confirmTestId="admin-confirm-delete-btn"
        cancelTestId="admin-cancel-delete-btn"
      />
    </div>
  );
}
