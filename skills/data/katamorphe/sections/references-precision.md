# Precise statements

Short forms used in the skill, and what may actually be claimed.

| Short form | Precise statement | Common misuse |
|---|---|---|
| "Isomorphism is identity" | Univalence: for types A, B in a univalent universe, the canonical map from (A = B) to (A ≃ B) is an equivalence. It concerns equivalence of types, inside that type theory. | Saying two isomorphic systems, objects or ideas "are the same". It does not follow. |
| "Proofs = programs = morphisms" | Curry-Howard-Lambek: simply typed lambda calculus with products and unit corresponds to intuitionistic conjunction/implication and to cartesian closed categories. Other logics need other structure. | Applying it to programs with non-termination, effects or partiality without saying how these are modelled. |
| Linear logic in monoidal categories | Intuitionistic multiplicative: symmetric monoidal closed. Classical multiplicative: *-autonomous. The exponential ! needs a suitable comonad. Affine adds discarding; relevant (strict) adds copying. | "Symmetric monoidal" alone as a model of all substructural logic. |
| Adjunction F ⊣ G | A bijection Hom(FA, B) ≅ Hom(A, GB), natural in A and B. | Calling any pair of opposite or round-trip operations adjoint. |
| Galois connection | The case between preorders: f(a) ≤ b exactly when a ≤ g(b). Often what a software "adjunction" really is. | Not stating the two orders. |
| Monad | Endofunctor with unit and multiplication satisfying associativity and both unit laws. | Anything with a wrapper type or a "then" method. JavaScript promises flatten nested promises, so they are not a lawful monad as typed. |
| Limit / colimit | An object with a cone or cocone through which every other factors uniquely. | "Intersection" or "gluing" with no uniqueness check. |
| Yoneda | Natural transformations Hom(A, -) → F correspond to elements of FA; hence the embedding is full and faithful. | Using it as evidence for a metaphysics of relations. That reading is interpretive. |
| Internal logic of a topos | Intuitionistic higher-order logic; excluded middle and choice may fail. | Assuming classical reasoning inside an arbitrary topos. |

A claim about the real world (an organisation, a mind, a physical system) is never PROVED by category theory alone. The theorem holds of the model; whether the model fits is an empirical or interpretive question, to be stated separately.
