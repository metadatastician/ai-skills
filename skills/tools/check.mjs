// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Checks for every skill defined in data/: format, family rules, rendering rules, no loss, no drift.
// The manifest rules are specified in src/definitions/SkillFormat/ (checkOk); tools/test/golden.test.mjs tests
// this file against that specification on the golden set in tools/test/golden/.
//
//   bun tools/check.mjs [--root DIR] [--overlay DIR] [--agentskills PATH]
//
// --overlay DIR (or env SKILLS_OVERLAY): optional private overlay. Source texts named by a manifest, and extra
// family rules (families.json), are read from it when present. Without it the checks that need them report
// NOT RUN; they are not counted as passes.
//
// Exit status is 0 when no check fails. A NOT RUN does not fail the run (it is printed and not counted as a pass).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DEFAULT_ROOT, build, loadSkill, manifestText, parseArgs, resolveOverlay, skillDirs } from "./build.mjs";
import { scalar } from "./skillmd.mjs";

const FAMILY_KINDS = {
  seam:["modes", "mandate", "lenses-intro", "lens", "workflows", "outputs", "interaction"],
  "reasoning-engine":["mandate", "foundations", "protocol", "outputs", "output-part"],
};
const SKIP_SOURCE_LINES = new Set(["Instructions", "See less"]);
const ALLOWED_KEYS = new Set(["name", "description", "license", "compatibility", "metadata", "allowed-tools"]);
// Optional third-party cross-check: pass --agentskills PATH (the `agentskills` executable) to enable it. It is a
// command-line flag, not an environment variable, so a stray or inherited environment can never make this tool
// run a program; naming one is an explicit act. AGENTSKILLS_BIN from earlier versions is not read.

// Python-compatible whitespace, so norm() and splitlines() behave as the old checker did.
const WS = "\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const strip = (s) => s.replace(new RegExp(`^[${WS}]+|[${WS}]+$`, "g"), "");
const splitWords = (s) => strip(s).split(new RegExp(`[${WS}]+`)).filter(Boolean);
const NL = /\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/;
const splitlines = (t) => (t === "" ? [] : t.replace(new RegExp(`(${NL.source})$`), "").split(NL));
const norm = (line) => strip(line.replace(new RegExp(`^[#*${WS}-]+`), "").replace(new RegExp(`[${WS}]+`, "g"), " "));

function walk(dir, rel = "") {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? rel + "/" + e.name : e.name;
    if (e.isDirectory()) out.push(...walk(dir, r));
    else out.push(r);
  }
  return out.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

const isExec = (p) => (fs.statSync(p).mode & 0o111) !== 0;

function treeDiff(fresh, actual) {
  if (!fs.existsSync(actual)) return [`${actual} does not exist`];
  const a = new Set(walk(fresh)), b = new Set(walk(actual));
  const diff = [];
  for (const f of a) {
    if (!b.has(f)) diff.push(`missing: ${f}`);
    else if (!fs.readFileSync(path.join(fresh, f)).equals(fs.readFileSync(path.join(actual, f)))) diff.push(`differs: ${f}`);
    else if (isExec(path.join(fresh, f)) !== isExec(path.join(actual, f))) diff.push(`executable bit differs: ${f}`);
  }
  for (const f of b) if (!a.has(f)) diff.push(`unexpected: ${f}`);
  return diff;
}

