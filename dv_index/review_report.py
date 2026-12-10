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
    load = lambda n: json.loads((DATA / n).read_text()) if (DATA / n).exists() else []  # noqa: E731
    owner = [dict(r, source="owner") for r in load("reviews.json")]
    visitor = [dict(r, source="visitor", date=r.get("time", "")[:10]) for r in load("visitor_reviews.json")]
    visitor.sort(key=lambda r: r.get("time", ""))
    reviews = owner + visitor
    # Same rule as the site: the owner's latest review wins; otherwise the latest visitor review.
    latest = {}
    for r in visitor:
        latest[r["id"]] = r
    for r in owner:
        latest[r["id"]] = r
    bills = {b["id"]: b for b in load("bills.json")}
    for r in latest.values():          # visitor reviews don't carry the matched terms
        if not r.get("terms") and r["id"] in bills:
            r["terms"] = bills[r["id"]]["k"]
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
             f"{len(reviews)} review(s) saved ({len(owner)} by the owner, {len(visitor)} by visitors); "
             f"{len(rows)} bill(s) reviewed: "
             f"{len(down)} lowered, {len(up)} raised, {len(same)} confirmed.", ""]
    if not rows:
        lines.append("No reviews yet. Anyone can click Review on a bill on the website.")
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
        # identity corrections: tags removed or added by the reviewer, and the words that produced removed tags
        gstats = defaultdict(lambda: {"removed": 0, "added": 0, "words": Counter()})
        for r in rows:
            g = r.get("groups")
            if g is None or g == "":
                continue
            new = set(g if isinstance(g, list) else str(g).split(";")) - {""}
            b = bills.get(r["id"], {})
            tool = set(r.get("tool_groups") if isinstance(r.get("tool_groups"), list)
                       else str(r.get("tool_groups") or ";".join(b.get("p", []))).split(";")) - {""}
            for x in tool - new:
                gstats[x]["removed"] += 1
                w = (b.get("rs", {}).get(x) or {}).get("w")
                if w:
                    gstats[x]["words"][w.lower()] += 1
            for x in new - tool:
                gstats[x]["added"] += 1
        if gstats:
            lines += ["", "## Identity corrections", "",
                      "Tags you removed point to population terms that match too broadly; tags you added point to "
                      "words the lexicon lacks.", "",
                      "| Identity | Removed | Added | Words behind removed tags |", "|---|---|---|---|"]
            for x, c in sorted(gstats.items(), key=lambda kv: -(kv[1]["removed"] + kv[1]["added"])):
                lines.append(f"| {x} | {c['removed']} | {c['added']} | {', '.join(f'{w} ({n})' for w, n in c['words'].most_common(5))} |")
        for title, group in (("Lowered", down), ("Raised", up), ("Confirmed", same)):
            if not group:
                continue
            lines += ["", f"## {title} ({len(group)})", "", "| Bill | Tool → review | Comment | Date | By |", "|---|---|---|---|---|"]
            for r in sorted(group, key=lambda r: r["date"], reverse=True):
                who = r.get("by") or "owner" if r["source"] == "owner" else "visitor"
                lines.append(f"| {r['m']} | {r['from']} → {r['to']} | {r.get('why', '').replace('|', '/')} | {r['date']} | {who} |")
    out = HERE / "results" / "review_report.md"
    out.parent.mkdir(exist_ok=True)
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"{len(rows)} reviewed bills -> {out}")


if __name__ == "__main__":
    main()
