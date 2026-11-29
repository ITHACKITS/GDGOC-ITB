"""Holdout-2 CV set (25 text/pdf/docx + 3 image-only) -> tests/fixtures/cv-holdout2/ and cv-holdout2-img/.

Written by the final QA pass, AFTER the W6 fixes, from phrase banks that were not used by gen-cv50.py or
gen-cv-holdout.py. Seeded (20261125) so it is reproducible. Nobody tunes against it: run once, report honestly.
All people are fictional (@example.test). Truth rule is identical to cv50: a field is non-null ONLY when the CV states it.

Run: python scripts/gen-cv-holdout2.py
"""
from __future__ import annotations

import importlib.util
import json
import random
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("gen_h1", HERE / "gen-cv-holdout.py")
h1 = importlib.util.module_from_spec(spec)
spec.loader.exec_module(h1)  # reuse renderers only

ROOT = HERE.parent / "tests" / "fixtures"
OUT = ROOT / "cv-holdout2"
OUT_IMG = ROOT / "cv-holdout2-img"
R = random.Random(20261125)

FIRST = ["Ahmad", "Putri", "Galih", "Mira", "Dimas", "Laras", "Fajar", "Nadia", "Rangga", "Sekar", "Ilham", "Tania", "Yoga", "Citra",
         "Bagas", "Hana", "Reza", "Kirana", "Teguh", "Alya", "Wahyu", "Dinda", "Farhan", "Intan", "Joko"]
LAST = ["Pranata", "Wibowo", "Lestari", "Hakim", "Maheswari", "Kusuma", "Saputra", "Ramadhani", "Nugraha", "Purnama", "Setiawan",
        "Anggara", "Prameswari", "Hidayat", "Cahyani", "Utomo", "Firmansyah", "Rahayu", "Siregar", "Mulyadi", "Kartika",
        "Syahputra", "Yulianti", "Basuki", "Wardhana"]
UNIS = ["Universitas Sriwijaya Utama", "Kalimaya Institute of Technology", "Politeknik Negeri Samudra", "Universitas Nusa Bahari",
        "Arunika University", "Institut Sains dan Teknologi Pelita", "University of Merapi", "Tirtayasa Polytechnic",
        "Universiti Teknologi Kencana", "Universitas Widyatama Mandiri", "Bumi Raya State University", "Institut Pertanian Cendana",
        "Universitas Katolik Santo Yosef", "Harapan Bangsa University", "Sekolah Tinggi Teknologi Mandala", "Universitas Islam Nusantara Raya",
        "Mahakarya University of Science", "Politeknik Elektronika Prima", "Universitas Gunung Agung", "Lintang Pusat Institute of Technology",
        "Universitas Brawijaya Timur", "Cakrawala Open University", "Institut Seni Nirwana", "Universitas Hang Lekir", "Trisula State University"]
MAJORS_EN = ["Civil Engineering", "Public Health", "Accounting", "Marine Science", "Computer Science", "Law", "Agribusiness",
             "Chemical Engineering", "Psychology", "Architecture", "English Literature", "Statistics", "Biotechnology"]
CITIES = ["Surabaya", "Makassar", "Yogyakarta", "Palembang", "Denpasar", "Pontianak", "Malang", "Padang", "Semarang"]
COUNTRIES = {"GB": ["the United Kingdom", "Britain", "Inggris"], "AU": ["Australia"], "DE": ["Germany", "Jerman"], "JP": ["Japan", "Jepang"],
             "US": ["the United States", "Amerika Serikat"], "NZ": ["New Zealand"], "KR": ["South Korea", "Korea Selatan"],
             "NL": ["the Netherlands", "Belanda"], "TR": ["Turkey"], "HU": ["Hungary"]}
MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
MONTHS_ID = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]

N = None


def truth(**k):
    base = dict(gpa=N, englishScore=N, degreeLevel=N, university=N, major=N, citizenship=N, workYears=N, destination=N, degree=N, startYear=N, birthDate=N)
    base.update(k)
    return base


