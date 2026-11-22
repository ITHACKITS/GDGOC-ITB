import type { Metadata } from "next";
import { MapExplorerClient } from "@/components/MapExplorerClient";
import { PageTransition } from "@/components/PageTransition";

export const metadata: Metadata = {
  title: "Scholarship Map & Living Costs - Overseas",
  description:
    "Interactive world map and cited monthly stipend vs. living-cost comparison across 15 curated international scholarships.",
};

export default function MapExplorerPage() {
  return (
    <PageTransition>
      <MapExplorerClient />
    </PageTransition>
  );
}
