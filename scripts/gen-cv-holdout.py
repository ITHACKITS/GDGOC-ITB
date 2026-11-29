"""Hand-authored HOLDOUT CV set (25) -> tests/fixtures/cv-holdout/ + truth.json.

Purpose: detect overfitting of the extractor to scripts/gen-cv50.py templates.
Written independently of that generator: different phrasings, section names, layouts,
adversarial traps (requirements vs achievements, preparation courses, non-4 scales,
unusual institution names, ALL CAPS, label/value tables). All people are fictional.
Truth rule is identical to cv50: a field is non-null ONLY when the CV states it.

Run: python scripts/gen-cv-holdout.py
Markup in body: "# Title" heading, "- " bullet, "A || B" table row (layout=table),
"===" line splits left/right column (layout=twocol).
"""
from __future__ import annotations

import json
from pathlib import Path

from docx import Document
from docx.shared import Pt
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

OUT = Path(__file__).resolve().parent.parent / "tests" / "fixtures" / "cv-holdout"
try:
    pdfmetrics.registerFont(TTFont("Arial", "C:/Windows/Fonts/arial.ttf"))
    pdfmetrics.registerFont(TTFont("Arial-Bold", "C:/Windows/Fonts/arialbd.ttf"))
    F, FB = "Arial", "Arial-Bold"
except Exception:
    F, FB = "Helvetica", "Helvetica-Bold"

N = None
SEP = "\n===\n"


def T(gpa=N, eng=N, lvl=N, uni=N, major=N, cit=N, work=N, dest=N, deg=N, year=N, dob=N):
    return dict(gpa=gpa, englishScore=eng, degreeLevel=lvl, university=uni, major=major,
                citizenship=cit, workYears=work, destination=dest, degree=deg, startYear=year, birthDate=dob)


CVS = []


def cv(fmt, layout, tags, truth, body, **meta):
    CVS.append(dict(fmt=fmt, layout=layout, tags=tags, truth=truth, body=body.strip("\n"), meta=meta))


cv("txt", "single", ["en", "free_objective"], T("3.72", "IELTS 7.0", "S1", "Tarumaya State University", "Informatics", "ID", N, "DE", "Master", 2028, "2001-03-03"), """
RIZKI ALAMSYAH
rizki.h@example.test | Bandung

# Background
Born 3 March 2001 in Bandung. I hold Indonesian citizenship.

# Education
Tarumaya State University - BSc Informatics, 2019 to 2023
Cumulative GPA: 3.72 (scale of 4.0)

# Languages
IELTS Academic overall band score of 7.0 (January 2025)

# Plans
Planning to read for an MSc in Germany from autumn 2028.
""")

cv("docx", "single", ["id", "cum_laude", "free_objective"], T("3.81", "TOEFL ITP 563", "S1", "Institut Teknologi Candrakirana", "Teknik Mesin", "ID", N, "JP", "Master", 2027, "2000-08-12"), """
Dewi Anggraini
dewi.h@example.test

# Data Diri
Lahir di Medan, 12 Agustus 2000. Kewarganegaraan: Warga Negara Indonesia.

# Riwayat Pendidikan
Sarjana Teknik (S.T.) Teknik Mesin, Institut Teknologi Candrakirana, lulus 2022 dengan predikat Cum Laude.
Indeks Prestasi Kumulatif 3,81 dari skala 4,00.

# Kemampuan Bahasa
Skor TOEFL ITP 563 (Desember 2024).

# Rencana
Berencana melanjutkan studi magister di Jepang pada 2027.
""")

cv("pdf", "twocol", ["en", "two_degrees", "exp_years", "free_objective"], T("3.45", "PTE Academic 71", "S2", "Wanagiri College of Engineering", "Electrical Engineering", N, 3, "AU", "PhD", 2029, N), """
Bayu Santoso
bayu.h@example.test
# Skills
- Power systems, MATLAB
- Embedded C
- PTE Academic overall score 71
===
# Education
Wanagiri College of Engineering - MEng Electrical Engineering, 2022-2024. GPA 3.45/4.00.
Bayu Institute of Technology - BEng Electrical Engineering, 2018-2022. GPA 3.20/4.00.
# Experience
Over 3 years of industry experience in grid automation.
# Aspirations
Aspiring to pursue doctoral research in Australia, 2029.
""")