CVS: list[dict] = []


def build(i: int, fmt: str, lang: str, layout: str = "single", traps: tuple[str, ...] = (), force: dict | None = None):
    f = force or {}
    name = f"{FIRST[i]} {LAST[i]}"
    en = lang == "en"
    uni = f.get("uni", UNIS[i])
    lvl = f.get("lvl", R.choice(["S1", "S1", "S2", "S2", "S3"]))
    major = R.choice(MAJORS_EN)
    t = truth(university=uni, degreeLevel=lvl, major=major)
    lines = [name, f"{name.split()[0].lower()}.{i}@example.test | {R.choice(CITIES)}", ""]
    ed: list[str] = []
    # --- GPA
    has_gpa = f.get("gpa", R.random() < 0.8)
    if has_gpa:
        g = f.get("gpa_val", f"{R.uniform(2.85, 3.98):.2f}")
        t["gpa"] = g
        gc = g.replace(".", ",")
        bank = ([f"Final CGPA: {g} / 4.00", f"Graduated with a grade point average of {g} (maximum 4.0)", f"Cumulative Grade Point: {g} out of 4",
                 f"GPA {g} on a 4-point scale"] if en else
                [f"IPK akhir {gc} (skala 4)", f"Nilai Rata-rata Kumulatif: {gc}/4,00", f"Lulus dengan IPK {gc} dari 4,00", f"Indeks Prestasi Kumulatif {gc}"])
        gpa_line = R.choice(bank)
    else:
        gpa_line = ""
    level_word = {"S1": ("Bachelor of", "Sarjana"), "S2": ("Master of", "Magister"), "S3": ("Doctor of Philosophy in", "Doktor")}[lvl]
    yr = R.randint(2016, 2024)
    if en:
        ed.append(f"{level_word[0]} {major}, {uni}, {yr - 4}-{yr}")
    else:
        ed.append(f"{level_word[1]} {major}, {uni}, lulus {yr}")
    if gpa_line:
        ed.append(gpa_line)
    if lvl in ("S2", "S3"):
        ed.append(f"Previous degree: Bachelor of {R.choice(MAJORS_EN)}, {R.choice(UNIS)}, GPA {R.uniform(2.9, 3.6):.2f}/4.00" if en else
                  f"Pendidikan sebelumnya: Sarjana {R.choice(MAJORS_EN)}, {R.choice(UNIS)}, IPK {R.uniform(2.9, 3.6):.2f}/4.00")
    if "hs_avg" in traps:
        ed.append("High school: SMA Negeri 3, final average grade 88.4 out of 100" if en else "SMA Negeri 3, nilai rata-rata rapor 88,4")
    # --- English test
    if f.get("eng", R.random() < 0.6):
        kind = R.choice(["ielts", "ibt", "itp", "duo", "pte"])
        if kind == "ielts":
            b = R.choice(["6.0", "6.5", "7.0", "7.5", "8.0"])
            t["englishScore"] = f"IELTS {b}"
            eng = R.choice([f"IELTS (Academic): overall {b}", f"IELTS Academic, Overall Band Score {b}, taken 2025"] if en else [f"Skor IELTS {b} (berlaku hingga 2027)", f"IELTS Academic nilai keseluruhan {b}"])
        elif kind == "ibt":
            s = R.choice([85, 92, 100, 106])
            t["englishScore"] = f"TOEFL iBT {s}"
            eng = f"TOEFL iBT total score: {s}" if en else f"Skor TOEFL iBT {s}"
        elif kind == "itp":
            s = R.choice([513, 547, 573])
            t["englishScore"] = f"TOEFL ITP {s}"
            eng = f"TOEFL ITP, score {s}" if en else f"Nilai TOEFL ITP: {s}"
        elif kind == "duo":
            s = R.choice([110, 120, 130])
            t["englishScore"] = f"Duolingo {s}"
            eng = f"Duolingo English Test result: {s}" if en else f"Duolingo English Test {s}"
        else:
            s = R.choice([60, 66, 72])
            t["englishScore"] = f"PTE Academic {s}"
            eng = f"PTE Academic: {s}" if en else f"PTE Academic skor {s}"
        ed.append("")
        ed.append(("English proficiency: " if en else "Kemampuan bahasa Inggris: ") + eng)
    if "prep" in traps:
        ed.append("Completed a six-week IELTS preparation course (target band 7.0) at a language centre." if en else "Mengikuti kursus persiapan TOEFL (target skor 550).")
    # --- identity block
    ident: list[str] = []
    if f.get("cit", R.random() < 0.55):
        if R.random() < 0.8:
            t["citizenship"] = "ID"
            ident.append(R.choice(["Nationality: Indonesian", "Citizen of Indonesia (WNI)"] if en else ["Kewarganegaraan: WNI", "Warga negara Indonesia"]))
        else:
            t["citizenship"] = "OTHER"
            ident.append(R.choice(["Nationality: Malaysian", "Citizen of Vietnam", "Nationality: Filipino"]))
    if f.get("dob", R.random() < 0.5):
        d, m, y = R.randint(1, 28), R.randint(1, 12), R.randint(1993, 2003)
        t["birthDate"] = f"{y}-{m:02d}-{d:02d}"
        style = R.choice(["iso", "long", "ttl"])
        if style == "iso":
            ident.append(f"DOB: {y}-{m:02d}-{d:02d}")
        elif style == "long":
            ident.append(f"Date of Birth: {d} {MONTHS_EN[m - 1]} {y}" if en else f"Tanggal lahir: {d} {MONTHS_ID[m - 1]} {y}")
        else:
            ident.append(f"Tempat/Tanggal Lahir: {R.choice(CITIES)}, {d} {MONTHS_ID[m - 1]} {y}")
    # --- work
    work: list[str] = []
    if f.get("work", R.random() < 0.4):
        n = R.randint(1, 9)
        t["workYears"] = str(n)
        work.append(R.choice([f"Professional experience totalling {n} years in the public and private sector.", f"{n} years of full-time work experience."] if en else [f"Pengalaman kerja: {n} tahun", f"Total {n} tahun pengalaman profesional."]))
    if "ref" in traps:
        work.append("Referee: Prof. Rina Sutopo, phone 0812-5550-1928, available 10 May 2024 to 2 June 2024.")
    # --- plan
    plan: list[str] = []
    if f.get("plan", R.random() < 0.55):
        code = R.choice(list(COUNTRIES))
        cname = R.choice(COUNTRIES[code]) if en else COUNTRIES[code][-1]
        deg = R.choice(["Master", "PhD"])
        sy = R.randint(2027, 2029)
        t.update(destination=code, degree=deg, startYear=sy)
        if en:
            plan.append(R.choice([f"Target: {'a Master' + chr(39) + 's programme' if deg == 'Master' else 'PhD research'} in {cname}, intake {sy}.",
                                  f"I intend to apply for {'a Master' + chr(39) + 's degree' if deg == 'Master' else 'a doctoral programme'} in {cname} starting {sy}."]))
        else:
            plan.append(f"Rencana studi: {'S2' if deg == 'Master' else 'S3'} di {cname}, mulai {sy}.")
    if "req" in traps:
        plan.append("Seeking scholarships that require a minimum GPA of 3.50 and an IELTS score of 6.5 or equivalent." if en else
                    "Mencari beasiswa dengan syarat IPK minimal 3,50 dan IELTS 6,5.")
    if "dean" in traps:
        ed.append("Dean's List every semester (GPA above 3.80)." if en else "Penghargaan Dean's List (IPK di atas 3,80).")
    sect = {
        "ed": [("Education" if en else "Pendidikan")] + ed,
        "id": [("Personal details" if en else "Data pribadi")] + ident if ident else [],
        "wk": [("Experience" if en else "Pengalaman")] + work if work else [],
        "pl": [("Plans" if en else "Rencana")] + plan if plan else [],
    }
    order = ["id", "ed", "wk", "pl"]
    R.shuffle(order)
    for k in order:
        if not sect[k]:
            continue
        lines.append("# " + sect[k][0])
        lines += sect[k][1:]
        lines.append("")
    body = "\n".join(lines).strip("\n")
    CVS.append(dict(fmt=fmt, layout=layout, tags=[lang] + list(traps), truth=t, body=body, meta={}))
    return CVS[-1]


