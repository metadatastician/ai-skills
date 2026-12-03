// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Roadmap 2.1: import-skill.mjs turns any hand-written skill into data/<name>/ and build.mjs renders it back
// byte for byte. The real hand-written skills are the fixtures; each is copied into a temporary root, so the
// repository's own data/ and skills/ are never touched. Hostile input must fail loudly and write nothing.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { build, canonicalize } from "../build.mjs";
import { importSkill, readTree } from "../import-skill.mjs";
import { frontmatterFields } from "../skillmd.mjs";
import { formatProblems } from "../check.mjs";
import { SKILLS, run, tmp, rm } from "./util.mjs";

const HAND_WRITTEN = ["hermaneut", "katamorphe", "master-detective", "deal-craft", "nextgen-accessibility-team",
  "origami-designer", "proof-craft", "tropos", "trope-voker"];

// Every file under dir, as relative path -> raw bytes.
function bytes(dir) {
  const out = {};
  const rec = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? rel + "/" + e.name : e.name;
      if (e.isDirectory()) rec(path.join(d, e.name), r); else out[r] = fs.readFileSync(path.join(d, e.name));
    }
  };
  rec(dir, "");
  return out;
}

function sameBytes(a, b) {
  const x = bytes(a), y = bytes(b);
  const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].sort();
  return keys.filter((k) => !x[k] || !y[k] || !x[k].equals(y[k]));
}

// Copy a skill into <root>/in/<name>, import it with the CLI into <root>/data, render into <root>/out.
function roundTrip(name) {
  const root = tmp("import-skill-");
  const src = path.join(root, "in", name);
  fs.cpSync(path.join(SKILLS, "skills", name), src, { recursive: true });
  const r = run("import-skill.mjs", [src, "--root", root]);
  return { root, src, r };
}

for (const name of HAND_WRITTEN) {
  test(`round trip is byte-identical: ${name}`, () => {
    const { root, src, r } = roundTrip(name);
    try {
      assert.equal(r.status, 0, r.out);
      const mtext = fs.readFileSync(path.join(root, "data", name, "manifest.json"), "utf8");
      assert.equal(mtext, canonicalize(JSON.parse(mtext)) + "\n", "manifest is not canonical JCS with one trailing newline");
      assert.equal(mtext.indexOf("\n"), mtext.length - 1, "manifest is not one line");
      const m = JSON.parse(mtext);
      assert.equal(m.layout, "verbatim");
      assert.equal(m.name, name);
      for (const s of m.sections) assert.ok(fs.existsSync(path.join(root, "data", name, "sections", s.body)), s.body);
      const out = path.join(root, "out");
      assert.deepEqual(build(root, out), [name]);
      assert.deepEqual(sameBytes(src, path.join(out, name)), [], "rendered tree differs from the original");
    } finally { rm(root); }
  });
}

test("seam-architect (legacy layout) still renders exactly what is committed", () => {
  const root = tmp("import-skill-seam-");
  try {
    fs.cpSync(path.join(SKILLS, "data"), path.join(root, "data"), { recursive: true });
    build(root, path.join(root, "out"));
    assert.deepEqual(sameBytes(path.join(SKILLS, "skills", "seam-architect"), path.join(root, "out", "seam-architect")), []);
  } finally { rm(root); }
});

test("family is read from metadata.family, never invented", () => {
  const tree = [{ rel: "SKILL.md", text: "---\nname: demo\ndescription: Use when testing.\nmetadata:\n  family: seam\n---\n\n# Demo\n" }];
  assert.equal(importSkill(tree, "demo").manifest.family, "seam");
  const bare = [{ rel: "SKILL.md", text: "---\nname: demo\ndescription: Use when testing.\n---\n\n# Demo\n" }];
  assert.ok(!("family" in importSkill(bare, "demo").manifest));
});

test("a '## ' line inside a fenced code block does not start a section", () => {
  const text = "---\nname: demo\ndescription: d\n---\n# T\n\n## A\n\n```md\n## not a heading\n```\n\n## B\nend";
  const { manifest } = importSkill([{ rel: "SKILL.md", text }], "demo");
  assert.deepEqual(manifest.sections.map((s) => s.title), ["T", "A", "B"]);
});

