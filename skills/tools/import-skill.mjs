// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Importer for any hand-written skill directory: <skill>/SKILL.md plus every other file under it
// (references/, agents/, assets/, evals/, scripts/, PROVENANCE.md, ...) -> data/<name>/ in the "verbatim"
// layout, which build.mjs renders back byte for byte.
//
//   bun tools/import-skill.mjs <skill-dir> [--root DIR]
//
// --root: project root that receives data/<name>/ (default: parent of tools/). <name> is the frontmatter name,
// which must equal the directory name of <skill-dir>.
//
// What it writes:
//   data/<name>/manifest.json   canonical JCS (RFC 8785), one line, trailing newline
//   data/<name>/sections/<id>.md  one file per part of SKILL.md (the text before the first "## " heading, then
//                                 one per "## " heading, never split inside a fenced code block)
//   data/<name>/sections/<id><ext> one file per other file of the skill, keeping its extension
//
// Section kinds are structural only ("preamble", "section", "file"). The family is taken from metadata.family
// in the frontmatter when present and is otherwise left out (unassigned); the importer never invents one.
//
// It refuses, loudly and before writing anything: a symlink anywhere in the skill tree, anything that is not a
// regular file or directory, an empty directory, a file or file name that is not valid UTF-8, a file name with a
// control character or backslash, a frontmatter name that is unsafe or differs from the directory name, a
// destination that already exists or lies outside the root, and any input whose render is not byte-identical
// to the original (checked in memory before writing).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_ROOT, executables, manifestText, render } from "./build.mjs";
import { assertSegment, resolveInside } from "./contain.mjs";
import { decodeUtf8, firstH1, frontmatterFields, splitFrontmatter, splitSections } from "./skillmd.mjs";

const NAME = /^[\p{Ll}\p{Nd}]+(-[\p{Ll}\p{Nd}]+)*$/u;
const byCodeUnit = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Every file below dir, as { rel, text, exec }, sorted by path; exec is true when any execute bit is set. Nothing is followed; anything unusual is refused.
export function readTree(dir) {
  const out = [];
  const rec = (abs, rel) => {
    const names = fs.readdirSync(abs).sort(byCodeUnit);
    if (rel && names.length === 0) throw new Error(`empty directory ${rel}/ would not survive the round trip`);
    for (const n of names) {
      if (n.includes("�") || /[\x00-\x1f\x7f\\]/.test(n)) throw new Error(`unsupported file name ${JSON.stringify(n)} in ${rel || "."}`);
      const r = rel ? rel + "/" + n : n;
      const p = path.join(abs, n);
      const st = fs.lstatSync(p);
      if (st.isSymbolicLink()) throw new Error(`refusing symlink ${r}`);
      if (st.isDirectory()) rec(p, r);
      else if (st.isFile()) out.push({ rel: r, text: decodeUtf8(fs.readFileSync(p), r), exec: (st.mode & 0o111) !== 0 });
      else throw new Error(`refusing ${r}: not a regular file or directory`);
    }
  };
  rec(dir, "");
  return out;
}

const slug = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");

