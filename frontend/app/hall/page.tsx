import type { Metadata } from "next";
import { Suspense } from "react";
import { HallWorkspace } from "@/components/HallWorkspace";
import { buildHallIndex } from "@/lib/data/hall-index";

export const metadata: Metadata = {
  title: "Harbour Sorting Hall - Overseas",
  description:
    "Check scholarship requirements against published rules, inspect sources, build your Packing list, and plan your Postal route.",
};

function HallLoadingFallback() {
  return (
    <main id="main" tabIndex={-1} className="stub-main">
      {/* No heading here: the page heading and the title come from the URL state once the workspace mounts. */}
      <p role="status">Opening the Harbour Sorting Hall.</p>
    </main>
  );
}

/**
 * Static (○) prerendered /hall route (spec §0.7 & §0.20).
 * Reads query params on the client only via HallWorkspace inside Suspense.
 * The build-time index (rule counts, changed schemes) is computed here on the server so the rule
 * catalogue and the source-change report stay out of the initial client bundle (spec 11.7).
 */
export default function HallPage() {
  return (
    <Suspense fallback={<HallLoadingFallback />}>
      <HallWorkspace index={buildHallIndex()} />
    </Suspense>
  );
}
