# Coq / Rocq playbook

## Check

Compile every file (`rocq compile`, `coqc` on older releases, or the project's `dune build` / `make`). A proof ends in `Qed` or `Defined`; `Admitted` adds an axiom, `Abort` adds nothing.

## Audit

```coq
Print Assumptions main_theorem.
```

`Closed under the global context` is the clean result. Otherwise it lists axioms, parameters and section variables, and also reports definitions "assumed to be positive" or "assumed to be guarded", or relying on an unsafe universe hierarchy. Those come from `Unset Positivity Checking`, `Unset Guard Checking` and `Unset Universe Checking`.

Commonly accepted axioms (classical logic, functional extensionality) still belong in the ledger.

The separate checker (`rocqchk`, `coqchk` on older releases) re-checks compiled `.vo` files.

## Working

- Counterexamples: `Compute`, small `Example`s; QuickChick if installed.
- ssreflect and Ltac2 are style choices; match the project you are in.
- `vm_compute` and `native_compute` enlarge the trusted base; say when a proof depends on them.
