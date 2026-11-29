"""
Generates tests/fixtures/eval/agents-e2e.json: ground truth for the step-2 (/office) agent accuracy eval.

Everything here is derived by hand from SOURCE DATA (data/dataset/cycles.json, rules.json, schemes.json,
frontend/lib/living-costs.ts as text, tests/fixtures/cv50|cv-holdout2 truth.json). It never imports or calls
the app, the engine, the planner or the telegraphist. Verdict labels reuse the hand oracle of scripts/gen-eval-rules.py
(executed without its main(), so rules-engine.json is NOT rewritten).

Sections:
  cvScenarios   per CV: scripted answer bank (what the simulated student types) + expected final dossier (hand) + hand verdict labels
  planner       30 dossiers (from the hand-labelled rules-engine set) with expected action rule ids per scheme
  telegraphist  hand-computed cycle status / dated stops / days-left for 'today' values (semantic oracle, see notes)
  cartographer  living-cost table parsed as TEXT from living-costs.ts, hand arithmetic, 10 comparison pairs
Run: python scripts/gen-agents-e2e.py
"""
import json
import os
import re
from datetime import date, datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_rules_oracle():
    src = open(os.path.join(ROOT, "scripts/gen-eval-rules.py"), encoding="utf8").read()
    src = re.sub(r"\nmain\(\)\s*$", "\n", src)  # do not run main(): it rewrites rules-engine.json
    ns = {"__file__": os.path.join(ROOT, "scripts/gen-eval-rules.py"), "__name__": "gen_eval_rules"}
    exec(compile(src, "gen-eval-rules.py", "exec"), ns)
    return ns


NS = load_rules_oracle()
oracle, SCHEMES, base_dossier = NS["oracle"], NS["SCHEMES"], NS["base_dossier"]

DESTS = [("UK", "GB"), ("Australia", "AU"), ("Japan", "JP"), ("Germany", "DE"), ("Indonesia", "ID"), ("USA", "US")]
TEST_CODE = {"TOEFL iBT": "TOEFL_IBT", "TOEFL ITP": "TOEFL_ITP", "IELTS": "IELTS", "PTE Academic": "PTE_ACADEMIC", "Duolingo": "DUOLINGO"}


def parse_test(txt):
    """Hand parse of the answer strings this generator itself writes."""
    if re.match(r"(?i)not yet", txt):
        return None
    m = re.match(r"(IELTS|TOEFL iBT|TOEFL ITP|PTE Academic|Duolingo)\s+([\d.]+)", txt)
    return {"test": TEST_CODE[m.group(1)], "score": m.group(2)}


def answer_bank(idx, t):
    x = t["expected"]
    dest_name, dest_code = DESTS[idx % len(DESTS)]
    if x["destination"]:
        dest_code = x["destination"]
        dest_name = {"GB": "UK", "AU": "Australia", "JP": "Japan", "DE": "Germany", "ID": "Indonesia", "US": "USA"}.get(dest_code, dest_code)
    degree = x["degree"] or "Master"
    year = x["startYear"] or 2027
    gpa = x["gpa"] or f"{3 + ((idx * 7) % 75 + 20) / 100:.2f}"
    eng = x["englishScore"] or ["Not yet", "IELTS 7.0", "TOEFL iBT 95"][idx % 3]
    birth = x["birthDate"] or f"{1996 + idx % 6}-{1 + idx % 12:02d}-{1 + (idx * 3) % 27:02d}"
    cit = "OTHER" if x["citizenship"] == "OTHER" else "ID"
    work = x["workYears"] if x["workYears"] is not None else idx % 4
    loa = "Yes" if idx % 5 == 0 else "No"
    grad = 2019 + idx % 7
    lvl = x["degreeLevel"] or "S1"
    return {
        "destination": dest_name, "destinationCode": dest_code, "degree": degree, "startYear": year,
        "degreeAndYear": f"{degree} {year}", "gpa": gpa, "englishScore": eng, "birthDate": birth,
        "citizenship": "Indonesia" if cit == "ID" else "Malaysia", "citizenshipCode": cit, "workYears": str(work),
        "hasLoA": loa, "studyLocation": "Domestic" if dest_code == "ID" else "Overseas",
        "scholarshipCriterion": "Umum", "graduationYear": str(grad), "degreeLevel": lvl,
        "_fromTruth": [k for k in ("destination", "degree", "startYear", "gpa", "englishScore", "birthDate", "citizenship", "workYears", "degreeLevel") if x.get(k) not in (None, "")],
    }


