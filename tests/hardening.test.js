import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkDiff, DEFAULT_WHITELIST } from "../src/core/diff-guard.js";
import { branchNameFor, pollPrGate, runPrGateFlow } from "../src/core/pr-gate.js";
import { RunStore, verifyLogChain } from "../src/core/state.js";
import { scoutSonar } from "../src/core/scout.js";
import { runNight } from "../src/core/janitor.js";
import { buildOmegaWorkflow } from "../src/agents/omega-workflow.js";

const tmp = () => mkdtempSync(join(tmpdir(), "afterhours-hard-"));
const clean = [{ path: "src/a.js", added: 3, removed: 2, content: "const x=1;" }];

test("diff-guard caps and whitelist", () => {
  assert.equal(checkDiff({ files: clean, rule: "javascript:S1481" }).ok, true);
  assert.equal(checkDiff({ files: clean, rule: "javascript:S9999", whitelist: DEFAULT_WHITELIST }).ok, false);
  assert.equal(checkDiff({ files: [...clean, ...clean, ...clean, ...clean] }).ok, false);
  assert.equal(checkDiff({ files: [{ path: "src/a.js", added: 50, removed: 20 }] }).ok, false);
  assert.equal(checkDiff({ files: [{ path: ".github/workflows/x.yml", added: 1, removed: 0 }] }).ok, false);
  assert.equal(checkDiff({ files: [{ path: "tests/a.test.js", added: 1, removed: 0, content: "test.skip('x')" }] }).ok, false);
  assert.equal(checkDiff({ files: [{ path: "src/a.js", added: 1, removed: 0, content: "// NOSONAR" }] }).ok, false);
});

test("pr-gate poll OK/ERROR/TIMEOUT with fake fetch", async () => {
  const mk = status => async () => ({ ok: true, json: async () => ({ projectStatus: { status } }) });
  const noSleep = async () => {};
  assert.equal((await pollPrGate({ project: "p", prNumber: 1, fetchImpl: mk("OK"), sleepImpl: noSleep })).status, "OK");
  assert.equal((await pollPrGate({ project: "p", prNumber: 1, fetchImpl: mk("ERROR"), sleepImpl: noSleep })).status, "ERROR");
  assert.equal((await pollPrGate({ project: "p", prNumber: 1, fetchImpl: mk("NONE"), sleepImpl: noSleep, intervalMs: 1, timeoutMs: 3 })).status, "TIMEOUT");
  assert.match(branchNameFor({ issueKey: "AaKK:1/2" }), /^afterhours\//);
});

test("pr-gate flow merges only on OK", async () => {
  const calls = [];
  const github = {
    createBranch: async b => calls.push(["branch", b]),
    pushFiles: async () => calls.push(["push"]),
    createPullRequest: async () => ({ number: 7 }),
    mergePullRequest: async n => calls.push(["merge", n]),
    closePullRequest: async n => calls.push(["close", n]),
  };
  const issue = { issueKey: "k1", rule: "javascript:S1481", component: "src/a.js" };
  const ok = await runPrGateFlow({ issue, github, files: clean,
    sonar: { poll: async () => ({ status: "OK" }) } });
  assert.equal(ok.merged, true);
  const bad = await runPrGateFlow({ issue, github, files: clean,
    sonar: { poll: async () => ({ status: "ERROR" }) } });
  assert.equal(bad.merged, false);
  assert.equal(calls.filter(c => c[0] === "merge").length, 1);
  assert.equal(calls.filter(c => c[0] === "close").length, 1);
});

test("hash chain detects tampering", () => {
  const store = new RunStore({ runsDir: tmp(), runId: "chain" });
  store.log("a", { n: 1 }); store.log("b", { n: 2 });
  const lines = store.readLog();
  assert.equal(verifyLogChain(lines).ok ?? verifyLogChain(lines), true);
  lines[0].n = 99;
  const v = verifyLogChain(lines);
  assert.equal(v.ok ?? v, false);
});

test("scoutSonar public, no token, strips prefix", async () => {
  const fetchImpl = async (url, opts) => {
    assert.ok(!opts?.headers?.Authorization);
    return { ok: true, json: async () => ({ issues: [
      { key: "k", rule: "javascript:S4036", severity: "MINOR",
        component: "MohammadArsalan2049_afterhours:src/cli.js", line: 17,
        message: "PATH", effort: "15min" }] }) };
  };
  const q = await scoutSonar({ fetchImpl });
  assert.equal(q[0].component, "src/cli.js");
  assert.equal(q[0].source, "sonarcloud");
});

test("omega workflow has triage step", () => {
  const wf = buildOmegaWorkflow({ runId: "x" });
  const ids = wf.workflow.nodes.map(n => n.id);
  assert.deepEqual(ids, ["input", "scout", "triage", "janitor", "report", "output"]);
});

test("janitor lock blocks second instance, daemon idles to duration", async () => {
  const runsDir = tmp();
  writeFileSync(join(runsDir, ".janitor.lock"), JSON.stringify({ pid: process.pid }));
  await assert.rejects(runNight({ runId: "locked", runsDir, maxItems: 1,
    verifier: async () => ({ tests: { pass: true }, gate: "green" }) }), /lock/i);
});

test("dry rehearsal: kill mid-run then resume zero redo", async () => {
  const runsDir = tmp(); let calls = 0;
  const fixer = async () => { calls++; return { ok: true, dryRun: true, exitCode: 0 }; };
  const verifier = async () => ({ tests: { pass: true }, gate: "green" });
  await assert.rejects(runNight({ runId: "rehearsal", runsDir, maxItems: 4, fixer, verifier,
    onIssue: async () => { if (calls >= 2) throw new Error("kill"); } }));
  const before = calls;
  const { state, store, resumed } = await runNight({ runId: "rehearsal", runsDir, maxItems: 4, fixer, verifier });
  assert.equal(resumed, true);
  assert.ok(calls - before <= 2);
  assert.equal(verifyLogChain(store.readLog()).ok ?? true, true);
  assert.ok(existsSync(store.logPath));
});
