# Hand-coding guide

How to hand-code the bill sample for the California DV Law Index. Your codes
are the gold standard: the tool's flags are scored against them to measure
precision and recall.

**What you need:** `coding_sheet.csv` (this folder) and `../CODEBOOK.md`, which
holds the full rules. The codebook is also on the website's Codebook tab.

**Time:** 292 bills at 2–4 minutes each (under a minute for obvious `none`
bills) is about 10–15 hours. Plan sessions of about an hour, roughly 25–30 bills each.

---

## 1. Open the sheet

1. Download `coding_sheet.csv`. On GitHub, open the file and click **Download raw file**.
2. Open it in Google Sheets (File → Import → Upload) or Excel.
3. Freeze the top row. Widen the `digest` column and turn on text wrapping;
   `digest` is the Legislative Counsel's summary, the main thing you read.

Each row is one bill: `row`, `bill_id`, `measure` (e.g. AB 1753), `title`,
`subject`, `digest` and `url` (the bill's page on leginfo). **Don't edit
those columns.** You fill in the last five.

## 2. Code blind

Don't look at the tool's answers while you code:

- Don't open `sample_key.csv`. It holds the tool's predictions and the sampling weights.
- Don't use the website's bill list or flags as a guide.

If you see the tool's labels, your codes drift toward them and the evaluation
looks better than it is. The sheet is shuffled and has no predictions in it on
purpose.

## 3. Code each bill

For each row:

1. Read the `title` and `digest`. That's usually enough.
2. If it's still unclear, open the `url` and skim the bill text.
3. Code what the bill **does**, not what its title or author says it is for.
4. Fill in the five columns below.

| Column | What to enter | Values |
|---|---|---|
| `relevance` | Is the bill about DV, or does it materially affect survivors? | exactly one of `direct`, `indirect`, `none` |
| `areas` | What it changes for survivors | any of the area codes below, separated by `;` |
| `abuse_forms` | The kinds of abuse it responds to | any of the abuse codes below, separated by `;` |
| `populations` | Groups it specifically reaches | any of the group codes below, separated by `;` |
| `notes` | One line: why you chose that label | free text |

For a `none` bill, fill in only `relevance`, and `notes` if it was a close call.

### `relevance`: the decision

**`direct`:** the bill does at least one of these:

1. Names DV with a core term: domestic violence, domestic abuse, intimate
   partner violence, dating violence, family violence.
2. Cites or uses a statutory DV term: the Domestic Violence Prevention Act
   (Fam. Code §6200 et seq.), Fam. Code §6203 or §6211, Pen. Code §273.5, Evid.
   Code §1037, coercive control, forced marriage, emergency protective orders,
   or a federal DV law or program (VAWA, military protective orders).
3. Describes abuse between people in a statutory relationship: cohabitants,
   household members, former spouses, dating partners, fiancés.
4. Uses two or more terms for abuse together (e.g. "batterer" and "protective
   order", or "emotional abuse" and "power and control").

**`indirect`:** it doesn't name DV, but it **materially changes what a survivor
can get or what risks they face**, such as housing, immigration status, custody,
firearms, benefits, courts, privacy or language access, and survivors are a
group it clearly reaches.

**`none`:** neither. A passing mention of "victims" in a broad bill is not enough.

Tie-breakers:

- A bill about several crimes that names DV ("victims of domestic violence,
  sexual assault, stalking…") is `direct`.
- Child abuse or elder abuse alone is `indirect` only within a family or
  household relationship that meets Fam. Code §6211; otherwise `none`.
- A law can **hurt** survivors. Code it anyway, and say so in `notes`.
- Spot bills (intent language only): code what the digest says the bill would
  do, and write `spot bill` in `notes`.

### Codes

**`areas`:** `immigration`, `housing`, `custody`, `firearms`, `benefits`,
`language`, `courts`, `privacy`, `employment`, `health`, `services`,
`child_welfare`, `education`, `financial`

**`abuse_forms`:** `general` (no form singled out), `physical`, `sexual`,
`psychological`, `economic`, `technology`, `neglect`, `forced_marriage`,
`immigration_related`, `transnational_abandonment`, `child_related`,
`faith_misuse`

**`populations`:** `immigrant_vawa`, `women_gender`, `faith`, `language_access`,
`military`, `youth`, `elder_dependent_adult`, `disability`, `tribal`, `lgbtq`,
`rural`

Tag a group only when the law itself reaches it. Don't infer from who tends to
use a program, and don't tag a bill to a religion or ethnicity. See
`CODEBOOK.md`, section 3, for the full definitions and the caution against
"culturalizing" violence.

### Example

A bill whose digest says it lets a tenant who is a victim of stalking end a
lease early:

| relevance | areas | abuse_forms | populations | notes |
|---|---|---|---|---|
| `indirect` | `housing` | `general` | | lease termination for stalking victims; reaches DV survivors |

## 4. Tips

- **Code in row order.** The sheet is shuffled, so no group of bills is harder or easier.
- **Partial work counts.** Blank rows are skipped when scoring, so you can check
  results after, say, 100 bills.
- **Keep a rule log.** When you clarify a rule ("I code X as indirect when…"),
  write it down. If you change a rule, re-check the rows you already coded.
- **Use exact codes.** `housing`, not `Housing` or `housing rights`, or the scoring can't match them.

## 5. Check your own consistency

About two weeks after you finish, re-code about 45 random rows (15%) in a fresh
copy of the sheet, without looking at your first answers. Save it as
`recode.csv`. This gives your intra-coder reliability (Cohen's kappa), which you
report in the paper.

## 6. Score the tool

Save the finished sheet as CSV with the same column names, put it back in this
folder as `coding_sheet.csv` (upload it on GitHub, or send it to Claude), then
from `dv_index/`:

```bash
python evaluate.py coding/coding_sheet.csv coding/sample_key.csv --flags ../web/data/bills.json
```

With the re-code:

```bash
python evaluate.py coding/coding_sheet.csv coding/sample_key.csv --flags ../web/data/bills.json --recode coding/recode.csv
```

This writes `results/evaluation.md`, which contains:

- Precision and recall for "relevant" and for "direct", both for the sample and
  weighted to all bills, with 95% confidence intervals.
- A table of your labels against the tool's.
- Scores for each impact area.
- Every bill the tool missed and every false alarm, with your notes. These are
  what you use to revise `lexicon.csv`.

**Why `--flags`:** the sample was drawn before the lexicon was reweighted.
`--flags` scores the tool's *current* predictions while keeping the original
sampling weights, so the estimates stay valid.
