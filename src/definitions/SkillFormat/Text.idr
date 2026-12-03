-- SPDX-License-Identifier: MPL-2.0
-- Copyright (c) Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
||| Text helpers for the skill format specification.
|||
||| Data.String's `split`, `toLower`, `isInfixOf` and friends, and
||| Data.Maybe's `isJust`, are exported without their definitions, so the
||| typechecker cannot evaluate them, and a rule built on them cannot be
||| checked on an example by evaluation. These are small, transparent
||| replacements on lists of characters.
module SkillFormat.Text

%default total

||| True for `Just _`.
public export
present : Maybe a -> Bool
present (Just _) = True
present Nothing  = False

||| ASCII lowercase; other characters are unchanged.
public export
lowerAscii : Char -> Char
lowerAscii c = if c >= 'A' && c <= 'Z' then chr (ord c + 32) else c

||| `prefixOf p xs`: p is a prefix of xs.
public export
prefixOf : List Char -> List Char -> Bool
prefixOf []        _         = True
prefixOf (_ :: _)  []        = False
prefixOf (p :: ps) (x :: xs) = p == x && prefixOf ps xs

||| `infixOf p xs`: p occurs somewhere in xs.
public export
infixOf : List Char -> List Char -> Bool
infixOf p []                = prefixOf p []
infixOf p xs@(_ :: rest)    = prefixOf p xs || infixOf p rest

||| `suffixOf s t`: the string s is a suffix of the string t.
public export
suffixOf : String -> String -> Bool
suffixOf s t = prefixOf (reverse (unpack s)) (reverse (unpack t))

||| Split a list of characters at every character satisfying the
||| predicate. Always returns at least one part; parts may be empty.
public export
splitOn : (Char -> Bool) -> List Char -> List (List Char)
splitOn p []        = [[]]
splitOn p (c :: cs) =
  if p c
     then [] :: splitOn p cs
     else case splitOn p cs of
            (w :: ws) => (c :: w) :: ws
            []        => [[c]]

||| The value of the first entry with the given key.
public export
lookupKey : String -> List (String, v) -> Maybe v
lookupKey k []              = Nothing
lookupKey k ((k', x) :: kvs) = if k == k' then Just x else lookupKey k kvs

||| The last element, if any.
public export
lastOf : List a -> Maybe a
lastOf []        = Nothing
lastOf [x]       = Just x
lastOf (_ :: xs) = lastOf xs