def expected_dossier(did, b):
    d = base_dossier(did, "hand-built expected dossier for " + did)
    d["birthDate"] = b["birthDate"]
    d["citizenship"] = "ID" if b["citizenshipCode"] == "ID" else "MY"
    d["plan"] = {"level": "S3" if b["degree"] == "PhD" else "S2", "studyLocation": "domestic" if b["destinationCode"] == "ID" else "overseas",
                 "criterion": "umum", "track": "non_targeted" if b["destinationCode"] == "AU" else None, "plannedSubmission": f"{b['startYear'] - 1}-09-01"}
    comp = f"{b['graduationYear']}-07-01"
    d["degree"] = {"level": b["degreeLevel"], "completedOn": comp, "firstCompletedOn": comp, "gpa": {"value": b["gpa"], "scale": "4.0"}}
    t = parse_test(b["englishScore"])
    d["tests"] = [t] if t else []
    d["flags"] = {}
    if not t:
        d["flags"]["noEnglishTestYet"] = True
    if b["workYears"] == "0":
        d["flags"]["noPostGradWorkExperience"] = True
    d["flags"]["hasUnconditionalLoA"] = b["hasLoA"] == "Yes"
    d["documentsReady"] = {"cv": True}
    d["work"] = []
    return d


def cv_scenarios():
    out = []
    for setname, folder in (("cv50", "tests/fixtures/cv50"), ("holdout2", "tests/fixtures/cv-holdout2")):
        p = os.path.join(ROOT, folder, "truth.json")
        if not os.path.exists(p):
            continue
        for i, t in enumerate(json.load(open(p, encoding="utf8"))):
            did = t["file"].rsplit(".", 1)[0]
            did = did if setname == "cv50" else "h2-" + did
            b = answer_bank(i, t)
            dos = expected_dossier(did, b)
            labels = {s: oracle(s, dos) for s in SCHEMES}
            dos_nodate = json.loads(json.dumps(dos))
            dos_nodate["degree"]["completedOn"] = None
            dos_nodate["degree"]["firstCompletedOn"] = None
            lab2 = {s: oracle(s, dos_nodate) for s in SCHEMES}
            # rules whose hand label depends on the graduation date: skipped when the student was never asked for it
            dateSensitive = {s: [r for r, l in labels[s].items() if lab2[s].get(r) != l] for s in SCHEMES}
            out.append({"id": did, "set": setname, "folder": folder, "file": t["file"], "requiresOcr": bool(t["meta"].get("requiresOcr")),
                        "truth": t["expected"], "answers": b, "expectedDossier": dos, "labels": labels, "dateSensitive": dateSensitive})
    return out


def planner_cases():
    rules = {r["id"]: r for r in json.load(open(os.path.join(ROOT, "data/dataset/rules.json"), encoding="utf8"))}
    eng = json.load(open(os.path.join(ROOT, "tests/fixtures/eval/rules-engine.json"), encoding="utf8"))
    doss = eng["dossiers"]
    # 30 dossiers: spread over CV-derived (varied gaps) and boundary ones (unknown fields, edge dates)
    pick = [doss[i] for i in range(0, 50, 3)][:17] + [doss[i] for i in range(50, len(doss), 10)][:13]
    cases = []
    for dos in pick:
        per = {}
        for s in SCHEMES:
            lab = eng["labels"][dos["id"]][s]
            need, noneed, amb = [], [], []
            for rid, l in lab.items():
                r = rules.get(rid)
                if not r:
                    continue
                if len(l) > 1:
                    amb.append(rid)
                elif l[0] in ("not_met", "partly"):
                    need.append({"ruleId": rid, "status": l[0], "hasGapAction": bool(r.get("gapAction")), "severity": r["severity"]})
                elif l[0] == "unknown":
                    need.append({"ruleId": rid, "status": "unknown", "hasGapAction": bool(r.get("gapAction")), "severity": r["severity"]})
                else:
                    noneed.append(rid)
            per[s] = {"mustHaveItem": need, "mustNotHaveItem": noneed, "ambiguous": amb,
                      "ruleOrder": [r["id"] for r in rules.values() if r["schemeId"] == s]}
        cases.append({"id": dos["id"], "dossier": dos, "perScheme": per})
    return cases


