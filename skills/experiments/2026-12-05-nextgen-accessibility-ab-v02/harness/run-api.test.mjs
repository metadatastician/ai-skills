// SPDX-License-Identifier: MPL-2.0
// Tests run-api.mjs against a local mock server. No real API call is made.
import { test, expect } from "bun:test";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { buildBody, modelFor, LARGE, SMALL } from "./run-api.mjs";
import { replyRule } from "./material.mjs";

test("roles map to the fixed models", () => {
  expect(modelFor("c1-lead")).toBe(LARGE); expect(modelFor("c1-judge2")).toBe(LARGE);
  expect(modelFor("c1-baseline-p1")).toBe(LARGE);
  expect(modelFor("c1-extract-team")).toBe(SMALL); expect(modelFor("recall")).toBe(SMALL);
});
test("the request body never carries tools", () => {
  const b = buildBody("c1-lead", "x");
  expect("tools" in b).toBe(false); expect("tool_choice" in b).toBe(false);
});
function setup(reply) {
  const sp = fs.mkdtempSync(path.join(os.tmpdir(), "ra-")); fs.mkdirSync(sp + "/ab/out", { recursive: true });
  const pf = sp + "/c1-fidelity.md"; fs.writeFileSync(pf, "hello" + replyRule("ab/out/c1-fidelity.md"));
  let seen; const srv = Bun.serve({ port: 0, async fetch(req) { seen = await req.json(); return Response.json(reply); } });
  return { sp, pf, srv, seen: () => seen };
}
const run = async (t) => { const p = Bun.spawn(["bun", import.meta.dirname + "/run-api.mjs", t.sp, t.pf], { env: { ...process.env, RUNS_DIR: t.sp + "/runs", NO_PROXY: "localhost,127.0.0.1", no_proxy: "localhost,127.0.0.1", ANTHROPIC_API_KEY: "dummy", ANTHROPIC_BASE_URL: `http://localhost:${t.srv.port}` }, stderr: "pipe", stdout: "pipe" }); return { exitCode: await p.exited }; };
test("a good reply is saved and a request without tools was sent", async () => {
  const t = setup({ id: "msg_1", model: LARGE, stop_reason: "end_turn", content: [{ type: "text", text: "review" }], usage: { input_tokens: 10, output_tokens: 5 } });
  const r = await run(t); t.srv.stop();
  expect(r.exitCode).toBe(0);
  expect(fs.readFileSync(t.sp + "/ab/out/c1-fidelity.md", "utf8")).toBe("review\n");
  expect(Object.keys(t.seen())).not.toContain("tools");
});
test("a tool call in the reply is refused and nothing is saved", async () => {
  const t = setup({ id: "msg_2", model: LARGE, stop_reason: "end_turn", content: [{ type: "tool_use", id: "t", name: "x", input: {} }], usage: {} });
  const r = await run(t); t.srv.stop();
  expect(r.exitCode).not.toBe(0); expect(fs.existsSync(t.sp + "/ab/out/c1-fidelity.md")).toBe(false);
});
test("a max_tokens stop is refused", async () => {
  const t = setup({ id: "msg_3", model: LARGE, stop_reason: "max_tokens", content: [{ type: "text", text: "cut" }], usage: {} });
  const r = await run(t); t.srv.stop();
  expect(r.exitCode).not.toBe(0);
});
