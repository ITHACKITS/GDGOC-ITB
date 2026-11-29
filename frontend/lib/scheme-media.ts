export interface SchemeMediaCard {
  url: string;
  caption: string;
  kind: "poster" | "landmark" | "campus";
}

const COUNTRY_FALLBACK_GALLERIES: Readonly<Record<string, readonly SchemeMediaCard[]>> = {
  JP: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg/500px-View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg",
      caption: "Mount Fuji, Japan",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fa/2024_Yasuda_Auditorium_-_Tokyo_University.jpg/500px-2024_Yasuda_Auditorium_-_Tokyo_University.jpg",
      caption: "University of Tokyo Yasuda Auditorium",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0e/Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg/500px-Torii_path_with_lantern_at_Fushimi_Inari_Taisha_Shrine%2C_Kyoto%2C_Japan.jpg",
      caption: "Fushimi Inari Torii, Kyoto",
      kind: "landmark",
    },
  ],
  GB: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg/500px-Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg",
      caption: "Radcliffe Camera, University of Oxford",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Palace_of_Westminster_as_seen_from_Westminster_Bridge.jpg/500px-Palace_of_Westminster_as_seen_from_Westminster_Bridge.jpg",
      caption: "Palace of Westminster, London",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Rear_of_the_King%27s_College_and_the_Gibbs%27_Building.jpg/500px-Rear_of_the_King%27s_College_and_the_Gibbs%27_Building.jpg",
      caption: "King's College, Cambridge",
      kind: "campus",
    },
  ],
  ID: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg/500px-Gedung_Sate_Oktober_2024_-_Rahmatdenas.jpg",
      caption: "Gedung Sate, Bandung",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/en/thumb/a/a2/Jakarta_Indonesia_National-Monument-02.jpg/500px-Jakarta_Indonesia_National-Monument-02.jpg",
      caption: "Monas, Jakarta",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/66/Yogyakarta_Indonesia_Prambanan-temple-complex-02.jpg/500px-Yogyakarta_Indonesia_Prambanan-temple-complex-02.jpg",
      caption: "Prambanan Temple, Yogyakarta",
      kind: "landmark",
    },
  ],
  DE: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a6/Brandenburger_Tor_abends.jpg/500px-Brandenburger_Tor_abends.jpg",
      caption: "Brandenburg Gate, Berlin",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1d/Heidelberg-2726936.jpg/500px-Heidelberg-2726936.jpg",
      caption: "Heidelberg Old Bridge and Castle",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/7/73/Rathaus_and_Marienplatz_from_Peterskirche_-_August_2006.jpg/500px-Rathaus_and_Marienplatz_from_Peterskirche_-_August_2006.jpg",
      caption: "Marienplatz, Munich",
      kind: "landmark",
    },
  ],
  US: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/Harvard_Yard_in_autumn%2C_Boston%2C_Massachusetts%2C_2015.jpg/500px-Harvard_Yard_in_autumn%2C_Boston%2C_Massachusetts%2C_2015.jpg",
      caption: "Harvard Yard, Cambridge",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bf/Golden_Gate_Bridge_as_seen_from_Battery_East.jpg/500px-Golden_Gate_Bridge_as_seen_from_Battery_East.jpg",
      caption: "Golden Gate Bridge, San Francisco",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Front_view_of_Statue_of_Liberty_%28cropped%29.jpg/500px-Front_view_of_Statue_of_Liberty_%28cropped%29.jpg",
      caption: "Statue of Liberty, New York",
      kind: "landmark",
    },
  ],
  TR: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Hagia_Sophia_%28228968325%29.jpeg/500px-Hagia_Sophia_%28228968325%29.jpeg",
      caption: "Hagia Sophia, Istanbul",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Bosphorus_Bridge_%281973%29_in_Istanbul.jpg/500px-Bosphorus_Bridge_%281973%29_in_Istanbul.jpg",
      caption: "Bosphorus Bridge, Istanbul",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f7/Istanbul_asv2020-02_img48_Galata_Tower.jpg/500px-Istanbul_asv2020-02_img48_Galata_Tower.jpg",
      caption: "Galata Tower, Istanbul",
      kind: "landmark",
    },
  ],
  AU: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Sydney_Opera_House_2026.jpg/500px-Sydney_Opera_House_2026.jpg",
      caption: "Sydney Opera House",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/SydneyUniversity_MainQuadrangle_panorama_270.jpg/500px-SydneyUniversity_MainQuadrangle_panorama_270.jpg",
      caption: "University of Sydney Quadrangle",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Flinders_Station_and_trams.jpg/500px-Flinders_Station_and_trams.jpg",
      caption: "Flinders Street Station, Melbourne",
      kind: "landmark",
    },
  ],
  NZ: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/Sky_Tower%2C_Auckland_-_0206_%28cropped%29.jpg/500px-Sky_Tower%2C_Auckland_-_0206_%28cropped%29.jpg",
      caption: "Sky Tower, Auckland",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/87/University_of_Otago_Clocktower_2003.jpg/500px-University_of_Otago_Clocktower_2003.jpg",
      caption: "University of Otago Clocktower",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Milford_Sound_%28New_Zealand%29.JPG/500px-Milford_Sound_%28New_Zealand%29.JPG",
      caption: "Milford Sound, New Zealand",
      kind: "landmark",
    },
  ],
  HU: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/9/99/Hungarian_Parliament_Building_from_across_the_Danube%2C_2025-01-11.jpg/500px-Hungarian_Parliament_Building_from_across_the_Danube%2C_2025-01-11.jpg",
      caption: "Hungarian Parliament Building, Budapest",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6a/Hal%C3%A1szb%C3%A1stya_2017.jpg/500px-Hal%C3%A1szb%C3%A1stya_2017.jpg",
      caption: "Fisherman's Bastion, Budapest",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fd/Sz%C3%A9chenyi_Chain_Bridge_in_Budapest_at_night.jpg/500px-Sz%C3%A9chenyi_Chain_Bridge_in_Budapest_at_night.jpg",
      caption: "Széchenyi Chain Bridge, Budapest",
      kind: "landmark",
    },
  ],
  KR: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/%EA%B4%91%ED%99%94%EB%AC%B8_%EC%9B%94%EB%8C%80.jpg/500px-%EA%B4%91%ED%99%94%EB%AC%B8_%EC%9B%94%EB%8C%80.jpg",
      caption: "Gyeongbokgung Palace, Seoul",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/en/a/a6/NamsanTower_%28Cropped%29.jpeg",
      caption: "N Seoul Tower",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Underwood_hall.jpg/500px-Underwood_hall.jpg",
      caption: "Yonsei University Underwood Hall, Seoul",
      kind: "campus",
    },
  ],
  EU: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg/500px-Tour_Eiffel_Wikimedia_Commons_%28cropped%29.jpg",
      caption: "Eiffel Tower, Paris",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/d/de/Colosseo_2020.jpg/500px-Colosseo_2020.jpg",
      caption: "Colosseum, Rome",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/26/Werkspoorbrug.jpg/500px-Werkspoorbrug.jpg",
      caption: "Amsterdam Canals, Netherlands",
      kind: "landmark",
    },
  ],
  ANY: [
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg/500px-View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg",
      caption: "Mount Fuji, Japan",
      kind: "landmark",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/2/2b/Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg/500px-Radcliffe_Camera%2C_Oxford_-_Oct_2006.jpg",
      caption: "Radcliffe Camera, Oxford",
      kind: "campus",
    },
    {
      url: "https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Sydney_Opera_House_2026.jpg/500px-Sydney_Opera_House_2026.jpg",
      caption: "Sydney Opera House",
      kind: "landmark",
    },
  ],
};

