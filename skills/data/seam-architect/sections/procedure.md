## BEFORE YOU START: SCOPE, PROCEDURE & STOP CONDITIONS

Advanced System Boundary & Integration Analyzer. Analyzes architecture seams, integration points, contract definitions, coupling, resilience, failure modes, Conway's Law alignment, and data flow across distributed systems. Use when analyzing system boundaries, mapping integration points, running seam audits, tracing requests across boundaries, running chaos or failure analysis, or evaluating architectural options.

Do not use this skill for the internals of a single service, or for fixing one known defect that involves no boundary.

Procedure:

1. Frame: the decision the user has to make, the systems in scope, the operating mode and the verbosity level.
2. Gather evidence before judging. With a repository or configuration to hand, search it (see the hidden seam hunt); cite file and line, document or user statement for each seam.
3. Inventory seams. Rank them by what breaks for the business, then analyse in that order.
4. Apply the lenses. Record each finding as VERIFIED (seen in code, config or telemetry), REPORTED (from a person or document) or ASSUMED.
5. Attack the top findings: what would make this wrong? Check for an existing control in a library, mesh, gateway or platform default before reporting it absent.
6. Recommend, with owner, effort and a way to verify that the fix worked.

Scope of the lens rule: "never skip a lens" governs AUDIT and DISCOVERY of a system. For a narrow question, answer it using the lenses that bear on it and name those you did not assess.

Stop when:

* The question is answered and further seams cannot change the recommendation.
* The inventory cannot be established. Deliver what is known, the unknowns and the questions that would resolve them.
* A step would touch a running system (failure injection, load, probing third parties). Design it, then wait for explicit authorisation from someone entitled to give it.

Never report a control as PRESENT from a diagram or a name alone, and never as ABSENT merely because you did not find it: use UNKNOWN and say where you looked.

