export type LivingCostRegion = "asia" | "europe" | "americas" | "oceania";
export type DegreeLevelCode = "S1" | "S2" | "S3";
export type BalanceTier = "surplus" | "tight" | "gap";
export type DisplayCurrency = "IDR" | "USD";

export interface BilingualText {
  readonly en: string;
  readonly id: string;
}

export interface MonthlyCostBreakdownUsd {
  readonly rent: number;
  readonly food: number;
  readonly transit: number;
  readonly healthAndUtilities: number;
  readonly booksAndMisc: number;
}

export interface ScholarshipLivingCost {
  readonly schemeId: string;
  readonly name: string;
  readonly shortName: string;
  readonly country: string;
  readonly countryCode: string;
  readonly city: string;
  readonly region: LivingCostRegion;
  readonly lat: number;
  readonly lon: number;
  readonly degreeLevels: readonly DegreeLevelCode[];
  readonly programBadge?: BilingualText;
  readonly tuitionCovered: boolean;
  readonly tuitionNote: BilingualText;
  readonly currency: string;
  readonly localStipendMonthly: string;
  readonly stipendUsdMonthly: number;
  readonly costsUsd: MonthlyCostBreakdownUsd;
  readonly totalCostUsdMonthly: number;
  readonly netMonthlyUsd: number;
  readonly balanceTier: BalanceTier;
  readonly housingNote: BilingualText;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly costRefLabel: string;
  readonly asOf: "2026-11";
  readonly estimated: true;
  readonly verified: false;
}

export interface RegionZoomPreset {
  readonly id: "all" | LivingCostRegion;
  readonly label: BilingualText;
  readonly vbX: number;
  readonly vbY: number;
  readonly vbW: number;
  readonly vbH: number;
}

/** Reference FX rate as of 2026-11 (estimated, unverified). */
export const FX_IDR_PER_USD = 15800;

/** All presets maintain an exact 2:1 aspect ratio so overlaid HTML pins align 1:1 with SVG coordinates. */
export const REGION_ZOOM_PRESETS: readonly RegionZoomPreset[] = [
  {
    id: "all",
    label: { en: "All", id: "Semua" },
    vbX: 0,
    vbY: 0,
    vbW: 1000,
    vbH: 500,
  },
  {
    id: "asia",
    label: { en: "Asia", id: "Asia" },
    vbX: 570,
    vbY: 85,
    vbW: 430,
    vbH: 215,
  },
  {
    id: "europe",
    label: { en: "Europe", id: "Eropa" },
    vbX: 430,
    vbY: 55,
    vbW: 250,
    vbH: 125,
  },
  {
    id: "americas",
    label: { en: "Americas", id: "Amerika" },
    vbX: 120,
    vbY: 55,
    vbW: 320,
    vbH: 160,
  },
  {
    id: "oceania",
    label: { en: "Oceania", id: "Oseania" },
    vbX: 740,
    vbY: 265,
    vbW: 270,
    vbH: 135,
  },
] as const;

interface RawLivingCostInput {
  readonly schemeId: string;
  readonly name: string;
  readonly shortName: string;
  readonly country: string;
  readonly countryCode: string;
  readonly city: string;
  readonly region: LivingCostRegion;
  readonly lat: number;
  readonly lon: number;
  readonly degreeLevels: readonly DegreeLevelCode[];
  readonly programBadge?: BilingualText;
  readonly tuitionCovered: boolean;
  readonly tuitionNote: BilingualText;
  readonly currency: string;
  readonly localStipendMonthly: string;
  readonly stipendUsdMonthly: number;
  readonly costsUsd: MonthlyCostBreakdownUsd;
  readonly housingNote: BilingualText;
  readonly sourceLabel: string;
  readonly sourceUrl: string;
  readonly costRefLabel: string;
}

function buildEntry(raw: RawLivingCostInput): ScholarshipLivingCost {
  const totalCostUsdMonthly =
    raw.costsUsd.rent +
    raw.costsUsd.food +
    raw.costsUsd.transit +
    raw.costsUsd.healthAndUtilities +
    raw.costsUsd.booksAndMisc;
  const netMonthlyUsd = raw.stipendUsdMonthly - totalCostUsdMonthly;
  const balanceTier: BalanceTier =
    netMonthlyUsd >= 100 ? "surplus" : netMonthlyUsd >= 0 ? "tight" : "gap";

  return {
    ...raw,
    totalCostUsdMonthly,
    netMonthlyUsd,
    balanceTier,
    asOf: "2026-11",
    estimated: true,
    verified: false,
  };
}