plan_fmt = ["txt", "docx", "pdf", "txt", "pdf", "docx", "txt", "pdf", "docx", "txt", "pdf", "docx", "txt",
            "pdf", "docx", "txt", "pdf", "docx", "txt", "pdf", "docx", "txt", "pdf", "docx", "txt"]
plan_lang = ["en"] * 15 + ["id"] * 10
R.shuffle(plan_lang)
traps_by_i = {1: ("req",), 4: ("prep",), 7: ("hs_avg",), 10: ("dean",), 13: ("ref",), 16: ("req", "dean"), 19: ("prep", "ref"), 22: ("hs_avg", "req")}
layouts = {}
for i in range(25):
    lay = layouts.get(i, "single")
    if lay != "single" and plan_fmt[i] == "txt":
        plan_fmt[i] = "pdf"
    build(i, plan_fmt[i], plan_lang[i], lay, traps_by_i.get(i, ()))
# two short real-world PDFs (the old "<30 words is a scan" failure)
CVS[5]["body"] = f"{CVS[5]['body'].splitlines()[0]}\n{UNIS[5]} - S1 Teknik Informatika, IPK 3,64\nIELTS 6.5"
CVS[5]["fmt"] = "pdf"
CVS[5]["layout"] = "single"
CVS[5]["truth"] = truth(university=UNIS[5], degreeLevel="S1", gpa="3.64", englishScore="IELTS 6.5")
CVS[11]["body"] = f"{CVS[11]['body'].splitlines()[0]}\nMaster of Science, {UNIS[11]}, GPA 3.71/4.00"
CVS[11]["fmt"] = "pdf"
CVS[11]["layout"] = "single"
CVS[11]["truth"] = truth(university=UNIS[11], degreeLevel="S2", gpa="3.71")


