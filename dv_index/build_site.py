"""Build the bill explorer website from a flags file.

Usage:
    python build_site.py data/flags_2025.csv        # writes site/index.html

The page is a single self-contained HTML file (data embedded), built from
site/template.html. Re-run after re-flagging to refresh it.
"""

import argparse
import csv
import datetime as dt
import json
import re
from pathlib import Path

import markdown
import pandas as pd

from flag import load_lexicon

REALMS = ["immigrant_vawa", "women_gender", "faith", "language_access"]

# Hand-picked bills OUTSIDE the index that touch a realm in a way advocates may
# want to see. They are not DV laws and are shown separately on the page.
RELATED = {
    "faith": [
        ("AB 421", "Would bar local police from helping immigration enforcement within a mile of a place of worship, "
                   "among other sites. Matters to immigrant survivors who seek help through a mosque, temple, "
                   "gurdwara or church. Introduced only."),
        ("AB 1739", "Makes sexual exploitation of a congregation member by clergy a crime. About abuse by a "
                    "faith leader rather than a partner, so it falls outside the DV coding."),
    ],
}

# Problems the codebook's sources document for immigrant and South Asian
# survivors. The page reports how many bills in the session mention each one.
GAPS = [
    ("Dowry abuse", r"\bdowry", "Bhandari 2025"),
    ("Transnational or marriage abandonment", r"transnational abandonment|marriage abandonment|abandon\w* (?:a |the )?(?:spouse|wife)", "Bhandari 2025"),
    ("Immigration-related abuse, such as withholding a partner's passport or visa", r"immigration-related abuse|(?:withh[oe]ld\w*|destroy\w*|confiscat\w*) [^.]{0,40}(?:passport|visa|immigration document)", "Tabibi et al. 2018"),
    ("International custody and child abduction", r"hague convention|child abduction|parental abduction|international custody", "Bhandari 2025"),
    ("Culturally specific services for survivors", r"culturally specific", "Bhandari 2025"),
    ("Shelters that meet religious or spiritual needs", r"religious need|spiritual need|religious accommodation", "Tabibi et al. 2018"),
    ("Faith leaders' role in abuse or help-seeking", r"faith leader|religious leader|\bimam\b", "Bhandari 2025"),
]

HERE = Path(__file__).parent
TEMPLATE = HERE / "site" / "template.html"
OUT = HERE / "site" / "index.html"


def excerpt(text, n=700):
    text = re.sub(r"\s+", " ", text or "").strip()
    if len(text) <= n:
        return text
    cut = text[:n].rsplit(" ", 1)[0]
    return cut + " …"


def terms(matched):
    out = []
    for t in (matched or "").split("; "):
        name = re.sub(r"\s*\[[a-z_]+\]$", "", t).strip()
        kind = re.search(r"\[([a-z_]+)\]$", t)
        if not name or (kind and kind.group(1) == "population"):
            continue
        if name.startswith("re:"):
            name = "code section citation"
        name = name.rstrip("*")
        if name not in out:
            out.append(name)
    return out[:10]


def realm_snippets(text, lexicon, width=170):
    """For each identity (population tag) the bill reaches: the words that
    matched ("w") and the passage around them ("q"), so the site can show why
    the bill is listed for that group. Pass the digest first so the quote
    comes from the Legislative Counsel's summary when it can."""
    out = {}
    for t in lexicon:
        if t.kind != "population" or t.area in out:
            continue
        m = t.pattern.search(text)
        if m:
            a, b = max(0, m.start() - width), min(len(text), m.end() + width)
            a = text.rfind(" ", 0, a) + 1 if a else 0      # don't cut words in half
            b = (text.find(" ", b) if text.find(" ", b) != -1 else len(text)) if b < len(text) else b
            snip = re.sub(r"\s+", " ", text[a:b]).strip()
            out[t.area] = {"w": re.sub(r"\s+", " ", m.group(0)),
                           "q": ("…" if a else "") + snip + ("…" if b < len(text) else "")}
    return out


def federal_rows():
    path = HERE / "reference" / "federal_statutes_womenslaw.csv"
    return pd.read_csv(path, dtype=str).fillna("").to_dict("records") if path.exists() else []


def lexicon_rows():
    with open(HERE / "lexicon.csv", newline="", encoding="utf-8") as fh:
        rows = [{k: (v or "").strip() for k, v in r.items() if k} for r in csv.DictReader(fh)]
    return [{"term": r["term"], "kind": r["kind"], "area": r["area"], "note": r["note"]}
            for r in rows if r["term"] and not r["term"].startswith("#") and r["kind"] != "exclude"]


def codebook_html():
    md = (HERE / "CODEBOOK.md").read_text(encoding="utf-8")
    # Python-Markdown needs a blank line before a list that follows a paragraph line.
    md = re.sub(r"(?m)^((?![ \t]*(?:[-*]|\d+\.)\s)[^\n|#][^\n]*)\n(?=[ \t]*(?:[-*]|\d+\.)\s)", r"\1\n\n", md)
    return markdown.markdown(md, extensions=["tables"])


