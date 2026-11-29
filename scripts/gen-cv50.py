"""Generate 50 synthetic CV fixtures + truth.json into tests/fixtures/cv50/.

All people, universities, companies and contact data are fictional.
Truth rule: a field is non-null ONLY when the CV states it. Nothing inferred.

Run: python scripts/gen-cv50.py
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate,
    Frame,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

OUT = Path(__file__).resolve().parent.parent / "tests" / "fixtures" / "cv50"
FONT_DIR = Path("C:/Windows/Fonts")
SEED = 20261125

try:
    pdfmetrics.registerFont(TTFont("Arial", str(FONT_DIR / "arial.ttf")))
    pdfmetrics.registerFont(TTFont("Arial-Bold", str(FONT_DIR / "arialbd.ttf")))
    FONT, FONT_B = "Arial", "Arial-Bold"
except Exception:  # pragma: no cover
    FONT, FONT_B = "Helvetica", "Helvetica-Bold"

MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July",
             "August", "September", "October", "November", "December"]
MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli",
             "Agustus", "September", "Oktober", "November", "Desember"]

FIRST = ["Anindya", "Bagas", "Citra", "Dimas", "Eka", "Farhan", "Gita", "Hendra", "Intan",
         "Joko", "Kirana", "Laras", "Mahesa", "Nadia", "Oka", "Putri", "Raka", "Salsa",
         "Tara", "Utami", "Vino", "Wulan", "Yoga", "Zahra", "Arkan", "Bintang", "Cahya",
         "Danu", "Elok", "Fajar"]
LAST = ["Prameswari", "Kusumawardana", "Lintangsari", "Wiratama", "Handayani", "Sasmitaloka",
        "Purnamasidi", "Adiwijaya", "Maheswari", "Anggara", "Setiabudi", "Wicaksana",
        "Nirmala", "Pradipta", "Rahmawangi", "Santosaji", "Kartikasari", "Baskoro"]
UNIS_ID = ["Universitas Nusantara Bahari", "Institut Teknologi Kencana Raya",
           "Universitas Garuda Sakti", "Universitas Samudra Biru", "Institut Sains Lintang Pusaka",
           "Universitas Cendana Mahardika", "Politeknik Teknologi Arunika", "Universitas Tirta Kencana",
           "Universitas Mentari Nusa", "Universitas Lembayung Timur", "Institut Teknologi Wanua",
           "Universitas Sri Rajasa Utama"]
UNIS_FOREIGN = ["University of Northfield Bay", "Universiti Teknologi Seri Mutiara"]
CITIES = ["Surabaya", "Bandung", "Yogyakarta", "Malang", "Semarang", "Medan", "Makassar",
          "Bogor", "Depok", "Denpasar", "Palembang", "Balikpapan"]
MAJORS = [("Teknik Informatika", "Computer Science"), ("Teknik Elektro", "Electrical Engineering"),
          ("Akuntansi", "Accounting"), ("Ilmu Komunikasi", "Communication Studies"),
          ("Teknik Sipil", "Civil Engineering"), ("Manajemen", "Management"),
          ("Biologi", "Biology"), ("Hubungan Internasional", "International Relations"),
          ("Farmasi", "Pharmacy"), ("Statistika", "Statistics"), ("Arsitektur", "Architecture"),
          ("Teknik Kimia", "Chemical Engineering"), ("Sastra Inggris", "English Literature"),
          ("Ilmu Hukum", "Law"), ("Agribisnis", "Agribusiness"), ("Fisika", "Physics"),
          ("Teknik Industri", "Industrial Engineering"), ("Kesehatan Masyarakat", "Public Health")]
COMPANIES = ["PT Karya Cipta Digital", "PT Sinar Mulia Konsultan", "CV Bahtera Analitika",
             "PT Arunika Teknologi", "Lembaga Riset Cendekia", "PT Mitra Data Nusantara",
             "Yayasan Pendidikan Harapan Bangsa"]
TITLES = ["Software Engineer", "Data Analyst", "Consultant", "Researcher", "Lecturer",
          "Project Manager", "Financial Analyst", "Policy Analyst", "Marketing Specialist"]
SKILLS = ["Python, SQL, Excel", "Figma, Photoshop, Illustrator", "AutoCAD, SAP2000, Revit",
          "R, STATA, SPSS", "Public speaking, Leadership, Teamwork", "Java, React, Docker"]
DEST = {  # code: (en, id, regex-friendly label)
    "GB": ("the UK", "Inggris"), "AU": ("Australia", "Australia"), "JP": ("Japan", "Jepang"),
    "DE": ("Germany", "Jerman"), "US": ("the United States", "Amerika Serikat"),
    "NZ": ("New Zealand", "Selandia Baru"), "HU": ("Hungary", "Hungaria"),
    "KR": ("South Korea", "Korea Selatan"), "TR": ("Turkey", "Turki"),
}


# ---------------------------------------------------------------- spec building
def pick_balanced(rng: random.Random, counts: dict, total: int = 50) -> list:
    items = []
    for k, n in counts.items():
        items += [k] * n
    assert len(items) == total, (len(items), total)
    rng.shuffle(items)
    return items


def build_specs(rng: random.Random) -> list[dict]:
    fmts = pick_balanced(rng, {"pdf": 25, "docx": 12, "txt": 5, "md": 3, "imgpdf": 3, "png": 2})
    langs = pick_balanced(rng, {"en": 20, "id": 18, "mixed": 12})
    degrees = pick_balanced(rng, {"S1": 24, "S2": 18, "S3": 8})
    gpastyles = pick_balanced(rng, {"gpa4": 13, "ipk4": 13, "comma": 5, "cgpa": 4, "pct": 4, "ten": 3, "missing": 8})
    english = pick_balanced(rng, {"IELTS": 14, "TOEFL_IBT": 7, "TOEFL_ITP": 7, "PTE": 4, "DUOLINGO": 4,
                                  "none": 11, "trap": 3})
    objective = pick_balanced(rng, {"labeled": 28, "free": 8, "none": 14})
    dob = pick_balanced(rng, {"en_long": 6, "ttl_dmy": 6, "iso": 4, "id_long": 6, "us_long": 4,
                              "slash": 4, "none": 20})
    citizen = pick_balanced(rng, {"ID_en": 12, "ID_id": 12, "OTHER": 3, "none": 23})
    workstated = pick_balanced(rng, {"stated": 14, "null": 36})
    layouts = pick_balanced(rng, {"single": 22, "twocol": 14, "table": 14})
    specs = []
    for i in range(50):
        specs.append(dict(
            idx=i + 1, fmt=fmts[i], lang=langs[i], degree=degrees[i], gpastyle=gpastyles[i],
            english=english[i], objective=objective[i], dob=dob[i], citizen=citizen[i],
            workstated=workstated[i], layout=layouts[i],
        ))
    # Force a few deliberate edge cases (post-shuffle, keep counts approximately)
    specs[0].update(fmt="pdf", degree="S2", gpastyle="ipk4", citizen="ID_id", lang="id")   # two GPAs
    specs[1].update(fmt="pdf", gpastyle="missing", english="none")                          # missing GPA
    specs[2].update(fmt="docx", citizen="OTHER", lang="en")                                  # foreign national
    specs[3].update(fmt="pdf", citizen="OTHER", lang="en")                                   # foreign uni
    return specs


def fmt_date(rng, lang, y, m, d, style):
    if style == "en_long":
        return f"{d} {MONTHS_EN[m-1]} {y}", f"Date of Birth: {d} {MONTHS_EN[m-1]} {y}"
    if style == "us_long":
        return f"{MONTHS_EN[m-1]} {d}, {y}", f"Born: {MONTHS_EN[m-1]} {d}, {y}"
    if style == "id_long":
        return f"{d} {MONTHS_ID[m-1]} {y}", f"Tanggal Lahir: {d} {MONTHS_ID[m-1]} {y}"
    if style == "ttl_dmy":
        return f"{d:02d}-{m:02d}-{y}", f"TTL: {rng.choice(CITIES)}, {d:02d}-{m:02d}-{y}"
    if style == "iso":
        return f"{y}-{m:02d}-{d:02d}", f"DOB: {y}-{m:02d}-{d:02d}"
    if style == "slash":
        return f"{d:02d}/{m:02d}/{y}", f"Date of birth: {d:02d}/{m:02d}/{y}"
    raise ValueError(style)


def gpa_text(rng, style, lang):
    """Return (display, value_4scale_or_None)."""
    if style == "missing":
        return None, None
    if style in ("pct",):
        x = round(rng.uniform(78, 94), 1)
        return f"GPA: {x}/100", None
    if style == "ten":
        x = round(rng.uniform(7.4, 9.4), 1)
        return f"GPA: {x}/10", None
    v = round(rng.uniform(3.05, 3.98), 2)
    if style == "gpa4":
        return f"GPA: {v:.2f}/4.00", f"{v:.2f}"
    if style == "ipk4":
        return (f"IPK {v:.2f}" if lang != "en" else f"GPA {v:.2f}"), f"{v:.2f}"
    if style == "comma":
        s = f"{v:.2f}".replace(".", ",")
        return f"IPK: {s} / 4,00", f"{v:.2f}"
    if style == "cgpa":
        return f"CGPA: {v:.2f} out of 4.00", f"{v:.2f}"
    raise ValueError(style)


LEVEL_NAMES = {
    "S1": {"en": ["Bachelor of Science in", "Bachelor of Engineering in", "Bachelor's degree in"],
           "id": ["Sarjana (S1)", "S1"]},
    "S2": {"en": ["Master of Science in", "Master of Arts in", "Master's degree in"],
           "id": ["Magister (S2)", "S2"]},
    "S3": {"en": ["Doctor of Philosophy (PhD) in", "PhD in"], "id": ["Doktor (S3)", "S3"]},
}
LEVEL_YEARS = {"S1": 4, "S2": 2, "S3": 4}


def build_doc(spec: dict, rng: random.Random) -> tuple[dict, dict]:
    """Return (doc, truth_entry)."""
    lang = spec["lang"]
    L = (lambda en, idn: en if lang == "en" else idn if lang == "id" else rng.choice([en, idn]))
    foreign = spec["citizen"] == "OTHER" and spec["idx"] == 4
    name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
    email = f"{name.split()[0].lower()}.sample{spec['idx']:02d}@example.test"
    phone = f"+62 812-0000-{1000 + spec['idx']:04d}"
    city = rng.choice(CITIES) if not foreign else "Kuala Lumpur"
    level = spec["degree"]
    levels = ["S1"] + (["S2"] if level in ("S2", "S3") else []) + (["S3"] if level == "S3" else [])
    ongoing = level == "S1" and rng.random() < 0.35

    # birth year constrained by degree
    base_end = {"S1": rng.randint(2018, 2026), "S2": rng.randint(2021, 2026), "S3": rng.randint(2022, 2026)}[level]
    if ongoing:
        base_end = 2027
    span = sum(LEVEL_YEARS[x] for x in levels)
    by = base_end - span - 18 - rng.randint(0, 1)
    bm, bd = rng.randint(1, 12), rng.randint(1, 28)
    major_id, major_en = rng.choice(MAJORS)
    uni_pool = UNIS_FOREIGN if foreign else UNIS_ID
    if spec["citizen"] == "OTHER" and spec["idx"] == 3:
        uni_pool = UNIS_ID  # international student in Indonesian uni
    unis = [rng.choice(uni_pool) for _ in levels]
    if foreign and spec["idx"] == 4:
        unis = [UNIS_FOREIGN[1]] * len(levels)

    # GPAs
    entries = []
    gpa_vals = []
    year = base_end - span
    for lv, un in zip(levels, unis):
        y0, y1 = year, year + LEVEL_YEARS[lv]
        year = y1
        disp, val = gpa_text(rng, spec["gpastyle"], lang)
        if lv == "S3":
            disp, val = None, None  # doctoral programs rarely list GPA
        entries.append(dict(level=lv, uni=un, y0=y0, y1=y1, gpa_disp=disp, gpa_val=val))
        if val:
            gpa_vals.append(val)
    cur = lambda e: ongoing and e is entries[-1]

    # ----- education items (reverse chronological)
    edu_items = []
    sec = {}
    for e in reversed(entries):
        lv = e["level"]
        if lang == "en":
            lvl_word = rng.choice(LEVEL_NAMES[lv]["en"])
            mj = major_en
        elif lang == "id":
            lvl_word = rng.choice(LEVEL_NAMES[lv]["id"])
            mj = major_id
        else:
            lvl_word = rng.choice(LEVEL_NAMES[lv]["en"] + LEVEL_NAMES[lv]["id"])
            mj = rng.choice([major_en, major_id])
        end = f"{e['y1']}" if not cur(e) else L("Present (expected 2026)", "Sekarang")
        period = f"{e['y0']} - {end}"
        e["major"] = mj
        style = rng.choice("ABC")
        lines = []
        if style == "A":
            lines.append(f"{e['uni']}, {city}")
            lines.append(f"{lvl_word} {mj}" + (f" - {e['gpa_disp']}" if e["gpa_disp"] else ""))
        elif style == "B":
            lines.append(f"{lvl_word} {mj}")
            lines.append(e["uni"])
            if e["gpa_disp"]:
                lines.append(e["gpa_disp"])
        else:
            lines.append(f"{lvl_word} {mj}, {e['uni']}")
            if e["gpa_disp"]:
                lines.append(e["gpa_disp"])
        edu_items.append((period, lines))
    # high-school distractor
    if rng.random() < 0.4:
        hs = rng.choice([("SMA Negeri 3 Contoh", "Nilai rata-rata rapor 92.4"),
                         ("SMAN 1 Fiktif", "GPA: 3.95/4.00 (high school)"),
                         ("Sampoerna-style Academy", "Average grade 8.9/10")])
        edu_items.append((f"{entries[0]['y0']-3} - {entries[0]['y0']}", [hs[0], hs[1]]))
    tags = []
    if len(gpa_vals) > 1:
        tags.append("two_gpa")
    if len(edu_items) > len(entries):
        tags.append("highschool_gpa_distractor")
    # truth gpa
    gpa_truth = gpa_vals[-1] if gpa_vals else None
    if spec["gpastyle"] in ("pct", "ten"):
        tags.append("non4_gpa_scale")
    if spec["gpastyle"] == "missing":
        tags.append("missing_gpa")

    # ----- work
    jobs, derivable = [], 0
    n_jobs = {"S1": rng.randint(0, 2), "S2": rng.randint(1, 3), "S3": rng.randint(1, 3)}[level]
    if ongoing:
        n_jobs = min(n_jobs, 1)
    wy_end = min(2026, base_end)
    start = wy_end - span + (1 if True else 0)
    cur_year = max(2016, wy_end - 0)
    work_items = []
    wy_stated = None
    if n_jobs:
        yrs = [rng.randint(1, 3) for _ in range(n_jobs)]
        if ongoing:
            yrs = [1]
        t = 2026 - sum(yrs) - 0
        for yv in yrs:
            ts = rng.choice(["Intern", "Staff", "Senior", "Junior"]) if level == "S1" else rng.choice(TITLES)
            title = TITLES[rng.randrange(len(TITLES))] if level != "S1" else f"{ts} {rng.choice(TITLES)}"
            period = f"{MONTHS_EN[rng.randrange(12)][:3]} {t} - {MONTHS_EN[rng.randrange(12)][:3]} {t+yv}"
            work_items.append((period, [f"{title}, {rng.choice(COMPANIES)}",
                                        L("Delivered analytics dashboards and reports.",
                                          "Mengembangkan dasbor analitik dan laporan.")]))
            t += yv
            derivable += yv
        work_items.reverse()
    if spec["workstated"] == "stated" and n_jobs:
        wy_stated = max(1, derivable)
        wy_phrase = rng.choice([
            f"{wy_stated} years of work experience",
            f"{wy_stated}+ years of professional experience",
            f"pengalaman kerja {wy_stated} tahun" if lang != "en" else f"{wy_stated} years of professional experience",
        ])
        # regex-friendly Indonesian phrase placed as 'N tahun pengalaman kerja'
        if "pengalaman kerja" in wy_phrase:
            wy_phrase = f"{wy_stated} tahun pengalaman kerja"
    elif spec["workstated"] == "stated":
        # stated zero experience explicitly: leave to null (not numeric)
        wy_phrase = None
    else:
        wy_phrase = None

    # ----- english
    eng_truth, eng_line = None, None
    eg = spec["english"]
    if eg == "IELTS":
        o = rng.choice([5.5, 6.0, 6.5, 7.0, 7.5, 8.0])
        eng_truth = f"IELTS {o:.1f}"
        eng_line = rng.choice([
            f"IELTS Academic: {o:.1f} (Listening {o+0.5:.1f}, Reading {o:.1f}, Writing {max(o-0.5, 5):.1f}, Speaking {o:.1f})",
            f"IELTS {o:.1f} overall, taken {rng.choice(MONTHS_EN)} 2025",
            f"English proficiency: IELTS Academic {o:.1f}"])
    elif eg == "TOEFL_IBT":
        s = rng.randint(72, 112)
        eng_truth = f"TOEFL iBT {s}"
        eng_line = rng.choice([f"TOEFL iBT: {s}", f"TOEFL iBT {s}/120", f"Language: TOEFL iBT score {s}"])
        eng_line = eng_line.replace("score ", "")  # keep 'TOEFL iBT {n}'
    elif eg == "TOEFL_ITP":
        s = rng.randrange(450, 640, 3)
        eng_truth = f"TOEFL ITP {s}"
        eng_line = rng.choice([f"TOEFL ITP: {s}", f"TOEFL ITP {s} (institutional)", f"Skor TOEFL ITP {s}" if lang != "en" else f"TOEFL ITP {s}"])
    elif eg == "PTE":
        s = rng.randint(50, 80)
        eng_truth = f"PTE Academic {s}"
        eng_line = rng.choice([f"PTE Academic: {s}", f"PTE Academic {s} overall"])
    elif eg == "DUOLINGO":
        s = rng.randrange(105, 150, 5)
        eng_truth = f"Duolingo {s}"
        eng_line = rng.choice([f"Duolingo English Test: {s}", f"Duolingo English Test {s}"])
    elif eg == "trap":
        eng_truth = None
        eng_line = rng.choice([
            "English course: IELTS 6 weeks intensive preparation (no test taken yet)",
            "Planning to take IELTS in March 2027",
            "TOEFL preparation class, 40 hours, 2024 (certificate not yet issued)"])
        tags.append("english_trap")
    if eg == "none":
        eng_line = L("English: fluent (no formal test yet)", "Bahasa Inggris: aktif (belum ada tes resmi)") if rng.random() < 0.6 else None
    if eng_truth is None:
        tags.append("no_english_score")

    # ----- objective
    dest_code = degree_t = year_t = None
    obj_line = None
    ob = spec["objective"]
    if ob != "none":
        dest_code = rng.choice(list(DEST))
        degree_t = rng.choice(["Master", "Master", "PhD"]) if level != "S3" else "PhD"
        year_t = rng.choice([2027, 2028, 2029])
        den, did = DEST[dest_code]
        dword_en = "Master's" if degree_t == "Master" else "PhD"
        dword_id = "S2" if degree_t == "Master" else "S3"
        if ob == "labeled":
            if lang == "en":
                obj_line = rng.choice([
                    f"Study Objective: Applying for {degree_t} in {den} ({year_t} intake)",
                    f"Target Study: {dword_en} in {den}, {year_t}"])
            elif lang == "id":
                obj_line = rng.choice([
                    f"Tujuan Studi: Melanjutkan {dword_id} di {did} tahun {year_t}",
                    f"Rencana Studi: {dword_id} di {did} ({year_t})"])
            else:
                obj_line = f"Study Objective: {dword_id} program in {den}, {year_t} intake"
        else:
            obj_line = rng.choice([
                f"Career goal: pursue a {dword_en} degree in {den} starting {year_t}.",
                f"I aim to study {dword_id} di {did} pada {year_t}." if lang != "en" else
                f"I aim to continue to {dword_en} in {den} in {year_t}."])
            tags.append("objective_freeform")
    else:
        tags.append("no_objective")

    # ----- DOB
    birth_iso = None
    dob_line = None
    if spec["dob"] != "none":
        bdate_str, dob_line = fmt_date(rng, lang, by, bm, bd, spec["dob"])
        if lang == "id" and spec["dob"] == "en_long":
            dob_line = dob_line.replace("Date of Birth", "Tanggal Lahir")
        birth_iso = f"{by}-{bm:02d}-{bd:02d}"
    else:
        tags.append("no_dob")

    # ----- citizenship
    cit_truth, cit_line = None, None
    if spec["citizen"] == "ID_en":
        cit_truth, cit_line = "ID", "Citizenship: Indonesian"
    elif spec["citizen"] == "ID_id":
        cit_truth, cit_line = "ID", "Kewarganegaraan: WNI"
    elif spec["citizen"] == "OTHER":
        cit_truth, cit_line = "OTHER", f"Nationality: {rng.choice(['Malaysian', 'Timorese', 'Thai'])}"
        tags.append("non_indonesian")

    # ----- assemble sections
    summary_bits = []
    if wy_phrase:
        summary_bits.append(f"{rng.choice(['Dedicated', 'Motivated', 'Detail-oriented'])} applicant with {wy_phrase}."
                            if "tahun" not in wy_phrase else f"Profesional dengan {wy_phrase}.")
    if rng.random() < 0.25 and spec["gpastyle"] != "missing":
        summary_bits.append("Scholarship holder, maintained GPA 3.50 each semester to keep the award.")
        tags.append("gpa_distractor_summary")
    personal = [x for x in [dob_line, cit_line] if x]
    contact = [email, phone, f"{city}, " + ("Malaysia" if foreign else "Indonesia")]
    sections = []
    if summary_bits:
        sections.append(dict(key="summary", title=L("Profile", "Profil"), lines=summary_bits, side=False))
    sections.append(dict(key="edu", title=L("Education", "Pendidikan"), items=edu_items, side=False))
    if work_items:
        sections.append(dict(key="work", title=L("Work Experience", "Pengalaman Kerja"), items=work_items, side=False))
    if obj_line and ob == "labeled":
        sections.append(dict(key="obj", title=L("Study Objective", "Tujuan Studi"), lines=[obj_line], side=False))
    elif obj_line:
        sections.append(dict(key="obj", title=L("Career Goal", "Tujuan Karier"), lines=[obj_line], side=False))
    if personal:
        sections.append(dict(key="personal", title=L("Personal Details", "Data Pribadi"), lines=personal, side=True))
    lang_lines = [x for x in [eng_line, L("Bahasa Indonesia: native", "Bahasa Indonesia: bahasa ibu")] if x]
    sections.append(dict(key="lang", title=L("Language Proficiency", "Kemampuan Bahasa"), lines=lang_lines, side=True))
    sections.append(dict(key="skills", title=L("Skills", "Keahlian"), lines=[rng.choice(SKILLS)], side=True))
    sections.append(dict(key="awards", title=L("Awards", "Penghargaan"),
                         lines=[f"{rng.choice(['1st', '2nd', 'Finalist'])} place, National {major_en} Competition {rng.randint(2019, 2025)}",
                                f"Certificate issued {rng.randint(1,28):02d}/{rng.randint(1,12):02d}/{rng.randint(2020, 2025)}"], side=False))
    sections.append(dict(key="refs", title=L("References", "Referensi"),
                         lines=[f"Prof. {rng.choice(FIRST)} {rng.choice(LAST)}, {unis[-1]}, +62 811-0000-{rng.randint(1000, 9999)}",
                                "Available upon request"], side=False))

    doc = dict(name=name, contact=contact, sections=sections, lang=lang)

    top = entries[-1]
    uni_t = top["uni"]
    major_t = top["major"]
    truth = dict(
        gpa=gpa_truth, englishScore=eng_truth, degreeLevel=level, university=uni_t, major=major_t,
        citizenship=cit_truth, workYears=wy_stated if (wy_phrase and wy_stated) else None,
        destination=dest_code, degree=degree_t, startYear=year_t, birthDate=birth_iso,
    )
    meta = dict(format=spec["fmt"], layout=spec["layout"], lang=lang, tags=tags,
                gpaAcceptable=[v for v in gpa_vals],
                workYearsFromDates=derivable if n_jobs else 0,
                requiresOcr=spec["fmt"] in ("imgpdf", "png"),
                ongoingDegree=bool(ongoing), gpaStyle=spec["gpastyle"],
                universityAcceptable=[e["uni"] for e in entries],
                majorAcceptable=[e["major"] for e in entries])
    if ongoing:
        tags.append("ongoing_degree")
    return doc, dict(expected=truth, meta=meta)


# ---------------------------------------------------------------- renderers
def item_lines(sec):
    if "items" in sec:
        out = []
        for period, lines in sec["items"]:
            out.append((period, lines))
        return out
    return sec["lines"]


def render_txt(doc, md=False) -> str:
    out = []
    out.append(f"# {doc['name']}" if md else doc["name"].upper())
    out.append(" | ".join(doc["contact"]))
    out.append("")
    for s in doc["sections"]:
        out.append(f"## {s['title']}" if md else s["title"].upper())
        if "items" in s:
            for period, lines in s["items"]:
                if md:
                    out.append(f"**{lines[0]}** ({period})")
                    out += [f"- {x}" for x in lines[1:]]
                else:
                    out.append(f"{period}   {lines[0]}")
                    out += [f"   - {x}" for x in lines[1:]]
        else:
            out += [("- " + x) for x in s["lines"]]
        out.append("")
    return "\n".join(out)


def render_pdf(doc, path: Path, layout: str):
    ps = ParagraphStyle("b", fontName=FONT, fontSize=9.5, leading=12.5)
    hs = ParagraphStyle("h", fontName=FONT_B, fontSize=11.5, leading=14, spaceBefore=8, spaceAfter=3,
                        textColor=colors.HexColor("#1a3c6e"))
    ns = ParagraphStyle("n", fontName=FONT_B, fontSize=20, leading=24)
    esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    def deco(c, d):
        c.saveState()
        c.setFont(FONT, 8)
        c.drawString(18 * mm, A4[1] - 10 * mm, f"Curriculum Vitae - {doc['name']}")
        c.drawString(18 * mm, 9 * mm, f"{doc['name']}  |  {doc['contact'][0]}  |  Page {d.page}")
        c.restoreState()

    def sec_flow(sections, tbl):
        fl = []
        for s in sections:
            fl.append(Paragraph(esc(s["title"]).upper(), hs))
            if "items" in s:
                if tbl:
                    rows = [[Paragraph(esc(p), ps), [Paragraph(esc(x), ps) for x in ls]] for p, ls in s["items"]]
                    t = Table(rows, colWidths=[34 * mm, 135 * mm])
                    t.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"),
                                           ("GRID", (0, 0), (-1, -1), 0.3, colors.lightgrey)]))
                    fl.append(t)
                else:
                    for p, ls in s["items"]:
                        fl.append(Paragraph(f"<b>{esc(ls[0])}</b> &nbsp; <i>{esc(p)}</i>", ps))
                        for x in ls[1:]:
                            fl.append(Paragraph("&bull; " + esc(x), ps))
            else:
                for x in s["lines"]:
                    fl.append(Paragraph("&bull; " + esc(x), ps))
        return fl

    tmpl = BaseDocTemplate(str(path), pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
                           topMargin=18 * mm, bottomMargin=16 * mm, title="CV", author="Synthetic")
    W, H = A4
    if layout == "twocol":
        side_w = 58 * mm
        f1 = Frame(18 * mm, 16 * mm, side_w, H - 36 * mm, id="side", leftPadding=0, rightPadding=4)
        f2 = Frame(18 * mm + side_w + 4 * mm, 16 * mm, W - 36 * mm - side_w - 4 * mm, H - 36 * mm, id="main")
        tmpl.addPageTemplates([PageTemplate(id="2c", frames=[f1, f2], onPage=deco)])
        side = [s for s in doc["sections"] if s["side"]]
        main = [s for s in doc["sections"] if not s["side"]]
        flow = [Paragraph(esc(doc["name"]), ns), Spacer(1, 4)]
        flow += [Paragraph(esc(x), ps) for x in doc["contact"]]
        flow += sec_flow(side, False)
        from reportlab.platypus import FrameBreak
        flow.append(FrameBreak())
        flow += sec_flow(main, False)
    else:
        f = Frame(18 * mm, 16 * mm, W - 36 * mm, H - 36 * mm, id="f")
        tmpl.addPageTemplates([PageTemplate(id="1c", frames=[f], onPage=deco)])
        flow = [Paragraph(esc(doc["name"]), ns), Paragraph(esc(" | ".join(doc["contact"])), ps)]
        flow += sec_flow(doc["sections"], layout == "table")
    tmpl.build(flow)


def render_docx(doc, path: Path, layout: str):
    d = Document()
    st = d.styles["Normal"]
    st.font.name = "Calibri"
    st.font.size = Pt(10.5)
    sec0 = d.sections[0]
    sec0.header.paragraphs[0].text = f"Curriculum Vitae - {doc['name']}"
    sec0.footer.paragraphs[0].text = f"{doc['name']} | {doc['contact'][0]} | {doc['contact'][1]}"
    d.add_heading(doc["name"], 0)
    d.add_paragraph(" | ".join(doc["contact"]))

    def put(container, s, tbl):
        container.add_paragraph(s["title"].upper()).runs[0].bold = True
        if "items" in s:
            if tbl:
                t = container.add_table(rows=0, cols=2)
                t.style = "Table Grid"
                for p, ls in s["items"]:
                    r = t.add_row().cells
                    r[0].text = p
                    r[1].text = "\n".join(ls)
            else:
                for p, ls in s["items"]:
                    para = container.add_paragraph()
                    para.add_run(ls[0]).bold = True
                    para.add_run(f"  ({p})")
                    for x in ls[1:]:
                        container.add_paragraph(x, style="List Bullet")
        else:
            for x in s["lines"]:
                container.add_paragraph(x, style="List Bullet")

    if layout == "twocol":
        t = d.add_table(rows=1, cols=2)
        left, right = t.rows[0].cells
        for s in doc["sections"]:
            put(left if s["side"] else right, s, False)
    else:
        for s in doc["sections"]:
            put(d, s, layout == "table")
    d.save(str(path))


def render_image(doc, path_png: Path, seed: int):
    rng = random.Random(seed)
    W, H = 1240, 1754
    img = Image.new("L", (W, H), 250)
    dr = ImageDraw.Draw(img)
    fb = ImageFont.truetype(str(FONT_DIR / "arialbd.ttf"), 34)
    fh = ImageFont.truetype(str(FONT_DIR / "arialbd.ttf"), 26)
    fn = ImageFont.truetype(str(FONT_DIR / "arial.ttf"), 22)
    y = 60
    dr.text((70, y), doc["name"], font=fb, fill=20)
    y += 52
    dr.text((70, y), " | ".join(doc["contact"]), font=fn, fill=40)
    y += 46
    for s in doc["sections"]:
        dr.text((70, y), s["title"].upper(), font=fh, fill=30)
        y += 38
        rows = []
        if "items" in s:
            for p, ls in s["items"]:
                rows.append(f"{p}   {ls[0]}")
                rows += [f"   - {x}" for x in ls[1:]]
        else:
            rows = [f"- {x}" for x in s["lines"]]
        for r in rows:
            dr.text((90, y), r, font=fn, fill=35)
            y += 31
        y += 14
    img = img.rotate(rng.uniform(-0.8, 0.8), fillcolor=250, resample=Image.BICUBIC)
    # light noise to look scanned
    px = img.load()
    for _ in range(9000):
        px[rng.randrange(W), rng.randrange(H)] = rng.randint(150, 235)
    img.save(path_png)


def png_to_pdf(png: Path, pdf: Path):
    from reportlab.pdfgen import canvas
    c = canvas.Canvas(str(pdf), pagesize=A4)
    c.drawImage(str(png), 0, 0, width=A4[0], height=A4[1])
    c.save()


# ---------------------------------------------------------------- main
def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("cv*"):
        old.unlink()
    rng = random.Random(SEED)
    specs = build_specs(rng)
    truth = []
    for spec in specs:
        r = random.Random(SEED + spec["idx"])
        doc, t = build_doc(spec, r)
        cid = f"cv{spec['idx']:02d}"
        fmt = spec["fmt"]
        lay = spec["layout"]
        if fmt == "pdf":
            fname = f"{cid}.pdf"
            render_pdf(doc, OUT / fname, lay)
        elif fmt == "docx":
            fname = f"{cid}.docx"
            render_docx(doc, OUT / fname, lay)
        elif fmt == "txt":
            fname = f"{cid}.txt"
            (OUT / fname).write_text(render_txt(doc), encoding="utf-8")
        elif fmt == "md":
            fname = f"{cid}.md"
            (OUT / fname).write_text(render_txt(doc, md=True), encoding="utf-8")
        elif fmt == "imgpdf":
            fname = f"{cid}.pdf"
            tmp = OUT / f"{cid}.tmp.png"
            render_image(doc, tmp, SEED + spec["idx"])
            png_to_pdf(tmp, OUT / fname)
            tmp.unlink()
        else:
            fname = f"{cid}.png"
            render_image(doc, OUT / fname, SEED + spec["idx"])
        truth.append(dict(file=fname, **t))
    (OUT / "truth.json").write_text(json.dumps(truth, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {len(truth)} fixtures to {OUT}")


if __name__ == "__main__":
    sys.exit(main())
