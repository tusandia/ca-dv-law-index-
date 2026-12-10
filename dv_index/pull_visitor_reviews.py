"""Copy visitor reviews from the Google Sheet into the repository.

The website sends visitor reviews to a Google Apps Script web app
(review-backend/Code.gs), whose address is in web/data/site_config.json. This
saves them to web/data/visitor_reviews.json so they are kept with the project,
built into the pages, and read by review_report.py.

Usage:
    python pull_visitor_reviews.py
Does nothing (and succeeds) while no review endpoint is configured.
"""

import json
import sys
import urllib.request
from pathlib import Path

DATA = Path(__file__).parent.parent / "web" / "data"
LABELS = {"direct", "indirect", "none"}


def main():
    cfg = json.loads((DATA / "site_config.json").read_text()) if (DATA / "site_config.json").exists() else {}
    url = (cfg.get("review_endpoint") or "").strip()
    if not url:
        print("no review endpoint configured; nothing to pull")
        return
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "dv-law-index/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            rows = json.loads(r.read().decode("utf-8"))
    except Exception as e:  # noqa: BLE001 - keep the last copy if the sheet is unreachable
        print(f"could not read visitor reviews ({e}); keeping the saved copy", file=sys.stderr)
        return
    clean = [{k: str(r.get(k, "")) for k in ("time", "id", "m", "from", "to", "why", "client", "groups", "tool_groups")}
             for r in rows if isinstance(r, dict) and r.get("to") in LABELS and r.get("id")]
    (DATA / "visitor_reviews.json").write_text(json.dumps(clean, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(clean)} visitor review(s) -> {DATA / 'visitor_reviews.json'}")


if __name__ == "__main__":
    main()
