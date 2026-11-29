"""
Generates tests/fixtures/eval/rules-engine.json: labelled dossiers for the rules engine (W5 eval).

The oracle below is written by hand from the RULE TEXT (statements in data/dataset/rules.json and the
scheme sources); it never imports or calls the engine. Thresholds are hard-coded here (not read from
rule params), so a wrong param in the data shows up as an engine-vs-oracle mismatch and in `dataAudit`.

Label format: labels[dossierId][schemeId][ruleId] = [primary, alt, alt, ...]
 - primary is the expected status; alts are statuses that are also defensible (ambiguous reading).
 - rules we cannot label are simply absent.
Run: python scripts/gen-eval-rules.py
"""
import json
import os
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASOF = "2026-11-25"
UNK, MET, NOT, NA, PART = "unknown", "met", "not_met", "not_applicable", "partly"


def d(s):
    return date.fromisoformat(s) if s else None


def add_years(dt, n):
    try:
        return dt.replace(year=dt.year + n)
    except ValueError:  # 29 Feb
        return dt.replace(year=dt.year + n, day=28)


def age_on(birth, ref):
    a = ref.year - birth.year
    if (ref.month, ref.day) < (birth.month, birth.day):
        a -= 1
    return a


def dec(x):
    try:
        return Decimal(x)
    except (InvalidOperation, TypeError):
        return None


# ----------------------------------------------------------------------------- hard-coded rule knowledge
LPDP_AGE = {"umum:S2": 35, "umum:S3": 40, "umum_dosen:S2": 42, "umum_dosen:S3": 47, "cpns_pns:S2": 37, "cpns_pns:S3": 42,
            "pns_fungsional:S2": 42, "pns_fungsional:S3": 47, "tni_polri:S2": 40, "tni_polri:S3": 45,
            "afirmasi_papua:S2": 47, "afirmasi_papua:S3": 50, "afirmasi_daerah:S2": 47, "afirmasi_daerah:S3": 50,
            "afirmasi_prasejahtera:S2": 42, "afirmasi_prasejahtera:S3": 42, "afirmasi_disabilitas:S2": 42,
            "afirmasi_disabilitas:S3": 47}
LPDP_GPA = {"umum:S2": "3.00", "umum:S3": "3.25", "umum_dosen:S2": "3.00", "umum_dosen:S3": "3.25", "cpns_pns:S2": "3.00",
            "cpns_pns:S3": "3.25", "pns_fungsional:S2": "3.00", "pns_fungsional:S3": "3.25", "tni_polri:S2": "3.00",
            "tni_polri:S3": "3.00", "afirmasi_daerah:S2": "2.50", "afirmasi_daerah:S3": "3.00",
            "afirmasi_prasejahtera:S2": "3.00", "afirmasi_prasejahtera:S3": "3.00", "afirmasi_disabilitas:S2": "2.50",
            "afirmasi_disabilitas:S3": "3.00"}  # afirmasi_papua: no IPK floor
LPDP_TEST = {  # (test) -> {ctx: min}
    "TOEFL_ITP": {"domestic:S2": "500", "domestic:S3": "530"},
    "TOEFL_IBT": {"domestic:S2": "61", "overseas:S2": "80", "domestic:S3": "70", "overseas:S3": "94"},
    "PTE_ACADEMIC": {"domestic:S2": "50", "overseas:S2": "58", "domestic:S3": "50", "overseas:S3": "65"},
    "IELTS": {"domestic:S2": "6.0", "overseas:S2": "6.5", "domestic:S3": "6.0", "overseas:S3": "7.0"},
    "DUOLINGO": {"domestic:S2": "105", "overseas:S2": "120", "domestic:S3": "110", "overseas:S3": "130"},
    "TOEP": {"domestic:S2": "500", "domestic:S3": "530"},
}
LPDP_TEST_EARLIEST = date(2024, 9, 22)  # inclusive
FUL_TEST = {"TOEFL_ITP": "550", "TOEFL_IBT": "80", "IELTS": "6.5", "DUOLINGO": "125"}
AAS_TEST = {
    "IELTS": {"S2:goi": "6.0", "S2:non_targeted": "6.0", "S2:etg": "4.5", "S3:goi": "6.0", "S3:etg": "6.0", "S3:non_targeted": "6.5"},
    "TOEFL_ITP": {"S2:goi": "552", "S2:non_targeted": "552", "S2:etg": "425", "S3:goi": "552", "S3:etg": "552", "S3:non_targeted": "570"},
    "TOEFL_IBT": {"S2:goi": "80", "S2:non_targeted": "80", "S2:etg": "33", "S3:goi": "80", "S3:etg": "80", "S3:non_targeted": "88"},
    "PTE_ACADEMIC": {"S2:goi": "56", "S2:non_targeted": "56", "S2:etg": "32", "S3:goi": "56", "S3:etg": "56", "S3:non_targeted": "61"},
}
AAS_GPA = {"S2:goi": "2.9", "S2:etg": "2.75", "S2:non_targeted": "2.9", "S3:goi": "3.0", "S3:etg": "2.75", "S3:non_targeted": "3.0"}
AAS_EARLIEST = date(2026, 1, 1)  # valid on 2028-01-01, 2 year window, inclusive
MEXT_TEST = {"TOEFL_IBT": "72", "IELTS": "5.5", "TOEIC_LR": "785", "TOEIC_SW": "310"}  # JLPT N2 or better
MEXT_ISSUED_FLOOR = date(2024, 7, 1)
MEXT_BORN_FLOOR = date(1992, 4, 2)
CHEV_DEGREE_CUTOFF = date(2024, 10, 6)  # degree completed >= 2 years before


# ----------------------------------------------------------------------------- oracle helpers
def get_gpa4(dos, scale_ok_only=True):
    """Returns (state, Decimal). state: value | missing | other_scale | invalid"""
    deg = dos.get("degree") or {}
    g = deg.get("gpa")
    if not g:
        return "missing", None
    if g["scale"] != "4.0":
        return "other_scale", None
    v = dec(g["value"])
    if v is None:
        return "invalid", None
    if v < 0 or v > Decimal("4.0"):
        return "invalid", None
    return "value", v


