# Optional: reviews without a GitHub key (Google Sheet)

By default the site saves reviews straight into the repository and needs no
sheet. Set this up only if you want people without access to the repository to
review bills.

The website's **Review** button sends each review to a Google Sheet you own,
through a small Google Apps Script (`Code.gs`). The site then reads the sheet
back, so every visitor sees the current labels right away.

## 1. Create the sheet and script

1. Go to https://sheets.new to make a new, blank Google Sheet. Name it
   something like **DV index – site reviews**. Use a new sheet, not your coding
   sheet, so the hand-coded sample stays separate.
2. In the sheet: **Extensions → Apps Script**.
3. Delete what's in the editor, paste in all of `Code.gs` from this folder, and
   click **Save** (the disk icon).

## 2. Publish it as a web app

1. Click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set:
   - **Description:** site reviews
   - **Execute as:** **Me**
   - **Who has access:** **Anyone**. This lets visitors send reviews without signing in.
4. Click **Deploy**. Google asks you to authorize the script. Choose your
   account, then on the "Google hasn't verified this app" screen click
   **Advanced → Go to … (unsafe)**. It's your own script; it only edits this sheet.
5. Copy the **Web app URL**. It ends in `/exec`.

## 3. Connect it to the site

Paste the URL into `web/data/site_config.json` in the repository:

```json
{ "review_endpoint": "https://script.google.com/macros/s/…/exec" }
```

Or send the URL to Claude, who will add it. The URL isn't secret: it's built
into the public site.

## How reviews behave

- A visitor's review changes the bill's label at once. A bill set to *none*
  leaves the main list ("Show N excluded by review" brings it back).
- The latest review of a bill wins, so you can change your mind by reviewing it again.
- Every review is a row in the sheet's **reviews** tab. To remove spam, delete
  the row; the site follows the sheet.
- Each morning the daily job copies the sheet into
  `web/data/visitor_reviews.json`, so the reviews are kept with the project
  and feed `dv_index/results/review_report.md`.

## Changing the script later

After editing `Code.gs`: **Deploy → Manage deployments → ✏️ → Version: New
version → Deploy**. The URL stays the same.
