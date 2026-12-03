// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Checks an experiment's seal: every file listed in a SEAL.sha256 (sha256sum format) against its hash.
//
//   bun skills/tools/seal-check.mjs <SEAL.sha256> [--root DIR]
//
// Paths in the seal are relative to --root (default: the repository root). It only reads. Each line prints
// OK, MISMATCH, MISSING or UNTRACKED, then the counts. A file that exists but git does not track (untracked or
// git-ignored) is UNTRACKED, never OK: a fresh clone would not have it. Exit status is 0 only when every listed
// file is OK; a malformed line, an empty seal, a root outside a git work tree, an absolute path, a ".." segment
// or a symlink below the root fails loudly (exit 1).
// This is the pre-run gate of PROTOCOL-TEMPLATE.adoc rule 2.3; it does not run an experiment.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveInside } from "./contain.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const LINE = /^([0-9a-f]{64}) [ *](.+)$/;

// Parse a seal text into [{hash, rel}], or throw on the first malformed line.
export function parseSeal(text) {
  const entries = [];
  text.split("\n").forEach((line, i) => {
    if (line === "") return;
    const m = LINE.exec(line);
    if (!m) throw new Error(`seal line ${i + 1} is not "<sha256>  <path>": ${JSON.stringify(line.slice(0, 120))}`);
    entries.push({ hash: m[1], rel: m[2] });
  });
  if (entries.length === 0) throw new Error("seal lists no files");
  return entries;
}

// Paths git tracks below root, relative to root. Throws when root is not inside a git work tree.
function trackedFiles(root) {
  const r = spawnSync("git", ["-C", root, "ls-files", "-z", "--cached"], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`root is not inside a git work tree: ${root}${r.stderr ? " (" + r.stderr.trim() + ")" : ""}`);
  return new Set(r.stdout.split("\0").filter(Boolean));
}

// Check every entry under root. Returns {results: [{rel, status, actual?}], counts}.
export function checkSeal(text, root) {
  const entries = parseSeal(text);
  const tracked = trackedFiles(root);
  const results = entries.map(({ hash, rel }) => {
    const abs = resolveInside(root, rel); // throws on absolute, "..", NUL or a symlink below root
    let st;
    try { st = fs.statSync(abs); } catch (e) { if (e.code === "ENOENT") return { rel, status: "MISSING" }; throw e; }
    if (!st.isFile()) throw new Error(`not a regular file: ${rel}`);
    if (!tracked.has(path.posix.normalize(rel.split(/[\\/]+/).join("/")))) return { rel, status: "UNTRACKED" };
    const actual = crypto.createHash("sha256").update(fs.readFileSync(abs)).digest("hex");
    return actual === hash ? { rel, status: "OK" } : { rel, status: "MISMATCH", actual };
  });
  const counts = { OK: 0, MISMATCH: 0, MISSING: 0, UNTRACKED: 0 };
  for (const r of results) counts[r.status]++;
  return { results, counts };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  let root = REPO_ROOT, seal;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--root") root = args[++i];
    else if (!seal) seal = args[i];
    else { seal = undefined; break; }
  }
  if (!seal || !root) { console.error("usage: bun seal-check.mjs <SEAL.sha256> [--root DIR]"); process.exit(2); }
  try {
    const { results, counts } = checkSeal(fs.readFileSync(seal, "utf8"), root);
    for (const r of results) console.log(`${r.status.padEnd(9)} ${r.rel}`);
    console.log(`seal ${seal}: ${counts.OK} OK, ${counts.MISMATCH} MISMATCH, ${counts.MISSING} MISSING, ${counts.UNTRACKED} UNTRACKED, of ${results.length}`);
    process.exit(counts.OK === results.length ? 0 : 1);
  } catch (e) {
    console.error("seal-check: " + e.message);
    process.exit(1);
  }
}
