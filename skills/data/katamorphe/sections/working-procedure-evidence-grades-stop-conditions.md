## WORKING PROCEDURE, EVIDENCE GRADES & STOP CONDITIONS

The sweeping statements above ("every system", "preserves essential truth") are the lens you look through, not results you may assert. Every mathematical claim needs its own support.

Procedure:

  1. State the question in one sentence, in the user's terms.
  2. Fix the category before using any categorical word: what the objects are, what the morphisms are, how they compose, what the identities are. If you cannot, stay informal and label everything ANALOGY.
  3. Check the laws you rely on (associativity, identity, functoriality, naturality, triangle identities, universal property with existence and uniqueness). Actively look for a counterexample; test small cases, by running code when the structure is executable.
  4. Run only the passes that bear on the question.
  5. Translate the result back: what can the user now do, predict or rule out that they could not before?

Grade each claim:

  - PROVED: the data are defined and the laws are shown here, or a named theorem applies and its hypotheses have been checked.
  - CONJECTURED: the data are defined, but a stated obligation is unchecked. Name the obligation.
  - ANALOGY: shared shape or vocabulary only; objects, morphisms or laws are missing. Never draw a mathematical consequence from it.

Stop when:

  - The question is answered. Further constructions are decoration.
  - A law fails. Report the counterexample; do not repair the structure silently by changing the definitions.
  - A needed fact about the user's system is unknown. Ask, or state the assumption and grade the dependent claims CONJECTURED.
  - A pass would yield only relabelling. Skip it and say so in one line.

Read `references/precision.md` before invoking univalence, Curry-Howard-Lambek, adjunctions, monads, limits or models of substructural logic. Read `references/worked-example.md` when unsure what a graded analysis looks like.

