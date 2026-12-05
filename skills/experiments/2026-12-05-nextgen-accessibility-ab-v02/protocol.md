# Protocol: nextgen-accessibility-team against a best-practice expert, blind A/B, v0.2 (repeat)

Written on 2026-12-05 and sealed by owner merge of the PR that holds it, before
any case is run. Owner choices by selector: in session_0136P7ZpW7GVpAPcSKZzYx9i
(inherited unchanged from the 2026-11-21 protocol: team of a lead and four
reviewers; eight hard cases and one control; win, null and loss bands;
baseline with a self-review pass), and in the ai-skills parent session
(session_0136P7Zmgm9XsfHF9R2MoLie), roadmap item 5.3: run the repeat. One choice
is still open at drafting; see "Open until the owner answers". Nothing below changes after the first
run. Any deviation is reported in RESULTS as a deviation.

## Relation to the first run

This is a **new experiment** that repeats the 2026-11-21 design (template
9.4, 9.5). It is not a re-scoring. It differs from the first run in three
ways, all stated here and none hidden:

1. **No tools.** The first run gave the arms the Write tool (see that
   directory's `SEAL-NOTE.md`, change 3). Here every arm, extractor, judge and
   matcher agent runs with **no tools**. Each replies in plain text and
   `harness/save.mjs` writes the reply.
2. **Hardened harness and agent files.** The harness is v2 (fenced, untrusted
   data notices, quoted reviewer output, reply-only output policy). The team's
   agent files are the current ones under
   `skills/skills/nextgen-accessibility-team/agents/` (`tools: Read`, plus the
   "Stay in scope" paragraph), not the `.claude/agents/` copies of the first
   run. The hashes are pinned in `SEAL.sha256`. The lead now sees quoted,
   neutralised reviewer text, and each case file is Base64-encoded inside named UNTRUSTED FILE markers, and
   the arm must decode it before reviewing (as in the current `material.mjs`).
   A model with no tools must decode it unaided; the first run saw plain
   fenced text. This is a real validity risk (decoding errors could lower
   either arm), it hits both arms equally, and it is reported as a limit.
3. **Paths.** The harness derives its paths from its own location and takes
   the scratch folder as an argument. The first run's harness hard-coded
   `/home/user/ai-skills`.

Unchanged from the first run: the question, the cases and their briefs, the
case notes, the arms' structure, the blinding seed, the scoring, the decision
thresholds, the control margin and the limits. Both runs are reported
whatever they show. A different result from the first run is a finding about
variance or about the changes above; the two cannot be told apart by this
design, and RESULTS says so.

## Question

On material that already passes WCAG 2.2 AA well, does a team built on
Adaptation Integrity v0.1 find material problems that a strong best-practice
expert review misses, more than the reverse?

## Arms

- **Team (T).** The four reviewer agents (Fidelity, Alignment gap, Reader
  privacy, Outcomes), run independently, then the lead. Each agent file body
  is passed verbatim as its instructions, with
  `skills/skills/nextgen-accessibility-team/references/theory.md`. The lead's
  output is the team's review. Five passes per case.
- **Baseline (B).** One agent with `prompts/baseline-brief.md`, then a second
  pass on the same material with its first review, returning only new
  findings. The baseline's review is pass 1 plus pass 2. Two passes per case.
- Same model, case brief and case files for both arms; no arm sees another
  case, `case-notes.md`, this protocol or the other arm's output.
- **Tools: none, for every arm and every other agent.** The agent files'
  `tools: Read` line and their "Stay in scope" paragraph are part of the text
  the team arm receives. The prompts say outright that the run gives no tools.
  The arm text and the output rule therefore disagree slightly (the paragraph
  says "Read only the theory file"; the rule says no files). This is a known
  limit, kept because the agent files are sealed as they ship.
- Tool-less is enforced in code. Every agent is started by
  `harness/run-api.mjs`, which calls the model API directly with a request body
  that has no `tools` and no `tool_choice` field (asserted before sending,
  tested in `harness/run-api.test.mjs`) and refuses any reply holding a tool
  call. No agent is started through a tool-bearing runner. `runs/run-log.md`
  records per pass the model asked and served, request id, endpoint and request
  fields. Owner choice (relayed by the hub): an API runner script. The key
  comes from the environment only, never a file or argument. A refused or
  truncated reply is a loud failure with no retry, reported as a deviation.

## Models

The first run's records do not name any model (RESULTS.md says only: arms the
same; extractor and matcher "a smaller, cheaper model"; judges not stated).
Exact comparability is therefore not recoverable. Here the models are fixed by
tier, the same tier for both arms:

