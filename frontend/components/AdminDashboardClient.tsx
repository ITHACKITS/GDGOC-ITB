"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "@/styles/admin-broadsheet.css";
import { LazyAsciiCreatureBackdropCanvas as AsciiCreatureBackdropCanvas } from "./lazy";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { TopBar } from "./TopBar";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";
import type {
  AdminBuiltInSchemeRow,
  AdminCatalogSnapshot,
  CustomScholarshipSource,
  DiscoveredScholarshipPreview,
} from "@/frontend/lib/admin-sources";

export interface AdminDashboardClientProps {
  readonly initialSnapshot: AdminCatalogSnapshot;
  readonly adminEmail: string;
  readonly adminExpiresAt: string;
}

type RegistryFilter = "all" | "built-in" | "custom" | "verified" | "unverified";
type ViewMode = "gallery" | "ledger";

interface UnifiedRegistryRow {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly country: string;
  readonly degree: string;
  readonly tier: string;
  readonly url: string;
  readonly domain: string;
  readonly origin: "built-in" | "custom";
  readonly screenshotUrl: string | null;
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

function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return iso.slice(11, 16) + " UTC";
}

function toUnifiedBuiltIn(row: AdminBuiltInSchemeRow): UnifiedRegistryRow {
  return {
    id: row.id,
    name: row.name,
    provider: row.providerName,
    country: row.country,
    degree: row.degree,
    tier: row.tier,
    url: row.url,
    domain: row.domain,
    origin: "built-in",
    screenshotUrl: row.screenshotUrl,
    ruleCount: row.ruleCount,
    verifiedRuleCount: row.verifiedRuleCount,
    humanVerified: row.humanVerified,
    verifiedAt: row.verifiedAt,
    lastCheckedAt: row.lastCheckedAt,
    status: "active",
    summary: row.listingNotes[0]?.replace(/^\[VERIFY\]\s*/i, "") ?? "",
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
    tier: "Web",
    url: row.url,
    domain,
    origin: "custom",
    screenshotUrl: row.mediaImages[0] ?? null,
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

export function AdminDashboardClient({
  initialSnapshot,
  adminEmail,
  adminExpiresAt,
}: AdminDashboardClientProps) {
  const router = useRouter();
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
  const [signingOut, setSigningOut] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeFilter, setActiveFilter] = useState<RegistryFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("gallery");
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyRowId, setBusyRowId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UnifiedRegistryRow | null>(null);

  useEffect(() => {
    if (!inspectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setInspectedId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inspectedId]);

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

  const inspectedRow = useMemo(() => {
    if (!inspectedId) return null;
    return allRows.find((r) => r.id === inspectedId) ?? null;
  }, [allRows, inspectedId]);

  const handleAdminSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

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
        credentials: "same-origin",
        body: JSON.stringify({ action: "preview", url: trimmed }),
      });
      if (res.status === 401) {
        router.refresh();
        return;
      }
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
        credentials: "same-origin",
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
      if (res.status === 401) {
        router.refresh();
        return;
      }
      const data = (await res.json()) as {
        ok: boolean;
        source?: CustomScholarshipSource;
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
      if (data.source?.id) setInspectedId(data.source.id);
      setPreviewDraft(null);
      setUrlInput("");
      setStatusNotice(
        isId
          ? `Sumber "${previewDraft.name}" diterbitkan ke katalog runtime.`
          : `Published "${previewDraft.name}" to the live catalog overlay.`,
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
        credentials: "same-origin",
        body: JSON.stringify({
          id: row.id,
          humanVerified: !row.humanVerified,
        }),
      });
      if (res.status === 401) {
        router.refresh();
        return;
      }
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        setStatusNotice(
          !row.humanVerified
            ? isId
              ? `${row.name} ditandai terverifikasi manusia.`
              : `${row.name} marked human-verified.`
            : isId
              ? `Status verifikasi ${row.name} dikembalikan ke belum diverifikasi.`
              : `${row.name} returned to unverified queue.`,
        );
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
        credentials: "same-origin",
        body: JSON.stringify({
          id: row.id,
          status: row.status === "active" ? "archived" : "active",
        }),
      });
      if (res.status === 401) {
        router.refresh();
        return;
      }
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
        credentials: "same-origin",
        body: JSON.stringify({
          id: row.id,
          note: noteText,
        }),
      });
      if (res.status === 401) {
        router.refresh();
        return;
      }
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        setStatusNotice(
          isId
            ? `Catatan verifikasi untuk ${row.name} diperbarui.`
            : `Verification note saved for ${row.name}.`,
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
        { method: "DELETE", credentials: "same-origin" },
      );
      if (res.status === 401) {
        router.refresh();
        return;
      }
      const data = (await res.json()) as {
        ok: boolean;
        snapshot?: AdminCatalogSnapshot;
      };
      if (res.ok && data.ok && data.snapshot) {
        setSnapshot(data.snapshot);
        if (inspectedId === target.id) {
          setInspectedId(null);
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
    { id: "built-in", label: isId ? "Portal Resmi" : "Shipped Portals", count: filterCounts.builtIn },
    { id: "custom", label: isId ? "Temuan Web" : "Web Discovered", count: filterCounts.custom },
    { id: "verified", label: isId ? "Terverifikasi" : "Verified", count: filterCounts.verified },
    { id: "unverified", label: isId ? "Belum diverifikasi" : "Unverified", count: filterCounts.unverified },
  ];

  const { kpis } = snapshot;

  return (
    <div
      className="pc-shell admin-shell"
      data-time-theme={activeTheme}
      data-testid="admin-dashboard-page"
    >
      <AsciiCreatureBackdropCanvas species="dolphins" />
      <TopBar contextLink={{ href: "/about", label: isId ? "Tentang" : "About" }} />

      <main id="main" tabIndex={-1} className="admin-desk">
        {/* Editorial Curator Masthead */}
        <header className="admin-press-head">
          <div className="admin-press-head__main">
            <h1 className="admin-press-head__title">
              {isId
                ? "Meja Kurasi & Verifikasi Sumber"
                : "Source Press & Verification Desk"}
            </h1>
            <p className="admin-press-head__lead">
              {isId
                ? "Tinjau tangkapan portal resmi beasiswa secara langsung, periksa tautan HTTPS publik dengan filter SSRF, dan catat jejak verifikasi manusia."
                : "Inspect live captures of every official scholarship portal, vet new public HTTPS links through SSRF DNS checks, and maintain a signed human audit trail."}
            </p>
          </div>

          <div className="admin-press-head__session">
            <div className="admin-curator-badge" data-testid="admin-session-badge">
              <span className="admin-curator-badge__email">{adminEmail}</span>
              <span className="admin-tabular admin-curator-badge__exp">
                {isId ? "Sesi ketat hingga" : "Strict session until"} {formatShortTime(adminExpiresAt)}
              </span>
            </div>
            <div className="admin-press-head__actions">
              <Link href="/about" className="admin-pill-btn admin-pill-btn--secondary">
                {isId ? "Atlas Publik" : "Public Atlas"}
              </Link>
              <button
                type="button"
                className="admin-pill-btn admin-pill-btn--primary"
                onClick={handleAdminSignOut}
                disabled={signingOut}
                data-testid="admin-signout-btn"
              >
                {signingOut
                  ? isId
                    ? "Keluar..."
                    : "Signing out..."
                  : isId
                    ? "Keluar Admin"
                    : "Sign out Admin"}
              </button>
            </div>
          </div>
        </header>

        {/* Quiet Inline Metrics Ribbon */}
        <dl className="admin-metrics-ribbon" data-testid="admin-kpi-strip">
          <div className="admin-metric">
            <dt>{isId ? "Portal Beasiswa" : "Official Portals"}</dt>
            <dd className="admin-tabular">
              {kpis.shippedSchemes}
              <span>{isId ? ` bawaan · ${kpis.customSourcesCount} web` : ` shipped · ${kpis.customSourcesCount} web`}</span>
            </dd>
          </div>
          <div className="admin-metric">
            <dt>{isId ? "Status Verifikasi" : "Verification Ledger"}</dt>
            <dd className="admin-tabular" data-testid="admin-kpi-verified">
              {kpis.verifiedItemsCount} / {allRows.length}
              <span>{isId ? ` (${kpis.pendingItemsCount} menunggu)` : ` (${kpis.pendingItemsCount} pending)`}</span>
            </dd>
          </div>
          <div className="admin-metric">
            <dt>{isId ? "Aturan Terkodifikasi" : "Encoded Rules"}</dt>
            <dd className="admin-tabular">
              {kpis.totalRules}
              <span>{isId ? ` (${kpis.verifiedRulesCount} terverifikasi)` : ` (${kpis.verifiedRulesCount} verified)`}</span>
            </dd>
          </div>
          <div className="admin-metric">
            <dt>{isId ? "Edisi Dataset" : "Dataset Edition"}</dt>
            <dd className="admin-tabular">
              {kpis.dataVersion}
              <span> · {kpis.asOf}</span>
            </dd>
          </div>
        </dl>

        {/* Compact SSRF-Safe Discovery Strip */}
        <section
          className="admin-discovery-bar"
          aria-labelledby="admin-discover-heading"
          data-testid="admin-discover-section"
        >
          <div className="admin-discovery-bar__copy">
            <h2 id="admin-discover-heading" className="admin-discovery-bar__title">
              {isId ? "Tambah sumber web resmi" : "Inspect & ingest an official portal"}
            </h2>
            <p className="admin-discovery-bar__sub">
              {isId
                ? "Server memvalidasi DNS publik, menolak IP privat, dan mengekstrak metadata halaman."
                : "Validates public DNS, blocks private IP ranges, and extracts metadata and portal media."}
            </p>
          </div>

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
                  ? "Memeriksa..."
                  : "Inspecting..."
                : isId
                  ? "Periksa URL"
                  : "Inspect URL"}
            </button>
          </form>

          {inspectError && (
            <div role="alert" className="admin-alert admin-alert--error" data-testid="admin-inspect-error">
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
                  <strong className="admin-proof-pane__title">{previewDraft.name}</strong>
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
                  {isId ? "Buka portal" : "Open portal"}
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
                    <small>{isId ? "Tanpa poster" : "No poster found"}</small>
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
                        onChange={(e) => setPreviewDraft({ ...previewDraft, name: e.target.value })}
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Penyelenggara" : "Provider"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.provider}
                        onChange={(e) => setPreviewDraft({ ...previewDraft, provider: e.target.value })}
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Negara" : "Country"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.country}
                        onChange={(e) => setPreviewDraft({ ...previewDraft, country: e.target.value })}
                      />
                    </label>
                    <label className="admin-field">
                      <span>{isId ? "Jenjang" : "Degree"}</span>
                      <input
                        type="text"
                        className="admin-input"
                        value={previewDraft.degree}
                        onChange={(e) => setPreviewDraft({ ...previewDraft, degree: e.target.value })}
                      />
                    </label>
                  </div>

                  <label className="admin-field">
                    <span>{isId ? "Ringkasan" : "Summary"}</span>
                    <textarea
                      rows={2}
                      className="admin-textarea"
                      value={previewDraft.summary}
                      onChange={(e) => setPreviewDraft({ ...previewDraft, summary: e.target.value })}
                    />
                  </label>
                </div>
              </div>

              <div className="admin-proof-pane__actions">
                <button
                  type="button"
                  className="admin-pill-btn admin-pill-btn--secondary"
                  onClick={() => setPreviewDraft(null)}
                  disabled={saveLoading}
                >
                  {isId ? "Batal" : "Discard"}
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
                      : "Publishing..."
                    : isId
                      ? "Terbitkan ke katalog"
                      : "Publish to catalog"}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Main Split Workbench: Visual Source Contact Sheet + Sticky Inspector Desk */}
        <section className="admin-studio" aria-labelledby="admin-registry-heading" data-testid="admin-registry-section">
          <div className="admin-studio__controls">
            <div className="admin-studio__title-row">
              <h2 id="admin-registry-heading" className="admin-studio__heading">
                {isId ? "Arsip Visual Portal Resmi" : "Visual Portal Registry"}
              </h2>

              <div className="admin-view-switch" role="group" aria-label="Registry layout">
                <button
                  type="button"
                  className={`admin-view-btn${viewMode === "gallery" ? " is-active" : ""}`}
                  onClick={() => setViewMode("gallery")}
                  data-testid="admin-view-gallery"
                >
                  {isId ? "Galeri Portal" : "Visual Plates"}
                </button>
                <button
                  type="button"
                  className={`admin-view-btn${viewMode === "ledger" ? " is-active" : ""}`}
                  onClick={() => setViewMode("ledger")}
                  data-testid="admin-view-ledger"
                >
                  {isId ? "Tabel Audit" : "Audit Ledger"}
                </button>
              </div>
            </div>

            <div className="admin-controls-row">
              <div className="admin-search-wrap">
                <label htmlFor="admin-registry-search" className="admin-sr-only">
                  {isId ? "Cari sumber" : "Filter sources"}
                </label>
                <input
                  id="admin-registry-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isId
                      ? "Cari beasiswa, negara, atau domain..."
                      : "Filter by scholarship, country, or domain..."
                  }
                  className="admin-input admin-search-input"
                  data-testid="admin-search-input"
                />
              </div>

              <div className="admin-filter-bar" role="group" aria-label="Filter sources">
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
                      <span className="admin-filter-pill__count">{item.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="admin-studio__full">
            {/* Full-Width 3-Column Visual Contact Sheet OR Audit Ledger */}
            <div className="admin-studio__catalog">
              {visibleRows.length === 0 ? (
                <div className="admin-empty-state">
                  <p>
                    {isId
                      ? "Tidak ada portal beasiswa yang cocok dengan filter."
                      : "No scholarship portals match your filter."}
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
                </div>
              ) : viewMode === "gallery" ? (
                <div className="admin-plates-grid" data-testid="admin-visual-plates">
                  {visibleRows.map((row) => {
                    const isOpen = inspectedRow?.id === row.id;
                    return (
                      <article
                        key={row.id}
                        className={`admin-plate${isOpen ? " is-selected" : ""}${row.status === "archived" ? " is-archived" : ""}`}
                        onClick={() => setInspectedId(row.id)}
                        data-testid={`admin-plate-${row.id}`}
                      >
                        <div className="admin-plate__frame">
                          <div className="admin-plate__chrome" aria-hidden="true">
                            <span className="admin-tabular admin-plate__domain">
                              {row.domain || row.provider}
                            </span>
                            <span className="admin-tabular admin-plate__country">
                              {row.country}
                            </span>
                          </div>
                          {row.screenshotUrl ? (
                            <img
                              src={row.screenshotUrl}
                              alt={`${row.name} official website capture`}
                              loading="lazy"
                              className="admin-plate__img"
                            />
                          ) : (
                            <div className="admin-plate__placeholder">
                              <span className="admin-tabular">{row.country}</span>
                            </div>
                          )}
                        </div>

                        <div className="admin-plate__body">
                          <div className="admin-plate__top">
                            <h3 className="admin-plate__name">{row.name}</h3>
                            <span
                              className={`admin-state-tag ${
                                row.humanVerified
                                  ? "admin-state-tag--verified"
                                  : "admin-state-tag--pending"
                              }`}
                            >
                              {row.humanVerified
                                ? isId
                                  ? "Terverifikasi"
                                  : "Verified"
                                : isId
                                  ? "Belum"
                                  : "Unverified"}
                            </span>
                          </div>

                          <p className="admin-plate__meta">
                            {row.provider} · {row.degree}
                            {row.ruleCount !== null
                              ? ` · ${row.ruleCount} ${isId ? "aturan" : "rules"}`
                              : ""}
                          </p>

                          <div className="admin-plate__footer">
                            <button
                              type="button"
                              className="admin-inline-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectedId(row.id);
                              }}
                              data-testid={`admin-inspect-row-${row.id}`}
                            >
                              {isId ? "Lihat detail" : "Inspect"}
                            </button>
                            <button
                              type="button"
                              className="admin-inline-btn admin-inline-btn--accent"
                              disabled={busyRowId === row.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleToggleVerified(row);
                              }}
                              data-testid={`admin-verify-toggle-${row.id}`}
                            >
                              {row.humanVerified
                                ? isId
                                  ? "Batal verifikasi"
                                  : "Unverify"
                                : isId
                                  ? "Verifikasi"
                                  : "Verify"}
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="admin-ledger-wrap">
                  <table className="admin-ledger-table" data-testid="admin-registry-table">
                    <thead>
                      <tr>
                        <th scope="col">{isId ? "Portal" : "Portal"}</th>
                        <th scope="col">{isId ? "Negara" : "Country"}</th>
                        <th scope="col">{isId ? "Aturan" : "Rules"}</th>
                        <th scope="col">{isId ? "Status" : "Status"}</th>
                        <th scope="col">{isId ? "Aksi" : "Action"}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleRows.map((row) => {
                        const isOpen = inspectedRow?.id === row.id;
                        return (
                          <tr
                            key={row.id}
                            className={isOpen ? "is-selected-row" : undefined}
                            onClick={() => setInspectedId(row.id)}
                          >
                            <td>
                              <div className="admin-ledger-thumb-cell">
                                {row.screenshotUrl && (
                                  <img
                                    src={row.screenshotUrl}
                                    alt=""
                                    className="admin-ledger-mini-img"
                                  />
                                )}
                                <div>
                                  <div className="admin-scheme-name">{row.name}</div>
                                  <div className="admin-scheme-sub admin-tabular">{row.domain}</div>
                                </div>
                              </div>
                            </td>
                            <td className="admin-tabular">{row.country}</td>
                            <td className="admin-tabular">
                              {row.ruleCount !== null ? `${row.ruleCount}` : "Web"}
                            </td>
                            <td>
                              <span
                                className={`admin-state-tag ${
                                  row.humanVerified
                                    ? "admin-state-tag--verified"
                                    : "admin-state-tag--pending"
                                }`}
                              >
                                {row.humanVerified ? "Verified" : "Unverified"}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="admin-inline-btn admin-inline-btn--accent"
                                disabled={busyRowId === row.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleToggleVerified(row);
                                }}
                              >
                                {row.humanVerified ? "Unverify" : "Verify"}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Centered Pop-Up Modal for Source Inspection, Verification & Curator Audit Log */}
      {inspectedRow && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={() => setInspectedId(null)}
          data-testid="admin-inspector-backdrop"
        >
          <div
            className="admin-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-modal-title"
            onClick={(e) => e.stopPropagation()}
            data-testid="admin-inspector-panel"
          >
            <div className="admin-modal__topbar">
              <div className="admin-modal__domain-group">
                <span className="admin-tabular admin-modal__domain">
                  {inspectedRow.domain || inspectedRow.provider}
                </span>
                {inspectedRow.url && (
                  <a
                    href={inspectedRow.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="admin-ext-link"
                  >
                    {isId ? "Buka portal" : "Open portal"}
                  </a>
                )}
              </div>
              <button
                type="button"
                className="admin-modal__close"
                onClick={() => setInspectedId(null)}
                aria-label={isId ? "Tutup jendela detail" : "Close source detail dialog"}
                data-testid="admin-modal-close-btn"
              >
                ×
              </button>
            </div>

            <div className="admin-modal__body">
              <div className="admin-modal__left">
                <div className="admin-modal__shot-frame">
                  {inspectedRow.screenshotUrl ? (
                    <img
                      src={inspectedRow.screenshotUrl}
                      alt={`${inspectedRow.name} live web screenshot`}
                      className="admin-inspector__shot"
                    />
                  ) : (
                    <div className="admin-inspector__shot-empty">
                      <span className="admin-tabular">{inspectedRow.country}</span>
                    </div>
                  )}
                </div>

                <div className="admin-audit-card admin-modal__audit" data-testid="admin-audit-log">
                  <h3 className="admin-audit-card__title">
                    {isId ? "Jejak Audit Kurator" : "Curator Audit Log"}
                  </h3>
                  {snapshot.auditLog.length === 0 ? (
                    <p className="admin-audit-card__empty">
                      {isId
                        ? "Belum ada perubahan kurasi tercatat pada sesi ini."
                        : "No curator mutations recorded yet in this overlay."}
                    </p>
                  ) : (
                    <ul className="admin-audit-list">
                      {snapshot.auditLog.slice(0, 6).map((entry) => (
                        <li key={entry.id} className="admin-audit-item">
                          <span className="admin-audit-item__detail">{entry.detail}</span>
                          <span className="admin-tabular admin-audit-item__meta">
                            {entry.actor} · {formatShortDate(entry.at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="admin-modal__right">
                <div className="admin-modal__head">
                  <div>
                    <h3 id="admin-modal-title" className="admin-inspector__title">
                      {inspectedRow.name}
                    </h3>
                    <p className="admin-inspector__sub">
                      {inspectedRow.provider} · {inspectedRow.country} · {inspectedRow.degree}
                    </p>
                  </div>
                  <span
                    className={`admin-state-tag ${
                      inspectedRow.humanVerified
                        ? "admin-state-tag--verified"
                        : "admin-state-tag--pending"
                    }`}
                  >
                    {inspectedRow.humanVerified
                      ? isId
                        ? "Terverifikasi"
                        : "Verified"
                      : isId
                        ? "Belum diverifikasi"
                        : "Unverified"}
                  </span>
                </div>

                <dl className="admin-inspector__meta admin-modal__meta">
                  <div>
                    <dt>{isId ? "Terakhir diperiksa" : "Last checked"}</dt>
                    <dd className="admin-tabular">{formatShortDate(inspectedRow.lastCheckedAt)}</dd>
                  </div>
                  <div>
                    <dt>{isId ? "Aturan" : "Rules"}</dt>
                    <dd className="admin-tabular">
                      {inspectedRow.ruleCount !== null
                        ? `${inspectedRow.verifiedRuleCount ?? 0} / ${inspectedRow.ruleCount}`
                        : "Web overlay"}
                    </dd>
                  </div>
                  <div>
                    <dt>{isId ? "Tingkat" : "Tier"}</dt>
                    <dd className="admin-tabular">{inspectedRow.tier}</dd>
                  </div>
                </dl>

                {inspectedRow.summary && (
                  <p className="admin-modal__summary">{inspectedRow.summary}</p>
                )}

                <div className="admin-modal__note">
                  <label className="admin-field">
                    <span>{isId ? "Catatan peninjau manusia" : "Human reviewer note"}</span>
                    <textarea
                      rows={3}
                      className="admin-textarea"
                      value={noteDrafts[inspectedRow.id] ?? inspectedRow.note}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [inspectedRow.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        isId
                          ? "Catat hasil pemeriksaan portal resmi..."
                          : "Record findings from reading the official portal..."
                      }
                    />
                  </label>

                  <div className="admin-inspector__btns">
                    <button
                      type="button"
                      className="admin-pill-btn admin-pill-btn--primary"
                      disabled={busyRowId === inspectedRow.id}
                      onClick={() => void handleToggleVerified(inspectedRow)}
                      data-testid="admin-modal-verify-btn"
                    >
                      {inspectedRow.humanVerified
                        ? isId
                          ? "Cabut verifikasi"
                          : "Mark unverified"
                        : isId
                          ? "Tandai terverifikasi"
                          : "Mark verified"}
                    </button>
                    <button
                      type="button"
                      className="admin-pill-btn admin-pill-btn--secondary"
                      disabled={busyRowId === inspectedRow.id}
                      onClick={() => void handleSaveNote(inspectedRow)}
                      data-testid="admin-modal-save-note-btn"
                    >
                      {isId ? "Simpan catatan" : "Save note"}
                    </button>
                  </div>

                  {inspectedRow.origin === "custom" && (
                    <div className="admin-inspector__custom-actions">
                      <button
                        type="button"
                        className="admin-inline-btn"
                        disabled={busyRowId === inspectedRow.id}
                        onClick={() => void handleToggleArchive(inspectedRow)}
                      >
                        {inspectedRow.status === "active"
                          ? isId
                            ? "Arsipkan"
                            : "Archive"
                          : isId
                            ? "Pulihkan"
                            : "Restore"}
                      </button>
                      <button
                        type="button"
                        className="admin-inline-btn admin-inline-btn--danger"
                        disabled={busyRowId === inspectedRow.id}
                        onClick={() => setDeleteTarget(inspectedRow)}
                        data-testid={`admin-delete-row-${inspectedRow.id}`}
                      >
                        {isId ? "Hapus permanen" : "Delete source"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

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