def image_cv(text: str, path: Path):
    from PIL import Image, ImageDraw, ImageFont
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 26)
    except Exception:
        font = ImageFont.load_default()
    lines = [ln.lstrip("# ") for ln in text.split("\n")]
    img = Image.new("RGB", (1240, 70 + 40 * len(lines)), "white")
    dr = ImageDraw.Draw(img)
    for n, ln in enumerate(lines):
        dr.text((60, 40 + 40 * n), ln, fill="black", font=font)
    img.save(path)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    OUT_IMG.mkdir(parents=True, exist_ok=True)
    for d in (OUT, OUT_IMG):
        for old in d.iterdir():
            old.unlink()
    tr = []
    for i, c in enumerate(CVS, 1):
        fname = f"k{i:02d}.{c['fmt']}"
        p = OUT / fname
        {"pdf": h1.render_pdf, "docx": h1.render_docx, "txt": h1.render_txt}[c["fmt"]](c, p)
        tr.append(dict(file=fname, expected=c["truth"], meta=dict(format=c["fmt"], layout=c["layout"], lang=c["tags"][0], tags=c["tags"], requiresOcr=False)))
    (OUT / "truth.json").write_text(json.dumps(tr, indent=1, ensure_ascii=False), encoding="utf-8")
    imgs = []
    for j, idx in enumerate([0, 2, 9], 1):
        c = CVS[idx]
        fname = f"ki{j}.png"
        image_cv(c["body"], OUT_IMG / fname)
        imgs.append(dict(file=fname, expected=c["truth"], meta=dict(format="png", layout="single", lang=c["tags"][0], tags=c["tags"] + ["image"], requiresOcr=True)))
    (OUT_IMG / "truth.json").write_text(json.dumps(imgs, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"wrote {len(CVS)} CVs to {OUT} and {len(imgs)} images to {OUT_IMG}")


if __name__ == "__main__":
    main()