cv("txt", "single", ["mixed", "unusual_institution", "exp_years"], T("3.58", "Duolingo 125", "S2", "Sekolah Tinggi Manajemen Sinar", "Manajemen", N, 8, N, N, N, N), """
SITI NURHALIZA
Pendidikan Terakhir: S2 Magister Manajemen - Sekolah Tinggi Manajemen Sinar (IPK 3.58)
Pendidikan Sebelumnya: S1 Akuntansi - Universitas Garuda Sakti (IPK 3.30)

Summary: 8 tahun pengalaman profesional di bidang keuangan.
English: Duolingo English Test 125
""")

cv("docx", "single", ["en", "highschool_trap", "english_course_trap"], T("3.88", N, "S1", "University of Tarumaya", "Law"), """
Anton Wibisono

# Education
University of Tarumaya - Bachelor of Law (LLB), 2018-2022. Final GPA 3.88 / 4.00.
SMA Negeri 8 - high school, final exam average 94.2.

# Languages
Currently enrolled in an IELTS preparation course (6 weeks); exam booked for 2027.
""")

cv("pdf", "single", ["id", "ongoing_degree"], T("3.64", "IELTS 7.5", "S1", "Universitas Negeri Wanagiri", "Pendidikan Biologi", "ID"), """
Maya Kartika
WNI

# Pendidikan
Mahasiswa semester 7, S1 Pendidikan Biologi, Universitas Negeri Wanagiri. IPK sementara 3.64.

# Sertifikasi
Skor IELTS: 7,5
""")

cv("txt", "single", ["en", "non4_scale"], T(N, "TOEFL iBT 98", "S1", "Pasifika Coastal University", "Marine Biology"), """
Hadi Prakoso

Education
BSc Marine Biology, Pasifika Coastal University (2017-2021)
GPA: 8.4 out of 10

Test scores
TOEFL iBT total 98
""")

cv("docx", "single", ["en", "phd", "exp_years"], T("3.90", "TOEFL iBT 110", "S3", "Pasifika National University", "Marine Science", N, 6), """
Dr. candidate Lina Hartono

# Academic record
PhD in Marine Science, Pasifika National University, 2021-present.
MSc Oceanography, Candrakirana Agricultural Institute, 2017-2019, GPA 3.90/4.00.

# Profile
6 years of professional experience in coastal research.
TOEFL iBT 110.
""")

cv("pdf", "single", ["en", "requirement_trap"], T("3.47", N, "S1", "Tirta Nusa University", "Chemical Engineering"), """
Gilang Pramudya

# Profile
Seeking scholarships that require a minimum GPA of 3.00 and IELTS 6.5 or equivalent.

# Education
Tirta Nusa University - Bachelor of Engineering, Chemical Engineering, 2019-2023.
Grade point average 3.47 out of 4.00.
""")

cv("txt", "single", ["en", "achievement_trap"], T("3.76", "IELTS 6.5", "S1", "Mentari Pusaka University", "Economics"), """
Ratna Sekar

EDUCATION
- Mentari Pusaka University, B.Econ, 2018-2022
- Dean's List (GPA above 3.8) for 4 semesters
- Overall GPA: 3.76

ENGLISH
- IELTS Overall 6.5 (L 7.0, R 7.0, W 6.0, S 6.0)
""")

cv("docx", "single", ["id", "foreign_national"], T("3.29", N, "S1", "Universitas Cendekia Nusa", "Ilmu Komunikasi", "OTHER"), """
Joaquim da Costa

# Biodata
Kewarganegaraan: Timor Leste

# Pendidikan
S1 Ilmu Komunikasi, Universitas Cendekia Nusa, 2019-2023. IPK 3,29.
""")

cv("pdf", "single", ["en", "foreign_national", "malay_uni"], T("3.55", N, "S1", "Universiti Sains Kinabalu Raya", "Accountancy", "OTHER"), """
Aisyah Binti Rahman

Nationality: Malaysian

Education
Bachelor of Accountancy, Universiti Sains Kinabalu Raya, 2018-2022. CGPA 3.55/4.00.
""")

cv("txt", "single", ["en", "bullets", "free_objective", "two_degrees"], T("3.50", "Duolingo 115", "S2", "Northfield Coastal University", "Statistics", N, N, "GB", "PhD", 2028), """
Fikri Ramadhan

- MSc Statistics, Northfield Coastal University, 2021-2023
- GPA - 3.50 / 4.00
- BSc Mathematics, Garuda Sakti University, 2017-2021, GPA 3.35
- Duolingo English Test: 115
- My plan: a PhD in the UK, beginning in 2028.
""")

