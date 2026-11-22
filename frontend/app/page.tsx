import type { Metadata } from "next";
import Link from "next/link";
import { LandingHero } from "@/components/LandingHero";
import { PageTransition } from "@/components/PageTransition";

export const metadata: Metadata = {
  title: "Overseas: Find your way abroad.",
  description: "Check scholarships against your CV. Plans stay in your browser.",
};

export default function HomePage() {
  return (
    <PageTransition>
      <LandingHero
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