// ---- native Agent Skills format rules (scalar() lives in skillmd.mjs, shared with the importer) ----
export function formatProblems(skillMd, dirName) {
  const problems = [];
  const lines = skillMd.split("\n");
  if (lines[0] !== "---") return ["SKILL.md must start with a '---' frontmatter delimiter"];
  const close = lines.indexOf("---", 1);
  if (close < 0) return ["frontmatter is not closed by a '---' line"];
  const fm = lines.slice(1, close);
  const top = {};      // key -> {raw, cont:[], meta:{}}
  let cur = null;
  for (const l of fm) {
    if (l.trim() === "" || l.trim().startsWith("#")) continue;
    if (!/^\s/.test(l)) {
      const m = /^([^:\s][^:]*):(?:\s+(.*))?$/.exec(l);
      if (!m) { problems.push(`frontmatter line is not 'key: value': ${JSON.stringify(l)}`); cur = null; continue; }
      if (m[1] in top) problems.push(`duplicate frontmatter key '${m[1]}'`);
      cur = top[m[1]] = { raw: m[2] ?? "", cont: [], meta: {}, order: 0 };
    } else if (cur) {
      const m = /^\s+([^:\s][^:]*):(?:\s+(.*))?$/.exec(l);
      if (m) cur.meta[m[1]] = m[2] ?? "";
      else cur.cont.push(l.trim());
    }
  }
  for (const k of Object.keys(top)) {
    if (!ALLOWED_KEYS.has(k)) problems.push(`unexpected frontmatter key '${k}' (allowed: ${[...ALLOWED_KEYS].join(", ")})`);
  }
  // name
  if (!top.name) problems.push("missing required field 'name'");
  else {
    const r = scalar(top.name.raw);
    const name = r.error || r.nonString ? null : r.value;
    if (name === null) problems.push(`name is not a string${r.error ? ": " + r.error : ""}`);
    else {
      const len = [...name].length;
      if (len < 1 || len > 64) problems.push(`name is ${len} characters (must be 1-64)`);
      if (!/^[\p{Ll}\p{Nd}]+(-[\p{Ll}\p{Nd}]+)*$/u.test(name)) {
        problems.push(`name ${JSON.stringify(name)} must be lowercase letters, digits and single hyphens, not starting or ending with a hyphen`);
      }
      if (name !== dirName) problems.push(`name ${JSON.stringify(name)} does not equal the directory name ${JSON.stringify(dirName)}`);
    }
  }
  // description
  if (!top.description) problems.push("missing required field 'description'");
  else {
    const r = scalar([top.description.raw, ...top.description.cont].join(" "));
    if (r.error || r.nonString) problems.push(`description is not a string${r.error ? ": " + r.error : ""}`);
    else {
      const len = [...r.value].length;
      if (len === 0) problems.push("description is empty");
      if (len > 1024) problems.push(`description is ${len} characters (limit 1024)`);
    }
  }
  // metadata: flat map of string -> string
  if (top.metadata) {
    const md = top.metadata;
    if (md.raw !== "" || md.cont.length) problems.push("metadata must be a map of string keys to string values");
    for (const [k, v] of Object.entries(md.meta)) {
      const r = scalar(v);
      if (r.error || r.nonString || v.trim() === "") problems.push(`metadata.${k} is not a string value (${JSON.stringify(v)}); quote it`);
    }
  }
  return problems;
}

// ---- rendering rules (owner decision 2026-12-03; SkillFormat.Manifest.renderable in src/definitions/) ----
// Without these, render() in build.mjs accepts a manifest and writes a bad skill: "undefined" in an index line,
// or one section's file silently replaced by another, or by SKILL.md itself. Section kinds stay open strings;
// only "lens" has its own index text. The verbatim layout has its own checks in build.mjs and is not covered here.
const placeKey = (p) => p.split(/[\/\\]/).filter((s) => s !== "" && s !== ".").join("/");

export function renderProblems(data) {
  if (data.layout !== undefined) return [];
  if (!Array.isArray(data.sections)) return ["sections must be a list"];
  const problems = [];
  const seen = new Map(); // normalised place -> id of the first section that writes it
  for (const s of data.sections) {
    if (s.place === "core") continue;
    const id = JSON.stringify(s.id);
    const field = s.kind === "lens" ? "question" : "when";
    if (s[field] === undefined || s[field] === null) {
      problems.push(`section ${id}: a reference section of kind ${JSON.stringify(s.kind)} needs "${field}"; without it its line in SKILL.md reads "undefined"`);
    } else if (typeof s[field] !== "string") {
      problems.push(`section ${id}: "${field}" must be a string, got ${JSON.stringify(s[field])}`);
    }
    if (typeof s.place !== "string") continue; // build.mjs refuses a place that is not a string
    const key = placeKey(s.place);
    if (key === "SKILL.md") {
      problems.push(`section ${id}: place ${JSON.stringify(s.place)} names SKILL.md; the build would replace this section's file with SKILL.md itself`);
    }
    if (seen.has(key)) {
      problems.push(`section ${id}: place ${JSON.stringify(s.place)} names the same file as section ${seen.get(key)}; the later body would silently replace the earlier`);
    } else seen.set(key, id);
  }
  return problems;
}

