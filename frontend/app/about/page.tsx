import type { Metadata } from "next";
import statusData from "@/data/status.json";
import {
  AboutMonographClient,
  type AboutStatusRow,
} from "@/components/v2/AboutMonographClient";
import { PageTransition } from "@/components/v2/PageTransition";
import { getDatasetMeta } from "@/lib/data";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "About - Overseas",
  description:
    "Honest build status, dataset version, verification counts, AI disclosure, and privacy statement for Overseas.",
};

const VERIFICATION_LITERAL = "0 Verified";
const SORTING_CREW_DISCLOSURE_EN =
  "Pointers are decoration. The app makes the change after you press Apply.";

export default function AboutPage() {
  const meta = getDatasetMeta();
  const rows = statusData.rows as readonly AboutStatusRow[];

  return (
    <PageTransition>
      <AboutMonographClient
        meta={meta}
        statusSource={statusData.source}
        statusAsOf={statusData.asOf}
        rows={rows}
        disclaimerLongEn={t("disclaimer.long")}
        nonAffiliationEn={t("about.nonAffiliation")}
        verificationLiteral={VERIFICATION_LITERAL}
        swarmDisclosureEn={SORTING_CREW_DISCLOSURE_EN}
      />
    </PageTransition>
  );
}
