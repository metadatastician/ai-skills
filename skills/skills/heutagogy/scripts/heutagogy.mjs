// SPDX-License-Identifier: MPL-2.0
// Prints the heutagogy brief, or the brief plus a request, as Markdown on stdout.
// The brief is the body of ../SKILL.md (the single source). No network access, no dependencies.
// Runs under Bun, Deno or Node: bun heutagogy.mjs --help
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const skill = fileURLToPath(new URL("../SKILL.md", import.meta.url));
const HELP = 'heutagogy.mjs brief | coach "topic" | programme "topic" | adapt "topic" | journal "topic"\nWrites Markdown to stdout. Redirect to a file or paste into a conversation. No network access.';
const TASKS = {
  coach: "Start with one choice and one diagnostic. Wait for my response.",
  programme: "Build a complete self-study programme with a separate answer guide.",
  adapt: "Use the course material I supply. Show where I can choose and revise the learning goals.",
};
const JOURNAL = [
  "# Inquiry journal — ",
  "## Before starting", "What do I want to do independently? What is fixed and what can I change?",
  "Which route did I choose, and what would make me switch?",
  "What evidence would convince me? Whose interests should the criterion serve?",
  "## Investigation", "Which idea or assumption shaped my choice? What is its source?",
  "What did I predict? What did a rival account predict? How could I distinguish them?",
  "What did I try, hold constant and observe? Attach evidence, including failures.",
  "## Two judgements", "How well did my method work? What should I change?",
  "Did my criterion reward the right thing? Rejudge the same evidence under a rival criterion.",
  "## Transfer", "What happens in an unfamiliar case? Which step still needs help?",
  "What did someone else challenge? What did I revise, and why?",
  "## Next session (portable note)", "Question / criterion / evidence / doubt / changed assumption / next experiment",
];

// The brief: SKILL.md without its frontmatter, line endings normalised to LF.
export function loadBrief(text = readFileSync(skill, "utf8")) {
  const m = /^---\n[\s\S]*?\n---\n\n?/.exec(text.replace(/\r\n?/g, "\n"));
  if (!m) throw new Error("SKILL.md has no frontmatter");
  return text.replace(/\r\n?/g, "\n").slice(m[0].length).replace(/\n*$/, "");
}

export function render(mode, rawTopic, brief = loadBrief()) {
  const topic = (rawTopic || "").trim().replace(/\s+/g, " ");
  if (!mode || mode === "--help") return HELP;
  if (mode === "brief") return brief;
  if (!["coach", "programme", "adapt", "journal"].includes(mode) || !topic) throw new Error(HELP);
  if (mode === "journal") { const j = [...JOURNAL]; j[0] += topic; return j.join("\n\n"); }
  return `${brief}\n\n## My request\n\nSubject: ${topic}\n\n${TASKS[mode]}`;
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, ...args] = process.argv.slice(2);
  try { console.log(render(mode, args.join(" "))); }
  catch (e) { console.error(e.message); process.exitCode = 2; }
}