function crossCheck(dir, AGENTSKILLS) {
  // Optional third-party validator. Never counts as a pass unless it actually ran and exited 0.
  if (!AGENTSKILLS) return { line: "agentskills cross-check: NOT AVAILABLE (not run)", problem: null };
  try { fs.accessSync(AGENTSKILLS, fs.constants.X_OK); }
  catch { return { line: "agentskills cross-check: NOT AVAILABLE (not run)", problem: null }; }
  const r = spawnSync(AGENTSKILLS, ["validate", dir], { encoding: "utf8" });
  if (r.error) return { line: `agentskills cross-check: COULD NOT RUN (${r.error.message})`, problem: `agentskills could not run: ${r.error.message}` };
  if (r.status === null) return { line: `agentskills cross-check: KILLED by signal ${r.signal}`, problem: `agentskills killed by ${r.signal}` };
  const text = ((r.stdout ?? "") + (r.stderr ?? "")).trim();
  if (r.status !== 0) return { line: `agentskills cross-check: FAIL (exit ${r.status}) ${text}`, problem: `agentskills validate exit ${r.status}: ${text}` };
  return { line: `agentskills cross-check: ran, exit 0${text ? " - " + text : ""}`, problem: null };
}

// Extra family rules from <overlay>/families.json: an object mapping a family name to a list of section kinds.
function loadFamilies(overlay) {
  const p = overlay && path.join(overlay, "families.json");
  if (!p || !fs.existsSync(p)) return FAMILY_KINDS;
  const extra = JSON.parse(fs.readFileSync(p, "utf8"));
  return { ...FAMILY_KINDS, ...extra };
}