def cycles_by_scheme():
    cy = json.load(open(os.path.join(ROOT, "data/dataset/cycles.json"), encoding="utf8"))
    return {c["schemeId"]: c for c in cy}


def hand_status(c, now):
    """Semantic oracle: a cycle with a known close instant in the future is OPEN to apply (if it has opened or has no open date);
    closed once now >= close(+1 min when closeEndOfMinute); EXPECTED before openAt; else unconfirmed / override."""
    close = datetime.fromisoformat(c["closeAt"]) + (timedelta(minutes=1) if c.get("closeEndOfMinute") else timedelta()) if c.get("closeAt") else None
    op = datetime.fromisoformat(c["openAt"]) if c.get("openAt") else None
    if close and now >= close:
        return "closed"
    ov = c.get("statusOverride")
    # Spec 0.13 item 10 (W10 M4): a close date ALONE (no open date, no override) proves the window is open only
    # within 120 days of the close; further out it is 'unconfirmed' (the real close date is still shown, labelled
    # "opening date not published"). An unconfirmed/expected override always wins.
    if close and (op is None or op <= now) and ov not in ("unconfirmed", "expected"):
        if op is not None or ov == "open" or (close - now) <= timedelta(days=120):
            return "open"
    if op and now < op:
        return "expected"
    return c.get("statusOverride") or "unconfirmed"


TZ_FROM_OFFSET = {"+07:00": "Asia/Jakarta", "+00:00": "UTC"}


def telegraphist_cases():
    cyc = cycles_by_scheme()
    todays = ["2026-04-21", "2026-04-22", "2026-07-31", "2026-08-01", "2026-08-28", "2026-10-05", "2026-10-06", "2026-11-26", "2027-02-01", "2027-02-15", "2027-02-16", "2027-04-28", "2027-04-29"]
    schemes = ["lpdp-share", "chevening", "fulbright-masters", "australia-awards", "mext-research", "daad-epos", "lpdp-australia-awards", "erasmus-mundus"]
    out = []
    for s in schemes:
        c = cyc[s]
        off = (c.get("closeAt") or c.get("openAt") or "")[-6:]
        for td in todays:
            now = datetime.fromisoformat(td + "T09:00:00+00:00")  # the instant the app uses for 'today'
            st = hand_status(c, now)
            dated = []
            if st != "closed" and st != "unconfirmed" or (st == "unconfirmed" and c.get("closeAt")):
                pass
            close_only_far = st == "unconfirmed" and bool(c.get("closeAt")) and not c.get("openAt") and now < datetime.fromisoformat(c["closeAt"])
            show_dates = st in ("open", "expected") or close_only_far
            if show_dates:
                if c.get("openAt"):
                    dated.append({"kind": "open", "date": c["openAt"][:10]})
                if c.get("closeAt"):
                    dated.append({"kind": "deadline", "date": c["closeAt"][:10]})
                for stg in c["stages"]:
                    sd = stg.get("resultsOn") or stg.get("end") or stg.get("start")
                    if not sd:
                        continue
                    if c.get("closeAt") and sd == c["closeAt"][:10] and not stg.get("resultsOn") and not stg.get("start"):
                        continue
                    dated.append({"kind": "stage", "date": sd})
            for x in dated:
                x["state"] = "overdue" if x["date"] < td else "upcoming"
            days_left = None
            if (st == "open" or close_only_far) and c.get("closeAt"):
                days_left = (date.fromisoformat(c["closeAt"][:10]) - date.fromisoformat(td)).days
            out.append({"schemeId": s, "cycleId": c["id"], "today": td, "expectedStatus": st, "expectedTimezone": c["displayTimezone"],
                        "tzFromOffset": TZ_FROM_OFFSET.get(off), "expectedDated": dated, "expectDated": show_dates,
                        "expectedReferenceStop": (st in ("closed", "unconfirmed") and not close_only_far),
                        "expectedDaysLeftToClose": days_left, "hasCloseAt": bool(c.get("closeAt")), "closeAt": c.get("closeAt"),
                        "closeEndOfMinute": bool(c.get("closeEndOfMinute")), "undated": not (c.get("closeAt") or c.get("openAt") or any(
                            x.get("end") or x.get("start") or x.get("resultsOn") for x in c["stages"]))})
    return out