// ---- hostile input: fails loudly, writes nothing
function hostile(setup) {
  const root = tmp("import-hostile-"), outside = tmp("import-outside-");
  const src = path.join(root, "in", "demo");
  fs.mkdirSync(src, { recursive: true });
  fs.writeFileSync(path.join(src, "SKILL.md"), "---\nname: demo\ndescription: Use when testing.\n---\n\n# Demo\n");
  fs.writeFileSync(path.join(outside, "secret.md"), "outside the tree\n");
  setup({ root, src, outside });
  const r = run("import-skill.mjs", [src, "--root", root]);
  const wrote = fs.existsSync(path.join(root, "data"));
  rm(root); rm(outside);
  return { r, wrote };
}
const refused = ({ r, wrote }, pattern) => {
  assert.notEqual(r.status, 0, r.out);
  assert.match(r.out, pattern);
  assert.ok(!wrote, "data/ was written for refused input");
};

test("refuses a file symlink pointing out of the tree", () => refused(hostile(({ src, outside }) => {
  fs.mkdirSync(path.join(src, "references"));
  fs.symlinkSync(path.join(outside, "secret.md"), path.join(src, "references", "x.md"));
}), /refusing symlink references\/x\.md/));

test("refuses a directory symlink pointing out of the tree", () => refused(hostile(({ src, outside }) => {
  fs.symlinkSync(outside, path.join(src, "references"));
}), /refusing symlink references/));

test("refuses a non-UTF-8 reference file", () => refused(hostile(({ src }) => {
  fs.mkdirSync(path.join(src, "assets"));
  fs.writeFileSync(path.join(src, "assets", "x.svg"), Buffer.from([0x3c, 0xff, 0xfe, 0x3e]));
}), /assets\/x\.svg is not valid UTF-8/));

test("refuses a non-UTF-8 SKILL.md", () => refused(hostile(({ src }) => {
  fs.writeFileSync(path.join(src, "SKILL.md"), Buffer.concat([Buffer.from("---\nname: demo\ndescription: d\n---\n"), Buffer.from([0xc3, 0x28])]));
}), /SKILL\.md is not valid UTF-8/));

test("refuses a frontmatter name that tries to escape", () => refused(hostile(({ src }) => {
  fs.writeFileSync(path.join(src, "SKILL.md"), "---\nname: ../../evil\ndescription: d\n---\n");
}), /frontmatter name/));

test("refuses a name that differs from the directory", () => refused(hostile(({ src }) => {
  fs.writeFileSync(path.join(src, "SKILL.md"), "---\nname: other\ndescription: d\n---\n");
}), /does not equal the directory name/));

test("refuses an empty directory (it would not survive the round trip)", () => refused(hostile(({ src }) => {
  fs.mkdirSync(path.join(src, "agents"));
}), /empty directory agents/));

test("refuses a CRLF frontmatter delimiter and a missing frontmatter", () => {
  refused(hostile(({ src }) => fs.writeFileSync(path.join(src, "SKILL.md"), "---\r\nname: demo\r\n---\r\n")), /LF/);
  refused(hostile(({ src }) => fs.writeFileSync(path.join(src, "SKILL.md"), "# no frontmatter\n")), /must start with a '---' line/);
});

test("refuses a destination that reaches outside the root through a symlink", () => {
  const root = tmp("import-hostile-"), outside = tmp("import-outside-");
  try {
    const src = path.join(root, "in", "demo");
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, "SKILL.md"), "---\nname: demo\ndescription: d\n---\n");
    fs.symlinkSync(outside, path.join(root, "data"));
    const r = run("import-skill.mjs", [src, "--root", root]);
    assert.notEqual(r.status, 0, r.out);
    assert.deepEqual(fs.readdirSync(outside), [], "files were written through the symlink");
  } finally { rm(root); rm(outside); }
});

