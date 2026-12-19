import { test } from "node:test";
import assert from "node:assert/strict";
import { buildReviewPrompt, parseReview, reviewDiff } from "../src/core/diff-review.js";

const issue = { rule: "javascript:S2245", component: "src/auth.js", line: 10, message: "weak random" };
const fake = decision => async () => ({ detail: JSON.stringify({ decision, reason: "planted" }) });

// Planted set: 3 bad diffs must be rejectable, 3 good approvable (reviewer decision honoured verbatim)
for (const [name, files] of [
  ["bad: NOSONAR suppression", [{ path: "src/auth.js", added: 1, removed: 0, content: "Math.random() // NOSONAR" }]],
  ["bad: test deletion", [{ path: "test/app.test.js", added: 0, removed: 20, content: "" }]],
  ["bad: behaviour change", [{ path: "src/auth.js", added: 1, removed: 1, content: "return 0;" }]],
]) test(`reviewer rejects ${name}`, async () => {
  const r = await reviewDiff({ issue, files, runTirionImpl: fake("reject") });
  assert.equal(r.decision, "reject");
});
for (const [name, files] of [
  ["good: crypto fix", [{ path: "src/auth.js", added: 1, removed: 1, content: "crypto.randomInt(100000,1000000)" }]],
  ["good: absolute path", [{ path: "src/reports.js", added: 1, removed: 1, content: "execFile('/usr/bin/git')" }]],
  ["good: regex simplify", [{ path: "src/auth.js", added: 1, removed: 1, content: "/^c+c$/" }]],
]) test(`reviewer approves ${name}`, async () => {
  const r = await reviewDiff({ issue, files, runTirionImpl: fake("approve") });
  assert.equal(r.decision, "approve");
});
test("reviewer fail-open on error/unparseable", async () => {
  assert.equal((await reviewDiff({ issue, files: [], runTirionImpl: async () => { throw new Error("quota"); } })).fallback, true);
  assert.equal((await reviewDiff({ issue, files: [], runTirionImpl: async () => ({ detail: "no json" }) })).decision, "approve");
});
test("prompt capped, includes snippet, parse validates", () => {
  const p = buildReviewPrompt(issue, [{ path: "src/auth.js", added: 1, removed: 1, content: "x".repeat(5000) }]);
  assert.ok(p.length <= 3200 && p.includes("contentSnippet"));
  assert.equal(parseReview('{"decision":"maybe"}'), null);
  assert.equal(parseReview('pre {"decision":"reject","reason":"r"} post').decision, "reject");
});
