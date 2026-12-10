# Flagging tool vs. hand-coded gold standard

65 of 292 sampled bills coded. Weighted figures scale each stratum back to its full size, so they estimate performance on all bills, not just the sample.

## Precision and recall

| Target | Precision (sample) | Recall (sample) | F1 (sample) | Precision (weighted, 95% CI) | Recall (weighted, 95% CI) | F1 (weighted) |
|---|---|---|---|---|---|---|
| Relevant (direct or indirect) | 0.67 | 0.94 | 0.78 | 0.67 (0.52–0.82) | 0.94 (0.82–1.00) | 0.78 |
| Direct only | 0.85 | 0.79 | 0.81 | 0.85 (0.62–1.00) | 0.79 (0.62–1.00) | 0.81 |

## Confusion table (counts in sample)

| coded \ predicted | direct | indirect | none |
|---|---|---|---|
| direct | 11 | 3 | 0 |
| indirect | 1 | 1 | 1 |
| none | 1 | 7 | 40 |

## Impact areas (among bills coded relevant)

| Area | Coded | Predicted | Both | Precision | Recall |
|---|---|---|---|---|---|
| accessibility | 1 | 0 | 0 | n/a | 0.00 |
| benefits | 0 | 1 | 0 | 0.00 | n/a |
| child_rights | 1 | 0 | 0 | n/a | 0.00 |
| child_welfare | 1 | 1 | 0 | 0.00 | 0.00 |
| courts | 3 | 7 | 1 | 0.14 | 0.33 |
| custody | 2 | 7 | 1 | 0.14 | 0.50 |
| domestic_violence | 1 | 0 | 0 | n/a | 0.00 |
| education | 0 | 1 | 0 | 0.00 | n/a |
| financial | 0 | 1 | 0 | 0.00 | n/a |
| forced_criminality | 1 | 0 | 0 | n/a | 0.00 |
| health | 0 | 1 | 0 | 0.00 | n/a |
| housing | 0 | 3 | 0 | 0.00 | n/a |
| intimate_partner_violence | 1 | 0 | 0 | n/a | 0.00 |
| monitoring | 1 | 0 | 0 | n/a | 0.00 |
| prevention | 1 | 0 | 0 | n/a | 0.00 |
| protective orders | 1 | 0 | 0 | n/a | 0.00 |
| protective_orders | 1 | 0 | 0 | n/a | 0.00 |
| resolution | 1 | 0 | 0 | n/a | 0.00 |
| restraining orders | 1 | 0 | 0 | n/a | 0.00 |
| restraining_order | 1 | 0 | 0 | n/a | 0.00 |
| restraining_orders | 1 | 0 | 0 | n/a | 0.00 |
| safety | 1 | 0 | 0 | n/a | 0.00 |
| service | 1 | 0 | 0 | n/a | 0.00 |
| services | 1 | 1 | 0 | 0.00 | 0.00 |
| vicitm rights | 1 | 0 | 0 | n/a | 0.00 |
| victim safety | 1 | 0 | 0 | n/a | 0.00 |
| victim_rights | 7 | 0 | 0 | n/a | 0.00 |
| victims_rights | 1 | 0 | 0 | n/a | 0.00 |

## Missed: coded relevant, predicted none

| Bill | Coded | Predicted | Coded areas | Matched terms | Notes |
|---|---|---|---|---|---|
| [AB 1545](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB1545) | indirect | none |  |  | This is indirect instead of direct or none because it is not solely for DV, but also largely pertinent to DV depending on the situation. |

## False alarms: coded none, predicted relevant

| Bill | Coded | Predicted | Coded areas | Matched terms | Notes |
|---|---|---|---|---|---|
| [SB 152](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB152) | none | indirect | housing;benefits;services;financial | victim; survivor; immigra; immigration status; undocumented; removal proceeding; child custody; custody of the child; calworks; calfresh | This is none because even if it has impact it has nothing directly to do with domestic violence. |
| [AB 1918](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB1918) | none | indirect |  | victim; human trafficking; hotline | While human trafficking can be realted to domestic violence, this is still not directly about domestic violence. |
| [AB 394](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB394) | none | indirect |  | restraining order; victim; harassment; workplace | While this is about protective orders, this is not relevant because it is not related to domestic violence too. The population it affects is different |
| [AB 704](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB704) | none | indirect |  | victim; human trafficking; sentenc; probation |  |
| [AB 2384](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB2384) | none | indirect |  | victim; human trafficking; probation; diversion |  |
| [AB 2727](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB2727) | none | indirect |  | victim; sexual assault; sentenc; hospital |  |
| [SB 814](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260SB814) | none | direct |  | domestic violence; survivor; homeless |  |
| [AB 1961](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202520260AB1961) | none | indirect |  | protective order; restraining order; harassment; workplace | While this discusses restraining orders, the context is wrong. It is in the workplace not domestic. |
