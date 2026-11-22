/**
 * Scholarship-specific document review rubrics covering all 15 shipped schemes
 * in `data/dataset/schemes.json` plus common aliases and a generic fallback.
 *
 * Used by both `POST /api/document-review` (for live Gemini & deterministic
 * structural evaluation) and `DocumentReviewWorkbench.tsx` (for target word
 * ranges and 1-click sample draft testing).
 */

export type DocCategory = "essay_plan" | "cv" | "reference" | "supporting";

export interface BilingualText {
  readonly en: string;
  readonly id: string;
}

export interface DocumentCriterionRubric {
  readonly id: string;
  readonly label: BilingualText;
  readonly guidance: BilingualText;
  readonly keywords: readonly string[];
  readonly minMatches?: number;
  readonly requiresSpecifics?: boolean;
}

export interface DocumentRubric {
  readonly schemeId: string;
  readonly schemeName: string;
  readonly docCategory: DocCategory;
  readonly docKey: string;
  readonly title: BilingualText;
  readonly minWords: number;
  readonly maxWords: number;
  readonly criteria: readonly DocumentCriterionRubric[];
  readonly sampleDraft: BilingualText;
}

interface SchemeEssaySpec {
  readonly schemeName: string;
  readonly title: BilingualText;
  readonly minWords: number;
  readonly maxWords: number;
  readonly criteria: readonly DocumentCriterionRubric[];
  readonly sampleDraft: BilingualText;
}

const SCHEME_ID_ALIASES: Record<string, string> = {
  "lpdp-regular": "lpdp-share",
  "lpdp-targeted": "lpdp-share",
  "lpdp-affirmation": "lpdp-share",
  "lpdp-reguler": "lpdp-share",
  "fulbright-id": "fulbright-masters",
  "fulbright": "fulbright-masters",
  "gks": "gks-undergraduate",
  "kgsp": "gks-undergraduate",
  "aas": "australia-awards",
  "mext": "mext-research",
  "daad": "daad-epos",
  "sh": "stipendium-hungaricum",
  "tb": "turkiye-burslari",
  "emjm": "erasmus-mundus",
  "bim": "beasiswa-indonesia-maju",
};

