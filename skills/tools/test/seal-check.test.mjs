// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>
import { afterEach, expect, test } from "bun:test";
import crypto from "node:crypto";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { checkSeal, parseSeal } from "../seal-check.mjs";
import { REPO, rm, run, tmp } from "./util.mjs";

const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const dirs = [];
const fresh = () => { const d = tmp("seal-test-"); dirs.push(d); return d; };
afterEach(() => { while (dirs.length) rm(dirs.pop()); });
// Make d a git repository and track every file in it, so only the test under study decides what is untracked.
const trackAll = (d) => {
  for (const a of [["init", "-q"], ["add", "-A"]]) expect(spawnSync("git", ["-C", d, ...a]).status).toBe(0);
};

test("all files OK passes, and the CLI exits 0", () => {
  const d = fresh();
  fs.mkdirSync(path.join(d, "cases"));
  fs.writeFileSync(path.join(d, "protocol.md"), "fixed\n");
  fs.writeFileSync(path.join(d, "cases", "a.txt"), "case\n");
  const seal = `${sha("fixed\n")}  protocol.md\n${sha("case\n")}  cases/a.txt\n`;
  trackAll(d);
  expect(checkSeal(seal, d).counts).toEqual({ OK: 2, MISMATCH: 0, MISSING: 0, UNTRACKED: 0 });
  fs.writeFileSync(path.join(d, "SEAL.sha256"), seal);
  const r = run("seal-check.mjs", [path.join(d, "SEAL.sha256"), "--root", d]);
  expect(r.status).toBe(0);
  expect(r.stdout).toContain("2 OK, 0 MISMATCH, 0 MISSING, 0 UNTRACKED, of 2");
});

test("a changed file is MISMATCH and a missing one is MISSING; the CLI exits 1", () => {
  const d = fresh();
  fs.writeFileSync(path.join(d, "protocol.md"), "edited after the seal\n");
  const seal = `${sha("fixed\n")}  protocol.md\n${sha("x")} *gone.md\n`;
  trackAll(d);
  const { results, counts } = checkSeal(seal, d);
  expect(counts).toEqual({ OK: 0, MISMATCH: 1, MISSING: 1, UNTRACKED: 0 });
  expect(results[0].actual).toBe(sha("edited after the seal\n"));
  fs.writeFileSync(path.join(d, "SEAL.sha256"), seal);
  expect(run("seal-check.mjs", [path.join(d, "SEAL.sha256"), "--root", d]).status).toBe(1);
});

test("malformed lines and an empty seal fail loudly", () => {
  expect(() => parseSeal("not a hash  file\n")).toThrow(/seal line 1/);
  expect(() => parseSeal(`${sha("a").toUpperCase()}  a\n`)).toThrow();
  expect(() => parseSeal("\n\n")).toThrow(/no files/);
});

test("paths that leave the root are refused, symlinks included", () => {
  const d = fresh(), outside = fresh();
  fs.writeFileSync(path.join(outside, "secret"), "s");
  fs.symlinkSync(path.join(outside, "secret"), path.join(d, "link"));
  trackAll(d);
  for (const rel of ["/etc/passwd", "../x", "a/../../x", "link"])
    expect(() => checkSeal(`${sha("s")}  ${rel}\n`, d)).toThrow();
  fs.writeFileSync(path.join(d, "SEAL.sha256"), `${sha("s")}  link\n`);
  const r = run("seal-check.mjs", [path.join(d, "SEAL.sha256"), "--root", d]);
  expect(r.status).toBe(1);
  expect(r.stderr).toContain("symlink");
});

// The recorded nextgen seal, read only. SEAL-NOTE.md documents two kinds of post-seal state: SKILL.md was edited
// after the run, and the five .claude/agents/ files are git-ignored, so a fresh clone lacks them. Every other
// sealed file must still match. The agent files are MISSING in a fresh clone and UNTRACKED where they exist.
test("the recorded nextgen seal: only the post-seal changes in SEAL-NOTE.md differ", () => {
  const exp = path.join(REPO, "skills/experiments/2026-11-21-nextgen-accessibility-ab");
  const { results } = checkSeal(fs.readFileSync(path.join(exp, "SEAL.sha256"), "utf8"), REPO);
  expect(results.length).toBe(38);
  for (const r of results) {
    if (r.rel === "skills/skills/nextgen-accessibility-team/SKILL.md") expect(r.status).toBe("MISMATCH");
    else if (r.rel.startsWith(".claude/agents/")) expect(["MISSING", "UNTRACKED"]).toContain(r.status);
    else expect([r.rel, r.status]).toEqual([r.rel, "OK"]);
  }
});

test("a file that exists but git does not track is UNTRACKED, not OK", () => {
  const d = fresh();
  const git = (...a) => spawnSync("git", ["-C", d, ...a], { encoding: "utf8" });
  git("init", "-q");
  fs.writeFileSync(path.join(d, ".gitignore"), "ignored.md\n");
  fs.writeFileSync(path.join(d, "tracked.md"), "t\n");
  fs.writeFileSync(path.join(d, "ignored.md"), "i\n");
  fs.writeFileSync(path.join(d, "loose.md"), "l\n");
  git("add", ".gitignore", "tracked.md");
  const seal = `${sha("t\n")}  tracked.md\n${sha("i\n")}  ignored.md\n${sha("l\n")}  loose.md\n`;
  const { results, counts } = checkSeal(seal, d);
  expect(results.map((r) => r.status)).toEqual(["OK", "UNTRACKED", "UNTRACKED"]);
  expect(counts.UNTRACKED).toBe(2);
  fs.writeFileSync(path.join(d, "SEAL.sha256"), seal);
  git("add", "SEAL.sha256");
  expect(run("seal-check.mjs", [path.join(d, "SEAL.sha256"), "--root", d]).status).toBe(1);
});

test("a root outside any git work tree fails loudly", () => {
  const d = fresh();
  fs.writeFileSync(path.join(d, "a"), "a");
  expect(() => checkSeal(`${sha("a")}  a\n`, d)).toThrow(/git work tree/);
});