function inferCountryCode(schemeId?: string, destination?: string): string {
  const destUpper = (destination ?? "").trim().toUpperCase();
  if (destUpper && destUpper !== "ANY" && destUpper !== "GLOBAL" && destUpper !== "ALL") {
    if (destUpper in COUNTRY_FALLBACK_GALLERIES) {
      return destUpper;
    }
    if (destUpper === "UK") return "GB";
    if (destUpper === "USA") return "US";
  }

  const lowerScheme = (schemeId ?? "").trim().toLowerCase();
  if (lowerScheme.includes("mext") || lowerScheme.includes("japan")) return "JP";
  if (lowerScheme.includes("chevening") || lowerScheme.includes("uk")) return "GB";
  if (lowerScheme.includes("lpdp")) return "ID";
  if (lowerScheme.includes("daad") || lowerScheme.includes("germany")) return "DE";
  if (lowerScheme.includes("fulbright") || lowerScheme.includes("humphrey")) return "US";
  if (lowerScheme.includes("turkiye") || lowerScheme.includes("turkey")) return "TR";
  if (lowerScheme.includes("australia") || lowerScheme.includes("aas")) return "AU";
  if (lowerScheme.includes("manaaki") || lowerScheme.includes("nz")) return "NZ";
  if (lowerScheme.includes("stipendium") || lowerScheme.includes("hungar")) return "HU";
  if (lowerScheme.includes("gks") || lowerScheme.includes("korea")) return "KR";
  if (lowerScheme.includes("erasmus")) return "EU";

  return "ANY";
}

