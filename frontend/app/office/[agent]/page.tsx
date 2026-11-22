"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AgentDetailView } from "@/components/v2/AgentDetailView";
import { AsciiCreatureBackdropCanvas } from "@/components/v2/AsciiCreatureBackdropCanvas";
import { PageTransition } from "@/components/v2/PageTransition";
import { TopBarV2 } from "@/components/v2/TopBarV2";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/v2/time-theme";
import {
  getInMemoryCv,
  isTabAgentId,
  loadActiveRunSession,
  saveActiveRunSession,
  type ActiveRunSession,
  type TabAgentId,
} from "@/components/v2/v2-runtime";

const OFFICE_DETAIL_PAGE_COPY = {
  en: {
    plansLink: "Plans",
    noRunHeading: "No run yet.",
    startBtn: "Start",
  },
  id: {
    plansLink: "Rencana",
    noRunHeading: "Belum ada hasil pengecekan.",
    startBtn: "Mulai",
  },
} as const;

export default function OfficeAgentDetailPage() {
  const params = useParams<{ agent?: string }>();
  const router = useRouter();
  const activeTheme = useTimeTheme();
  const { lang } = useLanguage();
  const copy = OFFICE_DETAIL_PAGE_COPY[lang];
  const rawAgent = typeof params?.agent === "string" ? params.agent : "inspector";
  const initialTab: TabAgentId = isTabAgentId(rawAgent) ? rawAgent : "inspector";

  const [mounted, setMounted] = useState(false);
  const [session, setSession] = useState<ActiveRunSession | null>(null);

  useEffect(() => {
    const loaded = loadActiveRunSession();
    if (!loaded) {
      router.replace("/start");
      setMounted(true);
      return;
    }
    const lockedSummarySession: ActiveRunSession = {
      ...loaded,
      stage: "summary",
      lastTab: initialTab,
    };
    saveActiveRunSession(lockedSummarySession);
    setSession(lockedSummarySession);
    setMounted(true);
  }, [initialTab, router]);

  const cv = getInMemoryCv();

  return (
    <PageTransition>
      <div className="pc-shell" data-time-theme={activeTheme}>
        <AsciiCreatureBackdropCanvas species="cranes" theme={activeTheme} />
        <TopBarV2 contextLink={{ href: "/plans", label: copy.plansLink }} />

        <main id="main" tabIndex={-1} className="pc-main">
          {!mounted ? null : !session ? (
            <section
              className="pc-card"
              style={{
                maxWidth: "28rem",
                margin: "48px auto",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "16px",
              }}
              data-testid="office-no-run-empty"
            >
              <h1 style={{ fontSize: "var(--type-28)" }}>{copy.noRunHeading}</h1>
              <Link href="/start" transitionTypes={["nav-back"]} className="btn btn--primary">
                {copy.startBtn}
              </Link>
            </section>
          ) : (
            <AgentDetailView
              mode="office"
              initialTab={initialTab}
              answers={session.answers}
              initialDossier={session.dossier}
              initialFocusSchemeId={session.focusSchemeId}
              initialRouteState={session.routeState}
              cvText={cv.text}
              cvPageCount={cv.pageCount || session.cvMeta.pageCount}
              onTabChangeUrl={(nextTab) => {
                const updated: ActiveRunSession = {
                  ...session,
                  stage: "summary",
                  lastTab: nextTab,
                };
                saveActiveRunSession(updated);
                setSession(updated);
                router.replace(`/office/${nextTab}`, { scroll: false });
              }}
            />
          )}
        </main>
      </div>
    </PageTransition>
  );
}
