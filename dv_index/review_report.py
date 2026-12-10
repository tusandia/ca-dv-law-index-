"""Learn from reviews made on the website.

Reviews (web/data/reviews.json) are a reviewer's corrections of the tool's
labels, each with a reason. This report shows which lexicon terms keep leading
to labels the reviewer overrides, so they can be re-weighted. It suggests; it
doesn't change lexicon.csv. Changes are made by hand and logged in CODEBOOK.md
("Revisions from hand-coding"), as with the coded sample.

Reviews are not a random sample (a reviewer looks at bills that seem wrong), so
use them to find errors and to train weights, not to estimate precision or
recall. Those come from the coded sample (evaluate.py).

Usage:
    python review_report.py          # writes results/review_report.md
"""

import json
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
DATA = HERE.parent / "web" / "data"
RANK = {"none": 0, "indirect": 1, "direct": 2}


def main():
    reviews = json.loads((DATA / "reviews.json").read_text()) if (DATA / "reviews.json").exists() else []
    latest = {}
    for r in reviews:
        latest[r["id"]] = r                       # later entries win
    rows = list(latest.values())
    down = [r for r in rows if RANK[r["to"]] < RANK[r["from"]]]
    up = [r for r in rows if RANK[r["to"]] > RANK[r["from"]]]
    same = [r for r in rows if r["to"] == r["from"]]

    stats = defaultdict(Counter)
    for r in rows:
        kind = "down" if r in down else "up" if r in up else "confirmed"
        for t in r.get("terms", []):
            stats[t][kind] += 1

    lines = ["# What the reviews teach", "",
             f"{len(reviews)} review(s) saved; {len(rows)} bill(s) reviewed: "
             f"{len(down)} lowered, {len(up)} raised, {len(same)} confirmed.", ""]
    if not rows:
        lines.append("No reviews yet. Sign in on the website (Reviewer sign-in, above the bill list) to start.")
    else:
        lines += ["## Terms behind overridden labels", "",
                  "A term that often appears in bills you lower, and rarely in bills you confirm, is a candidate "
                  "to lower in weight or make tag-only (see CODEBOOK.md).", "",
                  "| Term | Lowered | Raised | Confirmed | Suggestion |", "|---|---|---|---|---|"]
        for t, c in sorted(stats.items(), key=lambda kv: (-kv[1]["down"], -kv[1]["up"], kv[0])):
            if not (c["down"] or c["up"]):
                continue
            hint = ("consider lowering" if c["down"] >= 2 and c["down"] > c["confirmed"]
                    else "consider raising" if c["up"] >= 2 and c["up"] > c["confirmed"] else "watch")
            lines.append(f"| {t} | {c['down']} | {c['up']} | {c['confirmed']} | {hint} |")
        for title, group in (("Lowered", down), ("Raised", up), ("Confirmed", same)):
            if not group:
                continue
            lines += ["", f"## {title} ({len(group)})", "", "| Bill | Tool → you | Reason | Date | By |", "|---|---|---|---|---|"]
            for r in sorted(group, key=lambda r: r["date"], reverse=True):
                lines.append(f"| {r['m']} | {r['from']} → {r['to']} | {r.get('why', '').replace('|', '/')} | {r['date']} | {r.get('by', '')} |")
    out = HERE / "results" / "review_report.md"
    out.parent.mkdir(exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"{len(rows)} reviewed bills -> {out}")


if __name__ == "__main__":
    main()
