# California Domestic Violence Law Index: project progression (brief for writing the final paper)

**Purpose of this document.** This is a handoff summary of the POLISCI 158 final project. It covers what was built, why, in what order, how it works, and what it found, so that another assistant can help write the final paper. All figures below come from the project's own output files as of 11 December 2026.

- Live site: https://tusandia.github.io/ca-dv-law-index-/
- Code and data (public): https://github.com/tusandia/ca-dv-law-index-

---

## 1. Research question and design

**Goal.** Build an index of California bills that either (a) are *about* domestic violence (DV) or (b) *indirectly affect* DV survivors, such as housing, immigration, public benefits, custody, firearms or courts bills that change survivors' options without naming DV. The index also pays attention to intersectional identities (immigrant/VAWA, women and gender, LGBTQ+, youth, elder and dependent adults, disability, tribal, military, rural, faith).

**Why it matters.** Most DV policy research looks at statutes that name DV. Many laws that shape a survivor's ability to leave (lease termination, benefit eligibility, immigration status, custody rules, address confidentiality) don't use the word. A transparent, reproducible way to find these "indirect" laws lets a researcher see the wider policy environment survivors face. It also shows where particular groups are affected.

**Design in one sentence.** A semi-automated, rule-based text classifier flags bills from the Legislature's official bulk data. Those flags are validated against hand coding of a stratified random sample, then improved step by step from the hand coding and from reviews entered on the website.

**Three labels** (defined in `dv_index/CODEBOOK.md`):
- **Direct:** the bill is about DV. It names DV, intimate partner violence, DV restraining orders, the Family Code DV statutes, or similar.
- **Indirect:** it doesn't name DV, but it changes an area that matters to survivors *and* contains victim or safety language, or it uses a single decisive survivor-specific term (e.g. "U visa", "Safe at Home", victims' lease termination).
- **None:** neither.

---

## 2. Timeline of the work

| Date (2026) | Step |
|---|---|
| Early–mid Nov | Wrote the codebook and a weighted lexicon of terms (direct terms, victim/safety "anchor" terms, impact-area terms, population terms, exclusions). Built the pipeline: fetch bills, flag, draw a stratified sample, evaluate against hand coding, monitor new bills. |
| Mid Nov | Grouped flagged bills into "realms" (impact areas and identity groups). Added a faith-related category but didn't force bills into it; only bills that actually involve faith were included. |
| Mid Nov | Extended the codebook from reference sources: Bhandari (2025); Learning Network Issue 26; WomensLaw's California and federal pages; four DV glossaries. Added a **federal layer**: 71 federal statutes from WomensLaw, marked as DV-specific (12), partly DV-specific (24) or context only (35). |
| 16 Nov | Turned the project into a **self-updating website** (Next.js, GitHub Pages). A GitHub Action runs every day at 8 a.m. Pacific and pulls the Legislature's new data. Tabs: California bills, Federal law, News, Codebook. |
| 16–19 Nov | Added a **News** tab (California outlets plus CNN, NYT, CBC and CBS feeds, filtered to California law and policy stories about DV). |
| 17–24 Nov | Added a **LegiScan cross-check**: an independent full-text keyword search, used as a second opinion on what the tool might miss. It runs weekly. |
| 19 Nov | **Reweighted terms** using how often each appears across the four reference sources, and redefined a "direct hit" as a weighted sum of distinct DV terms ≥ 3. Added identity icons, each with a per-bill explanation of why the bill is listed under that identity. |
| 2 Dec | Wrote a **hand-coding guide** (`dv_index/coding/README.md`). |
| 10 Dec | **Hand coding**: rows 1–65 of a 292-bill stratified sample were coded. First formal evaluation. |
| 10 Dec | **Revised the rules from the hand coding** (Section 5), re-sorted the listings and documented each change (`results/changes_2026-12-10_hand-coding-rules.md`). |
| 10 Dec | Fixed a data-loss bug: when the new 2027–28 session opened, a full rebuild had emptied the index. Rebuilds now cover several sessions and refuse to drop more than half the index. |
| 10 Dec | Added a **Review button** on every bill. A reviewer can change the label, change which identities a bill applies to, and leave a private comment (stored, used for tuning, not displayed). Reviews are saved straight into the code repository. An **auto-tuning** step learns from the accumulated reviews and hand coding. |
| 11 Dec | Every indirect listing now shows **"Why indirect"**: the rule that fired, the bill's own matched words and a quote from the bill's summary. |

