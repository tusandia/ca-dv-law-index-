"""Let human labels slowly re-weight the lexicon.

Every label a person has given counts: the hand-coded sample
(coding/coding_sheet.csv) and reviews from the website (owner reviews in
web/data/reviews.json, visitor reviews in web/data/visitor_reviews.json). The
latest review wins over a coded label for the same bill.

For each lexicon term, among the labeled bills it appears in:
  * false-alarm rate: the tool flagged the bill and the person said "none"
  * miss rate: the tool said "none" and the person said "direct" or "indirect"
Rates are smoothed (Beta(1,1) prior: (k+1)/(n+2)), so a term needs real
evidence before it moves. A label whose comment names the term (e.g. "this is
a workplace order") counts twice for that term: the person said why.

A term moves ONE step, only when:
  * it appears in at least MIN_N labeled bills on that side, and
  * the smoothed rate is at least THRESHOLD, and
  * it hasn't moved in the last COOLDOWN_DAYS, and
  * it isn't protected (core DV names and statutory terms: see PROTECTED).
At most MAX_CHANGES terms move per run.

  lower one step:  direct / anchor weight - 1 (down to 0); area -> area_tag
  raise one step:  anchor weight + 1 (up to 2); area_tag -> area

Every change is written to lexicon.csv (with a note) and to
reference/tuning_log.json, which also enforces the cooldown.

Run by update.py --full (weekly) before re-scoring, with the bills' full text.
Offline, on the coded sample's text only:
    python auto_tune.py --dry-run
"""

import argparse
import csv
import datetime as dt
import json
import re
from pathlib import Path

import pandas as pd

from flag import classify, load_lexicon

HERE = Path(__file__).parent
DATA = Path(__import__("os").environ.get("DV_WEB_DATA", HERE.parent / "web" / "data"))
LEXICON = HERE / "lexicon.csv"
LOG = HERE / "reference" / "tuning_log.json"

MIN_N = 5
THRESHOLD = 0.65
COOLDOWN_DAYS = 28
MAX_CHANGES = 3
PROTECTED_RULES = ("core name for DV", "statutory term", "statutory relationship")


def human_labels(coding=HERE / "coding" / "coding_sheet.csv"):
    """bill_id -> (label, source, comment). Reviews override coded labels; the owner's override visitors'."""
    labels = {}
    if Path(coding).exists():
        for r in csv.DictReader(open(coding, newline="", encoding="utf-8")):
            if r.get("relevance") in ("direct", "indirect", "none"):
                labels[r["bill_id"]] = (r["relevance"], "coded", r.get("notes", ""))
    load = lambda n: json.loads((DATA / n).read_text()) if (DATA / n).exists() else []  # noqa: E731
    for r in sorted(load("visitor_reviews.json"), key=lambda r: r.get("time", "")):
        if r.get("to") in ("direct", "indirect", "none"):
            labels[r["id"]] = (r["to"], "review", r.get("why", ""))
    for r in load("reviews.json"):
        if r.get("to") in ("direct", "indirect", "none"):
            labels[r["id"]] = (r["to"], "owner review", r.get("why", ""))
    return labels


COMMENT_WEIGHT = 2   # a label whose comment names the term counts this many times for that term


def evidence(texts, labels, lexicon):
    """term -> counts, from classifying each labeled bill's text with the current lexicon.
    When the person's comment names a matched term (e.g. "workplace order, not domestic"),
    that bill counts COMMENT_WEIGHT times as evidence about that term."""
    patterns = {t.term: t.pattern for t in lexicon}
    stats = {}
    for bid, text in texts.items():
        if bid not in labels:
            continue
        human, _, comment = labels[bid]
        r = classify(text, lexicon)
        tool = r["pred_label"]
        terms = {re.sub(r"\s*\[[a-z_]+\]$", "", t) for t in r["matched_terms"].split("; ") if t}
        for t in terms:
            w = COMMENT_WEIGHT if comment and t in patterns and patterns[t].search(comment) else 1
            s = stats.setdefault(t, {"flagged": 0, "false_alarm": 0, "unflagged": 0, "miss": 0, "bills": [],
                                     "named_in_comments": 0})
            if tool != "none":
                s["flagged"] += w
                s["false_alarm"] += w * (human == "none")
            else:
                s["unflagged"] += w
                s["miss"] += w * (human != "none")
            s["named_in_comments"] += w > 1
            s["bills"].append(bid)
    return stats


