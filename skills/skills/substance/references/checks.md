<!--
SPDX-License-Identifier: CC-BY-SA-4.0
SPDX-FileCopyrightText: 2026 metadatastician
-->

# Step 5: checking inputs

This step finds where the figures disagree, what kind of number each one is, and how far each can be trusted.
It never shows that a figure is true. It shows what the figure agrees with.

## 5.1 Run the script first

```bash
bash scripts/check.sh --identities identities.txt <inputs>
```

It copies the inputs to `<source folder>-work/inputs/` (read-only copies), records sha256, size and date in a manifest, and prints:

- per column: rows, blanks, numeric or text, mixed signs, share of round numbers, header words that hint at a type, and columns with no type words;
- per identity: holds or FAILS, the difference (total minus parts) and the tolerance; when one value is blank, the value the identity implies;
- frozen-value signals: the same non-round number in one row across 3 or more period columns;
- duplicate rows;
- for .xlsx: formula cells against typed numbers per sheet, and rows where typed numbers sit beside formulas.

Read every line. Copy the relevant lines into the report as evidence.

## 5.2 Semantic types

For every column you will use, fill in this card. "Not stated" is a valid entry; it becomes a question.

| Property | Ask | Clues |
|---|---|---|
| Gross or net | Before or after deductions, discounts, refunds? | Header words; compare with an outside total. |
| VAT | Included or excluded? | Bank takings include VAT; management accounts usually exclude it. Check the ratio. |
| Cash or accruals | When the money moved, or when it was earned or owed? | "Receipts and payments" means cash. "Income and expenditure" means accruals. |
| Period | Which months? Same length as the comparison? | A 16-month comparative period is not comparable with 12 months without adjustment. |
| Unit | Pounds, thousands of pounds, meals, hours? | A column of small numbers among pounds may be in thousands. |
| Sign | Are costs positive or negative? Credits in brackets? | Mixed signs in a cost column need a reason. |

Ratio checks are done by hand, not by the script. Example from the synthetic set:
meal sales (net) times 1.2 should equal card and cash takings (which include VAT at 20 percent).
It does in five months. In August, meal sales equal the takings exactly, which suggests August was entered gross.
That is a finding about a semantic type, and identities that only add up columns cannot see it.

## 5.3 Identities

An identity is a rule that must hold if the figures are consistent: a total equals its parts; closing equals opening plus movement; assets less liabilities equal funds.

Write them in a plain text file, one per line:

```
total_income grants donations meal_sales catering_contracts
surplus total_income -total_costs
closing opening movement ~1
```

- The first label is the total. The rest are its parts.
- A leading minus subtracts.
- `~N` sets the tolerance. Use `~1` or more for figures rounded to the nearest pound: rounding each part can move the total by up to half a pound per part.
- Labels are matched to first-column row labels (the script then checks each column) or to column headers (the script then checks each row).

What a result means:

| Result | Means | Does not mean |
|---|---|---|
| holds | These values agree with each other within the tolerance. | That any of them is right. |
| FAILS | At least one value in this identity is wrong, or the identity does not apply. | Which value is wrong. |
| one blank, implies X | If every other value is right, the blank must be X. | That X is right if another value is wrong. |
| two or more blanks | This identity alone cannot fill them. | That they cannot be bounded another way. |

### A balanced identity is not a proof

Double entry balances by construction. A misposting from one cost line to another leaves every total right.
Two errors can cancel. So a holding identity never raises a value to "witnessed". Only an independent source does: a bank statement, a lease, a supplier statement, a payroll report.

### Detect or locate?

Detecting an error needs one failing identity.
Locating it needs enough independent identities that only one value could explain all the failures.
This is the idea behind error localisation in survey editing (Fellegi and Holt: change the fewest fields that make all the edits pass) and behind data reconciliation in process engineering (Kuehn and Davidson: adjust measurements to satisfy balances).
Both work only when the constraints are rich enough. Management accounts usually are not.

Two real patterns:

- **Locatable.** In one published charity's accounts, transcribed by OCR, three identities failed by the same 3 pounds: the row total, the column total and the net result. One cell sat in all three, and the identities through its neighbouring cells all held. That points to one cell. Checking the page image showed one digit misread by the OCR. Lesson: check the source page before calling an error in the accounts.
- **Not locatable.** In the synthetic set, July rent is 4,200 against a lease of 3,000, and July food is unusually low. Every total holds. The identities cannot say where the 1,200 belongs. The report says: "an error is likely; we cannot tell from these figures where it belongs; the food invoices for July would settle it." It does not say "1,200 of food was posted to rent".

When you cannot locate, list the candidates and what evidence would separate them.

## 5.4 Gaps: identified, bounded, not identified

After Manski's partial identification, sort every missing value:

| Kind | Test | Example (synthetic set) | Form |
|---|---|---|---|
| identified | One exact value follows from identities and the other values. | June donations: total income 14,730 minus the other parts gives 2,075. | exact |
| bounded | Only an interval follows. Say what sets each end. | September site B meals: at least the 410 paid meals; at most 20 sessions times 60 per session, 1,200. | interval |
| not identified | Only an estimate is possible. | Staff cost per site: no split exists. | point estimate, with the model declared in the ledger |

An identified value is only as good as the values it came from. June donations inherit the source grade of the June total.

## 5.5 Grading

Grade each value you use on both axes. Do not combine them into one score.

**Axis 1, source** (strongest first): witnessed, asserted, judgement, extrapolated.
**Axis 2, form** (strongest first): exact, interval, point estimate.

Procedure for each value:

1. Start the source grade from where the value came from:
   - reconciled to an independent source: witnessed;
   - read from the document as labelled: asserted;
   - someone's assessment (an apportionment key, a provision): judgement;
   - projected or filled in from other periods: extrapolated.
2. Set the form: exact, interval or point estimate.
3. Apply warnings. Each pushes the source grade down one step (witnessed to asserted, asserted to judgement, judgement to extrapolated). Extrapolated is the floor; note extra warnings beside it.
4. For a derived value, take the weakest source grade among its inputs, and separately the weakest form among its inputs.

Examples from the synthetic set:

| Value | Source | Form | Warnings | Why |
|---|---|---|---|---|
| Rent, April | witnessed | exact | | Matches the lease schedule, 3,000. |
| Rent, July | judgement | exact | unreconciled | 4,200 does not match the lease. Asserted, down one step. |
| Utilities, June to Sept | judgement | exact | frozen | Same non-round figure four months running. |
| Overhead share, site A | extrapolated | exact | stale (2019 floor-area survey, about 7 years old) | A judgement, down one step. |
| June donations | asserted | exact | | Identified from the June total, itself asserted. |
| Sept site B meals | asserted | interval | | Bounded 410 to 1,200 from paid meals and capacity. |
| Cost per meal, site A | extrapolated | exact | inherits stale | Weakest input is the overhead share. |

### Warnings

- **frozen**: the same non-round number repeated across 3 or more periods, or a typed number in a row of formulas. The script flags both. Round numbers (rent of 3,000, a grant of 5,000) repeat naturally and are not flagged.
- **stale**: an inherited judgement. Always give its age and origin: "floor-area survey, March 2019, from the 2019 budget paper". A stale key that omits a site that opened later is also incomplete; say both.
- **unreconciled**: a value that should agree with another source and has not been compared, or does not agree.

## 5.6 What to put in the report from this step

- The semantic type card for each column used.
- The identity results, quoted from the script, with the file name and run time.
- The gap table.
- The grade table with both axes and warnings.
- For each failure: detected, and located or not, with the reason.