export const LIVING_COSTS: readonly ScholarshipLivingCost[] = [
  buildEntry({
    schemeId: "lpdp-share",
    name: "LPDP SHARE",
    shortName: "LPDP SHARE",
    country: "Indonesia",
    countryCode: "ID",
    city: "Bandung / Jakarta",
    region: "asia",
    lat: -6.92,
    lon: 107.62,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full tuition, registration, and book allowance (domestic and overseas tracks).",
      id: "Biaya kuliah penuh, pendaftaran, dan tunjangan buku (jalur dalam dan luar negeri).",
    },
    currency: "IDR",
    localStipendMonthly: "IDR 5,000,000",
    stipendUsdMonthly: 316,
    costsUsd: {
      rent: 125,
      food: 100,
      transit: 30,
      healthAndUtilities: 25,
      booksAndMisc: 20,
    },
    housingNote: {
      en: "Domestic benchmark shown (Bandung/Jakarta student boarding). Overseas LPDP SHARE stipends scale by host city tier.",
      id: "Acuan dalam negeri ditampilkan (kos mahasiswa Bandung/Jakarta). Uang saku luar negeri LPDP SHARE menyesuaikan kota tujuan.",
    },
    sourceLabel: "LPDP Kemenkeu RI",
    sourceUrl: "https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-share/beasiswa-share/",
    costRefLabel: "LPDP living allowance schedule & Bandung student housing benchmark",
  }),
  buildEntry({
    schemeId: "lpdp-stem",
    name: "LPDP STEM Industri Strategis",
    shortName: "LPDP STEM",
    country: "Netherlands",
    countryCode: "NL",
    city: "Amsterdam / Delft",
    region: "europe",
    lat: 52.37,
    lon: 4.9,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full tuition, thesis/research support, health insurance, and arrival settlement.",
      id: "Biaya kuliah penuh, dana riset/tesis, asuransi kesehatan, dan dana kedatangan.",
    },
    currency: "EUR",
    localStipendMonthly: "EUR 1,600",
    stipendUsdMonthly: 1730,
    costsUsd: {
      rent: 860,
      food: 350,
      transit: 95,
      healthAndUtilities: 140,
      booksAndMisc: 75,
    },
    housingNote: {
      en: "Overseas STEM benchmark (Amsterdam/Delft). University-brokered student rooms keep rent near EUR 750-850; private studios run higher.",
      id: "Acuan STEM luar negeri (Amsterdam/Delft). Kamar mahasiswa via kampus berkisar EUR 750-850; studio swasta lebih mahal.",
    },
    sourceLabel: "LPDP STEM Official",
    sourceUrl:
      "https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-stem-industri-strategis/industri-strategis/",
    costRefLabel: "LPDP overseas allowance & TU Delft / UvA student budget guide",
  }),
  buildEntry({
    schemeId: "chevening",
    name: "Chevening Scholarships",
    shortName: "Chevening",
    country: "United Kingdom",
    countryCode: "GB",
    city: "London",
    region: "europe",
    lat: 51.51,
    lon: -0.13,
    degreeLevels: ["S2"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full one-year UK master's tuition (MBA tuition cap applies per official guidance).",
      id: "Biaya kuliah penuh S2 1 tahun di Inggris (batas plafon khusus berlaku untuk program MBA).",
    },
    currency: "GBP",
    localStipendMonthly: "GBP 1,639",
    stipendUsdMonthly: 2080,
    costsUsd: {
      rent: 1150,
      food: 390,
      transit: 165,
      healthAndUtilities: 170,
      booksAndMisc: 85,
    },
    housingNote: {
      en: "London rate shown; cities outside London receive a lower stipend (approx. GBP 1,347) with lower private rent.",
      id: "Tarif London ditampilkan; kota di luar London mendapat uang saku lebih rendah (sekitar GBP 1.347) dengan sewa kamar lebih ringan.",
    },
    sourceLabel: "Chevening UK FCDO",
    sourceUrl: "https://www.chevening.org/scholarship/indonesia/",
    costRefLabel: "Chevening London stipend benchmark & LSE/UCL student living guide",
  }),
  buildEntry({
    schemeId: "fulbright-masters",
    name: "Fulbright Master's Degree Scholarship (AMINEF)",
    shortName: "Fulbright Master's",
    country: "United States",
    countryCode: "US",
    city: "New York",
    region: "americas",
    lat: 40.71,
    lon: -74.01,
    degreeLevels: ["S2"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Tuition and academic fees covered via AMINEF/IIE placement and university cost-share.",
      id: "Biaya kuliah dan administrasi akademik ditanggung melalui penempatan AMINEF/IIE dan universitas.",
    },
    currency: "USD",
    localStipendMonthly: "USD 2,650",
    stipendUsdMonthly: 2650,
    costsUsd: {
      rent: 1480,
      food: 480,
      transit: 132,
      healthAndUtilities: 190,
      booksAndMisc: 108,
    },
    housingNote: {
      en: "Metro-tier estimate (New York). Stipends vary by US city cost tier; shared student apartments in outer boroughs reduce rent noticeably.",
      id: "Perkiraan kota metro (New York). Uang saku menyesuaikan tingkat biaya kota AS; apartemen berbagi mahasiswa menekan biaya sewa.",
    },
    sourceLabel: "AMINEF Indonesia",
    sourceUrl:
      "https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/",
    costRefLabel: "IIE Fulbright metro maintenance estimate & NYC graduate housing guide",
  }),
  buildEntry({
    schemeId: "australia-awards",
    name: "Australia Awards Scholarships Indonesia",
    shortName: "Australia Awards",
    country: "Australia",
    countryCode: "AU",
    city: "Canberra",
    region: "oceania",
    lat: -35.28,
    lon: 149.13,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full tuition, Overseas Student Health Cover (OSHC), establishment allowance, and return airfare.",
      id: "Biaya kuliah penuh, asuransi kesehatan OSHC, tunjangan kedatangan, dan tiket pulang-pergi.",
    },
    currency: "AUD",
    localStipendMonthly: "AUD 3,050",
    stipendUsdMonthly: 2010,
    costsUsd: {
      rent: 880,
      food: 380,
      transit: 95,
      healthAndUtilities: 120,
      booksAndMisc: 85,
    },
    housingNote: {
      en: "Paid fortnightly as Contribution to Living Expenses (CLE). Shared housing or ANU halls leave a steady monthly buffer; OSHC is covered separately.",
      id: "Dibayarkan dua mingguan sebagai CLE. Rumah berbagi atau asrama kampus memberi sisa bulanan yang lega; asuransi OSHC ditanggung terpisah.",
    },
    sourceLabel: "Australia Awards Indonesia",
    sourceUrl:
      "https://www.australiaawardsindonesia.org/content/158/12/general-requirements?sub=true",
    costRefLabel: "DFAT CLE allowance reference & ANU Canberra student living guide",
  }),
  buildEntry({
    schemeId: "mext-research",
    name: "MEXT Research Students (Embassy Recommendation)",
    shortName: "MEXT Research",
    country: "Japan",
    countryCode: "JP",
    city: "Tokyo",
    region: "asia",
    lat: 35.68,
    lon: 139.65,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full entrance exam, admission, and university tuition fees plus round-trip airfare.",
      id: "Biaya ujian masuk, pendaftaran, dan kuliah penuh ditanggung, termasuk tiket pesawat pulang-pergi.",
    },
    currency: "JPY",
    localStipendMonthly: "JPY 146,000",
    stipendUsdMonthly: 975,
    costsUsd: {
      rent: 460,
      food: 270,
      transit: 75,
      healthAndUtilities: 90,
      booksAndMisc: 55,
    },
    housingNote: {
      en: "Tokyo rate includes JPY 2,000-3,000 regional supplement. National university dorms keep rent near JPY 35,000-60,000; private Tokyo apartments tighten budgets fast.",
      id: "Tarif Tokyo mencakup tambahan wilayah JPY 2.000-3.000. Asrama kampus negeri menjaga sewa di kisaran JPY 35.000-60.000; apartemen swasta membuat anggaran jauh lebih ketat.",
    },
    sourceLabel: "Embassy of Japan in Indonesia",
    sourceUrl: "https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html",
    costRefLabel: "MEXT stipend tier & JASSO Tokyo international student survey",
  }),
  buildEntry({
    schemeId: "daad-epos",
    name: "DAAD Development-Related Postgraduate Courses (EPOS)",
    shortName: "DAAD EPOS",
    country: "Germany",
    countryCode: "DE",
    city: "Berlin",
    region: "europe",
    lat: 52.52,
    lon: 13.41,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Public German EPOS programmes waive tuition; DAAD covers health/accident insurance and travel subsidy.",
      id: "Program negeri Jerman umumnya bebas biaya kuliah; DAAD menanggung asuransi kesehatan dan subsidi tiket.",
    },
    currency: "EUR",
    localStipendMonthly: "EUR 934",
    stipendUsdMonthly: 1010,
    costsUsd: {
      rent: 540,
      food: 260,
      transit: 55,
      healthAndUtilities: 115,
      booksAndMisc: 50,
    },
    housingNote: {
      en: "Master's rate shown (PhD stipend is EUR 1,300/mo). Securing a Studentenwerk dorm (EUR 350-450) turns Berlin/Munich into a surplus; private WG rooms run tighter.",
      id: "Tarif S2 ditampilkan (uang saku S3 EUR 1.300/bln). Mendapat asrama Studentenwerk (EUR 350-450) membuat anggaran surplus; kamar WG swasta lebih ketat.",
    },
    sourceLabel: "DAAD EPOS Portal",
    sourceUrl: "https://www.daad.de/epos-info",
    costRefLabel: "DAAD EPOS stipend brochure & Deutsches Studierendenwerk guide",
  }),
  buildEntry({
    schemeId: "lpdp-australia-awards",
    name: "LPDP-Australia Awards Scholarship",
    shortName: "LPDP-Australia Awards",
    country: "Australia",
    countryCode: "AU",
    city: "Melbourne",
    region: "oceania",
    lat: -37.81,
    lon: 144.96,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Jointly funded full tuition, OSHC health insurance, settlement support, and return airfare.",
      id: "Pendanaan bersama untuk biaya kuliah penuh, asuransi OSHC, tunjangan kedatangan, dan tiket pulang-pergi.",
    },
    currency: "AUD",
    localStipendMonthly: "AUD 3,050",
    stipendUsdMonthly: 2010,
    costsUsd: {
      rent: 940,
      food: 390,
      transit: 115,
      healthAndUtilities: 125,
      booksAndMisc: 90,
    },
    housingNote: {
      en: "Melbourne shared housing sits slightly above Canberra, yet fortnightly CLE still leaves a comfortable monthly cushion for single students.",
      id: "Sewa kamar berbagi di Melbourne sedikit lebih tinggi dari Canberra, namun tunjangan CLE tetap menyisakan ruang anggaran yang baik.",
    },
    sourceLabel: "Australia Awards & LPDP",
    sourceUrl:
      "https://www.australiaawardsindonesia.org/content/1000279/12/general-requirements?sub=true",
    costRefLabel: "Australia Awards CLE benchmark & University of Melbourne cost guide",
  }),
  buildEntry({
    schemeId: "fulbright-phd",
    name: "Fulbright Doctoral Degree (PhD) Scholarship",
    shortName: "Fulbright PhD",
    country: "United States",
    countryCode: "US",
    city: "Boston",
    region: "americas",
    lat: 42.36,
    lon: -71.06,
    degreeLevels: ["S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Up to 3 years of Fulbright funding paired with host US university doctoral tuition waivers.",
      id: "Pendanaan Fulbright hingga 3 tahun yang dipadukan dengan pembebasan biaya kuliah doktoral kampus AS.",
    },
    currency: "USD",
    localStipendMonthly: "USD 2,500",
    stipendUsdMonthly: 2500,
    costsUsd: {
      rent: 1350,
      food: 440,
      transit: 90,
      healthAndUtilities: 180,
      booksAndMisc: 100,
    },
    housingNote: {
      en: "Research-hub benchmark (Boston/Cambridge). Graduate university housing or shared 2-bedroom apartments keep costs below the stipend.",
      id: "Acuan kota riset (Boston/Cambridge). Asrama pascasarjana atau apartemen berbagi menjaga pengeluaran di bawah uang saku.",
    },
    sourceLabel: "AMINEF Deadlines & Programs",
    sourceUrl: "https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/",
    costRefLabel: "AMINEF doctoral funding reference & Boston graduate living guide",
  }),
  buildEntry({
    schemeId: "manaaki-nz",
    name: "Manaaki New Zealand Scholarships",
    shortName: "Manaaki NZ",
    country: "New Zealand",
    countryCode: "NZ",
    city: "Auckland",
    region: "oceania",
    lat: -36.85,
    lon: 174.76,
    degreeLevels: ["S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full tuition, NZD 3,000 establishment allowance, medical/travel insurance, and return flights.",
      id: "Biaya kuliah penuh, tunjangan kedatangan NZD 3.000, asuransi medis/perjalanan, dan tiket pulang-pergi.",
    },
    currency: "NZD",
    localStipendMonthly: "NZD 2,300",
    stipendUsdMonthly: 1380,
    costsUsd: {
      rent: 660,
      food: 320,
      transit: 95,
      healthAndUtilities: 105,
      booksAndMisc: 70,
    },
    housingNote: {
      en: "Paid fortnightly (approx. NZD 531/week). Flatting with other students in Auckland keeps rent manageable; regional NZ cities cost less.",
      id: "Dibayarkan dua mingguan (sekitar NZD 531/minggu). Berbagi flat mahasiswa di Auckland menjaga sewa terjangkau; kota lain di NZ lebih hemat.",
    },
    sourceLabel: "MFAT / Kemdiktisaintek",
    sourceUrl:
      "https://kemdiktisaintek.go.id/announcement/article/pembukaan-manaaki-new-zealand-scholarship-programme-intake-2027",
    costRefLabel: "Manaaki NZ living stipend guide & University of Auckland budget",
  }),
  buildEntry({
    schemeId: "stipendium-hungaricum",
    name: "Stipendium Hungaricum",
    shortName: "Stipendium Hungaricum",
    country: "Hungary",
    countryCode: "HU",
    city: "Budapest",
    region: "europe",
    lat: 47.5,
    lon: 19.04,
    degreeLevels: ["S1", "S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Tuition-free education plus basic national health insurance and free dormitory placement (subject to availability).",
      id: "Bebas biaya kuliah ditambah asuransi kesehatan dasar dan asrama gratis (sesuai ketersediaan kampus).",
    },
    currency: "HUF",
    localStipendMonthly: "HUF 83,700",
    stipendUsdMonthly: 225,
    costsUsd: {
      rent: 420,
      food: 230,
      transit: 28,
      healthAndUtilities: 70,
      booksAndMisc: 42,
    },
    housingNote: {
      en: "Major dorm vs. rent swing: HUF 43,700 stipend + HUF 40,000 housing cap does not cover private Budapest rent ($420/mo). A free university dorm drops housing to $0 (reducing monthly gap to approx. $145).",
      id: "Selisih besar antara asrama dan sewa swasta: uang saku HUF 43.700 + subsidi HUF 40.000 tidak menutup sewa apartemen Budapest ($420/bln). Asrama kampus gratis memangkas biaya sewa ke $0 (selisih bulanan turun ke sekitar $145).",
    },
    sourceLabel: "Tempus / Kemdiktisaintek RI",
    sourceUrl:
      "https://dikti.go.id/api/file/humas-production/announcements/2026/6/files/cc2bbf9d-07e6-4d5e-92ea-ba6bffb6e210/20260629174021Surat_Pengumuman_SH_2026.pdf",
    costRefLabel: "Stipendium Hungaricum stipend table & Budapest student housing benchmark",
  }),
  buildEntry({
    schemeId: "turkiye-burslari",
    name: "Türkiye Scholarships",
    shortName: "Türkiye Bursları",
    country: "Türkiye",
    countryCode: "TR",
    city: "Ankara",
    region: "europe",
    lat: 39.93,
    lon: 32.86,
    degreeLevels: ["S1", "S2", "S3"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full university tuition, 1-year Turkish language course, state dormitory, and general health insurance.",
      id: "Biaya kuliah penuh, kursus bahasa Turki 1 tahun, asrama negara, dan asuransi kesehatan umum.",
    },
    currency: "TRY",
    localStipendMonthly: "TRY 6,500",
    stipendUsdMonthly: 190,
    costsUsd: {
      rent: 0,
      food: 95,
      transit: 25,
      healthAndUtilities: 35,
      booksAndMisc: 30,
    },
    housingNote: {
      en: "Master's stipend benchmark shown; state dormitory (KYK) and partial cafeteria meals are provided directly. Moving into private flats in Ankara or Istanbul requires personal funds.",
      id: "Acuan uang saku S2 ditampilkan; asrama negara (KYK) dan sebagian makan kantin disediakan langsung. Pindah ke apartemen swasta di Ankara/Istanbul memerlukan dana pribadi.",
    },
    sourceLabel: "YTB Türkiye Bursları",
    sourceUrl:
      "https://turkiyeburslari.gov.tr/announcements/turkiye-scholarships-2026-applications-121",
    costRefLabel: "YTB scholarship allowances & Ankara KYK student budget benchmark",
  }),
  buildEntry({
    schemeId: "erasmus-mundus",
    name: "Erasmus Mundus Joint Masters",
    shortName: "Erasmus Mundus",
    country: "European Union",
    countryCode: "EU",
    city: "Barcelona (Multi-EU)",
    region: "europe",
    lat: 41.39,
    lon: 2.17,
    degreeLevels: ["S2"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full consortium participation costs, mandatory medical insurance, and flat EUR 1,400/month mobility grant.",
      id: "Biaya kuliah konsorsium penuh, asuransi medis wajib, dan hibah mobilitas rata EUR 1.400/bulan.",
    },
    currency: "EUR",
    localStipendMonthly: "EUR 1,400",
    stipendUsdMonthly: 1515,
    costsUsd: {
      rent: 690,
      food: 320,
      transit: 55,
      healthAndUtilities: 115,
      booksAndMisc: 75,
    },
    housingNote: {
      en: "Barcelona semester benchmark shown. Because EMJM pays a flat EUR 1,400/mo across host countries, Southern/Central EU semesters build savings while Nordic/Paris semesters run tighter.",
      id: "Acuan semester Barcelona ditampilkan. Karena EMJM memberi tarif rata EUR 1.400/bln lintas negara, semester di Eropa Selatan/Tengah lebih hemat dibanding Nordik atau Paris.",
    },
    sourceLabel: "European Commission Erasmus+",
    sourceUrl:
      "https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters",
    costRefLabel: "Erasmus+ EMJM unit-cost grant guide & Barcelona student cost reference",
  }),
  buildEntry({
    schemeId: "gks-undergraduate",
    name: "GKS-U (Korea, Undergraduate)",
    shortName: "GKS-U",
    country: "South Korea",
    countryCode: "KR",
    city: "Seoul",
    region: "asia",
    lat: 37.57,
    lon: 126.98,
    degreeLevels: ["S1"],
    tuitionCovered: true,
    tuitionNote: {
      en: "Full undergraduate tuition, 1-year Korean language training, airfare, and settlement allowance.",
      id: "Biaya kuliah S1 penuh, pelatihan bahasa Korea 1 tahun, tiket pesawat, dan tunjangan awal.",
    },
    currency: "KRW",
    localStipendMonthly: "KRW 1,000,000",
    stipendUsdMonthly: 730,
    costsUsd: {
      rent: 290,
      food: 250,
      transit: 55,
      healthAndUtilities: 70,
      booksAndMisc: 50,
    },
    housingNote: {
      en: "Campus dormitories keep housing near KRW 350,000-450,000/mo so the KRW 1,000,000 allowance covers essentials. Off-campus Seoul studios (one-room) require hefty deposits.",
      id: "Asrama kampus menjaga biaya tinggal di kisaran KRW 350.000-450.000/bln sehingga uang saku KRW 1.000.000 mencukupi kebutuhan dasar. Studio swasta di Seoul membutuhkan deposit besar.",
    },
    sourceLabel: "Korean Embassy / NIIED",
    sourceUrl: "https://id.mofa.go.kr/id-id/brd/m_2707/view.do?seq=761620",
    costRefLabel: "NIIED GKS-U guideline & Seoul university dorm cost benchmark",
  }),
  buildEntry({
    schemeId: "humphrey-fellowship",
    name: "Fulbright / Humphrey Fellowship (mid-career)",
    shortName: "Humphrey Fellowship",
    country: "United States",
    countryCode: "US",
    city: "Washington, D.C.",
    region: "americas",
    lat: 38.91,
    lon: -77.04,
    degreeLevels: ["S2"],
    programBadge: {
      en: "Mid-career non-degree",
      id: "Non-gelar profesional",
    },
    tuitionCovered: true,
    tuitionNote: {
      en: "Full university tuition/fees for 10-month non-degree fellowship, health coverage, and professional development funds.",
      id: "Biaya program non-gelar 10 bulan penuh, jaminan kesehatan, dan dana pengembangan profesional.",
    },
    currency: "USD",
    localStipendMonthly: "USD 2,400",
    stipendUsdMonthly: 2400,
    costsUsd: {
      rent: 1280,
      food: 430,
      transit: 110,
      healthAndUtilities: 175,
      booksAndMisc: 95,
    },
    housingNote: {
      en: "Washington, D.C. / East Coast benchmark shown. Host campus placement determines exact monthly maintenance; shared housing preserves a healthy reserve.",
      id: "Acuan Washington, D.C. / Pantai Timur ditampilkan. Kampus penempatan menentukan besaran tunjangan bulanan; tempat tinggal berbagi menjaga cadangan dana tetap aman.",
    },
    sourceLabel: "AMINEF Humphrey Program",
    sourceUrl:
      "https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/fellowships/hubert-h-humphrey-fellowship-program-mid-career-professionals/",
    costRefLabel: "IIE Humphrey maintenance benchmark & D.C. visiting scholar budget",
  }),
];

