# Skills library

Portable Agent Skills (`<name>/SKILL.md` plus reference files), built from data.

- `skills/` — the skills. `seam-architect`, `katamorphe` and `tropos` are generated from `data/` and checked by `tools/check.mjs` (`katamorphe` and `tropos` belong to the `reasoning-engine` family, which requires the section kinds `mandate`, `foundations`, `protocol`, `outputs` and `output-part`). The others are written by hand as finished `SKILL.md` files (`deal-craft`, `heutagogy`, `hermaneut`, `master-detective`, `nextgen-accessibility-team`, `origami-designer`, `proof-craft`, `substance`, `trope-voker`) and are not yet covered by `tools/check.mjs`; converting them to data is roadmap Phase 2. Format is checked natively by `tools/check.mjs`; pass `--agentskills PATH` to `tools/check.mjs` to also cross-check with the third-party `agentskills validate`.
- `data/` — the source of truth for each skill (below).
- `originals/` — source texts that are kept unedited. Nothing under `originals/` is ever edited.
- `experiments/` — recorded experiments, each with its protocol, answers and results.
- `tools/` — plain ES modules; they need only Bun and no installed packages (Node is not used here).

## Optional private overlay

Some material is kept outside this repository. The tools read an optional overlay directory when one is given, by `--overlay DIR` or the environment variable `SKILLS_OVERLAY`. It mirrors this tree: source texts under `originals/`, a `names.txt` list of skill names, and optionally a `families.json` of extra family rules (an object mapping a family name to its required section kinds). Without an overlay the tools still run; the checks that need overlay files print NOT RUN and are not counted as passes.

## Skills as data (prototype: seam-architect only)

`data/<name>/` is the source of truth. `skills/<name>/` is generated from it and must not be edited by hand.

- `data/<name>/manifest.json` holds everything except the section bodies: name, family, version, title, subtitle, description, source, and for each section its id, title, kind, place, optional `when`, optional `question`, and the file name of its body. It is I-JSON in canonical JCS form (RFC 8785): sorted keys, no insignificant whitespace, one line, UTF-8, one trailing newline.
- `data/<name>/sections/<id>.md` is one file per section body, exactly the text that ends up in the skill.

The tools are plain ES modules that need only Bun and no installed packages (Node is not used here).

```bash
bun skills/tools/build.mjs
```

```bash
bun skills/tools/check.mjs
```

```bash
bun skills/tools/inventory.mjs --overlay DIR
```

`check.mjs` fails if the output is not valid Agent Skills format (checked natively), if a required section for the skill's family is missing, if any line of the source text is absent from the output (needs the source in the overlay), if `skills/` differs from a fresh render, or if a manifest would render badly: a reference section without `when` (or a `lens` without `question`), two sections whose places name the same file, or a place that names `SKILL.md`. These rules are specified in Idris2 in `src/definitions/SkillFormat/`; `tools/test/golden.test.mjs` runs `check.mjs` on the golden manifests in `tools/test/golden/cases/` and fails on any verdict the specification does not give. After changing the golden set, run `bun skills/tools/golden-idris.mjs` to regenerate `src/definitions/SkillFormat/Golden.idr`. The third-party `agentskills` validator runs only when you pass `--agentskills PATH` naming its executable; without the flag the check reports `NOT AVAILABLE (not run)` on its own line and does not fail. `tools/import-seam.mjs <paste.txt> <data/seam-architect>` is the one-off importer that created the data layout from a pasted source text.

### Importing a hand-written skill

```bash
bun skills/tools/import-skill.mjs skills/skills/<name> [--root DIR]
```

`tools/import-skill.mjs` reads any hand-written skill directory (`SKILL.md` and every other file under it: `references/`, `agents/`, `assets/`, `evals/`, `scripts/`, `PROVENANCE.md`) and writes `data/<name>/` in the `verbatim` layout. The manifest then also holds:

- `layout`: `"verbatim"`. A manifest without `layout` uses the original seam-architect layout, unchanged.
- `frontmatter`: the frontmatter text between the two `---` lines, exactly as written. `name`, `description`, and `version` and `family` when the frontmatter has `metadata.version` or `metadata.family`, are parsed from it; `build.mjs` refuses a manifest whose fields disagree with this text. A family is never invented: without `metadata.family` it is left out (unassigned), and `check.mjs` then fails the family rule.
- `sections`: first the parts of `SKILL.md` in order (`kind` `preamble` for the text before the first `## ` heading, then `section` for each `## ` heading, never split inside a fenced code block; `place` `SKILL.md`, the file they are written into, so no path is reserved), then one section of `kind` `file` per other file, whose `place` is its path and whose body keeps its extension (`sections/<id>.svg`, `sections/<id>.json`, ...); a file with any execute bit carries `"executable":true`, the build writes it with mode 0755, and `check.mjs` reports a changed executable bit as drift. These kinds are structural; family kinds are not assigned by the importer.

The build writes `---`, the frontmatter, `---`, then the bodies of the `SKILL.md` sections in order with nothing added, and every file section to its place, so the output is the original byte for byte. The importer proves this in memory before it writes anything and fails if it does not hold. It also fails, writing nothing, on a symlink anywhere in the skill tree, a file or file name that is not valid UTF-8, anything that is not a regular file or directory, an empty directory, a frontmatter name that differs from the directory name or is not a plain name, frontmatter delimiters that are not `---` with LF, block-scalar or multi-line `name`/`description`, a generated section file name longer than 255 bytes, and a destination that already exists or lies outside the root. It writes into a hidden staging directory under `data/` and renames it into place only when complete; `build.mjs` ignores hidden directories under `data/`.

## Recovering skills from chat exports

`tools/recover-skills.mjs` searches exported AI chat histories (`.json`, `.jsonl`, `.ndjson`, files or whole directories) for long messages that look like skill texts: it walks every JSON value generically, scores each string of at least `--min-words` words (default 300) against a list of skill features and, when a names file is given (`--names FILE`, or `names.txt` in the overlay), the names in it (a short name, "Use when", an `Instructions` line, a version marker, typical headings, a "You are ..." opener, YAML frontmatter), de-duplicates identical texts and writes every distinct version under `recovered/<name>/`, longest first, together with `recovered/INDEX.md` (skill, rank, words, date, role, conversation title, source file, score, features, hash, and all locations).

```bash
bun skills/tools/recover-skills.mjs --names names.txt path/to/exports/ path/to/one-chat.jsonl
```

It runs entirely locally: only built-in `node:` modules, run by Bun, are used, it opens no network connection, and it writes nothing outside the `--out` directory. `recovered/` is listed in `.gitignore`. Chat exports contain private material, so review everything in `recovered/` before anything from it is committed or shared.
