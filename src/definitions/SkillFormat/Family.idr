-- SPDX-License-Identifier: MPL-2.0
-- Copyright (c) Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
||| Family rules: which section kinds a skill of a given family must have
||| (roadmap item 3.1).
|||
||| The set of families is not decided yet. So nothing here lists families
||| as a type: a family rule table is an ordinary value, passed to every
||| rule that needs it. `builtinFamilies` is the one table check.mjs
||| carries today (FAMILY_KINDS); an overlay may add to it or override it.
module SkillFormat.Family

import Data.List
import Data.So

import SkillFormat.Text

%default total

||| A section kind. check.mjs does not restrict kinds to a closed set: any
||| string is a kind, and only the kinds a family requires are checked.
||| build.mjs gives two kinds a rendering meaning, `lens` and
||| `lenses-intro` (see SkillFormat.Manifest).
public export
Kind : Type
Kind = String

||| A family name. Also an open string; a name not in the table is
||| rejected by the family rule.
public export
FamilyName : Type
FamilyName = String

||| A family rule table: each entry maps a family name to the section kinds
||| it requires. The first entry for a name wins.
public export
FamilyTable : Type
FamilyTable = List (FamilyName, List Kind)

||| The table check.mjs hard-codes (FAMILY_KINDS). `seam` is the family of
||| seam-architect; `reasoning-engine` is the family of katamorphe and
||| tropos. They are known examples, not a decision about which families
||| exist.
public export
builtinFamilies : FamilyTable
builtinFamilies =
  [ ("seam", ["modes", "mandate", "lenses-intro", "lens", "workflows", "outputs", "interaction"])
  , ("reasoning-engine", ["mandate", "foundations", "protocol", "outputs", "output-part"]) ]

||| The table after reading an overlay's families.json. check.mjs builds
||| `{ ...FAMILY_KINDS, ...extra }`, so an overlay entry replaces a built-in
||| entry of the same name; putting the overlay first, with first-match
||| lookup, gives the same result.
public export
withOverlay : (extra : FamilyTable) -> (base : FamilyTable) -> FamilyTable
withOverlay extra base = extra ++ base

||| The family rule: the family is in the table, and every kind it
||| requires is the kind of at least one section.
public export
familyOk : FamilyTable -> FamilyName -> (sectionKinds : List Kind) -> Bool
familyOk table fam kinds = case lookupKey fam table of
  Nothing       => False
  Just required => all (\k => elem k kinds) required

--------------------------------------------------------------------------------
-- Properties
--------------------------------------------------------------------------------

||| Fail closed: with an empty table no family is known, so every skill
||| fails the family rule.
export
emptyTableRejects : (fam : FamilyName) -> (kinds : List Kind)
                 -> familyOk [] fam kinds = False
emptyTableRejects fam kinds = Refl

||| True when the table has an entry for the family.
public export
hasFamily : FamilyName -> FamilyTable -> Bool
hasFamily fam []             = False
hasFamily fam ((k, _) :: ts) = fam == k || hasFamily fam ts

||| An overlay changes only the families it names: for a family the
||| overlay does not mention, lookup in the merged table equals lookup in
||| the base table.
export
overlayKeepsOthers : (extra, base : FamilyTable) -> (fam : FamilyName)
                  -> hasFamily fam extra = False
                  -> lookupKey fam (withOverlay extra base) = lookupKey fam base
overlayKeepsOthers [] base fam _ = Refl
overlayKeepsOthers ((k, v) :: rest) base fam prf with (fam == k) proof eq
  overlayKeepsOthers ((k, v) :: rest) base fam prf | True  = absurd prf
  overlayKeepsOthers ((k, v) :: rest) base fam prf | False = overlayKeepsOthers rest base fam prf

||| An overlay entry is what the family rule uses for that family.
export
overlayWins : (fam : FamilyName) -> (req : List Kind) -> (rest, base : FamilyTable)
           -> (kinds : List Kind)
           -> So (fam == fam)
           -> familyOk (withOverlay ((fam, req) :: rest) base) fam kinds
              = all (\k => elem k kinds) req
overlayWins fam req rest base kinds same with (fam == fam)
  overlayWins fam req rest base kinds Oh | True = Refl
  overlayWins fam req rest base kinds Oh | False impossible
