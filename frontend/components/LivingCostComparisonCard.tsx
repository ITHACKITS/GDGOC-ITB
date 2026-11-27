"use client";

import React, { useMemo, useState } from "react";
import {
  LIVING_COSTS,
  formatMoney,
  getLivingCostByScheme,
  getSiblingSchemesForComparison,
  localizeCountryName,
  type DisplayCurrency,
  type ScholarshipLivingCost,
} from "@/lib/living-costs";
import "../styles/map-explorer.css";

export interface LivingCostComparisonCardProps {
  primarySchemeId: string;
  compareSchemeIds?: readonly string[];
  onToggleCompare?: (schemeId: string) => void;
  lang: "en" | "id";
  currency: DisplayCurrency;
  onCurrencyChange: (c: DisplayCurrency) => void;
  embedded?: boolean;
}

export const COST_CATEGORIES = [
  {
    key: "rent" as const,
    swatchClass: "lcc-swatch--rent",
    barClass: "lcc-bar-fill--rent",
    shortLabel: { en: "Rent", id: "Sewa" },
    label: { en: "Rent / student housing", id: "Sewa / asrama mahasiswa" },
  },
  {
    key: "food" as const,
    swatchClass: "lcc-swatch--food",
    barClass: "lcc-bar-fill--food",
    shortLabel: { en: "Food", id: "Makan" },
    label: { en: "Food & groceries", id: "Makan & belanja harian" },
  },
  {
    key: "transit" as const,
    swatchClass: "lcc-swatch--transit",
    barClass: "lcc-bar-fill--transit",
    shortLabel: { en: "Transit", id: "Transport" },
    label: { en: "Local transit", id: "Transportasi lokal" },
  },
  {
    key: "healthAndUtilities" as const,
    swatchClass: "lcc-swatch--health",
    barClass: "lcc-bar-fill--health",
    shortLabel: { en: "Health", id: "Kesehatan" },
    label: { en: "Health & utilities", id: "Kesehatan & utilitas" },
  },
  {
    key: "booksAndMisc" as const,
    swatchClass: "lcc-swatch--books",
    barClass: "lcc-bar-fill--books",
    shortLabel: { en: "Books", id: "Buku" },
    label: { en: "Books & misc", id: "Buku & lain-lain" },
  },
] as const;

