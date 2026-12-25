# Isabelle/HOL playbook

## Isar skeleton

```isabelle
lemma double: "sum_list (map (\<lambda>x. 2 * x) xs) = 2 * sum_list (xs :: nat list)"
proof (induction xs)
  case Nil
  show ?case by simp
next
  case (Cons a xs)
  then show ?case by simp
qed
```

## Before proving

`quickcheck` and `nitpick` search for counterexamples. Finding none is not a proof.

## Automation

`sledgehammer` proposes a method call. Paste it and let Isabelle run it; only that run counts.

## Audit

- `thm_oracles double` lists the oracles used across all transitive dependencies; a `sorry` appears here.
- `sorry` is accepted only interactively or with `quick_and_dirty`. Confirm with a batch build that leaves it off: `isabelle build -D .`
- `oops` discards the goal: no theorem exists afterwards.
- Search for `axiomatization`, `oracle` and `quick_and_dirty` (including in `ROOT`).
- A theory not covered by a session in `ROOT` is not checked by the build.

For Archive of Formal Proofs entries, record the Isabelle and AFP release used.
