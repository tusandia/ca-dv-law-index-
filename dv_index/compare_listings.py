"""Compare two versions of the website's bill listings and write a review report.

Use after a lexicon change and a full rebuild, to see exactly which bills
changed label and why.

    python compare_listings.py OLD_bills.json NEW_bills.json --name 2026-12-10_hand-coding

Writes results/changes_<name>.md (for reading) and results/changes_<name>.csv
(for marking up in a spreadsheet). OLD can come straight from git:
    git show <commit>:web/data/bills.json > /tmp/old.json
"""

import argparse
import csv
import json
from pathlib import Path

HERE = Path(__file__).parent

# Which revision explains a change, from the terms that matched before.
RULES = [
    ("human trafficking", "R1: human trafficking no longer counts as DV language"),
    ("sentenc", "R2: sentencing/probation/bail/diversion tag Courts only"),
    ("probation", "R2: sentencing/probation/bail/diversion tag Courts only"),
    ("bail", "R2: sentencing/probation/bail/diversion tag Courts only"),
    ("diversion", "R2: sentencing/probation/bail/diversion tag Courts only"),
    ("workplace", "R3: workplace tags Employment only"),
]


def why(old_terms):
    hits = sorted({label for key, label in RULES if any(t.startswith(key) for t in old_terms)})
    return "; ".join(hits) or "other (see terms)"


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("old")
    p.add_argument("new")
    p.add_argument("--name", required=True)
    p.add_argument("--coding", default=HERE / "coding" / "coding_sheet.csv")
    args = p.parse_args()

    old = {b["id"]: b for b in json.loads(Path(args.old).read_text())}
    new = {b["id"]: b for b in json.loads(Path(args.new).read_text())}
    coded = {}
    if Path(args.coding).exists():
        with open(args.coding, newline="", encoding="utf-8") as f:
            coded = {r["bill_id"]: r["relevance"] for r in csv.DictReader(f) if r.get("relevance")}

    rows = []
    for bid in sorted(set(old) | set(new), key=lambda i: (old.get(i) or new.get(i))["m"]):
        o, n = old.get(bid), new.get(bid)
        ol, nl = (o["l"] if o else "none"), (n["l"] if n else "none")
        oa, na = (set(o["a"]) if o else set()), (set(n["a"]) if n else set())
        op, np_ = (set(o["p"]) if o else set()), (set(n["p"]) if n else set())
        if ol == nl and oa == na and op == np_:
            continue
        b = n or o
        rows.append({
            "measure": b["m"], "subject": b["s"], "status": b["v"], "url": b["u"],
            "old_label": ol, "new_label": nl,
            "areas_added": ";".join(sorted(na - oa)), "areas_removed": ";".join(sorted(oa - na)),
            "groups_added": ";".join(sorted(np_ - op)), "groups_removed": ";".join(sorted(op - np_)),
            "reason": why(o["k"] if o else []) if ol != nl else "tags only",
            "old_terms": "; ".join(o["k"]) if o else "", "new_terms": "; ".join(n["k"]) if n else "",
            "your_code": coded.get(bid, ""), "agree_with_change": "", "your_notes": "",
        })

    out = HERE / "results"
    out.mkdir(exist_ok=True)
    with open(out / f"changes_{args.name}.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ["measure"])
        w.writeheader()
        w.writerows(rows)

    label_changes = [r for r in rows if r["old_label"] != r["new_label"]]
    tag_changes = [r for r in rows if r["old_label"] == r["new_label"]]
    count = lambda lab: sum(b["l"] == lab for b in (old.values()))  # noqa: E731
    countn = lambda lab: sum(b["l"] == lab for b in (new.values()))  # noqa: E731
    by_reason = {}
    for r in label_changes:
        by_reason.setdefault(r["reason"], []).append(r)

    lines = [
        f"# Listing changes: {args.name}", "",
        f"Old listing: {len(old)} flagged ({count('direct')} direct, {count('indirect')} indirect). "
        f"New listing: {len(new)} flagged ({countn('direct')} direct, {countn('indirect')} indirect).", "",
        f"**{len(label_changes)} bills changed label; {len(tag_changes)} kept their label but changed area or group tags.**", "",
        "How to review: for each bill, open the link, decide whether the new label is right, and mark "
        "`agree_with_change` (yes / no) in the CSV version of this report. A \"no\" points to a rule to "
        "reconsider. \"Your code\" shows your hand-coded label where the bill is in your coded rows.", "",
        "| Rule | Bills |", "|---|---|",
    ]
    lines += [f"| {k} | {len(v)} |" for k, v in sorted(by_reason.items())]
    for reason, rs in sorted(by_reason.items()):
        lines += ["", f"## {reason} ({len(rs)})", "",
                  "| Bill | Subject | Status | Old → new | Your code | Terms before |", "|---|---|---|---|---|---|"]
        for r in rs:
            lines.append(f"| [{r['measure']}]({r['url']}) | {r['subject'][:90]} | {r['status']} | "
                         f"{r['old_label']} → **{r['new_label']}** | {r['your_code'] or '–'} | {r['old_terms'][:140]} |")
    if tag_changes:
        lines += ["", f"## Tags changed, label unchanged ({len(tag_changes)})", "",
                  "| Bill | Label | Areas added | Areas removed | Groups added | Groups removed |", "|---|---|---|---|---|---|"]
        for r in tag_changes:
            lines.append(f"| [{r['measure']}]({r['url']}) | {r['new_label']} | {r['areas_added']} | {r['areas_removed']} | "
                         f"{r['groups_added']} | {r['groups_removed']} |")
    (out / f"changes_{args.name}.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"{len(label_changes)} label changes, {len(tag_changes)} tag-only -> {out / f'changes_{args.name}.md'}")


if __name__ == "__main__":
    main()