def rate(k, n):
    return (k + 1) / (n + 2)


def propose(stats, rows, log, today):
    recent = {e["term"] for e in log
              if (today - dt.date.fromisoformat(e["date"])).days < COOLDOWN_DAYS}
    by_term = {r[0]: r for r in rows if r and not r[0].startswith("#")}
    out = []
    for term, s in stats.items():
        row = by_term.get(term)
        if not row or term in recent:
            continue
        kind, weight, rule = row[1], row[3], (row[9] if len(row) > 9 else "")
        if kind in ("population", "exclude") or any(p in rule for p in PROTECTED_RULES):
            continue
        fa, miss = rate(s["false_alarm"], s["flagged"]), rate(s["miss"], s["unflagged"])
        if s["flagged"] >= MIN_N and fa >= THRESHOLD:
            if kind in ("direct", "anchor") and float(weight or 0) > 0:
                out.append((fa, term, "lower", kind, str(int(float(weight)) - 1), s))
            elif kind == "area":
                out.append((fa, term, "lower", "area_tag", weight, s))
        elif s["unflagged"] >= MIN_N and miss >= THRESHOLD:
            if kind == "anchor" and float(weight or 0) < 2:
                out.append((miss, term, "raise", kind, str(int(float(weight)) + 1), s))
            elif kind == "area_tag":
                out.append((miss, term, "raise", "area", weight, s))
    out.sort(key=lambda x: -x[0])
    return out[:MAX_CHANGES]


def tune(texts, today=None, dry_run=False):
    """texts: bill_id -> text. Returns the list of changes made (or proposed, with dry_run)."""
    today = today or dt.date.today()
    labels = human_labels()
    lexicon = load_lexicon()
    stats = evidence(texts, labels, lexicon)
    rows = list(csv.reader(open(LEXICON, newline="", encoding="utf-8")))
    log = json.loads(LOG.read_text()) if LOG.exists() else []
    changes = propose(stats, rows, log, today)
    made = []
    for score, term, direction, new_kind, new_weight, s in changes:
        for r in rows:
            if r and r[0] == term:
                old = f"{r[1]} {r[3]}"
                r[1], r[3] = new_kind, new_weight
                note = (f"auto-tuned {today}: {direction}ed from {old} "
                        f"({s['false_alarm']}/{s['flagged']} false alarms)" if direction == "lower" else
                        f"auto-tuned {today}: {direction}d from {old} ({s['miss']}/{s['unflagged']} missed)")
                r[4] = note if not r[4] else f"{r[4]}; {note}"
                made.append({"date": str(today), "term": term, "change": direction, "from": old,
                             "to": f"{new_kind} {new_weight}", "score": round(score, 2),
                             "flagged": s["flagged"], "false_alarms": s["false_alarm"],
                             "unflagged": s["unflagged"], "misses": s["miss"],
                             "labeled_bills": len(s["bills"])})
                break
    if made and not dry_run:
        csv.writer(open(LEXICON, "w", newline="", encoding="utf-8")).writerows(rows)
        LOG.parent.mkdir(exist_ok=True)
        LOG.write_text(json.dumps(log + made, indent=1) + "\n")
    print(f"auto-tune: {len(labels)} labeled bills; {len(made)} change(s)" + (" (dry run)" if dry_run else ""))
    for m in made:
        print(f"  {m['change']} {m['term']}: {m['from']} -> {m['to']} (score {m['score']})")
    return made


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--dry-run", action="store_true", help="show what would change; write nothing")
    args = p.parse_args()
    sheet = pd.read_csv(HERE / "coding" / "coding_sheet.csv", dtype=str).fillna("")
    texts = dict(zip(sheet["bill_id"], sheet["title"] + "\n" + sheet["subject"] + "\n" + sheet["digest"]))
    tune(texts, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
