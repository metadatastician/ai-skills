# SMT playbook (Z3, cvc5)

## Proof by refutation

To support "H1 and H2 imply G", ask whether H1, H2 and not-G can hold together.

```smt2
(set-option :produce-models true)
(set-logic QF_LIA)
(declare-const x Int)
(declare-const y Int)
(assert (> x 0))
(assert (> y 0))
(check-sat)                ; expect sat: the hypotheses are not vacuous
(assert (not (> (+ x y) 1)))
(check-sat)                ; unsat supports the claim
```

cvc5 needs `--incremental` for a script with more than one `check-sat`.

- `sat` on the negation: read `(get-model)` and substitute the values into the **original** claim. If they do not refute it, the encoding is wrong.
- `unknown` or timeout: no information.
- After `unsat`, do not call `get-model`.

## Encoding traps

`Int` is not a machine integer (use bit-vectors for overflow); `Real` is not floating point; division by zero is total in SMT-LIB (an unspecified value), so add the side condition; quantifiers often give `unknown`; a fact about an uninterpreted function holds only of what you asserted, not of the real function.

## Cores and certificates

- Unsat core: set `:produce-unsat-cores true`, name assertions with `(! F :named h1)`, then `(get-unsat-core)`. A core without the negated goal means the hypotheses contradict each other.
- Proofs: set `:produce-proofs true` before any declaration or assertion, then `(get-proof)`. A printed proof is not a checked proof. cvc5 can emit Alethe (`--dump-proofs --proof-format-mode=alethe`, checkable with Carcara) or CPC (`--proof-format-mode=cpc`, checkable with Ethos). Support varies by theory and version; a checker result of incomplete or holey is not CERTIFIED.
- Record solver name, version, logic and options in the ledger.
