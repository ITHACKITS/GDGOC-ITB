import type { Metadata } from "next";
import { MapExplorerClient } from "@/components/v2/MapExplorerClient";
import { PageTransition } from "@/components/v2/PageTransition";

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
