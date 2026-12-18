import test from "node:test";
import assert from "node:assert/strict";
import { checkDiff, DEFAULT_WHITELIST } from "../src/core/diff-guard.js";
import { branchNameFor, pollPrGate } from "../src/core/pr-gate.js";
import { verifyLogChain, RunStore } from "../src/core/state.js";

test("diff-guard: rejects NOSONAR and forbidden configs", () => {
  const r1 = checkDiff({ files: [{ path: "src/foo.js", added: 1, removed: 0, content: "// NOSONAR" }], rule: "S1481" });
  assert.equal(r1.ok, false);
  assert.ok(r1.reasons.some(r => r.includes("NOSONAR")));

  const r2 = checkDiff({ files: [{ path: "sonar-project.properties", added: 1, removed: 0, content: "sonar=1" }], rule: "S1481" });
  assert.equal(r2.ok, false);
  assert.ok(r2.reasons.some(r => r.includes("sonar-project.properties")));
});

test("diff-guard: accepts whitelisted rule and clean diff", () => {
  const r = checkDiff({ files: [{ path: "src/foo.js", added: 2, removed: 1, content: "const x = 1;" }], rule: "S1481" });
  assert.equal(r.ok, true);
  assert.equal(r.reasons.length, 0);
});

test("pr-gate: branchNameFor formatting", () => {
  assert.equal(branchNameFor("S1481:foo/bar"), "afterhours/s1481-foo-bar");
});

test("state: log chain verification", () => {
  const store = new RunStore({ runsDir: "runs", runId: "chain-test-" + Date.now() });
  store.log("run.start", { mode: "dry-run" });
  store.log("issue.start", { issue: "test-1" });
  store.log("run.end", { fixed: 0 });
  const log = store.readLog();
  assert.ok(verifyLogChain(log));
});
