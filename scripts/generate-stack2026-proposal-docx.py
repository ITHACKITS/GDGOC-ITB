"""Generate the editable Word / Google Docs (.docx) version of the
STACK 2026 Semifinal Proposal for Overseas (Team digendongtitut).

Outputs byte-identical .docx files to:
  - docs/Proposal_Overseas_Digendongtitut.docx
  - docs/reference/Proposal_Overseas_Digendongtitut.docx
"""

from __future__ import annotations

import shutil
import zipfile
from pathlib import Path
from typing import Iterable, Sequence, Tuple, Union

from docx import Document
from docx.enum.section import WD_ORIENT
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn
from docx.shared import Mm, Pt, RGBColor

ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT / ".claude" / "handoff" / "stack-2026-proposal" / "docx-assets"
OUT_DOCS = ROOT / "docs" / "Proposal_Overseas_Digendongtitut.docx"
OUT_REF = ROOT / "docs" / "reference" / "Proposal_Overseas_Digendongtitut.docx"

# Palette (Overseas Maritime)
NAVY = RGBColor(0x0D, 0x25, 0x3F)
HARBOUR = RGBColor(0x07, 0x11, 0x1F)
OCEAN = RGBColor(0x1B, 0x6C, 0xA8)
TEAL = RGBColor(0x14, 0x7A, 0x6F)
INK = RGBColor(0x1E, 0x29, 0x3B)
MUTED = RGBColor(0x47, 0x55, 0x69)

HEX_HDR = "D7E8F9"
HEX_HDR_SOFT = "E8F1FB"
HEX_KEY = "F4F8FD"
HEX_NOTE_BG = "F5F9FE"
HEX_NOTE_BORDER = "BFD7F0"
HEX_TINT_BG = "F8FBFF"
HEX_WARM_BG = "FDFBF5"
HEX_WARM_BORDER = "E2D5B5"
HEX_BORDER = "94A3B8"
HEX_CODE_BG = "EFF5FB"

# Segment type: plain str OR (text, style_flags)
# style_flags characters: 'b' bold, 'i' italic, 'c' code, 'o' ocean color, 'n' navy color, 'm' muted
Segment = Union[str, Tuple[str, str]]


def set_cell_shading(cell, fill_hex: str) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)


def set_cell_margins(cell, top: int = 55, bottom: int = 55, left: int = 90, right: int = 90) -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for side, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{side}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_cell_borders(cell, color: str = HEX_BORDER, sz: str = "4", val: str = "single") -> None:
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = OxmlElement("w:tcBorders")
    for edge in ("top", "left", "bottom", "right"):
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), val)
        el.set(qn("w:sz"), sz)
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)
        tcBorders.append(el)
    tcPr.append(tcBorders)


def set_table_borders(table, color: str = HEX_BORDER, sz: str = "4", val: str = "single") -> None:
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'  <w:top w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:left w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:bottom w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:right w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:insideH w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f'  <w:insideV w:val="{val}" w:sz="{sz}" w:space="0" w:color="{color}"/>'
        f"</w:tblBorders>"
    )
    tblPr.append(borders)


def set_table_borderless(table) -> None:
    set_table_borders(table, color="FFFFFF", sz="0", val="none")


def set_row_cant_split(row) -> None:
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:cantSplit"))


def set_row_header(row) -> None:
    trPr = row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:tblHeader"))


def set_para_bottom_border(paragraph, color: str = "D7E8F9", sz: str = "8") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        f'  <w:bottom w:val="single" w:sz="{sz}" w:space="3" w:color="{color}"/>'
        f"</w:pBdr>"
    )
    pPr.append(pBdr)


def set_para_top_border(paragraph, color: str = "C8DFF4", sz: str = "6") -> None:
    pPr = paragraph._p.get_or_add_pPr()
    pBdr = parse_xml(
        f'<w:pBdr {nsdecls("w")}>'
        f'  <w:top w:val="single" w:sz="{sz}" w:space="3" w:color="{color}"/>'
        f"</w:pBdr>"
    )
    pPr.append(pBdr)


def set_run_shading(run, fill_hex: str) -> None:
    rPr = run._r.get_or_add_rPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:color="auto" w:fill="{fill_hex}"/>')
    rPr.append(shd)


def add_page_number_field(paragraph, font_pt: float = 8.5, color: RGBColor = NAVY) -> None:
    r_begin = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")
    r_begin._r.append(fld_begin)

    r_instr = paragraph.add_run()
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = " PAGE "
    r_instr._r.append(instr)

    r_sep = paragraph.add_run()
    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")
    r_sep._r.append(fld_sep)

    r_num = paragraph.add_run("1")
    r_num.font.name = "Google Sans"
    r_num.font.size = Pt(font_pt)
    r_num.font.bold = True
    r_num.font.color.rgb = color

    r_end = paragraph.add_run()
    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")
    r_end._r.append(fld_end)


def append_segments(
    paragraph,
    segments: Sequence[Segment],
    font_pt: float = 9.0,
    default_color: RGBColor = INK,
) -> None:
    for seg in segments:
        if isinstance(seg, str):
            text, flags = seg, ""
        else:
            text, flags = seg
        run = paragraph.add_run(text)
        if "c" in flags:
            run.font.name = "Google Sans Mono"
            run.font.size = Pt(max(font_pt - 0.6, 6.5))
            run.font.color.rgb = NAVY
            set_run_shading(run, HEX_CODE_BG)
        else:
            run.font.name = "Google Sans"
            run.font.size = Pt(font_pt)
            if "o" in flags:
                run.font.color.rgb = OCEAN
            elif "n" in flags:
                run.font.color.rgb = NAVY
            elif "m" in flags:
                run.font.color.rgb = MUTED
            elif "t" in flags:
                run.font.color.rgb = TEAL
            else:
                run.font.color.rgb = default_color
        if "b" in flags:
            run.bold = True
        if "i" in flags:
            run.italic = True


def add_para(
    container,
    segments: Sequence[Segment],
    font_pt: float = 9.0,
    align=WD_ALIGN_PARAGRAPH.JUSTIFY,
    space_before: float = 0,
    space_after: float = 4,
    line_spacing: float = 1.22,
    keep_with_next: bool = False,
    default_color: RGBColor = INK,
):
    p = container.add_paragraph()
    p.alignment = align
    pf = p.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after = Pt(space_after)
    pf.line_spacing = line_spacing
    pf.keep_with_next = keep_with_next
    append_segments(p, segments, font_pt=font_pt, default_color=default_color)
    return p


