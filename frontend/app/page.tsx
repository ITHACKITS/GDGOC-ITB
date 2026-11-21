import type { Metadata } from "next";
import Link from "next/link";
import { LandingHeroV2 } from "@/components/v2/LandingHeroV2";
import { PageTransition } from "@/components/v2/PageTransition";

export const metadata: Metadata = {
  title: "Overseas: Find your way abroad.",
  description: "Check scholarships against your CV. Plans stay in your browser.",
};

export default function HomePage() {
  return (
    <PageTransition>
      <LandingHeroV2
        subtitle="Check scholarships against your CV. Plans stay in your browser."
        honestyLabels={["Unverified", "AI-made", "No percent scores"]}
        startCta={
          <Link
            href="/login"
            transitionTypes={["nav-forward"]}
            className="btn btn--primary"
            data-testid="landing-start-cta"
          >
              Start
            </Link>
        }
      />
    </PageTransition>
  );
}
