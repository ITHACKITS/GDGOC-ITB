"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { LazyAgentDetailView as AgentDetailView } from "@/components/lazy";
import { LazyAsciiCreatureBackdropCanvas as AsciiCreatureBackdropCanvas } from "@/components/lazy";
import { PageTransition } from "@/components/PageTransition";
import { TopBar } from "@/components/TopBar";
import { useLanguage } from "@/lib/i18n/use-language";
import { useTimeTheme } from "@/lib/time-theme";
import {
  loadSavedPlans,
  removePlanSnapshot,
  type PlanSnapshot,
} from "@/components/workspace-runtime";

export default function PlanDetailPage() {
  const params = useParams<{ id?: string }>();
  const router = useRouter();
  const { lang } = useLanguage();
  const activeTheme = useTimeTheme();
  const planId = typeof params?.id === "string" ? params.id : "";
  const isId = lang === "id";

  const [mounted, setMounted] = useState(false);
  const [plan, setPlan] = useState<PlanSnapshot | null>(null);

  useEffect(() => {
    const all = loadSavedPlans();
    const found = all.find((p) => p.id === planId) ?? null;
    setPlan(found);
    setMounted(true);
  }, [planId]);

  const handleDeletePlan = () => {
    if (!plan) return;
    removePlanSnapshot(plan.id);
    router.push("/plans", { transitionTypes: ["nav-back"] });
  };

  return (
    <PageTransition>
      <div className="pc-shell" data-time-theme={activeTheme}>
        <AsciiCreatureBackdropCanvas species="cranes" theme={activeTheme} />
        <TopBar
          contextLink={{
            href: "/plans",
            label: isId ? "Kembali ke rencana" : "Back to pond",
          }}
        />

        <main
          id="main"
          tabIndex={-1}
          className={!plan && mounted ? "pc-flag-pond-main" : "pc-main"}
        >
          {!mounted ? null : !plan ? (
            <div
              className="pc-flag-pond-empty-bare"
              data-testid="plan-not-found"
            >
              <h1 className="pc-flag-pond-empty-bare__text">
                {isId ? "Belum ada rencana." : "No plans yet."}
              </h1>
            </div>
          ) : (
            <AgentDetailView
              mode="plan"
              initialTab="inspector"
              answers={plan.answers}
              initialDossier={plan.dossier}
              initialFocusSchemeId={plan.focusSchemeId}
              initialRouteState={plan.routeState}
              planSnapshot={plan}
              onDeletePlan={handleDeletePlan}
            />
          )}
        </main>
      </div>
    </PageTransition>
  );
}
