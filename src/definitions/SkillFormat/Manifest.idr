-- SPDX-License-Identifier: MPL-2.0
-- Copyright (c) Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
||| The skill manifest, data/<name>/manifest.json, and the rules
||| skills/tools/check.mjs enforces on it at 8de8030 (roadmap item 3.1).
|||
||| check.mjs enforces these rules directly or by running build.mjs, which
||| throws on a bad name, place or body file name. `manifestOk` collects
||| them. Rules about bytes and files are not modelled here: the canonical
||| JCS form of manifest.json, the existence of body files, symlinks, the
||| no-loss check against an original, the drift check, the 500-line limit
||| and the "every reference file is mentioned" check (the last two are
||| properties of the rendered output, not of the manifest).
|||
||| Where this record is stricter than check.mjs (see "Known differences"
||| at the end), the record states the intended format and the difference
||| is recorded for roadmap item 3.2 to test.
module SkillFormat.Manifest

import Data.List
import Data.So

import SkillFormat.Frontmatter
import SkillFormat.Family
import SkillFormat.Text

%default total

--------------------------------------------------------------------------------
-- Places
--------------------------------------------------------------------------------

||| Where a section's body goes. `Core` (the JSON string "core") inlines it
||| into SKILL.md; `Ref path` writes it to its own reference file at that
||| path below the skill directory.
public export
data Place = Core | Ref String

public export
parsePlace : String -> Place
parsePlace "core" = Core
parsePlace p      = Ref p

||| The path parts of a reference place, as resolveInside in contain.mjs
||| splits it: on '/' or '\', dropping empty parts and ".".
public export
pathParts : String -> List String
pathParts p = filter (\s => s /= "" && s /= ".") (map pack (splitOn (\c => c == '/' || c == '\\') (unpack p)))

