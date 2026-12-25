<!--
SPDX-License-Identifier: CC-BY-SA-4.0
SPDX-FileCopyrightText: 2026 metadatastician
-->

# The chain: frame, driver tree, grain, data list

Steps 1 to 4 of the skill. Each step feeds the next, like links in a chain.
If a link is weak, say so; do not skip it.

The running example is the synthetic set in `evals/synthetic/`: a made-up community kitchen with three sites (A, B and C) and six months of figures.

## Step 1. Frame

### The opening question

"What will you decide, and what would change your mind?"

People often arrive with a figure ("why is the surplus down?") rather than a decision.
Ask gently what the figure is for. The decision sets what counts as enough.

### Goal, Question, Metric

Basili, Caldiera and Rombach called this the Goal Question Metric approach.
Use it in plain words:

| Part | Ask | Kitchen example |
|---|---|---|
| Goal | What will be decided, by whom, by when? | The trustees decide in January whether to keep site C open. |
| Question | What must they know to decide? | Does site C cost more per meal than the other sites, once overheads are shared fairly? |
| Metric | Which number answers it? Unit? Period? | Full cost per meal served, in pounds, per site, April to September. |

Check the metric against the question:

- Does it answer the question, or only a nearby one? ("Surplus" does not answer "cost per meal".)
- Is the unit clear? (Per meal served, or per meal sold?)
- Is the period clear and the same for every part?

### Prediction questions

Ask 2 or 3 before showing any results. They check that you and the user mean the same thing, and they make surprises visible.

- "Which site do you expect to cost most per meal?"
- "Roughly what share of the kitchen's costs do you think are overheads?"
- "If site C closed, which costs do you expect would go away, and which would stay?"

Write the answers down as the user's predictions. In the report, put each next to what the figures show.
A gap between the two is a finding, never a failure.

## Step 2. Driver tree

Break the metric into parts until each part is something a document could hold.

```
Full cost per meal, site C
  = site C cost / site C meals served
  site C cost
    food for site C            derivable? only if food is recorded by site
    staff for site C           missing (staff costs are one line for all sites)
    premises for site C        missing
    share of overheads         derivable from the costing paper, but site C has no share (stale)
  site C meals served          in the documents: meals-by-site.csv, total_meals
```

Mark each leaf:

- **in the documents**: give file and location;
- **derivable**: give the working;
- **missing**: say so plainly.

Keep the tree small. Five to twelve leaves is usually enough for one question.
If the tree grows past twenty leaves, the question is probably two questions.

## Step 3. Grain

The grain is the smallest unit where the drivers can be measured.
The word comes from Ralph Kimball's dimensional modelling: declare the grain first, then the measures.

Ask three things:

1. **What grain does the question need?** Cost per meal at site C needs at least site and month.
2. **What grain do the documents have?** The management accounts are month by organisation, with no site.
3. **What is lost in between?** Anything recorded only for the whole organisation must be shared out to sites. Sharing out is a method choice, so it goes in the ledger (`references/ledger.md`).

Finer grains, from coarse to fine, for a kitchen: year, month, site-month, session, meal.
For a distributor, the finest is often the invoice line.
The related practitioner approach credited in `SKILL.md` works at that grain. This skill does not reproduce it.

Activity-based costing (Kaplan and Cooper) also traces costs to activities and then to products or services. The grain idea is compatible with it: an activity driver is measured at some grain.

## Step 4. Data list

One row per driver. Be concrete enough that someone could go and get it.

| Driver | Held? Where | If missing: who holds it | Export or report | Period | Rough effort (guess) |
|---|---|---|---|---|---|
| Meals served, site C | Held: meals-by-site.csv | | | Apr to Sep | none |
| Staff cost by site | Missing | Payroll provider or office manager | Payroll report by cost centre, or rotas | Apr to Sep | an hour or two (guess) |
| Premises cost by site | Missing | Finance, lease files | Lease schedule per site | current leases | under an hour (guess) |
| Overhead share for site C | Missing (paper predates site C) | Whoever owns the costing paper | New floor-area or usage figures | current | half a day (guess) |

Rules for this table:

- "Rough effort" is always a guess. Say so in the heading or the cell.
- Name a role, not a person, unless the user names one.
- If nobody holds the data, say so. That is useful: it may need collecting from now on.
- Note any personal data in an export (salaries by name, client lists). Suggest an aggregated export instead.

With depth `frame`, the report stops here and lists these rows as next steps.
