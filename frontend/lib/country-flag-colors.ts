export type RgbTuple = readonly [number, number, number];

/**
 * 0 = bicolor_split   (2-color dorsal/body split, e.g. Indonesia, Poland, Ukraine, Singapore)
 * 1 = tricolor_spine  (3-color head -> body -> tail bands, e.g. Germany, Hungary, France, Italy, India)
 * 2 = medallion_crest (full base field + dorsal crown crest / emblem, e.g. Japan, Turkiye, South Korea, EU, Australia, Brazil)
 * 3 = canton_stripes  (canton head/shoulders + striped/chevron body & tail, e.g. US, UK, Malaysia, Greece)
 */
export type FlagKoiPattern = 0 | 1 | 2 | 3;

export interface CountryFlagKoiSpec {
  code: string;
  countryName: { en: string; id: string };
  varietyName: { en: string; id: string };
  /** Primary, secondary, and accent official flag colors as [R, G, B] (0..255). */
  colors: readonly [RgbTuple, RgbTuple, RgbTuple];
  /** Number of prominent distinct flag colors to display in the mini swatch (2 or 3). */
  swatchCount: 2 | 3;
  pattern: FlagKoiPattern;
  /** When true in pattern 2, splits the dorsal crown crest between secondary & accent (e.g. KR Taegeuk, BR diamond+globe). */
  splitCrest?: boolean;
}

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : Math.round(n);
}

export function flagRgbToCss(c: RgbTuple): string {
  return ["rgb(", clampByte(c[0]), ",", clampByte(c[1]), ",", clampByte(c[2]), ")"].join("");
}

export function flagRgbToVec3(c: RgbTuple): [number, number, number] {
  return [
    Number((clampByte(c[0]) / 255).toFixed(4)),
    Number((clampByte(c[1]) / 255).toFixed(4)),
    Number((clampByte(c[2]) / 255).toFixed(4)),
  ];
}

export function buildFlagSwatchBackground(spec: CountryFlagKoiSpec): string {
  const c0 = flagRgbToCss(spec.colors[0]);
  const c1 = flagRgbToCss(spec.colors[1]);
  const c2 = flagRgbToCss(spec.colors[2]);
  if (spec.swatchCount === 2) {
    return `linear-gradient(135deg, ${c0} 0%, ${c0} 50%, ${c1} 50%, ${c1} 100%)`;
  }
  return `linear-gradient(90deg, ${c0} 0%, ${c0} 33.3%, ${c1} 33.3%, ${c1} 66.6%, ${c2} 66.6%, ${c2} 100%)`;
}

/**
 * Curated official national flag RGB palettes for 58 study-abroad and global countries.
 * Every country receives a distinct flag-accurate Nishikigoi coloration and pattern.
 */