const SCHEME_PORTAL_SCREENSHOTS: Readonly<Record<string, string>> = {
  "australia-awards": "/images/sources/australia-awards.webp",
  chevening: "/images/sources/chevening.webp",
  "daad-epos": "/images/sources/daad-epos.webp",
  "erasmus-mundus": "/images/sources/erasmus-mundus.webp",
  "fulbright-masters": "/images/sources/fulbright-masters.webp",
  "fulbright-phd": "/images/sources/fulbright-phd.webp",
  "gks-undergraduate": "/images/sources/gks-undergraduate.webp",
  "humphrey-fellowship": "/images/sources/humphrey-fellowship.webp",
  "lpdp-australia-awards": "/images/sources/lpdp-australia-awards.webp",
  "lpdp-share": "/images/sources/lpdp-share.webp",
  "lpdp-stem": "/images/sources/lpdp-stem.webp",
  "manaaki-nz": "/images/sources/manaaki-nz.webp",
  "mext-research": "/images/sources/mext-research.webp",
  "stipendium-hungaricum": "/images/sources/stipendium-hungaricum.webp",
  "turkiye-burslari": "/images/sources/turkiye-burslari.webp",
};

export function getSchemePortalScreenshot(schemeId?: string): string | null {
  if (!schemeId) return null;
  const key = schemeId.trim().toLowerCase();
  return SCHEME_PORTAL_SCREENSHOTS[key] ?? null;
}

function stableSchemeOffset(schemeId?: string): number {
  if (!schemeId) return 0;
  let hash = 0;
  for (let i = 0; i < schemeId.length; i++) {
    hash = (hash * 31 + schemeId.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getFallbackMediaForPlan(
  schemeId?: string,
  destination?: string,
): string[] {
  const code = inferCountryCode(schemeId, destination);
  const cards = COUNTRY_FALLBACK_GALLERIES[code] ?? COUNTRY_FALLBACK_GALLERIES.ANY;
  const offset = cards.length > 0 ? stableSchemeOffset(schemeId) % cards.length : 0;
  const rotated = cards.map((_, idx) => cards[(idx + offset) % cards.length].url);
  const portalShot = getSchemePortalScreenshot(schemeId);
  if (portalShot) {
    return [portalShot, ...rotated.filter((u) => u !== portalShot)].slice(0, 3);
  }
  return rotated.slice(0, 3);
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const host = hostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.+$/, "");
  if (!host) return true;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::"
  ) {
    return true;
  }

  // Block IPv6 literals (loopback, link-local, unique-local, mapped IPv4)
  if (host.includes(":")) {
    return true;
  }

  // Block raw IPv4 private / loopback / link-local / CGNAT / multicast addresses
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }

  // Block decimal/octal single-token integer hosts (e.g. 2130706433)
  if (/^\d+$/.test(host) || !host.includes(".")) {
    return true;
  }

  return false;
}

