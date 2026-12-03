// SPDX-License-Identifier: MPL-2.0
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Reading a hand-written SKILL.md without changing a byte of it, shared by import-skill.mjs (which splits it
// into data) and build.mjs (which renders the data back and checks it agrees with itself).
// Imports nothing; no YAML library.

// Python-compatible whitespace, as check.mjs uses.
const WS = "\\t\\n\\v\\f\\r \\x1c-\\x1f\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const strip = (s) => s.replace(new RegExp(`^[${WS}]+|[${WS}]+$`, "g"), "");

// Strict UTF-8: a buffer that is not valid UTF-8 is refused, never repaired. A byte order mark is kept as text,
// so decoding and re-encoding gives back exactly the same bytes.
const UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
export function decodeUtf8(buf, what) {
  try { return UTF8.decode(buf); } catch { throw new Error(`${what} is not valid UTF-8`); }
}

// After a quoted scalar YAML allows only blanks, or blanks then a "#" comment.
const afterQuote = (rest) => rest === "" || /^[ \t]+(#.*)?$/.test(rest);

// One YAML scalar, as far as an Agent Skills frontmatter uses them (shared with check.mjs). Inline comments are
// removed quote-aware: a quoted value is scanned to its real closing quote, and a plain value ends at " #".
export function scalar(raw) {
  let t = strip(raw);
  if (t.startsWith("'")) {
    let i = 1;
    for (; i < t.length; i++) { if (t[i] === "'") { if (t[i + 1] === "'") i++; else break; } }
    if (i >= t.length) return { error: "unterminated single-quoted string" };
    if (!afterQuote(t.slice(i + 1))) return { error: "text after the closing quote" };
    return { value: t.slice(1, i).replace(/''/g, "'") };
  }
  if (t.startsWith('"')) {
    let i = 1;
    for (; i < t.length; i++) { if (t[i] === "\\") i++; else if (t[i] === '"') break; }
    if (i >= t.length) return { error: "unterminated double-quoted string" };
    if (!afterQuote(t.slice(i + 1))) return { error: "text after the closing quote" };
    try { const v = JSON.parse(t.slice(0, i + 1)); return typeof v === "string" ? { value: v } : { error: "bad quoted string" }; }
    catch { return { error: "unsupported double-quoted string" }; }
  }
  t = t.startsWith("#") ? "" : strip(t.replace(/[ \t]#.*$/, ""));
  // plain scalar: anything YAML would resolve to a non-string is not a string. A leading [ or { makes a flow
  // collection (a sequence or a map), never a string.
  if (t === "" || /^[\[{]/.test(t) || /^(~|null|true|false|yes|no|on|off)$/i.test(t) || /^[-+]?(\.[0-9]+|[0-9][0-9_]*(\.[0-9_]*)?)([eE][-+]?[0-9]+)?$/.test(t)
      || /^[-+]?(0x[0-9a-fA-F_]+|0o?[0-7_]+|0b[01_]+|\.(inf|nan))$/i.test(t) || /^\d{4}-\d\d-\d\d/.test(t)) {
    return { value: t, nonString: true };
  }
  return { value: t };
}

// Split "---\n<frontmatter>---\n<body>" exactly. frontmatter keeps its own final newline; body is the rest,
// byte for byte. Anything else (no opening line, CRLF delimiters, no closing line) is refused.
export function splitFrontmatter(text) {
  if (!text.startsWith("---\n")) throw new Error("SKILL.md must start with a '---' line ending in LF");
  const rest = text.slice(4);
  let at = 0;
  for (;;) {
    const nl = rest.indexOf("\n", at);
    const line = nl < 0 ? rest.slice(at) : rest.slice(at, nl);
    if (line === "---") {
      if (nl < 0) throw new Error("the closing '---' line of the frontmatter must end in LF");
      return { frontmatter: rest.slice(0, at), body: rest.slice(nl + 1) };
    }
    if (nl < 0) throw new Error("frontmatter is not closed by a '---' line");
    at = nl + 1;
  }
}

// The values the tools need from a frontmatter: name, description, metadata.version, metadata.family.
// Each must be a one-line string scalar; block scalars and multi-line values are refused rather than guessed.
export function frontmatterFields(fm) {
  const out = {};
  let inMeta = false;
  const take = (key, raw, where) => {
    const t = strip(raw);
    if (/^[|>]/.test(t)) throw new Error(`frontmatter ${where} uses a block scalar, which is not supported`);
    const r = scalar(raw);
    if (r.error || r.nonString) throw new Error(`frontmatter ${where} is not a string${r.error ? ": " + r.error : ""}`);
    if (key in out) throw new Error(`frontmatter ${where} is given twice`);
    out[key] = r.value;
  };
  const lines = fm.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.trim() === "" || l.trim().startsWith("#")) continue;
    const top = /^([^:\s][^:]*):(?:[ \t]+(.*))?$/.exec(l);
    if (top) {
      inMeta = top[1] === "metadata";
      if (top[1] === "name" || top[1] === "description") {
        const next = lines[i + 1] ?? "";
        if (/^\s+\S/.test(next) && !/^\s+[^:\s][^:]*:/.test(next)) throw new Error(`frontmatter ${top[1]} spans several lines, which is not supported`);
        take(top[1], top[2] ?? "", top[1]);
      }
      continue;
    }
    const sub = /^\s+([^:\s][^:]*):(?:[ \t]+(.*))?$/.exec(l);
    if (inMeta && sub && (sub[1] === "version" || sub[1] === "family")) take(sub[1], sub[2] ?? "", "metadata." + sub[1]);
  }
  return out;
}

// Split a Markdown body at its level-2 headings ("## ..."), never inside a fenced code block. Concatenating the
// returned parts gives back the body exactly. Part 0 is what comes before the first heading (may be "").
export function splitSections(body) {
  const parts = [];
  let cur = "", fence = null;
  for (const line of body.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const bare = line.replace(/\n$/, "");
    const f = /^ {0,3}(`{3,}|~{3,})/.exec(bare);
    if (fence) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && bare.trim() === f[1]) fence = null;
    } else if (f) {
      fence = f[1];
    } else if (/^## /.test(bare)) {
      parts.push(cur);
      cur = "";
    }
    cur += line;
  }
  parts.push(cur);
  return parts;
}

// The first level-1 heading outside a fence, or undefined.
export function firstH1(text) {
  let fence = null;
  for (const bare of text.split("\n")) {
    const f = /^ {0,3}(`{3,}|~{3,})/.exec(bare);
    if (fence) { if (f && f[1][0] === fence[0] && f[1].length >= fence.length && bare.trim() === f[1]) fence = null; continue; }
    if (f) { fence = f[1]; continue; }
    const m = /^# (.*)$/.exec(bare);
    if (m) return m[1];
  }
  return undefined;
}