public export
isDriveLetter : Char -> Bool
isDriveLetter c = (c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z')

||| A reference place is relative and stays below the skill directory:
||| not empty, no NUL, not absolute ("/..." or a drive letter "X:..."),
||| and no ".." part. (resolveInside also refuses symlinks on disk; that
||| is a property of the file system, not of the manifest.)
public export
refPathOk : String -> Bool
refPathOk p =
     p /= ""
  && not (elem '\0' (unpack p))
  && (case unpack p of
        ('/' :: _)        => False
        (d :: ':' :: _) => not (isDriveLetter d)
        _               => True)
  && not (elem ".." (pathParts p))

public export
placeOk : Place -> Bool
placeOk Core    = True
placeOk (Ref p) = refPathOk p

--------------------------------------------------------------------------------
-- File and directory names
--------------------------------------------------------------------------------

||| A single plain path segment (assertSegment in contain.mjs): not empty,
||| not "." or "..", and no '/', '\' or NUL. The manifest name must be one.
public export
segmentOk : String -> Bool
segmentOk s =
     s /= "" && s /= "." && s /= ".."
  && all (\c => c /= '/' && c /= '\\' && c /= '\0') (unpack s)

||| A section body file name (loadSkill in build.mjs): equal to its own
||| base name, so no '/', and ending in ".md".
public export
bodyOk : String -> Bool
bodyOk b = not (elem '/' (unpack b)) && suffixOf ".md" b

--------------------------------------------------------------------------------
-- Sections and the manifest
--------------------------------------------------------------------------------

||| One section of a skill. `secWhen` is the JSON field `when` and `secId`
||| the field `id` (renamed only because `when` and `id` are Prelude names).
public export
record Section where
  constructor MkSection
  secId    : String
  title    : String
  kind     : Kind
  place    : Place
  secWhen  : Maybe String
  question : Maybe String
  body     : String

||| A skill manifest.
public export
record Manifest where
  constructor MkManifest
  name        : String
  family      : FamilyName
  version     : String
  title       : String
  subtitle    : Maybe String
  description : String
  source      : Maybe String
  sections    : List Section

||| The frontmatter build.mjs writes for a manifest: name, description and
||| a metadata map of version, family and generated-from. This assumes the
||| YAML quoting in build.mjs (`yamlScalar`) and the reading in check.mjs
||| (`scalar`) round-trip every string; that assumption is what roadmap
||| item 3.2 should test, not something this module proves.
public export
renderedFrontmatter : Manifest -> Frontmatter
renderedFrontmatter m =
  [ ("name", VScalar (SString m.name))
  , ("description", VScalar (SString m.description))
  , ("metadata", VMap [ ("version", SString m.version)
                      , ("family", SString m.family)
                      , ("generated-from", SString ("data/" ++ m.name ++ "/manifest.json"))
                      ])
  ]

||| The description carries a "Use when" trigger, compared without case.
||| (check.mjs lowercases with String.prototype.toLowerCase, Idris with an
||| ASCII toLower; they agree on whether "use when" occurs, since no
||| non-ASCII character lowercases to one of its letters.)
public export
hasUseWhen : String -> Bool
hasUseWhen d = infixOf (unpack "use when") (map lowerAscii (unpack d))

||| Every rule check.mjs enforces on one manifest. The skill's output
||| directory is skills/<name>, so the frontmatter name is checked against
||| `m.name` itself.
public export
manifestOk : CharClass -> FamilyTable -> Manifest -> Bool
manifestOk cc table m =
     segmentOk m.name
  && frontmatterOk cc m.name (renderedFrontmatter m)
  && all (\s => placeOk s.place && bodyOk s.body) m.sections
  && familyOk table m.family (map (.kind) m.sections)
  && hasUseWhen m.description

||| A manifest together with evidence that it satisfies every rule, for a
||| given character class and family rule table.
public export
record ValidManifest (cc : CharClass) (table : FamilyTable) where
  constructor MkValidManifest
  manifest : Manifest
  0 valid  : So (manifestOk cc table manifest)

||| Decide the rules and, when they hold, return the evidence.
public export
checkManifest : (cc : CharClass) -> (table : FamilyTable) -> Manifest
             -> Maybe (ValidManifest cc table)
checkManifest cc table m with (manifestOk cc table m) proof ok
  _ | True  = Just (MkValidManifest m (rewrite ok in Oh))
  _ | False = Nothing

||| The decision procedure is sound: what it returns is the manifest it
||| was given.
export
checkSound : (cc : CharClass) -> (table : FamilyTable) -> (m : Manifest)
          -> (v : ValidManifest cc table) -> checkManifest cc table m = Just v
          -> v.manifest = m
checkSound cc table m v eq with (manifestOk cc table m) proof ok
  checkSound cc table m (MkValidManifest m _) Refl | True = Refl
  checkSound cc table m v Refl | False impossible

||| A valid manifest is accepted by the family rule; in particular its
||| family is in the table. The evidence is erased (quantity 0), so this
||| lemma is usable in types and proofs, not at run time.
export
0 validHasFamily : (v : ValidManifest cc table)
                -> So (familyOk table v.manifest.family (map (.kind) v.manifest.sections))
validHasFamily (MkValidManifest m ok) =
  let (_, r1) = soAnd ok
      (_, r2) = soAnd r1
      (_, r3) = soAnd r2
      (f, _)  = soAnd r3
  in f

--------------------------------------------------------------------------------
-- Rendering rules check.mjs does not enforce
--------------------------------------------------------------------------------

||| What render() in build.mjs needs to produce a sensible SKILL.md, beyond
||| `manifestOk`. check.mjs does NOT enforce these at 8de8030; a manifest
||| breaking one renders and passes every check:
|||
||| * a `lens` section with a reference place uses `question`; without it
|||   the index line reads "undefined";
||| * any other section with a reference place uses `when`; without it
|||   the line reads "Read `...` undefined.";
||| * two sections whose places name the same file: the later body
|||   silently replaces the earlier;
||| * a place that names SKILL.md: the section body is silently replaced
|||   by SKILL.md itself.
|||
||| They are stated separately so that `manifestOk` stays a faithful model
||| of check.mjs; whether check.mjs should adopt them is an owner decision.
||| A reference section carries the text its index line needs.
public export
indexTextOk : Section -> Bool
indexTextOk s = case s.place of
  Core  => True
  Ref _ => if s.kind == "lens" then present s.question else present s.secWhen

||| The normalised path parts of every reference place, in order.
public export
refParts : List Section -> List (List String)
refParts []        = []
refParts (s :: ss) = case s.place of
  Core  => refParts ss
  Ref p => pathParts p :: refParts ss

public export
renderable : Manifest -> Bool
renderable m =
     all indexTextOk m.sections
  && noDups (refParts m.sections)
  && not (elem ["SKILL.md"] (refParts m.sections))

--------------------------------------------------------------------------------
-- Known differences from check.mjs at 8de8030
--------------------------------------------------------------------------------
-- The record above types every field. check.mjs reads manifest.json as
-- untyped JSON, so it is looser in these ways (for roadmap item 3.2):
--
-- * `title` may be missing (the heading renders as "# undefined") and
--   check.mjs still passes;
-- * `version` may be a JSON number (build.mjs applies String());
-- * unknown fields are ignored;
-- * the data directory name need not equal `name` (output goes to
--   skills/<name>);
-- * section ids are neither required nor checked for uniqueness;
-- * \p{Ll} and \p{Nd} are Unicode classes; `asciiClass` is narrower.