def term_label(term):
    """How a lexicon term reads in an explanation."""
    return "a code section citation" if term.startswith("re:") else term.rstrip("*")


def explain(r, lexicon, width=150):
    """The deciding rule as data for the site, plus a quote around the deciding area term."""
    try:
        why = json.loads(r.get("reason") or "{}")
    except ValueError:
        return None
    if why.get("rule") not in ("strong_area", "area_and_victim_language", "direct"):
        return None
    key = why["strong"][0][0] if why["rule"] == "strong_area" else (
        why["areas"][0][0] if why["rule"] == "area_and_victim_language" else None)
    quote = None
    if key:
        pat = next((t.pattern for t in lexicon if t.term == key), None)
        text = r.get("digest") or ""
        m = pat.search(text) if pat else None
        if m:
            a, b = max(0, m.start() - width), min(len(text), m.end() + width)
            a = text.rfind(" ", 0, a) + 1 if a else 0
            nb = text.find(" ", b)
            b = nb if b < len(text) and nb != -1 else len(text)
            quote = {"w": re.sub(r"\s+", " ", m.group(0)),
                     "q": ("…" if a else "") + re.sub(r"\s+", " ", text[a:b]).strip() + ("…" if b < len(text) else "")}
    out = {"rule": why["rule"], "quote": quote}
    pats = {t.term: t.pattern for t in lexicon}
    full = f"{r.get('title', '')} {r.get('subject', '')} {r.get('digest', '')}"

    def shown(term):   # the bill's own word for a term, e.g. "immigration" rather than "immigra*"
        m = pats[term].search(full) if term in pats else None
        return re.sub(r"\s+", " ", m.group(0)).lower() if m and not term.startswith("re:") else term_label(term)
    for k in ("strong", "areas", "anchors", "terms"):
        if k in why:
            seen, items = set(), []
            for t, x in why[k]:
                w = shown(t)
                if (w, x) not in seen:
                    seen.add((w, x))
                    items.append([w, x])
            out[k] = items
    for k in ("total", "needed"):
        if k in why:
            out[k] = why[k]
    return out


def bill_record(r, lexicon):
    """One flagged bill in the compact form both websites use. `r` has the flag.py columns."""
    return {
        "id": r["bill_id"], "m": r["measure"], "session": r.get("session", ""),
        "l": r["pred_label"], "s": r["subject"], "t": r["title"],
        "a": [x for x in r["pred_areas"].split(";") if x],
        "p": [x for x in r["populations"].split(";") if x],
        "v": r["version_action"], "vid": r["version_id"], "d": r["action_date"], "u": r["url"],
        "x": excerpt(r["digest"]), "k": terms(r["matched_terms"]), "sc": float(r["score"] or 0),
        "rs": realm_snippets(f"{r['digest']} {r['subject']}", lexicon),
        "why": explain(r, lexicon),
    }


def main():
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("flags")
    p.add_argument("-o", "--output", default=OUT)
    args = p.parse_args()

    f = pd.read_csv(args.flags, dtype=str).fillna("")
    flagged = f[f["pred_label"].isin(["direct", "indirect"])]
    lexicon = load_lexicon()
    bills = [{
        "m": r.measure, "l": r.pred_label, "s": r.subject, "t": r.title,
        "a": [x for x in r.pred_areas.split(";") if x],
        "p": [x for x in r.populations.split(";") if x],
        "v": r.version_action, "d": r.action_date, "u": r.url,
        "x": excerpt(r.digest), "k": terms(r.matched_terms), "sc": float(r.score or 0),
        "rs": realm_snippets(f"{r.digest} {r.subject}", lexicon),
    } for r in flagged.itertuples()]
    related = {realm: [{"m": m, "note": note, "u": (f.loc[f["measure"] == m, "url"].iloc[0]
                                                    if (f["measure"] == m).any() else "")}
                       for m, note in items] for realm, items in RELATED.items()}
    text = (f["title"] + " " + f["subject"] + " " + f["digest"])
    gaps = [{"issue": name, "n": int(text.str.contains(rx, case=False, regex=True).sum()), "src": src}
            for name, rx, src in GAPS]
    federal = federal_rows()
    lexicon_out = lexicon_rows()
    meta = {
        "total": len(f), "session": (f["session"].iloc[0] if len(f) else ""),
        "built": dt.date.today().isoformat(),
    }
    data = json.dumps({"meta": meta, "bills": bills, "related": related, "gaps": gaps, "federal": federal, "lexicon": lexicon_out}, ensure_ascii=False).replace("</", "<\\/")
    html = (TEMPLATE.read_text(encoding="utf-8")
            .replace("/*__CODEBOOK__*/", codebook_html())
            .replace("/*__DATA__*/null", data))
    Path(args.output).write_text(html, encoding="utf-8")
    print(f"{len(bills)} bills -> {args.output}")


if __name__ == "__main__":
    main()