export const COUNTRY_FLAG_KOI_DATA: Readonly<Record<string, CountryFlagKoiSpec>> = {
  // ── Core Shipped Scholarship Destinations ──────────────────────────────────
  ID: {
    code: "ID",
    countryName: { en: "Indonesia", id: "Indonesia" },
    varietyName: { en: "Merah-Putih Kohaku", id: "Kohaku Merah-Putih" },
    colors: [[214, 24, 38], [248, 248, 244], [238, 72, 82]],
    swatchCount: 2,
    pattern: 0,
  },
  JP: {
    code: "JP",
    countryName: { en: "Japan", id: "Jepang" },
    varietyName: { en: "Hinomaru Tancho", id: "Tancho Hinomaru" },
    colors: [[250, 250, 248], [198, 12, 46], [238, 238, 236]],
    swatchCount: 2,
    pattern: 2,
  },
  GB: {
    code: "GB",
    countryName: { en: "United Kingdom", id: "Inggris" },
    varietyName: { en: "Union Jack Koi", id: "Koi Union Jack" },
    colors: [[12, 46, 134], [208, 20, 48], [248, 250, 255]],
    swatchCount: 3,
    pattern: 3,
  },
  US: {
    code: "US",
    countryName: { en: "United States", id: "Amerika Serikat" },
    varietyName: { en: "Stars & Stripes Koi", id: "Koi Bintang-Garis" },
    colors: [[18, 56, 118], [196, 30, 62], [250, 250, 252]],
    swatchCount: 3,
    pattern: 3,
  },
  AU: {
    code: "AU",
    countryName: { en: "Australia", id: "Australia" },
    varietyName: { en: "Southern Cross Koi", id: "Koi Salib Selatan" },
    colors: [[14, 62, 168], [250, 252, 255], [228, 26, 48]],
    swatchCount: 3,
    pattern: 2,
    splitCrest: true,
  },
  DE: {
    code: "DE",
    countryName: { en: "Germany", id: "Jerman" },
    varietyName: { en: "Schwarz-Rot-Gold Koi", id: "Koi Hitam-Merah-Emas" },
    colors: [[28, 30, 36], [222, 24, 20], [255, 206, 18]],
    swatchCount: 3,
    pattern: 1,
  },
  NZ: {
    code: "NZ",
    countryName: { en: "New Zealand", id: "Selandia Baru" },
    varietyName: { en: "Aotearoa Navy-Red Koi", id: "Koi Biru-Merah Aotearoa" },
    colors: [[10, 34, 92], [234, 242, 250], [214, 24, 48]],
    swatchCount: 3,
    pattern: 0,
  },
  HU: {
    code: "HU",
    countryName: { en: "Hungary", id: "Hungaria" },
    varietyName: { en: "Magyar Tricolor Koi", id: "Koi Triwarna Hungaria" },
    colors: [[208, 42, 62], [248, 250, 248], [46, 132, 74]],
    swatchCount: 3,
    pattern: 1,
  },
  TR: {
    code: "TR",
    countryName: { en: "Türkiye", id: "Türkiye" },
    varietyName: { en: "Ay-Yıldız Crimson Koi", id: "Koi Merah Bulan-Bintang" },
    colors: [[227, 16, 28], [250, 250, 250], [245, 76, 86]],
    swatchCount: 2,
    pattern: 2,
  },
  EU: {
    code: "EU",
    countryName: { en: "European Union", id: "Uni Eropa" },
    varietyName: { en: "Europa Star-Gold Koi", id: "Koi Biru-Emas Eropa" },
    colors: [[16, 66, 178], [255, 208, 22], [54, 114, 218]],
    swatchCount: 2,
    pattern: 2,
  },
  KR: {
    code: "KR",
    countryName: { en: "South Korea", id: "Korea Selatan" },
    varietyName: { en: "Taegeuk Koi", id: "Koi Taegeuk" },
    colors: [[248, 250, 254], [210, 42, 58], [14, 78, 168]],
    swatchCount: 3,
    pattern: 2,
    splitCrest: true,
  },

  // ── Europe ─────────────────────────────────────────────────────────────────
  FR: {
    code: "FR",
    countryName: { en: "France", id: "Prancis" },
    varietyName: { en: "Tricolore Koi", id: "Koi Triwarna Prancis" },
    colors: [[16, 82, 172], [250, 250, 252], [236, 56, 48]],
    swatchCount: 3,
    pattern: 1,
  },
  NL: {
    code: "NL",
    countryName: { en: "Netherlands", id: "Belanda" },
    varietyName: { en: "Oranje-Nassau Koi", id: "Koi Triwarna Belanda" },
    colors: [[192, 32, 46], [248, 250, 252], [32, 76, 156]],
    swatchCount: 3,
    pattern: 1,
  },
  IT: {
    code: "IT",
    countryName: { en: "Italy", id: "Italia" },
    varietyName: { en: "Il Tricolore Koi", id: "Koi Triwarna Italia" },
    colors: [[16, 148, 74], [250, 250, 248], [212, 40, 54]],
    swatchCount: 3,
    pattern: 1,
  },
  ES: {
    code: "ES",
    countryName: { en: "Spain", id: "Spanyol" },
    varietyName: { en: "Rojigualda Koi", id: "Koi Merah-Emas Spanyol" },
    colors: [[198, 24, 34], [255, 198, 16], [198, 24, 34]],
    swatchCount: 2,
    pattern: 1,
  },
  CH: {
    code: "CH",
    countryName: { en: "Switzerland", id: "Swiss" },
    varietyName: { en: "Helvetia Cross Koi", id: "Koi Salib Swiss" },
    colors: [[218, 36, 28], [252, 252, 252], [235, 82, 74]],
    swatchCount: 2,
    pattern: 2,
  },
  SE: {
    code: "SE",
    countryName: { en: "Sweden", id: "Swedia" },
    varietyName: { en: "Nordic Azure-Gold Koi", id: "Koi Biru-Emas Swedia" },
    colors: [[14, 108, 174], [254, 206, 22], [44, 140, 204]],
    swatchCount: 2,
    pattern: 2,
  },
  NO: {
    code: "NO",
    countryName: { en: "Norway", id: "Norwegia" },
    varietyName: { en: "Fjord Crimson-Navy Koi", id: "Koi Merah-Biru Norwegia" },
    colors: [[196, 24, 48], [16, 46, 114], [248, 250, 255]],
    swatchCount: 3,
    pattern: 3,
  },
  DK: {
    code: "DK",
    countryName: { en: "Denmark", id: "Denmark" },
    varietyName: { en: "Dannebrog Koi", id: "Koi Dannebrog Denmark" },
    colors: [[204, 24, 46], [252, 252, 252], [224, 68, 84]],
    swatchCount: 2,
    pattern: 2,
  },
  FI: {
    code: "FI",
    countryName: { en: "Finland", id: "Finlandia" },
    varietyName: { en: "Siniristi Snow-Blue Koi", id: "Koi Salju-Biru Finlandia" },
    colors: [[248, 252, 255], [14, 66, 138], [218, 232, 248]],
    swatchCount: 2,
    pattern: 2,
  },
  BE: {
    code: "BE",
    countryName: { en: "Belgium", id: "Belgia" },
    varietyName: { en: "Brabant Tricolor Koi", id: "Koi Triwarna Belgia" },
    colors: [[30, 32, 38], [252, 214, 34], [218, 34, 48]],
    swatchCount: 3,
    pattern: 1,
  },
  AT: {
    code: "AT",
    countryName: { en: "Austria", id: "Austria" },
    varietyName: { en: "Alpine Crimson-White Koi", id: "Koi Merah-Putih Austria" },
    colors: [[232, 40, 56], [252, 252, 252], [232, 40, 56]],
    swatchCount: 2,
    pattern: 1,
  },
  IE: {
    code: "IE",
    countryName: { en: "Ireland", id: "Irlandia" },
    varietyName: { en: "Emerald-Saffron Koi", id: "Koi Zamrud-Jingga Irlandia" },
    colors: [[22, 154, 98], [250, 250, 248], [248, 138, 44]],
    swatchCount: 3,
    pattern: 1,
  },
  PL: {
    code: "PL",
    countryName: { en: "Poland", id: "Polandia" },
    varietyName: { en: "Biało-Czerwoni Koi", id: "Koi Putih-Merah Polandia" },
    colors: [[248, 248, 250], [220, 26, 62], [236, 94, 114]],
    swatchCount: 2,
    pattern: 0,
  },
  CZ: {
    code: "CZ",
    countryName: { en: "Czechia", id: "Ceko" },
    varietyName: { en: "Bohemian Tricolor Koi", id: "Koi Triwarna Ceko" },
    colors: [[22, 74, 138], [250, 250, 252], [216, 28, 42]],
    swatchCount: 3,
    pattern: 3,
  },
  PT: {
    code: "PT",
    countryName: { en: "Portugal", id: "Portugal" },
    varietyName: { en: "Lusitania Green-Red Koi", id: "Koi Hijau-Merah Portugal" },
    colors: [[16, 116, 48], [224, 24, 28], [252, 208, 28]],
    swatchCount: 3,
    pattern: 0,
  },
  GR: {
    code: "GR",
    countryName: { en: "Greece", id: "Yunani" },
    varietyName: { en: "Aegean Blue-White Koi", id: "Koi Biru-Putih Aegea" },
    colors: [[18, 98, 184], [250, 252, 255], [44, 128, 212]],
    swatchCount: 2,
    pattern: 3,
  },
  UA: {
    code: "UA",
    countryName: { en: "Ukraine", id: "Ukraina" },
    varietyName: { en: "Sky & Wheat Koi", id: "Koi Biru-Kuning Ukraina" },
    colors: [[16, 96, 196], [255, 214, 24], [64, 146, 228]],
    swatchCount: 2,
    pattern: 0,
  },
  RU: {
    code: "RU",
    countryName: { en: "Russia", id: "Rusia" },
    varietyName: { en: "White-Blue-Red Koi", id: "Koi Putih-Biru-Merah" },
    colors: [[248, 250, 252], [18, 66, 174], [214, 42, 34]],
    swatchCount: 3,
    pattern: 1,
  },
  RO: {
    code: "RO",
    countryName: { en: "Romania", id: "Rumania" },
    varietyName: { en: "Carpathian Tricolor Koi", id: "Koi Triwarna Rumania" },
    colors: [[14, 52, 136], [252, 209, 22], [206, 24, 42]],
    swatchCount: 3,
    pattern: 1,
  },

  // ── East, South & Southeast Asia ───────────────────────────────────────────
  SG: {
    code: "SG",
    countryName: { en: "Singapore", id: "Singapura" },
    varietyName: { en: "Majulah Crimson-Pearl Koi", id: "Koi Merah-Mutiara Singapura" },
    colors: [[238, 48, 62], [250, 250, 252], [248, 128, 136]],
    swatchCount: 2,
    pattern: 0,
  },
  MY: {
    code: "MY",
    countryName: { en: "Malaysia", id: "Malaysia" },
    varietyName: { en: "Jalur Gemilang Koi", id: "Koi Jalur Gemilang" },
    colors: [[16, 36, 124], [214, 24, 34], [252, 208, 22]],
    swatchCount: 3,
    pattern: 3,
  },
  CN: {
    code: "CN",
    countryName: { en: "China", id: "Tiongkok" },
    varietyName: { en: "Imperial Red-Gold Koi", id: "Koi Merah-Emas Tiongkok" },
    colors: [[222, 42, 22], [255, 222, 24], [238, 92, 42]],
    swatchCount: 2,
    pattern: 2,
  },
  TW: {
    code: "TW",
    countryName: { en: "Taiwan", id: "Taiwan" },
    varietyName: { en: "Formosa Crimson-Blue Koi", id: "Koi Merah-Biru Taiwan" },
    colors: [[22, 44, 138], [228, 24, 36], [250, 252, 255]],
    swatchCount: 3,
    pattern: 3,
  },
  HK: {
    code: "HK",
    countryName: { en: "Hong Kong", id: "Hong Kong" },
    varietyName: { en: "Bauhinia Crimson-White Koi", id: "Koi Bauhinia Hong Kong" },
    colors: [[224, 32, 42], [252, 252, 252], [242, 114, 124]],
    swatchCount: 2,
    pattern: 2,
  },
  IN: {
    code: "IN",
    countryName: { en: "India", id: "India" },
    varietyName: { en: "Tiranga Koi", id: "Koi Tiranga India" },
    colors: [[255, 152, 44], [250, 250, 248], [22, 138, 34]],
    swatchCount: 3,
    pattern: 1,
  },
  TH: {
    code: "TH",
    countryName: { en: "Thailand", id: "Thailand" },
    varietyName: { en: "Trairanga Koi", id: "Koi Trairanga Thailand" },
    colors: [[176, 30, 48], [248, 250, 252], [38, 42, 108]],
    swatchCount: 3,
    pattern: 3,
  },
  VN: {
    code: "VN",
    countryName: { en: "Vietnam", id: "Vietnam" },
    varietyName: { en: "Golden Star Crimson Koi", id: "Koi Bintang Emas Vietnam" },
    colors: [[218, 36, 26], [255, 226, 36], [236, 86, 48]],
    swatchCount: 2,
    pattern: 2,
  },
  PH: {
    code: "PH",
    countryName: { en: "Philippines", id: "Filipina" },
    varietyName: { en: "Pearl of the Orient Koi", id: "Koi Biru-Merah-Emas Filipina" },
    colors: [[16, 62, 168], [212, 26, 44], [252, 212, 34]],
    swatchCount: 3,
    pattern: 1,
  },
  BN: {
    code: "BN",
    countryName: { en: "Brunei", id: "Brunei" },
    varietyName: { en: "Darussalam Gold-Ink Koi", id: "Koi Emas-Hitam Brunei" },
    colors: [[248, 214, 34], [248, 248, 246], [30, 32, 38]],
    swatchCount: 3,
    pattern: 1,
  },
  PK: {
    code: "PK",
    countryName: { en: "Pakistan", id: "Pakistan" },
    varietyName: { en: "Emerald Crescent Koi", id: "Koi Hijau-Putih Pakistan" },
    colors: [[18, 108, 54], [250, 252, 250], [42, 148, 86]],
    swatchCount: 2,
    pattern: 2,
  },
  BD: {
    code: "BD",
    countryName: { en: "Bangladesh", id: "Bangladesh" },
    varietyName: { en: "Bengal Emerald-Sun Koi", id: "Koi Hijau-Merah Bangladesh" },
    colors: [[16, 114, 78], [238, 46, 62], [44, 152, 108]],
    swatchCount: 2,
    pattern: 2,
  },

  // ── Americas ───────────────────────────────────────────────────────────────
  CA: {
    code: "CA",
    countryName: { en: "Canada", id: "Kanada" },
    varietyName: { en: "Maple Crimson-Snow Koi", id: "Koi Maple Kanada" },
    colors: [[224, 24, 34], [252, 252, 252], [224, 24, 34]],
    swatchCount: 2,
    pattern: 1,
  },
  MX: {
    code: "MX",
    countryName: { en: "Mexico", id: "Meksiko" },
    varietyName: { en: "Aztec Tricolor Koi", id: "Koi Triwarna Meksiko" },
    colors: [[16, 112, 74], [250, 250, 248], [212, 24, 44]],
    swatchCount: 3,
    pattern: 1,
  },
  BR: {
    code: "BR",
    countryName: { en: "Brazil", id: "Brasil" },
    varietyName: { en: "Verde-Amarelo Koi", id: "Koi Hijau-Emas Brasil" },
    colors: [[16, 156, 64], [255, 222, 22], [18, 52, 138]],
    swatchCount: 3,
    pattern: 2,
    splitCrest: true,
  },
  AR: {
    code: "AR",
    countryName: { en: "Argentina", id: "Argentina" },
    varietyName: { en: "Celeste & Sun Koi", id: "Koi Biru-Langit Argentina" },
    colors: [[116, 178, 226], [252, 252, 252], [244, 184, 44]],
    swatchCount: 3,
    pattern: 1,
  },
  CL: {
    code: "CL",
    countryName: { en: "Chile", id: "Chili" },
    varietyName: { en: "Andean Star Koi", id: "Koi Bintang Chili" },
    colors: [[18, 62, 164], [250, 250, 252], [216, 44, 36]],
    swatchCount: 3,
    pattern: 3,
  },
  CO: {
    code: "CO",
    countryName: { en: "Colombia", id: "Kolombia" },
    varietyName: { en: "Andes Gold-Blue-Red Koi", id: "Koi Emas-Biru-Merah Kolombia" },
    colors: [[252, 210, 28], [16, 62, 152], [208, 24, 44]],
    swatchCount: 3,
    pattern: 1,
  },
  PE: {
    code: "PE",
    countryName: { en: "Peru", id: "Peru" },
    varietyName: { en: "Inca Crimson-Pearl Koi", id: "Koi Merah-Putih Peru" },
    colors: [[216, 26, 42], [252, 252, 250], [216, 26, 42]],
    swatchCount: 2,
    pattern: 1,
  },

  // ── Middle East & Africa ───────────────────────────────────────────────────
  AE: {
    code: "AE",
    countryName: { en: "United Arab Emirates", id: "Uni Emirat Arab" },
    varietyName: { en: "Emirates Quartet Koi", id: "Koi Empat-Warna UEA" },
    colors: [[218, 24, 34], [22, 128, 56], [248, 250, 248]],
    swatchCount: 3,
    pattern: 1,
  },
  SA: {
    code: "SA",
    countryName: { en: "Saudi Arabia", id: "Arab Saudi" },
    varietyName: { en: "Oasis Emerald-Pearl Koi", id: "Koi Zamrud Arab Saudi" },
    colors: [[16, 118, 62], [250, 252, 250], [42, 158, 92]],
    swatchCount: 2,
    pattern: 2,
  },
  QA: {
    code: "QA",
    countryName: { en: "Qatar", id: "Qatar" },
    varietyName: { en: "Al-Adaam Maroon-Pearl Koi", id: "Koi Marun-Putih Qatar" },
    colors: [[148, 28, 66], [250, 250, 252], [186, 62, 96]],
    swatchCount: 2,
    pattern: 0,
  },
  JO: {
    code: "JO",
    countryName: { en: "Jordan", id: "Yordania" },
    varietyName: { en: "Petra Crimson-Green Koi", id: "Koi Merah-Hijau Yordania" },
    colors: [[32, 34, 40], [248, 250, 248], [22, 128, 66]],
    swatchCount: 3,
    pattern: 1,
  },
  EG: {
    code: "EG",
    countryName: { en: "Egypt", id: "Mesir" },
    varietyName: { en: "Nile Crimson-Gold Koi", id: "Koi Merah-Putih-Hitam Mesir" },
    colors: [[208, 24, 42], [250, 248, 242], [32, 34, 40]],
    swatchCount: 3,
    pattern: 1,
  },
  ZA: {
    code: "ZA",
    countryName: { en: "South Africa", id: "Afrika Selatan" },
    varietyName: { en: "Rainbow Nation Koi", id: "Koi Pelangi Afrika Selatan" },
    colors: [[18, 128, 82], [252, 192, 24], [218, 46, 36]],
    swatchCount: 3,
    pattern: 1,
  },
  NG: {
    code: "NG",
    countryName: { en: "Nigeria", id: "Nigeria" },
    varietyName: { en: "Green-White-Green Koi", id: "Koi Hijau-Putih Nigeria" },
    colors: [[16, 138, 84], [250, 252, 250], [16, 138, 84]],
    swatchCount: 2,
    pattern: 1,
  },
  KE: {
    code: "KE",
    countryName: { en: "Kenya", id: "Kenya" },
    varietyName: { en: "Savanna Shield Koi", id: "Koi Hitam-Merah-Hijau Kenya" },
    colors: [[30, 32, 38], [192, 24, 34], [22, 114, 52]],
    swatchCount: 3,
    pattern: 1,
  },
  MA: {
    code: "MA",
    countryName: { en: "Morocco", id: "Maroko" },
    varietyName: { en: "Atlas Crimson-Emerald Koi", id: "Koi Merah-Zamrud Maroko" },
    colors: [[198, 42, 46], [24, 114, 62], [228, 78, 80]],
    swatchCount: 2,
    pattern: 2,
  },
};