test("refuses to overwrite an existing data directory", () => {
  const root = tmp("import-hostile-");
  try {
    const src = path.join(root, "in", "demo");
    fs.mkdirSync(src, { recursive: true });
    fs.writeFileSync(path.join(src, "SKILL.md"), "---\nname: demo\ndescription: d\n---\n");
    fs.mkdirSync(path.join(root, "data", "demo"), { recursive: true });
    fs.writeFileSync(path.join(root, "data", "demo", "keep"), "x");
    const r = run("import-skill.mjs", [src, "--root", root]);
    assert.notEqual(r.status, 0, r.out);
    assert.match(r.out, /already exists/);
    assert.deepEqual(fs.readdirSync(path.join(root, "data", "demo")), ["keep"]);
  } finally { rm(root); }
});

// ---- hostile data: a verbatim manifest that disagrees with itself or reaches outside is refused by build
function dataRoot(manifest, files = { "a.md": "\n# T\n" }) {
  const root = tmp("build-verbatim-");
  const dir = path.join(root, "data", "demo");
  fs.mkdirSync(path.join(dir, "sections"), { recursive: true });
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest));
  for (const [f, t] of Object.entries(files)) fs.writeFileSync(path.join(dir, "sections", f), t);
  return root;
}
const good = { layout: "verbatim", name: "demo", description: "d", title: "T", frontmatter: "name: demo\ndescription: d\n",
  sections: [{ id: "a", title: "T", kind: "preamble", place: "SKILL.md", body: "a.md" }] };
function buildErr(manifest, files) {
  const root = dataRoot(manifest, files);
  try { build(root, path.join(root, "out")); return null; } catch (e) { return e; } finally { rm(root); }
}

test("build accepts a well-formed verbatim manifest", () => assert.equal(buildErr(good), null));
test("build refuses a manifest whose name disagrees with its frontmatter", () =>
  assert.match(String(buildErr({ ...good, frontmatter: "name: other\ndescription: d\n" })), /does not match the frontmatter/));
test("build refuses a frontmatter that would close early", () =>
  assert.match(String(buildErr({ ...good, frontmatter: "name: demo\ndescription: d\n---\nx: y\n" })), /'---' line/));
test("build refuses a title that disagrees with the first heading", () =>
  assert.match(String(buildErr({ ...good, title: "Other" })), /title/));
test("build refuses two sections writing one file", () => {
  const f = (place) => ({ id: place, title: place, kind: "file", place, body: "b.md" });
  const err = buildErr({ ...good, sections: [...good.sections, f("references/x.md"), f("references//x.md")] }, { "a.md": "\n# T\n", "b.md": "x" });
  assert.match(String(err), /two sections write/);
});
test("build refuses a body that is a symlink", () => {
  const root = dataRoot(good, {});
  const outside = tmp("import-outside-");
  try {
    fs.writeFileSync(path.join(outside, "a.md"), "\n# T\n");
    fs.symlinkSync(path.join(outside, "a.md"), path.join(root, "data", "demo", "sections", "a.md"));
    assert.throws(() => build(root, path.join(root, "out")), /symlink/);
  } finally { rm(root); rm(outside); }
});
test("build refuses an unknown layout", () => assert.match(String(buildErr({ ...good, layout: "other" })), /unknown layout/));

// ---- review findings on PR #28 (each test failed before its fix)
const SKILL_MIN = "---\nname: demo\ndescription: Use when testing.\n---\n\n# Demo\n";

test("R3 top-level files named after Object.prototype members round-trip", () => {
  const tree = [{ rel: "SKILL.md", text: SKILL_MIN }, { rel: "__proto__", text: "p\n" }, { rel: "constructor", text: "c\n" }, { rel: "toString", text: "t\n" }];
  const { manifest } = importSkill(tree, "demo");
  assert.deepEqual(manifest.sections.filter((s) => s.kind === "file").map((s) => s.place), ["__proto__", "constructor", "toString"]);
});

test("R5 a top-level file named 'core' is a file, not part of SKILL.md", () => {
  const tree = [{ rel: "SKILL.md", text: SKILL_MIN }, { rel: "core", text: "not skill text\n" }];
  const { manifest } = importSkill(tree, "demo");
  assert.equal(manifest.sections.find((s) => s.kind === "file").place, "core");
});

