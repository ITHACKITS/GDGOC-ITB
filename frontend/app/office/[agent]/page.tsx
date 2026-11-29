"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { LazyAgentDetailView as AgentDetailView } from "@/components/lazy";
import { LazyAsciiCreatureBackdropCanvas as AsciiCreatureBackdropCanvas } from "@/components/lazy";
import { PageTransition } from "@/components/PageTransition";
import { TopBar } from "@/components/TopBar";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";
import {
  getInMemoryCv,
  isTabAgentId,
  loadActiveRunSession,
  markActiveRunTab,
  saveActiveRunSession,
  type ActiveRunSession,
  type TabAgentId,
} from "@/components/workspace-runtime";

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
        <TopBar contextLink={{ href: "/plans", label: copy.plansLink }} />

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
                // Read the latest saved run: the workspace may have saved answers since `session`.
                const updated = markActiveRunTab(nextTab);
                if (updated) setSession(updated);
                // Keep the dynamic route mounted so tab-pill & panel animations play smoothly.
                if (typeof window !== "undefined") {
                  window.history.replaceState(null, "", `/office/${nextTab}`);
                } else {
                  router.replace(`/office/${nextTab}`, { scroll: false });
                }
              }}
            />
          )}
        </main>
      </div>
    </PageTransition>
  );
}
