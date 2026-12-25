# Lean 4 playbook

## Check

```sh
lake build                     # default targets only; succeeds despite sorry warnings
lake env lean Path/File.lean   # elaborate one file and show all its messages
```

A file that no default target imports is not checked by `lake build`. Read the warnings, or use `lake build --wfail` to fail on any warning.

## Axiom audit

```lean
#print axioms MyNamespace.main_theorem
```

Acceptable by default: `propext`, `Classical.choice`, `Quot.sound`. Flag everything else: `sorryAx` (a hole, possibly in a dependency), `Lean.ofReduceBool`, `Lean.trustCompiler` or names containing `_native` (compiled code is trusted, e.g. `native_decide`), and any user `axiom`.

`#print axioms` cannot detect every subversion. Search untrusted sources for `debug.skipKernelTC` and for custom elaborators or macros that could change what a statement means, and re-read the statement with its definitions.

## Independent re-check

`lake env leanchecker` replays compiled `.olean` files through the kernel (shipped with toolchains from v4.28.0; its command line is still changing, and current development source accepts only `--from-export FILE`, so check what your toolchain takes). For adversarial or high-stakes work the Lean reference manual recommends Comparator; see its page on validating a Lean proof.

## Working

- Search: `exact?`, `apply?`, `rw?`, `#check`. Replace a search tactic with the term it suggests.
- Counterexamples: `decide`, `#eval`, `plausible` (where the dependency is present).
- Skeleton first: state lemmas with `sorry`, check the skeleton elaborates, then close one hole at a time.
- `set_option autoImplicit false` stops a typo silently becoming a new variable.
- Natural-number subtraction and division truncate; `x / 0 = 0` in mathlib. Check that the statement still means the intended thing.
