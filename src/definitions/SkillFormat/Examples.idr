-- SPDX-License-Identifier: MPL-2.0
-- Copyright (c) Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
||| Worked examples for the skill format specification (roadmap item 3.1).
|||
||| `seamArchitect` is a copy of data/seam-architect/manifest.json at
||| 8de8030, generated from that file, not the file itself: nothing here
||| reads the repository's data. The proofs below are checked by
||| evaluation: they show the rules accept this manifest and reject small,
||| targeted breakages of it, so the rules are not vacuous.
|||
||| Roadmap item 3.2: every example here is also a case of the golden set
||| (skills/tools/test/golden/), which check.mjs is tested on. The section
||| "Agreement with the golden set" at the end proves each example equal to
||| its generated golden case, so the two cannot drift apart.
module SkillFormat.Examples

import Data.So

import SkillFormat.Frontmatter
import SkillFormat.Family
import SkillFormat.Golden
import SkillFormat.Manifest
import SkillFormat.Text

%default total

public export
seamSections : List Section
seamSections =
  [ MkSection "section-0" "SECTION 0: SKILL METADATA & ACTIVATION" "modes" (parsePlace "core") Nothing Nothing "section-0.md"
  , MkSection "section-1" "SECTION 1: CORE MANDATE" "mandate" (parsePlace "core") Nothing Nothing "section-1.md"
  , MkSection "section-2" "SECTION 2: MULTI-PERSPECTIVE ANALYTICAL FRAMEWORKS" "lenses-intro" (parsePlace "core") Nothing Nothing "section-2.md"
  , MkSection "lens-a" "LENS A: THE WIRE (Technical Integration)" "lens" (parsePlace "references/lens-a-the-wire.md") Nothing (Just "Question: How do these systems physically communicate?") "lens-a.md"
  , MkSection "lens-b" "LENS B: CONWAY'S LAW (Organizational Alignment)" "lens" (parsePlace "references/lens-b-conways-law.md") Nothing (Just "Question: Do the team boundaries match the system boundaries?") "lens-b.md"
  , MkSection "lens-c" "LENS C: THE RUN (Operational Readiness)" "lens" (parsePlace "references/lens-c-the-run.md") Nothing (Just "Question: When this seam fails at 3 AM on a Saturday, what happens?") "lens-c.md"
  , MkSection "lens-d" "LENS D: THE GATE (Security Boundaries)" "lens" (parsePlace "references/lens-d-the-gate.md") Nothing (Just "Question: What trust assumptions change at this seam, and are they defended?") "lens-d.md"
  , MkSection "lens-e" "LENS E: THE BREAK (Chaos & Failure Analysis)" "lens" (parsePlace "references/lens-e-the-break.md") Nothing (Just "Question: What is the worst thing that can happen at this seam, and are we ready?") "lens-e.md"
  , MkSection "lens-f" "LENS F: THE FLOW (Data Consistency & Integrity)" "lens" (parsePlace "references/lens-f-the-flow.md") Nothing (Just "Question: Does data stay correct, complete, and coherent as it crosses seams?") "lens-f.md"
  , MkSection "lens-g" "LENS G: THE EVOLUTION (Future-Proofing & Adaptability)" "lens" (parsePlace "references/lens-g-the-evolution.md") Nothing (Just "Question: How well will this seam accommodate change?") "lens-g.md"
  , MkSection "lens-h" "LENS H: THE COST (Economic & Resource Analysis)" "lens" (parsePlace "references/lens-h-the-cost.md") Nothing (Just "Question: What does this seam cost to build, run, and maintain?") "lens-h.md"
  , MkSection "section-3" "SECTION 3: ANALYTICAL WORKFLOWS" "workflows" (parsePlace "core") Nothing Nothing "section-3.md"
  , MkSection "section-4" "SECTION 4: OUTPUT ARTIFACTS" "outputs" (parsePlace "core") Nothing Nothing "section-4.md"
  , MkSection "section-5" "SECTION 5: INTERACTION PATTERNS" "interaction" (parsePlace "core") Nothing Nothing "section-5.md"
  , MkSection "section-6" "SECTION 6: SPECIALIZED ANALYSIS TEMPLATES" "templates" (parsePlace "references/specialized-templates.md") (Just "when the architecture includes an API gateway or BFF, event-driven integration, a shared database, a legacy monolith, or multi-cloud or hybrid seams") Nothing "section-6.md"
  , MkSection "section-7" "SECTION 7: SEAM PATTERN CATALOG" "patterns" (parsePlace "references/pattern-catalog.md") (Just "when naming or recommending an integration pattern") Nothing "section-7.md"
  , MkSection "section-8" "SECTION 8: GLOSSARY OF SEAM TERMINOLOGY" "glossary" (parsePlace "references/glossary.md") (Just "when a seam term needs defining for the user") Nothing "section-8.md"
  , MkSection "section-9" "SECTION 9: META-INSTRUCTIONS FOR THE MODEL" "meta" (parsePlace "core") Nothing Nothing "section-9.md"
  ]

public export
seamArchitect : Manifest
seamArchitect = MkManifest
  "seam-architect"
  "seam"
  "2.0"
  "Seam Architect: Advanced System Boundary & Integration Analyzer"
  (Just "Complete Skill Specification v2.0")
  "Advanced System Boundary & Integration Analyzer. Analyzes architecture seams, integration points, contract definitions, coupling, resilience, failure modes, Conway's Law alignment, and data flow across distributed systems. Use when analyzing system boundaries, mapping integration points, running seam audits, tracing requests across boundaries, running chaos or failure analysis, or evaluating architectural options."
  (Just "originals/raw/seam-architect.paste.txt")
  seamSections

--------------------------------------------------------------------------------
-- Accepted
--------------------------------------------------------------------------------

