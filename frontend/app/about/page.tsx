import type { Metadata } from "next";
import statusData from "@/data/status.json";
import {
  AboutMonographClient,
  type AboutSourceAtlasItem,
  type AboutStatusRow,
} from "@/components/AboutMonographClient";
import { PageTransition } from "@/components/PageTransition";
import { getDatasetMeta } from "@/lib/data";
import {
  getCatalogue,
  getProviderById,
  getRulesForScheme,
  getSourceById,
} from "@/lib/data/catalogue";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "About - Overseas",
  description:
    "Public source atlas, honest build status, dataset version, verification counts, AI disclosure, and privacy statement for Overseas.",
};

const VERIFICATION_LITERAL = "0 Verified";
const SORTING_CREW_DISCLOSURE_EN =
  "Pointers are decoration. The app makes the change after you press Apply.";

function formatLevel(level: string): string {
  switch (level) {
    case "master":
      return "Master";
    case "doctoral":
      return "PhD";
    case "master_doctoral":
      return "Master / PhD";
    case "bachelor":
      return "Bachelor";
    case "non_degree":
      return "Mid-career";
    default:
      return "All levels";
  }
}

export default function AboutPage() {
  const meta = getDatasetMeta();
  const rows = statusData.rows as readonly AboutStatusRow[];
  const catalogue = getCatalogue();

  const sources: AboutSourceAtlasItem[] = catalogue.schemes.map((scheme) => {
    const provider = getProviderById(scheme.providerId);
    const rules = getRulesForScheme(scheme.id);
    const firstSource = rules[0] ? getSourceById(rules[0].sourceId) : undefined;
    const officialUrl = scheme.officialUrl ?? firstSource?.url ?? "";
    let domain = provider?.officialDomains[0] ?? "";
    if (!domain && officialUrl) {
      try {
        domain = new URL(officialUrl).hostname.replace(/^www\./, "");
      } catch {
        domain = "";
      }
    }
    return {
      id: scheme.id,
      name: scheme.name,
      shortName: scheme.shortName,
      providerName: provider?.name ?? scheme.providerId,
      country: scheme.destinations.join(" / "),
      countryText: scheme.stamp.countryText,
      degree: formatLevel(scheme.level),
      tier: scheme.tier,
      ruleCount: rules.length,
      officialUrl,
      domain,
      screenshotUrl: `/images/sources/${scheme.id}.png`,
      summaryNote: scheme.listingNotes[0]?.replace(/^\[VERIFY\]\s*/i, "") ?? "",
    };
  });

  return (
    <PageTransition>
      <AboutMonographClient
        meta={meta}
        statusSource={statusData.source}
        statusAsOf={statusData.asOf}
        rows={rows}
        sources={sources}
        disclaimerLongEn={t("disclaimer.long")}
        nonAffiliationEn={t("about.nonAffiliation")}
        verificationLiteral={VERIFICATION_LITERAL}
        swarmDisclosureEn={SORTING_CREW_DISCLOSURE_EN}
      />
    </PageTransition>
  );
}