| Role | Model |
|---|---|
| Arms (reviewers, lead, baseline p1 and p2) | `claude-opus-5-5` |
| Judges (two) | `claude-opus-5-5` |
| Extractor | `claude-haiku-5-5` |
| Recall matcher (secondary) | `claude-haiku-5-5` |

Owner choice, relayed by the hub: top tier for arms and judges, smallest tier
for extractor and matcher; the same model serves both arms. Settings fixed in
`run-api.mjs`: effort `medium` (set explicitly), `max_tokens` 16000, no
thinking field (thinking is on by default and cannot be disabled on these
models), no fallback model, so a refusal is a failure, never a silent switch.
The v0.1 models are unrecorded, so comparison with v0.1 is by tier only.

The model that actually served each pass is recorded in `runs/run-log.md`.

## Cases

Identical files to the first run: `cases/c1` to `cases/c8` hard, `cases/c9`
control, each with a `BRIEF.md`, plus `cases/axe-report.json`. Same author,
same bias (below). `case-notes.md` is copied unchanged; it is a secondary,
descriptive measure and never enters the decision.

## Unit of finding

One item is one finding as the extractor lists it, with method vocabulary
removed and the arm's own split kept. Item counts per arm are reported. A
merged item can pair with only one item on the other list (granularity
confound, stated in advance).

## Blinding

As in the first run: extractor (`prompts/extractor.md`); seeded coin per case
(mulberry32, seed 20261121, file `runs/blinding.json`, copied unchanged, so
the X/Y assignment is the same as in the first run); two judges
(`prompts/judge.md`), judge 2 seeing X and Y swapped; judges see no arm names,
prompts or case notes.

## Scoring

For each judge and case, for each arm:

- `net = sum(severity of valid unique items) - count(invalid unique items)`
- Shared items score nothing.

The case score per arm is the mean of the two judges' nets. An arm wins a case
if its score is strictly higher; equal is a tie. Computed by `score.mjs`.

## Decision thresholds (fixed)

Let `T` and `B` be the arms' total case scores over the eight hard cases, and
`wT`, `wB` their case wins.

- **Positive**: `T >= 1.25 * B` and `wT >= 5`. If `B <= 0`, the first
  condition holds when `T > 0`.
- **Negative**: `B >= 1.25 * T` and `wB >= 5`. If `T <= 0`, the first
  condition holds when `B > 0`.
- **Null**: anything else.
- **Control (c9)**: the team's invalid unique items, averaged over the judges,
  may exceed the baseline's by at most 1. If they exceed it by more, a
  positive result is reported as null, with padding flagged.

## Also reported, not deciding

Per-case scores, judge agreement, share of unique valid items per arm,
severity-3 items per arm, planted-item recall from `case-notes.md`, token use
per pass (written to `runs/tokens.txt` as each pass finishes; unrecorded
passes reported as unrecorded), and a side-by-side with the 2026-11-21 run.

## Ceiling

If both arms find nearly every planted problem again (as in the first run,
53 and 51 of 55), the cases did not separate the arms on recall. That is
reported as a limit, not as a win for either arm.

## Repeat run

This is itself the repeat. No further run follows from its result. A null or
negative result is reported as found and is never re-run, re-scored or
re-extracted.

## Limits stated in advance

- One run per arm per case. Together with the first run there are two, under
  different harnesses, so variance and effect of the changes are confounded.
- All agents are the same family of AI model, including the judges. The
  judgement is a simulated stand-in, not disabled readers. No result here is a
  finding about disabled readers.
- The case author also wrote the team brief from the theory. The case notes
  include conventional problems as well.
- The team spends five agent passes per case and the baseline two.
- No-tool starts cannot be enforced by code (see Arms).
- The lead sees quoted reviewer text in this run, unlike the first run.
- The first run's models are unrecorded.
- Base64-encoded case files must be decoded unaided by no-tool agents.

## Open until the owner answers

- Whether to keep Base64 encoding of case files (as in the current harness,
  sealed here) or revert to plain fenced text. Unanswered at drafting; the
  default is to keep it, reported as a limit. Changing it changes
  `harness/material.mjs` and its hash before the seal.

Decided by the owner (via the hub): API runner script for no tools; models as
in the table; the recall matcher runs.