def gpa_label(dos, minimum):
    st, v = get_gpa4(dos)
    if st == "missing":
        return [UNK]
    if st in ("other_scale", "invalid"):
        return [UNK, NOT, MET]  # ambiguous: "or equivalent" / bad input; any non-crash answer defensible, UNK preferred
    return [MET if v >= Decimal(minimum) else NOT]


def tests_of(dos):
    return dos.get("tests") or []


def test_label(dos, minmap, ctx):
    """minmap: test -> {ctx: min} or test -> min (ctx None). Returns label list and the qualifying test or None."""
    ts = tests_of(dos)
    if ctx is None and any(isinstance(v, dict) for v in minmap.values()):
        return [UNK], None
    if not ts:
        return [UNK], None
    qual = None
    accepted_seen = False
    invalid = False
    for t in ts:
        m = minmap.get(t["test"])
        if isinstance(m, dict):
            m = m.get(ctx)
        if m is None:
            continue
        accepted_seen = True
        if t["test"] == "JLPT":
            continue
        sv, mv = dec(t["score"]), dec(m)
        if sv is None:
            invalid = True
            continue
        if sv is not None and mv is not None and sv >= mv:
            qual = t
            break
    if qual:
        return [MET], qual
    if invalid:
        return [UNK, NOT], None
    if accepted_seen:
        return [NOT], None
    return [NOT, UNK], None  # tests present but none accepted for this context


class BadDate(date):
    pass


def valid_date_of(t, field):
    if not t.get(field):
        return None
    try:
        return d(t.get(field))
    except ValueError:
        return "bad"


def flag_label(dos, flag, bad_when_true=True):
    v = (dos.get("flags") or {}).get(flag, None)
    if v is None:
        return [UNK]
    return [NOT if v else MET]


def doc_label(dos, keys, need):
    dr = dos.get("documentsReady") or {}
    vals = [dr.get(k) for k in keys]
    if all(v is None for v in vals):
        return [UNK]
    if any(v is None for v in vals):
        return [UNK, PART, NOT]
    ready = sum(1 for v in vals if v)
    if ready >= need:
        return [MET]
    if ready == 0:
        return [NOT, PART]
    return [PART, NOT]


def commit_label(dos, key):
    v = (dos.get("commitments") or {}).get(key, None)
    if v is None:
        return [UNK]
    return [MET if v else NOT]


def citizen_label(dos):
    c = dos.get("citizenship")
    if c is None:
        return [UNK]
    return [MET if c == "ID" else NOT]


def degree_level_label(dos, allowed_by_level=None, allowed=None):
    lvl = (dos.get("degree") or {}).get("level")
    plan = (dos.get("plan") or {}).get("level")
    if allowed_by_level is not None:
        if lvl is None or plan is None:
            return [UNK]
        return [MET if lvl in allowed_by_level[plan] else NOT]
    if lvl is None:
        return [UNK]
    return [MET if lvl in allowed else NOT]


def years_since_label(from_s, anchor, min_years=None, max_years=None):
    if not from_s:
        return [UNK]
    f = d(from_s)
    if min_years is not None:
        return [MET if add_years(f, min_years) <= anchor else NOT]
    # max_years: no older than N years at anchor
    return [MET if anchor <= add_years(f, max_years) else NOT]