test("R6 build refuses a section title that no longer matches its heading", () => {
  const sec = { id: "a-2", title: "A", kind: "section", place: "SKILL.md", body: "s.md" };
  const ok = { ...good, sections: [...good.sections, sec] };
  assert.equal(buildErr(ok, { "a.md": "\n# T\n", "s.md": "## A\ntext\n" }), null);
  assert.match(String(buildErr(ok, { "a.md": "\n# T\n", "s.md": "## B\ntext\n" })), /title "A" does not match/);
  const file = { id: "f", title: "references/old.md", kind: "file", place: "references/x.md", body: "f.md" };
  assert.match(String(buildErr({ ...good, sections: [...good.sections, file] }, { "a.md": "\n# T\n", "f.md": "x" })), /title "references\/old.md" does not match/);
});

test("R1 inline YAML comments are not part of a value, quoted or plain", () => {
  const fm = "name: demo # the name\ndescription: \"Use when # is data\" # a comment\nmetadata:\n  version: '1.0' # v\n  family: seam#not-a-comment\n";
  assert.deepEqual({ ...frontmatterFields(fm) }, { name: "demo", description: "Use when # is data", version: "1.0", family: "seam#not-a-comment" });
  assert.deepEqual({ ...frontmatterFields("name: demo\ndescription: 'it''s # data' #c\n") }, { name: "demo", description: "it's # data" });
  assert.deepEqual(formatProblems("---\n" + fm + "---\n", "demo"), []);
  assert.match(String((() => { try { frontmatterFields("name: 'demo' trailing\ndescription: d\n"); } catch (e) { return e; } })()), /not a string/);
});

test("R4 the executable bit survives import and build", () => {
  const root = tmp("import-exec-");
  try {
    const src = path.join(root, "in", "demo");
    fs.mkdirSync(path.join(src, "scripts"), { recursive: true });
    fs.writeFileSync(path.join(src, "SKILL.md"), SKILL_MIN);
    fs.writeFileSync(path.join(src, "scripts", "run.sh"), "#!/bin/sh\necho hi\n", { mode: 0o755 });
    fs.writeFileSync(path.join(src, "scripts", "data.txt"), "plain\n", { mode: 0o644 });
    const r = run("import-skill.mjs", [src, "--root", root]);
    assert.equal(r.status, 0, r.out);
    build(root, path.join(root, "out"));
    const mode = (f) => fs.statSync(path.join(root, "out", "demo", "scripts", f)).mode & 0o111;
    assert.notEqual(mode("run.sh"), 0, "run.sh lost its executable bit");
    assert.equal(mode("data.txt"), 0, "data.txt became executable");
  } finally { rm(root); }
});

test("R4 check.mjs reports a changed executable bit as drift", () => {
  const root = tmp("check-exec-");
  try {
    fs.cpSync(path.join(SKILLS, "data"), path.join(root, "data"), { recursive: true });
    build(root, path.join(root, "skills"));
    assert.equal(run("check.mjs", ["--root", root]).status, 0);
    fs.chmodSync(path.join(root, "skills", "seam-architect", "references", "glossary.md"), 0o755);
    const r = run("check.mjs", ["--root", root]);
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, /executable bit differs: references\/glossary\.md/);
  } finally { rm(root); }
});

test("R2 a too-long generated body name fails before anything is written, so a retry is not blocked", () => {
  const root = tmp("import-long-");
  try {
    const src = path.join(root, "in", "demo");
    fs.mkdirSync(path.join(src, "refs"), { recursive: true });
    fs.writeFileSync(path.join(src, "SKILL.md"), SKILL_MIN);
    fs.writeFileSync(path.join(src, "refs", "x." + "a".repeat(253)), "long\n"); // a valid 255-byte file name
    const r = run("import-skill.mjs", [src, "--root", root]);
    assert.notEqual(r.status, 0, r.out);
    assert.match(r.out, /longer than 255 bytes/);
    const data = path.join(root, "data");
    assert.deepEqual(fs.existsSync(data) ? fs.readdirSync(data) : [], [], "a partial import was left in data/");
  } finally { rm(root); }
});
