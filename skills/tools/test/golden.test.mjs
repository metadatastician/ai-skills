// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
// Roadmap 3.2: check.mjs against the specification. Every case of the golden set (golden/cases/) is built and
// checked in a throwaway root; check.mjs must accept exactly the cases whose expect.json lists no failing rule,
// and must reject the others for the rules listed there and no others. The Idris2 side checks the same cases:
// src/definitions/SkillFormat/Golden.idr, generated from this set, which this test keeps up to date.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GOLDEN, IDRIS_OUT, RULES, loadGolden, renderIdris } from "../golden-idris.mjs";
import { run, tmp, rm } from "./util.mjs";

// What a FAIL line of check.mjs reports: the rules of SkillFormat.Manifest.ruleResults it can stand for. Most
// lines stand for one rule. build.mjs's own "two sections write" stands for either rule that two places naming
// one file can break (two sections, or a section and SKILL.md).
const LINES = [
  { re: /manifest name must be a single plain path segment/, rules: ["segmentOk"] },
  { re: /^format: /, rules: ["frontmatterOk"] },
  { re: /section place .*: path (must be relative|escapes its directory)/, rules: ["placeOk"] },
  { re: /body must be a plain /, rules: ["bodyOk"] },
  { re: /unknown family|requires sections|family is unassigned/, rules: ["familyOk"] },
  { re: /description has no 'Use when' trigger/, rules: ["hasUseWhen"] },
  { re: /^render: .*(needs "(when|question)"|"(when|question)" must be a string)/, rules: ["indexTextOk"] },
  { re: /^render: .*names the same file as section/, rules: ["placesDistinct"] },
  { re: /^render: .*names SKILL\.md/, rules: ["noSkillMdPlace"] },
  { re: /^fresh render failed: .*two sections write /, rules: ["placesDistinct", "noSkillMdPlace"] },
];
// Lines that follow from a failed build, never a rule of their own: the build left no SKILL.md.
const CONSEQUENCES = [/^skills\/[^ ]+\/SKILL\.md does not exist$/];

// Compare the FAIL lines of one run with the rules the specification says the case breaks. Every line must stand
// for an expected rule, and every expected rule must be reported, except that a failed render stops check.mjs
// before the frontmatter and file checks, so then only a non-empty subset is required.
function compare(out, want) {
  const fails = out.split("\n").filter((l) => l.startsWith("  FAIL: ")).map((l) => l.slice("  FAIL: ".length));
  const reported = new Set(), wrong = [];
  for (const line of fails) {
    const hit = LINES.filter(({ re }) => re.test(line)).flatMap(({ rules }) => rules);
    const meant = hit.filter((r) => want.includes(r));
    if (meant.length) meant.forEach((r) => reported.add(r));
    else if (!(hit.length === 0 && CONSEQUENCES.some((re) => re.test(line)))) wrong.push(line);
  }
  const renderFailed = fails.some((l) => l.startsWith("fresh render failed: "));
  const missing = want.filter((r) => !reported.has(r));
  return { wrong, missing: renderFailed && reported.size ? [] : missing };
}

function checkCase(c) {
  const root = tmp("golden-");
  try {
    const d = path.join(root, "data", c.id);
    fs.mkdirSync(d, { recursive: true });
    fs.copyFileSync(path.join(c.dir, "manifest.json"), path.join(d, "manifest.json"));
    fs.cpSync(path.join(GOLDEN, "sections"), path.join(d, "sections"), { recursive: true });
    run("build.mjs", ["--root", root]); // may fail for a rejected case; check.mjs then reports why
    const overlay = c.families ? ["--overlay", c.dir] : [];
    return run("check.mjs", ["--root", root, ...overlay]);
  } finally { rm(root); }
}

const cases = loadGolden();

test("golden set: every rule has a FAIL-line pattern and a rejecting case", () => {
  assert.deepEqual([...new Set(LINES.flatMap(({ rules }) => rules))].sort(), [...RULES].sort());
  for (const r of RULES) assert.ok(cases.some((c) => c.expect.fails.includes(r)), `no golden case breaks ${r}`);
  assert.ok(cases.some((c) => c.expect.fails.length === 0), "no accepted golden case");
});

test("golden set: Golden.idr is a fresh render of the golden set", () => {
  assert.equal(fs.readFileSync(IDRIS_OUT, "utf8"), renderIdris(cases), "run: bun skills/tools/golden-idris.mjs");
});

for (const c of cases) {
  const want = c.expect.fails;
  test(`golden ${c.id}: check.mjs ${want.length ? "rejects for " + want.join(", ") : "accepts"}`, () => {
    const r = checkCase(c);
    const got = compare(r.out, want);
    assert.deepEqual(got.wrong, [], "FAIL lines that stand for no expected rule:\n" + r.out);
    assert.deepEqual(got.missing, [], "expected rules not reported:\n" + r.out);
    assert.equal(r.status, want.length ? 1 : 0, r.out);
    assert.match(r.out, want.length ? /RESULT: FAIL/ : /RESULT: PASS/);
  });
}