const LIVING_COST_BY_ID: ReadonlyMap<string, ScholarshipLivingCost> = new Map(
  LIVING_COSTS.map((item) => [item.schemeId, item]),
);

const CURATED_PEER_MAP: Readonly<Record<string, readonly [string, string]>> = {
  "mext-research": ["gks-undergraduate", "daad-epos"],
  chevening: ["lpdp-stem", "fulbright-masters"],
  "lpdp-share": ["lpdp-stem", "australia-awards"],
  "lpdp-stem": ["daad-epos", "chevening"],
  "fulbright-masters": ["chevening", "australia-awards"],
  "fulbright-phd": ["daad-epos", "australia-awards"],
  "australia-awards": ["lpdp-australia-awards", "manaaki-nz"],
  "lpdp-australia-awards": ["australia-awards", "manaaki-nz"],
  "daad-epos": ["erasmus-mundus", "lpdp-stem"],
  "manaaki-nz": ["australia-awards", "chevening"],
  "stipendium-hungaricum": ["turkiye-burslari", "daad-epos"],
  "turkiye-burslari": ["stipendium-hungaricum", "mext-research"],
  "erasmus-mundus": ["daad-epos", "chevening"],
  "gks-undergraduate": ["mext-research", "turkiye-burslari"],
  "humphrey-fellowship": ["fulbright-masters", "chevening"],
};

