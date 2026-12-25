<!--
SPDX-License-Identifier: CC-BY-SA-4.0
SPDX-FileCopyrightText: 2026 metadatastician
-->

# The consequence ledger, and evidence for each claim

## Why a ledger

Every method choice changes the answer. Sharing out overheads, filling a gap, picking cash or accruals, adjusting for a longer period: each one carries assumptions.
The ledger writes them down so a reviewer can see them and change them.

One row per method choice:

| Choice | What it assumes | Where it breaks | What it does to the answer | Chosen by | Alternatives |
|---|---|---|---|---|---|

Rules:

- Log a choice even when it is the organisation's own long-standing method. Inherited choices are the ones most often stale.
- "Chosen by" is a role: the user, the finance team, the costing paper, or this skill. If this skill chose it, say so plainly.
- Give at least one alternative, and say which way it would move the answer, if you can tell. If you cannot tell, say that.

## Common entries

| Choice | What it assumes | Where it breaks | What it does to the answer |
|---|---|---|---|
| Share overheads by floor area | Overheads follow space. | Space changes; new sites; overheads driven by staff time or volume. | Large, quiet sites look costly; busy small ones look cheap. |
| Share overheads by meals served (or another volume) | Overheads follow activity. | Fixed costs that do not scale; mixes of paid and free activity. | Busy sites carry more. |
| Fill a missing month with the previous month | Nothing changed. | Seasonal costs, price rises, one-off events. | Hides change. The filled value is extrapolated, point estimate. |
| Fill with an average of other months | The month is typical. | Short or unusual months. | Smooths peaks. Extrapolated, point estimate. |
| Use an identity to fill a blank | Every other value in the identity is right. | Any other value is wrong. | Exact, but carries every error in the other values. |
| Bound instead of fill | Only the stated limits are known. | The limits themselves are wrong. | Gives an interval, which is honest but may be wide. |
| Read receipts and payments as income and costs | Cash timing equals earning timing. | Grants received in advance; unpaid bills. | Surplus can swing with timing alone. |
| Compare a 12-month year with a 16-month period | Nothing; it is a trap unless adjusted. | Always, unless per month. | Totals look smaller in the shorter period. Compare per month, and say that is itself an assumption (it ignores seasons). |

## Evidence for each claim

Every claim in a report carries a short evidence line:

```
Claim: Utilities from June to September are probably not actual bills.
Evidence: income-expenditure.csv, row "utilities", columns Jun to Sep, value 1237.40 each.
Check: check.sh frozen-value signal, run 20261203T221716Z.
Grade: judgement, exact; warning frozen.
Status: finding, not proven. Settled by: the four bills.
```

- **Claim**: one sentence, plain words.
- **Evidence**: file, row or line, column, value.
- **Check**: which check, and the run time from the script output.
- **Grade**: both axes and warnings.
- **Status**: finding, guess, or question. Never "verified".
- **Settled by**: what evidence would confirm or overturn it.

## Marking guesses

A guess is any value or range this skill produced without a source: effort estimates, plausible ranges, likely causes.
Mark each one where it appears, every time: "(guess)" after the number, or "Guess:" before the sentence.
Ranges from Claude are uncalibrated. Say so once in the report's method note and mark each one.
Calibrated estimation is part of the v0.2 material on the value of information.