const SCHEME_ESSAY_SPECS: Record<string, SchemeEssaySpec> = {
  "lpdp-share": {
    schemeName: "LPDP SHARE",
    title: {
      en: "Personal Statement & Indonesia Return Commitment",
      id: "Esai Komitmen Kembali & Rencana Kontribusi Indonesia",
    },
    minWords: 800,
    maxWords: 2000,
    criteria: [
      {
        id: "lpdp_indonesia_problem",
        label: {
          en: "Clear Indonesia problem statement & national relevance",
          id: "Masalah nyata Indonesia dan relevansi nasional",
        },
        guidance: {
          en: "Pinpoint a concrete challenge in Indonesia with data or field observation rather than broad patriotism.",
          id: "Fokus pada tantangan spesifik di Indonesia disertai data atau pengalaman lapangan yang nyata.",
        },
        keywords: [
          "indonesia",
          "national",
          "nasional",
          "daerah",
          "regional",
          "public",
          "publik",
          "policy",
          "kebijakan",
          "community",
          "masyarakat",
          "challenge",
          "tantangan",
          "gap",
          "kesenjangan",
          "ministry",
          "kementerian",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_return_plan",
        label: {
          en: "Concrete post-study return & contribution roadmap",
          id: "Rencana kembali dan peta kontribusi pascastudi",
        },
        guidance: {
          en: "Spell out your 1-year, 3-year, and 5-year post-graduation role and institutions you will partner with in Indonesia.",
          id: "Jelaskan peran pascastudi 1, 3, hingga 5 tahun serta instansi mitra saat kembali ke Indonesia.",
        },
        keywords: [
          "return",
          "kembali",
          "kontribusi",
          "contribution",
          "roadmap",
          "post-study",
          "pascastudi",
          "after graduating",
          "setelah lulus",
          "implement",
          "implementasi",
          "short-term",
          "long-term",
          "jangka pendek",
          "jangka panjang",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_coherence",
        label: {
          en: "Academic & career coherence with chosen degree",
          id: "Keselarasan rekam jejak akademik, karier, dan prodi tujuan",
        },
        guidance: {
          en: "Connect your prior study or work directly to specific courses, modules, or faculty at your target university.",
          id: "Hubungkan pengalaman kuliah atau kerja dengan mata kuliah serta kurikulum kampus tujuan.",
        },
        keywords: [
          "university",
          "universitas",
          "curriculum",
          "kurikulum",
          "course",
          "mata kuliah",
          "master",
          "magister",
          "doctoral",
          "doktor",
          "faculty",
          "fakultas",
          "degree",
          "program",
          "prodi",
          "background",
          "latar belakang",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_measurable_impact",
        label: {
          en: "Specific leadership record & measurable impact",
          id: "Bukti kepemimpinan dan dampak yang terukur",
        },
        guidance: {
          en: "Include verifiable metrics, scale of beneficiaries, or concrete outputs from projects you led.",
          id: "Sertakan angka dampak terukur, jumlah penerima manfaat, atau keluaran proyek yang pernah dipimpin.",
        },
        keywords: [
          "led",
          "memimpin",
          "founded",
          "built",
          "membangun",
          "impact",
          "dampak",
          "beneficiaries",
          "penerima manfaat",
          "reduced",
          "menurunkan",
          "increased",
          "meningkatkan",
          "project",
          "proyek",
          "measurable",
          "terukur",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
    ],
    sampleDraft: {
      en: "Over the past three years working with municipal health clinics in West Java, I saw rural maternal screening delays caused by fragmented referral records across 14 sub-districts. While leading a four-person analytics team, we built an offline-first triage register used by 42 midwives, cutting manual reporting time from six days to under 18 hours.\n\nTo address this structural gap across Indonesia, I am applying for a Master of Public Policy focused on digital health governance and public-sector evaluation. My undergraduate degree in Information Systems and field experience give me technical fluency, yet designing sustainable national procurement standards requires formal policy training.\n\nUpon returning to Indonesia immediately after graduation, my short-term plan is to rejoin the provincial health transformation unit to scale interoperable referral audits across 8 regencies within two years. Within five years, I aim to advise the Ministry of Health on open rural clinic data standards so local districts can track maternal outcomes transparently.",
      id: "Selama tiga tahun terakhir mendampingi puskesmas di Jawa Barat, saya melihat keterlambatan rujukan kesehatan ibu akibat pencatatan pasien yang terpisah di 14 kecamatan. Saat memimpin tim analisis beranggotakan empat orang, kami membangun pencatatan triase luring yang dipakai 42 bidan sehingga waktu pelaporan turun dari enam hari menjadi kurang dari 18 jam.\n\nUntuk mengatasi kesenjangan tata kelola tersebut di tingkat nasional, saya mendaftar program Magister Kebijakan Publik dengan fokus tata kelola kesehatan digital dan evaluasi layanan publik. Latar belakang Sistem Informasi dan pengalaman lapangan memberi fondasi teknis, namun saya memerlukan penguatan perancangan kebijakan lintas daerah.\n\nSetelah lulus dan kembali ke Indonesia, rencana jangka pendek saya adalah memperkuat unit transformasi kesehatan provinsi untuk memperluas audit rujukan di 8 kabupaten dalam dua tahun. Dalam lima tahun, saya menargetkan kolaborasi bersama Kementerian Kesehatan menyusun standar data klinik desa yang terbuka dan terukur.",
    },
  },
  "lpdp-stem": {
    schemeName: "LPDP STEM Industri Strategis",
    title: {
      en: "STEM Strategic Industry Contribution & Proposal",
      id: "Esai Kontribusi Industri Strategis STEM LPDP",
    },
    minWords: 900,
    maxWords: 2000,
    criteria: [
      {
        id: "lpdp_stem_priority",
        label: {
          en: "Alignment with Indonesian strategic STEM industry priorities",
          id: "Kesesuaian dengan prioritas industri strategis STEM Indonesia",
        },
        guidance: {
          en: "Tie your specialization explicitly to priority sectors such as clean energy, semiconductors, biotech, AI systems, maritime, or advanced manufacturing.",
          id: "Kaitkan bidangmu dengan sektor prioritas seperti energi bersih, semikonduktor, bioteknologi, kecerdasan artifisial, maritim, atau manufaktur lanjut.",
        },
        keywords: [
          "stem",
          "industry",
          "industri",
          "strategic",
          "strategis",
          "energy",
          "energi",
          "semiconductor",
          "biotech",
          "manufacturing",
          "manufaktur",
          "infrastructure",
          "infrastruktur",
          "indonesia",
          "technology",
          "teknologi",
          "battery",
          "grid",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_stem_depth",
        label: {
          en: "Technical depth, research, or engineering track record",
          id: "Kedalaman teknis, riset, atau rekam jejak rekayasa",
        },
        guidance: {
          en: "Highlight engineering designs, lab experiments, prototypes, publications, or production metrics you delivered.",
          id: "Tunjukkan purwarupa, eksperimen laboratorium, publikasi, atau metrik teknis sistem yang pernah dibangun.",
        },
        keywords: [
          "prototype",
          "purwarupa",
          "model",
          "algorithm",
          "algoritma",
          "experiment",
          "eksperimen",
          "lab",
          "laboratorium",
          "system",
          "sistem",
          "thesis",
          "skripsi",
          "publication",
          "publikasi",
          "engineering",
          "rekayasa",
          "data",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "lpdp_stem_transfer",
        label: {
          en: "Concrete Indonesia technology transfer & return plan",
          id: "Rencana alih teknologi dan kembali ke Indonesia",
        },
        guidance: {
          en: "Explain how your graduate training translates into domestic R&D capacity, local industry adoption, or public infrastructure.",
          id: "Jelaskan bagaimana ilmu pascasarjana diterapkan ke R&D dalam negeri, adopsi industri lokal, atau infrastruktur nasional.",
        },
        keywords: [
          "return",
          "kembali",
          "transfer",
          "domestic",
          "dalam negeri",
          "deploy",
          "implement",
          "implementasi",
          "brin",
          "bumn",
          "local",
          "lokal",
          "roadmap",
          "scale",
          "skala",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_stem_lab_fit",
        label: {
          en: "Target university lab, curriculum & equipment fit",
          id: "Kesesuaian lab, kurikulum, dan fasilitas kampus tujuan",
        },
        guidance: {
          en: "Name specific labs, research groups, or core engineering modules that justify studying at your target university.",
          id: "Sebutkan kelompok riset, laboratorium, atau mata kuliah inti spesifik di universitas tujuan.",
        },
        keywords: [
          "university",
          "universitas",
          "laboratory",
          "lab",
          "professor",
          "research group",
          "kelompok riset",
          "curriculum",
          "kurikulum",
          "module",
          "mata kuliah",
          "facility",
          "fasilitas",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "Indonesia's grid transition depends on reliable battery thermal management for tropical climates where ambient temperatures exceed 34 degrees Celsius. During my final-year engineering thesis and two years as a power electronics engineer in Surabaya, I built a modular BMS testbench across 18 lithium-iron-phosphate packs and cut thermal drift by 22 points under peak load.\n\nTo move from component testing to grid-scale storage architecture, I am applying for the MSc in Sustainable Energy Technology at TU Delft, specifically the DC Systems and Energy Conversion research group. Courses in Power System Dynamics and Grid Storage Integration directly address the modeling gaps I encountered in local utility pilots.\n\nAfter graduating and returning to Indonesia, I plan to join domestic battery pack R&D teams and collaborate with BRIN and regional utilities to establish open tropical-climate testing benchmarks for 2028 to 2031.",
      id: "Transisi jaringan listrik Indonesia sangat bergantung pada manajemen termal baterai yang andal di iklim tropis bersuhu di atas 34 derajat Celsius. Pada skripsi teknik elektro dan dua tahun sebagai insinyur elektronika daya di Surabaya, saya merancang bangku uji BMS modular pada 18 modul baterai LFP yang menekan deviasi panas saat beban puncak.\n\nUntuk melangkah dari pengujian komponen ke arsitektur penyimpanan energi skala jaringan, saya melamar MSc Sustainable Energy Technology di TU Delft, khususnya kelompok riset DC Systems and Energy Conversion. Mata kuliah Power System Dynamics dan Grid Storage Integration menjawab langsung kebutuhan pemodelan di lapangan.\n\nSetelah lulus dan kembali ke Indonesia, saya berencana bergabung dengan tim R&D baterai domestik serta bermitra dengan BRIN dan utilitas daerah untuk membangun standar uji iklim tropis pada periode 2028 hingga 2031.",
    },
  },
  "chevening": {
    schemeName: "Chevening Scholarships",
    title: {
      en: "Chevening Four Essays (Leadership, Networking, UK Study, Career)",
      id: "Empat Esai Chevening (Kepemimpinan, Jejaring, Studi UK, Karier)",
    },
    minWords: 400,
    maxWords: 2000,
    criteria: [
      {
        id: "chevening_leadership",
        label: {
          en: "Leadership & influence examples with concrete outcomes (STAR)",
          id: "Bukti kepemimpinan dan pengaruh dengan hasil terukur (STAR)",
        },
        guidance: {
          en: "Use concrete situations where you influenced stakeholders, overcame resistance, and achieved measurable outcomes.",
          id: "Tampilkan situasi konkret saat kamu memimpin perubahan, meyakinkan pemangku kepentingan, dan menghasilkan dampak terukur.",
        },
        keywords: [
          "leadership",
          "kepemimpinan",
          "led",
          "memimpin",
          "influence",
          "pengaruh",
          "initiative",
          "inisiatif",
          "team",
          "tim",
          "stakeholder",
          "outcome",
          "hasil",
          "result",
          "change",
          "perubahan",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "chevening_networking",
        label: {
          en: "Relationship building & Chevening alumni network plan",
          id: "Kemampuan membangun jejaring dan rencana kontribusi alumni Chevening",
        },
        guidance: {
          en: "Show how you build professional alliances and how you will both contribute to and draw from the Chevening network.",
          id: "Jelaskan cara kamu membangun jejaring profesional serta kontribusi timbal balik dalam komunitas Chevening.",
        },
        keywords: [
          "network",
          "networking",
          "jejaring",
          "relationship",
          "hubungan",
          "alumni",
          "partner",
          "mitra",
          "collaborat",
          "kolaborasi",
          "coalition",
          "community",
          "komunitas",
          "chevening",
        ],
        minMatches: 2,
      },
      {
        id: "chevening_uk_study",
        label: {
          en: "Specific rationale for Studying in the UK & chosen courses",
          id: "Alasan spesifik studi di Inggris dan pilihan program studi",
        },
        guidance: {
          en: "Compare your chosen UK master's courses explicitly by modules, faculty, or UK industry strengths rather than generic prestige.",
          id: "Jelaskan pilihan program S2 di Inggris secara spesifik melalui modul kuliah atau keunggulan ekosistem UK.",
        },
        keywords: [
          "uk",
          "united kingdom",
          "inggris",
          "britain",
          "london",
          "course",
          "module",
          "modul",
          "university",
          "universitas",
          "master",
          "msc",
          "ma",
          "choice",
          "pilihan",
        ],
        minMatches: 2,
      },
      {
        id: "chevening_career_plan",
        label: {
          en: "Clear post-study career plan & 2,800h work-experience bridge",
          id: "Rencana karier pascastudi dan kesinambungan pengalaman kerja 2.800 jam",
        },
        guidance: {
          en: "Connect your 2+ years of work experience to immediate post-return roles and long-term UK-Indonesia impact.",
          id: "Hubungkan pengalaman kerja minimal 2 tahun dengan peran pascakembali dan dampak jangka panjang Indonesia-Inggris.",
        },
        keywords: [
          "career",
          "karier",
          "short-term",
          "long-term",
          "jangka pendek",
          "jangka panjang",
          "return",
          "kembali",
          "indonesia",
          "work",
          "kerja",
          "years",
          "tahun",
          "goal",
          "target",
          "sector",
          "sektor",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "Leadership: As project lead for a clean-water cooperative in East Nusa Tenggara over the past three years (over 3,200 hours of full-time community engineering work), I coordinated village councils, local contractors, and two provincial agencies to rehabilitate gravity-fed pipelines serving 1,400 residents. When procurement stalled, I convened a joint verification forum that unlocked matching village funds within five weeks.\n\nNetworking: Building durable coalitions between engineers and local government taught me to align incentives early. Through the Chevening Indonesia alumni network and UK water-governance seminars, I intend to connect regional Indonesian PDAM utilities with UK circular-water researchers.\n\nStudying in the UK: I have shortlisted three UK MSc programmes in Water Management and Environmental Policy, led by Cranfield University's Water Governance module and University of Leeds's Climate Infrastructure track, because the UK combines regulatory benchmarking with applied utility case studies.\n\nCareer Plan: Immediately upon returning to Indonesia, I will rejoin the national rural infrastructure advisory desk to standardize non-revenue water audits across 12 eastern districts, and within five years establish a regional water-resilience consortium.",
      id: "Kepemimpinan: Sebagai pemimpin proyek koperasi air bersih di Nusa Tenggara Timur selama tiga tahun terakhir (lebih dari 3.200 jam kerja penuh waktu), saya mengoordinasikan pemerintah desa, kontraktor lokal, dan dua dinas provinsi untuk merehabilitasi jaringan pipa bagi 1.400 warga. Saat pengadaan tertunda, saya memfasilitasi forum verifikasi bersama yang membuka pendanaan desa dalam lima minggu.\n\nJejaring: Membangun kolaborasi antara insinyur dan pemerintah daerah melatih saya menyelaraskan kepentingan sejak awal. Melalui jaringan alumni Chevening Indonesia, saya ingin menghubungkan PDAM daerah dengan peneliti tata kelola air di Inggris.\n\nStudi di Inggris: Saya memilih tiga program S2 di Inggris pada bidang Water Management dan Environmental Policy, termasuk modul Water Governance di Cranfield University dan jalur Climate Infrastructure di University of Leeds.\n\nRencana Karier: Segera setelah kembali ke Indonesia, saya akan memperkuat tim penasihat infrastruktur pedesaan untuk menstandarkan audit kehilangan air di 12 kabupaten, lalu dalam lima tahun membangun konsorsium ketahanan air kawasan timur.",
    },
  },
  "mext-research": {
    schemeName: "MEXT Research Students (Embassy Recommendation)",
    title: {
      en: "Field of Study and Research Program Plan",
      id: "Rencana Bidang Studi dan Proposal Riset MEXT",
    },
    minWords: 800,
    maxWords: 1500,
    criteria: [
      {
        id: "mext_problem_hypothesis",
        label: {
          en: "Clear research problem, question & hypothesis",
          id: "Rumusan masalah riset, pertanyaan, dan hipotesis yang jelas",
        },
        guidance: {
          en: "State a focused scientific or policy research gap and the specific hypothesis your master's or doctoral study will test.",
          id: "Rumuskan kesenjangan penelitian secara spesifik beserta hipotesis yang akan diuji selama studi.",
        },
        keywords: [
          "research",
          "riset",
          "penelitian",
          "problem",
          "masalah",
          "hypothesis",
          "hipotesis",
          "question",
          "pertanyaan",
          "objective",
          "tujuan",
          "gap",
          "novel",
          "investigate",
          "mengkaji",
        ],
        minMatches: 2,
      },
      {
        id: "mext_methodology_timeline",
        label: {
          en: "Methodology & feasible 2-year research schedule",
          id: "Metodologi dan jadwal riset 2 tahun yang realistis",
        },
        guidance: {
          en: "Detail data sources, experimental or analytical methods, and a semester-by-semester 2-year (or 3-year PhD) timeline.",
          id: "Uraikan sumber data, metode eksperimen atau analisis, serta jadwal riset per semester yang masuk akal.",
        },
        keywords: [
          "method",
          "methodology",
          "metodologi",
          "metode",
          "dataset",
          "data",
          "experiment",
          "eksperimen",
          "simulation",
          "simulasi",
          "semester",
          "year 1",
          "year 2",
          "tahun pertama",
          "tahun kedua",
          "timeline",
          "schedule",
          "jadwal",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "mext_japan_lab_fit",
        label: {
          en: "Alignment with Japanese host university, lab & supervisor",
          id: "Kesesuaian dengan kampus, laboratorium, dan profesor di Jepang",
        },
        guidance: {
          en: "Explain why Japan is essential for this research and align with a specific Japanese university laboratory or academic group.",
          id: "Jelaskan mengapa Jepang penting bagi risetmu dan kaitkan dengan laboratorium atau profesor spesifik di Jepang.",
        },
        keywords: [
          "japan",
          "japanese",
          "jepang",
          "tokyo",
          "kyoto",
          "osaka",
          "tohoku",
          "nagoya",
          "kyushu",
          "hokkaido",
          "laboratory",
          "lab",
          "laboratorium",
          "professor",
          "supervisor",
          "pembimbing",
          "mext",
        ],
        minMatches: 2,
      },
      {
        id: "mext_prior_prep",
        label: {
          en: "Continuity with prior degree field & academic preparation",
          id: "Kesinambungan bidang gelar sebelumnya dan kesiapan akademik",
        },
        guidance: {
          en: "MEXT requires field-of-study continuity: explicitly link your undergraduate thesis, coursework, or prior publications.",
          id: "MEXT mensyaratkan kesinambungan bidang studi: hubungkan skripsi, mata kuliah, atau riset sebelumnya secara jelas.",
        },
        keywords: [
          "undergraduate",
          "bachelor",
          "sarjana",
          "thesis",
          "skripsi",
          "prior",
          "previous",
          "sebelumnya",
          "coursework",
          "mata kuliah",
          "prepared",
          "background",
          "latar belakang",
          "continuity",
          "paper",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "1. Past and Present Field of Study\nDuring my undergraduate degree in Civil Engineering in Bandung, my final thesis analyzed seismic retrofitting of unreinforced masonry school buildings using finite-element simulation across 24 historical ground-motion records from Java. This technical preparation confirmed my commitment to structural earthquake resilience.\n\n2. Research Problem and Hypothesis\nExisting Indonesian retrofit manuals rarely model soil-structure interaction on soft alluvial basins. My research hypothesis is that low-cost base-isolation pads combined with fiber-reinforced mortar can reduce inter-story drift under near-fault earthquakes while staying affordable for regional public schools.\n\n3. Research Methodology and 2-Year Schedule\nIn Year 1 (Semesters 1 and 2), I will conduct literature synthesis, calibrate nonlinear OpenSees numerical models, and run shake-table coupon experiments. In Year 2 (Semesters 3 and 4), I will validate full-scale frame behavior against Japanese benchmark datasets, publish one peer-reviewed paper, and complete my master's thesis.\n\n4. Why Japan and Host Laboratory Fit\nJapan leads global seismic engineering standards and full-scale shake-table experimentation. Conducting this work within the Structural Dynamics Laboratory at Tokyo Institute of Technology or Kyoto University's Disaster Prevention Research Institute provides direct mentorship and testing facilities unavailable domestically, which I will translate back to Indonesian school-safety guidelines.",
      id: "1. Bidang Studi Sebelumnya\nSelama studi S1 Teknik Sipil di Bandung, skripsi saya menganalisis perkuatan seismik gedung sekolah pasangan bata menggunakan simulasi elemen hingga terhadap 24 rekaman gempa Pulau Jawa. Persiapan akademik ini menjadi dasar kesinambungan riset saya di bidang ketahanan gempa.\n\n2. Masalah Riset dan Hipotesis\nPedoman perkuatan bangunan sekolah di Indonesia belum banyak memodelkan interaksi tanah-struktur pada cekungan aluvial lunak. Hipotesis riset saya adalah kombinasi bantalan isolasi dasar berbiaya rendah dan mortar berserat mampu menekan simpangan antar-lantai pada gempa dekat sesar.\n\n3. Metodologi dan Jadwal 2 Tahun\nPada Tahun Pertama (Semester 1 dan 2), saya akan menyusun tinjauan pustaka, mengkalibrasi model numerik nonlinier OpenSees, serta menjalankan uji material skala laboratorium. Pada Tahun Kedua (Semester 3 dan 4), saya akan memvalidasi respons struktur penuh terhadap data rujukan Jepang dan menyelesaikan tesis magister.\n\n4. Kesesuaian Jepang dan Laboratorium Tujuan\nJepang merupakan rujukan utama rekayasa gempa dan fasilitas meja getar skala penuh. Melaksanakan riset ini di laboratorium dinamika struktur di Tokyo atau Disaster Prevention Research Institute di Kyoto University memberikan bimbingan profesor yang tepat untuk diterjemahkan ke standar keselamatan sekolah Indonesia.",
    },
  },
  "fulbright-masters": {
    schemeName: "Fulbright Master's Degree Scholarship (AMINEF)",
    title: {
      en: "Fulbright Study Objective & Personal Statement",
      id: "Study Objective & Personal Statement Fulbright (AMINEF)",
    },
    minWords: 700,
    maxWords: 1200,
    criteria: [
      {
        id: "fulbright_objective",
        label: {
          en: "Focused academic study objective (distinct from biography)",
          id: "Tujuan studi akademik yang tajam dan terfokus",
        },
        guidance: {
          en: "Clearly state what specialization, research questions, and analytical tools you want to pursue in graduate school.",
          id: "Nyatakan spesialisasi, pertanyaan akademik, dan keahlian analitis yang ingin didalami secara konkret.",
        },
        keywords: [
          "study objective",
          "objective",
          "tujuan studi",
          "specialization",
          "spesialisasi",
          "focus",
          "fokus",
          "graduate",
          "master",
          "magister",
          "research",
          "riset",
          "field",
          "bidang",
        ],
        minMatches: 2,
      },
      {
        id: "fulbright_us_fit",
        label: {
          en: "Why US graduate training is essential for this field",
          id: "Alasan kuat mengapa studi pascasarjana di Amerika Serikat diperlukan",
        },
        guidance: {
          en: "Explain why US interdisciplinary graduate training, labs, or policy ecosystems fit your objectives better than alternatives.",
          id: "Jelaskan keunggulan kurikulum interdisipliner, laboratorium, atau ekosistem akademik AS bagi rencana studimu.",
        },
        keywords: [
          "united states",
          "u.s.",
          "us ",
          "amerika",
          "american",
          "interdisciplinary",
          "interdisipliner",
          "fulbright",
          "aminef",
          "university",
          "universitas",
          "seminar",
          "faculty",
        ],
        minMatches: 2,
      },
      {
        id: "fulbright_readiness",
        label: {
          en: "Academic preparation, coursework & leadership readiness",
          id: "Kesiapan akademik, rekam jejak, dan kepemimpinan",
        },
        guidance: {
          en: "Evidence your readiness through undergraduate coursework, research projects, or professional leadership.",
          id: "Buktikan kesiapan studi melalui mata kuliah inti, proyek riset, atau kepemimpinan profesional yang konkret.",
        },
        keywords: [
          "undergraduate",
          "gpa",
          "ipk",
          "coursework",
          "thesis",
          "skripsi",
          "experience",
          "pengalaman",
          "project",
          "proyek",
          "led",
          "memimpin",
          "work",
          "kerja",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "fulbright_exchange_impact",
        label: {
          en: "Mutual cultural exchange & Indonesia post-study impact",
          id: "Pertukaran budaya timbal balik dan dampak pascastudi bagi Indonesia",
        },
        guidance: {
          en: "Fulbright emphasizes mutual understanding: show what Indonesian perspective you bring to US campuses and how you will contribute back home.",
          id: "Fulbright menekankan saling pengertian lintas budaya: jelaskan perspektif Indonesia yang kamu bawa ke kampus AS dan kontribusimu saat pulang.",
        },
        keywords: [
          "exchange",
          "pertukaran",
          "cultural",
          "budaya",
          "mutual",
          "community",
          "komunitas",
          "indonesia",
          "return",
          "kembali",
          "impact",
          "dampak",
          "bridge",
          "jembatan",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "My study objective is to pursue a Master of Public Administration in the United States specializing in municipal climate finance and coastal adaptation. After four years working with coastal planners in Semarang, I led flood-budget modeling across six sub-districts affecting 38,000 residents and saw how local governments lack standardized cost-benefit frameworks.\n\nUS graduate programmes offer an interdisciplinary blend of environmental economics, municipal bond analysis, and applied policy clinics that fits this gap. My undergraduate coursework in Economics and field audits prepare me for quantitative policy econometrics.\n\nBeyond classroom training, I look forward to mutual cultural exchange on campus by sharing Indonesian coastal community governance practices with US peers. Upon returning to Indonesia, I will work with municipal planning boards to build transparent adaptation investment pipelines.",
      id: "Tujuan studi saya adalah menempuh Master of Public Administration di Amerika Serikat dengan spesialisasi pembiayaan iklim perkotaan dan adaptasi pesisir. Selama empat tahun bekerja bersama perencana pesisir di Semarang, saya memimpin pemodelan anggaran banjir di enam kecamatan bagi 38.000 warga.\n\nProgram pascasarjana di Amerika Serikat menawarkan pendekatan interdisipliner antara ekonomi lingkungan, pembiayaan daerah, dan klinik kebijakan terapan yang sangat relevan. Latar belakang studi Ekonomi dan audit lapangan menyiapkan saya untuk metode kuantitatif lanjutan.\n\nSelain akademik, saya ingin membangun pertukaran budaya timbal balik dengan membagikan praktik tata kelola pesisir Indonesia kepada komunitas kampus AS, lalu kembali ke Indonesia untuk memperkuat perencanaan adaptasi pemerintah daerah.",
    },
  },
  "fulbright-phd": {
    schemeName: "Fulbright Doctoral Degree (PhD) Scholarship",
    title: {
      en: "Fulbright PhD Research Objective & Personal Statement",
      id: "Proposal Riset & Personal Statement Fulbright PhD",
    },
    minWords: 800,
    maxWords: 1500,
    criteria: [
      {
        id: "fulbright_phd_contribution",
        label: {
          en: "Original doctoral research question & scholarly gap",
          id: "Pertanyaan riset doktoral orisinal dan kesenjangan ilmiah",
        },
        guidance: {
          en: "Define an original dissertation-level research question that advances scholarship rather than a broad topic.",
          id: "Rumuskan pertanyaan disertasi yang orisinal dan menjawab celah literatur ilmiah secara tajam.",
        },
        keywords: [
          "doctoral",
          "phd",
          "dissertation",
          "disertasi",
          "research question",
          "pertanyaan riset",
          "literature",
          "literatur",
          "gap",
          "original",
          "orisinal",
          "theory",
          "teori",
        ],
        minMatches: 2,
      },
      {
        id: "fulbright_phd_track",
        label: {
          en: "Master's research record, publications & teaching readiness",
          id: "Rekam jejak riset S2, publikasi, dan kesiapan mengajar",
        },
        guidance: {
          en: "Highlight your master's thesis, peer-reviewed papers, university lecturing, or independent research grants.",
          id: "Sertakan bukti tesis S2, publikasi jurnal, pengalaman mengajar, atau hibah riset yang pernah dikelola.",
        },
        keywords: [
          "master",
          "thesis",
          "tesis",
          "publication",
          "publikasi",
          "journal",
          "jurnal",
          "lecturer",
          "dosen",
          "teaching",
          "mengajar",
          "method",
          "metode",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "fulbright_phd_us_ecosystem",
        label: {
          en: "Why US doctoral training & faculty mentorship fit",
          id: "Kesesuaian pelatihan doktoral AS dan bimbingan fakultas",
        },
        guidance: {
          en: "Explain why US doctoral coursework, lab infrastructure, or faculty groups are uniquely suited to your dissertation.",
          id: "Jelaskan mengapa ekosistem doktoral AS dan kelompok riset fakultas sangat tepat bagi disertasimu.",
        },
        keywords: [
          "united states",
          "u.s.",
          "amerika",
          "faculty",
          "fakultas",
          "advisor",
          "supervisor",
          "department",
          "departemen",
          "laboratory",
          "fulbright",
        ],
        minMatches: 2,
      },
      {
        id: "fulbright_phd_indonesia",
        label: {
          en: "Long-term Indonesian higher-education & cultural exchange impact",
          id: "Dampak jangka panjang bagi riset Indonesia dan pertukaran budaya",
        },
        guidance: {
          en: "Connect your PhD to strengthening Indonesian universities, national research networks, and US-Indonesia scholarly ties.",
          id: "Hubungkan studi PhD dengan penguatan perguruan tinggi Indonesia serta kolaborasi akademik Indonesia-AS.",
        },
        keywords: [
          "indonesia",
          "university",
          "universitas",
          "return",
          "kembali",
          "exchange",
          "pertukaran",
          "collaboration",
          "kolaborasi",
          "capacity",
          "kapasitas",
          "mentor",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "As a university lecturer in marine biology in Makassar, my doctoral research objective investigates coral thermal tolerance across Wallacea's upwelling zones. My master's thesis and two peer-reviewed papers documented bleaching recovery across 16 reef transects, yet genomic drivers of local adaptation remain understudied in Southeast Asian literature.\n\nPursuing a PhD in the United States offers rigorous two-year doctoral coursework in ecological genomics alongside sequencing facilities and mentorship in interdisciplinary marine labs. I plan to bring Indonesian reef field knowledge into campus seminars as part of Fulbright's mutual cultural exchange.\n\nUpon returning to my home university in Indonesia, I will establish a coastal genomics teaching lab and sustain joint US-Indonesia reef monitoring fellowships for undergraduate researchers.",
      id: "Sebagai dosen biologi kelautan di Makassar, tujuan riset doktoral saya mengkaji toleransi termal terumbu karang di zona upwelling Wallacea. Tesis S2 dan dua publikasi jurnal saya mendokumentasikan pemulihan karang pada 16 transek, namun faktor genomik adaptasi lokal masih jarang dikaji.\n\nMenempuh PhD di Amerika Serikat memberikan pelatihan kuliah doktoral genomika ekologi dan bimbingan fakultas riset kelautan yang mendalam. Saya juga ingin membawa perspektif ekosistem maritim Indonesia dalam pertukaran budaya kampus, lalu kembali ke Indonesia untuk membangun laboratorium riset karang bersama mahasiswa S1.",
    },
  },
  "daad-epos": {
    schemeName: "DAAD EPOS (Development-Related Postgraduate Courses)",
    title: {
      en: "DAAD EPOS Letter of Motivation",
      id: "Surat Motivasi DAAD EPOS",
    },
    minWords: 600,
    maxWords: 1100,
    criteria: [
      {
        id: "daad_dev_relevance",
        label: {
          en: "Clear development-policy relevance to Indonesia",
          id: "Relevansi nyata terhadap pembangunan Indonesia",
        },
        guidance: {
          en: "EPOS funds development-related leaders: ground your motivation in a concrete socio-economic or sustainability need in Indonesia.",
          id: "EPOS berfokus pada pembangunan: kaitkan motivasimu dengan isu sosial-ekonomi atau keberlanjutan yang nyata di Indonesia.",
        },
        keywords: [
          "development",
          "pembangunan",
          "sustainable",
          "berkelanjutan",
          "policy",
          "kebijakan",
          "indonesia",
          "public",
          "publik",
          "rural",
          "urban",
          "climate",
          "iklim",
          "governance",
        ],
        minMatches: 2,
      },
      {
        id: "daad_work_experience",
        label: {
          en: "Explicit link to at least 24 months of professional experience",
          id: "Kaitan langsung dengan minimal 24 bulan pengalaman kerja profesional",
        },
        guidance: {
          en: "Reference your 2+ years of post-graduation work experience, employer context, and concrete responsibilities.",
          id: "Hubungkan langsung pengalaman kerja minimal 2 tahun pasca-S1 beserta peran dan hasil pekerjaanmu.",
        },
        keywords: [
          "years",
          "tahun",
          "months",
          "bulan",
          "experience",
          "pengalaman",
          "work",
          "kerja",
          "professional",
          "profesional",
          "organization",
          "instansi",
          "role",
          "peran",
          "employer",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "daad_course_fit",
        label: {
          en: "Specific academic fit to chosen EPOS German programme",
          id: "Kesesuaian akademik dengan program EPOS Jerman yang dipilih",
        },
        guidance: {
          en: "Name the exact EPOS degree course, modules, and why German applied research training matches your work.",
          id: "Sebutkan program EPOS spesifik, modul inti, dan mengapa pendekatan riset terapan Jerman sesuai kebutuhanmu.",
        },
        keywords: [
          "daad",
          "epos",
          "germany",
          "german",
          "jerman",
          "course",
          "program",
          "module",
          "modul",
          "university",
          "universitas",
          "curriculum",
          "kurikulum",
        ],
        minMatches: 2,
      },
      {
        id: "daad_reintegration",
        label: {
          en: "Practical post-graduation reintegration & institutional impact",
          id: "Rencana reintegrasi kerja dan dampak kelembagaan pascastudi",
        },
        guidance: {
          en: "Specify how you will reintegrate into your sector or home organization in Indonesia after completing the degree.",
          id: "Jelaskan rencana penerapan hasil studi di instansi atau sektor pembangunan Indonesia setelah lulus.",
        },
        keywords: [
          "return",
          "kembali",
          "reintegrat",
          "apply",
          "terapkan",
          "implement",
          "implementasi",
          "after",
          "setelah",
          "career",
          "karier",
          "impact",
          "dampak",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "For the past 30 months, I have worked as an urban transport planner at a municipal agency in Bandung, coordinating bus rapid transit corridor audits serving 65,000 daily commuters. While field surveys revealed clear last-mile bottlenecks, our team lacked formal training in multimodal demand modeling for rapidly growing Indonesian cities.\n\nThis development challenge motivates my application to the DAAD EPOS MSc in Infrastructure Planning in Germany. Modules in Sustainable Urban Mobility and Integrated Transport Systems align directly with my professional duties and Germany's applied engineering approach.\n\nFollowing graduation, I plan to return to Indonesia's regional transport planning network to implement standardized feeder-bus accessibility audits and train municipal analysts across West Java.",
      id: "Selama 30 bulan terakhir, saya bekerja sebagai perencana transportasi perkotaan di instansi pemerintah daerah di Bandung, mengoordinasikan audit koridor bus cepat bagi 65.000 komuter harian. Tantangan pembangunan mobilitas ini mendorong saya melamar program DAAD EPOS di Jerman pada bidang Infrastructure Planning.\n\nModul Sustainable Urban Mobility dan Integrated Transport Systems sangat sesuai dengan kebutuhan pekerjaan profesional saya serta keunggulan riset terapan di Jerman. Setelah lulus dan kembali ke Indonesia, saya akan menerapkan standar audit aksesibilitas angkutan pengumpan serta melatih analis perencanaan di Jawa Barat.",
    },
  },
  "australia-awards": {
    schemeName: "Australia Awards Scholarships Indonesia",
    title: {
      en: "Development Impact & Reintegration Plan",
      id: "Rencana Dampak Pembangunan & Reintegrasi Australia Awards",
    },
    minWords: 500,
    maxWords: 1200,
    criteria: [
      {
        id: "aas_priority_sector",
        label: {
          en: "Alignment with Indonesia-Australia priority development sectors",
          id: "Keselarasan dengan sektor prioritas pembangunan Indonesia-Australia",
        },
        guidance: {
          en: "Connect your study plan to shared priorities such as health security, inclusive economic recovery, governance, education, or climate resilience.",
          id: "Hubungkan studimu dengan sektor prioritas seperti ketahanan kesehatan, pemulihan ekonomi inklusif, tata kelola, pendidikan, atau ketahanan iklim.",
        },
        keywords: [
          "development",
          "pembangunan",
          "indonesia",
          "australia",
          "priority",
          "prioritas",
          "inclusive",
          "inklusif",
          "health",
          "kesehatan",
          "climate",
          "iklim",
          "education",
          "pendidikan",
          "economic",
          "ekonomi",
          "governance",
        ],
        minMatches: 2,
      },
      {
        id: "aas_reintegration",
        label: {
          en: "Concrete workplace & community reintegration plan",
          id: "Rencana reintegrasi kerja dan komunitas yang konkret",
        },
        guidance: {
          en: "Detail specific initiatives, timelines, and potential obstacles when applying your Australian degree back in Indonesia.",
          id: "Rinci inisiatif nyata, jadwal implementasi, serta antisipasi kendala saat kembali bekerja di Indonesia.",
        },
        keywords: [
          "reintegration",
          "reintegrasi",
          "return",
          "kembali",
          "workplace",
          "instansi",
          "implement",
          "implementasi",
          "community",
          "komunitas",
          "obstacle",
          "tantangan",
          "plan",
          "rencana",
        ],
        minMatches: 2,
      },
      {
        id: "aas_problem_solving",
        label: {
          en: "Evidence of practical problem-solving & leadership initiative",
          id: "Bukti pemecahan masalah nyata dan inisiatif kepemimpinan",
        },
        guidance: {
          en: "Give a real example where you solved a workplace or community constraint with measurable results.",
          id: "Sertakan contoh nyata saat kamu menyelesaikan masalah kerja atau komunitas dengan hasil yang terukur.",
        },
        keywords: [
          "solved",
          "mengatasi",
          "challenge",
          "tantangan",
          "led",
          "memimpin",
          "initiated",
          "menginisiasi",
          "result",
          "hasil",
          "improved",
          "meningkatkan",
          "team",
          "tim",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "aas_au_course",
        label: {
          en: "Realistic Australian university & course justification",
          id: "Alasan realistis pemilihan universitas dan program studi Australia",
        },
        guidance: {
          en: "Justify why your chosen Australian course and subjects provide skills not easily accessed locally.",
          id: "Jelaskan mengapa pilihan kampus dan mata kuliah di Australia memberi kompetensi spesifik yang kamu butuhkan.",
        },
        keywords: [
          "australia",
          "australian",
          "university",
          "universitas",
          "course",
          "program",
          "subject",
          "mata kuliah",
          "melbourne",
          "sydney",
          "canberra",
          "anu",
          "monash",
          "queensland",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "In Eastern Indonesia, smallholder cocoa cooperatives face post-harvest spoilage and limited access to inclusive agricultural finance. Over the past three years working with 18 farmer groups in South Sulawesi, I led a mobile quality-grading pilot that helped 240 farmers document fermentation standards and raise cooperative buyer contracts.\n\nTo strengthen Indonesia-Australia priority goals in inclusive economic recovery and climate-resilient agriculture, I propose a Master of Agricultural and Resource Economics at an Australian university such as the University of Queensland or ANU. Their applied value-chain and agribusiness policy units directly build the analytical skills I lack.\n\nMy reintegration plan upon returning to Indonesia is to partner with provincial agriculture offices and local cooperatives within 12 months to deploy a gender-inclusive harvest grading toolkit, anticipating data-literacy barriers through peer facilitator training.",
      id: "Di kawasan timur Indonesia, koperasi kakao rakyat menghadapi susut pascapanen dan keterbatasan pembiayaan inklusif. Selama tiga tahun mendampingi 18 kelompok tani di Sulawesi Selatan, saya memimpin uji coba pencatatan mutu panen bagi 240 petani sehingga memperkuat kontrak pembelian koperasi.\n\nUntuk mendukung prioritas pembangunan Indonesia-Australia pada pemulihan ekonomi inklusif dan pertanian tangguh iklim, saya memilih Master of Agricultural and Resource Economics di universitas Australia seperti University of Queensland atau ANU. Rencana reintegrasi saya setelah kembali ke Indonesia adalah mengimplementasikan panduan mutu panen inklusif bersama dinas pertanian daerah dalam 12 bulan pertama.",
    },
  },
  "lpdp-australia-awards": {
    schemeName: "LPDP-Australia Awards Scholarship",
    title: {
      en: "Joint LPDP-Australia Awards Contribution & Reintegration Plan",
      id: "Rencana Kontribusi & Reintegrasi LPDP-Australia Awards",
    },
    minWords: 600,
    maxWords: 1500,
    criteria: [
      {
        id: "lpdp_aas_dual_mission",
        label: {
          en: "Alignment with both Indonesia national priorities & Australia Awards sectors",
          id: "Keselarasan dengan prioritas nasional LPDP dan sektor Australia Awards",
        },
        guidance: {
          en: "Address both Indonesia's strategic development needs and the bilateral Indonesia-Australia partnership focus.",
          id: "Selaraskan studimu dengan prioritas pembangunan Indonesia sekaligus kemitraan bilateral Indonesia-Australia.",
        },
        keywords: [
          "indonesia",
          "australia",
          "lpdp",
          "priority",
          "prioritas",
          "development",
          "pembangunan",
          "bilateral",
          "national",
          "nasional",
          "inclusive",
          "inklusif",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_aas_return",
        label: {
          en: "Actionable return commitment & workplace reintegration timeline",
          id: "Komitmen kembali dan linimasa reintegrasi kerja yang terukur",
        },
        guidance: {
          en: "Outline immediate post-return milestones, partner institutions, and measurable outcomes in Indonesia.",
          id: "Uraikan langkah konkret pascakembali, mitra instansi, dan target keluaran di Indonesia.",
        },
        keywords: [
          "return",
          "kembali",
          "reintegration",
          "reintegrasi",
          "contribution",
          "kontribusi",
          "roadmap",
          "milestone",
          "implement",
          "implementasi",
          "workplace",
        ],
        minMatches: 2,
      },
      {
        id: "lpdp_aas_evidence",
        label: {
          en: "Demonstrated leadership & verifiable professional impact",
          id: "Bukti kepemimpinan dan dampak kerja yang terverifikasi",
        },
        guidance: {
          en: "Support your claims with concrete project numbers, leadership decisions, and stakeholder outcomes.",
          id: "Dukung klaim kontribusimu dengan angka proyek nyata, keputusan kepemimpinan, dan hasil pemangku kepentingan.",
        },
        keywords: [
          "led",
          "memimpin",
          "impact",
          "dampak",
          "project",
          "proyek",
          "team",
          "tim",
          "outcome",
          "hasil",
          "reduced",
          "improved",
          "meningkatkan",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "lpdp_aas_course",
        label: {
          en: "Clear Australian university & degree fit",
          id: "Kesesuaian universitas dan program studi di Australia",
        },
        guidance: {
          en: "Connect specific Australian university coursework or research centres to your technical or policy gaps.",
          id: "Hubungkan mata kuliah atau pusat riset universitas Australia dengan kompetensi yang ingin kamu bangun.",
        },
        keywords: [
          "australia",
          "university",
          "universitas",
          "melbourne",
          "sydney",
          "monash",
          "anu",
          "course",
          "curriculum",
          "kurikulum",
          "master",
          "doctoral",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "Working in regional public-health supply chains across East Java for four years, I led cold-chain audit digitisation across 32 district warehouses, reducing vaccine stockout alerts over two consecutive quarters. To advance both LPDP national health priorities and the Indonesia-Australia health security partnership, I am applying for the Master of Public Health at the University of Melbourne.\n\nCoursework in Health Systems Economics and Epidemiology directly fills my analytical gaps. Upon returning to Indonesia, my 24-month reintegration roadmap targets joint provincial inventory standards and peer training for district logistics officers.",
      id: "Selama empat tahun mengelola rantai pasok kesehatan di Jawa Timur, saya memimpin digitalisasi audit rantai dingin pada 32 gudang kabupaten. Untuk mendukung prioritas kesehatan nasional LPDP serta kemitraan Indonesia-Australia, saya melamar Master of Public Health di University of Melbourne.\n\nMata kuliah Health Systems Economics dan Epidemiology melengkapi kompetensi analisis saya. Rencana reintegrasi pascakembali ke Indonesia selama 24 bulan difokuskan pada standardisasi inventaris provinsi dan pelatihan petugas logistik daerah.",
    },
  },
  "manaaki-nz": {
    schemeName: "Manaaki New Zealand Scholarships",
    title: {
      en: "Manaaki NZ Development Relevance & Study Plan",
      id: "Esai Relevansi Pembangunan & Rencana Studi Manaaki NZ",
    },
    minWords: 500,
    maxWords: 1100,
    criteria: [
      {
        id: "manaaki_sector",
        label: {
          en: "Alignment with New Zealand-Indonesia priority development sectors",
          id: "Kesesuaian dengan sektor prioritas pembangunan Selandia Baru-Indonesia",
        },
        guidance: {
          en: "Tie your study goals to priority areas such as climate resilience, renewable/geothermal energy, food security, disaster risk, or good governance.",
          id: "Kaitkan rencana studimu dengan sektor prioritas seperti ketahanan iklim, energi terbarukan/panas bumi, ketahanan pangan, kebencanaan, atau tata kelola.",
        },
        keywords: [
          "climate",
          "iklim",
          "renewable",
          "geothermal",
          "panas bumi",
          "disaster",
          "bencana",
          "agriculture",
          "pertanian",
          "governance",
          "development",
          "pembangunan",
          "indonesia",
        ],
        minMatches: 2,
      },
      {
        id: "manaaki_nz_fit",
        label: {
          en: "Clear rationale for studying in New Zealand",
          id: "Alasan spesifik memilih universitas di Selandia Baru",
        },
        guidance: {
          en: "Explain why New Zealand universities and field expertise (e.g., Auckland, Victoria, Canterbury, Lincoln, Otago) match your specialization.",
          id: "Jelaskan keunggulan kampus dan keahlian riset Selandia Baru yang sesuai bidang studimu.",
        },
        keywords: [
          "new zealand",
          "selandia baru",
          "auckland",
          "wellington",
          "canterbury",
          "otago",
          "lincoln",
          "waikato",
          "massey",
          "manaaki",
          "university",
          "universitas",
        ],
        minMatches: 2,
      },
      {
        id: "manaaki_skills_track",
        label: {
          en: "Relevant work/academic track record & practical readiness",
          id: "Rekam jejak kerja/akademik dan kesiapan praktis",
        },
        guidance: {
          en: "Show concrete hands-on projects, measurements, or leadership responsibilities that prepare you for graduate study.",
          id: "Tampilkan proyek lapangan, capaian terukur, atau peran kerja yang mendasari kesiapan studimu.",
        },
        keywords: [
          "experience",
          "pengalaman",
          "project",
          "proyek",
          "led",
          "memimpin",
          "work",
          "kerja",
          "community",
          "komunitas",
          "result",
          "hasil",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "manaaki_return_impact",
        label: {
          en: "Post-study return commitment & community benefit in Indonesia",
          id: "Komitmen kembali dan manfaat nyata bagi masyarakat Indonesia",
        },
        guidance: {
          en: "Manaaki requires returning home to contribute: describe who benefits and how you will apply your training.",
          id: "Manaaki mensyaratkan kontribusi pascakembali: jelaskan siapa penerima manfaat dan langkah penerapanmu di Indonesia.",
        },
        keywords: [
          "return",
          "kembali",
          "contribute",
          "kontribusi",
          "benefit",
          "manfaat",
          "indonesia",
          "implement",
          "implementasi",
          "after",
          "setelah",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "For three years as a geothermal reservoir analyst in West Sumatra, I monitored steam-field pressure logs across 11 production wells and coordinated community environmental briefings with local villages. To deepen Indonesia's clean energy transition, I am applying for the Master of Energy at the University of Auckland under the Manaaki New Zealand Scholarship.\n\nNew Zealand's world-recognized geothermal engineering expertise and applied field courses match my technical gaps in reservoir sustainability modeling. Upon returning to Indonesia, I will apply these methods to lower reinjection losses at regional geothermal fields and mentor junior Indonesian field engineers.",
      id: "Selama tiga tahun sebagai analis reservoir panas bumi di Sumatera Barat, saya memantau data tekanan 11 sumur produksi dan mendampingi dialog lingkungan bersama warga desa sekitar. Saya melamar Master of Energy di University of Auckland melalui Manaaki New Zealand Scholarship untuk mendukung transisi energi terbarukan Indonesia.\n\nKeunggulan teknik panas bumi Selandia Baru menjawab langsung kebutuhan pemodelan keberlanjutan reservoir. Setelah kembali ke Indonesia, saya akan menerapkan metode tersebut pada lapangan panas bumi daerah serta melatih insinyur muda lokal.",
    },
  },
  "stipendium-hungaricum": {
    schemeName: "Stipendium Hungaricum",
    title: {
      en: "Stipendium Hungaricum Motivation Letter",
      id: "Surat Motivasi Stipendium Hungaricum",
    },
    minWords: 500,
    maxWords: 1000,
    criteria: [
      {
        id: "sh_academic_motivation",
        label: {
          en: "Clear academic motivation & programme selection rationale",
          id: "Motivasi akademik dan alasan pemilihan program studi yang jelas",
        },
        guidance: {
          en: "State clearly why you chose your specific degree and Hungarian host universities.",
          id: "Jelaskan secara spesifik alasan memilih jurusan serta universitas tujuan di Hungaria.",
        },
        keywords: [
          "hungary",
          "hungarian",
          "hungaria",
          "budapest",
          "debrecen",
          "szeged",
          "pecs",
          "bme",
          "elte",
          "stipendium",
          "programme",
          "program",
          "curriculum",
          "kurikulum",
        ],
        minMatches: 2,
      },
      {
        id: "sh_background",
        label: {
          en: "Academic readiness, achievements & foundation",
          id: "Kesiapan akademik, prestasi, dan landasan studi",
        },
        guidance: {
          en: "Connect your prior grades, coursework, thesis, or competitions to the chosen degree's prerequisites.",
          id: "Hubungkan nilai, mata kuliah, tugas akhir, atau prestasi sebelumnya dengan prasyarat prodi tujuan.",
        },
        keywords: [
          "academic",
          "akademik",
          "gpa",
          "ipk",
          "coursework",
          "project",
          "proyek",
          "award",
          "prestasi",
          "thesis",
          "skripsi",
          "background",
          "latar belakang",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "sh_cultural_adaptability",
        label: {
          en: "Readiness for Central European academic life & international collaboration",
          id: "Kesiapan adaptasi akademik dan kolaborasi internasional di Hungaria",
        },
        guidance: {
          en: "Show awareness of studying in Hungary's international campus environment and contributing to cross-cultural exchange.",
          id: "Tunjukkan kesiapan belajar di lingkungan kampus internasional Hungaria dan pertukaran budaya Indonesia-Hungaria.",
        },
        keywords: [
          "international",
          "internasional",
          "europe",
          "eropa",
          "cultural",
          "budaya",
          "community",
          "komunitas",
          "adapt",
          "collaborat",
          "kolaborasi",
          "exchange",
        ],
        minMatches: 2,
      },
      {
        id: "sh_career_goals",
        label: {
          en: "Post-graduation career goals & Indonesia contribution",
          id: "Tujuan karier pascastudi dan kontribusi bagi Indonesia",
        },
        guidance: {
          en: "Describe concretely how the Hungarian degree supports your career trajectory and benefits your home community.",
          id: "Jelaskan bagaimana gelar dari Hungaria mendukung rencana karier dan manfaat nyata saat kembali ke Indonesia.",
        },
        keywords: [
          "career",
          "karier",
          "future",
          "masa depan",
          "goal",
          "target",
          "indonesia",
          "return",
          "kembali",
          "contribute",
          "kontribusi",
          "industry",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "My interest in applied hydrology grew during my undergraduate Civil Engineering coursework and a 2025 river-basin project in Central Java where our team modeled urban drainage across 12 neighborhoods. I am applying for the MSc in Civil Engineering at Budapest University of Technology and Economics (BME) through Stipendium Hungaricum because Hungary has a long-standing reputation in Danube hydraulic engineering and water-infrastructure laboratories.\n\nMy quantitative background and leadership in student engineering competitions prepared me for an international European cohort. After completing my master's degree in Hungary, I intend to return to Indonesia to work on resilient urban stormwater design and foster technical exchange between Indonesian and Hungarian water engineers.",
      id: "Ketertarikan saya pada hidrologi terapan tumbuh dari mata kuliah Teknik Sipil dan proyek drainase perkotaan di Jawa Tengah yang memodelkan 12 kawasan rawan genangan. Saya melamar MSc Civil Engineering di Budapest University of Technology and Economics (BME) melalui Stipendium Hungaricum karena keunggulan laboratorium rekayasa air Hungaria.\n\nLatar belakang kuantitatif dan pengalaman kolaborasi internasional menyiapkan saya beradaptasi di lingkungan kampus Eropa. Setelah lulus, saya berencana kembali ke Indonesia untuk merancang sistem drainase kota yang tangguh.",
    },
  },
  "turkiye-burslari": {
    schemeName: "Türkiye Scholarships",
    title: {
      en: "Türkiye Bursları Letter of Intent",
      id: "Letter of Intent Türkiye Bursları",
    },
    minWords: 500,
    maxWords: 1000,
    criteria: [
      {
        id: "tb_academic_social",
        label: {
          en: "Academic & social background linked to chosen field",
          id: "Latar belakang akademik dan sosial terkait bidang pilihan",
        },
        guidance: {
          en: "Connect your academic record, extracurricular leadership, and motivation for your chosen discipline.",
          id: "Hubungkan capaian akademik, aktivitas sosial, dan motivasi memilih disiplin ilmu tujuan.",
        },
        keywords: [
          "academic",
          "akademik",
          "background",
          "latar belakang",
          "experience",
          "pengalaman",
          "social",
          "sosial",
          "volunteer",
          "relawan",
          "project",
          "proyek",
          "achievement",
          "prestasi",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "tb_why_turkiye",
        label: {
          en: "Why Türkiye & specific Turkish university fit",
          id: "Alasan memilih Turki dan kesesuaian universitas tujuan",
        },
        guidance: {
          en: "Explain why Türkiye's academic environment, bridge between Asia and Europe, and specific departments fit your study plan.",
          id: "Jelaskan mengapa ekosistem akademik Turki dan jurusan universitas pilihanmu sangat tepat.",
        },
        keywords: [
          "turkiye",
          "türkiye",
          "turkey",
          "turki",
          "ankara",
          "istanbul",
          "metu",
          "odtu",
          "itu",
          "bogazici",
          "university",
          "universitas",
          "turkish",
        ],
        minMatches: 2,
      },
      {
        id: "tb_study_subject",
        label: {
          en: "Clear study topic, research interest & language readiness",
          id: "Fokus topik studi, minat riset, dan kesiapan bahasa",
        },
        guidance: {
          en: "Clarify your concrete academic focus and readiness for the preparatory Turkish language year (TOMER) if applicable.",
          id: "Jelaskan fokus topik studi serta kesiapan mengikuti tahun bahasa Turki (TOMER) maupun perkuliahan.",
        },
        keywords: [
          "study",
          "studi",
          "research",
          "riset",
          "topic",
          "topik",
          "language",
          "bahasa",
          "tomer",
          "department",
          "jurusan",
          "curriculum",
          "kurikulum",
        ],
        minMatches: 2,
      },
      {
        id: "tb_future_bridge",
        label: {
          en: "Post-graduation goals & Indonesia-Türkiye cooperation",
          id: "Rencana pascastudi dan jembatan kerja sama Indonesia-Turki",
        },
        guidance: {
          en: "Show how your degree builds your future profession and strengthens academic or economic ties between Indonesia and Türkiye.",
          id: "Tunjukkan bagaimana gelar ini mendukung kariermu sekaligus mempererat kerja sama Indonesia dan Turki.",
        },
        keywords: [
          "future",
          "masa depan",
          "career",
          "karier",
          "indonesia",
          "return",
          "kembali",
          "cooperation",
          "kerja sama",
          "bridge",
          "jembatan",
          "contribute",
          "kontribusi",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "During high school and my community robotics club in Yogyakarta, I led a six-student team that designed low-cost solar irrigation sensors tested across 3 local farms. This hands-on experience sparked my goal to study Mechanical Engineering in Türkiye through Türkiye Bursları.\n\nTürkiye offers strong engineering faculties such as METU in Ankara and ITU in Istanbul alongside a vibrant cross-cultural environment bridging Asia and Europe. I am eager to complete the Turkish language year and focus my coursework on mechatronics and sustainable manufacturing. After graduating, I plan to return to Indonesia to build accessible agricultural automation tools and foster engineering collaboration between Indonesian and Turkish innovators.",
      id: "Melalui klub robotika sekolah dan proyek sosial di Yogyakarta, saya memimpin tim beranggotakan enam pelajar merancang sensor irigasi tenaga surya bagi 3 lahan pertanian lokal. Pengalaman ini mendorong saya melamar Teknik Mesin di Turki melalui Türkiye Bursları.\n\nUniversitas di Turki seperti METU di Ankara dan ITU di Istanbul memiliki kekuatan rekayasa terapan sekaligus posisi strategis antara Asia dan Eropa. Saya siap mengikuti kelas bahasa Turki serta mendalami mekatronika, lalu kembali ke Indonesia untuk mengembangkan teknologi otomasi pertanian dan memperkuat kerja sama Indonesia-Turki.",
    },
  },
  "erasmus-mundus": {
    schemeName: "Erasmus Mundus Joint Masters",
    title: {
      en: "Erasmus Mundus Consortium Motivation Letter",
      id: "Surat Motivasi Konsorsium Erasmus Mundus (EMJM)",
    },
    minWords: 600,
    maxWords: 1200,
    criteria: [
      {
        id: "emjm_mobility_fit",
        label: {
          en: "Clear rationale for multi-country European mobility track",
          id: "Alasan kuat memilih jalur mobilitas lintas negara Eropa",
        },
        guidance: {
          en: "Explain why studying across 2 to 3 partner universities in the specific EMJM consortium adds value over a single-university degree.",
          id: "Jelaskan nilai tambah belajar di 2 hingga 3 universitas mitra konsorsium dibandingkan program satu kampus.",
        },
        keywords: [
          "erasmus",
          "consortium",
          "konsorsium",
          "mobility",
          "mobilitas",
          "semester",
          "partner",
          "mitra",
          "europe",
          "european",
          "eropa",
          "track",
          "jalur",
          "joint",
        ],
        minMatches: 2,
      },
      {
        id: "emjm_academic_match",
        label: {
          en: "Strong academic preparation & prerequisite alignment",
          id: "Kesiapan akademik dan kesesuaian prasyarat jurusan",
        },
        guidance: {
          en: "Map your undergraduate modules, GPA, thesis, or technical stack directly to the consortium's entry criteria.",
          id: "Petakan mata kuliah S1, IPK, skripsi, atau keterampilan teknis ke prasyarat konsorsium yang dilamar.",
        },
        keywords: [
          "undergraduate",
          "bachelor",
          "sarjana",
          "gpa",
          "ipk",
          "coursework",
          "thesis",
          "skripsi",
          "research",
          "riset",
          "module",
          "prerequisite",
          "background",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "emjm_thesis_project",
        label: {
          en: "Specific specialization track & master's thesis direction",
          id: "Pilihan jalur spesialisasi dan arah tesis magister",
        },
        guidance: {
          en: "Identify which specialization track and fourth-semester thesis topic you plan to pursue within the consortium.",
          id: "Sebutkan jalur spesialisasi dan arah topik tesis semester akhir yang ingin kamu kerjakan.",
        },
        keywords: [
          "specialization",
          "spesialisasi",
          "thesis",
          "tesis",
          "topic",
          "topik",
          "research",
          "riset",
          "laboratory",
          "capstone",
          "project",
          "proyek",
        ],
        minMatches: 2,
      },
      {
        id: "emjm_career_global",
        label: {
          en: "International collaboration mindset & post-study career plan",
          id: "Kesiapan kolaborasi lintas budaya dan rencana karier pascastudi",
        },
        guidance: {
          en: "Show readiness for multicultural teamwork and clear post-graduation impact in your industry or Indonesia.",
          id: "Tunjukkan kesiapan bekerja dalam tim multikultural serta rencana kontribusi pascastudi yang konkret.",
        },
        keywords: [
          "multicultural",
          "international",
          "internasional",
          "career",
          "karier",
          "impact",
          "dampak",
          "indonesia",
          "global",
          "team",
          "collaborat",
          "kolaborasi",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "My undergraduate degree in Geomatics Engineering and two years analyzing satellite coastal-erosion imagery across 9 Indonesian islands convinced me that earth-observation science demands cross-border training. I am applying to the Erasmus Mundus Joint Master in Geospatial Technologies because its three-semester mobility track across Spain, Portugal, and Germany combines spatial data science with applied environmental remote sensing.\n\nIn Semester 1 and Semester 2, I aim to strengthen spatial machine learning methods, followed by a fourth-semester master's thesis on automated mangrove carbon mapping using Sentinel-2 time series. Working in an international European cohort will prepare me to lead regional open-geospatial climate monitoring initiatives in Indonesia and Southeast Asia.",
      id: "Latar belakang S1 Teknik Geomatika dan dua tahun analisis citra satelit abrasi pesisir di 9 pulau Indonesia meyakinkan saya pentingnya pelatihan lintas negara. Saya melamar Erasmus Mundus Joint Master in Geospatial Technologies karena jalur mobilitas di Spanyol, Portugal, dan Jerman memadukan sains data spasial dengan penginderaan jauh lingkungan.\n\nPada semester awal saya ingin memperdalam pembelajaran mesin spasial, lalu menyusun tesis semester keempat tentang pemetaan karbon mangrove berbasis citra Sentinel-2. Pengalaman kolaborasi multikultural ini akan mendukung karier saya membangun pemantauan iklim terbuka di Indonesia.",
    },
  },
  "gks-undergraduate": {
    schemeName: "GKS-U (Korea, Undergraduate)",
    title: {
      en: "GKS-U Personal Statement & Study Plan",
      id: "Personal Statement & Study Plan GKS-U Korea",
    },
    minWords: 500,
    maxWords: 1200,
    criteria: [
      {
        id: "gks_personal_motivation",
        label: {
          en: "Authentic personal story & motivation for chosen major",
          id: "Kisah personal yang autentik dan motivasi memilih jurusan",
        },
        guidance: {
          en: "Show formative high-school experiences, projects, or challenges that inspired your target undergraduate major.",
          id: "Tunjukkan pengalaman SMA, proyek, atau tantangan nyata yang membentuk minat pada jurusan tujuan.",
        },
        keywords: [
          "high school",
          "sma",
          "major",
          "jurusan",
          "passion",
          "motivation",
          "motivasi",
          "project",
          "proyek",
          "competition",
          "lomba",
          "challenge",
          "tantangan",
          "achievement",
          "prestasi",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "gks_language_plan",
        label: {
          en: "Concrete Korean (TOPIK) & English language study plan",
          id: "Rencana belajar bahasa Korea (TOPIK) dan bahasa Inggris yang jelas",
        },
        guidance: {
          en: "GKS-U places strong weight on language readiness: explain how you will achieve TOPIK Level 3+ during the language year and keep improving.",
          id: "GKS-U sangat memperhatikan kesiapan bahasa: uraikan strategi mencapai TOPIK Level 3 ke atas selama tahun bahasa.",
        },
        keywords: [
          "korean",
          "korea",
          "topik",
          "language",
          "bahasa",
          "english",
          "inggris",
          "study plan",
          "rencana belajar",
          "year",
          "tahun",
          "speaking",
          "practice",
        ],
        minMatches: 2,
      },
      {
        id: "gks_korea_uni_fit",
        label: {
          en: "Why South Korea & specific university curriculum plan",
          id: "Alasan studi di Korea Selatan dan rencana perkuliahan",
        },
        guidance: {
          en: "Connect your target Korean universities and year-by-year undergraduate study goals to Korea's strengths in your field.",
          id: "Hubungkan pilihan universitas Korea Selatan serta rencana kuliah tahun pertama hingga keempat.",
        },
        keywords: [
          "korea",
          "korean",
          "seoul",
          "kaist",
          "yonsei",
          "snu",
          "skku",
          "university",
          "universitas",
          "gks",
          "curriculum",
          "kurikulum",
          "undergraduate",
          "bachelor",
        ],
        minMatches: 2,
      },
      {
        id: "gks_future_plan",
        label: {
          en: "Post-graduation career goals & Korea-Indonesia bridge",
          id: "Rencana karier pascastudi dan kolaborasi Indonesia-Korea",
        },
        guidance: {
          en: "Outline how you will use your Korean undergraduate degree to contribute to Indonesia and bilateral ties.",
          id: "Jelaskan rencana kontribusi pascakembali ke Indonesia serta peran jembatan kolaborasi Indonesia-Korea.",
        },
        keywords: [
          "future",
          "masa depan",
          "career",
          "karier",
          "indonesia",
          "contribute",
          "kontribusi",
          "after graduation",
          "setelah lulus",
          "bridge",
          "industry",
          "industri",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "Growing up in Surabaya, I became fascinated by embedded robotics during high school after leading a three-student team to build a low-cost air-quality sensor placed in 4 classrooms. Ranking in the top decile of my class while mentoring junior science club members confirmed my goal to pursue Electrical and Computer Engineering under GKS-U.\n\nLanguage Plan: Before arrival I have completed beginner Hangul and daily listening drills; during the 1-year Korean language programme, I will follow a structured weekly schedule targeting TOPIK Level 4 alongside technical English readings.\n\nStudy Plan in Korea: South Korea's semiconductor and hardware ecosystems at universities such as KAIST or Yonsei offer lab-based undergraduate curricula from Year 2 onward. After graduating, I aim to work on smart-sensor manufacturing in Indonesia and strengthen technical ties between Indonesian and Korean engineering communities.",
      id: "Sejak SMA di Surabaya, saya mendalami elektronika terapan setelah memimpin tim tiga pelajar merancang sensor kualitas udara berbiaya rendah untuk 4 ruang kelas. Prestasi akademik dan pengalaman membimbing klub sains meneguhkan niat saya melamar S1 Teknik Elektro melalui GKS-U.\n\nRencana Bahasa: Saya telah mempelajari Hangul dasar dan menyusun jadwal latihan mingguan selama tahun bahasa Korea untuk mencapai TOPIK Level 4 sambil memperkuat bacaan teknis berbahasa Inggris.\n\nRencana Studi di Korea: Ekosistem semikonduktor dan kurikulum laboratorium di universitas Korea Selatan seperti KAIST atau Yonsei sesuai dengan target studi saya. Setelah lulus, saya ingin berkontribusi pada industri sensor cerdas di Indonesia serta mempererat jejaring Indonesia-Korea.",
    },
  },
  "humphrey-fellowship": {
    schemeName: "Fulbright / Humphrey Fellowship (mid-career)",
    title: {
      en: "Humphrey Mid-Career Program Plan & Leadership Statement",
      id: "Rencana Program & Pernyataan Kepemimpinan Humphrey Fellowship",
    },
    minWords: 600,
    maxWords: 1200,
    criteria: [
      {
        id: "humphrey_midcareer",
        label: {
          en: "Mid-career public-service leadership track record (5+ years)",
          id: "Rekam jejak kepemimpinan profesional pelayanan publik (5+ tahun)",
        },
        guidance: {
          en: "Demonstrate substantial mid-career leadership, policy influence, or institutional stewardship rather than entry-level study.",
          id: "Tunjukkan rekam jejak kepemimpinan tingkat menengah, pengaruh kebijakan, atau tanggung jawab kelembagaan.",
        },
        keywords: [
          "years",
          "tahun",
          "leadership",
          "kepemimpinan",
          "public",
          "publik",
          "service",
          "layanan",
          "policy",
          "kebijakan",
          "manage",
          "mengelola",
          "director",
          "lead",
          "memimpin",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "humphrey_nondegree_plan",
        label: {
          en: "Self-directed non-degree coursework & professional affiliation plan",
          id: "Rencana kuliah non-gelar dan magang/afiliasi profesional terarah",
        },
        guidance: {
          en: "Humphrey is a non-degree fellowship: specify the graduate seminars, workshops, and 6-week US professional affiliation you seek.",
          id: "Humphrey bersifat non-gelar: jelaskan seminar pascasarjana, lokakarya, serta afiliasi profesional di AS yang kamu targetkan.",
        },
        keywords: [
          "non-degree",
          "fellowship",
          "affiliation",
          "afiliasi",
          "seminar",
          "workshop",
          "lokakarya",
          "professional",
          "profesional",
          "humphrey",
          "united states",
          "u.s.",
          "amerika",
        ],
        minMatches: 2,
      },
      {
        id: "humphrey_problem",
        label: {
          en: "Specific institutional or national policy problem in Indonesia",
          id: "Masalah kebijakan atau kelembagaan spesifik di Indonesia",
        },
        guidance: {
          en: "Frame a concrete public-interest challenge your organization faces and what knowledge gap the fellowship solves.",
          id: "Rumuskan tantangan kepentingan publik nyata yang dihadapi instansimu di Indonesia.",
        },
        keywords: [
          "indonesia",
          "challenge",
          "tantangan",
          "problem",
          "masalah",
          "institution",
          "instansi",
          "reform",
          "reformasi",
          "governance",
          "tata kelola",
          "community",
          "masyarakat",
        ],
        minMatches: 2,
      },
      {
        id: "humphrey_return_transfer",
        label: {
          en: "Clear institutional backing & post-fellowship rollout in Indonesia",
          id: "Rencana penerapan pascafellowship dan dampak kelembagaan",
        },
        guidance: {
          en: "Explain how you will immediately apply new frameworks and US professional contacts upon returning to your organization.",
          id: "Jelaskan langkah penerapan langsung hasil fellowship di organisasimu setelah kembali ke Indonesia.",
        },
        keywords: [
          "return",
          "kembali",
          "implement",
          "implementasi",
          "organization",
          "organisasi",
          "network",
          "jejaring",
          "impact",
          "dampak",
          "train",
          "melatih",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "Over seven years in municipal anti-corruption and open-contracting oversight in Jakarta, I have managed procurement transparency audits covering 120 public infrastructure tenders. While digital e-catalogues improved basic disclosure, regional auditors still lack red-flag analytics for subcontracting risk.\n\nBecause the Hubert H. Humphrey Fellowship is a mid-career non-degree leadership programme, I plan to combine graduate seminars in public procurement governance with a six-week professional affiliation at a US municipal inspector general office. Returning to my agency in Indonesia, I will train 45 regional auditors on open-contracting risk indicators and sustain US-Indonesia peer oversight exchanges.",
      id: "Selama tujuh tahun bekerja di pengawasan keterbukaan pengadaan publik di Jakarta, saya mengelola audit transparansi atas 120 tender infrastruktur daerah. Karena Humphrey Fellowship merupakan program kepemimpinan non-gelar untuk profesional menengah, saya ingin memadukan seminar tata kelola pengadaan di AS dengan afiliasi profesional selama enam minggu di lembaga inspektorat kota AS.\n\nSekembalinya ke instansi di Indonesia, saya akan melatih 45 auditor daerah mengenai indikator risiko pengadaan terbuka serta membangun jejaring kolaborasi pengawasan publik.",
    },
  },
  "beasiswa-indonesia-maju": {
    schemeName: "Beasiswa Indonesia Maju (BIM)",
    title: {
      en: "BIM Academic Achievement & Indonesia Contribution Essay",
      id: "Esai Prestasi & Rencana Kontribusi Beasiswa Indonesia Maju (BIM)",
    },
    minWords: 500,
    maxWords: 1200,
    criteria: [
      {
        id: "bim_achievement",
        label: {
          en: "National/international achievement record & intellectual curiosity",
          id: "Rekam jejak prestasi nasional/internasional dan rasa ingin tahu ilmiah",
        },
        guidance: {
          en: "Connect your Puspresnas/competition achievements or original projects to what you learned and built.",
          id: "Hubungkan prestasi kompetisi atau proyek orisinal dengan proses belajar dan dampak yang dihasilkan.",
        },
        keywords: [
          "achievement",
          "prestasi",
          "olympiad",
          "olimpiade",
          "competition",
          "lomba",
          "puspresnas",
          "research",
          "riset",
          "project",
          "proyek",
          "medal",
          "award",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "bim_leadership",
        label: {
          en: "Social initiative & community leadership",
          id: "Inisiatif sosial dan kepemimpinan komunitas",
        },
        guidance: {
          en: "Show how you lifted peers or your school/local community beyond individual academic awards.",
          id: "Tunjukkan peran nyata membantu teman sebaya atau masyarakat di luar prestasi individu.",
        },
        keywords: [
          "community",
          "komunitas",
          "led",
          "memimpin",
          "mentor",
          "social",
          "sosial",
          "volunteer",
          "relawan",
          "initiative",
          "inisiatif",
          "team",
        ],
        minMatches: 2,
      },
      {
        id: "bim_uni_major",
        label: {
          en: "Clear target university & major rationale",
          id: "Alasan pemilihan universitas tujuan dan jurusan yang jelas",
        },
        guidance: {
          en: "Explain why your target top university and major fit your long-term specialization.",
          id: "Jelaskan mengapa universitas tujuan dan jurusan tersebut sesuai spesialisasi jangka panjangmu.",
        },
        keywords: [
          "university",
          "universitas",
          "major",
          "jurusan",
          "curriculum",
          "kurikulum",
          "course",
          "degree",
          "lab",
          "faculty",
        ],
        minMatches: 2,
      },
      {
        id: "bim_indonesia_return",
        label: {
          en: "Indonesia contribution & post-study return plan",
          id: "Rencana kontribusi dan kembali membangun Indonesia",
        },
        guidance: {
          en: "Spell out how you will return to contribute to Indonesia's priority talent sectors.",
          id: "Jelaskan langkah konkret kembali berkontribusi pada sektor talenta prioritas di Indonesia.",
        },
        keywords: [
          "indonesia",
          "return",
          "kembali",
          "contribute",
          "kontribusi",
          "national",
          "nasional",
          "future",
          "masa depan",
          "impact",
          "dampak",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "After winning a national science research medal with a low-cost water turbidity sensor tested across 6 neighborhood wells, I started a peer STEM mentoring circle for 30 junior students at my school in Malang. Through Beasiswa Indonesia Maju, I aim to study Environmental Engineering at a leading international university whose water-chemistry laboratories match my research curiosity.\n\nAfter graduating, I plan to return to Indonesia to develop affordable district water-monitoring networks and expand STEM mentorship for students outside major metropolitan centers.",
      id: "Setelah meraih penghargaan riset sains nasional lewat sensor kekeruhan air berbiaya rendah yang diuji di 6 sumur warga, saya mendirikan lingkaran mentoring STEM bagi 30 siswa di Malang. Melalui Beasiswa Indonesia Maju, saya menargetkan studi Teknik Lingkungan di universitas tujuan yang memiliki laboratorium kimia air terapan.\n\nSetelah lulus, saya berkomitmen kembali ke Indonesia untuk membangun jaringan pemantauan air daerah dan memperluas pendampingan STEM bagi pelajar daerah.",
    },
  },
};

const GENERIC_ESSAY_SPEC: SchemeEssaySpec = {
  schemeName: "International Scholarship",
  title: {
    en: "Statement of Purpose & Study Plan",
    id: "Statement of Purpose & Rencana Studi",
  },
  minWords: 600,
  maxWords: 1200,
  criteria: [
    {
      id: "gen_motivation",
      label: {
        en: "Clear motivation for host country & target programme",
        id: "Motivasi yang jelas terhadap negara dan program tujuan",
      },
      guidance: {
        en: "Explain specifically why this degree, curriculum, and country fit your goals.",
        id: "Jelaskan secara konkret mengapa program, kurikulum, dan negara tujuan tepat untukmu.",
      },
      keywords: [
        "university",
        "universitas",
        "program",
        "programme",
        "curriculum",
        "kurikulum",
        "course",
        "country",
        "negara",
        "faculty",
        "lab",
      ],
      minMatches: 2,
    },
    {
      id: "gen_readiness",
      label: {
        en: "Academic readiness & verifiable achievements",
        id: "Kesiapan akademik dan capaian yang terverifikasi",
      },
      guidance: {
        en: "Back up readiness with specific coursework, thesis, work experience, or measurable outcomes.",
        id: "Dukung kesiapan studi dengan mata kuliah, tugas akhir, pengalaman kerja, atau hasil terukur.",
      },
      keywords: [
        "gpa",
        "ipk",
        "thesis",
        "skripsi",
        "project",
        "proyek",
        "experience",
        "pengalaman",
        "research",
        "riset",
        "led",
        "memimpin",
        "award",
        "prestasi",
      ],
      minMatches: 2,
      requiresSpecifics: true,
    },
    {
      id: "gen_structure",
      label: {
        en: "Focused study or research plan with clear objectives",
        id: "Rencana studi atau riset dengan tujuan yang tajam",
      },
      guidance: {
        en: "Define the exact problem, method, or specialization you intend to study rather than listing broad interests.",
        id: "Tetapkan masalah, metode, atau spesialisasi yang akan dipelajari secara terarah.",
      },
      keywords: [
        "objective",
        "tujuan",
        "focus",
        "fokus",
        "method",
        "metode",
        "problem",
        "masalah",
        "plan",
        "rencana",
        "specialization",
        "spesialisasi",
      ],
      minMatches: 2,
    },
    {
      id: "gen_impact",
      label: {
        en: "Concrete post-graduation career & Indonesia impact",
        id: "Rencana karier pascastudi dan dampak nyata di Indonesia",
      },
      guidance: {
        en: "Detail your post-study role and how your degree creates measurable value for Indonesia or your sector.",
        id: "Jelaskan peran setelah lulus dan manfaat konkret bagi Indonesia maupun bidang kerjamu.",
      },
      keywords: [
        "career",
        "karier",
        "return",
        "kembali",
        "indonesia",
        "impact",
        "dampak",
        "contribute",
        "kontribusi",
        "future",
        "masa depan",
        "implement",
      ],
      minMatches: 2,
    },
  ],
  sampleDraft: {
    en: "Over the past three years working as a data analyst for regional education offices in Indonesia, I audited attendance records across 45 rural schools and built an early-warning dashboard that helped principals reduce semester dropouts. To deepen my analytical methods, I am applying for an international master's programme specializing in applied statistics and education policy.\n\nMy undergraduate thesis in Statistics and field implementation work prepared me for rigorous econometric coursework. After graduating, I plan to return to Indonesia to scale evidence-based school retention monitoring across provincial districts.",
    id: "Selama tiga tahun menjadi analis data pendidikan daerah di Indonesia, saya mengaudit kehadiran di 45 sekolah pedesaan dan membangun dasbor peringatan dini bagi kepala sekolah. Untuk memperdalam metode analisis, saya melamar program magister internasional pada bidang statistika terapan dan kebijakan pendidikan.\n\nSkripsi Statistika dan pengalaman lapangan menyiapkan saya mengikuti kuliah ekonometrika lanjutan. Setelah lulus, saya berencana kembali ke Indonesia untuk memperluas pemantauan retensi siswa berbasis bukti di tingkat provinsi.",
  },
};

export const ALL_RUBRIC_SCHEME_IDS: readonly string[] = Object.keys(SCHEME_ESSAY_SPECS);

export function resolveSchemeRubricId(schemeId: string): string {
  const clean = schemeId.trim().toLowerCase();
  if (SCHEME_ESSAY_SPECS[clean]) return clean;
  if (SCHEME_ID_ALIASES[clean] && SCHEME_ESSAY_SPECS[SCHEME_ID_ALIASES[clean]]) {
    return SCHEME_ID_ALIASES[clean];
  }
  // Prefix fallback for scheme variants
  for (const key of Object.keys(SCHEME_ESSAY_SPECS)) {
    if (clean.startsWith(key) || key.startsWith(clean)) {
      return key;
    }
  }
  return "generic";
}

export function classifyDocCategory(docKey: string): DocCategory {
  const k = docKey.trim().toLowerCase();
  if (
    k === "cv" ||
    k.includes("cv") ||
    k.includes("resume") ||
    k.includes("curriculum_vitae")
  ) {
    return "cv";
  }
  if (
    k === "lor" ||
    k.includes("referee") ||
    k.includes("reference") ||
    k.includes("recommend") ||
    k.includes("ref_letter")
  ) {
    return "reference";
  }
  if (
    k.includes("transcript") ||
    k.includes("diploma") ||
    k.includes("passport") ||
    k.includes("ktp") ||
    k.includes("english_test") ||
    k.includes("language_cert") ||
    k.includes("health_cert") ||
    k.includes("loa") ||
    k.includes("unconditional") ||
    k.includes("application_form") ||
    k.includes("course_choice")
  ) {
    return "supporting";
  }
  return "essay_plan";
}

function buildCvRubric(schemeId: string, schemeName: string, docKey: string): DocumentRubric {
  return {
    schemeId,
    schemeName,
    docCategory: "cv",
    docKey,
    title: {
      en: `${schemeName} Academic & Professional CV`,
      id: `CV Akademik & Profesional (${schemeName})`,
    },
    minWords: 250,
    maxWords: 900,
    criteria: [
      {
        id: "cv_education_gpa",
        label: {
          en: "Explicit education history, GPA scale & graduation year",
          id: "Riwayat pendidikan lengkap, skala IPK, dan tahun lulus",
        },
        guidance: {
          en: "Include university name, degree title, GPA with explicit scale (e.g., 3.72/4.00), and study dates.",
          id: "Cantumkan nama kampus, gelar, IPK beserta skala (misal 3.72/4.00), dan tahun studi.",
        },
        keywords: [
          "gpa",
          "ipk",
          "cgpa",
          "bachelor",
          "sarjana",
          "master",
          "university",
          "universitas",
          "institut",
          "education",
          "pendidikan",
          "4.0",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "cv_experience_outcomes",
        label: {
          en: "Quantified work, research, or project outcomes",
          id: "Pengalaman kerja, riset, atau proyek dengan hasil terukur",
        },
        guidance: {
          en: "Use action verbs with concrete scope, team size, or measurable results instead of generic job duties.",
          id: "Gunakan kata kerja aktif disertai skala proyek, ukuran tim, atau capaian terukur.",
        },
        keywords: [
          "experience",
          "pengalaman",
          "research",
          "riset",
          "project",
          "proyek",
          "led",
          "memimpin",
          "built",
          "developed",
          "managed",
          "published",
          "engineer",
          "analyst",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "cv_language_certs",
        label: {
          en: "Language proficiency scores & dates",
          id: "Skor kecakapan bahasa dan tahun sertifikasi",
        },
        guidance: {
          en: "List IELTS, TOEFL iBT, JLPT, TestDaF, or TOPIK scores with test year so reviewers verify validity.",
          id: "Cantumkan skor IELTS, TOEFL iBT, JLPT, TestDaF, atau TOPIK beserta tahun tes.",
        },
        keywords: [
          "ielts",
          "toefl",
          "jlpt",
          "topik",
          "testdaf",
          "pte",
          "english",
          "bahasa",
          "language",
          "cefr",
        ],
        minMatches: 1,
      },
      {
        id: "cv_honors_referees",
        label: {
          en: "Awards, leadership, publications & referee section",
          id: "Penghargaan, kepemimpinan, publikasi, dan bagian pemberi rekomendasi",
        },
        guidance: {
          en: "Highlight scholarship-relevant honors, publications, and indicate 2 academic or professional referees.",
          id: "Tampilkan prestasi relevan, publikasi, serta informasi dua pemberi rekomendasi akademik atau profesional.",
        },
        keywords: [
          "award",
          "penghargaan",
          "prestasi",
          "publication",
          "publikasi",
          "leadership",
          "kepemimpinan",
          "referee",
          "reference",
          "rekomendasi",
          "volunteer",
          "honors",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "EDUCATION\nInstitut Teknologi Bandung (ITB) | B.Sc. in Informatics Engineering (2020 - 2024)\nGPA: 3.82 / 4.00 (Cum Laude). Undergraduate Thesis: Real-Time Flood Sensor Fusion for Urban Basins.\n\nEXPERIENCE\nData Engineer, Regional Climate Analytics Lab, Bandung (2024 - Present)\n- Built automated rainfall ingestion pipelines across 28 monitoring stations, cutting data latency from 4 hours to 12 minutes.\n- Led a 3-engineer sprint documenting open geospatial standards for provincial planners.\n\nPUBLICATIONS & AWARDS\n- Co-author, IEEE Regional Workshop on Environmental Informatics (2024).\n- National Finalist, Indonesia Open Data Challenge (2023).\n\nLANGUAGES & REFEREES\n- English: IELTS Academic 7.5 (Issued March 2026); Bahasa Indonesia (Native).\n- Referees: Two academic and workplace supervisors available on official letterhead.",
      id: "PENDIDIKAN\nInstitut Teknologi Bandung (ITB) | S1 Teknik Informatika (2020 - 2024)\nIPK: 3.82 / 4.00 (Cum Laude). Skripsi: Fusi Sensor Banjir Real-Time untuk Cekungan Perkotaan.\n\nPENGALAMAN KERJA\nData Engineer, Lab Analitik Iklim Daerah, Bandung (2024 - Sekarang)\n- Membangun pipeline data curah hujan untuk 28 stasiun pemantauan sehingga latensi turun dari 4 jam menjadi 12 menit.\n- Memimpin tim beranggotakan 3 insinyur menyusun standar data geospasial terbuka.\n\nPUBLIKASI & PENGHARGAAN\n- Penulis bersama, Lokakarya Informatika Lingkungan IEEE (2024).\n- Finalis Nasional, Indonesia Open Data Challenge (2023).\n\nBAHASA & REKOMENDASI\n- Bahasa Inggris: IELTS Academic 7.5 (Maret 2026); Bahasa Indonesia (Penutur Asli).\n- Pemberi Rekomendasi: Dua pembimbing akademik dan atasan kerja tersedia.",
    },
  };
}

function buildReferenceRubric(schemeId: string, schemeName: string, docKey: string): DocumentRubric {
  return {
    schemeId,
    schemeName,
    docCategory: "reference",
    docKey,
    title: {
      en: `${schemeName} Recommendation Letter Draft`,
      id: `Draf Surat Rekomendasi (${schemeName})`,
    },
    minWords: 280,
    maxWords: 750,
    criteria: [
      {
        id: "ref_relationship",
        label: {
          en: "Referee credentials, capacity & duration of knowing applicant",
          id: "Kredensial pemberi rekomendasi, kapasitas, dan durasi perkenalan",
        },
        guidance: {
          en: "State the referee's title, institution, how long they supervised or taught the applicant, and in what role.",
          id: "Jelaskan jabatan, institusi, serta berapa lama dan dalam kapasitas apa pemberi rekomendasi mengenal pelamar.",
        },
        keywords: [
          "professor",
          "lecturer",
          "dosen",
          "supervisor",
          "manager",
          "atasan",
          "known",
          "mengenal",
          "years",
          "tahun",
          "supervised",
          "membimbing",
          "capacity",
          "institution",
          "department",
        ],
        minMatches: 2,
      },
      {
        id: "ref_specific_evidence",
        label: {
          en: "Specific observed academic or workplace examples",
          id: "Contoh konkret kinerja akademik atau kerja yang diamati langsung",
        },
        guidance: {
          en: "Replace generic praise with 1 to 2 concrete projects, courses, or problems the applicant solved.",
          id: "Ganti pujian umum dengan 1 hingga 2 contoh proyek, mata kuliah, atau masalah nyata yang diselesaikan pelamar.",
        },
        keywords: [
          "project",
          "proyek",
          "thesis",
          "skripsi",
          "course",
          "research",
          "riset",
          "demonstrated",
          "menunjukkan",
          "led",
          "memimpin",
          "example",
          "contoh",
          "delivered",
          "analyzed",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "ref_comparative",
        label: {
          en: "Comparative standing & readiness for rigorous graduate study",
          id: "Penilaian komparatif dan kesiapan menghadapi studi lanjut",
        },
        guidance: {
          en: "Compare the applicant honestly against peer cohorts and assess analytical independence and integrity.",
          id: "Bandingkan pelamar secara jujur dengan rekan sejawat serta nilai kemandirian analitis dan integritasnya.",
        },
        keywords: [
          "top",
          "terbaik",
          "cohort",
          "angkatan",
          "peers",
          "independent",
          "mandiri",
          "analytical",
          "analitis",
          "ready",
          "siap",
          "rigorous",
          "integrity",
          "integritas",
        ],
        minMatches: 2,
      },
      {
        id: "ref_endorsement",
        label: {
          en: "Explicit endorsement tied to scholarship mission & return impact",
          id: "Dukungan eksplisit terkait misi beasiswa dan dampak kontribusi",
        },
        guidance: {
          en: "Conclude with an unambiguous recommendation explaining why this candidate fits the scholarship's objectives.",
          id: "Tutup dengan rekomendasi tegas yang mengaitkan kandidat dengan tujuan beasiswa serta dampak pascastudi.",
        },
        keywords: [
          "recommend",
          "merekomendasikan",
          "endorse",
          "dukungan",
          "scholarship",
          "beasiswa",
          "impact",
          "dampak",
          "leadership",
          "kepemimpinan",
          "future",
          "contact",
          "letterhead",
        ],
        minMatches: 2,
      },
    ],
    sampleDraft: {
      en: "To the Selection Committee,\n\nI am writing to strongly recommend this applicant for your scholarship programme. As Associate Professor in Environmental Engineering, I have known and supervised the candidate for three years as both course instructor and undergraduate thesis advisor.\n\nAcross a cohort of 85 students, the applicant consistently ranked among the strongest analytical thinkers. During their 2024 senior research project on low-cost greywater filtration, they independently designed a 12-week laboratory trial, debugged sensor calibration drift, and co-authored a regional conference paper.\n\nBeyond technical independence, they showed integrity and leadership by mentoring six sophomore lab assistants. I give my full endorsement and am confident they will complete rigorous graduate study and apply these skills to public-infrastructure challenges upon returning to Indonesia.",
      id: "Kepada Komite Seleksi,\n\nSaya dengan penuh keyakinan merekomendasikan pelamar ini untuk program beasiswa Anda. Sebagai Dosen Pembimbing di Departemen Teknik Lingkungan, saya telah mengenal dan membimbing kandidat selama tiga tahun pada mata kuliah inti serta tugas akhir.\n\nDi antara angkatan berisi 85 mahasiswa, kandidat secara konsisten menunjukkan kemandirian analitis terbaik. Pada proyek riset filtrasi air tahun 2024, ia merancang uji laboratorium 12 minggu secara mandiri dan ikut menulis makalah konferensi.\n\nSelain keunggulan akademik, integritas dan kepemimpinannya terlihat saat membimbing enam asisten laboratorium. Saya memberikan dukungan penuh karena kandidat siap menempuh studi pascasarjana dan memberi dampak nyata sekembalinya ke Indonesia.",
    },
  };
}

function buildSupportingRubric(schemeId: string, schemeName: string, docKey: string): DocumentRubric {
  return {
    schemeId,
    schemeName,
    docCategory: "supporting",
    docKey,
    title: {
      en: `${schemeName} Supporting Document Check`,
      id: `Pemeriksaan Dokumen Pendukung (${schemeName})`,
    },
    minWords: 60,
    maxWords: 600,
    criteria: [
      {
        id: "sup_identity_dates",
        label: {
          en: "Clear institution, document title & validity/issue dates",
          id: "Nama institusi, judul dokumen, dan tanggal terbit/berlaku jelas",
        },
        guidance: {
          en: "Verify that official issuing body names and issue or expiry dates appear clearly with no cropped text.",
          id: "Pastikan nama penerbit resmi serta tanggal terbit atau masa berlaku terbaca lengkap tanpa terpotong.",
        },
        keywords: [
          "university",
          "universitas",
          "institute",
          "institut",
          "date",
          "tanggal",
          "issued",
          "valid",
          "berlaku",
          "official",
          "resmi",
          "202",
        ],
        minMatches: 2,
      },
      {
        id: "sup_scheme_alignment",
        label: {
          en: "Exact alignment with target programme or scholarship criteria",
          id: "Kesesuaian langsung dengan program studi atau syarat beasiswa",
        },
        guidance: {
          en: "Confirm degree level, programme title, score breakdown, or unconditional status matches the scholarship portal.",
          id: "Pastikan jenjang, nama program, rincian skor, atau status tanpa syarat sesuai panduan portal beasiswa.",
        },
        keywords: [
          "master",
          "doctoral",
          "bachelor",
          "sarjana",
          "magister",
          "unconditional",
          "gpa",
          "ipk",
          "ielts",
          "toefl",
          "course",
          "program",
          "degree",
        ],
        minMatches: 2,
        requiresSpecifics: true,
      },
      {
        id: "sup_scale_clarity",
        label: {
          en: "Explicit grading scale, sub-scores, or condition notes",
          id: "Skala nilai, rincian sub-skor, atau catatan syarat tercantum jelas",
        },
        guidance: {
          en: "Include grading scale explanations (e.g., 4.00 scale) or all four test bands so evaluators do not mark them unclear.",
          id: "Sertakan keterangan skala nilai (misal skala 4.00) atau empat sub-skor bahasa agar mudah diverifikasi.",
        },
        keywords: [
          "scale",
          "skala",
          "4.0",
          "credits",
          "sks",
          "reading",
          "writing",
          "listening",
          "speaking",
          "band",
          "score",
          "nilai",
          "grade",
        ],
        minMatches: 1,
      },
      {
        id: "sup_translation_auth",
        label: {
          en: "Certification, signature, or sworn English translation readiness",
          id: "Kesiapan legalisasi, tanda tangan, atau terjemahan tersumpah",
        },
        guidance: {
          en: "Ensure official stamps, registrar verification, or sworn English translation notes are present when required.",
          id: "Pastikan cap resmi, tanda tangan pejabat berwenang, atau terjemahan tersumpah tersedia bila disyaratkan.",
        },
        keywords: [
          "signed",
          "stamp",
          "cap",
          "certified",
          "sworn",
          "tersumpah",
          "translation",
          "terjemahan",
          "registrar",
          "dean",
          "dekan",
          "verified",
        ],
        minMatches: 1,
      },
    ],
    sampleDraft: {
      en: "OFFICIAL ACADEMIC TRANSCRIPT SUMMARY (CERTIFIED TRANSLATION)\nInstitution: Institut Teknologi Bandung (ITB), Indonesia\nDegree Awarded: Bachelor of Science in Civil Engineering (Issued August 2024)\nCumulative GPA: 3.76 / 4.00 scale across 144 credits.\nEnglish Test Reference: IELTS Academic Overall 7.5 (Listening 8.0, Reading 7.5, Writing 7.0, Speaking 7.5), issued February 2026.\nAuthentication: Signed and stamped by the Faculty Dean and University Registrar with sworn English translation attached.",
      id: "RINGKASAN TRANSKRIP AKADEMIK RESMI (TERJEMAHAN TERSUMPAH)\nInstitusi: Institut Teknologi Bandung (ITB), Indonesia\nGelar: Sarjana Teknik Sipil (Terbit Agustus 2024)\nIPK Kumulatif: 3.76 / skala 4.00 untuk 144 SKS.\nReferensi Skor Bahasa: IELTS Academic Overall 7.5 (Listening 8.0, Reading 7.5, Writing 7.0, Speaking 7.5), terbit Februari 2026.\nLegalisasi: Ditandatangani dan distempel Dekan Fakultas serta dilengkapi terjemahan tersumpah bahasa Inggris.",
    },
  };
}

export function getDocumentRubric(schemeId: string, docKey: string): DocumentRubric {
  const resolvedId = resolveSchemeRubricId(schemeId);
  const essaySpec =
    resolvedId !== "generic" && SCHEME_ESSAY_SPECS[resolvedId]
      ? SCHEME_ESSAY_SPECS[resolvedId]
      : GENERIC_ESSAY_SPEC;

  const category = classifyDocCategory(docKey);
  if (category === "cv") {
    return buildCvRubric(resolvedId, essaySpec.schemeName, docKey);
  }
  if (category === "reference") {
    return buildReferenceRubric(resolvedId, essaySpec.schemeName, docKey);
  }
  if (category === "supporting") {
    return buildSupportingRubric(resolvedId, essaySpec.schemeName, docKey);
  }

  return {
    schemeId: resolvedId,
    schemeName: essaySpec.schemeName,
    docCategory: "essay_plan",
    docKey,
    title: essaySpec.title,
    minWords: essaySpec.minWords,
    maxWords: essaySpec.maxWords,
    criteria: essaySpec.criteria,
    sampleDraft: essaySpec.sampleDraft,
  };
}

export function getSampleDraftForRubric(
  schemeId: string,
  docKey: string,
  lang: "en" | "id",
): string {
  const rubric = getDocumentRubric(schemeId, docKey);
  return rubric.sampleDraft[lang];
}
