// SPDX-License-Identifier: MPL-2.0
import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { loadBrief, render } from "../../skills/heutagogy/scripts/heutagogy.mjs";
import { REPO } from "./util.mjs";

const skill = path.join(REPO, "skills/skills/heutagogy");
const script = path.join(skill, "scripts/heutagogy.mjs");
const cli = (...a) => spawnSync(process.execPath, [script, ...a], { encoding: "utf8" });

test("brief is exactly the SKILL.md body, with LF endings and no frontmatter", () => {
  const raw = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
  expect(raw).not.toContain("\r");
  const out = cli("brief");
  expect(out.status).toBe(0);
  expect(out.stdout).toBe(loadBrief(raw) + "\n");
  expect(out.stdout.startsWith("# Heutagogy")).toBe(true);
});

test("each mode carries its expected sections", () => {
  const b = loadBrief();
  for (const h of ["Agree a starting point", "Give me control of the route", "Trace the ideas", "Investigate and reconsider", "Give feedback and test independence"]) expect(b).toContain(`## ${h}`);
  expect(render("coach", "  topic   x ")).toContain("Subject: topic x");
  expect(render("programme", "t")).toContain("separate answer guide");
  expect(render("adapt", "t")).toContain("revise the learning goals");
  expect(render("journal", "t")).toContain("# Inquiry journal — t");
  expect(render("journal", "t")).toContain("Next session (portable note)");
});

test("shell characters in a topic stay text", () => {
  expect(cli("coach", "a; $(id) `x`").stdout).toContain("Subject: a; $(id) `x`");
});

test("bad usage prints help and exits 2; no arguments exits 0", () => {
  expect(cli("coach").status).toBe(2);
  expect(cli("bogus", "x").status).toBe(2);
  expect(cli().status).toBe(0);
});