---

## 3. Data

- **Source:** California Legislature "pubinfo" bulk downloads at downloads.leginfo.legislature.ca.gov. These include the full session archives, daily change files and bill-version XML with the Legislative Counsel's digest.
- **Coverage now:** 4,371 bills across the 2025–26 and 2027–28 sessions (2027–28 has only just opened).
- **Text used for classification:** the Legislative Counsel's digest plus the bill's subject or title, not the full bill text. This is a known limitation (Section 7).
- **Reference sources for terms:** Bhandari (2025); Learning Network Issue 26; WomensLaw (California and federal statute pages); four DV glossaries. Sites protected by Cloudflare (WomensLaw, ABA, LegiScan's website) were not scraped. Their content came from PDFs the researcher supplied, or from the official LegiScan API.

---

## 4. Method

### 4.1 Lexicon and rules
The lexicon has 314 rows: 55 direct terms, 11 victim/safety anchors, 125 impact-area terms, 29 "strong" area terms, 5 tag-only area terms, 61 population terms and 16 exclusions. Each term has a weight.

- **Direct:** the summed weight of distinct direct terms is ≥ 3.
- **Indirect:** the bill contains a "strong" area term, **or** it contains an impact-area term and its victim/safety anchor weight is ≥ 2.
- **Tag-only** area terms (bail, sentencing, probation, diversion, workplace) label the area but don't count toward indirect.
- **Exclusions** remove known false matches; for example, "gender" doesn't count as a women's term when it appears in "gender identity" or "gender-affirming".

### 4.2 How terms were weighted
- **Starting point: breadth across sources.** A term found in more of the four reference sources gets more weight.
- **Bill-share guard.** A term that appears in more than about 2% of all bills is too common to be decisive, so its weight is capped.
- **Evidence only.** Weighted log-odds with an informative Dirichlet prior (Monroe, Colaresi & Quinn 2008) was computed for each term, comparing DV reference texts with general bills. It was recorded as evidence and not used to set weights automatically.
- **Protected terms.** Core DV names, statutory terms and statutory relationships are kept at full weight.
- **Alternatives considered.** PageRank-style weighting and fully Bayesian learned weights were discussed. They weren't adopted, because 65 coded bills are too few to learn weights reliably and the rule-based approach stays transparent.

### 4.3 Sampling and evaluation
- **Sample:** a stratified random sample of 292 bills, drawn from strata of predicted labels so the rare direct and indirect bills are well represented.
- **Weighting:** results are weighted back to stratum sizes to estimate performance on all bills, with bootstrap 95% confidence intervals.
- **Measures:** precision, recall and F1, for "relevant" (direct or indirect) and for "direct only".

### 4.4 Learning from humans over time
- **Inputs:** hand-coded rows and website reviews are combined.
- **Smoothing:** before each weekly full rebuild, `auto_tune.py` estimates how often each term's bills are judged correctly, with Beta(1,1) smoothing. Comments count double, because they explain the judgment.
- **Limits on changes:** a term changes only when it has at least 5 human labels and an error rate of at least 65%. At most 3 changes are made per run, with a 28-day cooldown per term. Every change is written to the lexicon notes and to `reference/tuning_log.json`.
- **Not used in evaluation:** reviews aren't a random sample, so they inform tuning but are excluded from precision and recall.

### 4.5 Transparency features
- Each listing shows its label, impact areas, identity tags and status (e.g. "became law").
- Each identity tag explains why the bill applies to that group.
- Each indirect bill states the rule that fired, quoting the bill. Example: "it doesn't name domestic violence, but it changes Immigration ("immigration status", "undocumented"), Child welfare…, and it uses victim or safety language ("victims", "survivors"), adding up to 2 where 2 is needed."
- A public change log lists every label change.

---

## 5. Revisions from hand coding (10 Dec 2026)

Each change followed a *pattern* in the coder's labels and notes, not a single bill:

1. **"Human trafficking" no longer counts as victim/safety language** (weight 0). In the coding, trafficking alone wasn't DV (AB 1918, AB 704, AB 2384). This removed 3 false alarms. One bill coded direct (AB 2451) was lost.
2. **"Bail", "sentenc*", "probation" and "diversion" became tag-only.** A criminal-procedure bill that also says "victim" wasn't a survivor law in the coding (AB 2727). Precision went up and no relevant bill was lost.
3. **"Workplace" became tag-only.** Workplace-violence restraining orders weren't coded as DV (AB 394, AB 1961). This removed 2 false alarms.

Re-sorting all bills under the new rules changed 9 listings, all from indirect to none: AB 1918, AB 2451, AB 2384, AB 704, SB 848, AB 464, SB 337, AB 1961 and AB 394.

**Effect on the 65 coded rows:** relevant precision rose from 0.67 to 0.83; recall fell from 0.94 to 0.88. Direct-only results were unchanged at 0.85 precision and 0.79 recall.

*Caveat:* the rows used to make these changes also measure them, so these scores are optimistic. Rows coded from 66 onward are the held-out test.

---

## 6. Results

### 6.1 Current index (11 Dec 2026)
- **Totals:** 4,371 bills screened; **98 flagged**, of which 60 are direct and 38 indirect. 48 of the flagged bills became law.
- **Most common impact areas among flagged bills:**

  | Area | Bills | Area | Bills |
  |---|---|---|---|
  | Courts | 47 | Firearms | 12 |
  | Health | 24 | Child welfare | 9 |
  | Custody | 22 | Education | 8 |
  | Housing | 15 | Employment | 6 |
  | Public benefits | 14 | Immigration | 6 |
  | Services | 14 | Privacy | 6 |

- **Identity tags:**

  | Identity | Bills | Identity | Bills |
  |---|---|---|---|
  | Youth | 18 | LGBTQ+ | 4 |
  | Women / gender | 14 | Tribal | 4 |
  | Elder / dependent adult | 11 | Military | 2 |
  | Disability | 7 | Rural | 1 |
  | Immigrant / VAWA | 5 | Faith | 1 |

  Few bills address immigrants, LGBTQ+ people, tribal communities or faith communities explicitly. That scarcity is itself a substantive finding.
- **Why the 38 indirect bills qualified:** 25 through an impact area plus victim language, 13 through a single decisive survivor-specific term.

### 6.2 Validation against hand coding (65 of 292 sampled bills)

| Target | Precision | Recall | F1 |
|---|---|---|---|
| Relevant (direct or indirect) | 0.83 (95% CI 0.67–1.00) | 0.88 (0.74–1.00) | 0.86 |
| Direct only | 0.85 (0.62–1.00) | 0.79 (0.62–1.00) | 0.81 |

Confusion table (rows are the hand codes, columns the tool's labels):

| coded \ tool | direct | indirect | none |
|---|---|---|---|
| direct | 11 | 2 | 1 |
| indirect | 1 | 1 | 1 |
| none | 1 | 2 | 45 |

- **Indirect is the hardest category.** Only 1 of the 3 bills coded indirect was labeled indirect by the tool, so the boundary between "about DV" and "affects survivors" is the hardest to draw.
- **Missed bills.** AB 2451 is a custody/guardianship bill the coder saw as DV-related. AB 1545 is a bill "not solely for DV, but largely pertinent depending on the situation."
- **False alarms.** SB 152 is a human-services omnibus that touches everything; the coder said it has "nothing directly to do with domestic violence." AB 2727 is a criminal-procedure bill. SB 814 names DV survivors but was coded none.
- **Unresolved disagreements** between the coder and the codebook's own definitions: AB 2451, AB 1716 and AB 1566 were coded direct without naming DV; SB 814 was coded none despite naming DV survivors. These are useful for the paper's discussion of reliability, since the definitions themselves are contested.

### 6.3 LegiScan cross-check (full-text keyword search)
- **Overall:** 12 searches returned 425 bills. 90 were found by both systems, 335 by LegiScan only, and 15 by the tool only.
- **Mostly passing mentions:** many LegiScan-only bills mention DV only in the full text, often in passing. Examples include budget and trailer bills and assault on utility workers.
- **A few real misses:** some look like genuine misses, such as AB 1994 (Defending Immigrant Victims Act), SB 1243 (tenant protections for immigrant families) and AB 1365 (CalAccount, with address confidentiality).
- **Takeaway:** using the digest rather than the full text trades recall for precision. LegiScan is a second keyword system, not a gold standard, so it is reported next to the hand-coded evaluation, not instead of it.

---

## 7. Limitations (for the paper)

1. **Small validation set.** Only 65 of 292 sampled bills are coded, so the confidence intervals are wide. The rule changes were tuned on the same rows they are scored on.
2. **One coder.** There is no inter-coder reliability, and some of the coder's labels conflict with the codebook's written definitions.
3. **Digest only.** The tool reads the digest and title, not the full text, so it misses DV provisions buried in long bills (as the LegiScan check shows).
4. **Keyword rules can't read context.** A huge omnibus bill can pass the indirect threshold just by touching many areas (SB 152). A dedicated survivor bill can be missed if it uses unusual wording.
5. **Biased review data.** Website reviews come from a single, non-random user, so they guide tuning but can't measure accuracy.
6. **Identity tags undercount.** A tag appears only when a bill names the group. Laws with large but unnamed effects on, say, immigrant or Muslim survivors aren't tagged.
7. **Inconsistent area codes.** The coder's free-text area codes (e.g. "victim_rights", "vicitm rights") don't match codebook categories, so area-level agreement can't be measured yet.
8. **Scraping limits.** Some reference sites block automated access, so their content came only from PDFs the researcher supplied.

---

## 8. Contributions (suggested framing)

- **A reproducible definition and a measurement tool** for laws that *indirectly* affect DV survivors, a category usually left out of DV policy research.
- **Transparent decisions.** Every label explains itself in the bill's own words.
- **Human-in-the-loop improvement.** The rules are revised from patterns in hand coding and reviews, with guardrails and a public log, instead of a black-box model.
- **An intersectional view** of California DV-relevant legislation, linked to the federal floor (VAWA, U visas, firearms bans).
- **A living resource.** It updates daily and is a finished, public website.

---

## 9. Next steps already identified

- Continue hand coding from row 66, then re-evaluate on those held-out rows.
- Map the coder's free-text area codes to codebook codes.
- Resolve the coder/codebook disagreements (AB 2451, AB 1716, AB 1566, SB 814).
- Consider full-text reading for bills that LegiScan finds but the tool misses.
- Add a second coder to measure reliability.

---

## 10. Key files in the repository

| File | What it is |
|---|---|
| `dv_index/CODEBOOK.md` | Definitions, weighting method, revision log, federal layer, sources |
| `dv_index/lexicon.csv` | All terms, kinds, weights and source notes |
| `dv_index/coding/README.md`, `coding_sheet.csv` | Hand-coding guide and the coded rows |
| `dv_index/results/evaluation.md` | Precision/recall report |
| `dv_index/results/changes_2026-12-10_hand-coding-rules.md` | Listing changes after the revisions |
| `dv_index/results/legiscan_check.md` | LegiScan cross-check |
| `dv_index/flag.py`, `update.py`, `auto_tune.py` | Classifier, daily updater, learning step |
| `web/` | The website (Next.js) |
| `.github/workflows/daily-update.yml` | Daily 8 a.m. Pacific update |