def hours_label(dos):
    """Chevening: >=2800 hours AND >=24 months span, work after the degree, <=15 periods.
    Only clear-cut shapes are labelled; overlaps, >15 periods, invalid ranges are ambiguous."""
    work = dos.get("work") or []
    comp = ((dos.get("degree") or {}).get("completedOn"))
    if not work:
        return [UNK, NOT]
    if not comp:
        return [UNK]
    comp_d = d(comp)
    ps = sorted((d(w["start"]), d(w["end"]), w) for w in work)
    for (s1, e1, _), (s2, e2, _) in zip(ps, ps[1:]):
        if s2 <= e1:
            return [UNK, NOT, MET]  # overlapping periods: ambiguous
    if any(e < s for s, e, _ in ps):
        return [UNK, NOT]
    if len(ps) > 15:
        return [NOT, UNK, MET]
    counted = [(s, e, w) for s, e, w in ps if s >= comp_d]
    if not counted:
        return [NOT, UNK]
    hours = 0
    for s, e, w in counted:
        days = (e - s).days + 1
        hours += (days // 7) * w["hoursPerWeek"]
    first, last = counted[0][0], counted[-1][1]
    span_months = (last.year - first.year) * 12 + (last.month - first.month) + (1 if last.day >= first.day else 0)
    if hours >= 2800 and span_months >= 24:
        return [MET]
    return [NOT]


# ----------------------------------------------------------------------------- scheme oracles
def oracle(scheme, dos):
    plan = dos.get("plan") or {}
    deg = dos.get("degree") or {}
    lvl = plan.get("level")
    loc = plan.get("studyLocation")
    crit = plan.get("criterion")
    track = plan.get("track")
    L = {}
    if scheme in ("lpdp-share", "lpdp-stem"):
        p = "lpdp-" if scheme == "lpdp-share" else "lpdp-stem-"
        L[p + "citizenship"] = citizen_label(dos)
        birth = dos.get("birthDate")
        bd = None
        try:
            bd = d(birth) if birth else None
        except ValueError:
            bd = "bad"
        umum = crit == "umum"
        if crit is None:
            for rid in ("age-umum", "age-other-criteria", "gpa-umum", "gpa-other-criteria", "test-accepted-min-umum", "test-valid"):
                L[p + rid] = [UNK, NA]
        else:
            # age
            key = f"{crit}:{lvl}"
            if umum:
                L[p + "age-other-criteria"] = [NA]
                L[p + "gpa-other-criteria"] = [NA]
                if bd is None or lvl is None:
                    L[p + "age-umum"] = [UNK]
                elif bd == "bad":
                    L[p + "age-umum"] = [UNK, NOT]
                else:
                    L[p + "age-umum"] = [MET if age_on(bd, date(2026, 12, 31)) <= LPDP_AGE[key] else NOT]
            else:
                L[p + "age-umum"] = [NA]
                if crit not in {k.split(":")[0] for k in LPDP_AGE}:
                    L[p + "age-other-criteria"] = [UNK, NOT, NA]
                    L[p + "gpa-other-criteria"] = [UNK, NOT, NA]
                else:
                    if bd is None or lvl is None:
                        L[p + "age-other-criteria"] = [UNK]
                    elif bd == "bad":
                        L[p + "age-other-criteria"] = [UNK, NOT]
                    else:
                        L[p + "age-other-criteria"] = [MET if age_on(bd, date(2026, 12, 31)) <= LPDP_AGE[key] else NOT]
                    if crit == "afirmasi_papua":
                        L[p + "gpa-other-criteria"] = [NA, MET, UNK]
                    elif lvl is None:
                        L[p + "gpa-other-criteria"] = [UNK]
                    else:
                        L[p + "gpa-other-criteria"] = gpa_label(dos, LPDP_GPA[key])
                L[p + "gpa-umum"] = [NA, UNK] if crit == "afirmasi_papua" else [NA]
            if umum:
                L[p + "gpa-umum"] = [UNK] if lvl is None else gpa_label(dos, LPDP_GPA[key])
                waived = (dos.get("flags") or {}).get("hasUnconditionalLoA")
                if waived is True:
                    L[p + "test-accepted-min-umum"] = [MET, NA, NOT, UNK] if True else None
                    L[p + "test-valid"] = [MET, NA, NOT, UNK]
                else:
                    ctx = f"{loc}:{lvl}" if loc and lvl else None
                    tl, q = test_label(dos, LPDP_TEST, ctx)
                    L[p + "test-accepted-min-umum"] = tl
                    if q is None:
                        pass  # validity not labelled without a qualifying test
                    else:
                        td = valid_date_of(q, "takenOn")
                        if td is None:
                            L[p + "test-valid"] = [UNK]
                        elif td == "bad":
                            L[p + "test-valid"] = [UNK, NOT]
                        else:
                            L[p + "test-valid"] = [MET if td >= LPDP_TEST_EARLIEST else NOT]
            else:
                # rules are written for criterion Umum only; other criteria have no encoded test rule
                L[p + "test-accepted-min-umum"] = [NA, UNK]
                L[p + "test-valid"] = [NA, UNK]
        L[p + "prior-degree"] = degree_level_label(dos, allowed_by_level={"S2": ["D4", "S1"], "S3": ["S2"]})
        flag = (dos.get("flags") or {}).get("hasUnconditionalLoA")
        L[p + "test-loa-waiver"] = [NA] if flag is False else ([MET, NA] if flag is True else [UNK, NA])
        L[p + "documents-core"] = doc_label(dos, ["ktp", "diploma_or_skl", "transcript", "commitment_essay"], 4)
        L[p + "loa-unconditional"] = [NA] if flag is False else ([UNK] if flag is True else [UNK, NA])
        L[p + "return-commitment"] = commit_label(dos, "lpdp_return_and_serve" if scheme == "lpdp-share" else "lpdp_stem_return_and_serve")
    elif scheme == "chevening":
        L["chev-citizenship"] = citizen_label(dos)
        L["chev-not-uk-citizen"] = flag_label(dos, "isUkOrDualUkCitizen")
        L["chev-not-uk-resident"] = flag_label(dos, "isUkResident")
        L["chev-no-uk-gov-link"] = flag_label(dos, "hasUkGovEmploymentLink")
        L["chev-no-prior-uk-scholarship"] = flag_label(dos, "hadPriorUkGovScholarship")
        comp = deg.get("completedOn")
        # cycle.degreeCutoffDate (2024-10-06) is itself "application deadline 2026-10-06 minus 2 years":
        # a degree completed on or before the cutoff passes (the rule text counts the 2 years from the deadline).
        try:
            L["chev-degree-age"] = ([MET if d(comp) <= CHEV_DEGREE_CUTOFF else NOT]) if comp else [UNK]
        except ValueError:
            L["chev-degree-age"] = [UNK, NOT]
        if comp and "bad" not in str(comp):
            pass
        L["chev-work-hours"] = hours_label(dos)
        L["chev-courses"] = doc_label(dos, ["course_choice_1", "course_choice_2", "course_choice_3", "unconditional_uk_offer"], 4)
        L["chev-references"] = doc_label(dos, ["referee_1", "referee_2"], 2)
        L["chev-return"] = commit_label(dos, "chevening_return_home_2y")
    elif scheme == "fulbright-masters":
        L["ful-citizenship"] = citizen_label(dos)
        L["ful-residence"] = flag_label(dos, "isOutsideIndonesia")
        L["ful-no-other-award"] = flag_label(dos, "hasOtherAward")
        L["ful-disqualifiers"] = flag_label(dos, "hasFulbrightDisqualifier")
        L["ful-gpa"] = gpa_label(dos, "3.0")
        tl, q = test_label(dos, FUL_TEST, "default")
        L["ful-test"] = tl
        ps = plan.get("plannedSubmission")
        if q is not None and ps:
            td = valid_date_of(q, "takenOn")
            L["ful-test-valid"] = [UNK] if td is None else ([UNK, NOT] if td == "bad" else [MET if td > add_years(d(ps), -2) else NOT])
        L["ful-letters"] = doc_label(dos, ["ref_letter_1", "ref_letter_2", "ref_letter_3"], 3)
        L["ful-return"] = commit_label(dos, "fulbright_return_indonesia")
        L["ful-leadership"] = [UNK]
    elif scheme == "australia-awards":
        L["aas-citizenship-residence"] = citizen_label(dos)
        L["aas-not-excluded"] = flag_label(dos, "hasAasExclusion")
        L["aas-degree-prerequisite"] = degree_level_label(dos, allowed_by_level={"S2": ["D4", "S1"], "S3": ["S2"]})
        key = f"{lvl}:{track}"
        L["aas-gpa"] = [UNK] if (lvl is None or track is None) else gpa_label(dos, AAS_GPA[key])
        ctx = key if (lvl and track) else None
        tl, q = test_label(dos, AAS_TEST, ctx)
        L["aas-test-min"] = tl
        if q is not None:
            td = valid_date_of(q, "takenOn")
            L["aas-test-valid"] = [UNK] if td is None else ([UNK, NOT] if td == "bad" else [MET if td >= AAS_EARLIEST else NOT])
        L["aas-referees"] = doc_label(dos, ["referee_report_1", "referee_report_2"], 2)
    elif scheme == "mext-research":
        L["mext-nationality"] = citizen_label(dos)
        L["mext-not-excluded"] = flag_label(dos, "hasMextExclusion")
        b = dos.get("birthDate")
        try:
            bd = d(b) if b else None
        except ValueError:
            bd = "bad"
        L["mext-birth"] = [UNK] if bd is None else ([UNK, NOT] if bd == "bad" else [MET if bd >= MEXT_BORN_FLOOR else NOT])
        L["mext-degree"] = degree_level_label(dos, allowed=["D4", "S1", "S2"])
        L["mext-gpa"] = gpa_label(dos, "3.2")
        ts = tests_of(dos)
        if not ts:
            L["mext-test-min"] = [UNK]
        else:
            ok = False
            seen = False
            bad = False
            qual = None
            for t in ts:
                if t["test"] == "JLPT":
                    seen = True
                    if t["score"] in ("N2", "N1"):
                        ok = True
                        qual = t
                        break
                    continue
                m = MEXT_TEST.get(t["test"])
                if m is None:
                    continue
                seen = True
                sv = dec(t["score"])
                if sv is None:
                    bad = True
                    continue
                if sv >= Decimal(m):
                    ok = True
                    qual = t
                    break
            L["mext-test-min"] = [MET] if ok else ([UNK, NOT] if bad else ([NOT] if seen else [NOT, UNK]))
            if qual:
                iss = valid_date_of(qual, "issuedOn")
                L["mext-test-valid"] = [UNK, MET, NOT] if iss is None else ([UNK, NOT] if iss == "bad" else [MET if iss >= MEXT_ISSUED_FLOOR else NOT])
        L["mext-documents"] = doc_label(dos, ["application_form", "research_plan", "transcripts", "diploma", "recommendations", "language_certificate"], 6)
        L["mext-health"] = doc_label(dos, ["health_certificate"], 1)
        L["mext-commitment"] = [NA, UNK, MET]  # no-bond advisory: no dossier input exists; any defensible
    elif scheme == "daad-epos":
        ps = plan.get("plannedSubmission")
        if not ps:
            L["daad-degree-age"] = [UNK]
            L["daad-work"] = [UNK]
        else:
            anchor = d(ps)
            comp = deg.get("completedOn")
            L["daad-degree-age"] = [UNK] if not comp else years_since_label(comp, anchor, max_years=6)
            first = deg.get("firstCompletedOn")
            L["daad-work"] = [UNK] if not first else years_since_label(first, anchor, min_years=2)
        L["daad-grades"] = [UNK]
        L["daad-language"] = [UNK]
    elif scheme == "lpdp-australia-awards":
        st, v = get_gpa4(dos)
        L["lpdp-aa-gpa"] = gpa_label(dos, "3.0")
        b = dos.get("birthDate")
        try:
            bd = d(b) if b else None
        except ValueError:
            bd = "bad"
        L["lpdp-aa-age"] = [UNK] if bd is None else ([UNK, NOT] if bd == "bad" else [MET if age_on(bd, date(2026, 12, 31)) <= 42 else NOT])
        ts = [t for t in tests_of(dos) if t["test"] == "IELTS"]
        if not tests_of(dos):
            L["lpdp-aa-test"] = [UNK]
        elif not ts:
            L["lpdp-aa-test"] = [NOT, UNK]
        else:
            t = ts[0]
            sv = dec(t["score"])
            if sv is None:
                L["lpdp-aa-test"] = [UNK, NOT]
            elif sv < Decimal("6.5"):
                L["lpdp-aa-test"] = [NOT]
            else:
                lb = t.get("lowestBand")
                if lb is None:
                    L["lpdp-aa-test"] = [UNK, PART]
                else:
                    L["lpdp-aa-test"] = [MET if Decimal(lb) >= Decimal("6.0") else NOT]
    return L


SCHEMES = ["lpdp-share", "lpdp-stem", "chevening", "fulbright-masters", "australia-awards", "mext-research", "daad-epos", "lpdp-australia-awards"]

# ----------------------------------------------------------------------------- dossiers
DOC_KEYS = {
    "lpdp": ["ktp", "diploma_or_skl", "transcript", "commitment_essay"],
    "chev": ["course_choice_1", "course_choice_2", "course_choice_3", "unconditional_uk_offer", "referee_1", "referee_2"],
    "ful": ["ref_letter_1", "ref_letter_2", "ref_letter_3"],
    "aas": ["referee_report_1", "referee_report_2"],
    "mext": ["application_form", "research_plan", "transcripts", "diploma", "recommendations", "language_certificate", "health_certificate"],
}
ALL_DOC_KEYS = [k for ks in DOC_KEYS.values() for k in ks]
COMMIT_KEYS = ["lpdp_return_and_serve", "lpdp_stem_return_and_serve", "chevening_return_home_2y", "fulbright_return_indonesia", "mext_service_bond"]
FLAG_KEYS = ["isUkOrDualUkCitizen", "isUkResident", "hasUkGovEmploymentLink", "hadPriorUkGovScholarship", "isOutsideIndonesia",
             "hasOtherAward", "hasFulbrightDisqualifier", "hasAasExclusion", "hasMextExclusion", "hasUnconditionalLoA"]
TEST_CODE = {"TOEFL iBT": "TOEFL_IBT", "TOEFL ITP": "TOEFL_ITP", "IELTS": "IELTS", "PTE Academic": "PTE_ACADEMIC", "Duolingo": "DUOLINGO"}
TAKEN = ["2024-08-01", "2024-09-21", "2024-09-22", "2025-02-01", "2025-02-02", "2025-11-30", "2025-12-31", "2026-01-01", "2026-06-15", "2026-10-01"]
DOC_PATTERNS = ["all", "none", "missing", "mixed"]


def base_dossier(did, label):
    return {
        "schemaVersion": 1, "id": did, "label": label, "synthetic": True, "birthDate": None, "citizenship": None,
        "residenceCountry": None, "plan": {"level": None, "studyLocation": None, "criterion": "umum", "track": "goi", "plannedSubmission": "2027-02-01"},
        "degree": {"level": None, "completedOn": None, "firstCompletedOn": None, "gpa": None},
        "tests": [], "work": [], "flags": {}, "documentsReady": {}, "commitments": {},
    }


def from_cv(idx, entry):
    x = entry["expected"]
    dos = base_dossier(entry["file"].split(".")[0], "CV-derived dossier from " + entry["file"])
    dos["birthDate"] = x["birthDate"]
    dos["citizenship"] = {"ID": "ID", "OTHER": "MY", None: None}[x["citizenship"]]
    dos["plan"]["level"] = {"Master": "S2", "PhD": "S3", None: None}[x["degree"]]
    dos["plan"]["studyLocation"] = "overseas" if x["destination"] else None
    dos["degree"]["level"] = x["degreeLevel"]
    if x["gpa"]:
        dos["degree"]["gpa"] = {"value": x["gpa"], "scale": "4.0"}
    if x["englishScore"]:
        name, score = x["englishScore"].rsplit(" ", 1)
        taken = TAKEN[idx % len(TAKEN)]
        dos["tests"] = [{"test": TEST_CODE[name], "score": score, "takenOn": taken, "issuedOn": taken}]
        if name == "IELTS":
            dos["tests"][0]["lowestBand"] = str(max(4.0, float(score) - 0.5))
    ongoing = "ongoing_degree" in entry["meta"]["tags"]
    wy = x["workYears"]
    if wy and not ongoing:
        end = date(2026, 6, 30)
        start = add_years(end, -wy) - timedelta(days=15)
        dos["work"] = [{"start": start.isoformat(), "end": end.isoformat(), "hoursPerWeek": 40, "type": "full_time"}]
        comp = start - timedelta(days=30)
        dos["degree"]["completedOn"] = comp.isoformat()
        dos["degree"]["firstCompletedOn"] = comp.isoformat()
    elif not ongoing:
        comp = ["2019-06-30", "2021-08-15", "2022-10-06", "2022-10-07", "2023-07-15", "2024-07-01", "2025-07-15", "2020-02-29"][idx % 8]
        dos["degree"]["completedOn"] = comp
        dos["degree"]["firstCompletedOn"] = comp
    # flags: mostly false, rotating unknown/true
    for j, k in enumerate(FLAG_KEYS):
        v = False
        if (idx + j) % 9 == 0:
            v = None
        if k == "hasUnconditionalLoA":
            v = False
        if (idx * 7 + j) % 23 == 0 and k != "hasUnconditionalLoA":
            v = True
        dos["flags"][k] = v
    pat = DOC_PATTERNS[idx % 4]
    for j, k in enumerate(ALL_DOC_KEYS):
        if pat == "all":
            dos["documentsReady"][k] = True
        elif pat == "none":
            dos["documentsReady"][k] = False
        elif pat == "mixed":
            dos["documentsReady"][k] = (j % 2 == 0)
        # "missing": key absent
    for j, k in enumerate(COMMIT_KEYS):
        m = (idx + j) % 3
        if m == 0:
            dos["commitments"][k] = True
        elif m == 1:
            dos["commitments"][k] = False
    return dos


def B(did, label, **kw):
    """Boundary dossier on a fully valid baseline."""
    dos = base_dossier(did, label)
    dos["birthDate"] = "1998-06-15"
    dos["citizenship"] = "ID"
    dos["plan"].update({"level": "S2", "studyLocation": "overseas", "criterion": "umum", "track": "goi", "plannedSubmission": "2027-02-01"})
    dos["degree"] = {"level": "S1", "completedOn": "2021-07-15", "firstCompletedOn": "2021-07-15", "gpa": {"value": "3.50", "scale": "4.0"}}
    dos["tests"] = [{"test": "IELTS", "score": "7.5", "takenOn": "2026-03-01", "issuedOn": "2026-03-01", "lowestBand": "7.0"}]
    dos["work"] = [{"start": "2021-09-01", "end": "2024-09-01", "hoursPerWeek": 40, "type": "full_time"}]
    dos["flags"] = {k: False for k in FLAG_KEYS}
    dos["documentsReady"] = {k: True for k in ALL_DOC_KEYS}
    dos["commitments"] = {k: True for k in COMMIT_KEYS}
    for k, v in kw.items():
        if k in ("plan", "degree"):
            dos[k].update(v)
        elif k == "gpa":
            dos["degree"]["gpa"] = v
        else:
            dos[k] = v
    return dos


def boundary():
    out = []
    A = out.append
    # --- LPDP age (umum). age counted on 2026-12-31
    A(B("b-age-35-dec31", "born 1991-12-31 => age 35 on 2026-12-31, S2 umum max 35", birthDate="1991-12-31"))
    A(B("b-age-36-dec31", "born 1990-12-31 => age 36", birthDate="1990-12-31"))
    A(B("b-age-35-jan01", "born 1991-01-01 => age 35", birthDate="1991-01-01"))
    A(B("b-age-36-jan01", "born 1990-01-01 => age 36", birthDate="1990-01-01"))
    A(B("b-age-s3-40", "S3 umum born 1986-12-31 age 40", birthDate="1986-12-31", plan={"level": "S3"}, degree={"level": "S2"}))
    A(B("b-age-s3-41", "S3 umum born 1985-12-31 age 41", birthDate="1985-12-31", plan={"level": "S3"}, degree={"level": "S2"}))
    A(B("b-leap-birth", "born on 29 Feb 2000", birthDate="2000-02-29"))
    A(B("b-bad-date-0231", "invalid birth date 2005-02-31", birthDate="2005-02-31"))
    A(B("b-bad-date-text", "non-date birth string", birthDate="not-a-date"))
    A(B("b-future-birth", "birth date in the future 2030-01-01", birthDate="2030-01-01"))
    A(B("b-no-birth", "no birth date", birthDate=None))
    # --- LPDP-AA / MEXT age/birth
    A(B("b-aa-age-42", "born 1984-01-01 => age 42 on 2026-12-31 (LPDP-AA max 42)", birthDate="1984-01-01"))
    A(B("b-aa-age-43", "born 1983-12-31 => age 43", birthDate="1983-12-31"))
    A(B("b-mext-0401", "born 1992-04-01 (one day before MEXT floor)", birthDate="1992-04-01"))
    A(B("b-mext-0402", "born 1992-04-02 (MEXT floor)", birthDate="1992-04-02"))
    A(B("b-mext-0403", "born 1992-04-03", birthDate="1992-04-03"))
    # --- other LPDP criteria
    A(B("b-cpns-s2-37", "cpns_pns S2 born 1989-01-01 (age 37)", birthDate="1989-01-01", plan={"criterion": "cpns_pns"}))
    A(B("b-cpns-s2-38", "cpns_pns S2 born 1988-12-31 (age 38)", birthDate="1988-12-31", plan={"criterion": "cpns_pns"}))
    A(B("b-papua-gpa", "afirmasi_papua S2 with gpa 2.10 (no IPK floor), age 46", birthDate="1980-06-01", plan={"criterion": "afirmasi_papua"}, gpa={"value": "2.10", "scale": "4.0"}))
    A(B("b-daerah-gpa-250", "afirmasi_daerah S2 gpa 2.50", plan={"criterion": "afirmasi_daerah"}, gpa={"value": "2.50", "scale": "4.0"}))
    A(B("b-daerah-gpa-249", "afirmasi_daerah S2 gpa 2.49", plan={"criterion": "afirmasi_daerah"}, gpa={"value": "2.49", "scale": "4.0"}))
    A(B("b-tni-s3-300", "tni_polri S3 gpa 3.00, S2 degree, age 44", birthDate="1982-06-01", plan={"criterion": "tni_polri", "level": "S3"}, degree={"level": "S2"}, gpa={"value": "3.00", "scale": "4.0"}))
    A(B("b-crit-null", "plan.criterion not chosen", plan={"criterion": None}))
    A(B("b-crit-bogus", "plan.criterion = 'foo'", plan={"criterion": "foo"}))
    A(B("b-level-null", "plan.level not chosen", plan={"level": None}))
    # --- GPA
    for nm, v in (("299", "2.99"), ("300", "3.00"), ("3-0", "3.0"), ("2999", "2.999"), ("325m", "3.24"), ("325", "3.25")):
        A(B(f"b-gpa-{nm}", f"gpa {v} on 4.0", gpa={"value": v, "scale": "4.0"}))
    A(B("b-gpa-s3-324", "S3 umum gpa 3.24", plan={"level": "S3"}, degree={"level": "S2"}, gpa={"value": "3.24", "scale": "4.0"}))
    A(B("b-gpa-s3-325", "S3 umum gpa 3.25", plan={"level": "S3"}, degree={"level": "S2"}, gpa={"value": "3.25", "scale": "4.0"}))
    for nm, v in (("319", "3.19"), ("320", "3.20"), ("289", "2.89"), ("290", "2.90")):
        A(B(f"b-gpa-{nm}", f"gpa {v}", gpa={"value": v, "scale": "4.0"}))
    A(B("b-gpa-etg-274", "AAS ETG S2 gpa 2.74", plan={"track": "etg"}, gpa={"value": "2.74", "scale": "4.0"}))
    A(B("b-gpa-etg-275", "AAS ETG S2 gpa 2.75", plan={"track": "etg"}, gpa={"value": "2.75", "scale": "4.0"}))
    A(B("b-gpa-comma", "gpa written with comma 3,50", gpa={"value": "3,50", "scale": "4.0"}))
    A(B("b-gpa-text", "gpa text 'abc'", gpa={"value": "abc", "scale": "4.0"}))
    A(B("b-gpa-over", "gpa 4.50 on 4.0 scale (impossible)", gpa={"value": "4.50", "scale": "4.0"}))
    A(B("b-gpa-10", "gpa 8.5 on 10 scale (needs conversion)", gpa={"value": "8.5", "scale": "10"}))
    A(B("b-gpa-100", "gpa 85 on 100 scale", gpa={"value": "85", "scale": "100"}))
    A(B("b-gpa-none", "no gpa", degree={"gpa": None}))
    # --- tests, LPDP overseas S2 (6.5/80/58/120; ITP not accepted overseas)
    def T(test, score, taken="2026-03-01", **extra):
        t = {"test": test, "score": score, "takenOn": taken, "issuedOn": taken}
        t.update(extra)
        return [t]
    for nm, tst, sc in (("ielts-64", "IELTS", "6.4"), ("ielts-65", "IELTS", "6.5"), ("ibt-79", "TOEFL_IBT", "79"), ("ibt-80", "TOEFL_IBT", "80"),
                        ("pte-57", "PTE_ACADEMIC", "57"), ("pte-58", "PTE_ACADEMIC", "58"), ("duo-119", "DUOLINGO", "119"), ("duo-120", "DUOLINGO", "120"),
                        ("itp-600", "TOEFL_ITP", "600")):
        A(B(f"b-test-{nm}", f"{tst} {sc} overseas S2", tests=T(tst, sc, lowestBand="6.0" if tst == "IELTS" else None)))
    A(B("b-test-s3-ielts-69", "overseas S3 IELTS 6.9", plan={"level": "S3"}, degree={"level": "S2"}, tests=T("IELTS", "6.9", lowestBand="6.0")))
    A(B("b-test-s3-ielts-70", "overseas S3 IELTS 7.0", plan={"level": "S3"}, degree={"level": "S2"}, tests=T("IELTS", "7.0", lowestBand="6.0")))
    A(B("b-test-dom-itp-499", "domestic S2 ITP 499", plan={"studyLocation": "domestic"}, tests=T("TOEFL_ITP", "499")))
    A(B("b-test-dom-itp-500", "domestic S2 ITP 500", plan={"studyLocation": "domestic"}, tests=T("TOEFL_ITP", "500")))
    A(B("b-test-loc-null", "studyLocation not chosen", plan={"studyLocation": None}))
    A(B("b-test-none", "no test", tests=[]))
    A(B("b-test-2", "two tests: IELTS 6.0 (fail) + TOEFL iBT 90 (pass)", tests=T("IELTS", "6.0", lowestBand="5.5") + T("TOEFL_IBT", "90")))
    A(B("b-test-score-text", "IELTS score 'six'", tests=T("IELTS", "six")))
    A(B("b-test-ielts-65-lb55", "IELTS 6.5 lowest band 5.5", tests=T("IELTS", "6.5", lowestBand="5.5")))
    A(B("b-test-ielts-65-lb60", "IELTS 6.5 lowest band 6.0", tests=T("IELTS", "6.5", lowestBand="6.0")))
    A(B("b-test-ielts-65-nolb", "IELTS 6.5 no lowest band", tests=T("IELTS", "6.5", lowestBand=None)))
    A(B("b-test-toeic-785", "TOEIC_LR 785 (MEXT only)", tests=T("TOEIC_LR", "785")))
    A(B("b-test-toeic-784", "TOEIC_LR 784", tests=T("TOEIC_LR", "784")))
    A(B("b-test-jlpt-n2", "JLPT N2", tests=T("JLPT", "N2")))
    A(B("b-test-jlpt-n3", "JLPT N3", tests=T("JLPT", "N3")))
    A(B("b-test-duo-mext", "Duolingo 140 (MEXT: not accepted)", tests=T("DUOLINGO", "140")))
    # --- test validity
    for nm, dt in (("0921", "2024-09-21"), ("0922", "2024-09-22"), ("0923", "2024-09-23")):
        A(B(f"b-valid-lpdp-{nm}", f"IELTS 7.5 taken {dt}", tests=T("IELTS", "7.5", dt, lowestBand="7.0")))
    for nm, dt in (("0201", "2025-02-01"), ("0202", "2025-02-02")):
        A(B(f"b-valid-ful-{nm}", f"IELTS 7.5 taken {dt}, plannedSubmission 2027-02-01 (strict <2y)", tests=T("IELTS", "7.5", dt, lowestBand="7.0")))
    for nm, dt in (("1231", "2025-12-31"), ("0101", "2026-01-01")):
        A(B(f"b-valid-aas-{nm}", f"IELTS 7.5 taken {dt} (AAS earliest 2026-01-01)", tests=T("IELTS", "7.5", dt, lowestBand="7.0")))
    for nm, dt in (("0630", "2024-06-30"), ("0701", "2024-07-01")):
        A(B(f"b-valid-mext-{nm}", f"IELTS 7.5 issued {dt} (MEXT floor 2024-07-01)", tests=T("IELTS", "7.5", dt, lowestBand="7.0")))
    A(B("b-valid-leap", "IELTS taken 2024-02-29 (leap day)", tests=T("IELTS", "7.5", "2024-02-29", lowestBand="7.0")))
    A(B("b-valid-nodate", "IELTS without any date", tests=[{"test": "IELTS", "score": "7.5", "lowestBand": "7.0"}]))
    A(B("b-valid-baddate", "IELTS taken 2025-13-40", tests=T("IELTS", "7.5", "2025-13-40", lowestBand="7.0")))
    A(B("b-loa-waiver", "unconditional LoA true, no test", tests=[], flags={**{k: False for k in FLAG_KEYS}, "hasUnconditionalLoA": True}))
    A(B("b-loa-unknown", "unconditional LoA unknown, no test", tests=[], flags={**{k: False for k in FLAG_KEYS}, "hasUnconditionalLoA": None}))
    # --- chevening degree age
    for nm, dt in (("20221006", "2022-10-06"), ("20221007", "2022-10-07"), ("20241006", "2024-10-06"), ("20200229", "2020-02-29"), ("20241031", "2022-10-31")):
        A(B(f"b-chev-deg-{nm}", f"degree completed {dt}", degree={"completedOn": dt, "firstCompletedOn": dt}, work=[{"start": "2023-01-01", "end": "2025-03-01", "hoursPerWeek": 40, "type": "full_time"}]))
    # --- chevening work hours
    def W(*periods):
        return [{"start": s, "end": e, "hoursPerWeek": h, "type": t} for s, e, h, t in periods]
    A(B("b-hours-ok", "40h/w for 25 months after degree", degree={"completedOn": "2022-10-06"}, work=W(("2022-11-01", "2024-12-01", 40, "full_time"))))
    A(B("b-hours-low", "20h/w for 12 months (1040h)", degree={"completedOn": "2022-10-06"}, work=W(("2023-01-01", "2023-12-31", 20, "part_time"))))
    A(B("b-hours-short-span", "40h/w for 18 months (3080h but span <24m)", degree={"completedOn": "2022-10-06"}, work=W(("2023-01-01", "2024-06-30", 40, "full_time"))))
    A(B("b-hours-before-degree", "all work before degree", degree={"completedOn": "2023-12-01"}, work=W(("2021-01-01", "2023-06-30", 40, "full_time"))))
    A(B("b-hours-volunteer", "volunteer 40h/w 26 months counts", degree={"completedOn": "2022-10-06"}, work=W(("2022-11-01", "2025-01-01", 40, "voluntary"))))
    A(B("b-hours-two", "two periods 2 x 20h/w 13 months each, gap, total span 30m, 2x1300h", degree={"completedOn": "2022-10-06"}, work=W(("2022-11-01", "2023-11-30", 30, "part_time"), ("2024-02-01", "2025-04-30", 30, "part_time"))))
    A(B("b-hours-overlap", "overlapping periods", degree={"completedOn": "2022-10-06"}, work=W(("2022-11-01", "2024-06-30", 40, "full_time"), ("2023-01-01", "2024-12-31", 40, "full_time"))))
    A(B("b-hours-16", "16 short periods", degree={"completedOn": "2022-10-06"}, work=[{"start": f"{2023 + i // 12}-{(i % 12) + 1:02d}-01", "end": f"{2023 + i // 12}-{(i % 12) + 1:02d}-28", "hoursPerWeek": 40, "type": "full_time"} for i in range(16)]))
    A(B("b-hours-badrange", "period ends before it starts", degree={"completedOn": "2022-10-06"}, work=W(("2024-06-30", "2023-01-01", 40, "full_time"))))
    A(B("b-hours-none", "no work periods", degree={"completedOn": "2022-10-06"}, work=[]))
    # --- DAAD
    for nm, dt in (("20210201", "2021-02-01"), ("20210131", "2021-01-31"), ("20201101", "2020-11-01")):
        A(B(f"b-daad-age-{nm}", f"degree {dt}, submission 2027-02-01 (max 6y)", degree={"completedOn": dt, "firstCompletedOn": dt}))
    for nm, dt in (("20250201", "2025-02-01"), ("20250202", "2025-02-02")):
        A(B(f"b-daad-work-{nm}", f"first degree {dt}, submission 2027-02-01 (min 2y)", degree={"completedOn": dt, "firstCompletedOn": dt}))
    A(B("b-daad-nosubmit", "no plannedSubmission", plan={"plannedSubmission": None}))
    # --- citizenship / flags / enum
    for nm, v in (("lower", "id"), ("wni", "WNI"), ("gb", "GB"), ("none", None), ("empty", "")):
        A(B(f"b-cit-{nm}", f"citizenship={v!r}", citizenship=v))
    A(B("b-degree-s2-for-s2", "S2 applicant already holds S2", degree={"level": "S2"}))
    A(B("b-degree-s3-for-s2", "S2 applicant already holds S3", degree={"level": "S3"}))
    A(B("b-degree-d4", "D4 holder applying S2", degree={"level": "D4"}))
    A(B("b-degree-s1-for-s3", "S3 applicant holds only S1", plan={"level": "S3"}, degree={"level": "S1"}))
    A(B("b-degree-lowercase", "degree level 's1' lowercase", degree={"level": "s1"}))
    A(B("b-flags-all-true", "all exclusion flags true", flags={k: (k != "hasUnconditionalLoA") for k in FLAG_KEYS}))
    A(B("b-flags-all-null", "all flags unknown", flags={k: None for k in FLAG_KEYS}))
    A(B("b-docs-none-key", "no documentsReady entries", documentsReady={}))
    A(B("b-docs-one-missing", "ktp false only", documentsReady={**{k: True for k in ALL_DOC_KEYS}, "ktp": False}))
    A(B("b-commit-false", "all commitments false", commitments={k: False for k in COMMIT_KEYS}))
    A(B("b-commit-none", "commitments empty", commitments={}))
    return out


def main():
    truth = json.load(open(os.path.join(ROOT, "tests/fixtures/cv50/truth.json")))
    dossiers = [from_cv(i, e) for i, e in enumerate(truth)] + boundary()
    labels = {}
    for dos in dossiers:
        labels[dos["id"]] = {s: oracle(s, dos) for s in SCHEMES}
    # data audit: oracle constants vs rules.json params
    rules = {r["id"]: r for r in json.load(open(os.path.join(ROOT, "data/dataset/rules.json")))}
    audit = []

    def chk(rid, ok, msg):
        if not ok:
            audit.append({"rule": rid, "issue": msg})
    chk("lpdp-age-umum", rules["lpdp-age-umum"]["params"]["table"] == {"umum:S2": 35, "umum:S3": 40}, "age table differs from statement (35/40)")
    chk("lpdp-age-other-criteria", {k: v for k, v in rules["lpdp-age-other-criteria"]["params"]["table"].items()} == {k: v for k, v in LPDP_AGE.items() if not k.startswith("umum:")}, "other-criteria age table differs from statement")
    chk("lpdp-gpa-other-criteria", rules["lpdp-gpa-other-criteria"]["params"]["table"] == {k: v for k, v in LPDP_GPA.items() if not k.startswith("umum:")}, "other-criteria gpa table differs from statement")
    chk("lpdp-gpa-umum", rules["lpdp-gpa-umum"]["params"]["table"] == {"umum:S2": "3.00", "umum:S3": "3.25"}, "umum gpa table differs")
    lp = {a["test"]: a["minByContext"] for a in rules["lpdp-test-accepted-min-umum"]["params"]["accepted"]}
    chk("lpdp-test-accepted-min-umum", lp == LPDP_TEST, "test minimums differ from hand table")
    chk("ful-gpa", rules["ful-gpa"]["params"]["table"] == {"default": "3.0"}, "fulbright gpa differs")
    chk("mext-gpa", rules["mext-gpa"]["params"]["table"] == {"default": "3.2"}, "mext gpa differs")
    chk("aas-gpa", rules["aas-gpa"]["params"]["table"] == AAS_GPA, "aas gpa table differs")
    chk("mext-birth", rules["mext-birth"]["params"]["date"] == "1992-04-02", "mext birth floor differs")
    chk("lpdp-aa-age", rules["lpdp-aa-age"]["params"]["table"] == {"default": 42}, "lpdp-aa age")
    # statement-vs-param prose cross-checks the oracle author did by hand
    notes = [
        "daad-work: statement says 2 years of professional experience; param is years_since firstDegreeCompletedOn >= 2 (a proxy that cannot see actual work; any 2-year-old graduate is 'met')",
        "lpdp-aa-test: statement requires 'no individual band below 6.0'; param carries minComponent 6.0 (needs dossier test.lowestBand)",
        "mext-test-valid: 'issued on or after 2024-07-01' needs test.issuedOn; dossiers/CV extraction only produce takenOn",
        "chev-degree-age: alternate reading 2024-10-31 in the rule note is not modelled (default cutoff 2024-10-06)",
    ]
    out = {
        "generatedBy": "scripts/gen-eval-rules.py", "asOf": ASOF, "schemes": SCHEMES,
        "counts": {"cvDerived": len(truth), "boundary": len(dossiers) - len(truth), "dossiers": len(dossiers)},
        "dataAudit": {"mismatches": audit, "notes": notes},
        "dossiers": dossiers, "labels": labels,
    }
    os.makedirs(os.path.join(ROOT, "tests/fixtures/eval"), exist_ok=True)
    with open(os.path.join(ROOT, "tests/fixtures/eval/rules-engine.json"), "w", encoding="utf8") as f:
        json.dump(out, f, indent=1)
    n = sum(len(v) for ds in labels.values() for v in ds.values())
    print(len(dossiers), "dossiers", n, "labels", "audit mismatches:", audit)


main()
