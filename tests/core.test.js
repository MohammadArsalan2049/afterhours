import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scoutLocal, rankQueue, parseEffort } from "../src/core/scout.js";
import { evaluateGate, runTargetTests } from "../src/core/verifier.js";
import { runTirion, buildPrompt } from "../src/workers/tirion.js";
import { runNight } from "../src/core/janitor.js";
import { renderReport } from "../src/core/reporter.js";
import { counts } from "../src/core/state.js";
import { buildOmegaWorkflow } from "../src/agents/omega-workflow.js";

const tmp = () => mkdtempSync(join(tmpdir(), "afterhours-"));
const fakeVerify = async ({ queue }) => ({ tests: { pass: true },
  ...evaluateGate({ testsPass: true, queue }) });

test("scout finds seeded queue, ranked critical first", () => {
  const q = scoutLocal();
  assert.ok(q.length >= 20, `expected >=20 seeded issues, got ${q.length}`);
  assert.equal(q[0].severity, "CRITICAL");
  assert.ok(q.every(i => i.issueKey && i.rule && i.status === "queued"));
  assert.equal(new Set(q.map(i => i.issueKey)).size, q.length);
});
test("ranking + effort parsing", () => {
  const q = rankQueue([{issueKey:"b",severity:"MINOR",effortMinutes:5},
    {issueKey:"a",severity:"BLOCKER",effortMinutes:60}]);
  assert.equal(q[0].issueKey, "a");
  assert.equal(parseEffort("1h30min"), 90); assert.equal(parseEffort("15min"), 15);
});
test("gate: red with open criticals even if tests pass", () => {
  assert.equal(evaluateGate({ testsPass: true, queue: [{severity:"CRITICAL",status:"skipped"}] }).gate, "red");
  assert.equal(evaluateGate({ testsPass: true, queue: [{severity:"MINOR",status:"skipped"}] }).gate, "green");
  assert.equal(evaluateGate({ testsPass: false, queue: [] }).gate, "red");
});
test("seeded target tests pass", async () => {
  const r = await runTargetTests(); assert.equal(r.pass, true, r.tail);
});
test("tirion dry-run: plan only, no fix claimed", async () => {
  const issue = scoutLocal()[0];
  const r = await runTirion(issue, { dryRun: true });
  assert.equal(r.dryRun, true); assert.match(r.prompt, /Fix exactly one/);
  assert.ok(r.command[0].endsWith("tirion")); assert.match(buildPrompt(issue), new RegExp(issue.rule.replace(":","\\:")));
});
test("dry-run night: checkpoint, log, honest counts, report matches", async () => {
  const runsDir = tmp();
  const { state, store } = await runNight({ runId: "test-night", runsDir, maxItems: 6, verifier: fakeVerify });
  const c = counts(state.queue);
  assert.equal(c.fixed, 0); assert.equal(c.skipped, 6); assert.equal(state.mode, "dry-run");
  const log = store.readLog();
  assert.ok(log[0].event === "run.start" && log.at(-1).event === "run.end");
  assert.ok(log.every(e => e.ts && e.run === "test-night"));
  assert.equal(log.filter(e => e.event === "issue.skipped").length, 6);
  const report = renderReport(state, log);
  assert.match(report, /Fixed 0 · Skipped 6/); assert.match(report, /nothing is claimed fixed/);
  const cp = JSON.parse(readFileSync(store.checkpointPath, "utf8"));
  assert.ok(cp.finishedAt);
});
test("kill/resume: finished issues never redo", async () => {
  const runsDir = tmp(); let calls = 0;
  const fixer = async (item, o) => { calls++; return runTirion(item, o); };
  // First run "killed" after 2 issues via onIssue throw on 3rd
  await assert.rejects(runNight({ runId: "kill-test", runsDir, maxItems: 5,
    verifier: fakeVerify, fixer,
    onIssue: async (item) => { if (calls >= 2) throw new Error("simulated kill"); } }));
  const firstCalls = calls;
  const { state, resumed, store } = await runNight({ runId: "kill-test", runsDir,
    maxItems: 5, verifier: fakeVerify, fixer });
  assert.equal(resumed, true);
  assert.equal(counts(state.queue).skipped, 5);
  assert.ok(calls <= firstCalls + 3, `redo detected: ${firstCalls} -> ${calls}`);
  assert.ok(store.readLog().some(e => e.event === "run.resume"));
});
test("live path with fake fixer: fixed only when tests pass, cap 2 attempts", async () => {
  const runsDir = tmp();
  const okFixer = async () => ({ ok: true, dryRun: false, exitCode: 0, findings: 0 });
  const { state } = await runNight({ runId: "live-fake", runsDir, maxItems: 3,
    dryRun: false, fixer: okFixer, verifier: fakeVerify });
  assert.equal(counts(state.queue).fixed, 3); assert.equal(state.modelRequests, 3);
  const badFixer = async () => ({ ok: false, dryRun: false, exitCode: 1, findings: null });
  const r2 = await runNight({ runId: "live-bad", runsDir, maxItems: 2,
    dryRun: false, fixer: badFixer, verifier: fakeVerify });
  assert.equal(counts(r2.state.queue).needsHuman, 2);
  assert.ok(r2.state.queue.every(i => i.attempts === 2));
});
test("omega workflow builds with real defineWorkflow API", () => {
  const wf = buildOmegaWorkflow({ runId: "x" });
  const ids = wf.workflow.nodes.map(n => n.id);
  assert.deepEqual(ids, ["input", "scout", "triage", "janitor", "report", "output"]);
  assert.equal(wf.tools.length, 4);
});