def add_h1(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(2)
    pf.space_after = Pt(4)
    pf.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Google Sans"
    r.font.size = Pt(13)
    r.font.bold = True
    r.font.color.rgb = NAVY
    set_para_bottom_border(p, color="D7E8F9", sz="10")


def add_h2(doc: Document, text: str) -> None:
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(6)
    pf.space_after = Pt(3)
    pf.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Google Sans"
    r.font.size = Pt(10.2)
    r.font.bold = True
    r.font.color.rgb = OCEAN


def add_note_box(
    doc: Document,
    paragraphs_segments: Sequence[Sequence[Segment]],
    bg: str = HEX_NOTE_BG,
    border: str = HEX_NOTE_BORDER,
    font_pt: float = 8.4,
) -> None:
    tbl = doc.add_table(rows=1, cols=1)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    cell = tbl.cell(0, 0)
    cell.width = Mm(172)
    set_cell_shading(cell, bg)
    set_cell_borders(cell, color=border, sz="6", val="single")
    set_cell_margins(cell, top=80, bottom=80, left=120, right=120)
    set_row_cant_split(tbl.rows[0])

    for idx, segs in enumerate(paragraphs_segments):
        p = cell.paragraphs[0] if idx == 0 else cell.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        pf = p.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(3 if idx < len(paragraphs_segments) - 1 else 0)
        pf.line_spacing = 1.2
        append_segments(p, segs, font_pt=font_pt)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(3)


def add_mlaku_table(
    doc: Document,
    headers: Sequence[str],
    rows: Sequence[Sequence[Sequence[Segment]]],
    col_widths_mm: Sequence[float],
    font_pt: float = 7.8,
    header_bg: str = HEX_HDR,
    key_col_zero: bool = True,
) -> None:
    tbl = doc.add_table(rows=len(rows) + 1, cols=len(headers))
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borders(tbl, color=HEX_BORDER, sz="4")

    # Header row
    hdr_row = tbl.rows[0]
    set_row_header(hdr_row)
    set_row_cant_split(hdr_row)
    for c_idx, h_text in enumerate(headers):
        cell = hdr_row.cells[c_idx]
        cell.width = Mm(col_widths_mm[c_idx])
        cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
        set_cell_shading(cell, header_bg)
        set_cell_margins(cell, top=55, bottom=55, left=80, right=80)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.14
        r = p.add_run(h_text)
        r.font.name = "Google Sans"
        r.font.size = Pt(font_pt)
        r.font.bold = True
        r.font.color.rgb = NAVY

    # Body rows
    for r_idx, row_data in enumerate(rows):
        row = tbl.rows[r_idx + 1]
        set_row_cant_split(row)
        for c_idx, cell_segs in enumerate(row_data):
            cell = row.cells[c_idx]
            cell.width = Mm(col_widths_mm[c_idx])
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            if key_col_zero and c_idx == 0:
                set_cell_shading(cell, HEX_KEY)
            set_cell_margins(cell, top=48, bottom=48, left=80, right=80)
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.15
            append_segments(
                p,
                cell_segs,
                font_pt=font_pt,
                default_color=NAVY if (key_col_zero and c_idx == 0) else INK,
            )

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(3)


def add_card_grid(
    doc: Document,
    cards: Sequence[Tuple[str, Sequence[Sequence[Segment]], str, str]],
    font_pt: float = 7.8,
) -> None:
    """Render 2 or 3 equal-width clean rounded-feel cards side-by-side."""
    cols = len(cards)
    gap_mm = 3.0
    card_w = (172.0 - gap_mm * (cols - 1)) / cols
    total_cols = cols * 2 - 1

    tbl = doc.add_table(rows=1, cols=total_cols)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borderless(tbl)
    set_row_cant_split(tbl.rows[0])

    for i, (title, paras, bg, border) in enumerate(cards):
        c_idx = i * 2
        cell = tbl.cell(0, c_idx)
        cell.width = Mm(card_w)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
        set_cell_shading(cell, bg)
        set_cell_borders(cell, color=border, sz="4", val="single")
        set_cell_margins(cell, top=65, bottom=65, left=90, right=90)

        p0 = cell.paragraphs[0]
        p0.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p0.paragraph_format.space_before = Pt(0)
        p0.paragraph_format.space_after = Pt(3)
        r_t = p0.add_run(title)
        r_t.font.name = "Google Sans"
        r_t.font.size = Pt(font_pt + 0.5)
        r_t.font.bold = True
        r_t.font.color.rgb = NAVY

        for j, segs in enumerate(paras):
            p = cell.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            pf = p.paragraph_format
            pf.space_before = Pt(0)
            pf.space_after = Pt(2.2 if j < len(paras) - 1 else 0)
            pf.line_spacing = 1.16
            append_segments(p, segs, font_pt=font_pt)

        if i < cols - 1:
            gap_cell = tbl.cell(0, c_idx + 1)
            gap_cell.width = Mm(gap_mm)
            set_cell_margins(gap_cell, top=0, bottom=0, left=0, right=0)

    spacer = doc.add_paragraph()
    spacer.paragraph_format.space_before = Pt(0)
    spacer.paragraph_format.space_after = Pt(3)


def add_figure(
    doc: Document,
    img_name: str,
    caption_segments: Sequence[Segment],
    width_mm: float = 170.0,
) -> None:
    img_path = ASSETS_DIR / img_name
    if not img_path.exists():
        raise FileNotFoundError(f"Missing rendered DOCX asset: {img_path}")

    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(2)
    p_img.paragraph_format.space_after = Pt(2)
    p_img.paragraph_format.keep_with_next = True
    p_img.add_run().add_picture(str(img_path), width=Mm(width_mm))

    add_para(
        doc,
        caption_segments,
        font_pt=7.8,
        align=WD_ALIGN_PARAGRAPH.CENTER,
        space_before=0,
        space_after=5,
        line_spacing=1.16,
        default_color=MUTED,
    )


def build_cover_page(doc: Document) -> None:
    # Top sweeping ocean-wave banner
    p_wave = doc.add_paragraph()
    p_wave.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_wave.paragraph_format.space_before = Pt(0)
    p_wave.paragraph_format.space_after = Pt(6)
    p_wave.add_run().add_picture(str(ASSETS_DIR / "cover-wave-banner.png"), width=Mm(172))

    # Kicker
    add_para(
        doc,
        [("STACK 2026 Semifinal Proposal · Case 1: Smarter Campus and Learning", "bn")],
        font_pt=10.2,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        space_before=2,
        space_after=10,
    )

    # 2-column borderless hero layout: editable left metadata + right overlapping medallions
    tbl = doc.add_table(rows=1, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    tbl.autofit = False
    set_table_borderless(tbl)
    set_row_cant_split(tbl.rows[0])

    left = tbl.cell(0, 0)
    right = tbl.cell(0, 1)
    left.width = Mm(104)
    right.width = Mm(68)
    left.vertical_alignment = WD_ALIGN_VERTICAL.TOP
    right.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    set_cell_margins(left, top=40, bottom=40, left=0, right=100)
    set_cell_margins(right, top=0, bottom=0, left=40, right=0)

    # Left: Compass emblem + brand lockup
    p_brand = left.paragraphs[0]
    p_brand.paragraph_format.space_before = Pt(4)
    p_brand.paragraph_format.space_after = Pt(8)
    p_brand.add_run().add_picture(str(ASSETS_DIR / "overseas-compass.png"), width=Mm(16))
    r_sp = p_brand.add_run("   OVERSEAS")
    r_sp.font.name = "Google Sans"
    r_sp.font.size = Pt(14)
    r_sp.font.bold = True
    r_sp.font.color.rgb = NAVY

    # Title
    p_title = left.add_paragraph()
    p_title.paragraph_format.space_before = Pt(4)
    p_title.paragraph_format.space_after = Pt(10)
    p_title.paragraph_format.line_spacing = 1.18
    r_t = p_title.add_run(
        "Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner"
    )
    r_t.font.name = "Google Sans"
    r_t.font.size = Pt(19.5)
    r_t.font.bold = True
    r_t.font.color.rgb = NAVY
    set_para_bottom_border(p_title, color="147A6F", sz="12")

    # Clean non-boxed Team Identity Block
    add_para(
        left,
        [("Team ", "bn"), ("digendongtitut", "bc"), (":", "bn")],
        font_pt=10.5,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        space_before=8,
        space_after=4,
    )
    members = [
        [("Arya Bisma Putra Refman ", ""), ("(Leader)", "io")],
        [("Ica Zika Hamizah", "")],
        [("Ni'mah Fauziyyah Atok", "")],
        [("Aditya Reza Daffansyah", "")],
    ]
    for m_segs in members:
        add_para(
            left,
            m_segs,
            font_pt=10.0,
            align=WD_ALIGN_PARAGRAPH.LEFT,
            space_before=0,
            space_after=2.5,
        )

    add_para(
        left,
        [("Repository: ", "bn"), ("https://github.com/ITHACKITS/GDGOC-ITB", "c")],
        font_pt=8.8,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        space_before=10,
        space_after=3,
    )
    add_para(
        left,
        [("Theme: ", "bn"), ('"Agent of the Ocean: Vibing Beyond the Code"', "i")],
        font_pt=8.8,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        space_before=0,
        space_after=3,
    )
    add_para(
        left,
        [("Snapshot: ", "bn"), ("2026.11.20-seed", "c"), (" · SHA-256 ", ""), ("9084f564", "c"), (" · 184/184 Tests", "")],
        font_pt=8.8,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        space_before=0,
        space_after=10,
    )
    add_para(
        left,
        [("GDGoC ITB · STACK 2026 · Bandung, 2026", "bn")],
        font_pt=9.8,
        align=WD_ALIGN_PARAGRAPH.LEFT,
        space_before=4,
        space_after=0,
    )

    # Right: Dual overlapping circular medallions graphic
    p_med = right.paragraphs[0]
    p_med.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    p_med.paragraph_format.space_before = Pt(0)
    p_med.paragraph_format.space_after = Pt(0)
    p_med.add_run().add_picture(str(ASSETS_DIR / "cover-medallions.png"), width=Mm(66))

    # Bottom harbour-navy year & badge strip
    sp = doc.add_paragraph()
    sp.paragraph_format.space_before = Pt(22)
    sp.paragraph_format.space_after = Pt(0)

    ft = doc.add_table(rows=1, cols=2)
    ft.alignment = WD_TABLE_ALIGNMENT.CENTER
    ft.autofit = False
    set_table_borderless(ft)
    c_year = ft.cell(0, 0)
    c_badge = ft.cell(0, 1)
    c_year.width = Mm(52)
    c_badge.width = Mm(120)
    set_cell_shading(c_year, "07111F")
    set_cell_shading(c_badge, "F4F8FD")
    set_cell_borders(c_badge, color="C8DFF4", sz="4")
    set_cell_margins(c_year, top=90, bottom=90, left=120, right=120)
    set_cell_margins(c_badge, top=90, bottom=90, left=140, right=120)
    c_year.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    c_badge.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    py = c_year.paragraphs[0]
    py.alignment = WD_ALIGN_PARAGRAPH.CENTER
    py.paragraph_format.space_before = Pt(0)
    py.paragraph_format.space_after = Pt(0)
    ry1 = py.add_run("YEAR  ")
    ry1.font.name = "Google Sans"
    ry1.font.size = Pt(8.5)
    ry1.font.bold = True
    ry1.font.color.rgb = RGBColor(0x93, 0xC5, 0xFD)
    ry2 = py.add_run("2026")
    ry2.font.name = "Google Sans"
    ry2.font.size = Pt(18)
    ry2.font.bold = True
    ry2.font.color.rgb = RGBColor(0x5B, 0xB5, 0xE5)

    pb = c_badge.paragraphs[0]
    pb.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    pb.paragraph_format.space_before = Pt(0)
    pb.paragraph_format.space_after = Pt(0)
    append_segments(
        pb,
        [
            ("OVERSEAS", "bn"),
            ("  |  ", "m"),
            ("STACK 2026 · GDGoC ITB", "bo"),
            ("\nCover Page (Excluded from 10-Page Content Limit per Handbook p. 12)", "im"),
        ],
        font_pt=8.4,
    )

    doc.add_page_break()


def configure_document() -> Document:
    doc = Document()

    sec = doc.sections[0]
    sec.orientation = WD_ORIENT.PORTRAIT
    sec.page_width = Mm(210)
    sec.page_height = Mm(297)
    sec.top_margin = Mm(17)
    sec.bottom_margin = Mm(16)
    sec.left_margin = Mm(19)
    sec.right_margin = Mm(19)
    sec.header_distance = Mm(8)
    sec.footer_distance = Mm(8)
    sec.different_first_page_header_footer = True

    normal = doc.styles["Normal"]
    normal.font.name = "Google Sans"
    normal.font.size = Pt(9.2)
    normal.font.color.rgb = INK

    # Interior Header (pages 2-14)
    hdr = sec.header
    htbl = hdr.add_table(rows=1, cols=2, width=Mm(172))
    htbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    htbl.autofit = False
    set_table_borderless(htbl)
    hl, hr = htbl.cell(0, 0), htbl.cell(0, 1)
    hl.width, hr.width = Mm(72), Mm(100)
    set_cell_margins(hl, top=0, bottom=40, left=0, right=0)
    set_cell_margins(hr, top=0, bottom=40, left=0, right=0)
    hl.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    hr.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    pl = hl.paragraphs[0]
    pl.paragraph_format.space_after = Pt(0)
    pl.add_run().add_picture(str(ASSETS_DIR / "overseas-compass.png"), width=Mm(6.5))
    r_w = pl.add_run("  OVERSEAS")
    r_w.font.name = "Google Sans"
    r_w.font.size = Pt(9.0)
    r_w.font.bold = True
    r_w.font.color.rgb = NAVY

    pr = hr.paragraphs[0]
    pr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    pr.paragraph_format.space_after = Pt(0)
    append_segments(
        pr,
        [("STACK 2026 · Case 1: Smarter Campus and Learning", "bo"), ("  |  Team digendongtitut", "m")],
        font_pt=7.8,
    )
    # Thin ocean divider below header
    p_line = hdr.paragraphs[0]
    p_line.paragraph_format.space_before = Pt(0)
    p_line.paragraph_format.space_after = Pt(0)
    set_para_bottom_border(p_line, color="C8DFF4", sz="6")

    # Interior Footer (pages 2-14)
    ftr = sec.footer
    pf = ftr.paragraphs[0]
    pf.alignment = WD_ALIGN_PARAGRAPH.CENTER
    pf.paragraph_format.space_before = Pt(2)
    pf.paragraph_format.space_after = Pt(0)
    set_para_top_border(pf, color="C8DFF4", sz="6")
    append_segments(
        pf,
        [("Overseas · Team digendongtitut · STACK 2026 Semifinal Proposal   ·   Page ", "m")],
        font_pt=8.0,
    )
    add_page_number_field(pf, font_pt=8.5, color=NAVY)

    return doc


def build_body(doc: Document) -> None:
    # =========================================================================
    # PAGE 2 (CONTENT PAGE 1 OF 10): SECTION 1
    # =========================================================================
    add_h1(doc, "1. Project and Team Identity")
    add_h2(doc, "1.1 Project, Case, and Registered Team Responsibilities")
    add_mlaku_table(
        doc,
        ["Identity Attribute", "Verified Submission Detail & Workstream Ownership"],
        [
            [
                [("Project Title", "b")],
                [("Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner", "b")],
            ],
            [
                [("Team Name & Case", "b")],
                [
                    ("digendongtitut", "c"),
                    (" · ", ""),
                    ("Case 1: Smarter Campus and Learning", "b"),
                    (' (Addressing the first challenge problem on Handbook p. 4: ', ""),
                    ('"Fragmented scholarship and opportunity information"', "i"),
                    (")", ""),
                ],
            ],
            [
                [("Arya Bisma Putra Refman\n", "b"), ("(Team Leader · ", ""), ("main", "c"), (")", "")],
                [
                    ("Backend, Core Platform, Rules Engine & Admin Verification Lead: ", "b"),
                    ("Authored Proposal ", ""), ("Section 1", "b"), (" (24 Nov) and ", ""), ("Section 4", "b"),
                    (" (26 Nov). Built the deterministic 68-rule engine (", ""), ("@overseas/backend", "c"),
                    ("), §0.5 severity cap, and ", ""), ("/api/*", "c"),
                    (" routes; the interactive landing page horizon, pelagic walkthrough, and Antarctic footer (", ""),
                    ("/", "c"), ("); the saved plans exterior collection and WebGL Butterfly Koi Pond (", ""),
                    ("/plans", "c"), ("); and the RBAC/SSRF-guarded admin verification console (", ""),
                    ("/admin", "c"), (") (completed 24 Nov 2026).", ""),
                ],
            ],
            [
                [("Ica Zika Hamizah\n", "b"), ("(Member 2 · ", ""), ("branch: icaz", "c"), (")", "")],
                [
                    ("3D Agent Office, Conversational Swarm Effects & Research Lead: ", "b"),
                    ("Led the ", ""), ("N", "i"), (" = 54 student survey [1] and 15-scheme rule curation [6]–[20]. Authored Proposal ", ""),
                    ("Section 2", "b"), (" (22 Nov) and ", ""), ("Section 3", "b"),
                    (" (24 Nov). Engineered the 3D isometric Agent Office spatial environment, floorplan prop architecture, and camera bridge (", ""),
                    ("/office", "c"), (", 25 Nov 2026) and the contextual Koi mascot chatbot interface, speech bubbles, and swarm web effects (", ""),
                    ("FlyingChatbot", "c"), (", ", ""), ("GlobalMascotChatbot", "c"), (", 26 Nov 2026).", ""),
                ],
            ],
            [
                [("Ni'mah Fauziyyah Atok\n", "b"), ("(Member 3 · ", ""), ("branch: ninim", "c"), (")", "")],
                [
                    ("Brand Identity, Visual Systems, Accessibility & Video Lead: ", "b"),
                    ("Authored Proposal ", ""), ("Section 5", "b"),
                    (" (24 Nov). Designed the Overseas brand identity, maritime compass emblem logo, and sculpted graduate Koi mascot visual system (24 Nov 2026), verified WCAG 2.2 Level AA/AAA contrast compliance (48/48 pairs) [37], and produced the 1080p English Semifinal explanatory video walkthrough (completed 28 Nov 2026).", ""),
                ],
            ],
            [
                [("Aditya Reza Daffansyah\n", "b"), ("(Member 4 · ", ""), ("branch: dappen", "c"), (")", "")],
                [
                    ("Specialist Agent Workstations, Plan Workspace UI & QA Lead: ", "b"),
                    ("Authored Proposal ", ""), ("Section 6", "b"), (" (24 Nov) and ", ""), ("Section 7", "b"),
                    (" (26 Nov). Built the six specialist agent workstations (", ""),
                    ("/office/inspector", "c"), (", ", ""), ("/office/planner", "c"), (", ", ""),
                    ("/office/telegraphist", "c"), (", ", ""), ("/office/cartographer", "c"), (", ", ""),
                    ("/office/examiner", "c"), (", ", ""), ("/office/community", "c"),
                    ("), refined the 6-tab readiness plan workspace UI (", ""), ("/plans/[id]", "c"),
                    (", 26 Nov 2026), and maintained the 184-test Vitest verification suite.", ""),
                ],
            ],
            [
                [("Repository & Snapshot", "b")],
                [
                    ("https://github.com/ITHACKITS/GDGOC-ITB", "c"),
                    (" · Dataset ", ""), ("2026.11.20-seed", "c"),
                    (" (SHA-256 ", ""), ("9084f564", "c"), (") · 16 Vitest suites (184/184 passing)", ""),
                ],
            ],
        ],
        [43, 129],
        font_pt=7.7,
    )

    add_h2(doc, "1.2 Executive Summary and Direct Alignment with Case 1 (Handbook p. 4)")
    add_para(
        doc,
        [
            ("Page 4 of the STACK 2026 Handbook defines ", ""),
            ("Case 1: Smarter Campus and Learning", "b"),
            (' around digital solutions that reduce barriers in the student journey and names ', ""),
            ('"Fragmented scholarship and opportunity information"', "b"),
            (" as its first example problem for students, peer mentors, and campus organizations. UNESCO UIS and IIE Open Doors record roughly 59,000 to 62,828 Indonesian tertiary students enrolled abroad annually [21], [22], while Kemdiktisaintek PDDikti tracks over 9.3 to 10.7 million domestic university students [23] competing for selective postgraduate awards such as LPDP, which has funded 54,149 to 58,360 cumulative degree awardees since 2013 against tens of thousands of annual applicants [24].", ""),
        ],
        font_pt=8.9,
    )
    add_para(
        doc,
        [
            ("Applying for scholarships such as ", ""),
            ("LPDP SHARE and STEM Industri Strategis", "b"), (" [6], [7], ", ""),
            ("Chevening", "b"), (" [8], ", ""), ("Fulbright Master's", "b"), (" [9], ", ""),
            ("Australia Awards", "b"), (" [10], ", ""), ("MEXT Research", "b"), (" [11], and ", ""),
            ("DAAD EPOS", "b"), (" [12] requires satisfying coupled rules across ", ""),
            ("seven readiness areas", "b"),
            (": ", ""), ("eligibility, academic standing, standardized tests, work experience, application documents, post-study commitments, and selection stages", "i"),
            (" [1]. In our online survey of ", ""), ("N = 54 Indonesian students (7–9 November 2026) [1]", "b"),
            (", ", ""), ("69% (37/54)", "b"), (" stated that requirements are scattered across websites, PDFs, and social media, ", ""),
            ("65% (35/54)", "b"), (" lacked reliable living-cost data, and ", ""), ("48% (26/54)", "b"),
            (" were confused by conversions such as GPA scales [19], 2-year language validity windows [2], and Chevening's 2,800-hour work threshold [3]. Passive blogs such as INDBeasiswa [4] and Mastersportal [5] leave applicants to self-audit manually, commercial consultancies charge Rp 5 million to Rp 25 million, and generic LLM chatbots frequently hallucinate policy thresholds or fabricated match percentages [31].", ""),
        ],
        font_pt=8.9,
    )
    add_para(
        doc,
        [
            ("Overseas", "b"), (' turns fragmented scholarship rules into one auditable readiness workspace using a neuro-symbolic ', ""),
            ('"Rules First, AI Second"', "b"), (" architecture [31], [32]. On ", ""), ("/start", "c"),
            (", after explicit consent under ", ""), ("Indonesian UU PDP (Law No. 27/2022, Art. 20)", "b"),
            (" [36], a student drops a CV (", ""), ("PDF", "c"), (", ", ""), ("DOCX", "c"), (", ", ""),
            ("PNG/JPG/WEBP", "c"), (", or ", ""), ("TXT", "c"),
            (") or selects one of 7 synthetic demo dossiers. Our 3-tier local extraction cascade parses academic, language, and work facts at zero LLM token cost and asks only missing profile fields. Next, our exact-decimal deterministic rules engine evaluates ", ""),
            ("68 encoded rules", "b"), (" across ", ""), ("13 predicate types", "b"), (" for ", ""),
            ("15 shipped scholarship schemes", "b"), (" [6]–[20], returning 4-state verdicts (", ""),
            ("Met", "c"), (", ", ""), ("Partly met", "c"), (", ", ""), ("Not met", "c"), (", ", ""), ("Unknown", "c"),
            (") with official portal links and transparent verification badges (", ""), ("0 Verified", "c"),
            (" in seed mode). Inside our Three.js ", ""), ("3D Agent Office (", "b"), ("/office", "c"), (")", "b"),
            (", ", ""), ("Postmaster", "c"),
            (" orchestrates 6 domain specialists over a 2-wave batched Gemini 2.5 Flash SSE stream to populate a ", ""),
            ("6-tab workspace", "b"), (" (", ""), ("Check, To do, Timeline, Costs, Documents, Community", "i"),
            ("), audit essays against rubrics, compare stipends against government living-cost benchmarks (UKVI, JASSO, DAAD) on a ", ""),
            ("Natural Earth World Map (", "b"), ("/map", "c"), (")", "b"), (" [33]–[35], and archive saved plans locally in a ", ""),
            ("WebGL Butterfly Koi Pond (", "b"), ("/plans", "c"), (")", "b"), (".", ""),
        ],
        font_pt=8.9,
    )
    add_note_box(
        doc,
        [
            [
                ("Honesty and Verification Commitment (Handbook p. 4 & p. 9 Rules 5–7): ", "b"),
                ("Overseas is a preparation workspace, not an official selection authority, and never outputs percentage match scores [31]. All 68 rules in our seed dataset are visibly badged ", ""),
                ("0 Verified", "c"), (" and governed by our ", ""), ("§0.5 Effective Severity Cap", "b"),
                (" so no unverified rule can issue a false hard rejection. We verify Overseas with ", ""),
                ("184/184 passing automated tests", "b"), (" today and a counterbalanced ", ""),
                ("20-student synthetic-CV trial (9–14 Dec 2026)", "b"), (" targeting ", ""),
                (">=50% shorter prep time", "b"), (", ", ""), (">=90% verdict agreement", "b"),
                (", and ", ""), ("<1 hour source-change flagging", "b"), (".", ""),
            ]
        ],
        font_pt=8.2,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 3 (CONTENT PAGE 2 OF 10): SECTION 2A
    # =========================================================================
    add_h1(doc, "2. Problem and User Analysis: Domain Complexity and Empirical Evidence")
    add_h2(doc, "2.1 Macro Mobility Gap, Administrative Burden, and Primary Student Survey (N = 54) [1]")
    add_para(
        doc,
        [
            ("In education policy, Herd and Moynihan [25] divide barriers facing scholarship applicants into three dimensions of ", ""),
            ("administrative burden", "b"), (": ", ""), ("learning costs", "i"),
            (" (finding scattered ministerial and embassy eligibility clauses), ", ""), ("compliance costs", "i"),
            (" (converting GPA scales, aggregating work hours, and legalizing documents), and ", ""), ("psychological costs", "i"),
            (" (anxiety and self-disqualification under ambiguous rules). Sweller's ", ""), ("Cognitive Load Theory", "b"),
            (" [26] shows that cross-checking dozens of constraint tables saturates working memory with extraneous load, while Dynarski and Scott-Clayton [27] and Hoxby and Avery [29] demonstrate that eligibility complexity disproportionately deters qualified outer-province and first-generation candidates [23]. To make readiness computable without losing policy nuance, Overseas decomposes every scheme into ", ""),
            ("seven coupled readiness areas", "b"), (", grounded in our ", ""),
            ("N = 54 Indonesian student survey (7–9 Nov 2026) [1]", "b"), (" summarized in ", ""), ("Figure 2.1", "b"), (".", ""),
        ],
        font_pt=8.6,
    )
    add_figure(
        doc,
        "fig1-survey-readiness.png",
        [
            ("Figure 2.1. ", "b"),
            ("Primary Student Survey Findings (", ""), ("N", "i"),
            (" = 54, 7–9 Nov 2026) [1] and the 7 Coupled Scholarship Readiness Areas Audited in Overseas ", ""),
            ("(Source: Author's Illustration).", "i"),
        ],
        width_mm=168,
    )

    add_h2(doc, "2.2 Multi-Constraint Scholarship Complexity Across Our 15 Official Portals ([6] to [20])")
    add_mlaku_table(
        doc,
        ["Scholarship Scheme", "Rules & Tier", "Interacting Official Constraints and Edge Cases Audited in Overseas", "Official Source"],
        [
            [
                [("LPDP SHARE & LPDP STEM Industri Strategis", "b")],
                [("12 + 12 = 24", "c"), ("\nTier A", "")],
                [
                    ("WNI only; 9 tracks (", ""), ("umum, umum_dosen, cpns_pns, pns_fungsional, tni_polri, afirmasi_papua, afirmasi_daerah, afirmasi_prasejahtera, afirmasi_disabilitas", "c"),
                    ("); Umum age caps ", ""), ("35", "b"), (" (S2) / ", ""), ("40", "b"), (" (S3) on Dec 31 (up to ", ""),
                    ("42–50", "b"), (" for affirmation/lecturers); Umum GPA ", ""), ("3.00", "b"), (" (S2) / ", ""), ("3.25", "b"),
                    (" (S3) (", ""), ("2.50/3.00", "b"), (" affirmation); Overseas IELTS ", ""), ("6.5/7.0", "b"),
                    (" or iBT ", ""), ("80/94", "b"), (" valid <=2 years from ", ""), ("2026-09-22", "c"),
                    (" (waived by Unconditional LoA); Indonesia return service [2], [6], [7], [24].", ""),
                ],
                [("LPDP Kemenkeu RI [6], [7]", "")],
            ],
            [
                [("Chevening Scholarships (UK FCDO)", "b")],
                [("10 rules", "c"), ("\nTier A", "")],
                [
                    ("Indonesian citizen residing in ODA country; no dual British citizenship or UK government employment link; S1 completed >=2 years before ", ""),
                    ("2026-10-06", "c"), (" close; ", ""), (">=2,800 hours", "b"),
                    (" post-graduation work experience across >=24 months (up to 15 periods across full-time, part-time, voluntary, or internship roles); 3 UK master's choices; unconditional offer by ", ""),
                    ("2027-07-08", "c"), ("; 2-year return commitment [3], [8].", ""),
                ],
                [("Chevening Portal [3], [8]", "")],
            ],
            [
                [("Fulbright Master's (AMINEF)", "b")],
                [("10 rules", "c"), ("\nTier A", "")],
                [
                    ("Indonesian citizen residing in Indonesia (not US PR/citizen); S1 GPA ", ""), (">=3.00/4.00", "b"),
                    ("; baseline English ", ""), ("TOEFL ITP 550, TOEFL iBT 80, IELTS 6.5, or Duolingo 125", "b"),
                    (" dated <2 years before submission; 3 reference letters; J-1 two-year home-country residency commitment; active cycle deadline ", ""),
                    ("2027-02-15 23:59 WIB", "c"), (" [9].", ""),
                ],
                [("AMINEF Indonesia [9]", "")],
            ],
            [
                [("Australia Awards & LPDP-AAI Joint", "b")],
                [("7 + 3 = 10", "c"), ("\nTier A & B", "")],
                [
                    ("Australia Awards", "b"), (" [10] separates ", ""), ("goi", "c"), (", ", ""), ("etg", "c"),
                    (" (Equity Target Groups), and ", ""), ("non_targeted", "c"), (" tracks: Masters GPA ", ""),
                    ("2.90", "b"), (" (", ""), ("2.75", "b"), (" ", ""), ("etg", "c"), ("), PhD ", ""), ("3.00", "b"),
                    (" (", ""), ("2.75", "b"), (" ", ""), ("etg", "c"), ("); IELTS ", ""), ("6.0", "b"), (" (", ""),
                    ("4.5", "b"), (" Masters ", ""), ("etg", "c"), (", ", ""), ("6.5", "b"), (" PhD ", ""),
                    ("non_targeted", "c"), (") valid on ", ""), ("2028-01-01", "c"), (". Separate joint ", ""),
                    ("LPDP-Australia Awards", "b"), (" [13] enforces GPA ", ""), ("3.00", "b"), (", IELTS ", ""),
                    ("6.5", "b"), (" (no band <6.0), and max age ", ""), ("42", "b"), (" on Dec 31.", ""),
                ],
                [("Australia Awards ID [10], [13]", "")],
            ],
            [
                [("MEXT Research & DAAD EPOS", "b")],
                [("10 + 4 = 14", "c"), ("\nTier A", "")],
                [
                    ("MEXT Research", "b"), (" [11]: born on/after ", ""), ("1992-04-02", "c"),
                    (", Indonesia embassy GPA ", ""), (">=3.20/4.00", "b"), (", iBT ", ""), ("72", "b"),
                    (" / IELTS ", ""), ("5.5", "b"), (" / JLPT ", ""), ("N2", "b"), (" issued on/after ", ""),
                    ("2024-07-01", "c"), (" (ITP/Duolingo excluded), health certificate, no service bond, JPY 143k–145k/mo stipend. ", ""),
                    ("DAAD EPOS", "b"), (" [12]: degree <=6 years old, ", ""), (">=2 years", "b"), (" relevant post-degree work experience.", ""),
                ],
                [("Embassy of Japan [11], DAAD [12]", "")],
            ],
            [
                [("7 Tier C Reference Schemes", "b")],
                [("0 rules", "c"), ("\nTier C", "")],
                [
                    ("Fulbright PhD", "b"), (" [14], ", ""), ("Manaaki NZ", "b"), (" [15], ", ""),
                    ("Stipendium Hungaricum", "b"), (" [16], ", ""), ("Türkiye Bursları", "b"), (" [17], ", ""),
                    ("Erasmus Mundus", "b"), (" [18], ", ""), ("GKS-U Korea", "b"),
                    (" (publishes CGPA equivalence table: ", ""), ("2.64/4.0", "c"), (", ", ""), ("2.80/4.3", "c"),
                    (", ", ""), ("80/100", "c"), (") [19], and ", ""), ("Humphrey Fellowship", "b"), (" [20].", ""),
                ],
                [("Official Portals [14]–[20]", "")],
            ],
        ],
        [35, 21, 91, 25],
        font_pt=7.3,
    )

    add_note_box(
        doc,
        [
            [
                ("Methodological Honesty Disclosure (Handbook p. 9 Rule 5): ", "b"),
                ("As reported in our Preliminary Abstract [1], the ", ""), ("N", "i"),
                (" = 54 online survey (7–9 Nov 2026) is a ", ""),
                ("non-random convenience sample with self-reported responses", "b"),
                (" across Indonesian student networks. Exact fractions (", ""),
                ("37/54 = 69%", "c"), (", ", ""), ("35/54 = 65%", "c"), (", ", ""), ("26/54 = 48%", "c"),
                (") are reported transparently as directional problem validation rather than a national census.", ""),
            ]
        ],
        font_pt=8.0,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 4 (CONTENT PAGE 3 OF 10): SECTION 2B
    # =========================================================================
    add_h1(doc, "2. Problem and User Analysis: Target Users and Competitive Landscape")
    add_h2(doc, "2.3 Target User Personas Across the Case 1 Student Journey")
    add_para(
        doc,
        [
            ("In direct alignment with ", ""), ("Case 1: Smarter Campus and Learning", "b"),
            (" (serving students, student organizations, peer mentors, and campus service users), Overseas supports three primary Indonesian applicant personas, each represented in our 7 synthetic demo dossiers on ", ""),
            ("/start", "c"), (":", ""),
        ],
        font_pt=8.8,
    )
    add_mlaku_table(
        doc,
        ["Target User Persona", "Candidate Profile & Target Schemes", "Core Readiness Bottleneck Today", "How Overseas Solves Their Workflow"],
        [
            [
                [("Persona 1: High School Graduate / S1 Applicant", "b")],
                [("18-year-old SMA graduate (mean report score 86/100, preparing first English exam) targeting ", ""), ("GKS-U Korea", "b"), (" [19], ", ""), ("Stipendium Hungaricum", "b"), (" [16], or ", ""), ("Türkiye Bursları", "b"), (" [17].", "")],
                [("Cannot tell how an 86/100 high school grade maps to GKS-U's ", ""), ("80/100", "c"), (" or ", ""), ("2.64/4.0", "c"), (" CGPA equivalence table [19] or when bilateral ministry routes open.", "")],
                [("Normalizes 100-point and 4.00 scales, distinguishes Tier C listing-only schemes from Tier A rule-encoded schemes, and builds a 12-month backward-scheduled prep timeline [30].", "")],
            ],
            [
                [("Persona 2: Final-Year University Undergraduate", "b")],
                [("22-year-old S1 Informatics senior (GPA 3.48/4.00, TOEFL ITP 560, 8 months part-time internship) targeting ", ""), ("LPDP SHARE/STEM", "b"), (" [6], [7], ", ""), ("Chevening", "b"), (" [8], or ", ""), ("Erasmus Mundus", "b"), (" [18].", "")],
                [("Unsure whether TOEFL ITP 560 qualifies for overseas LPDP tracks and how part-time internship hours accumulate toward Chevening's 2,800-hour threshold [3], [8].", "")],
                [("Flags TOEFL ITP 560 as ", ""), ("Met", "c"), (" for domestic LPDP but ", ""), ("Not met", "c"), (" for overseas Master's (needs IELTS >=6.5 or iBT >=80); computes exact remaining work-hour deficit for Chevening; compares UKVI London (", ""), ("GBP 1,529/mo", "c"), (") vs. outer-UK (", ""), ("GBP 1,171/mo", "c"), (") costs [33].", "")],
            ],
            [
                [("Persona 3: Young Professional, Equity Applicant & Peer Mentor", "b")],
                [("26-year-old researcher or outer-province / affirmation applicant (3.2 yrs work, GPA 2.88–3.35) targeting ", ""), ("LPDP Afirmasi", "b"), (" [6], ", ""), ("Australia Awards ETG", "b"), (" [10], ", ""), ("Fulbright", "b"), (" [9], ", ""), ("MEXT", "b"), (" [11], or ", ""), ("DAAD EPOS", "b"), (" [12].", "")],
                [("Outer-province candidates often self-disqualify under general GPA floors (", ""), ("3.00", "c"), (") without realizing they satisfy affirmation/ETG floors (", ""), ("2.50–2.75", "c"), (") [6], [10], [29].", "")],
                [("Evaluates track-specific affirmation and ETG rules (", ""), ("afirmasi_daerah", "c"), (", ", ""), ("afirmasi_papua", "c"), (", ", ""), ("etg", "c"), ("), checks essays and referee counts in ", ""), ("Examiner", "c"), (", and lets campus peer mentors save up to 20 mentee plans locally in ", ""), ("/plans", "c"), (".", "")],
            ],
        ],
        [36, 44, 43, 49],
        font_pt=7.5,
    )

    add_h2(doc, "2.4 Empirical Failure of Passive Directories and 8-Dimension Competitive Matrix")
    add_para(
        doc,
        [
            ("In a randomized field experiment in ", ""), ("The Quarterly Journal of Economics", "i"),
            (", Bettinger et al. [28] proved that providing students with ", ""),
            ("passive financial-aid information directories alone produced zero statistically significant increase", "b"),
            (" in application submission, whereas combining ", ""),
            ("personalized eligibility calculation with guided filing assistance", "b"),
            (" lifted submission and enrollment by 8 percentage points (~29% relative gain). Castleman and Page [30] similarly demonstrated that concrete, deadline-anchored task breakdowns reduce multi-stage application attrition. Existing tools fail to unify deterministic profile verification with actionable planning:", ""),
        ],
        font_pt=8.7,
    )
    add_mlaku_table(
        doc,
        ["Capability Dimension", "INDBeasiswa [4]", "Mastersportal [5]", "Commercial Agencies", "Generic LLM Chatbots", "Overseas (digendongtitut)"],
        [
            [
                [("1. CV-Grounded Audit Across 7 Readiness Areas", "b")],
                [("No (static blog articles only)", "")],
                [("Partial (degree and country filters)", "")],
                [("Manual review by human consultant", "")],
                [("Ad-hoc prompt replies; misses sub-clauses", "")],
                [("Yes: ", "b"), ("4-format local CV intake + 68 rules across 7 areas [6]–[13]", "")],
            ],
            [
                [("2. Deterministic Math & Zero Hallucinated % Scores", "b")],
                [("Not applicable", "")],
                [("Not applicable", "")],
                [("Depends on individual mentor", "")],
                [("Fails: ", "b"), ("Intrinsic & extrinsic hallucinations [31]; invents % odds", "")],
                [("Yes: ", "b"), ("Exact-decimal TS rules engine + server regex honesty guard [32]", "")],
            ],
            [
                [("3. Direct Official URL Citation & Verification Badge", "b")],
                [("General link at bottom of post", "")],
                [("Summary pages often lag official updates", "")],
                [("Proprietary internal sheets", "")],
                [("Fails: ", "b"), ("Omits or fabricates source URLs [31]", "")],
                [("Yes: ", "b"), ("Rule ID, official URL, ", ""), ("asOf", "c"), (" date, and ", ""), ("0 Verified", "c"), (" badge", "")],
            ],
            [
                [("4. Outer-Province Equity & Affirmation Track Rules", "b")],
                [("Prose mentions only", "")],
                [("No Indonesian affirmation logic", "")],
                [("Primarily serves urban general tracks", "")],
                [("Conflates general and affirmation cut-offs", "")],
                [("Yes: ", "b"), ("Encodes LPDP 9 criteria (", ""), ("afirmasi_*", "c"), (") & Australia Awards ", ""), ("etg", "c"), (" [6], [10], [29]", "")],
            ],
            [
                [("5. Gap-to-Action Roadmap & Cycle Timeline", "b")],
                [("No", "")],
                [("Single deadline date only", "")],
                [("Manual coaching spreadsheet", "")],
                [("Unprioritized bullet lists", "")],
                [("Yes: ", "b"), ("Deduplicated ", ""), ("To do", "c"), (" actions + ISO-8601 ", ""), ("Timeline", "c"), (" stages [30]", "")],
            ],
            [
                [("6. Quote-Backed Document & Essay Rubric Workbench", "b")],
                [("No", "")],
                [("No", "")],
                [("Yes (high consultancy fee)", "")],
                [("Generic critique without scheme bounds", "")],
                [("Yes: ", "b"), ("Examiner", "c"), (" word/referee checks + verbatim quote verification", "")],
            ],
            [
                [("7. Government-Benchmarked Living-Cost Map Studio", "b")],
                [("No", "")],
                [("Broad tuition ranges only", "")],
                [("Informal anecdotal advice", "")],
                [("Uncited cost guesses", "")],
                [("Yes: ", "b"), ("Natural Earth ", ""), ("/map", "c"), (" citing UKVI, JASSO & DAAD benchmarks [33]–[35]", "")],
            ],
            [
                [("8. UU PDP Law 27/2022 Privacy & Student Cost", "b")],
                [("Public website\n", ""), ("Free (Rp 0)", "b")],
                [("Cloud account\n", ""), ("Free / Freemium", "b")],
                [("CV shared via email\n", ""), ("Rp 5M – 25M", "b")],
                [("Cloud prompt logs\n", ""), ("Free – Rp 320k/mo", "b")],
                [("Browser-local zero-CV-storage + PII scrub [36]\n", ""), ("100% Free (Rp 0)", "b")],
            ],
        ],
        [36, 23, 24, 25, 27, 37],
        font_pt=7.2,
        header_bg=HEX_HDR_SOFT,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 5 (CONTENT PAGE 4 OF 10): SECTION 3A
    # =========================================================================
    add_h1(doc, "3. Proposed Solution: Neuro-Symbolic Workflow and Core Journey")
    add_h2(doc, '3.1 Neuro-Symbolic Value Proposition: "Rules First, AI Second"')
    add_para(
        doc,
        [
            ("Large language models suffer from ", ""), ("intrinsic hallucination", "i"),
            (" (misreading candidate numbers or negations) and ", ""), ("extrinsic hallucination", "i"),
            (" (inventing unverified thresholds or admission odds), as documented by Ji et al. [31]. Overseas eliminates both failure modes with a ", ""),
            ("neuro-symbolic architecture", "b"), (' [32] governed by ', ""), ('"Rules First, AI Second"', "b"),
            (" (", ""), ("Figure 3.1", "b"),
            ("): (1) our deterministic TypeScript engine evaluates all 68 rules across 13 predicates in <20 ms at zero token cost, returning 4-state verdicts (", ""),
            ("Met", "c"), (", ", ""), ("Partly met", "c"), (", ", ""), ("Not met", "c"), (", ", ""), ("Unknown", "c"),
            (") linked to official portals [6]–[20] without percentage match scores; (2) student CVs are extracted locally after ", ""),
            ("UU PDP Art. 20", "b"),
            (" consent [36] with zero raw CV persistence; and (3) 7 Gemini 2.5 Flash agents synthesize gap actions, timelines, living-cost comparisons, and rubric feedback bounded strictly by deterministic verdicts under server regex guard ", ""),
            ("FORBIDDEN_WORD_RE", "c"), (".", ""),
        ],
        font_pt=8.7,
    )
    add_figure(
        doc,
        "fig2-overseas-workflow.png",
        [
            ("Figure 3.1. ", "b"),
            ('Overseas End-to-End Neuro-Symbolic Workflow: "Rules First, AI Second" from Local CV Intake & UU PDP Consent Gate to the 6+1 Multi-Agent Office and 6-Tab Readiness Plan ', ""),
            ("(Source: Author's Illustration).", "i"),
        ],
        width_mm=168,
    )

    add_h2(doc, "3.2 Interactive Prototype Walkthrough: Stage 1 (Horizon Landing) & Stage 2 (Local CV Intake)")
    add_para(
        doc,
        [
            ("Stage 1 (", "b"), ("/", "c"), (", Arya Bisma Putra Refman ", "b"), ("main", "c"),
            (" & Ni'mah Fauziyyah Atok ", "b"), ("ninim", "c"), (", 24 Nov 2026): ", "b"),
            ("Visitors enter a Canvas 2D ocean horizon featuring true-color photo-ASCII landmarks (Mount Fuji, Eiffel Tower, Statue of Liberty, Big Ben, Sydney Opera House), our maritime compass emblem, 4 real-time sky themes (", ""),
            ("Morning", "c"), (", ", ""), ("Afternoon", "c"), (", ", ""), ("Evening", "c"), (", ", ""), ("Night", "c"),
            ("), a 5-step pelagic video walkthrough, and an upfront honesty notice (", ""), ("0 Verified", "c"),
            (" seed status). ", ""), ("Stage 2 (", "b"), ("/login -> /start", "c"), ("): ", "b"),
            ("Signing in issues a signed ", ""), ("HttpOnly", "c"), (" HMAC-SHA256 session [38]. Per ", ""),
            ("UU PDP Art. 20", "b"),
            (" [36], the frosted folder dropzone stays locked until the student checks informed consent (or loads 1 of 7 synthetic demos). Dropping a ", ""),
            ("PDF", "c"), (", ", ""), ("DOCX", "c"), (", ", ""), ("PNG/JPG/WEBP", "c"), (", or ", ""), ("TXT", "c"),
            (" CV runs our 3-tier local extraction cascade and queries ", ""), ("Inspector", "c"), (" (", ""),
            ("computeAgentRequiredGaps", "c"), (") so the applicant answers only genuinely missing fields (", ""),
            ("Figure 3.2", "b"), (").", ""),
        ],
        font_pt=8.6,
    )
    add_figure(
        doc,
        "mockup-3-2.png",
        [
            ("Figure 3.2. ", "b"),
            ("Live Prototype Captures: Stage 1 Interactive 4-Theme Horizon Landing World (", ""),
            ("/", "c"), (", left) and Stage 2 UU PDP Art. 20 Consent Gate with 4-Format Local CV Dropzone (", ""),
            ("/start", "c"), (", right) ", ""), ("(Source: Author's Documentation).", "i"),
        ],
        width_mm=168,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 6 (CONTENT PAGE 5 OF 10): SECTION 3B
    # =========================================================================
    add_h1(doc, "3. Proposed Solution: Interactive Prototype Walkthrough and Scope")
    add_h2(doc, "3.3 Stages 3 to 6: 3D Agent Office, Six-Tab Workspace, World Map & Koi Pond Archive")
    add_para(
        doc,
        [
            ("Clicking ", ""), ("Continue to Agent Office", "b"),
            (" mounts our Three.js 3D isometric ", ""), ("Agent Office (", "b"), ("/office", "c"),
            (", Ica Zika Hamizah ", "b"), ("icaz", "c"), (", 25 Nov 2026)", "b"),
            (" synced to a 7-event SSE stream where ", ""), ("Postmaster", "c"), (" briefs ", ""), ("Inspector", "c"),
            (" to open the ", ""), ("42/58 Master-Detail Scholarship Picker", "b"), (" (", ""), ("Figure 3.3", "b"),
            ("). Pressing ", ""), ("Assign to team", "b"),
            (" dispatches tasks across six specialist workstations (", ""), ("/office/[agent]", "c"),
            (", ", ""), ("Aditya Reza Daffansyah ", "b"), ("dappen", "c"), (", 26 Nov 2026", "b"),
            (") into the ", ""), ("6-tab workspace (", "b"), ("/plans/[id]", "c"), (")", "b"),
            (" and ", ""), ("Examiner", "b"), (" rubric workbench (", ""), ("Figure 3.4", "b"),
            ("), backed by our bilingual ", ""), ("Koi Mascot Swarm Chatbot", "b"), (" (", ""), ("icaz", "c"),
            (", 26 Nov), the ", ""), ("Natural Earth ", "b"), ("/map", "c"), (" studio", "b"),
            (" (citing UKVI [33], JASSO [34], DAAD [35]), the ", ""), ("WebGL Butterfly Koi Pond (", "b"),
            ("/plans", "c"), (")", "b"), (", and the RBAC/SSRF-guarded ", ""), ("/admin", "c"),
            (" desk (", ""), ("Arya Bisma Putra Refman ", "b"), ("main", "c"), (", 24 Nov 2026", "b"),
            ("; ", ""), ("Figure 3.5", "b"), (").", ""),
        ],
        font_pt=8.3,
    )
    add_figure(
        doc,
        "mockup-3-3.png",
        [
            ("Figure 3.3. ", "b"),
            ("Stage 3 Live Three.js 3D Isometric Agent Office (", ""), ("/office", "c"),
            (", left) and 42/58 Master-Detail Scholarship Picker Modal (right) ", ""),
            ("(Source: Author's Documentation).", "i"),
        ],
        width_mm=164,
    )
    add_figure(
        doc,
        "mockup-3-4.png",
        [
            ("Figure 3.4. ", "b"),
            ("Stage 4 Six-Tab Scholarship Readiness Workspace (", ""), ("/plans/[id]", "c"),
            (", left) and Stage 5 AI Examiner Verbatim Quote & Rubric Workbench (", ""), ("/office/examiner", "c"),
            (", right) ", ""), ("(Source: Author's Documentation).", "i"),
        ],
        width_mm=164,
    )
    add_figure(
        doc,
        "mockup-3-5.png",
        [
            ("Figure 3.5. ", "b"),
            ("Stage 5 Natural Earth 110m Living-Cost Studio (", ""), ("/map", "c"),
            (", left) and Stage 6 Saved Plans WebGL Butterfly Koi Pond (", ""), ("/plans", "c"),
            (", right; plus ", ""), ("/about", "c"), (" & ", ""), ("/admin", "c"), (") ", ""),
            ("(Source: Author's Documentation).", "i"),
        ],
        width_mm=164,
    )

    add_h2(doc, "3.4 Distinguishing Features and Explicit Prototype Scope Boundaries")
    add_mlaku_table(
        doc,
        ["Distinguishing Feature", "Implemented Capability in Overseas", "Explicit Scope Boundary (Honesty Guardrail)"],
        [
            [
                [("1. Neuro-Symbolic Engine + §0.5 Cap", "b")],
                [("68 rules across 13 predicates [6]–[13]; unverified ", ""), ("blocker", "c"), (" rules auto-capped to ", ""), ("required", "c"), (" so no unverified seed rule false-rejects an applicant [32].", "")],
                [("Not an official scholarship decision; never outputs percentage match scores or admission guarantees [31].", "")],
            ],
            [
                [("2. 3-Tier Zero-Token Local CV Intake", "b")],
                [("Extracts ", ""), ("PDF/DOCX/IMG/TXT", "c"), (" via ", ""), ("MarkItDown", "c"), (" CLI + native JS + Vision OCR fallback; asks only missing profile inputs.", "")],
                [("Raw CV text stays in transient memory only; never saved to disk, server DB, URLs, or browser ", ""), ("localStorage", "c"), (" [36].", "")],
            ],
            [
                [("3. Propose-Only Swarm Diff Chatbot", "b")],
                [("Sculpted Koi mascot chatbot proposes closed 6-op plan diffs (", ""), ("Apply/Dismiss/Undo", "c"), (") validated by ", ""), ("baseHash", "c"), (" concurrency checks.", "")],
                [("Chatbot cannot silently overwrite user plans or alter deterministic rule verdicts (", ""), ("guardLiveChatText", "c"), (" enforced).", "")],
            ],
            [
                [("4. Quote-Backed Document Examiner", "b")],
                [("Audits uploaded essays, LoRs, and CVs for word/page limits, referee counts, and verbatim quotes (", ""), ("Checked", "c"), (" vs. ", ""), ("Cannot verify", "c"), (").", "")],
                [("Never ghostwrites essays or fabricates personal achievements (preserves applicant academic integrity).", "")],
            ],
            [
                [("5. Government-Cited Living-Cost Map", "b")],
                [("Natural Earth 110m ", ""), ("/map", "c"), (" with Indonesia flight arcs and cited UKVI, JASSO, and DAAD maintenance benchmarks [33]–[35].", "")],
                [("Excludes unlicensed scraped feeds (Numbeo ToS compliance [35]); benchmarks are reference estimates (", ""), ("asOf: 2026-11-20", "c"), (").", "")],
            ],
            [
                [("6. Source-Change Diff & RBAC Admin", "b")],
                [("Flags source mutations into ", ""), ("Changed", "c"), (", ", ""), ("Missing", "c"), (", and ", ""), ("Next", "c"), (" plan advisories; RBAC ", ""), ("/admin", "c"), (" console with OWASP SSRF protection [38].", "")],
                [("Prototype change check runs against local snapshot fixtures (", ""), ("simulated: true", "c"), ("); human verification is ", ""), ("0/68", "c"), (" in seed.", "")],
            ],
        ],
        [40, 72, 60],
        font_pt=7.2,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 7 (CONTENT PAGE 6 OF 10): SECTION 4A
    # =========================================================================
    add_h1(doc, "4. Technical Design: System Architecture, Evolution, and Dataset")
    add_h2(doc, "4.1 Four-Layer Monorepo Architecture and 2-Wave Batched SSE Pipeline")
    add_para(
        doc,
        [
            ("Architected by ", ""), ("Arya Bisma Putra Refman (", "b"), ("main", "c"), (", 24–26 Nov 2026)", "b"),
            (", Overseas is organized as a strictly typed ", ""), ("pnpm", "c"), (" monorepo (", ""),
            ("frontend/, backend/, shared/, data/", "c"),
            (") running on Next.js 16.4.6, React 19.2.3, TypeScript 5.8, and Zod v4. ", ""),
            ("Figure 4.1", "b"), (" illustrates how browser-local CV extraction (", ""),
            ("MarkItDown CLI -> native node:zlib -> Vision OCR + scrubPii", "c"),
            (" [36]) feeds our zero-token deterministic rules engine (<20 ms) before 2-wave batched Gemini 2.5 Flash synthesis cuts live LLM HTTP calls by ", ""),
            ("~70%", "b"), (" (2 waves vs. 7 serial calls) with 60s ", ""), ("429/503", "c"), (" cooldowns and offline fallback.", ""),
        ],
        font_pt=8.6,
    )
    add_figure(
        doc,
        "fig3-architecture-sse.png",
        [
            ("Figure 4.1. ", "b"),
            ("Overseas 4-Layer Monorepo System Architecture (", ""), ("frontend, backend, shared, data", "c"),
            (") and 2-Wave Batched Google Gemini 2.5 Flash SSE Pipeline ", ""),
            ("(Source: Author's Illustration).", "i"),
        ],
        width_mm=168,
    )

    add_h2(doc, "4.2 Transparent Architectural Evolution (Preliminary Abstract vs. Semifinal Prototype)")
    add_mlaku_table(
        doc,
        ["Subsystem", "Preliminary Abstract Plan (10 Nov)", "Implemented Semifinal Prototype (30 Nov)", "Engineering Justification & Measurable Advantage"],
        [
            [
                [("1. Web & Rules Stack", "b")],
                [("Next.js web app; requirements stored as editable data, not code.", "")],
                [("Next.js 16.4.6 + React 19.2.3 + TypeScript 5.8 + Zod v4", "b"), (" monorepo; rules in ", ""), ("data/dataset/rules.json", "c"), (".", "")],
                [("Enforces compile-time and runtime contract safety (", ""), ("D-1..D-14, G-CYC-1..8", "c"), (") while keeping all 68 rules as pure editable JSON data outside UI code.", "")],
            ],
            [
                [("2. Storage & Privacy", "b")],
                [("Firebase cloud backend for user profiles and saved plans.", "")],
                [("Stateless Server (", "b"), ("Cache-Control: no-store", "c"), (") + Browser ", "b"), ("localStorage", "c"), (" (", ""), ("overseas.plans", "c"), (") + Signed HMAC-SHA256 Auth.", "b")],
                [("Eliminates third-party cloud retention of student CVs and 16-digit NIKs, achieving strict ", ""), ("UU PDP Law 27/2022 (Art. 16 & 20)", "b"), (" data minimization [36] and instant offline loading.", "")],
            ],
            [
                [("3. Map & Visual Studio", "b")],
                [("Leaflet 2D tile map for destination locations and living costs.", "")],
                [("Natural Earth 110m SVG Studio (", "b"), ("/map", "c"), (") + Self-Hosted Three.js 3D Agent Office (", "b"), ("/office", "c"), (") + WebGL Koi Pond.", "b")],
                [("Removes third-party raster tile dependencies, renders curved Indonesia (", ""), ("ID", "c"), (") flight arcs with a UKVI/JASSO/DAAD cost comparator [33]–[35], and visualizes multi-agent delegation in 3D.", "")],
            ],
            [
                [("4. Multi-Agent LLM API", "b")],
                [("Claude API coordinating 6 agents via chatbot tool calling.", "")],
                [("2-Wave Batched Google Gemini 2.5 Flash Cascade (", "b"), ("2.5-flash -> 3.5-lite -> 3.1-lite -> gemma-4", "c"), (") + Deterministic Fallback.", "b")],
                [("Aligns with the Google Developer ecosystem, cuts live HTTP calls by ", ""), ("~70%", "b"), (", survives ", ""), ("429/503", "c"), (" quota limits via 60s cooldowns, and runs 100% offline without an API key.", "")],
            ],
        ],
        [31, 38, 48, 55],
        font_pt=7.3,
        header_bg=HEX_HDR_SOFT,
    )

    add_h2(doc, "4.3 Curated Dataset Architecture (15 Shipped Schemes, 68 Rules, Version 2026.11.20-seed)")
    add_mlaku_table(
        doc,
        ["Dataset Tier", "Shipped Schemes in Client Bundle (data/dataset/schemes.json; 3 Held Excluded by D-4)", "Rule Count", "Verification & Provenance Policy"],
        [
            [
                [("Tier A (7 Schemes)", "b")],
                [("lpdp-share", "c"), (" (12) [6], ", ""), ("lpdp-stem", "c"), (" (12) [7], ", ""), ("chevening", "c"), (" (10) [8], ", ""), ("fulbright-masters", "c"), (" (10) [9], ", ""), ("mext-research", "c"), (" (10) [11], ", ""), ("australia-awards", "c"), (" (7) [10], ", ""), ("daad-epos", "c"), (" (4) [12]", "")],
                [("65 rules", "b")],
                [("Full 7-area predicates; all badged ", ""), ("0 Verified", "c"), (" in seed until human curator sign-off on ", ""), ("/admin", "c"), (".", "")],
            ],
            [
                [("Tier B (1 Scheme)", "b")],
                [("lpdp-australia-awards", "c"), (" (LPDP–Australia Awards Joint Scholarship: 3 core rules) [13]", "")],
                [("3 rules", "b")],
                [("Core age/GPA/IELTS sub-band rules encoded; badged ", ""), ("0 Verified", "c"), ("; full expansion reserved for Final Day FD-2.", "")],
            ],
            [
                [("Tier C (7 Schemes)", "b")],
                [("fulbright-phd", "c"), (" [14], ", ""), ("manaaki-nz", "c"), (" [15], ", ""), ("stipendium-hungaricum", "c"), (" [16], ", ""), ("turkiye-burslari", "c"), (" [17], ", ""), ("erasmus-mundus", "c"), (" [18], ", ""), ("gks-undergraduate", "c"), (" [19], ", ""), ("humphrey-fellowship", "c"), (" [20]", "")],
                [("0 rules", "b"), (" (Listing-only)", "")],
                [("Curated official portal URLs, country flags, and reference cycle notices; clearly badged ", ""), ("Listing only", "i"), (" in UI.", "")],
            ],
        ],
        [28, 82, 22, 40],
        font_pt=7.3,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 8 (CONTENT PAGE 7 OF 10): SECTION 4B
    # =========================================================================
    add_h1(doc, "4. Technical Design: Rules Engine, Source Governance, and Security")
    add_h2(doc, "4.4 Exact-Decimal 68-Rule Engine, §0.5 Severity Cap, and Governance Loop")
    add_card_grid(
        doc,
        [
            (
                "13 Typed Predicates & Exact Decimal Arithmetic (<20 ms) [32]",
                [
                    [("• Predicates (", "b"), ("predicates.ts", "c"), ("): ", "b"), ("citizenship_in, age_max, age_max_by_degree, gpa_min, test_score_min, work_hours_min, work_months_min, degree_held_in, field_alignment, loa_status, return_commitment, document_checklist, self_check", "c"), (".", "")],
                    [("• Zero Drift Math (", "b"), ("gpa.ts, dates.ts", "c"), ("): ", "b"), ("Scales GPAs to integer ten-thousandths (", ""), ("Math.round(v * 10000)", "c"), (") and checks age/test-validity floors against explicit ISO-8601 anchors (", ""), ("2026-12-31, 1992-04-02, 2024-09-22", "c"), (") [6], [11].", "")],
                    [("• 4-State Verdict Lattice: ", "b"), ("Resolves applicable rules to ", ""), ("met, partly_met, missing", "c"), (" (Not met), or ", ""), ("unknown", "c"), (" (Confirm), plus ", ""), ("not_applicable", "c"), (" for other tracks.", "")],
                ],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "§0.5 Effective Severity Cap Safety Invariant (stamp.ts)",
                [
                    [("In seed mode (", ""), ("verifiedRuleCount = 0 / 68", "c"), ("), rules declare ", ""), ("46 blocker, 16 required, and 6 advisory", "b"), (" severities. Specification §0.5 prevents any unverified seed rule from issuing a false hard rejection:", "")],
                    [("effectiveSeverity(r) = (r.severity === \"blocker\" && !isRuleHumanVerified(r)) ? \"required\" : r.severity", "c")],
                    [("Runtime Guarantee: ", "b"), ("While ", ""), ("verifiedRuleCount === 0", "c"), (", effective severity is capped at ", ""), ("0 blocker, 62 required, and 6 advisory", "b"), (" until human curator sign-off in ", ""), ("/admin", "c"), (" unlocks ", ""), ("blocker", "c"), (" severity.", "")],
                ],
                HEX_WARM_BG,
                HEX_WARM_BORDER,
            ),
        ],
        font_pt=7.3,
    )
    add_figure(
        doc,
        "fig4-governance-loop.png",
        [
            ("Figure 4.2. ", "b"),
            ("Closed-Loop Official Source Governance, RBAC ", ""), ("/admin", "c"),
            (" Curator Verification Desk, and §0.5 Effective Severity Cap Invariant (", ""),
            ("0 Verified", "c"), (" Seed Protection) ", ""), ("(Source: Author's Illustration).", "i"),
        ],
        width_mm=168,
    )

    add_h2(doc, "4.5 Seven-Agent Execution Topology & Least-Privilege Privacy Boundaries")
    add_mlaku_table(
        doc,
        ["Agent & Route", "Wave / API", "Deterministic Baseline (0 LLM Tokens)", "Live Gemini Synthesis & Privacy Guard"],
        [
            [
                [("1. Inspector (", "b"), ("/office/inspector", "c"), (")", "b")],
                [("Wave 1 (", ""), ("/api/run", "c"), (")", "")],
                [("Evaluates 68 rules across 7 areas; attaches rule IDs, URLs [6]–[20] & ", ""), ("0 Verified", "c"), (" badges.", "")],
                [("Synthesizes ", ""), ("aiSummary", "c"), (" & ", ""), ("aiHighlights", "c"), (" from PII-scrubbed profile summary.", "")],
            ],
            [
                [("2. Planner (", "b"), ("/office/planner", "c"), (")", "b")],
                [("Wave 1 (", ""), ("/api/run", "c"), (")", "")],
                [("Deduplicates ", ""), ("gapAction", "c"), (" items by ID; sorts ", ""), ("blocking -> required -> recommended", "c"), (" [28].", "")],
                [("Produces sequenced ", ""), ("aiActions", "c"), (" (", ""), ("title, priority, timeframe, reason", "c"), (").", "")],
            ],
            [
                [("3. Telegraphist (", "b"), ("/office/telegraphist", "c"), (")", "b")],
                [("Wave 1 (", ""), ("/api/run", "c"), (")", "")],
                [("Builds ISO-8601 cycle stages (", ""), ("confirmed, reference_cycle, prep_milestone", "c"), (") [30].", "")],
                [("Adds milestone prep guidance; strictly blocked from inventing unannounced dates [31].", "")],
            ],
            [
                [("4. Cartographer (", "b"), ("/office/cartographer", "c"), (")", "b")],
                [("Wave 1 (", ""), ("/api/run", "c"), (")", "")],
                [("Joins scheme stipends with cited UKVI, JASSO, and DAAD monthly city cost rows [33]–[35].", "")],
                [("Synthesizes ", ""), ("aiBudgetItems", "c"), (" comparing stipends against rent, food, and insurance.", "")],
            ],
            [
                [("5. Examiner (", "b"), ("/office/examiner", "c"), (")", "b")],
                [("Wave 2 & ", ""), ("/api/document-review", "c")],
                [("Checks essay word/page caps, referee counts & verbatim quotes (", ""), ("Checked/Cannot verify", "c"), (").", "")],
                [("Critiques uploaded drafts against rubrics (", ""), ("aiStrengths, aiImprovements", "c"), (").", "")],
            ],
            [
                [("6. Consul (", "b"), ("/office/community", "c"), (")", "b")],
                [("Wave 2 (", ""), ("/api/run", "c"), (")", "")],
                [("Surfaces destination visa, arrival & PPI student association reference cards.", "")],
                [("Least-Privilege: ", "b"), ("receives only country, degree, intake & scheme names (", ""), ("0 CV access", "b"), (" [36]).", "")],
            ],
            [
                [("7. Postmaster (Lead / ", "b"), ("FlyingChatbot", "c"), (")", "b")],
                [("Wave 2 & ", ""), ("/api/chat", "c")],
                [("Streams 7-event SSE & validates closed 6-op ", ""), ("ChatProposalDiff", "c"), (" (", ""), ("baseHash", "c"), (" + Undo).", "")],
                [("Writes executive brief & bilingual replies guarded by ", ""), ("guardLiveAgentText", "c"), (" [31].", "")],
            ],
        ],
        [34, 24, 57, 57],
        font_pt=7.1,
    )

    add_h2(doc, "4.6 Defense-in-Depth Enterprise Security Controls (OWASP ASVS & SSRF Prevention) [38]")
    add_card_grid(
        doc,
        [
            (
                "1. Salted scrypt & HMAC-SHA256",
                [[("auth-server.ts", "c"), (" hashes passwords with 16-byte random salts via ", ""), ("crypto.scryptSync", "c"), (" (", ""), ("N=16384, r=8, p=1", "c"), (") and ", ""), ("timingSafeEqual", "c"), (". Sessions use signed ", ""), ("HttpOnly", "c"), (" HMAC-SHA256 cookies with Open-Redirect sanitization on ", ""), ("?next=", "c"), (" [38].", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "2. Scholar vs. Admin RBAC & CSRF",
                [[("Next.js 16 ", ""), ("proxy.ts", "c"), (" gates ", ""), ("/start, /office, /plans, /map", "c"), (", while isolating ", ""), ("/admin", "c"), (" and ", ""), ("/api/admin/*", "c"), (" behind a dedicated ", ""), ("SameSite=Strict", "c"), (" admin cookie (", ""), ("307/401", "c"), (" scholar block) plus Same-Origin CSRF checks.", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "3. Public-DNS SSRF & Rate Limits",
                [[("Per ", ""), ("OWASP SSRF guidelines", "b"), (" [38], ", ""), ("admin-sources.ts", "c"), (" enforces HTTPS-only URLs, resolves all A/AAAA DNS records, and blocks RFC 1918 (", ""), ("10/8, 172.16/12, 192.168/16", "c"), ("), loopback (", ""), ("127/8, ::1", "c"), ("), cloud metadata (", ""), ("169.254.0.0/16", "c"), ("), CGNAT, and IPv6 ULA ranges.", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
        ],
        font_pt=7.1,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 9 (CONTENT PAGE 8 OF 10): SECTION 5
    # =========================================================================
    add_h1(doc, "5. Development Plan: Milestones, Branch Topology, and Final Day Plan")
    add_h2(doc, "5.1 Competition Milestone Schedule (20 October to 16 December 2026)")
    add_mlaku_table(
        doc,
        ["Date Window", "Competition Stage", "Executed and Scheduled Engineering, Research & Validation Milestones", "Status"],
        [
            [[("20 Oct – 10 Nov 2026", "b")], [("Preliminary Phase", "")], [("Team registration, Case 1 selection, online survey of ", ""), ("N", "i"), (" = 54 students (7–9 Nov) [1], Preliminary Abstract submission (10 Nov).", "")], [("Completed", "b")]],
            [[("18 – 22 Nov 2026", "b")], [("Sprint 1: Schema & Data", "")], [("7-area Zod schemas (", ""), ("@overseas/shared", "c"), ("), 15-scheme & 68-rule curation [6]–[20], Proposal Section 2 Problem & User Analysis draft (22 Nov).", "")], [("Completed", "b")]],
            [[("23 – 28 Nov 2026", "b")], [("Sprint 2: Parallel Branches, Proposal & Video", "")], [("Parallel delivery across ", ""), ("main, branch: ninim, branch: icaz, branch: dappen", "c"), (" (all 8 routes, 6 workstations, 3D Office, Koi Pond, ", ""), ("/map, /admin", "c"), (", 184 tests, Proposal Sections 1–7 by 26 Nov, and 1080p video by 28 Nov).", "")], [("Completed", "b")]],
            [[("1 – 14 Dec 2026", "b")], [("Sprint 3 & 4: Audit & Trial", "")], [("Tier A raw portal audit snapshot prep (1–8 Dec) and counterbalanced 20-student synthetic-CV validation trial (9–14 Dec).", "")], [("Scheduled", "b")]],
            [[("16 Dec 2026", "b")], [("Final Day (Bandung)", "")], [("On-site Build Session executing Tasks ", ""), ("FD-1, FD-2, FD-3", "b"), (", README commit log, 15-slide deck, and 10+10 min live pitch.", "")], [("Reserved", "b")]],
        ],
        [30, 34, 88, 20],
        font_pt=7.2,
    )

    add_h2(doc, "5.2 Honest Progress Ledger: Completed vs. Simulated / Unverified Elements (Handbook p. 9 Rules 5–7)")
    add_card_grid(
        doc,
        [
            (
                "Completed and Automated-Test Verified Today",
                [
                    [("• All 8 Core Routes & 6 Workstations Live: ", "b"), ("/, /login, /start, /office, /office/[agent], /plans, /map, /about, /admin", "c"), (" build with 0 errors.", "")],
                    [("• Deterministic Engine & Dataset: ", "b"), ("15 shipped schemes, 68 encoded rules across 13 predicates [6]–[20], §0.5 cap, and ", ""), ("pnpm validate-data", "c"), (" (", ""), ("D-1..D-14", "c"), (") passing.", "")],
                    [("• Local CV Intake, 3D Office & Workstations: ", "b"), ("4-format CV parsing, UU PDP Art. 20 consent [36], Three.js 3D Agent Office, 42/58 Picker, and 6-tab workspace.", "")],
                    [("• Examiner, Map, Koi Pond & Security: ", "b"), ("Quote-backed document review, UKVI/JASSO/DAAD ", ""), ("/map", "c"), (" [33]–[35], WebGL Koi Pond, salted ", ""), ("scrypt", "c"), (" RBAC, CSRF & OWASP SSRF guards [38].", "")],
                    [("• 184/184 Passing Tests: ", "b"), ("16 Vitest suites + 48/48 WCAG 2.2 contrast checks [37].", "")],
                ],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "Explicitly Identified Simulated / Unverified Features",
                [
                    [("1. Seed Rule Verification (", "b"), ("0 / 68 Verified", "c"), ("): ", "b"), ("All 68 rules carry ", ""), ("verifiedRuleCount: 0", "c"), (" in ", ""), ("data/dataset/manifest.json", "c"), (". Every UI surface (", ""), ("/about, /admin, Check", "c"), (" tab) visibly badges rules as ", ""), ("0 Verified", "c"), (" / ", ""), ("Unverified", "c"), (".", "")],
                    [("2. Source-Change Check (", "b"), ("simulated: true", "c"), ("): ", "b"), ("scripts/check-sources.ts", "c"), (" and ", ""), ("docs/evidence/source-check-latency.json", "c"), (" compare against local snapshot fixtures (", ""), ("data/changes.json", "c"), ("), not live external cron polling.", "")],
                    [("3. No-API-Key Replay Mode (", "b"), ("Simulated", "i"), (" Badge): ", "b"), ("When ", ""), ("GEMINI_API_KEY", "c"), (" is unset, ", ""), ("/api/run, /api/chat, /api/document-review", "c"), (" stream deterministic fallbacks badged ", ""), ("Simulated", "c"), (".", "")],
                    [("4. Decorative Sorting Crew & Consul Scope: ", "b"), ("Manicule cursor replay on chat ", ""), ("Apply/Undo", "c"), (" is disclosed on ", ""), ("/about", "c"), (" as visual replay; ", ""), ("Consul", "c"), (" shows scoped visa/PPI notes while verified mentor directories remain planned.", "")],
                    [("5. Synthetic Demo Dossiers: ", "b"), ("Try a demo", "c"), (" on ", ""), ("/start", "c"), (" loads 7 synthetic profiles (", ""), ("simulated: true", "c"), (").", "")],
                ],
                HEX_WARM_BG,
                HEX_WARM_BORDER,
            ),
        ],
        font_pt=7.1,
    )

    add_h2(doc, "5.3 Individual Member Contributions, Git Branches, and November 22–28 Completion Schedule")
    add_mlaku_table(
        doc,
        ["Team Member & Branch", "Workstream A & B: Proposal Sections & 1080p Video", "Workstream C: Prototype Engineering & Feature-Branch Deliverables"],
        [
            [
                [("Arya Bisma Putra Refman\n", "b"), ("(Team Leader · ", ""), ("main", "c"), (")", "")],
                [("• ", ""), ("Section 1: ", "b"), ("Project and Team Identity (", ""), ("24 Nov 2026", "i"), (")\n• ", ""), ("Section 4: ", "b"), ("Technical Design (", ""), ("26 Nov 2026", "i"), (")", "")],
                [("• ", ""), ("Backend, Rules Engine & APIs: ", "b"), ("@overseas/backend", "c"), (" 68-rule engine, §0.5 cap & ", ""), ("/api/*", "c"), (" routes (", ""), ("24 Nov 2026", "i"), (")\n• ", ""), ("Landing Page (", "b"), ("/", "c"), (") & Saved Plans Pond (", "b"), ("/plans", "c"), ("): ", "b"), ("4-theme horizon, pelagic walkthrough, Antarctic footer & WebGL Butterfly Koi Pond archive (", ""), ("24 Nov 2026", "i"), (")\n• ", ""), ("Admin Verification Console (", "b"), ("/admin", "c"), ("): ", "b"), ("RBAC/SSRF-guarded source curation desk (", ""), ("24 Nov 2026", "i"), (")", "")],
            ],
            [
                [("Ica Zika Hamizah\n", "b"), ("(Member 2 · ", ""), ("branch: icaz", "c"), (")", "")],
                [("• ", ""), ("Section 2: ", "b"), ("Problem and User Analysis (", ""), ("22 Nov 2026", "i"), (")\n• ", ""), ("Section 3: ", "b"), ("Proposed Solution (", ""), ("24 Nov 2026", "i"), (")", "")],
                [("• ", ""), ("3D Isometric Agent Office (", "b"), ("/office", "c"), ("): ", "b"), ("Spatial environment, floorplan prop architecture & camera bridge (", ""), ("25 Nov 2026", "i"), (")\n• ", ""), ("Contextual Koi Chatbot & Swarm Effects: ", "b"), ("Interactive speech bubbles, ", ""), ("FlyingChatbot, GlobalMascotChatbot", "c"), (" & multi-agent swarm web effects (", ""), ("26 Nov 2026", "i"), (")", "")],
            ],
            [
                [("Ni'mah Fauziyyah Atok\n", "b"), ("(Member 3 · ", ""), ("branch: ninim", "c"), (")", "")],
                [("• ", ""), ("Section 5: ", "b"), ("Development Plan (", ""), ("24 Nov 2026", "i"), (")\n• ", ""), ("Workstream B (1080p Video): ", "b"), ("End-to-end video production, storyboarding, narration & walkthrough capture (", ""), ("28 Nov 2026", "i"), (")", "")],
                [("• ", ""), ("Brand Identity & Visual System: ", "b"), ("Overseas brand identity, maritime compass emblem logo, sculpted graduate Koi mascot visual system & WCAG 2.2 AA/AAA contrast compliance (48/48 pairs) [37] (", ""), ("24 Nov 2026", "i"), (")", "")],
            ],
            [
                [("Aditya Reza Daffansyah\n", "b"), ("(Member 4 · ", ""), ("branch: dappen", "c"), (")", "")],
                [("• ", ""), ("Section 6: ", "b"), ("Validation and Impact (", ""), ("24 Nov 2026", "i"), (")\n• ", ""), ("Section 7: ", "b"), ("References and Declaration (", ""), ("26 Nov 2026", "i"), (")", "")],
                [("• ", ""), ("Six Specialist Agent Workstations & Plan Workspace UI: ", "b"), ("/office/inspector, /office/planner, /office/telegraphist, /office/cartographer, /office/examiner, /office/community", "c"), (" & 6-tab plan workspace UI refinement (", ""), ("/plans/[id]", "c"), (") (", ""), ("26 Nov 2026", "i"), (")", "")],
            ],
        ],
        [36, 55, 81],
        font_pt=7.1,
        header_bg=HEX_HDR_SOFT,
    )

    add_h2(doc, "5.4 Three Substantive Tasks Reserved for Final Day Build Session (16 Dec 2026) (Handbook p. 13 Rule 4)")
    add_card_grid(
        doc,
        [
            (
                "Task FD-1: Live Tier A Audit & §0.5 Unlock",
                [[("Promote core Tier A rules (LPDP SHARE/STEM, Chevening, Fulbright Master's) [6]–[9] from ", ""), ("0 Verified", "c"), (" seed status to human-verified status via side-by-side clause diffing in ", ""), ("/admin", "c"), (", persisting curator audit signatures and unlocking §0.5 cap live.", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "Task FD-2: Score Converter & Tier B/C Rules",
                [[('Build an interactive "What-If" GPA (4.00/4.30/100) and IELTS/TOEFL sub-band sensitivity workbench inside the ', ""), ("Check", "c"), (" tab, and expand full 7-area rule predicates for ", ""), ("lpdp-australia-awards", "c"), (" [13] and ", ""), ("gks-undergraduate", "c"), (" [19].", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "Task FD-3: Trial Fixes & Offline Bundle",
                [[("Integrate CV parser edge-case fixes and UX refinements measured during the 9–14 Dec 20-student trial, and package a zero-network-dependency local demonstration bundle for live Final Day judging in Bandung.", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
        ],
        font_pt=7.1,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 10 (CONTENT PAGE 9 OF 10): SECTION 6A
    # =========================================================================
    add_h1(doc, "6. Validation and Impact: Automated Verification and 20-Student Trial")
    add_h2(doc, "6.1 Actual Early Verification Results: 184/184 Automated Tests and Pipeline Benchmarks")
    add_para(
        doc,
        [
            ("Authored and verified by ", ""), ("Aditya Reza Daffansyah (", "b"), ("branch: dappen", "c"),
            (", 24–26 Nov 2026)", "b"), (". In accordance with Semifinal Evaluation Criterion 4 (", ""),
            ("Execution and Validation, 20%", "b"),
            (", Handbook p. 17) and General Rule 5, Overseas is backed by an executable verification suite spanning unit, golden, property-based, security, accessibility, and latency benchmarks:", ""),
        ],
        font_pt=8.6,
    )
    add_mlaku_table(
        doc,
        ["Verification Suite & Command", "Technical Scope & Invariants Verified", "Measured Result (30 Nov 2026)"],
        [
            [
                [("1. Golden Rules Engine Suite\n", "b"), ("tests/unit/engine.golden.test.ts", "c")],
                [("Evaluates 111 hand-audited candidate-rule scenarios across all 13 predicates, age anchor cut-offs (", ""), ("2026-12-31, 1992-04-02", "c"), ("), 2-year test validity floors, GPA scale conversions, and §0.5 severity capping (", ""), ("0", "c"), (" effective blockers while ", ""), ("0 Verified", "c"), (") [6]–[13], [32].", "")],
                [("111 / 111 Golden Tests Passing\n", "b"), ("(<25 ms engine execution)", "")],
            ],
            [
                [("2. Property-Based Invariants\n", "b"), ("tests/unit/engine.property.test.ts", "c")],
                [("Uses ", ""), ("fast-check", "c"), (" randomized property generators to prove engine determinism, rule-order permutation invariance, threshold monotonicity, and zero forbidden eligibility words (", ""), ("FORBIDDEN_WORD_RE", "c"), (") [31], [32].", "")],
                [("5 / 5 Property Suites Passing\n", "b"), ("(0 counterexamples)", "")],
            ],
            [
                [("3. Dataset Integrity Gate\n", "b"), ("pnpm validate-data", "c")],
                [("Enforces ", ""), ("D-1..D-14", "c"), (" and ", ""), ("G-CYC-1..G-CYC-8", "c"), (": unique IDs across providers/sources/schemes/cycles/rules, SHA-256 hash match (", ""), ("9084f564", "c"), ("), zero held schemes in client bundle (", ""), ("D-4", "c"), ("), and reason code template coverage (", ""), ("D-8", "c"), (").", "")],
                [("15 Schemes · 68 Rules\n", "b"), ("(0 schema or bundle errors)", "")],
            ],
            [
                [("4. OWASP Security & RBAC\n", "b"), ("tests/unit/security-enterprise.test.ts", "c")],
                [("Tests salted ", ""), ("scrypt", "c"), (" password verification, ", ""), ("HttpOnly", "c"), (" HMAC-SHA256 session tampering rejection, scholar vs. admin RBAC route isolation (", ""), ("401/307", "c"), ("), Same-Origin CSRF checks, and DNS SSRF private-IP blocking [38].", "")],
                [("8 / 8 Security Suites Passing\n", "b"), ("(100% boundary enforcement)", "")],
            ],
            [
                [("5. Multi-Agent, Chat Diff & WCAG 2.2\n", "b"), ("pnpm test & pnpm contrast", "c")],
                [("Verifies 2-wave SSE event reducer, closed 6-op ", ""), ("ChatProposalDiff", "c"), (" (", ""), ("baseHash", "c"), (" + 10-step Undo), PII redaction (", ""), ("scrubPii", "c"), (") [36], and ", ""), ("WCAG 2.2 Level AA/AAA", "b"), (" contrast ratios across all design tokens (>=4.5:1 text, >=3.0:1 UI) [37].", "")],
                [("184 / 184 Vitest Tests Passing\n48 / 48 WCAG 2.2 Contrast Pairs", "b")],
            ],
            [
                [("6. Source-Change Latency Benchmark\n", "b"), ("docs/evidence/source-check-latency.json", "c")],
                [("Measures ", ""), ("scripts/check-sources.ts", "c"), (" diffing 27 monitored source endpoints (5 changed, 2 unchanged, 20 unchecked) against local snapshot fixtures (", ""), ("simulated: true", "c"), (") and generating Plan Reviewer diffs.", "")],
                [("36.2 ms Total Duration\n", "b"), ("(maxSourceLatencyMs: 6.262 ms)", "")],
            ],
        ],
        [43, 86, 43],
        font_pt=7.3,
    )

    add_h2(doc, "6.2 Counterbalanced 20-Student Synthetic-CV Trial Protocol (9 to 14 December 2026)")
    add_para(
        doc,
        [
            ("In our Preliminary Abstract (10 November 2026), we committed to running an empirical validation trial with ", ""),
            ("20 Indonesian students using synthetic CVs", "b"), (" during ", ""),
            ("9 to 14 December 2026", "b"),
            (" against three quantitative acceptance targets grounded in Cognitive Load Theory [26] and financial-aid assistance research [28]:", ""),
        ],
        font_pt=8.6,
    )
    add_card_grid(
        doc,
        [
            (
                "Experimental Design & Synthetic-CV Privacy Safety",
                [
                    [("• Cohort (", "b"), ("N", "bi"), (" = 20): ", "b"), ("20 Indonesian students and recent graduates (undergraduate seniors, fresh graduates, and young professionals across STEM and social sciences).", "")],
                    [("• Synthetic Dossiers (Handbook p. 10 Rule 8 & UU PDP [36]): ", "b"), ("Every participant receives standardized synthetic CV files (", ""), ("PDF/DOCX", "c"), (" mirroring Indonesian GPA, TOEFL/IELTS, and internship patterns) so ", ""), ("zero personal participant PII is collected or exposed", "b"), (".", "")],
                    [("• 2x2 Counterbalanced Crossover: ", "b"), ("Participants are randomized into Group AB (", ""), ("Manual -> Overseas", "i"), (") and Group BA (", ""), ("Overseas -> Manual", "i"), (") across two balanced 3-scheme task sets (Set 1: ", ""), ("LPDP SHARE [6], Chevening [8], MEXT [11]", "i"), ("; Set 2: ", ""), ("LPDP STEM [7], Fulbright Master's [9], Australia Awards [10]", "i"), (") to eliminate order effects.", "")],
                ],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "Task Protocol per Condition",
                [
                    [("• Condition M (Manual Baseline): ", "b"), ("Using standard web search, official scholarship portals, and a structured worksheet, the participant checks eligibility across all 7 areas for 3 schemes, lists missing documents/tests, and compares stipend vs. city living costs.", "")],
                    [("• Condition O (Overseas Assisted): ", "b"), ("The participant drops the assigned synthetic CV on ", ""), ("/start", "c"), (", completes adaptive follow-up chips, reviews the ", ""), ("/office", "c"), (" 3D screening and 6-tab workspace (", ""), ("Check, To do, Timeline, Costs, Documents", "c"), ("), and checks ", ""), ("/map", "c"), (".", "")],
                    [("• Recorded Telemetry: ", "b"), ("Task completion time (stopwatch seconds), cell-by-cell rule verdict matrix (21 area judgments per participant), and System Usability Scale (SUS) + trust questionnaire.", "")],
                ],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
        ],
        font_pt=7.3,
    )
    add_mlaku_table(
        doc,
        ["Quantitative Target (From Abstract)", "Formal Metric Definition & Evaluation Method", "Acceptance Criterion"],
        [
            [
                [("Target 1: Preparation Time (>=50% Shorter) [26]", "b")],
                [("Within-subject percentage time reduction dT_i = (T_manual,i - T_overseas,i) / T_manual,i across all 20 participants completing the 3-scheme readiness & living-cost audit.", "")],
                [("Median dT >= 50%\n", "b"), ("(Wilcoxon signed-rank p < 0.01)", "")],
            ],
            [
                [("Target 2: Rule Verdict Agreement (>=90%) [28]", "b")],
                [("Concordance rate between Overseas deterministic rule verdicts (", ""), ("Met, Partly met, Not met, Unknown", "c"), (") and a dual-annotated manual ground-truth audit of the official provider portals [6]–[11].", "")],
                [("Agreement >= 90.0%\n", "b"), ("(Point-by-point clause audit)", "")],
            ],
            [
                [("Target 3: Source-Change Flagging (<1 Hour)", "b")],
                [("Elapsed latency from injecting a controlled requirement change into the monitored source snapshot fixture to the amber warning lamp illuminating on ", ""), ("/plans", "c"), (" and surfacing the 3-part diff (", ""), ("Changed, Missing, Next", "c"), (").", "")],
                [("Latency < 1 Hour\n", "b"), ("(Local pipeline: 36.2 ms, simulated)", "")],
            ],
        ],
        [44, 84, 44],
        font_pt=7.3,
        header_bg=HEX_HDR_SOFT,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 11 (CONTENT PAGE 10 OF 10): SECTION 6B
    # =========================================================================
    add_h1(doc, "6. Validation and Impact: Benefit, Risks, Privacy (UU PDP), and Sustainability")
    add_h2(doc, "6.3 Expected Benefit for Indonesian Students and Campus Ecosystems (Case 1 Impact)")
    add_card_grid(
        doc,
        [
            (
                "1. Individual Applicants [25], [26]",
                [[("Cuts multi-portal scholarship screening from hours to ", ""), ("<3 minutes", "b"), (". Students immediately see which requirements are ", ""), ("Met", "c"), (", which need confirmation, what exact GPA/test/work-hour gap remains [3], [19], and how stipends compare against UKVI, JASSO, and DAAD monthly living-cost benchmarks [33]–[35].", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "2. Campus Mentors & Clubs",
                [[("Equips GDGoC chapters, university BEM scholarship desks, and PPI study-abroad mentors with an auditable advising workbench where every rule cites its official ministerial or embassy URL [6]–[20] and displays a transparent verification badge (", ""), ("0 Verified", "c"), (" vs. verified).", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
            (
                "3. Regional & Financial Equity [29]",
                [[("Evaluates outer-province and affirmation tracks (", ""), ("LPDP Afirmasi", "c"), (" [6] and ", ""), ("Australia Awards ETG", "c"), (" [10]), provides quote-backed essay/CV checks (", ""), ("Examiner", "c"), ("), and delivers bilingual (EN/ID) guidance at ", ""), ("Rp 0 cost", "b"), (" compared to Rp 5–25M commercial agencies.", "")]],
                HEX_TINT_BG,
                HEX_NOTE_BORDER,
            ),
        ],
        font_pt=7.4,
    )

    add_h2(doc, "6.4 Technical, Operational, and Legal Risk Matrix")
    add_mlaku_table(
        doc,
        ["Risk Factor", "Severity", "Implemented Architectural Mitigation in Overseas", "Risk Owner"],
        [
            [
                [("R1. Outdated or Misread Scholarship Guidelines", "b")],
                [("High", "b")],
                [("Every rule links directly to its official portal with an ", ""), ("asOf", "c"), (" date (", ""), ("2026-11-20", "c"), (") [6]–[20]; unverified rules are badged ", ""), ("0 Verified", "c"), (" and capped by ", ""), ("§0.5", "b"), (" (", ""), ("0", "c"), (" effective blockers); source changes trigger the 3-part Plan Reviewer and require human curator approval on ", ""), ("/admin", "c"), (" before promotion.", "")],
                [("Ica Zika H.\n(Data Lead)", "")],
            ],
            [
                [("R2. LLM Hallucination [31] or API Quota (429/503) Exhaustion", "b")],
                [("High", "b")],
                [("Symbolic engine computes all rule verdicts [32]; ", ""), ("guardLiveAgentText", "c"), (" strips ", ""), ("%, eligible, guaranteed", "c"), ("; 2-wave batching cuts calls by ~70% across a 4-model Gemini cascade (", ""), ("2.5-flash -> 3.5-lite -> 3.1-lite -> gemma-4", "c"), (") with 60s cooldowns + 100% deterministic offline fallback.", "")],
                [("Aditya Reza D.\n(AI/QA Lead)", "")],
            ],
            [
                [("R3. Noisy, Multi-Column, or Scanned Student CVs", "b")],
                [("Medium", "b")],
                [("3-tier extraction cascade (Microsoft ", ""), ("MarkItDown", "c"), (" CLI -> native ", ""), ("node:zlib", "c"), (" DOCX/PDF -> Gemini Vision OCR fallback for <30 words/images) paired with editable extracted profile chips on ", ""), ("/start", "c"), (" so users can correct any field before screening.", "")],
                [("Ni'mah F. A. &\nAditya Reza D.", "")],
            ],
            [
                [("R4. Student Personal Data / NIK Exposure [36]", "b")],
                [("High", "b")],
                [("Stateless API (", ""), ("Cache-Control: no-store", "c"), ("), zero raw CV persistence in ", ""), ("localStorage", "c"), (" or server disk, automated regex PII redaction (", ""), ("scrubPii", "c"), (" strips 16-digit NIKs, phones, emails), and HTTP ", ""), ("400 CV_TEXT_FORBIDDEN_IN_CHAT", "c"), (" guard on ", ""), ("/api/chat", "c"), (".", "")],
                [("Arya Bisma P. R.\n(Security Lead)", "")],
            ],
            [
                [("R5. SSRF or Unauthorized Source Registry Tampering [38]", "b")],
                [("Medium", "b")],
                [("/admin", "c"), (" and ", ""), ("/api/admin/*", "c"), (" enforce signed ", ""), ("HttpOnly", "c"), (" admin RBAC cookies, Same-Origin CSRF checks, sliding-window rate limits, and DNS-resolving SSRF filters blocking RFC 1918, loopback, link-local (", ""), ("169.254.0.0/16", "c"), ("), CGNAT, and IPv6 private ranges [38].", "")],
                [("Arya Bisma P. R.\n(Security Lead)", "")],
            ],
        ],
        [40, 17, 88, 27],
        font_pt=7.3,
    )

    add_h2(doc, "6.5 Indonesian UU PDP (Law No. 27/2022) Statutory Compliance Matrix [36] and Sustainability")
    add_mlaku_table(
        doc,
        ["UU PDP Provision (Law No. 27 of 2022) [36]", "Implemented Technical Control in Overseas"],
        [
            [[("Article 16 (Data Minimization & Retention)", "b")], [("Raw CV files and extracted text exist only in transient memory (temp files deleted in ", ""), ("finally", "c"), ("). Saved plans in ", ""), ('localStorage["overseas.plans"]', "c"), (" (capped at 20) store only structured verdicts and action items, never raw CV text.", "")]],
            [[("Article 20 (Explicit Prior Informed Consent)", "b")], [("/start", "c"), (" blocks CV file selection until the student actively ticks the bilingual consent checkbox explaining local extraction and PII-scrubbed processing.", "")]],
            [[("Article 34 (Automated Profiling Safeguard)", "b")], [("Deterministic rules engine + §0.5 severity cap prevents automated hard rejection on unverified rules; every rule exposes its official source URL for human inspection.", "")]],
            [[("Article 44 (Right to Erasure / Deletion)", "b")], [("One-click ", ""), ("Delete CV", "b"), (" on ", ""), ("/start", "c"), (" and ", ""), ("Delete My Data", "b"), (" on ", ""), ("/about", "c"), (" immediately wipe ", ""), ("overseas.plans, overseas.personal", "c"), (", and session state.", "")]],
            [[("Article 56 (Cross-Border Transfer Safeguard)", "b")], [("scrubPii", "c"), (" and ", ""), ("scrubUserMessage", "c"), (" redact 16-digit Indonesian NIKs, phone numbers, and emails before any outbound Gemini request, and ", ""), ("Consul", "c"), (" receives zero CV text.", "")]],
        ],
        [52, 120],
        font_pt=7.4,
        header_bg=HEX_HDR_SOFT,
    )

    add_note_box(
        doc,
        [
            [
                ("6.6 Sustainability and Post-Competition Handover: ", "b"),
                ("Because Tier-1/2 CV parsing (", ""), ("MarkItDown", "c"), (" CLI + native JS) and deterministic rule evaluation consume ", ""),
                ("0 LLM tokens", "b"),
                (" and <50 ms of CPU time, and 2-wave Gemini Flash batching cuts live token usage by ~70% with full offline fallback, Overseas operates at near-zero hosting cost. Declarative JSON rules (", ""),
                ("data/research/schemes.json", "c"), (") paired with ", ""), ("/admin", "c"),
                (" allow GDGoC ITB and campus scholarship clubs to audit semi-annual cycle updates without rewriting code.", ""),
            ]
        ],
        font_pt=8.0,
    )

    doc.add_page_break()

    # =========================================================================
    # PAGE 12 (REFERENCES 1/2 - EXCLUDED FROM 10-PAGE LIMIT)
    # =========================================================================
    add_h1(doc, "7. Third-Party Resources, Material AI Disclosure, and References (Part 1)")
    add_h2(doc, "7.1 Third-Party Resources, Frameworks, Fonts, and Datasets Attribution (Handbook p. 8–9, 12)")
    add_para(
        doc,
        [
            ("All substantive product logic (including the deterministic 68-rule engine, 13 predicate evaluators, §0.5 severity cap, 3-tier local CV extractor, 2-wave multi-agent SSE orchestrator, 6 specialist workstations, 6-tab readiness workspace, Natural Earth SVG cartographic studio, and OWASP RBAC/SSRF security boundary) was built originally by Team ", ""),
            ("digendongtitut", "c"), (" for STACK 2026. Open-source libraries and public assets are attributed below (complete register in ", ""),
            ("docs/credits.md", "c"), ("):", ""),
        ],
        font_pt=8.5,
    )
    add_mlaku_table(
        doc,
        ["Category", "Third-Party Resource & Upstream Author", "License", "Usage & Integration in Overseas"],
        [
            [[("Web, Schema & QA Stack", "b")], [("Next.js 16.4.6 & React 19.2.3 (Vercel/Meta), TypeScript 5.8 (Microsoft), Zod v4 (Colinhacks), Vitest & ", ""), ("fast-check", "c"), (", Playwright", "")], [("MIT / Apache-2.0", "")], [("App Router frontend/API runtime, shared schema contracts, 184 unit/property tests, and E2E/PDF verification.", "")]],
            [[("3D Engine & Office Scene", "b")], [("Three.js & ", ""), ("OrbitControls", "c"), (" (Three.js Authors); ", ""), ("agent-office / agentic-office", "c"), (" 3D floorplan engine (", ""), ("niklan1110", "c"), (")", "")], [("MIT License", "")], [("Self-hosted WebGL 3D renderer in ", ""), ("public/agent-office/", "c"), (", bridged by our original ", ""), ("overseas-office.js", "c"), (" to the 7 Overseas agents.", "")]],
            [[("Local Document CLI", "b")], [("Microsoft ", ""), ("MarkItDown", "c"), (" CLI (", ""), ("github.com/microsoft/markitdown", "c"), (")", "")], [("MIT License", "")], [("Tier-1 zero-token local PDF/DOCX text extraction via sandboxed ", ""), ("execFile", "c"), (".", "")]],
            [[("Typography & Icons", "b")], [("Google Sans, Google Sans Mono, Fraunces, Nunito, Source Serif 4, IM Fell English, Pixelify Sans", "c"), ("; Lucide Icons", "")], [("SIL OFL 1.1 / Apache-2.0 / ISC", "")], [("Proposal and web typography (", ""), ("frontend/app/fonts/", "c"), (") with bundled license texts and single 24x24 icon set.", "")]],
            [[("Cartography & Visuals", "b")], [("Natural Earth 110m Vectors (", ""), ("naturalearthdata.com", "c"), ("); Wikimedia Commons & Sketchfab pre-rendered ASCII grids; Koi study sprites (M. Budarina)", "")], [("CC0, CC BY / BY-SA, Study Asset", "")], [("Pre-projected SVG world coastlines on ", ""), ("/map", "c"), (", quantized true-color ASCII horizon/marine life on ", ""), ("/", "c"), (", and WebGL koi pond on ", ""), ("/plans", "c"), (".", "")]],
        ],
        [33, 62, 26, 51],
        font_pt=7.3,
    )

    add_h2(doc, "7.2 Material AI Assistance Disclosure (STACK 2026 Handbook, p. 10 Rules 4–5 & p. 12)")
    add_note_box(
        doc,
        [
            [
                ("1. In-Product Runtime AI (Google Gemini API): ", "b"),
                ("Overseas calls the Google Generative Language API (", ""),
                ("gemini-2.5-flash", "c"), (" primary, cascading on HTTP ", ""), ("429/503", "c"),
                (" to ", ""), ("gemini-3.5-flash-lite, gemini-3.1-flash-lite, gemma-4-26b-a4b-it", "c"),
                (") in ", ""), ("/api/cv-analyze", "c"), (" (structured profile JSON & Tier-3 Vision OCR fallback), ", ""),
                ("/api/run", "c"), (" (2-wave batched synthesis across the 7 agents), ", ""), ("/api/document-review", "c"),
                (" (", ""), ("Examiner", "c"), (" rubric feedback), and ", ""), ("/api/chat", "c"), (" (bilingual ", ""),
                ("Postmaster", "c"), (" assistant). Runtime AI never computes rule eligibility verdicts [31], [32], receives only PII-scrubbed text (", ""),
                ("scrubPii", "c"), (") [36], is filtered by ", ""), ("guardLiveAgentText", "c"),
                (", and falls back to deterministic templates (badged ", ""), ("Simulated", "c"), (") when ", ""),
                ("GEMINI_API_KEY", "c"), (" is unset.", ""),
            ],
            [
                ("2. Development-Time AI Assistance (Claude Code / Anthropic Claude & Google Gemini): ", "b"),
                ("Used during development to assist with initial scholarship portal research summarization (", ""),
                ("data/research/overseas_research.md", "c"),
                ("), TypeScript refactoring, test scaffolding, and documentation proofreading. Per ", ""),
                ("Handbook p. 10 Rule 5", "b"), (", all four registered members of Team ", ""), ("digendongtitut", "c"),
                (" reviewed, tested, and verified every rule predicate, architectural module, security guard, and test suite, and accept full responsibility for the work.", ""),
            ],
        ],
        font_pt=7.8,
    )

    add_h2(doc, "7.3 Numbered IEEE/ACM References ([1] to [11]: Preliminary Abstract Core & Tier A Official Portals)")
    refs_part1 = [
        [("[1] ", "b"), ("Team ", ""), ("digendongtitut", "c"), (', "Team survey of 54 Indonesian students on scholarship preparation," Online convenience sample (N = 54; 37 [69%] reported scattered information, 35 [65%] lacked reliable living-cost data, 26 [48%] reported confusion over requirement conversions), 7–9 Nov. 2026.', "")],
        [("[2] ", "b"), ('Monash University Indonesia, "Differences Between LPDP Regular and Affirmation Scholarships," ', ""), ("Monash University Indonesia News", "i"), (", ", ""), ("https://www.monash.edu/indonesia/news/differences-between-lpdp-regular-and-affirmation-scholarships-lpdpcampaignen", "c"), (", accessed 10 Nov. 2026.", "")],
        [("[3] ", "b"), ('Chevening Scholarships (UK Foreign, Commonwealth & Development Office), "Work experience: Who can apply," ', ""), ("Chevening Official Portal", "i"), (", ", ""), ("https://www.chevening.org/scholarships/who-can-apply/work-experience/", "c"), (", accessed 10 Nov. 2026.", "")],
        [("[4] ", "b"), ('INDBeasiswa, "About Us: Informasi Beasiswa Terbaru," ', ""), ("INDBeasiswa Portal", "i"), (", ", ""), ("https://indbeasiswa.com/about-us/", "c"), (", accessed 9 Nov. 2026.", "")],
        [("[5] ", "b"), ('Mastersportal (Studyportals B.V.), "Find Scholarships to Finance Your Study" (cited in Preliminary Abstract as Masterportals), ', ""), ("Mastersportal Scholarship Directory", "i"), (", ", ""), ("https://www.mastersportal.com/scholarships/", "c"), (", accessed 9 Nov. 2026.", "")],
        [("[6] ", "b"), ('Lembaga Pengelola Dana Pendidikan (LPDP), Ministry of Finance of the Republic of Indonesia, "Beasiswa SHARE (Social, Humanities, Art for People, Religious Study, Economics): Kebijakan dan Persyaratan Tahap 2 Tahun 2026," ', ""), ("LPDP Official Portal", "i"), (", ", ""), ("https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-share/beasiswa-share/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[7] ", "b"), ('Lembaga Pengelola Dana Pendidikan (LPDP), Ministry of Finance of the Republic of Indonesia, "Beasiswa STEM Industri Strategis: Persyaratan Umum dan Khusus," ', ""), ("LPDP Official Portal", "i"), (", ", ""), ("https://lpdp.kemenkeu.go.id/en/beasiswa/beasiswa-stem-industri-strategis/industri-strategis/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[8] ", "b"), ('Chevening Scholarships (UK FCDO), "Chevening in Indonesia & Eligibility Criteria (2027/28 Application Cycle)," ', ""), ("Chevening Official Portal", "i"), (", ", ""), ("https://www.chevening.org/scholarship/indonesia/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[9] ", "b"), ('American Indonesian Exchange Foundation (AMINEF / Fulbright Indonesia), "Fulbright Master\'s Degree Scholarship: Eligibility and Application Guidelines (2027 Cycle)," ', ""), ("AMINEF Official Portal", "i"), (", ", ""), ("https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/fulbright-masters-degree-scholarship/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[10] ", "b"), ('Australia Awards in Indonesia (DFAT, Australian Government), "Australia Awards Scholarships (PhD and Masters): General Requirements, Supporting Documents, and Important Dates (2028 Intake)," ', ""), ("Australia Awards Indonesia Official Portal", "i"), (", ", ""), ("https://www.australiaawardsindonesia.org/content/158/12/general-requirements?sub=true", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[11] ", "b"), ('Embassy of Japan in Indonesia & Ministry of Education, Culture, Sports, Science and Technology (MEXT), "Beasiswa Pemerintah Jepang (MEXT): Research Students (Embassy Recommendation FY2027 Guidelines)," ', ""), ("Embassy of Japan in Indonesia Official Portal", "i"), (", ", ""), ("https://www.id.emb-japan.go.jp/itpr_id/sch_rs.html", "c"), (", accessed 20 Nov. 2026.", "")],
    ]
    for ref in refs_part1:
        add_para(doc, ref, font_pt=7.3, align=WD_ALIGN_PARAGRAPH.LEFT, space_before=0, space_after=2.2, line_spacing=1.14)

    doc.add_page_break()

    # =========================================================================
    # PAGE 13 (REFERENCES 2/2 - EXCLUDED FROM 10-PAGE LIMIT)
    # =========================================================================
    add_h1(doc, "7. Numbered IEEE/ACM References (Part 2: [12] to [38])")
    add_h2(doc, "7.3 Numbered References Continued (Official Portals [12]–[20], Academic Literature [21]–[32] & Standards [33]–[38])")
    refs_part2 = [
        [("[12] ", "b"), ('German Academic Exchange Service (DAAD), "Development-Related Postgraduate Courses (EPOS): Programme Brochure 2026/27," ', ""), ("DAAD Official Portal", "i"), (", ", ""), ("https://www.daad.de/epos-info", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[13] ", "b"), ('Lembaga Pengelola Dana Pendidikan (LPDP) & Australia Awards in Indonesia, "LPDP-Australia Awards Scholarship: General Requirements," ', ""), ("Australia Awards Indonesia Official Portal", "i"), (", ", ""), ("https://www.australiaawardsindonesia.org/content/1000279/12/general-requirements?sub=true", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[14] ", "b"), ('American Indonesian Exchange Foundation (AMINEF), "Fulbright Doctoral Degree (PhD) Scholarship: Deadlines & Timeline," ', ""), ("AMINEF Official Portal", "i"), (", ", ""), ("https://www.aminef.or.id/grants-for-indonesians/deadlines-timeline/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[15] ", "b"), ('Kementerian Pendidikan Tinggi, Sains, dan Teknologi RI (Kemdiktisaintek) & New Zealand MFAT, "Pembukaan Manaaki New Zealand Scholarship Programme Intake 2027," ', ""), ("Kemdiktisaintek Official Announcement", "i"), (", ", ""), ("https://kemdiktisaintek.go.id/announcement/article/pembukaan-manaaki-new-zealand-scholarship-programme-intake-2027", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[16] ", "b"), ('Direktorat Jenderal Pendidikan Tinggi (Ditjen Dikti, Kemdiktisaintek) & Tempus Public Foundation, "Surat Pengumuman Hasil Seleksi Beasiswa Stipendium Hungaricum Tahun 2026," ', ""), ("Ditjen Dikti Official Announcement PDF", "i"), (", ", ""), ("https://dikti.go.id/api/file/humas-production/announcements/2026/6/files/cc2bbf9d-07e6-4d5e-92ea-ba6bffb6e210/20260629174021Surat_Pengumuman_SH_2026.pdf", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[17] ", "b"), ('Presidency for Turks Abroad and Related Communities (YTB), "Türkiye Scholarships 2026 Applications," ', ""), ("Türkiye Bursları Official Portal", "i"), (", ", ""), ("https://turkiyeburslari.gov.tr/announcements/turkiye-scholarships-2026-applications-121", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[18] ", "b"), ('European Commission, "Erasmus Mundus Joint Masters: Opportunities for Individuals (Students)," ', ""), ("Erasmus+ Official Portal", "i"), (", ", ""), ("https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-masters", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[19] ", "b"), ('Embassy of the Republic of Korea in Indonesia & National Institute for International Education (NIIED), "Global Korea Scholarship Undergraduate (GKS-U) 2026 Selection Notice for Indonesian Applicants," ', ""), ("Ministry of Foreign Affairs Republic of Korea Embassy in Indonesia", "i"), (", ", ""), ("https://id.mofa.go.kr/id-id/brd/m_2707/view.do?seq=761620", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[20] ", "b"), ('American Indonesian Exchange Foundation (AMINEF / Fulbright Indonesia), "Hubert H. Humphrey Fellowship Program for Mid-Career Professionals," ', ""), ("AMINEF Official Portal", "i"), (", ", ""), ("https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/fellowships/hubert-h-humphrey-fellowship-program-mid-career-professionals/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[21] ", "b"), ('UNESCO Institute for Statistics (UIS), "Global Flow of Tertiary-Level Students: Outbound Internationally Mobile Students from Indonesia," ', ""), ("UNESCO UIS Data Browser: Education & Outbound Mobility Indicators", "i"), (", Montreal, Canada, 2024. Available: ", ""), ("https://databrowser.uis.unesco.org/", "c")],
        [("[22] ", "b"), ("Institute of International Education (IIE), ", ""), ("Open Doors Report on International Educational Exchange: Indonesia Country Fact Sheet (2023/2024)", "i"), (", Sponsored by the U.S. Department of State Bureau of Educational and Cultural Affairs, New York, NY, USA: IIE, 2024. Available: ", ""), ("https://opendoorsdata.org/", "c")],
        [("[23] ", "b"), ("Kementerian Pendidikan Tinggi, Sains, dan Teknologi Republik Indonesia (Kemdiktisaintek) & Badan Pusat Statistik (BPS), ", ""), ("Statistik Pendidikan Tinggi (Higher Education Statistical Yearbook) / Pangkalan Data Pendidikan Tinggi (PDDikti)", "i"), (", Jakarta, Indonesia: Sekretariat Direktorat Jenderal Pendidikan Tinggi, 2024. Available: ", ""), ("https://pddikti.kemdiktisaintek.go.id/", "c")],
        [("[24] ", "b"), ("Lembaga Pengelola Dana Pendidikan (LPDP), ", ""), ("Laporan Tahunan LPDP (LPDP Annual Report): Transformasi Sumber Daya Manusia menuju Indonesia Emas 2045", "i"), (", Jakarta, Indonesia: Ministry of Finance of the Republic of Indonesia, 2024/2025. Available: ", ""), ("https://lpdp.kemenkeu.go.id/", "c")],
        [("[25] ", "b"), ("P. Herd and D. P. Moynihan, ", ""), ("Administrative Burden: Policymaking by Other Means", "i"), (". New York, NY, USA: Russell Sage Foundation, 2018. Available: ", ""), ("https://www.russellsage.org/publications/administrative-burden", "c")],
        [("[26] ", "b"), ('J. Sweller, "Cognitive load during problem solving: Effects on learning," ', ""), ("Cognitive Science", "i"), (", vol. 12, no. 2, pp. 257–285, Apr.–Jun. 1988, doi: ", ""), ("10.1207/s15516709cog1202_4", "c"), (".", "")],
        [("[27] ", "b"), ('S. M. Dynarski and J. E. Scott-Clayton, "The cost of complexity in federal student aid: Lessons from optimal tax theory and behavioral economics," ', ""), ("National Tax Journal", "i"), (", vol. 59, no. 2, pp. 319–356, Jun. 2006, doi: ", ""), ("10.17310/ntj.2006.2.07", "c"), (".", "")],
        [("[28] ", "b"), ('E. P. Bettinger, B. T. Long, P. Oreopoulos, and L. Sanbonmatsu, "The role of application assistance and information in college decisions: Results from the H&R Block FAFSA experiment," ', ""), ("The Quarterly Journal of Economics", "i"), (", vol. 127, no. 3, pp. 1205–1242, Aug. 2012, doi: ", ""), ("10.1093/qje/qjs017", "c"), (".", "")],
        [("[29] ", "b"), ('C. Hoxby and C. Avery, "The missing \'one-offs\': The hidden supply of high-achieving, low-income students," ', ""), ("Brookings Papers on Economic Activity", "i"), (", vol. 2013, no. 1, pp. 1–65, Spring 2013, doi: ", ""), ("10.1353/eca.2013.0000", "c"), (".", "")],
        [("[30] ", "b"), ('B. L. Castleman and L. C. Page, "Summer melt: Supporting low-income students through the transition to college," ', ""), ("Journal of Human Resources", "i"), (", vol. 50, no. 1, pp. 104–138, Winter 2015, doi: ", ""), ("10.3368/jhr.50.1.104", "c"), (".", "")],
        [("[31] ", "b"), ('Z. Ji, N. Lee, R. Frieske, T. Yu, D. Su, Y. Xu, E. Ishii, Y. Bang, A. Madotto, and P. Fung, "Survey of hallucination in natural language generation," ', ""), ("ACM Computing Surveys", "i"), (", vol. 55, no. 12, Art. no. 248, pp. 1–38, Mar. 2023, doi: ", ""), ("10.1145/3571730", "c"), (".", "")],
        [("[32] ", "b"), ('A. d\'Avila Garcez and L. C. Lamb, "Neurosymbolic AI: The 3rd wave," ', ""), ("Artificial Intelligence Review", "i"), (", vol. 56, no. 11, pp. 12387–12406, Nov. 2023, doi: ", ""), ("10.1007/s10462-023-10448-w", "c"), (".", "")],
        [("[33] ", "b"), ('UK Visas and Immigration (UKVI), Home Office, United Kingdom, "Student visa: Money you need (Maintenance funds requirement)," ', ""), ("GOV.UK Official Guidance", "i"), (" (licensed under Open Government Licence v3.0), ", ""), ("https://www.gov.uk/student-visa/money", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[34] ", "b"), ('Japan Student Services Organization (JASSO) & Study in Japan, "Cost of Living & Result of Lifestyle Survey of Privately Financed International Students," ', ""), ("Study in Japan Official Portal (MEXT/JASSO)", "i"), (", ", ""), ("https://www.studyinjapan.go.jp/en/life/cost-of-living/", "c"), (", accessed 20 Nov. 2026.", "")],
        [("[35] ", "b"), ('German Academic Exchange Service (DAAD), "Study in Germany: Cost of Living and Proof of Financial Resources (Sperrkonto / BAföG Benchmark)" (', ""), ("https://www.daad.de/de/in-deutschland-studieren/leben-in-deutschland/finanzen/", "c"), (') and Numbeo, "Terms of Use: Automated Scraping Prohibition and Licensing Policy" (', ""), ("https://www.numbeo.com/common/terms_of_use.jsp", "c"), ("), accessed 20 Nov. 2026.", "")],
        [("[36] ", "b"), ("Republic of Indonesia, ", ""), ("Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi (Law No. 27 of 2022 on Personal Data Protection / UU PDP)", "i"), (", State Gazette of the Republic of Indonesia Year 2022 No. 196, promulgated 17 Oct. 2022 (full enforcement effective 17 Oct. 2024 per Art. 74). Available: ", ""), ("https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022", "c")],
        [("[37] ", "b"), ("World Wide Web Consortium (W3C), ", ""), ("Web Content Accessibility Guidelines (WCAG) 2.2", "i"), (", W3C Recommendation, C. Adams, A. Campbell, M. Cooper, and A. Kirkpatrick, Eds., 5 Oct. 2023. Available: ", ""), ("https://www.w3.org/TR/WCAG22/", "c")],
        [("[38] ", "b"), ("Open Worldwide Application Security Project (OWASP), ", ""), ("OWASP Server-Side Request Forgery (SSRF) Prevention Cheat Sheet", "i"), (" and ", ""), ("OWASP Application Security Verification Standard (ASVS) v4.0.3", "i"), (", OWASP Foundation, 2024. Available: ", ""), ("https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html", "c")],
    ]
    for ref in refs_part2:
        add_para(doc, ref, font_pt=7.2, align=WD_ALIGN_PARAGRAPH.LEFT, space_before=0, space_after=2.0, line_spacing=1.13)

    doc.add_page_break()

    # =========================================================================
    # PAGE 14 (APPENDIX: SIGNED DECLARATION OF ORIGINALITY - EXCLUDED)
    # =========================================================================
    add_h1(doc, "Appendix: Signed Declaration of Originality")
    add_mlaku_table(
        doc,
        ["Registration Field", "Official Submission Detail", "Phase / Reference", "Verified Value"],
        [
            [[("Team Name", "b")], [("digendongtitut", "b")], [("Submission Phase", "b")], [("Semifinal Phase (30 November 2026)", "")]],
            [[("Project Title", "b")], [("Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner", "b")], [("Primary Case", "b")], [("Case 1: Smarter Campus and Learning", "")]],
            [[("Official Repository", "b")], [("https://github.com/ITHACKITS/GDGOC-ITB", "c")], [("Dataset Snapshot", "b")], [("2026.11.20-seed", "c"), (" · SHA-256 ", ""), ("9084f564", "c")]],
        ],
        [34, 62, 32, 44],
        font_pt=7.9,
        header_bg=HEX_HDR_SOFT,
    )

    add_para(
        doc,
        [
            ("We, the undersigned registered members of Team ", ""), ("digendongtitut", "bc"),
            (", hereby formally declare and certify to the Organizing Committee and Panel of Judges of ", ""),
            ("STACK 2026 (Solution Technology Arena for Coding & Knowledge)", "b"),
            (" organized by ", ""), ("Google Developer Group on Campus Institut Teknologi Bandung (GDGoC ITB)", "b"), (" that:", ""),
        ],
        font_pt=8.9,
    )

    add_note_box(
        doc,
        [
            [("1. Newly Created Original Work (Handbook p. 8–9): ", "b"), ("The project ", ""), ("Overseas: Multi-Agent Scholarship Readiness Assessment and Personalized Study-Abroad Planner", "i"), (", including its source code repository, deterministic rules engine, 68 encoded scholarship predicates, multi-agent workflow, Semifinal Proposal, and explanatory video, is our own original work newly created during STACK 2026. It has never been submitted to any previous competition, academic capstone, or pre-existing product, nor copied or outsourced from any other team.", "")],
            [("2. Project Continuity Through Final Phase (Handbook p. 9 & p. 12): ", "b"), ("We have continuously developed the same original project and primary challenge case (", ""), ("Case 1: Smarter Campus and Learning", "i"), (") submitted in our Preliminary Abstract on 10 November 2026, and we retain substantive, traceable engineering tasks (Tasks FD-1, FD-2, and FD-3 in Section 5.4) for the Final Day Build Session on 16 December 2026.", "")],
            [("3. Truthful Reporting and Identification of Simulated Features (Handbook p. 9 Rules 5–7): ", "b"), ("All research findings (our ", ""), ("N", "i"), (" = 54 student convenience survey [1]), test metrics (", ""), ("184/184", "c"), (" passing Vitest tests, ", ""), ("48/48", "c"), (" WCAG 2.2 contrast checks [37]), dataset figures (", ""), ("15", "c"), (" shipped schemes, ", ""), ("68", "c"), (" rules [6]–[20]), and development progress are reported accurately. Every unverified or simulated element (specifically the ", ""), ("0/68", "c"), (" human-verified status in our seed dataset, local snapshot fixture comparison ", ""), ("simulated: true", "c"), (" in ", ""), ("scripts/check-sources.ts", "c"), (", no-API-key deterministic replay fallbacks, and synthetic demo dossiers) is transparently identified in Section 5.2 and inside the product UI.", "")],
            [("4. Third-Party Attribution, Material AI Disclosure, and Team Responsibility (Handbook p. 8–10): ", "b"), ("All public frameworks, libraries, fonts, icons, and datasets are used in compliance with their licenses and attributed in Section 7.1 and ", ""), ("docs/credits.md", "c"), (". All material AI assistance (both runtime Google Gemini API synthesis and development-time AI coding and research assistance) is disclosed in Section 7.2 and ", ""), ("README.md", "c"), (". Every team member understands, tests, and takes full responsibility for our work.", "")],
        ],
        bg=HEX_TINT_BG,
        border=HEX_NOTE_BORDER,
        font_pt=8.3,
    )

    add_h2(doc, "Executed by All Four Registered Members of Team digendongtitut (Bandung, 30 November 2026)")
    add_mlaku_table(
        doc,
        ["Role & Git Branch", "Registered Member Name", "Eligibility Status", "Digital Signature & Execution Date"],
        [
            [[("Team Leader (", "b"), ("main", "c"), (")", "b")], [("Arya Bisma Putra Refman", "b")], [("Active University Student · WNI", "")], [("Signed: ", "i"), ("Arya Bisma Putra Refman", "b"), (" · 30 November 2026", "")]],
            [[("Member 2 (", "b"), ("branch: icaz", "c"), (")", "b")], [("Ica Zika Hamizah", "b")], [("Active University Student · WNI", "")], [("Signed: ", "i"), ("Ica Zika Hamizah", "b"), (" · 30 November 2026", "")]],
            [[("Member 3 (", "b"), ("branch: ninim", "c"), (")", "b")], [("Ni'mah Fauziyyah Atok", "b")], [("Active University Student · WNI", "")], [("Signed: ", "i"), ("Ni'mah Fauziyyah Atok", "b"), (" · 30 November 2026", "")]],
            [[("Member 4 (", "b"), ("branch: dappen", "c"), (")", "b")], [("Aditya Reza Daffansyah", "b")], [("Active University Student · WNI", "")], [("Signed: ", "i"), ("Aditya Reza Daffansyah", "b"), (" · 30 November 2026", "")]],
        ],
        [36, 46, 38, 52],
        font_pt=8.1,
    )

    add_note_box(
        doc,
        [
            [
                ("Administrative Compliance Note (STACK 2026 Handbook, p. 8 & p. 11): ", "b"),
                ("Per the STACK 2026 Handbook (", ""),
                ('"Each semifinalist team must attach a signed Declaration of Originality to its proposal (template will be given later)"', "i"),
                ("), this signed appendix is embedded directly within the proposal document. Team ", ""),
                ("digendongtitut", "c"),
                (" will also execute and attach the committee's official standalone declaration template upon release.", ""),
            ]
        ],
        font_pt=8.0,
    )


def verify_docx(path: Path) -> None:
    with zipfile.ZipFile(path, "r") as zf:
        xml_bytes = zf.read("word/document.xml")
        xml_text = xml_bytes.decode("utf-8")
        media = sorted(n for n in zf.namelist() if n.startswith("word/media/"))

    if "\u2014" in xml_text:
        raise AssertionError("Anti-slop violation: em-dash (U+2014) found inside DOCX document.xml!")

    missing_cites = [f"[{i}]" for i in range(1, 39) if f"[{i}]" not in xml_text]
    if missing_cites:
        raise AssertionError(f"Missing citations in DOCX: {missing_cites}")

    if len(media) < 11:
        raise AssertionError(f"Expected at least 11 embedded visual assets in word/media/, found {len(media)}: {media}")

    print(f"VERIFIED DOCX: {path}")
    print(f" - File size: {path.stat().st_size:,} bytes")
    print(f" - Embedded media assets ({len(media)}): {', '.join(Path(m).name for m in media)}")
    print(" - Em-dashes (U+2014): 0")
    print(" - Citations [1]..[38]: 38/38 present")


def main() -> None:
    OUT_DOCS.parent.mkdir(parents=True, exist_ok=True)
    OUT_REF.parent.mkdir(parents=True, exist_ok=True)

    doc = configure_document()
    build_cover_page(doc)
    build_body(doc)
    doc.save(str(OUT_DOCS))
    shutil.copy2(str(OUT_DOCS), str(OUT_REF))

    verify_docx(OUT_DOCS)
    verify_docx(OUT_REF)
    print("SUCCESS: Generated synchronized Word / Google Docs (.docx) proposal:")
    print(f" - {OUT_DOCS}")
    print(f" - {OUT_REF}")


if __name__ == "__main__":
    main()
