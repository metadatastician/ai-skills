// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Render data/<name>/manifest.json + data/<name>/sections/*.md into
// skills/<name>/SKILL.md plus reference files.
//
//   bun tools/build.mjs [--root DIR] [--out DIR]
//
// --root: project root holding data/ (default: parent of tools/)
// --out:  directory that receives <name>/ (default: <root>/skills)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assertSegment, resolveInside } from "./contain.mjs";
import { decodeUtf8, firstH1, frontmatterFields, splitFrontmatter } from "./skillmd.mjs";

export const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- canonical JSON (RFC 8785, JCS) for I-JSON data: strings, arrays, objects ----
const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;

export function canonicalize(v) {
  if (v === null || typeof v === "boolean") return JSON.stringify(v);
  if (typeof v === "string") {
    if (LONE_SURROGATE.test(v)) throw new Error("not I-JSON: lone surrogate in string");
    return JSON.stringify(v); // ECMAScript string escaping is exactly what JCS prescribes
  }
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("not I-JSON: non-finite number");
    return JSON.stringify(v); // ECMAScript number serialisation is what JCS prescribes
  }
  if (Array.isArray(v)) return "[" + v.map(canonicalize).join(",") + "]";
  if (typeof v === "object") {
    // default sort compares UTF-16 code units, as JCS requires
    return "{" + Object.keys(v).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((k) => canonicalize(k) + ":" + canonicalize(v[k])).join(",") + "}";
  }
  throw new Error("not JSON: " + typeof v);
}

export const manifestText = (m) => canonicalize(m) + "\n";

