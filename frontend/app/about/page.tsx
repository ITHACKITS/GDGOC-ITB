import type { Metadata } from "next";
import {
  AboutMonographClient,
  type AboutSourceAtlasItem,
} from "@/components/AboutMonographClient";
import { PageTransition } from "@/components/PageTransition";
import { readAdminSourcesStore } from "@/frontend/lib/admin-sources";
import { getDatasetMeta } from "@/lib/data";
import {
  getCatalogue,
  getProviderById,
  getRulesForScheme,
  getSourceById,
} from "@/lib/data/catalogue";
import { t } from "@/lib/i18n";

// Static with hourly ISR: picks up admin verification counts without per-request fs reads.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About - Overseas",
  description:
    "How Overseas works, official scholarship portals, AI transparency, and browser-first privacy.",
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

export default async function AboutPage() {
  const meta = getDatasetMeta();
  const catalogue = getCatalogue();
  let liveVerifiedCount = 0;
  try {
    const adminStore = await readAdminSourcesStore();
    liveVerifiedCount = Object.values(adminStore.verifiedOverrides).filter(
      (v) => v.humanVerified,
    ).length;
  } catch {
    liveVerifiedCount = 0;
  }
  const effectiveVerificationLabel =
    liveVerifiedCount > 0 ? `${liveVerifiedCount} Verified` : VERIFICATION_LITERAL;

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
      screenshotUrl: `/images/sources/${scheme.id}.webp`,
    };
  });

  return (
    <PageTransition>
      <AboutMonographClient
        meta={meta}
        sources={sources}
        disclaimerLongEn={t("disclaimer.long")}
        nonAffiliationEn={t("about.nonAffiliation")}
        verificationLiteral={effectiveVerificationLabel}
        swarmDisclosureEn={SORTING_CREW_DISCLOSURE_EN}
      />
    </PageTransition>
  );
}