export function getLivingCostByScheme(
  schemeId: string,
): ScholarshipLivingCost | undefined {
  return LIVING_COST_BY_ID.get(schemeId);
}

export function getSiblingSchemesForComparison(
  schemeId: string,
): readonly ScholarshipLivingCost[] {
  const curated = CURATED_PEER_MAP[schemeId];
  if (curated) {
    return curated
      .map((id) => LIVING_COST_BY_ID.get(id))
      .filter((item): item is ScholarshipLivingCost => Boolean(item));
  }
  const current = LIVING_COST_BY_ID.get(schemeId);
  const candidates = LIVING_COSTS.filter((item) => item.schemeId !== schemeId);
  if (!current) {
    return candidates.slice(0, 2);
  }
  const sameRegion = candidates.filter((item) => item.region === current.region);
  const others = candidates.filter((item) => item.region !== current.region);
  return [...sameRegion, ...others].slice(0, 2);
}

export function projectEquirectangular(
  lat: number,
  lon: number,
): { readonly x: number; readonly y: number } {
  return {
    x: ((lon + 180) / 360) * 1000,
    y: ((90 - lat) / 180) * 500,
  };
}

export function formatMoney(
  usd: number,
  currency: DisplayCurrency,
  options?: { readonly signed?: boolean; readonly compactIdr?: boolean },
): string {
  const signed = options?.signed ?? false;
  const compactIdr = options?.compactIdr ?? true;
  const prefix = signed ? (usd > 0 ? "+" : usd < 0 ? "-" : "") : usd < 0 ? "-" : "";
  const absUsd = Math.abs(usd);

  if (currency === "USD") {
    return `${prefix}$${Math.round(absUsd).toLocaleString("en-US")}`;
  }

  const idr = Math.round(absUsd * FX_IDR_PER_USD);
  if (compactIdr && idr >= 1_000_000) {
    const millions = idr / 1_000_000;
    const formatted = millions >= 10 ? millions.toFixed(1) : millions.toFixed(2).replace(/0$/, "");
    return `${prefix}Rp ${formatted} jt`;
  }
  return `${prefix}Rp ${idr.toLocaleString("id-ID")}`;
}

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
