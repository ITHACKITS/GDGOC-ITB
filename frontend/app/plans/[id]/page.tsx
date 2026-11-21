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
  loadSavedPlans,
  removePlanSnapshot,
  type PlanSnapshot,
} from "@/components/v2/v2-runtime";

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
        <AsciiCreatureBackdropCanvas species="dragonflies" theme={activeTheme} />
        <TopBarV2
          contextLink={{
            href: "/plans",
            label: isId ? "Kembali ke rencana" : "Back to pond",
          }}
        />

        <main id="main" tabIndex={-1} className="pc-main">
          {!mounted ? null : !plan ? (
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
              data-testid="plan-not-found"
            >
              <h1 style={{ fontSize: "var(--type-28)" }}>
                {isId ? "Belum ada rencana." : "No plans yet."}
              </h1>
              <Link href="/plans" transitionTypes={["nav-back"]} className="btn btn--secondary">
                {isId ? "Kembali ke rencana" : "Back to pond"}
              </Link>
            </section>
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
