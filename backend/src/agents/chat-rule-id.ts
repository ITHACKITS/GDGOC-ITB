/**
 * Indonesian renderings of the dataset rule statements that chat fact templates quote.
 *
 * The dataset (`data/dataset/rules.json`) stores English statements only. This table is keyed by the
 * exact English statement, so a statement that is edited in the dataset no longer matches and the
 * chat falls back to the English text instead of showing a stale translation. Numbers, dates, ids and
 * the `[VERIFY]` markers are copied verbatim; `tests/unit/chat-rule-id.test.ts` checks that every
 * number in a translation also appears in its English source.
 */

const PAIRS: ReadonlyArray<readonly [string, string]> = [
  [
    "Applicant must be an Indonesian citizen (WNI).",
    "Pelamar harus warga negara Indonesia (WNI).",
  ],
  [
    "Under criterion Umum, applicant age on 31 December of the registration year (2026-12-31) must be at most 35 for S2 or 40 for S3.",
    "Pada kriteria Umum, usia pelamar per 31 Desember tahun pendaftaran (2026-12-31) paling tinggi 35 tahun untuk S2 atau 40 tahun untuk S3.",
  ],
  [
    "For non-Umum criteria, maximum age on 2026-12-31 follows the LPDP criterion table (dosen tetap 42/47, CPNS/PNS 37/42, PNS fungsional 42/47, TNI/POLRI 40/45, Afirmasi Papua 47/50, Daerah Afirmasi 47/50, Prasejahtera 42, Disabilitas 42/47).",
    "Untuk kriteria non-Umum, usia maksimum per 2026-12-31 mengikuti tabel kriteria LPDP (dosen tetap 42/47, CPNS/PNS 37/42, PNS fungsional 42/47, TNI/POLRI 40/45, Afirmasi Papua 47/50, Daerah Afirmasi 47/50, Prasejahtera 42, Disabilitas 42/47).",
  ],
  [
    "S2 applicants must hold a D4 or S1 degree and not already hold an S2 degree; S3 applicants must hold an S2 degree and not already hold an S3 degree.",
    "Pelamar S2 harus bergelar D4 atau S1 dan belum bergelar S2; pelamar S3 harus bergelar S2 dan belum bergelar S3.",
  ],
  [
    "Under criterion Umum, prior IPK must be at least 3.00 for S2 or 3.25 for S3 on the 4.00 scale (or equivalent).",
    "Pada kriteria Umum, IPK jenjang sebelumnya minimal 3.00 untuk S2 atau 3.25 untuk S3 pada skala 4.00 (atau setara).",
  ],
  [
    "For non-Umum criteria (excluding Afirmasi Papua, which has no IPK floor), minimum IPK on the 4.00 scale follows the LPDP criterion table (TNI/POLRI S3 3.00; Daerah Afirmasi and Disabilitas 2.50 S2 / 3.00 S3; Prasejahtera 3.00).",
    "Untuk kriteria non-Umum (kecuali Afirmasi Papua, yang tidak memiliki batas minimal IPK), IPK minimal pada skala 4.00 mengikuti tabel kriteria LPDP (TNI/POLRI S3 3.00; Daerah Afirmasi dan Disabilitas 2.50 S2 / 3.00 S3; Prasejahtera 3.00).",
  ],
  [
    "Under criterion Umum, submit an accepted English test meeting the minimum score for domestic or overseas S2/S3 (unless waived by an Unconditional LoA).",
    "Pada kriteria Umum, kirimkan tes bahasa Inggris yang diterima dan memenuhi skor minimal untuk S2/S3 dalam negeri atau luar negeri (kecuali dibebaskan oleh LoA Unconditional).",
  ],
  [
    "Under criterion Umum, the language certificate must be no older than 2 years counted up to the cycle objection-results date (2026-09-22 for Tahap 2 2026, earliest date 2024-09-22).",
    "Pada kriteria Umum, sertifikat bahasa tidak boleh lebih lama dari 2 tahun, dihitung sampai tanggal hasil masa sanggah siklus (2026-09-22 untuk Tahap 2 2026, tanggal paling awal 2024-09-22).",
  ],
  [
    "An Unconditional Letter of Acceptance meeting LPDP rules waives the English test score and validity rules for any applicant.",
    "Letter of Acceptance Unconditional yang memenuhi aturan LPDP membebaskan pelamar mana pun dari aturan skor dan masa berlaku tes bahasa Inggris.",
  ],
  [
    "Prepare the 4 universally required LPDP SHARE documents: KTP, ijazah or SKL, official transcript, and commitment essay (1,500-2,000 words). Conditional items (foreign-degree equivalence, S3 research proposal, optional LoA) apply per applicant profile.",
    "Siapkan 4 dokumen LPDP SHARE yang wajib bagi semua pelamar: KTP, ijazah atau SKL, transkrip resmi, dan esai komitmen (1,500-2,000 kata). Dokumen bersyarat (penyetaraan ijazah luar negeri, proposal riset S3, LoA opsional) berlaku sesuai profil pelamar.",
  ],
  [
    "When applying with an Unconditional LoA, the letter must display full name, degree level, programme, and start date; conditions on sponsor funding, deposits due after final announcement, or physical documents are not accepted.",
    "Jika mendaftar dengan LoA Unconditional, surat harus memuat nama lengkap, jenjang gelar, program studi, dan tanggal mulai; syarat terkait pendanaan sponsor, deposit yang jatuh tempo setelah pengumuman akhir, atau dokumen fisik tidak diterima.",
  ],
  [
    "Recipients must commit to return to Indonesia and serve after graduation per LPDP rules (no specific duration is stated on official pages).",
    "Penerima wajib berkomitmen kembali ke Indonesia dan mengabdi setelah lulus sesuai aturan LPDP (tidak ada durasi spesifik yang tercantum di halaman resmi).",
  ],
  [
    "For non-Umum criteria, maximum age on 2026-12-31 follows the LPDP STEM criterion table (dosen tetap 42/47, CPNS/PNS 37/42, PNS fungsional 42/47, TNI/POLRI 40/45, Afirmasi Papua 47/50, Daerah Afirmasi 47/50, Prasejahtera 42, Disabilitas 42/47).",
    "Untuk kriteria non-Umum, usia maksimum per 2026-12-31 mengikuti tabel kriteria LPDP STEM (dosen tetap 42/47, CPNS/PNS 37/42, PNS fungsional 42/47, TNI/POLRI 40/45, Afirmasi Papua 47/50, Daerah Afirmasi 47/50, Prasejahtera 42, Disabilitas 42/47).",
  ],
  [
    "For non-Umum criteria (excluding Afirmasi Papua, which has no IPK floor), minimum IPK on the 4.00 scale follows the LPDP STEM criterion table (TNI/POLRI S3 3.00; Daerah Afirmasi and Disabilitas 2.50 S2 / 3.00 S3; Prasejahtera 3.00).",
    "Untuk kriteria non-Umum (kecuali Afirmasi Papua, yang tidak memiliki batas minimal IPK), IPK minimal pada skala 4.00 mengikuti tabel kriteria LPDP STEM (TNI/POLRI S3 3.00; Daerah Afirmasi dan Disabilitas 2.50 S2 / 3.00 S3; Prasejahtera 3.00).",
  ],
  [
    "Prepare the 4 universally required LPDP STEM documents: KTP, ijazah or SKL, official transcript, and commitment essay. Conditional items (foreign-degree equivalence, S3 research proposal, optional LoA) apply per applicant profile.",
    "Siapkan 4 dokumen LPDP STEM yang wajib bagi semua pelamar: KTP, ijazah atau SKL, transkrip resmi, dan esai komitmen. Dokumen bersyarat (penyetaraan ijazah luar negeri, proposal riset S3, LoA opsional) berlaku sesuai profil pelamar.",
  ],
  [
    "Applicant must be a citizen of a Chevening participating country (Indonesia is included) and reside in an ODA recipient country (automated check verifies citizenship; ODA residence country is self-checked).",
    "Pelamar harus warga negara dari negara peserta Chevening (Indonesia termasuk) dan berdomisili di negara penerima ODA (pemeriksaan otomatis memverifikasi kewarganegaraan; negara domisili ODA diperiksa sendiri oleh pelamar).",
  ],
  [
    "Applicant must not be a British or dual British citizen (exceptions apply for British Overseas Territories citizens and Hong Kong BN(O) holders).",
    "Pelamar tidak boleh berkewarganegaraan Inggris atau ganda Inggris (ada pengecualian untuk warga Wilayah Seberang Laut Inggris dan pemegang BN(O) Hong Kong).",
  ],
  [
    "Applicant must not be resident in the United Kingdom.",
    "Pelamar tidak boleh berdomisili di Inggris Raya.",
  ],
  [
    "Applicant must not be an employee, relative, or former employee (within 2 years of applications opening) of a UK government department, the British Council, or a partner UK university.",
    "Pelamar tidak boleh menjadi karyawan, kerabat, atau mantan karyawan (dalam 2 tahun sebelum pendaftaran dibuka) dari departemen pemerintah Inggris, British Council, atau universitas mitra di Inggris.",
  ],
  [
    "Applicant must not have previously studied in the UK under a UK government-funded scholarship (former Chevening fellows must wait 5 years after the fellowship).",
    "Pelamar tidak boleh pernah belajar di Inggris dengan beasiswa yang didanai pemerintah Inggris (mantan penerima Chevening harus menunggu 5 tahun setelah masa fellowship).",
  ],
  [
    "Undergraduate degree must be completed at least 2 years before the application deadline (default cycle cutoff 2024-10-06; alternative reading 2024-10-31 from Chevening quiz, [VERIFY]).",
    "Gelar sarjana harus sudah selesai paling lambat 2 tahun sebelum tenggat pendaftaran (batas siklus bawaan 2024-10-06; pembacaan alternatif 2024-10-31 dari kuis Chevening, [VERIFY]).",
  ],
  [
    "Applicant must have at least 2,800 hours of work experience over at least 24 months (up to 15 periods), acquired after completing the undergraduate degree (inclusion window parameterised [VERIFY]).",
    "Pelamar harus memiliki pengalaman kerja minimal 2,800 jam selama minimal 24 bulan (hingga 15 periode), diperoleh setelah menyelesaikan gelar sarjana (jendela penghitungan diparameterkan [VERIFY]).",
  ],
  [
    "Apply to three different accepted UK master's courses and obtain at least one unconditional offer by 2027-07-08 17:00 BST.",
    "Daftar ke tiga program magister Inggris berbeda yang diterima, dan peroleh minimal satu tawaran unconditional paling lambat 2027-07-08 17:00 BST.",
  ],
  [
    "Provide two reference letters (professional or academic; not friends or relatives) in English or with notarised translation.",
    "Sediakan dua surat rekomendasi (profesional atau akademik; bukan dari teman atau kerabat) dalam bahasa Inggris atau dengan terjemahan tersumpah.",
  ],
  [
    "Commit to return to your country of citizenship for at least 2 years after the award ends.",
    "Berkomitmen kembali ke negara asal kewarganegaraan selama minimal 2 tahun setelah beasiswa berakhir.",
  ],
  [
    "Applicant must be an Indonesian citizen (US citizenship and US permanent residency exclusions are checked in ful-disqualifiers; [VERIFY with AMINEF] garbled permanent-resident wording on page).",
    "Pelamar harus warga negara Indonesia (pengecualian kewarganegaraan AS dan residensi permanen AS diperiksa di ful-disqualifiers; [VERIFY with AMINEF] kalimat tentang penduduk tetap di halaman resmi kurang jelas).",
  ],
  [
    "Applicant must not be studying, residing, or working outside Indonesia at the time of application.",
    "Pelamar tidak boleh sedang belajar, berdomisili, atau bekerja di luar Indonesia pada saat mendaftar.",
  ],
  [
    "Applicant must not be pursuing another degree or holding another scholarship at the time of application.",
    "Pelamar tidak boleh sedang menempuh gelar lain atau menerima beasiswa lain pada saat mendaftar.",
  ],
  [
    "Applicant must not fall under AMINEF disqualifiers: US citizen or applicant for US permanent residency ([VERIFY with AMINEF] garbled wording on page); currently in a US programme; US government exchange within 3 years; criminal record (minor traffic excepted); local employee of US missions (or within 1 year); or employee, close family, or dependent of AMINEF, US Embassy, or State Department.",
    "Pelamar tidak boleh termasuk dalam kriteria diskualifikasi AMINEF: warga negara AS atau pemohon residensi permanen AS ([VERIFY with AMINEF] kalimat di halaman resmi kurang jelas); sedang mengikuti program di AS; mengikuti pertukaran pemerintah AS dalam 3 tahun terakhir; memiliki catatan kriminal (pelanggaran lalu lintas ringan dikecualikan); karyawan lokal perwakilan AS (atau dalam 1 tahun terakhir); atau karyawan, keluarga dekat, atau tanggungan AMINEF, Kedutaan Besar AS, atau Departemen Luar Negeri AS.",
  ],
  [
    "Applicant must hold an S1 degree with a minimum GPA of 3.0 on the 4.0 scale.",
    "Pelamar harus bergelar S1 dengan IPK minimal 3.0 pada skala 4.0.",
  ],
  [
    "Submit an accepted English test meeting the baseline score (TOEFL ITP 550, TOEFL iBT 80 or 4.0 on 1.0-6.0 scale, IELTS 6.5, or Duolingo 125; field-specific minimums vary [VERIFY]).",
    "Kirimkan tes bahasa Inggris yang diterima dan memenuhi skor dasar (TOEFL ITP 550, TOEFL iBT 80 atau 4.0 pada skala 1.0-6.0, IELTS 6.5, atau Duolingo 125; skor minimal per bidang berbeda-beda [VERIFY]).",
  ],
  [
    "English test certificate must be dated strictly less than 2 years before the planned submission date.",
    "Sertifikat tes bahasa Inggris harus bertanggal kurang dari 2 tahun sebelum tanggal pengiriman yang direncanakan.",
  ],
  [
    "Submit 3 reference letters from employers or lecturers (referees may upload up to 2 weeks after the application deadline).",
    "Kirimkan 3 surat rekomendasi dari atasan atau dosen (pemberi rekomendasi boleh mengunggah hingga 2 minggu setelah tenggat pendaftaran).",
  ],
  [
    "Applicant must express a firm commitment to return to Indonesia upon completion of the programme (no duration stated on the page).",
    "Pelamar harus menyatakan komitmen kuat untuk kembali ke Indonesia setelah program selesai (tidak ada durasi yang tercantum di halaman resmi).",
  ],
  [
    "Demonstrated leadership qualities and community service are expected (no minimum years of work experience stated).",
    "Diharapkan menunjukkan kualitas kepemimpinan dan pengabdian masyarakat (tidak ada minimal lama pengalaman kerja yang dinyatakan).",
  ],
  [
    "Applicant must be an Indonesian citizen residing in and applying from Indonesia (automated check verifies citizenship; physical residence in Indonesia is self-checked).",
    "Pelamar harus warga negara Indonesia yang berdomisili dan mendaftar dari Indonesia (pemeriksaan otomatis memverifikasi kewarganegaraan; domisili fisik di Indonesia diperiksa sendiri oleh pelamar).",
  ],
  [
    "Applicant must not be married or engaged to a person entitled to Australian or New Zealand citizenship or PR, applying for a visa to live in Australia, a recipient of a long-term Australia Awards scholarship in the previous 4 years, or currently serving military.",
    "Pelamar tidak boleh menikah atau bertunangan dengan orang yang berhak atas kewarganegaraan atau PR Australia atau Selandia Baru, sedang mengajukan visa untuk tinggal di Australia, penerima beasiswa jangka panjang Australia Awards dalam 4 tahun terakhir, atau sedang bertugas di militer.",
  ],
  [
    "Masters applicants must hold an undergraduate degree (D4 or S1); PhD applicants must hold a Masters degree (S2) and not an equal or higher degree at the same level.",
    "Pelamar Master harus bergelar sarjana (D4 atau S1); pelamar PhD harus bergelar Master (S2) dan belum memiliki gelar yang setara atau lebih tinggi pada jenjang yang sama.",
  ],
  [
    "Minimum GPA on the 4.0 scale depends on level and track: Masters GoI/Non-Targeted 2.9, ETG 2.75; PhD GoI/Non-Targeted 3.0, ETG 2.75 (table from 2027-intake page; confirm for 2028 [VERIFY]).",
    "IPK minimal pada skala 4.0 bergantung pada jenjang dan jalur: Master GoI/Non-Targeted 2.9, ETG 2.75; PhD GoI/Non-Targeted 3.0, ETG 2.75 (tabel dari halaman intake 2027; pastikan untuk 2028 [VERIFY]).",
  ],
  [
    "Submit an accepted English test (IELTS, TOEFL ITP, TOEFL iBT, or PTE Academic) meeting the minimum score for your level and track.",
    "Kirimkan tes bahasa Inggris yang diterima (IELTS, TOEFL ITP, TOEFL iBT, atau PTE Academic) dan memenuhi skor minimal untuk jenjang dan jalur kamu.",
  ],
  [
    "For the 2028 intake, English test result must be valid on 2028-01-01 with a 2-year window (earliest test date 2026-01-01; provider wording inferred as floor, [VERIFY] with AAI).",
    "Untuk intake 2028, hasil tes bahasa Inggris harus masih berlaku pada 2028-01-01 dengan jendela 2 tahun (tanggal tes paling awal 2026-01-01; redaksi penyelenggara ditafsirkan sebagai batas bawah, [VERIFY] dengan AAI).",
  ],
  [
    "Provide referee reports: 2 academic reports for Masters by Research or PhD; 1 academic and at least 1 other report for Masters by Coursework.",
    "Sediakan laporan pemberi rekomendasi: 2 laporan akademik untuk Master by Research atau PhD; 1 laporan akademik dan minimal 1 laporan lain untuk Master by Coursework.",
  ],
  [
    "Applicant must hold nationality of a country with diplomatic relations with Japan (Indonesia is included) and not hold Japanese nationality.",
    "Pelamar harus berkewarganegaraan dari negara yang memiliki hubungan diplomatik dengan Jepang (Indonesia termasuk) dan tidak berkewarganegaraan Jepang.",
  ],
  [
    "Applicant must not be military personnel or a military civilian employee on arrival or during payment, hold a non-approved overlapping scholarship, hold unrenounced dual Japanese nationality, or plan to hold a status other than Student.",
    "Pelamar tidak boleh berstatus personel militer atau pegawai sipil militer saat tiba di Jepang atau selama masa pembayaran, tidak boleh menerima beasiswa tumpang tindih yang tidak disetujui, tidak boleh memiliki kewarganegaraan ganda Jepang yang belum dilepas, atau berencana memiliki status selain Pelajar.",
  ],
  [
    "For the FY2027 cycle, applicant must be born on or after 1992-04-02 (under 35 on 2027-04-01).",
    "Untuk siklus FY2027, pelamar harus lahir pada atau setelah 1992-04-02 (berusia di bawah 35 tahun pada 2027-04-01).",
  ],
  [
    "Applicant must be a D4, S1, or S2 graduate, with proposed study field in the same group as the previous degree (field match is checked manually).",
    "Pelamar harus lulusan D4, S1, atau S2, dengan bidang studi yang diusulkan berada dalam kelompok yang sama dengan gelar sebelumnya (kesesuaian bidang diperiksa secara manual).",
  ],
  [
    "Final GPA of the previous degree must be at least 3.2 on the 4.0 scale (Embassy of Japan in Indonesia rule; global guidelines set no GPA floor).",
    "IPK akhir gelar sebelumnya minimal 3.2 pada skala 4.0 (aturan Kedutaan Besar Jepang di Indonesia; pedoman global tidak menetapkan batas minimal IPK).",
  ],
  [
    "Submit one accepted language score: TOEFL iBT 72, IELTS 5.5, TOEIC L&R 785, TOEIC S&W 310, or JLPT N2 (ETS-issued TOEFL/TOEIC; IELTS from Cambridge, British Council, IALF, or IDP; Duolingo not accepted).",
    "Kirimkan satu skor bahasa yang diterima: TOEFL iBT 72, IELTS 5.5, TOEIC L&R 785, TOEIC S&W 310, atau JLPT N2 (TOEFL/TOEIC diterbitkan ETS; IELTS dari Cambridge, British Council, IALF, atau IDP; Duolingo tidak diterima).",
  ],
  [
    "Language certificate must be issued on or after 2024-07-01 (Embassy of Japan in Indonesia fixed issue-date floor for FY2027).",
    "Sertifikat bahasa harus diterbitkan pada atau setelah 2024-07-01 (batas tanggal terbit tetap dari Kedutaan Besar Jepang di Indonesia untuk FY2027).",
  ],
  [
    "Prepare MEXT Research application packet: application form, research plan (at most 2 pages), transcripts, diploma, university/employer recommendations, and language certificate.",
    "Siapkan berkas pendaftaran MEXT Research: formulir pendaftaran, rencana riset (maksimal 2 halaman), transkrip, ijazah, rekomendasi dari universitas atau atasan, dan sertifikat bahasa.",
  ],
  [
    "Submit a doctor-signed MEXT health certificate.",
    "Kirimkan surat keterangan kesehatan MEXT yang ditandatangani dokter.",
  ],
  [
    "MEXT Research Scholarships carry no service bond ('tanpa ikatan dinas' per Embassy of Japan in Indonesia).",
    "Beasiswa MEXT Research tidak memiliki ikatan dinas ('tanpa ikatan dinas' menurut Kedutaan Besar Jepang di Indonesia).",
  ],
  [
    "Prior academic degrees should generally be no more than 6 years old at the planned application submission date.",
    "Gelar akademik sebelumnya pada umumnya tidak boleh lebih lama dari 6 tahun pada tanggal pengiriman aplikasi yang direncanakan.",
  ],
  [
    "Applicant must have at least 2 years of related professional experience acquired after the first academic degree by the planned submission date.",
    "Pelamar harus memiliki pengalaman profesional terkait minimal 2 tahun yang diperoleh setelah gelar akademik pertama pada tanggal pengiriman yang direncanakan.",
  ],
  [
    "Prior academic performance must be far above average (upper third of graduating class).",
    "Prestasi akademik sebelumnya harus jauh di atas rata-rata (sepertiga teratas dari angkatan lulusan).",
  ],
  [
    "Language certificate requirements are set per course (English or German; German-taught courses require B1 no older than 2 years plus a 6-month preparatory course).",
    "Persyaratan sertifikat bahasa ditetapkan per program (bahasa Inggris atau Jerman; program berbahasa Jerman mensyaratkan B1 yang tidak lebih lama dari 2 tahun ditambah kursus persiapan 6 bulan).",
  ],
  [
    "Minimum GPA of 3.0 on the 4.0 scale for LPDP-Australia Awards.",
    "IPK minimal 3.0 pada skala 4.0 untuk LPDP-Australia Awards.",
  ],
  [
    "Minimum IELTS score of 6.5 overall with no individual band below 6.0.",
    "Skor IELTS minimal 6.5 secara keseluruhan dan tidak ada band individual di bawah 6.0.",
  ],
  [
    "Applicant age must be at most 42 on 31 December of the application year.",
    "Usia pelamar paling tinggi 42 tahun per 31 Desember tahun pendaftaran.",
  ],
];

const BY_EN: ReadonlyMap<string, string> = new Map(PAIRS.map(([en, id]) => [en.trim(), id]));

/** Indonesian rendering of a dataset rule statement, or the English original when none is on file. */
export function statementForLang(statement: string, lang: "en" | "id"): string {
  const en = statement.trim();
  if (lang !== "id") return en;
  return BY_EN.get(en) ?? en;
}

/** True when an Indonesian rendering exists for this exact English statement. */
export function hasIdStatement(statement: string): boolean {
  return BY_EN.has(statement.trim());
}

/** Exposed for tests (coverage and number-parity checks). */
export const RULE_STATEMENT_PAIRS = PAIRS;