// ---- YAML scalar emission for the frontmatter (templated, no YAML library) ----
// Mirrors what PyYAML's safe_dump chose for these values: plain scalar when that is
// unambiguous, single-quoted when plain would be read back as something else.
function yamlScalar(s) {
  if (typeof s !== "string") throw new Error("frontmatter values must be strings");
  const needsDouble = /[\x00-\x08\x0b-\x1f\x7f\u0085\u2028\u2029\ufeff\n\r\t]/.test(s);
  if (needsDouble) return JSON.stringify(s); // JSON strings are valid YAML double-quoted scalars
  const plainOk =
    s !== "" &&
    !/^[-?:,\[\]{}#&*!|>'"%@`\s]/.test(s) &&
    !/\s$/.test(s) &&
    !/: |:$| #/.test(s) &&
    !/^(true|false|yes|no|on|off|y|n|null|~)$/i.test(s) &&
    !/^[-+]?(\.[0-9]+|[0-9][0-9_]*(\.[0-9_]*)?)([eE][-+]?[0-9]+)?$/.test(s) &&
    !/^[-+]?(0x[0-9a-fA-F_]+|0o?[0-7_]+|0b[01_]+|\.(inf|nan)|[0-9]+(:[0-5]?[0-9])+(\.[0-9]*)?)$/i.test(s) &&
    !/^\d{4}-\d\d-\d\d([Tt ].*)?$/.test(s) &&
    !/^(=|<<)$/.test(s);
  return plainOk ? s : "'" + s.replace(/'/g, "''") + "'";
}

// Only the one-line case is needed here; a longer value would be folded by YAML at width 80.
// PyYAML was run with width=10000, so nothing folded below that. Refuse rather than guess.
function fmLine(key, value, indent = "") {
  const t = yamlScalar(value);
  if (t.length + key.length > 9000) throw new Error(`frontmatter value for ${key} too long to emit`);
  return `${indent}${key}: ${t}`;
}

// Layout "verbatim": a hand-written SKILL.md carried as data by import-skill.mjs. The frontmatter is kept as
// text; the body is the sections whose place is "SKILL.md", in order; every other file of the skill is one
// section whose place is its path. Every place is a real path, so no file name is reserved ("core" is a file
// here; it is the core marker only in the original layout). Nothing is added or reflowed, so the output is the original byte for byte. The parsed fields in the
// manifest must agree with the frontmatter text, so the two can never drift apart silently.
function renderVerbatim(data, body) {
  if (typeof data.frontmatter !== "string") throw new Error("verbatim layout needs a frontmatter string");
  if (!(data.frontmatter === "" || data.frontmatter.endsWith("\n"))) throw new Error("frontmatter must end with a newline");
  if (data.frontmatter.split("\n").includes("---")) throw new Error("frontmatter must not contain a '---' line");
  const got = frontmatterFields(data.frontmatter);
  for (const k of ["name", "description", "version", "family"]) {
    if (got[k] !== data[k]) throw new Error(`manifest ${k} ${JSON.stringify(data[k])} does not match the frontmatter (${JSON.stringify(got[k])})`);
  }
  const files = Object.create(null); // file names from data are keys: no inherited names (constructor, __proto__)
  let skill = "---\n" + data.frontmatter + "---\n";
  for (const s of data.sections) {
    const text = body(s);
    // A title is derived data (its "## " heading, the first "# " heading of the text before any "## ", or the
    // file path), so it must still match what it was derived from.
    const want = s.place !== "SKILL.md" ? s.place : text.startsWith("## ") ? /^## (.*)/.exec(text)[1] : (firstH1(text) ?? "");
    if (s.title !== want) throw new Error(`section ${s.id}: title ${JSON.stringify(s.title)} does not match ${JSON.stringify(want)}`);
    if (s.place === "SKILL.md") { skill += text; continue; }
    if (Object.hasOwn(files, s.place)) throw new Error(`section ${s.id}: place ${JSON.stringify(s.place)} is used twice`);
    files[s.place] = text;
  }
  if (firstH1(splitFrontmatter(skill).body) !== data.title) throw new Error(`manifest title ${JSON.stringify(data.title)} does not match the first '# ' heading`);
  files["SKILL.md"] = skill;
  return files;
}

// Places of the verbatim file sections marked executable. "executable" is either absent or true, and only on a
// file section: SKILL.md itself is never executable.
export function executables(data) {
  const out = new Set();
  if (data.layout !== "verbatim") return out;
  for (const s of data.sections) {
    if (s.executable === undefined) continue;
    if (s.executable !== true || s.place === "SKILL.md") throw new Error(`section ${s.id}: executable must be absent or true, and only on a file section`);
    out.add(s.place);
  }
  return out;
}

export function render(data, body) {
  if (data.layout === "verbatim") return renderVerbatim(data, body);
  if (data.layout !== undefined) throw new Error(`unknown layout ${JSON.stringify(data.layout)}`);
  const files = Object.create(null); // file names from data are keys: no inherited names (constructor, __proto__)
  const fm = [
    "---",
    fmLine("name", data.name),
    fmLine("description", data.description),
    "metadata:",
    fmLine("version", String(data.version), "  "),
    fmLine("family", data.family, "  "),
    // Kept byte-identical to the output the YAML-based build produced; see the report.
    fmLine("generated-from", `data/${data.name}/manifest.json`, "  "),
    "---",
  ];
  const out = [...fm, "", "# " + data.title, ""];
  if (data.subtitle) out.push(data.subtitle, "");
  for (const s of data.sections) {
    const text = body(s);
    if (s.place === "core") {
      out.push(text.replace(/\s+$/, ""), "");
      if (s.kind === "lenses-intro") {
        out.push("Each lens has its own reference file. Read a lens file before applying that lens.", "");
      }
    } else if (s.kind === "lens") {
      files[s.place] = text;
      out.push(`- **${s.title}** — ${s.question} Read \`${s.place}\`.`);
    } else {
      files[s.place] = text;
      out.push("", `## ${s.title}`, "", `Read \`${s.place}\` ${s.when}.`, "");
    }
  }
  files["SKILL.md"] = out.join("\n").replace(/\n{3,}/g, "\n\n").replace(/\s+$/, "") + "\n";
  return files;
}

export function loadSkill(root, dirName) {
  const dir = path.join(root, "data", dirName);
  const data = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  // A body is a plain file name inside sections/, never a symlink, and strict UTF-8. Its extension is .md, except
  // that in the verbatim layout it is the extension of its place (an .svg asset, a .json eval, ...).
  const body = (s) => {
    const ext = data.layout === "verbatim" && typeof s.place === "string" ? path.posix.extname(s.place) : ".md";
    if (typeof s.body !== "string" || s.body.startsWith(".") || /[\/\\\0]/.test(s.body) || path.extname(s.body) !== ext) {
      throw new Error(`section ${s.id}: body must be a plain ${ext || "extensionless"} file name, got ${JSON.stringify(s.body)}`);
    }
    const p = path.join(dir, "sections", s.body);
    if (fs.lstatSync(p).isSymbolicLink()) throw new Error(`section ${s.id}: refusing to read symlink ${p}`);
    return decodeUtf8(fs.readFileSync(p), `section body ${s.body}`);
  };
  return { data, body };
}

export function skillDirs(root) {
  const base = path.join(root, "data");
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true })
    // Hidden directories (an importer staging directory left by a killed process) are never skills.
    .filter((e) => e.isDirectory() && !e.name.startsWith(".") && fs.existsSync(path.join(base, e.name, "manifest.json")))
    .map((e) => e.name).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

// Two phases, so a bad manifest stops the build before anything is deleted or written: first render every skill
// and resolve every output path (name = one plain segment; each file path relative, below the skill directory,
// through no symlink), then delete and write.
export function build(root, outroot) {
  fs.mkdirSync(outroot, { recursive: true });
  const plan = [];
  for (const dirName of skillDirs(root)) {
    const { data, body } = loadSkill(root, dirName);
    assertSegment(data.name, `data/${dirName}: manifest name`);
    const skillDir = resolveInside(outroot, data.name);
    const exec = executables(data);
    const files = Object.entries(render(data, body)).map(([rel, text]) => {
      try { return [resolveInside(outroot, rel, data.name), text, exec.has(rel)]; }
      catch (e) { throw new Error(`data/${dirName}: section place ${JSON.stringify(rel)}: ${e.message}`); }
    });
    // Two places that resolve to one file ("a/b.md" and "a//b.md") would let one silently overwrite the other.
    const seen = new Set();
    for (const [p] of files) { if (seen.has(p)) throw new Error(`data/${dirName}: two sections write ${p}`); seen.add(p); }
    plan.push({ name: data.name, skillDir, files });
  }
  for (const { skillDir, files } of plan) {
    fs.rmSync(skillDir, { recursive: true, force: true });
    for (const [p, text, x] of files) {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, text, "utf8");
      if (x) fs.chmodSync(p, 0o755);
    }
  }
  return plan.map((p) => p.name);
}

// Optional private overlay: a directory that mirrors this tree (originals/, names.txt, families.json, ...).
// Chosen by --overlay DIR or the SKILLS_OVERLAY environment variable. Returns null when neither is set;
// throws when one is set but is not a directory, so a mistyped path is never silently ignored.
export function resolveOverlay(opts = {}) {
  const raw = opts.overlay ?? process.env.SKILLS_OVERLAY;
  if (raw === undefined || raw === "") return null;
  const dir = path.resolve(raw);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`overlay is not a directory: ${dir}`);
  return dir;
}

export function parseArgs(argv, known) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--") || !known.includes(a.slice(2)) || i + 1 >= argv.length) {
      throw new Error(`usage: [${known.map((k) => "--" + k + " DIR").join("] [")}]`);
    }
    opts[a.slice(2)] = path.resolve(argv[++i]);
  }
  return opts;
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const o = parseArgs(process.argv.slice(2), ["root", "out"]);
    const root = o.root ?? DEFAULT_ROOT;
    console.log("built:", build(root, o.out ?? path.join(root, "skills")).join(", "));
  } catch (e) {
    console.error("build failed:", e.message);
    process.exitCode = 1;
  }
}