// Pure: the files of one skill -> { manifest, bodies } (bodies maps a sections/ file name to its text).
export function importSkill(tree, dirName) {
  const main = tree.find((f) => f.rel === "SKILL.md");
  if (!main) throw new Error("no SKILL.md at the top of the skill directory");
  if (main.exec) throw new Error("SKILL.md is executable, which is not supported");
  const { frontmatter, body } = splitFrontmatter(main.text);
  const fields = frontmatterFields(frontmatter);
  if (fields.name === undefined) throw new Error("frontmatter has no name");
  if (fields.description === undefined) throw new Error("frontmatter has no description");
  assertSegment(fields.name, "frontmatter name");
  if (!NAME.test(fields.name)) throw new Error(`frontmatter name ${JSON.stringify(fields.name)} is not lowercase letters, digits and single hyphens`);
  if (fields.name !== dirName) throw new Error(`frontmatter name ${JSON.stringify(fields.name)} does not equal the directory name ${JSON.stringify(dirName)}`);

  const used = new Set();
  const uniq = (base) => { let id = base || "section", n = 2; while (used.has(id)) id = `${base || "section"}-${n++}`; used.add(id); return id; };
  const sections = [], bodies = Object.create(null);
  splitSections(body).forEach((text, i) => {
    if (i === 0 && text === "") return;
    const heading = i === 0 ? null : /^## (.*)/.exec(text)[1];
    const id = uniq(i === 0 ? "preamble" : slug(heading));
    const s = { id, title: i === 0 ? (firstH1(text) ?? "") : heading, kind: i === 0 ? "preamble" : "section", place: "SKILL.md", body: id + ".md" };
    bodies[s.body] = text;
    sections.push(s);
  });
  for (const f of tree) {
    if (f.rel === "SKILL.md") continue;
    const id = uniq(slug(f.rel.replace(/\.[^./]*$/, "")));
    const s = { id, title: f.rel, kind: "file", place: f.rel, body: id + path.posix.extname(f.rel) };
    if (f.exec) s.executable = true;
    bodies[s.body] = f.text;
    sections.push(s);
  }

  // Most file systems limit one path component to 255 bytes; a generated name must fit before anything is written.
  for (const s of sections) {
    if (Buffer.byteLength(s.body) > 255) throw new Error(`section file name for ${s.title} would be longer than 255 bytes`);
  }

  const manifest = { layout: "verbatim", name: fields.name, description: fields.description, frontmatter, sections };
  for (const k of ["version", "family"]) if (fields[k] !== undefined) manifest[k] = fields[k];
  const title = firstH1(body);
  if (title !== undefined) manifest.title = title;

  // Prove the round trip in memory before anything is written. Same render as build.mjs, through JSON, so the
  // manifest as it will be stored is what is checked.
  const stored = JSON.parse(manifestText(manifest));
  const files = render(stored, (s) => bodies[s.body]);
  const want = Object.assign(Object.create(null), Object.fromEntries(tree.map((f) => [f.rel, f.text])));
  const keys = [...new Set([...Object.keys(files), ...Object.keys(want)])].sort(byCodeUnit);
  const bad = keys.filter((k) => files[k] !== want[k]);
  if (bad.length) throw new Error(`render is not byte-identical to the original: ${JSON.stringify(bad)}`);
  const exec = executables(stored);
  const badX = tree.filter((f) => f.rel !== "SKILL.md" && Boolean(f.exec) !== exec.has(f.rel)).map((f) => f.rel);
  if (badX.length) throw new Error(`executable bit would not survive the round trip: ${JSON.stringify(badX)}`);
  return { manifest: stored, bodies };
}

// Read <src>, write <root>/data/<name>/. Returns the destination. Everything is written into a hidden staging
// directory beside it and renamed into place only when complete, so a failure never leaves a partial
// destination behind (the staging directory is removed; build.mjs ignores hidden directories under data/).
export function importDir(src, root) {
  const real = fs.realpathSync(src);
  if (!fs.statSync(real).isDirectory()) throw new Error(`not a directory: ${src}`);
  const dirName = path.basename(real);
  const { manifest, bodies } = importSkill(readTree(real), dirName);
  const dst = resolveInside(root, "data/" + manifest.name);
  if (fs.existsSync(dst)) throw new Error(`destination already exists: ${dst}`);
  const dataDir = resolveInside(root, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const stage = fs.mkdtempSync(path.join(dataDir, `.import-${manifest.name}-`));
  try {
    const secDir = path.join(stage, "sections");
    fs.mkdirSync(secDir);
    for (const [f, text] of Object.entries(bodies)) fs.writeFileSync(path.join(secDir, assertSegment(f, "section file")), text, "utf8");
    fs.writeFileSync(path.join(stage, "manifest.json"), manifestText(manifest), "utf8");
    if (fs.existsSync(dst)) throw new Error(`destination already exists: ${dst}`);
    fs.renameSync(stage, dst);
  } catch (e) {
    fs.rmSync(stage, { recursive: true, force: true });
    throw e;
  }
  return { dst, manifest };
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const args = process.argv.slice(2);
    let root = DEFAULT_ROOT, src;
    for (let i = 0; i < args.length; i++) {
      if (args[i] === "--root" && i + 1 < args.length) root = path.resolve(args[++i]);
      else if (!args[i].startsWith("--") && src === undefined) src = args[i];
      else throw new Error("usage: import-skill.mjs <skill-dir> [--root DIR]");
    }
    if (src === undefined) throw new Error("usage: import-skill.mjs <skill-dir> [--root DIR]");
    const { dst, manifest } = importDir(src, root);
    console.log(`wrote ${dst} with ${manifest.sections.length} sections (family ${manifest.family ?? "unassigned"})`);
  } catch (e) {
    console.error("import failed:", e.message);
    process.exitCode = 1;
  }
}