cv("docx", "table", ["en", "label_table"], T("3.67", "TOEFL iBT 104", "S2", "Wanagiri College of Engineering", "Public Policy", "ID", N, N, N, N, "1997-02-14"), """
Nadia Putri
Date of birth || 14/02/1997
Citizen of || Indonesia
Highest degree || Master of Public Policy, Wanagiri College of Engineering, GPA 3.67 on a 4-point scale
English || TOEFL iBT 104
""")

cv("pdf", "single", ["id", "ttl", "doctoral_goal"], T("3.92", "TOEFL iBT 101", "S2", "Universitas Lembayung Raya", "Teknik Kimia", N, N, "KR", "PhD", 2029, "1996-05-05"), """
Bimo Aditya

TTL: Surabaya, 5 Mei 1996

# Pendidikan
S2 Teknik Kimia, Universitas Lembayung Raya, IPK : 3.92

# Bahasa
TOEFL iBT: 101

# Tujuan
Tujuan: studi doktoral (S3) di Korea Selatan, mulai tahun 2029.
""")

cv("txt", "single", ["en", "no_gpa_honours"], T(N, "IELTS 8.0", "S1", "Tarumaya State University", "English Literature"), """
Clara Wijaya

Bachelor of Arts (Hons) English Literature, Tarumaya State University, 2017-2021.
Graduated with First Class Honours.
IELTS 8.0
""")

cv("docx", "table", ["mixed", "two_degrees", "order_reversed"], T("3.74", N, "S2", "Institut Pertanian Candrakirana", "Agronomi"), """
Master of Science (S2) Agronomi || Institut Pertanian Candrakirana, 2020-2022, IPK 3.74
Sarjana (S1) Agribisnis || Universitas Tirta Kencana, 2016-2020, IPK 3.40
""")

cv("pdf", "single", ["en", "reference_phone_trap", "exp_years"], T("3.30", "IELTS 6.0", "S1", "Bayu Institute of Technology", "Civil Engineering", N, 5), """
Wahyu Setiawan

# Education
Bayu Institute of Technology, BEng Civil Engineering, 2015-2019, GPA 3.30/4.00

# Experience
Total experience: 5 years in site engineering.

# Test
IELTS 6.0

# References
Dr. A. Nugraha, phone 021-5551234, available 2024-2026
""")

cv("txt", "single", ["id", "all_caps"], T("3.45", "IELTS 6.0", "S1", "UNIVERSITAS NEGERI WANAGIRI", "ILMU KOMUNIKASI", "ID"), """
ANDINI PERMATA

PENDIDIKAN
SARJANA (S1) ILMU KOMUNIKASI - UNIVERSITAS NEGERI WANAGIRI
IPK: 3,45

BAHASA INGGRIS
IELTS: 6.0

KEWARGANEGARAAN: INDONESIA
""")

cv("docx", "single", ["en", "one_decimal_gpa", "free_objective"], T("3.80", "TOEFL ITP 550", "S1", "Bayu Institute of Technology", "Physics", N, N, "NZ", "Master", 2027), """
Farhan Maulana

# Education
Bayu Institute of Technology, Bachelor of Science in Physics.
Final grade point average of 3.8 out of 4.

# English
TOEFL ITP 550

# Goals
Intends to apply for a Master's programme in New Zealand for 2027.
""")

cv("pdf", "table", ["mixed", "label_table"], T("3.61", "PTE Academic 65", "S2", "Universitas Tirta Bahari", "Teknik Elektro"), """
Highest education || S2 - Teknik Elektro, Universitas Tirta Bahari (IPK 3.61)
English || PTE Academic 65
""")

cv("txt", "single", ["en", "page_noise"], T("3.20", "IELTS 5.5", "S1", "Candrakirana Polytechnic University", "Mechatronics"), """
Page 1 of 2
Eko Santoso

     Education
     Candrakirana Polytechnic University      BEng Mechatronics     2016 - 2020
     GPA 3.20 / 4.00

Page 2 of 2
     IELTS 5.5
""")

