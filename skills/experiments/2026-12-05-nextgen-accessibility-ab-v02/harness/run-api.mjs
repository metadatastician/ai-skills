// SPDX-License-Identifier: MPL-2.0 AND CC-BY-SA-4.0
// MPL-2.0 (code) and CC-BY-SA-4.0 (prose)
// SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell <j.d.a.jewell@open.ac.uk>

// Runs ONE prompt through the model API with no tools, so that "no tools" is
// enforced in code, not asked of the runner. The request body has no `tools`
// and no `tool_choice` field; this script asserts that before sending and
// refuses any reply that contains a tool call. It then hands the reply to
// save.mjs, which writes it. Plain JavaScript for Bun; raw HTTP, so there is
// no package to install (the anchor forbids npm).
//   bun run-api.mjs <scratchpad> <prompt-file> [--dry]
// The API key is read from the environment (ANTHROPIC_API_KEY) only. It is
// never taken from a file or a command-line argument, and never logged.
// The endpoint is https://api.anthropic.com unless ANTHROPIC_BASE_URL is set
// (a test hook); the URL used is written to the run log.
import fs from "node:fs";
import path from "node:path";

// Models are fixed here, so they are sealed with the protocol. By role:
// extractor and recall matcher use SMALL; arms, lead and judges use LARGE.
export const LARGE = "claude-opus-5-5", SMALL = "claude-haiku-5-5";
export const EFFORT = "medium", MAX_TOKENS = 16000;
export const modelFor = (name) => (/-extract-|^recall$/.test(name) ? SMALL : LARGE);

export function buildBody(name, prompt) {
  const body = { model: modelFor(name), max_tokens: MAX_TOKENS, output_config: { effort: EFFORT }, messages: [{ role: "user", content: prompt }] };
  if ("tools" in body || "tool_choice" in body) throw new Error("request must carry no tools");
  return body;
}

const fail = (m) => { console.error("run-api.mjs: " + m); process.exit(1); };

if (import.meta.main) {
  const args = process.argv.slice(2), dry = args.includes("--dry");
  const [SP, promptFile] = args.filter((a) => a !== "--dry");
  if (!SP || !promptFile) fail("usage: bun run-api.mjs <scratchpad> <prompt-file> [--dry]");
  const EXP = path.resolve(import.meta.dirname, ".."), RUNS = process.env.RUNS_DIR || path.join(EXP, "runs");
  const name = path.basename(promptFile, ".md");
  const body = buildBody(name, fs.readFileSync(promptFile, "utf8"));
  if (dry) { console.log(JSON.stringify({ name, model: body.model, effort: EFFORT, max_tokens: MAX_TOKENS, keys: Object.keys(body), prompt_chars: body.messages[0].content.length })); process.exit(0); }
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) fail("ANTHROPIC_API_KEY is not set");
  const base = (process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/+$/, "");
  const res = await fetch(base + "/v1/messages", { method: "POST", headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": key }, body: JSON.stringify(body) });
  const text = await res.text();
  let r; try { r = JSON.parse(text); } catch { fail(`HTTP ${res.status}: reply is not JSON`); }
  if (!res.ok) fail(`HTTP ${res.status}: ${r?.error?.type ?? "error"}: ${r?.error?.message ?? ""}`);
  if (r.stop_reason !== "end_turn") fail(`stop_reason is ${r.stop_reason}, not end_turn; nothing saved and no retry (report as a deviation)`);
  if (!Array.isArray(r.content) || r.content.some((b) => b.type !== "text" && b.type !== "thinking")) fail("reply holds a block that is not text or thinking; nothing saved");
  const reply = r.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  const rdir = path.join(SP, "ab/replies"); fs.mkdirSync(rdir, { recursive: true });
  const replyFile = path.join(rdir, name + ".txt");
  try { fs.writeFileSync(replyFile, reply, { flag: "wx" }); } catch (e) { fail(e.code === "EEXIST" ? `will not overwrite ${replyFile}` : e.message); }
  const s = Bun.spawnSync(["bun", path.join(import.meta.dirname, "save.mjs"), SP, promptFile, replyFile], { stdout: "inherit", stderr: "inherit" });
  if (s.exitCode !== 0) fail("save.mjs refused the reply");
  const u = r.usage ?? {}, tin = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), tout = u.output_tokens ?? 0;
  fs.mkdirSync(RUNS, { recursive: true });
  fs.appendFileSync(path.join(RUNS, "tokens.txt"), `${name} ${tin + tout} (in ${tin}, out ${tout})\n`);
  const log = path.join(RUNS, "run-log.md");
  if (!fs.existsSync(log)) fs.writeFileSync(log, "# Run log\n\nOne line per pass: name, model asked, model served, request id, endpoint, request fields, stop reason. Tools: the request body has no `tools` or `tool_choice` field (asserted by run-api.mjs before sending).\n\n");
  fs.appendFileSync(log, `- ${name}: asked ${body.model}, served ${r.model}, id ${r.id}, endpoint ${base}, fields [${Object.keys(body).join(", ")}], stop ${r.stop_reason}\n`);
}
