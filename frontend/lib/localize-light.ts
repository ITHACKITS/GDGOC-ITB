// Display-name localisation (EN -> ID) split out of living-costs.ts so pages that only need country
// and degree labels do not load the full living-cost table.
const COUNTRY_NAME_ID: Readonly<Record<string, string>> = {
  "United Kingdom": "Inggris",
  UK: "Inggris",
  GB: "Inggris",
  Germany: "Jerman",
  DE: "Jerman",
  Japan: "Jepang",
  JP: "Jepang",
  "South Korea": "Korea Selatan",
  KR: "Korea Selatan",
  Netherlands: "Belanda",
  NL: "Belanda",
  "United States": "Amerika Serikat",
  US: "Amerika Serikat",
  USA: "Amerika Serikat",
  Singapore: "Singapura",
  SG: "Singapura",
  Australia: "Australia",
  AU: "Australia",
  "New Zealand": "Selandia Baru",
  NZ: "Selandia Baru",
  Taiwan: "Taiwan",
  TW: "Taiwan",
  Sweden: "Swedia",
  SE: "Swedia",
  Hungary: "Hungaria",
  HU: "Hungaria",
  "Türkiye": "Turki",
  Turkey: "Turki",
  TR: "Turki",
  Indonesia: "Indonesia",
  ID: "Indonesia",
  Europe: "Eropa",
  EU: "Eropa",
  "European Union": "Uni Eropa",
  "Global / Multi-Country": "Global / Multi-Negara",
  Global: "Global",
};

export function localizeCountryName(country: string, lang: "en" | "id"): string {
  if (lang !== "id") return country;
  const trimmed = country.trim();
  if (COUNTRY_NAME_ID[trimmed]) return COUNTRY_NAME_ID[trimmed];
  return trimmed
    .replace(/\bUnited Kingdom\b/g, "Inggris")
    .replace(/\bUnited States\b/g, "Amerika Serikat")
    .replace(/\bGermany\b/g, "Jerman")
    .replace(/\bJapan\b/g, "Jepang")
    .replace(/\bSouth Korea\b/g, "Korea Selatan")
    .replace(/\bNetherlands\b/g, "Belanda")
    .replace(/\bSingapore\b/g, "Singapura")
    .replace(/\bNew Zealand\b/g, "Selandia Baru")
    .replace(/\bSweden\b/g, "Swedia")
    .replace(/\bHungary\b/g, "Hungaria")
    .replace(/\bEurope\b/g, "Eropa");
}

export function localizeDegree(degree: string, lang: "en" | "id"): string {
  if (lang !== "id") return degree;
  const lower = degree.trim().toLowerCase();
  if (lower === "master" || lower === "masters" || lower === "s2") return "Magister (S2)";
  if (lower === "phd" || lower === "doctoral" || lower === "doctorate" || lower === "s3") return "Doktor (S3)";
  if (lower === "bachelor" || lower === "undergraduate" || lower === "s1") return "Sarjana (S1)";
  return degree;
}