function hslToRgbTuple(hDeg: number, s: number, l: number): RgbTuple {
  const h = ((hDeg % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function hashCode(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Returns the authentic flag color specification for any ISO-2 country code.
 * Unlisted codes deterministically derive a distinct 3-color palette so every country stays unique.
 */
export function getCountryFlagKoiSpec(rawCode: string | undefined): CountryFlagKoiSpec | null {
  const norm = (rawCode ?? "").trim().toUpperCase();
  if (!norm || norm === "ANY" || norm === "ALL" || norm === "GLOBAL") {
    return null;
  }
  const canonical = norm === "UK" ? "GB" : norm === "USA" ? "US" : norm;
  const known = COUNTRY_FLAG_KOI_DATA[canonical];
  if (known) return known;

  // Deterministic unique fallback for any unlisted ISO country code
  const h = hashCode(canonical);
  const hue1 = h % 360;
  const hue2 = (hue1 + 135 + ((h >>> 8) % 90)) % 360;
  return {
    code: canonical,
    countryName: { en: canonical, id: canonical },
    varietyName: { en: `${canonical} Flag Koi`, id: `Koi Bendera ${canonical}` },
    colors: [
      hslToRgbTuple(hue1, 0.72, 0.44),
      [248, 250, 252],
      hslToRgbTuple(hue2, 0.68, 0.48),
    ],
    swatchCount: 3,
    pattern: ((h >>> 16) % 4) as FlagKoiPattern,
  };
}
