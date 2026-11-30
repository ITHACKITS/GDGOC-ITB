import schemesData from "@/data/dataset/schemes.json";

export interface CommunityLinkItem {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly noteEn: string;
  readonly noteId: string;
  readonly kind: "ppi" | "alumni";
  readonly destinations: readonly string[];
}

export const COMMUNITY_LINKS: readonly CommunityLinkItem[] = [
  {
    id: "ppi-dunia",
    title: "PPI Dunia (Indonesian Students Association Worldwide)",
    url: "https://ppi.id",
    noteEn: "Global umbrella organisation for Indonesian students overseas with active country and city chapters.",
    noteId: "Organisasi induk global bagi mahasiswa Indonesia di luar negeri dengan cabang negara dan kota yang aktif.",
    kind: "ppi",
    destinations: ["GLOBAL", "ID", "HU", "EU", "KR", "NZ"]
  },
  {
    id: "lpdp-official",
    title: "LPDP Official & Alumni Information",
    url: "https://lpdp.kemenkeu.go.id/",
    noteEn: "Official scholarship portal, awardee guidelines, and alumni network hub.",
    noteId: "Portal resmi beasiswa, panduan awardee, dan pusat jejaring alumni.",
    kind: "alumni",
    destinations: ["GLOBAL", "ID", "GB", "AU", "DE", "JP", "US", "HU", "TR", "EU", "KR", "NZ"]
  },
  {
    id: "ppi-uk",
    title: "PPI United Kingdom (PPI UK)",
    url: "https://ppiuk.id",
    noteEn: "Official Indonesian student association across UK universities with welcome packs and regional events.",
    noteId: "Perhimpunan pelajar Indonesia di universitas-universitas Inggris raya dengan panduan kedatangan dan acara regional.",
    kind: "ppi",
    destinations: ["GB"]
  },
  {
    id: "ppi-australia",
    title: "PPI Australia (PPIA)",
    url: "https://www.ppi-australia.org/id",
    noteEn: "Indonesian Students Association of Australia connecting state branches and student welfare.",
    noteId: "Perhimpunan Pelajar Indonesia Australia yang menghubungkan cabang negara bagian dan kesejahteraan pelajar.",
    kind: "ppi",
    destinations: ["AU"]
  },
  {
    id: "australia-awards",
    title: "Australia Awards Indonesia & Alumni",
    url: "https://www.australiaawardsindonesia.org/",
    noteEn: "Scholarship opportunities, preparatory training, and professional alumni networking.",
    noteId: "Peluang beasiswa, pelatihan persiapan, dan jejaring alumni profesional.",
    kind: "alumni",
    destinations: ["AU"]
  },
  {
    id: "ppi-jerman",
    title: "PPI Jerman",
    url: "https://ppijerman.org",
    noteEn: "Indonesian Students Association in Germany providing arrival support, studienkolleg guidance, and city chapters.",
    noteId: "Perhimpunan Pelajar Indonesia di Jerman yang menyediakan dukungan kedatangan, panduan studienkolleg, dan cabang kota.",
    kind: "ppi",
    destinations: ["DE"]
  },
  {
    id: "daad-germany",
    title: "DAAD Alumni & Study Network",
    url: "https://www.daad.de/en/",
    noteEn: "German Academic Exchange Service funding info and alumni portal.",
    noteId: "Informasi pendanaan Layanan Pertukaran Akademik Jerman dan portal alumni.",
    kind: "alumni",
    destinations: ["DE"]
  },
  {
    id: "ppi-jepang",
    title: "PPI Jepang (PPICJ)",
    url: "https://ppijepang.org",
    noteEn: "Indonesian Students Association in Japan supporting study, research exchange, and community life.",
    noteId: "Perhimpunan Pelajar Indonesia di Jepang yang mendukung studi, pertukaran riset, dan kehidupan komunitas.",
    kind: "ppi",
    destinations: ["JP"]
  },
  {
    id: "jasso-study-japan",
    title: "JASSO / Study in Japan Official",
    url: "https://www.studyinjapan.go.jp/en/",
    noteEn: "Comprehensive guide for scholarships, universities, and living in Japan.",
    noteId: "Panduan komprehensif beasiswa, universitas, dan kehidupan di Jepang.",
    kind: "alumni",
    destinations: ["JP"]
  },
  {
    id: "permias-nasional",
    title: "PERMIAS Nasional (USA)",
    url: "https://permiasnasional.com",
    noteEn: "Association of Indonesian Students in the United States representing local university chapters.",
    noteId: "Asosiasi Mahasiswa Indonesia di Amerika Serikat yang mewakili cabang universitas lokal.",
    kind: "ppi",
    destinations: ["US"]
  },
  {
    id: "aminef-fulbright",
    title: "AMINEF / Fulbright Indonesia",
    url: "https://www.aminef.or.id/",
    noteEn: "Fulbright scholarship administration and Indonesian alumni network in the US.",
    noteId: "Pengelolaan beasiswa Fulbright dan jejaring alumni Indonesia di AS.",
    kind: "alumni",
    destinations: ["US"]
  },
  {
    id: "education-usa",
    title: "EducationUSA Official",
    url: "https://educationusa.state.gov/",
    noteEn: "U.S. Department of State network providing accurate and comprehensive information on US study.",
    noteId: "Jaringan Departemen Luar Negeri AS yang menyediakan informasi akurat dan komprehensif tentang studi di AS.",
    kind: "alumni",
    destinations: ["US"]
  },
  {
    id: "study-in-hungary",
    title: "Study in Hungary Official",
    url: "https://studyinhungary.hu/",
    noteEn: "Official portal for Stipendium Hungaricum and Hungarian higher education.",
    noteId: "Portal resmi Stipendium Hungaricum dan pendidikan tinggi Hungaria.",
    kind: "alumni",
    destinations: ["HU"]
  },
  {
    id: "puspitur-turkey",
    title: "PUSPITUR (Pusat Studi PPI Turki)",
    url: "https://puspitur.com",
    noteEn: "Indonesian student community study center and support network in Turkey.",
    noteId: "Pusat studi dan jaringan dukungan komunitas pelajar Indonesia di Turki.",
    kind: "ppi",
    destinations: ["TR"]
  },
  {
    id: "erasmus-plus",
    title: "Erasmus+ Official Portal",
    url: "https://erasmus-plus.ec.europa.eu/",
    noteEn: "European Union scholarship and academic mobility programs including Erasmus Mundus Joint Masters.",
    noteId: "Program beasiswa dan mobilitas akademik Uni Eropa termasuk Erasmus Mundus Joint Masters.",
    kind: "alumni",
    destinations: ["EU"]
  },
  {
    id: "study-in-korea",
    title: "Study in Korea (NIIED)",
    url: "https://www.studyinkorea.go.kr/",
    noteEn: "Official Korean Government Scholarship (GKS) and university admissions portal.",
    noteId: "Portal resmi Beasiswa Pemerintah Korea (GKS) dan pendaftaran universitas.",
    kind: "alumni",
    destinations: ["KR"]
  }
];

export function getCommunityLinksForScheme(schemeId: string): readonly CommunityLinkItem[] {
  const raw = schemesData as unknown;
  const schemes: readonly { readonly id: string; readonly destinations?: readonly string[] }[] = Array.isArray(raw)
    ? (raw as readonly { readonly id: string; readonly destinations?: readonly string[] }[])
    : ((raw as { readonly schemes?: readonly { readonly id: string; readonly destinations?: readonly string[] }[] }).schemes ?? []);
  const scheme = schemes.find((s) => s.id === schemeId);
  const destinations = scheme?.destinations ?? ["GLOBAL"];

  const matched = COMMUNITY_LINKS.filter((link) =>
    link.destinations.some((d) => destinations.includes(d) || d === "GLOBAL"),
  );

  const finalLinks =
    matched.length > 0 ? matched : COMMUNITY_LINKS.filter((l) => l.destinations.includes("GLOBAL"));

  const seen = new Set<string>();
  const unique: CommunityLinkItem[] = [];
  for (const item of finalLinks) {
    if (!seen.has(item.url)) {
      seen.add(item.url);
      unique.push(item);
    }
  }
  return unique;
}
