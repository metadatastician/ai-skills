<!--
SPDX-License-Identifier: CC-BY-SA-4.0
SPDX-FileCopyrightText: 2026 metadatastician
-->

# Step 7: the report

Write two files to the work folder (never the source folder):

- `report.md`: the plain text version, complete on its own.
- `report.html`: built from `assets/report-template.html`, with the same content.

The two must say the same things. The HTML adds a picture of the driver tree; the text outline beside it carries the same information.

## Order of sections

1. **Banner**: "Draft for review. Not financial advice." Then one line: "Prepared with the substance skill v0.1.0 for review by a qualified person before it goes to a board. It is not an audit."
2. **The question**: Goal, Question, Metric, in the user's words where possible.
3. **Short answer**: what the figures can say about the question now, and how firmly. If they cannot answer it, say so first.
4. **Predictions and what the figures show**: each prediction beside the result.
5. **Driver tree**: SVG picture plus a text outline. Mark each leaf in the documents, derivable or missing, with words, not only colour.
6. **Grain**: what the question needs, what the documents have, what is lost.
7. **Data list**: the table from step 4. Effort is marked as a guess.
8. **Checks**: what was run, on which files (with sha256 from the manifest), and the results. Identity failures: detected, and located or not, with the reason.
9. **Grades**: the table with both axes and warnings.
10. **Gaps**: identified, bounded, not identified.
11. **Questions to ask**: from `references/questions.md`, each tied to a finding.
12. **Lens views**: each headed "Simulated perspective: <lens>". Steelman first.
13. **Method ledger**: from `references/ledger.md`.
14. **What this report does not show**: in plain words. Always include: no figure here is proven true; a holding identity shows agreement, not truth; ranges and effort figures from Claude are uncalibrated guesses.
15. **Coming in v0.2**: one line: sensitivity, value of information, filling and projection, and a board view are not in this version.

With depth `frame`, write sections 1 to 7, 11 and 14.

## Writing rules

- Plain English. Short sentences. Active voice.
- Numbers with units and periods: "1,237.40 pounds a month, June to September".
- Never "verified", "confirmed" or "correct" about a figure. Say "agrees with", "matches", "reconciles to", and name the source.
- Every guess marked.
- Name roles, not people, unless the user named them.
- Tone changes wording only. The findings and grades are the same in every tone.

## Accessibility rules for the HTML

- Inline SVG only. No external images, scripts or fonts.
- Every SVG has a `<title>` and a `<desc>`, and a text version follows it in the page.
- Colour is never the only signal. Status uses a word and a line style as well (for example "missing" with a dashed outline).
- Works in light and dark themes (the template uses CSS variables and `prefers-color-scheme`).
- Tables have header cells with `scope`. Headings are in order.
- Text contrast meets WCAG AA in both themes. Check any colour you add.

## Filling the template

`assets/report-template.html` has placeholders in double square brackets, such as `[[QUESTION]]`. (Double braces are the repository mint's own token syntax, so the template does not use them.)
Replace each with escaped HTML. Remove any section that does not apply, and say in the text that it was left out and why.
The driver tree SVG in the template is an example layout for up to about eight leaves. Redraw the boxes for the real tree; keep the title, description and the text outline in step.