def parse_living_costs():
    src = open(os.path.join(ROOT, "frontend/lib/living-costs.ts"), encoding="utf8").read()
    fx = int(re.search(r"FX_IDR_PER_USD\s*=\s*(\d+)", src).group(1))
    entries = []
    for blk in re.split(r"\n  buildEntry\(\{", src)[1:]:
        def g(k, cast=str):
            m = re.search(rf"\n    {k}: \"?([^\",\n]+)\"?,", blk)
            return cast(m.group(1)) if m else None
        costs = {k: int(re.search(rf"{k}: (\d+)", blk).group(1)) for k in ("rent", "food", "transit", "healthAndUtilities", "booksAndMisc")}
        e = {"schemeId": g("schemeId"), "country": g("country"), "countryCode": g("countryCode"), "city": g("city"), "currency": g("currency"),
             "localStipendMonthly": re.search(r'localStipendMonthly: "([^"]+)"', blk).group(1), "stipendUsdMonthly": int(g("stipendUsdMonthly")), "costsUsd": costs,
             "sourceLabel": g("sourceLabel"), "sourceUrl": re.search(r"sourceUrl:\s*\n?\s*\"([^\"]+)\"", blk).group(1)}
        e["expectedTotal"] = sum(costs.values())
        e["expectedNet"] = e["stipendUsdMonthly"] - e["expectedTotal"]
        e["expectedTier"] = "surplus" if e["expectedNet"] >= 100 else ("tight" if e["expectedNet"] >= 0 else "gap")
        e["expectedNetIdr"] = e["expectedNet"] * fx
        e["expectedStipendIdr"] = e["stipendUsdMonthly"] * fx
        entries.append(e)
    return fx, entries


def cartographer_cases():
    fx, entries = parse_living_costs()
    by = {e["schemeId"]: e for e in entries}
    pairs = [("lpdp-share", "lpdp-stem"), ("chevening", "fulbright-masters"), ("australia-awards", "mext-research"), ("chevening", "australia-awards"),
             ("mext-research", "daad-epos"), ("lpdp-share", "chevening"), ("fulbright-masters", "mext-research"), ("daad-epos", "australia-awards"),
             ("lpdp-australia-awards", "lpdp-share"), ("chevening", "mext-research")]
    cmp = []
    for a, b in pairs:
        if a in by and b in by:
            cmp.append({"a": a, "b": b, "netDiffUsd": by[a]["expectedNet"] - by[b]["expectedNet"], "totalDiffUsd": by[a]["expectedTotal"] - by[b]["expectedTotal"],
                        "stipendDiffUsd": by[a]["stipendUsdMonthly"] - by[b]["stipendUsdMonthly"], "higherNet": a if by[a]["expectedNet"] >= by[b]["expectedNet"] else b})
    return {"fxIdrPerUsd": fx, "entries": entries, "pairs": cmp}


def main():
    out = {"generatedBy": "scripts/gen-agents-e2e.py", "asOfReal": "2026-11-26", "defaultTodayInUi": "2026-08-28",
           "notes": ["telegraphist oracle is semantic: a future closeAt with no openAt/override means OPEN within 120 days of the close, else UNCONFIRMED with the real close date still shown as a dated stop (spec 0.13 item 10, W10)",
                     "expected dossier carries only fields the flow can know: no test dates, no lowestBand, no work periods"],
           "cvScenarios": cv_scenarios(), "planner": planner_cases(), "telegraphist": telegraphist_cases(), "cartographer": cartographer_cases()}
    with open(os.path.join(ROOT, "tests/fixtures/eval/agents-e2e.json"), "w", encoding="utf8") as f:
        json.dump(out, f, indent=1)
    print(len(out["cvScenarios"]), "cv scenarios;", len(out["planner"]), "planner dossiers;", len(out["telegraphist"]), "telegraph cases;",
          len(out["cartographer"]["entries"]), "cost entries;", len(out["cartographer"]["pairs"]), "pairs")


main()