function checkSkill(root, dirName, overlay, families, agentskills) {
  const problems = [];
  let loaded;
  try { loaded = loadSkill(root, dirName); } catch (e) { return [`data/${dirName}: cannot load: ${e.message}`]; }
  const { data, body } = loaded;
  const name = data.name;
  const d = path.join(root, "skills", name);

  // 0. manifest must be canonical JCS (one line, sorted keys, trailing newline)
  const mpath = path.join(root, "data", dirName, "manifest.json");
  let canonical;
  try { canonical = manifestText(data); } catch (e) { problems.push(`manifest.json is not I-JSON: ${e.message}`); }
  if (canonical !== undefined && canonical !== fs.readFileSync(mpath, "utf8")) problems.push("manifest.json is not in canonical JCS form (RFC 8785) with one trailing newline");

  // 0b. rendering rules: the manifest must render without "undefined" text or silently replaced files
  for (const p of renderProblems(data)) problems.push("render: " + p);

  // 1. drift: committed output must equal a fresh render
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "skills-check-"));
  try {
    build(root, tmp);
    const diff = treeDiff(path.join(tmp, name), d);
    if (diff.length) problems.push(`skills/${name} differs from a fresh render: ${JSON.stringify(diff)}`);
  } catch (e) {
    problems.push(`fresh render failed: ${e.message}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  if (!fs.existsSync(path.join(d, "SKILL.md"))) { problems.push(`skills/${name}/SKILL.md does not exist`); return problems; }

  // 2. format rules, natively; third-party validator as optional cross-check
  const skill = fs.readFileSync(path.join(d, "SKILL.md"), "utf8");
  for (const p of formatProblems(skill, path.basename(d))) problems.push("format: " + p);
  const x = crossCheck(d, agentskills);
  console.log("  " + x.line);
  if (x.problem) problems.push(x.problem);

  // 3. family rules
  const kinds = new Set(data.sections.map((s) => s.kind));
  const required = families[data.family];
  if (data.family === undefined) problems.push("family is unassigned, so no family rules can be checked");
  else if (!required) problems.push(`unknown family '${data.family}'`);
  else {
    const missing = required.filter((k) => !kinds.has(k)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (missing.length) problems.push(`family '${data.family}' requires sections: ${JSON.stringify(missing)}`);
  }
  if (!data.description.toLowerCase().includes("use when")) problems.push("description has no 'Use when' trigger");
  const mdFiles = walk(d).filter((f) => f.endsWith(".md"));
  const refs = mdFiles.filter((f) => f !== "SKILL.md");
  for (const ref of refs) if (!skill.includes("`" + ref + "`")) problems.push(`${ref} is never mentioned in SKILL.md`);
  const nlines = skill.split("\n").length - 1;
  if (nlines > 500) problems.push(`SKILL.md is ${nlines} lines (limit 500)`);

  // 4. no loss: every line of the owner's original appears in the output
  let lost = [], nsrc = 0;
  if (data.source) {
    const have = new Set();
    for (const f of mdFiles) for (const l of splitlines(fs.readFileSync(path.join(d, f), "utf8"))) have.add(norm(l));
    have.add(norm(data.description));
    const srcPath = [root, overlay].filter(Boolean).map((b) => path.join(b, data.source)).find((p) => fs.existsSync(p));
    if (!srcPath) console.log(`  no-loss check: NOT RUN (source ${data.source} not found in the root or the overlay${overlay ? "" : "; no overlay given"})`);
    else {
      const src = splitlines(fs.readFileSync(srcPath, "utf8")).slice(1); // line 1 is a comment line, not part of the text
      // Line numbers are 1-based in the source file (its line 1 was dropped above).
      const counted = src.map((l, i) => ({ l, n: i + 2 })).filter(({ l }) => norm(l) && !SKIP_SOURCE_LINES.has(strip(l)));
      nsrc = counted.length;
      lost = counted.filter(({ l }) => !have.has(norm(l)));
      // Report line numbers only, never line text: the source may be a private
      // original from the overlay, and this message can reach CI or shared logs.
      if (lost.length) problems.push(`${lost.length} original lines missing from ${data.source}, at lines ${lost.slice(0, 10).map(({ n }) => n).join(", ")}${lost.length > 10 ? ", …" : ""}`);
    }
  }
  const words = Object.fromEntries(mdFiles.map((f) => [f, splitWords(fs.readFileSync(path.join(d, f), "utf8")).length]));
  const refWords = Object.entries(words).filter(([k]) => k !== "SKILL.md").reduce((a, [, v]) => a + v, 0);
  console.log(`${name}: SKILL.md ${nlines} lines / ${words["SKILL.md"]} words; ${refs.length} reference files / ${refWords} words`
    + (data.source && nsrc ? `; original lines kept ${nsrc - lost.length}/${nsrc}` : ""));
  return problems;
}

function main() {
  const o = parseArgs(process.argv.slice(2), ["root", "overlay", "agentskills"]);
  if (process.env.AGENTSKILLS_BIN) console.log("  note: AGENTSKILLS_BIN is no longer read; pass --agentskills PATH to run the cross-check");
  const root = o.root ?? DEFAULT_ROOT;
  const overlay = resolveOverlay(o);
  const families = loadFamilies(overlay);
  let failed = false;
  const dirs = skillDirs(root);
  if (dirs.length === 0) { console.log("  FAIL: no skills found under data/"); failed = true; }
  for (const dirName of dirs) {
    for (const p of checkSkill(root, dirName, overlay, families, o.agentskills)) { failed = true; console.log("  FAIL:", p); }
  }
  console.log("RESULT:", failed ? "FAIL" : "PASS");
  process.exitCode = failed ? 1 : 0;
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try { main(); } catch (e) { console.log("  FAIL: unexpected error:", e.message); console.log("RESULT: FAIL"); process.exitCode = 1; }
}