export function LivingCostComparisonCard({
  primarySchemeId,
  compareSchemeIds,
  onToggleCompare,
  lang,
  currency,
  onCurrencyChange,
  embedded = false,
}: LivingCostComparisonCardProps) {
  const isId = lang === "id";
  const [localPeers, setLocalPeers] = useState<string[]>([]);

  const primary = useMemo(
    () => getLivingCostByScheme(primarySchemeId) ?? LIVING_COSTS[0],
    [primarySchemeId],
  );

  const suggestedPeers = useMemo(
    () => getSiblingSchemesForComparison(primary.schemeId),
    [primary.schemeId],
  );

  const activeCompareIds = compareSchemeIds ?? localPeers;

  const handleTogglePeer = (schemeId: string) => {
    if (onToggleCompare) {
      onToggleCompare(schemeId);
      return;
    }
    setLocalPeers((prev) => {
      if (prev.includes(schemeId)) {
        return prev.filter((id) => id !== schemeId);
      }
      if (prev.length >= 2) {
        return [...prev.slice(1), schemeId];
      }
      return [...prev, schemeId];
    });
  };

  const comparedPeers = useMemo<readonly ScholarshipLivingCost[]>(() => {
    const seen = new Set<string>([primary.schemeId]);
    const list: ScholarshipLivingCost[] = [];
    for (const id of activeCompareIds) {
      if (seen.has(id)) continue;
      const entry = getLivingCostByScheme(id);
      if (entry) {
        seen.add(id);
        list.push(entry);
      }
      if (list.length >= 2) break;
    }
    return list;
  }, [activeCompareIds, primary.schemeId]);

  const columns: readonly ScholarshipLivingCost[] = useMemo(
    () => [primary, ...comparedPeers],
    [primary, comparedPeers],
  );

  const altCurrency: DisplayCurrency = currency === "IDR" ? "USD" : "IDR";

  const tierText = (entry: ScholarshipLivingCost) => {
    if (entry.balanceTier === "surplus") {
      return isId ? "Surplus bulanan" : "Monthly surplus";
    }
    if (entry.balanceTier === "tight") {
      return isId ? "Anggaran ketat" : "Tight balance";
    }
    return isId ? "Perlu dana tambahan / asrama" : "Top-up or dorm needed";
  };

  // Visual 3-Column Side-by-Side Comparison Studio mode for /map (!embedded)
  if (!embedded) {
    const studioScaleMax = Math.max(
      ...columns.flatMap((c) => [c.stipendUsdMonthly, c.totalCostUsdMonthly]),
      1,
    );
    const emptySlots = Math.max(0, 3 - columns.length);

    return (
      <section
        className="lcc-card"
        aria-label={
          isId
            ? "Studio perbandingan biaya hidup berdampingan"
            : "Side-by-side living cost comparison studio"
        }
        data-testid="living-cost-comparison-card"
      >
        <div
          className="lcc-compare-section lcc-compare-section--studio"
          data-testid="lcc-compare-section"
        >
          <div className="lcc-compare-head">
            <div>
              <h2 className="lcc-compare-head__title">
                {isId
                  ? `Studio Perbandingan Visual (${columns.length} beasiswa)`
                  : `Visual Comparison Studio (${columns.length} scholarships)`}
              </h2>
              <p className="lcc-compare-head__sub">
                {isId
                  ? "Panjang batang diskalakan seragam di seluruh kota agar perbandingan uang saku dan biaya hidup terbaca sekilas."
                  : "Bars share one global scale across all selected cities for instant stipend-to-cost comparison."}
              </p>
            </div>

            <div className="lcc-peer-chips">
              {suggestedPeers.map((peer) => {
                const active = comparedPeers.some((c) => c.schemeId === peer.schemeId);
                return (
                  <button
                    key={peer.schemeId}
                    type="button"
                    className={`map-pill-btn${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => handleTogglePeer(peer.schemeId)}
                    data-testid={`lcc-peer-chip-${peer.schemeId}`}
                  >
                    {peer.shortName} ({peer.city})
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lcc-studio-legend" aria-hidden="true">
            <span className="lcc-studio-legend__item">
              <span className="lcc-swatch lcc-swatch--stipend" />
              {isId ? "Uang saku" : "Stipend"}
            </span>
            {COST_CATEGORIES.map((cat) => (
              <span key={cat.key} className="lcc-studio-legend__item">
                <span className={`lcc-swatch ${cat.swatchClass}`} />
                {cat.shortLabel[lang]}
              </span>
            ))}
          </div>

          <div className="lcc-studio-grid">
            {columns.map((col, idx) => {
              const colStipendWidth = (col.stipendUsdMonthly / studioScaleMax) * 100;
              return (
                <article
                  key={col.schemeId}
                  className={`lcc-studio-col${idx === 0 ? " is-primary" : ""}`}
                  data-testid={`lcc-studio-col-${col.schemeId}`}
                >
                  <div className="lcc-studio-col__head">
                    <div>
                      <span className="lcc-studio-col__role">
                        {idx === 0
                          ? isId
                            ? "Sedang dilihat"
                            : "Focused"
                          : isId
                            ? `Pembanding ${idx}`
                            : `Peer ${idx}`}
                      </span>
                      <h3 className="lcc-studio-col__name">{col.shortName}</h3>
                      <span className="lcc-studio-col__city">
                        {col.city}, {localizeCountryName(col.country, lang)}
                      </span>
                    </div>

                    {idx > 0 && (
                      <button
                        type="button"
                        className="lcc-remove-btn"
                        onClick={() => handleTogglePeer(col.schemeId)}
                        aria-label={
                          isId
                            ? `Hapus ${col.shortName} dari perbandingan`
                            : `Remove ${col.shortName} from comparison`
                        }
                      >
                        {isId ? "Hapus" : "Remove"}
                      </button>
                    )}
                  </div>

                  <div>
                    <span className={`lcc-badge lcc-badge--${col.balanceTier}`}>
                      {formatMoney(col.netMonthlyUsd, currency, { signed: true })}
                      <span>
                        ({formatMoney(col.netMonthlyUsd, altCurrency, { signed: true })})
                      </span>
                    </span>
                  </div>

                  <div className="lcc-studio-col__bars">
                    <div className="lcc-bar-block">
                      <div className="lcc-bar-head">
                        <span className="lcc-bar-head__label">
                          {isId ? "Uang saku" : "Stipend"}
                        </span>
                        <span className="lcc-bar-head__amount">
                          {formatMoney(col.stipendUsdMonthly, currency)}
                          <span className="lcc-bar-head__sub">
                            ({col.localStipendMonthly})
                          </span>
                        </span>
                      </div>
                      <div className="lcc-bar-track" aria-hidden="true">
                        <div
                          className="lcc-bar-fill lcc-bar-fill--stipend"
                          style={{ width: `${colStipendWidth.toFixed(1)}%` }}
                        />
                      </div>
                    </div>

                    <div className="lcc-bar-block">
                      <div className="lcc-bar-head">
                        <span className="lcc-bar-head__label">
                          {isId ? "Biaya hidup" : "Living cost"}
                        </span>
                        <span className="lcc-bar-head__amount">
                          {formatMoney(col.totalCostUsdMonthly, currency)}
                        </span>
                      </div>
                      <div className="lcc-bar-track" aria-hidden="true">
                        {COST_CATEGORIES.map((cat) => {
                          const amount = col.costsUsd[cat.key];
                          const segWidth = (amount / studioScaleMax) * 100;
                          if (segWidth <= 0) return null;
                          return (
                            <div
                              key={cat.key}
                              className={`lcc-bar-fill ${cat.barClass}`}
                              style={{ width: `${segWidth.toFixed(1)}%` }}
                              title={`${cat.label[lang]}: ${formatMoney(amount, currency)}`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="lcc-studio-col__metrics">
                    <div className="swm-stat-pair">
                      <span className="swm-stat-pair__label">
                        {isId ? "Sewa / asrama" : "Rent / housing"}
                      </span>
                      <span className="swm-stat-pair__value">
                        {formatMoney(col.costsUsd.rent, currency)}
                      </span>
                    </div>
                    <div className="swm-stat-pair">
                      <span className="swm-stat-pair__label">
                        {isId ? "Biaya kuliah" : "Tuition"}
                      </span>
                      <span className="swm-stat-pair__value">
                        {col.tuitionCovered
                          ? isId
                            ? "Penuh"
                            : "Full"
                          : isId
                            ? "Sebagian"
                            : "Partial"}
                      </span>
                    </div>
                  </div>

                  <p className="lcc-studio-col__note">{col.housingNote[lang]}</p>
                </article>
              );
            })}

            {Array.from({ length: emptySlots }).map((_, slotIdx) => (
              <div
                key={`empty-slot-${slotIdx}`}
                className="lcc-studio-col lcc-studio-col--empty"
              >
                <p style={{ margin: 0 }}>
                  {isId
                    ? "Pilih chip pembanding di atas atau klik + Bandingkan pada kartu beasiswa."
                    : "Pick a peer chip above or click + Compare on any scholarship card."}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  // Embedded mode preserved cleanly for AgentDetailView.tsx
  const barScaleMax = Math.max(
    primary.stipendUsdMonthly,
    primary.totalCostUsdMonthly,
    1,
  );
  const stipendWidth = (primary.stipendUsdMonthly / barScaleMax) * 100;

  return (
    <section
      className="lcc-card lcc-card--embedded"
      aria-label={
        isId
          ? `Perbandingan uang saku dan biaya hidup untuk ${primary.name}`
          : `Stipend and living cost breakdown for ${primary.name}`
      }
      data-testid="living-cost-comparison-card"
    >
      {/* Scholarship name, country and degree already sit in the masthead beside this
          card; the header keeps only what is new here: city, local currency, coverage. */}
      <header className="lcc-header lcc-header--compact">
        <div className="lcc-title-group">
          <div className="lcc-badges">
            <span className="lcc-place">
              {primary.city} · {primary.currency}
            </span>
            <span className="lcc-badge">
              {primary.tuitionCovered
                ? isId
                  ? "Biaya kuliah penuh"
                  : "Full tuition covered"
                : isId
                  ? "Biaya kuliah sebagian"
                  : "Partial tuition"}
            </span>
            <span className={`lcc-badge lcc-badge--${primary.balanceTier}`}>
              {tierText(primary)}
            </span>
          </div>
        </div>
      </header>

      <div className="lcc-primary-grid">
        {/* Left: stipend vs. living-cost bars, net balance, estimate tag + cost reference */}
        <div className="lcc-bars-panel">
          <div className="lcc-bar-block">
            <div className="lcc-bar-head">
              <span className="lcc-bar-head__label">
                {isId ? "Uang saku bulanan" : "Monthly stipend"}
              </span>
              <span className="lcc-bar-head__amount">
                {formatMoney(primary.stipendUsdMonthly, currency)}
                <span className="lcc-bar-head__sub">
                  ({primary.localStipendMonthly})
                </span>
              </span>
            </div>
            <div className="lcc-bar-track" aria-hidden="true">
              <div
                className="lcc-bar-fill lcc-bar-fill--stipend"
                style={{ width: `${stipendWidth.toFixed(1)}%` }}
              />
            </div>
          </div>

          <div className="lcc-bar-block">
            <div className="lcc-bar-head">
              <span className="lcc-bar-head__label">
                {isId ? "Perkiraan biaya hidup (5 kategori)" : "Estimated living cost (5 categories)"}
              </span>
              <span className="lcc-bar-head__amount">
                {formatMoney(primary.totalCostUsdMonthly, currency)}
                <span className="lcc-bar-head__sub">
                  ({formatMoney(primary.totalCostUsdMonthly, altCurrency)})
                </span>
              </span>
            </div>
            <div className="lcc-bar-track" aria-hidden="true">
              {COST_CATEGORIES.map((cat) => {
                const amount = primary.costsUsd[cat.key];
                const segWidth = (amount / barScaleMax) * 100;
                if (segWidth <= 0) return null;
                return (
                  <div
                    key={cat.key}
                    className={`lcc-bar-fill ${cat.barClass}`}
                    style={{ width: `${segWidth.toFixed(1)}%` }}
                    title={`${cat.label[lang]}: ${formatMoney(amount, currency)}`}
                  />
                );
              })}
            </div>
          </div>

          <div
            className="lcc-balance-box"
            data-tier={primary.balanceTier}
            data-testid="lcc-net-balance"
          >
            <div className="lcc-balance-box__meta">
              <span className="lcc-balance-box__label">
                {isId ? "Selisih bersih bulanan" : "Net monthly balance"}
              </span>
              <span className="lcc-balance-box__formula">
                {isId
                  ? "Uang saku dikurangi estimasi biaya hidup"
                  : "Monthly stipend minus estimated living cost"}
              </span>
            </div>
            <div className="lcc-balance-box__figures">
              <span className="lcc-balance-box__value">
                {formatMoney(primary.netMonthlyUsd, currency, { signed: true })}
              </span>
              <span className="lcc-balance-box__alt">
                {formatMoney(primary.netMonthlyUsd, altCurrency, { signed: true })}
                {isId ? " / bln" : " / mo"}
              </span>
            </div>
          </div>

          <div className="lcc-sources">
            <span className="lcc-sources__ref">
              {isId ? "Acuan: " : "Reference: "}
              {isId
                ? primary.costRefLabel.replace(/\bavg\b/gi, "rata-rata")
                : primary.costRefLabel}
              {" · "}
              <a
                href={primary.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="lcc-source-link"
              >
                {primary.sourceLabel}
              </a>
            </span>
            <span className="lcc-sources__stamp" data-testid="lcc-disclosure">
              {isId
                ? `Estimasi belum diverifikasi · ${primary.asOf}`
                : `Unverified estimate · ${primary.asOf}`}
            </span>
          </div>
        </div>

        {/* Right: 5-category itemized ledger */}
        <div className="lcc-ledger">
          <h3 className="lcc-ledger__title">
            {isId ? "Rincian bulanan per kategori" : "Monthly breakdown by category"}
          </h3>

          {COST_CATEGORIES.map((cat) => (
            <div key={cat.key} className="lcc-ledger-row">
              <span className="lcc-ledger-row__cat">
                <span className={`lcc-swatch ${cat.swatchClass}`} aria-hidden="true" />
                {cat.label[lang]}
              </span>
              <span>{formatMoney(primary.costsUsd[cat.key], currency)}</span>
            </div>
          ))}

          <div className="lcc-ledger-row lcc-ledger-row--total">
            <span>{isId ? "Total biaya hidup bulanan" : "Total monthly living cost"}</span>
            <span>{formatMoney(primary.totalCostUsdMonthly, currency)}</span>
          </div>
        </div>
      </div>

      {/* Side-by-Side Comparison Section */}
      <div className="lcc-compare-section" data-testid="lcc-compare-section">
        <div className="lcc-compare-head">
          <h3 className="lcc-compare-head__title">
            {comparedPeers.length > 0
              ? isId
                ? `Perbandingan berdampingan (${columns.length} beasiswa)`
                : `Side-by-side comparison (${columns.length} scholarships)`
              : isId
                ? "Bandingkan dengan beasiswa pembanding"
                : "Compare with peer scholarships"}
          </h3>

          <div className="lcc-peer-chips">
            {suggestedPeers.map((peer) => {
              const active = comparedPeers.some((c) => c.schemeId === peer.schemeId);
              return (
                <button
                  key={peer.schemeId}
                  type="button"
                  className={`map-pill-btn${active ? " is-active" : ""}`}
                  aria-pressed={active}
                  onClick={() => handleTogglePeer(peer.schemeId)}
                  data-testid={`lcc-peer-chip-${peer.schemeId}`}
                >
                  {peer.shortName} ({peer.city})
                </button>
              );
            })}
          </div>
        </div>

        {comparedPeers.length > 0 && (
          <>
            {/* Desktop / Tablet Comparison Table */}
            <div className="lcc-table-wrap">
              <table className="lcc-compare-table">
                <thead>
                  <tr>
                    <th scope="col">{isId ? "Komponen" : "Item"}</th>
                    {columns.map((col, idx) => (
                      <th key={col.schemeId} scope="col">
                        <div className="lcc-col-head">
                          <div>
                            {col.shortName}
                            <span className="lcc-col-city">
                              {col.city}, {col.countryCode}
                            </span>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th scope="row">{isId ? "Uang saku / bln" : "Monthly stipend"}</th>
                    {columns.map((col) => (
                      <td key={col.schemeId}>
                        <strong>{formatMoney(col.stipendUsdMonthly, currency)}</strong>
                        <span className="lcc-col-city">{col.localStipendMonthly}</span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{isId ? "Sewa / asrama" : "Rent / housing"}</th>
                    {columns.map((col) => (
                      <td key={col.schemeId}>
                        {formatMoney(col.costsUsd.rent, currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{isId ? "Total biaya hidup" : "Total living cost"}</th>
                    {columns.map((col) => (
                      <td key={col.schemeId}>
                        {formatMoney(col.totalCostUsdMonthly, currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{isId ? "Selisih bulanan" : "Net monthly balance"}</th>
                    {columns.map((col) => (
                      <td
                        key={col.schemeId}
                        className="lcc-net-cell"
                        data-tier={col.balanceTier}
                      >
                        {formatMoney(col.netMonthlyUsd, currency, { signed: true })}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{isId ? "Biaya kuliah" : "Tuition coverage"}</th>
                    {columns.map((col) => (
                      <td key={col.schemeId}>
                        {col.tuitionCovered
                          ? isId
                            ? "Penuh"
                            : "Full tuition"
                          : isId
                            ? "Sebagian"
                            : "Partial"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row">{isId ? "Catatan asrama" : "Housing note"}</th>
                    {columns.map((col) => (
                      <td key={col.schemeId} className="lcc-note-cell">
                        {col.housingNote[lang]}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Comparison Cards (<= 640px) */}
            <div className="lcc-mobile-compare">
              {columns.map((col, idx) => (
                <article key={col.schemeId} className="lcc-mobile-card">
                  <div className="lcc-col-head">
                    <div>
                      <strong>{col.shortName}</strong>
                      <span className="lcc-col-city">
                        {col.city}, {localizeCountryName(col.country, lang)}
                      </span>
                    </div>
                  </div>
                  <div className="lcc-mobile-card__grid">
                    <div className="lcc-mobile-card__item">
                      <span>{isId ? "Uang saku" : "Stipend"}</span>
                      <strong>{formatMoney(col.stipendUsdMonthly, currency)}</strong>
                    </div>
                    <div className="lcc-mobile-card__item">
                      <span>{isId ? "Sewa / asrama" : "Rent"}</span>
                      <strong>{formatMoney(col.costsUsd.rent, currency)}</strong>
                    </div>
                    <div className="lcc-mobile-card__item">
                      <span>{isId ? "Total biaya" : "Total cost"}</span>
                      <strong>{formatMoney(col.totalCostUsdMonthly, currency)}</strong>
                    </div>
                    <div className="lcc-mobile-card__item">
                      <span>{isId ? "Selisih" : "Net balance"}</span>
                      <strong
                        className="lcc-net-cell"
                        data-tier={col.balanceTier}
                      >
                        {formatMoney(col.netMonthlyUsd, currency, { signed: true })}
                      </strong>
                    </div>
                  </div>
                  <p className="lcc-note-cell">{col.housingNote[lang]}</p>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
