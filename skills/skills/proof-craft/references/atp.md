# First-order ATP playbook (Vampire, E)

## TPTP input

```tptp
fof(mortal_rule, axiom, ![X]: (human(X) => mortal(X))).
fof(socrates, axiom, human(socrates)).
fof(goal, conjecture, mortal(socrates)).
```

Variables are upper case; constants and predicates lower case.

## Run

```sh
vampire -t 60s -p tptp problem.p
eprover --auto --proof-object --cpu-limit=60 problem.p
```

## SZS statuses

| Status | Meaning |
|---|---|
| `Theorem` | the conjecture follows from the axioms |
| `Unsatisfiable` | the clause set is refuted |
| `CounterSatisfiable` | some model of the axioms falsifies the conjecture: it does not follow |
| `Satisfiable` | the input has a model |
| `ContradictoryAxioms` | the axioms alone are unsatisfiable: any result is vacuous |
| `Timeout`, `GaveUp` | no information |

A prover may report `Theorem` without noticing that the axioms are contradictory. Test them: run the axioms without the conjecture and confirm no refutation is found (a timeout does not prove consistency).

The proof output (TSTP) can be re-checked by an independent verifier such as GDV; until that has been done the grade is not CERTIFIED.
