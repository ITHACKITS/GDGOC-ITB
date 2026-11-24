"use client";

import React, { useMemo, useState } from "react";
import { runCheck } from "@/lib/engine";
import type { Dossier, Scheme } from "@/lib/data/schemas";
import type { AppLanguage } from "@/lib/i18n/use-language";

interface WhatIfSimulatorCardProps {
  readonly dossier: Dossier;
  readonly focusSchemeId: string;
  readonly schemes: readonly Scheme[];
  readonly lang: AppLanguage;
  readonly onApplyToDossier: (next: Dossier) => void;
}

function readInitialGpa(dossier: Dossier): number {
  const raw = dossier.degree?.gpa?.value;
  const n = raw ? Number.parseFloat(raw) : Number.NaN;
  return Number.isFinite(n) && n >= 2.0 && n <= 4.0 ? Number(n.toFixed(2)) : 3.5;
}

function readInitialIelts(dossier: Dossier): number {
  const ielts = dossier.tests.find((t) => t.test === "IELTS");
  const n = ielts ? Number.parseFloat(ielts.score) : Number.NaN;
  return Number.isFinite(n) && n >= 4.0 && n <= 9.0 ? n : 6.5;
}

function readInitialWorkYears(dossier: Dossier): number {
  if (!dossier.work || dossier.work.length === 0) return 0;
  let totalDays = 0;
  for (const w of dossier.work) {
    const s = Date.parse(`${w.start}T00:00:00Z`);
    const e = Date.parse(`${w.end}T00:00:00Z`);
    if (Number.isFinite(s) && Number.isFinite(e) && e > s) {
      totalDays += (e - s) / 86_400_000;
    }
  }
  return Math.min(6, Math.max(0, Math.round((totalDays / 365) * 2) / 2));
}

interface WhatIfDirtyFlags {
  gpa: boolean;
  ielts: boolean;
  work: boolean;
  loa: boolean;
}

function buildSimulatedDossier(
  base: Dossier,
  simGpa: number,
  simIelts: number,
  simWorkYears: number,
  simHasLoA: boolean,
  dirty: WhatIfDirtyFlags,
): Dossier {
  const todayIso = new Date().toISOString().slice(0, 10);

  const nextDegree = dirty.gpa
    ? {
        ...(base.degree ?? { level: "S1" as const }),
        gpa: { value: simGpa.toFixed(2), scale: "4.0" as const },
      }
    : base.degree;

  const nextTests = dirty.ielts
    ? [
        ...base.tests.filter((t) => t.test !== "IELTS"),
        {
          test: "IELTS" as const,
          score: simIelts.toFixed(1),
          scale: "0-9",
          lowestBand: Math.max(4.5, simIelts - 0.5).toFixed(1),
          takenOn: todayIso,
          issuedOn: todayIso,
        },
      ]
    : base.tests;

  const nextWork = dirty.work
    ? simWorkYears > 0
      ? [
          {
            start: new Date(Date.now() - Math.round(simWorkYears * 365) * 86_400_000)
              .toISOString()
              .slice(0, 10),
            end: todayIso,
            hoursPerWeek: 40,
            type: "full_time" as const,
          },
        ]
      : []
    : base.work;

  const nextFlags = {
    ...(base.flags ?? {}),
    ...(dirty.loa ? { hasUnconditionalLoA: simHasLoA } : {}),
    ...(dirty.work ? { noPostGradWorkExperience: simWorkYears === 0 } : {}),
    ...(dirty.ielts ? { noEnglishTestYet: false } : {}),
  };

  return {
    ...base,
    ...(nextDegree ? { degree: nextDegree } : {}),
    tests: nextTests,
    work: nextWork,
    flags: nextFlags,
  };
}