function parseSafeHttpsUrl(raw: string, baseUrl?: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("javascript:")) {
    return null;
  }
  try {
    const parsed = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    if (isPrivateOrBlockedHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function isLikelyUsefulPosterImage(urlStr: string): boolean {
  const lower = urlStr.toLowerCase();
  if (
    lower.endsWith(".svg") ||
    lower.includes(".svg?") ||
    lower.endsWith(".ico") ||
    lower.includes(".ico?") ||
    lower.includes("favicon") ||
    lower.includes("sprite") ||
    lower.includes("spacer") ||
    lower.includes("pixel") ||
    lower.includes("1x1") ||
    lower.includes("blank.gif") ||
    lower.includes("tracking")
  ) {
    return false;
  }
  return true;
}

function readHtmlAttribute(tag: string, attrName: string): string | null {
  const re = new RegExp(
    `\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>` + "`" + `]+))`,
    "i",
  );
  const match = re.exec(tag);
  const val = match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
  return val.trim() ? val.trim() : null;
}

function extractImageCandidatesFromHtml(html: string, baseUrl: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();

  const pushIfValid = (raw: string | null) => {
    if (!raw) return;
    const decoded = raw.replace(/&amp;/gi, "&");
    const safe = parseSafeHttpsUrl(decoded, baseUrl);
    if (!safe || !isLikelyUsefulPosterImage(safe) || seen.has(safe)) return;
    seen.add(safe);
    found.push(safe);
  };

  // 1. High-priority social preview cards: og:image, og:image:secure_url, twitter:image
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    const prop = (readHtmlAttribute(tag, "property") ?? "").toLowerCase();
    const name = (readHtmlAttribute(tag, "name") ?? "").toLowerCase();
    if (
      prop === "og:image" ||
      prop === "og:image:secure_url" ||
      name === "twitter:image" ||
      name === "twitter:image:src"
    ) {
      pushIfValid(readHtmlAttribute(tag, "content"));
    }
  }

  // 2. Large hero <img> tags (skip tiny icons/avatars)
  if (found.length < 3) {
    const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
    for (const tag of imgTags) {
      if (found.length >= 3) break;
      const widthAttr = readHtmlAttribute(tag, "width");
      const heightAttr = readHtmlAttribute(tag, "height");
      const wNum = widthAttr ? Number.parseInt(widthAttr, 10) : NaN;
      const hNum = heightAttr ? Number.parseInt(heightAttr, 10) : NaN;
      if ((Number.isFinite(wNum) && wNum > 0 && wNum < 160) || (Number.isFinite(hNum) && hNum > 0 && hNum < 120)) {
        continue;
      }
      const alt = (readHtmlAttribute(tag, "alt") ?? "").toLowerCase();
      if (alt.includes("icon") || alt.includes("favicon")) {
        continue;
      }
      const src =
        readHtmlAttribute(tag, "src") ??
        readHtmlAttribute(tag, "data-src") ??
        readHtmlAttribute(tag, "data-lazy-src");
      pushIfValid(src);
    }
  }

  return found;
}

async function isPublicDnsHost(hostname: string): Promise<boolean> {
  if (isPrivateOrBlockedHostname(hostname)) return false;
  if (typeof window !== "undefined") return false;
  try {
    const dnsMod = await import(/* webpackIgnore: true */ "node:dns/promises");
    const records = await dnsMod.lookup(hostname, { all: true, verbatim: true });
    if (!Array.isArray(records) || records.length === 0) return false;
    return records.every((rec) => !isPrivateOrBlockedHostname(rec.address));
  } catch {
    return false;
  }
}

export async function fetchSchemeMediaImages(params: {
  officialUrl?: string;
  schemeId?: string;
  destination?: string;
  timeoutMs?: number;
}): Promise<string[]> {
  const fallbacks = getFallbackMediaForPlan(params.schemeId, params.destination);

  if (process.env.VITEST === "true") {
    return fallbacks;
  }

  const safeOfficialUrl = params.officialUrl ? parseSafeHttpsUrl(params.officialUrl) : null;
  if (!safeOfficialUrl || /\.pdf(?:$|\?)/i.test(safeOfficialUrl)) {
    return fallbacks;
  }

  const controller = new AbortController();
  const timeoutMs = Math.max(400, Math.min(8000, params.timeoutMs ?? 2200));
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let extracted: string[] = [];
  try {
    const MAX_REDIRECT_HOPS = 3;
    let currentUrl = safeOfficialUrl;
    let finalResponse: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECT_HOPS; hop++) {
      const parsedHop = new URL(currentUrl);
      if (!(await isPublicDnsHost(parsedHop.hostname))) {
        finalResponse = null;
        break;
      }
      const res = await fetch(currentUrl, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; OverseasScholarshipBot/1.0)",
          Accept: "text/html",
        },
      });

      if (res.status >= 300 && res.status < 400) {
        if (hop === MAX_REDIRECT_HOPS) {
          finalResponse = null;
          break;
        }
        const location = res.headers.get("location");
        const nextUrl = location ? parseSafeHttpsUrl(location, currentUrl) : null;
        if (!nextUrl || /\.pdf(?:$|\?)/i.test(nextUrl)) {
          finalResponse = null;
          break;
        }
        currentUrl = nextUrl;
        continue;
      }

      finalResponse = res;
      break;
    }

    const verifiedFinalUrl = finalResponse
      ? parseSafeHttpsUrl(finalResponse.url || currentUrl)
      : null;

    if (finalResponse && finalResponse.ok && verifiedFinalUrl) {
      const contentType = (finalResponse.headers.get("content-type") ?? "").toLowerCase();
      if (!contentType || contentType.includes("text/html") || contentType.includes("application/xhtml")) {
        const html = (await finalResponse.text()).slice(0, 250_000);
        extracted = extractImageCandidatesFromHtml(html, verifiedFinalUrl);
      }
    }
  } catch {
    // Gracefully fall back to curated landmark & campus photography
  } finally {
    clearTimeout(timer);
  }

  const portalShot = getSchemePortalScreenshot(params.schemeId);
  const orderedCandidates = portalShot
    ? [portalShot, ...extracted, ...fallbacks]
    : [...extracted, ...fallbacks];
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const url of orderedCandidates) {
    if (seen.has(url)) continue;
    // The page's Content-Security-Policy only lets first-party and Wikimedia images load, so a portal
    // image the browser must refuse is never offered (it only produced console errors and a broken tile).
    if (!isImageHostAllowedByCsp(url)) continue;
    seen.add(url);
    merged.push(url);
    if (merged.length === 3) break;
  }

  return merged;
}

const CSP_IMAGE_HOSTS: readonly string[] = ["upload.wikimedia.org"];

/** Same rule as `img-src` in frontend/next.config.ts: relative or data/blob URLs, or an allowed host. */
export function isImageHostAllowedByCsp(url: string): boolean {
  if (url.startsWith("/") || url.startsWith("data:") || url.startsWith("blob:")) return true;
  try {
    return CSP_IMAGE_HOSTS.includes(new URL(url).hostname.toLowerCase());
  } catch {
    return false;
  }
}
