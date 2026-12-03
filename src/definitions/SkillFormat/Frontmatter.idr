-- SPDX-License-Identifier: MPL-2.0
-- Copyright (c) Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
||| Agent Skills frontmatter: the rules `formatProblems` in
||| skills/tools/check.mjs applies to the YAML block at the top of a
||| generated SKILL.md (roadmap item 3.1).
|||
||| This module states the rules on frontmatter that has already been read.
||| The reading itself (splitting `key: value` lines, joining continuation
||| lines, and deciding whether a YAML scalar is a string, the `scalar`
||| function in check.mjs) is not modelled: a value arrives here already
||| classified as a string or as something else.
module SkillFormat.Frontmatter

import Data.List
import Data.So

import SkillFormat.Text

%default total

--------------------------------------------------------------------------------
-- Character classes
--------------------------------------------------------------------------------

||| The character class the name rule is stated over.
|||
||| check.mjs uses the Unicode classes \p{Ll} (lowercase letter) and \p{Nd}
||| (decimal digit). Idris2's base library has no Unicode category table, so
||| the class is a parameter of every rule rather than a fixed function.
||| `asciiClass` below is one instance; it accepts fewer names than
||| check.mjs does (no non-ASCII lowercase letters or digits).
public export
record CharClass where
  constructor MkCharClass
  ||| True for a character in \p{Ll} or \p{Nd}.
  nameChar : Char -> Bool

||| ASCII lowercase letters and ASCII digits: a strict subset of
||| \p{Ll} union \p{Nd}.
public export
asciiClass : CharClass
asciiClass = MkCharClass (\c => (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9'))

--------------------------------------------------------------------------------
-- Frontmatter values
--------------------------------------------------------------------------------

||| A scalar after YAML reading. `SString` is a value YAML resolves to a
||| string; `SOther` is anything else (a number, a boolean, null, a flow
||| collection, an empty plain value, or a quoted string check.mjs cannot
||| read).
public export
data Scalar = SString String | SOther

||| A top-level frontmatter value: a scalar, or a one-level map (the only
||| map check.mjs reads, used for `metadata`).
public export
data Value = VScalar Scalar | VMap (List (String, Scalar))

||| The frontmatter as an ordered list of top-level entries. Duplicates are
||| kept so that the duplicate-key rule can be stated.
public export
Frontmatter : Type
Frontmatter = List (String, Value)

--------------------------------------------------------------------------------
-- Allowed keys
--------------------------------------------------------------------------------

||| The six keys the Agent Skills format allows (ALLOWED_KEYS in check.mjs).
public export
data FKey = KName | KDescription | KLicense | KCompatibility | KMetadata | KAllowedTools

public export
keyText : FKey -> String
keyText KName          = "name"
keyText KDescription   = "description"
keyText KLicense       = "license"
keyText KCompatibility = "compatibility"
keyText KMetadata      = "metadata"
keyText KAllowedTools  = "allowed-tools"

public export
allowedKeys : List String
allowedKeys = map keyText [KName, KDescription, KLicense, KCompatibility, KMetadata, KAllowedTools]

--------------------------------------------------------------------------------
-- Small helpers
--------------------------------------------------------------------------------

||| True when no element occurs twice.
public export
noDups : Eq a => List a -> Bool
noDups []        = True
noDups (x :: xs) = not (elem x xs) && noDups xs

||| Length in code points, as `[...s].length` counts it in check.mjs.
public export
codePoints : String -> Nat
codePoints s = length (unpack s)

--------------------------------------------------------------------------------
-- The name rule
--------------------------------------------------------------------------------

||| True when no two hyphens are adjacent.
public export
noDoubleHyphen : List Char -> Bool
noDoubleHyphen ('-' :: '-' :: _) = False
noDoubleHyphen (_ :: rest)       = noDoubleHyphen rest
noDoubleHyphen []                = True

||| The shape `^[cls]+(-[cls]+)*$`: one or more runs of class characters
||| joined by single hyphens. Equivalently: not empty, every character is
||| in the class or is '-', the first and last are not '-', and no two
||| hyphens are adjacent.
public export
nameShape : CharClass -> List Char -> Bool
nameShape cc [] = False
nameShape cc cs@(c :: _) =
     all (\x => nameChar cc x || x == '-') cs
  && c /= '-'
  && lastOf cs /= Just '-'
  && noDoubleHyphen cs

||| The `name` rules: a string of 1 to 64 code points, of the name shape,
||| equal to the directory that holds SKILL.md.
public export
nameOk : CharClass -> (dirName : String) -> String -> Bool
nameOk cc dirName n =
     codePoints n >= 1 && codePoints n <= 64
  && nameShape cc (unpack n)
  && n == dirName

||| The `description` rules: a non-empty string of at most 1024 code points.
public export
descriptionOk : String -> Bool
descriptionOk d = codePoints d >= 1 && codePoints d <= 1024

||| The `metadata` rule: a map whose values are all strings. (check.mjs
||| also rejects a value whose raw text is blank, but a blank plain value
||| is never read as a string, so that case is already `SOther` here.)
public export
metadataOk : Value -> Bool
metadataOk (VMap kvs)  = all (\kv => case snd kv of { SString _ => True; SOther => False }) kvs
metadataOk (VScalar _) = False

--------------------------------------------------------------------------------
-- The whole frontmatter
--------------------------------------------------------------------------------

public export
stringField : String -> Frontmatter -> Maybe (Maybe String)
stringField k fm = case lookupKey k fm of
  Nothing                    => Nothing
  Just (VScalar (SString s)) => Just (Just s)
  Just _                     => Just Nothing

||| Every rule formatProblems applies, as one decision. `dirName` is the
||| name of the directory that holds SKILL.md. `license`, `compatibility`
||| and `allowed-tools` are allowed and otherwise unchecked, as in
||| check.mjs.
public export
frontmatterOk : CharClass -> (dirName : String) -> Frontmatter -> Bool
frontmatterOk cc dirName fm =
     noDups (map fst fm)
  && all (\k => elem k allowedKeys) (map fst fm)
  && (case stringField "name" fm of
        Just (Just n) => nameOk cc dirName n
        _             => False)
  && (case stringField "description" fm of
        Just (Just d) => descriptionOk d
        _             => False)
  && (case lookupKey "metadata" fm of
        Nothing => True
        Just v  => metadataOk v)

||| Frontmatter together with evidence that it satisfies every rule.
public export
record ValidFrontmatter (cc : CharClass) (dirName : String) where
  constructor MkValidFrontmatter
  frontmatter : Frontmatter
  0 valid : So (frontmatterOk cc dirName frontmatter)

||| Decide the rules and, when they hold, return the evidence.
public export
checkFrontmatter : (cc : CharClass) -> (dirName : String) -> Frontmatter
                -> Maybe (ValidFrontmatter cc dirName)
checkFrontmatter cc dirName fm with (frontmatterOk cc dirName fm) proof ok
  _ | True  = Just (MkValidFrontmatter fm (rewrite ok in Oh))
  _ | False = Nothing