||| seam-architect satisfies every rule check.mjs enforces, with the
||| built-in family table and the ASCII character class.
export
seamAccepted : So (manifestOk Frontmatter.asciiClass Family.builtinFamilies Examples.seamArchitect)
seamAccepted = Oh

||| seam-architect also satisfies the rendering rules check.mjs does not
||| enforce.
export
seamRenderable : So (renderable Examples.seamArchitect)
seamRenderable = Oh

||| The same manifest through the decision procedure.
export
seamChecked : present (checkManifest Frontmatter.asciiClass Family.builtinFamilies Examples.seamArchitect) = True
seamChecked = Refl

--------------------------------------------------------------------------------
-- Rejected: one breakage each
--------------------------------------------------------------------------------

public export
notLens : Section -> Bool
notLens s = s.kind /= "lens"

||| Without its lens sections the seam family rule fails.
export
noLensesRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ sections := filter Examples.notLens Examples.seamSections } Examples.seamArchitect) = False
noLensesRejected = Refl

||| An unknown family is rejected.
export
unknownFamilyRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ family := "no-such-family" } Examples.seamArchitect) = False
unknownFamilyRejected = Refl

||| A family table supplied by an overlay is used: an overlay entry that
||| requires a kind seam-architect lacks makes it fail.
export
overlayRuleApplies :
  manifestOk Frontmatter.asciiClass (withOverlay [("seam", ["checklist"])] Family.builtinFamilies)
    Examples.seamArchitect = False
overlayRuleApplies = Refl

||| An uppercase letter in the name breaks the name rule.
export
upperNameRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ name := "Seam-architect" } Examples.seamArchitect) = False
upperNameRejected = Refl

||| A doubled hyphen breaks the name rule.
export
doubleHyphenRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ name := "seam--architect" } Examples.seamArchitect) = False
doubleHyphenRejected = Refl

||| A description without "Use when" is rejected.
export
noTriggerRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ description := "Analyzes architecture seams." } Examples.seamArchitect) = False
noTriggerRejected = Refl

||| A reference place that climbs out of the skill directory is rejected.
export
escapingPlaceRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ sections := MkSection "x" "X" "glossary" (Ref "../outside.md") (Just "when needed") Nothing "x.md"
                   :: Examples.seamSections } Examples.seamArchitect) = False
escapingPlaceRejected = Refl

||| A body that is not a plain .md file name is rejected.
export
badBodyRejected :
  manifestOk Frontmatter.asciiClass Family.builtinFamilies
    ({ sections := MkSection "x" "X" "glossary" Core Nothing Nothing "sub/x.md"
                   :: Examples.seamSections } Examples.seamArchitect) = False
badBodyRejected = Refl

--------------------------------------------------------------------------------
-- The gap: accepted by check.mjs at 8de8030, not renderable
--------------------------------------------------------------------------------

||| A reference section without `when`: check.mjs at 8de8030 accepted it
||| (so does `manifestOk`), but render() would write "undefined" into
||| SKILL.md. Since roadmap item 3.2, check.mjs enforces `checkOk`, which
||| rejects it.
public export
missingWhen : Manifest
missingWhen =
  { sections := MkSection "x" "X" "glossary" (Ref "references/x.md") Nothing Nothing "x.md"
                :: Examples.seamSections } Examples.seamArchitect

export
missingWhenAccepted : manifestOk Frontmatter.asciiClass Family.builtinFamilies Examples.missingWhen = True
missingWhenAccepted = Refl

export
missingWhenNotRenderable : renderable Examples.missingWhen = False
missingWhenNotRenderable = Refl

export
missingWhenRejected : checkOk Frontmatter.asciiClass Family.builtinFamilies Examples.missingWhen = False
missingWhenRejected = Refl

--------------------------------------------------------------------------------
-- Agreement with the golden set (roadmap item 3.2)
--------------------------------------------------------------------------------

export
seamIsGolden : Examples.seamArchitect = Golden.seamArchitect
seamIsGolden = Refl

export
noLensesIsGolden : ({ sections := filter Examples.notLens Examples.seamSections } Examples.seamArchitect) = Golden.noLenses
noLensesIsGolden = Refl

export
unknownFamilyIsGolden : ({ family := "no-such-family" } Examples.seamArchitect) = Golden.unknownFamily
unknownFamilyIsGolden = Refl

||| The overlay case uses the same manifest; its overlay table is in the
||| golden case's families.json.
export
overlayRuleIsGolden : Examples.seamArchitect = Golden.overlayRule
overlayRuleIsGolden = Refl

export
upperNameIsGolden : ({ name := "Seam-architect" } Examples.seamArchitect) = Golden.upperName
upperNameIsGolden = Refl

export
doubleHyphenIsGolden : ({ name := "seam--architect" } Examples.seamArchitect) = Golden.doubleHyphen
doubleHyphenIsGolden = Refl

export
noTriggerIsGolden : ({ description := "Analyzes architecture seams." } Examples.seamArchitect) = Golden.noTrigger
noTriggerIsGolden = Refl

export
escapingPlaceIsGolden :
  ({ sections := MkSection "x" "X" "glossary" (Ref "../outside.md") (Just "when needed") Nothing "x.md"
                 :: Examples.seamSections } Examples.seamArchitect) = Golden.escapingPlace
escapingPlaceIsGolden = Refl

export
badBodyIsGolden :
  ({ sections := MkSection "x" "X" "glossary" Core Nothing Nothing "sub/x.md"
                 :: Examples.seamSections } Examples.seamArchitect) = Golden.badBody
badBodyIsGolden = Refl

export
missingWhenIsGolden : Examples.missingWhen = Golden.missingWhen
missingWhenIsGolden = Refl
