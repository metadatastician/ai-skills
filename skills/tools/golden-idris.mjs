// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// The golden set (tools/test/golden/) as an Idris2 module, so the specification and check.mjs are tested on
// the same cases (roadmap item 3.2).
//
//   bun tools/golden-idris.mjs           write src/definitions/SkillFormat/Golden.idr
//   bun tools/golden-idris.mjs --check   exit 1 when the committed module differs from a fresh render
//
// Each case directory holds manifest.json, expect.json ({"fails":[rule names],"note":text}) and, optionally,
// families.json (an overlay family table). The generated module states, for every case, which rules of
// SkillFormat.Manifest.ruleResults fail, and whether checkOk accepts it; the Idris2 typechecker evaluates both.
// tools/test/golden.test.mjs runs check.mjs on the same cases and fails on any other verdict.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
export const GOLDEN = path.join(TOOLS, "test", "golden");
export const IDRIS_OUT = path.resolve(TOOLS, "..", "..", "src", "definitions", "SkillFormat", "Golden.idr");

// The rule names of SkillFormat.Manifest.ruleResults, in its order. The generated module proves the Idris2
// list has exactly these names, so a rename on either side fails a check.
export const RULES = ["segmentOk", "frontmatterOk", "placeOk", "bodyOk", "familyOk", "hasUseWhen",
  "indexTextOk", "placesDistinct", "noSkillMdPlace"];

const MANIFEST_KEYS = new Set(["name", "family", "version", "title", "subtitle", "description", "source", "sections"]);
const SECTION_KEYS = new Set(["id", "title", "kind", "place", "when", "question", "body"]);

// Parse one golden file; a malformed file is reported by its path, not as a bare SyntaxError.
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); }
  catch (e) { throw new Error(`${file}: ${e.message}`); }
}

export function loadGolden() {
  const dir = path.join(GOLDEN, "cases");
  return fs.readdirSync(dir).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).map((id) => {
    const d = path.join(dir, id);
    const expect = readJson(path.join(d, "expect.json"));
    if (!Array.isArray(expect.fails) || !expect.fails.every((r) => RULES.includes(r))) {
      throw new Error(`golden case ${id}: expect.json fails must list rule names from ${RULES.join(", ")}`);
    }
    if (typeof expect.note !== "string" || expect.note === "") throw new Error(`golden case ${id}: expect.json needs a note`);
    const fam = path.join(d, "families.json");
    return {
      id, dir: d, expect,
      manifest: readJson(path.join(d, "manifest.json")),
      families: fs.existsSync(fam) ? readJson(fam) : null,
    };
  });
}