cv("docx", "single", ["en", "requirement_trap", "gpa_scholarship_condition"], T("3.62", N, "S1", "Lintang Pusaka University", "Architecture"), """
Salma Azzahra

# Education
Lintang Pusaka University, Bachelor of Architecture, 2018-2022. GPA: 3.62
A scholarship from the foundation required a GPA of 3.5 or higher, which I maintained.
""")

cv("pdf", "single", ["id", "free_objective"], T("3.55", "TOEFL iBT 90", "S1", "Universitas Mentari Pusaka", "Hukum", N, N, "HU", "Master", 2028), """
Rafi Hidayat

# Pendidikan
S1 Hukum, Universitas Mentari Pusaka, 2018-2022. IPK 3.55.
Skor TOEFL iBT 90.

# Rencana
Saya berencana kuliah S2 di Hungaria pada tahun 2028 melalui beasiswa.
""")

cv("txt", "single", ["en", "minimal"], T("3.15", N, "S1", "Northfield Coastal University", "Physics", "ID"), """
BSc Physics, Northfield Coastal University, 2018-2022, CGPA 3.15/4.00
Nationality: Indonesian
""")


# ---------------------------------------------------------------- renderers
def split_cols(body: str):
    parts = body.split(SEP)
    if len(parts) == 2:
        return parts[0].strip("\n"), parts[1].strip("\n")
    return body, ""


def render_pdf(c, path: Path):
    n = ParagraphStyle("n", fontName=F, fontSize=10, leading=13)
    h = ParagraphStyle("h", fontName=FB, fontSize=12, leading=15, spaceBefore=6)
    doc = SimpleDocTemplate(str(path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm)

    def flow(text):
        out = []
        for ln in text.split("\n"):
            if ln.startswith("# "):
                out.append(Paragraph(ln[2:], h))
            elif ln.strip() == "":
                out.append(Spacer(1, 4))
            else:
                out.append(Paragraph(ln.replace("&", "&amp;").replace("<", "&lt;"), n))
        return out

    if c["layout"] == "twocol":
        l, r = split_cols(c["body"])
        t = Table([[flow(l), flow(r)]], colWidths=[60 * mm, 110 * mm])
        t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP")]))
        doc.build([t])
    elif c["layout"] == "table":
        rows, rest = [], []
        for ln in c["body"].split("\n"):
            if " || " in ln:
                a, b = ln.split(" || ", 1)
                rows.append([Paragraph(a, n), Paragraph(b, n)])
            else:
                rest.append(ln)
        story = flow("\n".join(rest))
        t = Table(rows, colWidths=[45 * mm, 125 * mm])
        t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.5, (0.6, 0.6, 0.6)), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        doc.build(story + [Spacer(1, 6), t])
    else:
        doc.build(flow(c["body"]))


def render_docx(c, path: Path):
    d = Document()
    d.styles["Normal"].font.size = Pt(10.5)
    rows, text = [], []
    for ln in c["body"].replace(SEP, "\n").split("\n"):
        if c["layout"] == "table" and " || " in ln:
            rows.append(ln.split(" || ", 1))
        else:
            text.append(ln)
    for ln in text:
        if ln.startswith("# "):
            d.add_heading(ln[2:], level=2)
        elif ln.startswith("- "):
            d.add_paragraph(ln[2:], style="List Bullet")
        elif ln.strip():
            d.add_paragraph(ln)
    if rows:
        t = d.add_table(rows=0, cols=2)
        t.style = "Table Grid"
        for a, b in rows:
            cells = t.add_row().cells
            cells[0].text, cells[1].text = a, b
    d.save(str(path))


def render_txt(c, path: Path):
    body = c["body"].replace(SEP, "\n").replace(" || ", ": ")
    path.write_text(body.replace("# ", "") + "\n", encoding="utf-8")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.iterdir():
        old.unlink()
    truth = []
    for i, c in enumerate(CVS, 1):
        fname = f"h{i:02d}.{c['fmt']}"
        p = OUT / fname
        {"pdf": render_pdf, "docx": render_docx, "txt": render_txt}[c["fmt"]](c, p)
        truth.append(dict(file=fname, expected=c["truth"],
                          meta=dict(format=c["fmt"], layout=c["layout"], lang="en", tags=c["tags"], requiresOcr=False,
                                    **c["meta"])))
    (OUT / "truth.json").write_text(json.dumps(truth, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {len(CVS)} holdout CVs to {OUT}")


if __name__ == "__main__":
    main()
