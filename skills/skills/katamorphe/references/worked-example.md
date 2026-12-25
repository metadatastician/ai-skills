# Worked example: is configuration merging well behaved?

Question: "We layer defaults, then site config, then user config. Can we pre-merge any two adjacent layers and cache the result?" That is asking whether merge is associative.

## Flat key-value maps, later layer wins

Objects: one. Morphisms: partial maps from keys to values. Composition: a ⊕ b takes b's value where b defines the key, else a's. Identity: the empty map.

- PROVED: a monoid (a one-object category). Under either bracketing, each key gets the value from the last layer that defines it.
- PROVED: idempotent (a ⊕ a = a), not commutative: {x:1} ⊕ {x:2} differs from the reverse.
- PROVED: order the maps by extension (a ≤ b when every binding of a is in b). If a and b agree on shared keys, a ⊕ b is their join, hence their coproduct in that poset. If they disagree they have no upper bound, so no coproduct exists, and override is a policy that discards information, not a universal construction.

## Nested maps, deep merge, a scalar replaces a subtree

    a = {x: {p: 1}}    b = {x: 5}    c = {x: {q: 2}}
    (a ⊕ b) ⊕ c = {x: {q: 2}}
    a ⊕ (b ⊕ c) = {x: {p: 1, q: 2}}

- PROVED by counterexample: not associative.

## Answer

Flat layers: caching any adjacent pair is safe if order is kept. Deep merge with type changes: not safe. Either reject a layer that changes a key from map to scalar or back (schema check), or always fold from the left and cache only prefixes.

## Deliberately not claimed

No functor, monad or adjunction: none is needed to answer. Univalence does not apply.