// An Idris2 string literal. Only printable ASCII is emitted; anything else is refused, not guessed at.
function str(s, what) {
  if (typeof s !== "string") throw new Error(`${what} must be a string, got ${JSON.stringify(s)}`);
  if (!/^[\x20-\x7e]*$/.test(s)) throw new Error(`${what}: only printable ASCII can be generated, got ${JSON.stringify(s)}`);
  return '"' + s.replace(/[\\"]/g, (c) => "\\" + c) + '"';
}
const maybe = (v, what) => (v === undefined ? "Nothing" : `(Just ${str(v, what)})`);
const ident = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

function onlyKeys(obj, allowed, what) {
  for (const k of Object.keys(obj)) if (!allowed.has(k)) throw new Error(`${what}: field ${JSON.stringify(k)} is not modelled by the specification`);
}

// Most cases share most sections and texts, so each distinct section is one named term (sec0, sec1, ...), each
// distinct title, subtitle, description and source one named string (text0, ...), and a manifest uses the names. This keeps the module small: every line of it is scanned by scripts/check-escape-hatches.sh.
function sectionTerm(s, w) {
  onlyKeys(s, SECTION_KEYS, w);
  const place = s.place === "core" ? "Core" : `(Ref ${str(s.place, w + " place")})`;
  return `MkSection ${str(s.id, w + " id")} ${str(s.title, w + " title")} ${str(s.kind, w + " kind")} ${place} ${maybe(s.when, w + " when")} ${maybe(s.question, w + " question")} ${str(s.body, w + " body")}`;
}

function manifestTerm(m, id, secName, textName) {
  onlyKeys(m, MANIFEST_KEYS, `golden case ${id}`);
  if (!Array.isArray(m.sections)) throw new Error(`golden case ${id}: sections must be a list`);
  const names = m.sections.map((s, i) => secName(sectionTerm(s, `golden case ${id} section ${i}`)));
  const t = (v, what) => textName(str(v, `${id} ${what}`));
  const mt = (v, what) => (v === undefined ? "Nothing" : `(Just ${t(v, what)})`);
  return `MkManifest ${str(m.name, id + " name")} ${str(m.family, id + " family")} ${str(m.version, id + " version")} `
    + `${t(m.title, "title")} ${mt(m.subtitle, "subtitle")} ${t(m.description, "description")} ${mt(m.source, "source")}\n`
    + `  [${names.join(", ")}]`;
}

function tableTerm(families, id) {
  if (families === null) return "Family.builtinFamilies";
  const entries = Object.entries(families).map(([f, kinds]) => {
    if (!Array.isArray(kinds)) throw new Error(`golden case ${id}: families.json values must be lists`);
    return `(${str(f, id + " family")}, [${kinds.map((k) => str(k, id + " kind")).join(", ")}])`;
  });
  return `(withOverlay [${entries.join(", ")}] Family.builtinFamilies)`;
}

export function renderIdris(cases = loadGolden()) {
  const out = [
    "-- SPDX-License-Identifier: MPL-2.0",
    "-- Copyright (c) Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>",
    "-- GENERATED by skills/tools/golden-idris.mjs from skills/tools/test/golden/. Do not edit by hand:",
    "-- edit the golden set and run `bun skills/tools/golden-idris.mjs`. tools/test/golden.test.mjs fails when",
    "-- this file differs from a fresh render.",
    "||| The golden set of skill manifests (roadmap item 3.2). For each case:",
    "||| the rules of `ruleResults` it breaks, and the verdict of `checkOk`.",
    "||| check.mjs is tested on the same cases by tools/test/golden.test.mjs.",
    "module SkillFormat.Golden",
    "",
    "-- Data.List and SkillFormat.Text are imported so the rules can reduce here: Idris2 evaluates only",
    "-- names visible in this module.",
    "import Data.List",
    "import SkillFormat.Text",
    "import SkillFormat.Frontmatter",
    "import SkillFormat.Family",
    "import SkillFormat.Manifest",
    "",
    "%default total",
  ];
  const first = cases[0];
  const sectionNames = new Map(); // section term -> its name
  const secName = (term) => {
    if (!sectionNames.has(term)) sectionNames.set(term, `sec${sectionNames.size}`);
    return sectionNames.get(term);
  };
  const texts = new Map(); // string literal -> its name
  const textName = (lit) => {
    if (!texts.has(lit)) texts.set(lit, `text${texts.size}`);
    return texts.get(lit);
  };
  const body = [];
  for (const c of cases) {
    const n = ident(c.id);
    const table = tableTerm(c.families, c.id);
    const fails = "[" + c.expect.fails.map((r) => str(r, "rule")).join(", ") + "]";
    body.push(
      "",
      `||| ${c.id}: ${c.expect.note}`,
      "public export",
      `${n} : Manifest`,
      `${n} =\n  ${manifestTerm(c.manifest, c.id, secName, textName)}`,
      "export",
      `${n}Fails : failingRules Frontmatter.asciiClass ${table} Golden.${n} = ${fails}`,
      `${n}Fails = Refl`,
      "export",
      `${n}Verdict : checkOk Frontmatter.asciiClass ${table} Golden.${n} = ${c.expect.fails.length === 0 ? "True" : "False"}`,
      `${n}Verdict = Refl`,
    );
  }
  out.push("", "-- The distinct texts and sections of the golden manifests.");
  for (const [lit, name] of texts) out.push("public export", `${name} : String`, `${name} = ${lit}`);
  for (const [term, name] of sectionNames) out.push("public export", `${name} : Section`, `${name} = ${term}`);
  out.push(...body);
  out.push(
    "",
    "||| The rule names agree with RULES in skills/tools/golden-idris.mjs.",
    "export",
    `ruleNames : map Builtin.fst (ruleResults Frontmatter.asciiClass Family.builtinFamilies Golden.${ident(first.id)})`,
    `          = [${RULES.map((r) => str(r, "rule")).join(", ")}]`,
    "ruleNames = Refl",
    "",
  );
  return out.join("\n");
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length === 1 && args[0] !== "--check")) throw new Error("usage: [--check]");
    const fresh = renderIdris();
    if (args[0] === "--check") {
      const have = fs.existsSync(IDRIS_OUT) ? fs.readFileSync(IDRIS_OUT, "utf8") : null;
      if (have !== fresh) { console.log(`FAIL: ${IDRIS_OUT} differs from a fresh render; run bun skills/tools/golden-idris.mjs`); process.exitCode = 1; }
      else console.log("PASS: Golden.idr matches the golden set");
    } else {
      fs.writeFileSync(IDRIS_OUT, fresh);
      console.log("wrote", IDRIS_OUT);
    }
  } catch (e) {
    console.error("golden-idris failed:", e.message);
    process.exitCode = 1;
  }
}
