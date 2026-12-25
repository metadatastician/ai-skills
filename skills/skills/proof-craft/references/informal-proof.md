# Informal proof playbook (human register)

Grade ceiling: AUDITED.

## Adversarial reading, in order

1. Restate the theorem with every quantifier explicit. Compare with the closing line of the proof.
2. Test small and degenerate instances against the **statement**, then against each intermediate claim. A false intermediate claim locates the error fastest.
3. Mark where each hypothesis is used. An unused hypothesis means either a stronger theorem or a broken proof.
4. For each "clearly", "similarly", "WLOG": write the omitted step. If it takes more than one line, it is a gap.

If you have a way to run code, search small cases numerically. A passing search is evidence only, never a grade.

## Gap taxonomy, by example

| Tag | What it looks like | Test |
|---|---|---|
| G1 skipped case | "Divide both sides by x" with x = 0 possible | evaluate the boundary |
| G2 unproven lemma | "Since f attains its maximum" on a non-compact set | state the lemma with hypotheses |
| G3 quantifier switch | "for each eps there is N(x, eps)" later used as one N for all x | write the dependencies of every witness |
| G4 limit exchange | sum and integral swapped | name the theorem (e.g. dominated convergence) and check it |
| G5 false analogy | "the case b > a is similar" where the argument used a >= b | run the argument with the swap |
| G6 construction | recursive construction with no decreasing measure | give the measure |
| G7 estimate | "the error term is negligible" | bound it, stating what the constants depend on |
| G8 asserted symmetry | "WLOG a <= b <= c" for a cyclic, not symmetric, expression | apply the permutation to the statement |

## Writing it up

State theorem, then strategy, then lemmas, then assembly. One logical move per paragraph. Name the induction variable and the hypothesis being used. End by restating exactly what was proved.

## Audit report shape

```
CLAIM: <statement as written>
VERDICT: ARGUED | AUDITED | REFUTED
GAPS: [G3] step 2, line "...": <what is missing> -> <suggested repair>
ASSUMPTIONS used but unstated: ...
STATED but unused: ...
BOUNDARY CASES checked: ...
```