export function WhatIfSimulatorCard({
  dossier,
  focusSchemeId,
  schemes,
  lang,
  onApplyToDossier,
}: WhatIfSimulatorCardProps) {
  const [open, setOpen] = useState(false);
  const [simGpa, setSimGpa] = useState<number>(() => readInitialGpa(dossier));
  const [simIelts, setSimIelts] = useState<number>(() => readInitialIelts(dossier));
  const [simWorkYears, setSimWorkYears] = useState<number>(() =>
    readInitialWorkYears(dossier),
  );
  const [simHasLoA, setSimHasLoA] = useState<boolean>(
    () => dossier.flags?.hasUnconditionalLoA === true,
  );
  const [dirty, setDirty] = useState<WhatIfDirtyFlags>({
    gpa: false,
    ielts: false,
    work: false,
    loa: false,
  });
  const [appliedNotice, setAppliedNotice] = useState(false);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const anyDirty = dirty.gpa || dirty.ielts || dirty.work || dirty.loa;

  const simulation = useMemo(() => {
    if (!open) return null;
    const simDossier = buildSimulatedDossier(
      dossier,
      simGpa,
      simIelts,
      simWorkYears,
      simHasLoA,
      dirty,
    );
    const baseFocus = runCheck(focusSchemeId, dossier, { asOfDate: todayIso });
    const simFocus = runCheck(focusSchemeId, simDossier, { asOfDate: todayIso });

    const countStatus = (res: ReturnType<typeof runCheck>) => {
      let met = 0;
      let gap = 0;
      let unk = 0;
      for (const v of res.verdicts) {
        if (v.status === "met") met++;
        else if (v.status === "not_met" || v.status === "partly") gap++;
        else if (v.status === "unknown") unk++;
      }
      return { met, gap, unk };
    };

    const baseCounts = countStatus(baseFocus);
    const simCounts = countStatus(simFocus);

    const unlockedSchemes: string[] = [];
    for (const s of schemes.slice(0, 8)) {
      const b = countStatus(runCheck(s.id, dossier, { asOfDate: todayIso }));
      const n = countStatus(runCheck(s.id, simDossier, { asOfDate: todayIso }));
      if (n.gap < b.gap || (n.gap === 0 && n.met > b.met)) {
        unlockedSchemes.push(s.shortName);
      }
    }

    return {
      simDossier,
      baseCounts,
      simCounts,
      unlockedSchemes,
    };
  }, [
    open,
    dossier,
    focusSchemeId,
    schemes,
    simGpa,
    simIelts,
    simWorkYears,
    simHasLoA,
    dirty,
    todayIso,
  ]);

  const isId = lang === "id";

  const handleToggleOpen = () => {
    setAppliedNotice(false);
    setOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        // Re-sync sliders from live dossier whenever opening so external edits are reflected
        setSimGpa(readInitialGpa(dossier));
        setSimIelts(readInitialIelts(dossier));
        setSimWorkYears(readInitialWorkYears(dossier));
        setSimHasLoA(dossier.flags?.hasUnconditionalLoA === true);
        setDirty({ gpa: false, ielts: false, work: false, loa: false });
      }
      return nextOpen;
    });
  };

  return (
    <section
      className="ws-confirm-box"
      style={{
        marginTop: "14px",
        marginBottom: "18px",
      }}
      data-testid="what-if-simulator"
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <strong style={{ fontSize: "0.94rem" }}>
            {isId
              ? "Simulasi What-If Instan (Mesin Aturan · 0 AI)"
              : "Instant What-If Simulator (Rules Engine · Zero AI)"}
          </strong>
          <p style={{ margin: "2px 0 0", fontSize: "0.8rem", opacity: 0.78 }}>
            {isId
              ? "Uji perubahan IPK, IELTS, pengalaman kerja, atau LoA untuk melihat aturan yang berubah secara deterministik."
              : "Test GPA, IELTS, work experience, or LoA changes to preview deterministic rule deltas instantly."}
          </p>
        </div>
        <button
          type="button"
          className="ws-inline-btn"
          onClick={handleToggleOpen}
        >
          {open
            ? isId
              ? "Tutup Simulasi"
              : "Hide Simulator"
            : isId
              ? "Buka Simulasi What-If"
              : "Try What-If"}
        </button>
      </div>

      {open && simulation && (
        <div style={{ marginTop: "14px", display: "grid", gap: "12px" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
              gap: "12px",
            }}
          >
            <label style={{ display: "grid", gap: "4px", fontSize: "0.82rem" }}>
              <span>
                {isId ? "IPK (skala 4.0)" : "GPA (4.0 scale)"}:{" "}
                <strong>
                  {dirty.gpa || dossier.degree?.gpa?.value
                    ? simGpa.toFixed(2)
                    : isId
                      ? "Belum diisi"
                      : "Unset"}
                </strong>
              </span>
              <input
                type="range"
                min={2.5}
                max={4.0}
                step={0.05}
                value={simGpa}
                onChange={(e) => {
                  setAppliedNotice(false);
                  setSimGpa(Number(e.target.value));
                  setDirty((d) => ({ ...d, gpa: true }));
                }}
              />
            </label>

            <label style={{ display: "grid", gap: "4px", fontSize: "0.82rem" }}>
              <span>
                IELTS:{" "}
                <strong>
                  {dirty.ielts || dossier.tests.some((t) => t.test === "IELTS")
                    ? simIelts.toFixed(1)
                    : isId
                      ? "Belum diisi"
                      : "Unset"}
                </strong>
              </span>
              <input
                type="range"
                min={5.0}
                max={8.5}
                step={0.5}
                value={simIelts}
                onChange={(e) => {
                  setAppliedNotice(false);
                  setSimIelts(Number(e.target.value));
                  setDirty((d) => ({ ...d, ielts: true }));
                }}
              />
            </label>

            <label style={{ display: "grid", gap: "4px", fontSize: "0.82rem" }}>
              <span>
                {isId ? "Pengalaman kerja" : "Full-time work"}:{" "}
                <strong>
                  {simWorkYears} {isId ? "tahun" : "yr"}
                </strong>
              </span>
              <input
                type="range"
                min={0}
                max={5}
                step={0.5}
                value={simWorkYears}
                onChange={(e) => {
                  setAppliedNotice(false);
                  setSimWorkYears(Number(e.target.value));
                  setDirty((d) => ({ ...d, work: true }));
                }}
              />
            </label>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "0.82rem",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={simHasLoA}
                onChange={(e) => {
                  setAppliedNotice(false);
                  setSimHasLoA(e.target.checked);
                  setDirty((d) => ({ ...d, loa: true }));
                }}
              />
              <span>{isId ? "Punya LoA Unconditional" : "Hold Unconditional LoA"}</span>
            </label>
          </div>

          <div
            className="ws-confirm-row"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
              padding: "10px 12px",
              fontSize: "0.82rem",
            }}
          >
            <div>
              <strong>{isId ? "Dampak skema fokus:" : "Focus scheme delta:"}</strong>{" "}
              {isId ? "Terpenuhi" : "Met"} {simulation.baseCounts.met} →{" "}
              <strong>{simulation.simCounts.met}</strong> ·{" "}
              {isId ? "Celah" : "Gaps"} {simulation.baseCounts.gap} →{" "}
              <strong>{simulation.simCounts.gap}</strong>
              {simulation.unlockedSchemes.length > 0 && (
                <div style={{ marginTop: "4px", opacity: 0.9 }}>
                  {isId ? "Skema membaik:" : "Improved schemes:"}{" "}
                  <strong>{simulation.unlockedSchemes.join(", ")}</strong>
                </div>
              )}
            </div>
            <button
              type="button"
              className="ws-inline-btn"
              disabled={!anyDirty}
              onClick={() => {
                onApplyToDossier(simulation.simDossier);
                setDirty({ gpa: false, ielts: false, work: false, loa: false });
                setAppliedNotice(true);
              }}
            >
              {appliedNotice
                ? isId
                  ? "Diterapkan ke profil"
                  : "Applied to profile"
                : isId
                  ? "Terapkan ke profil"
                  : "Apply to profile"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
