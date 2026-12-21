import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { runTirion } from "../src/workers/tirion.js";

test("tirion resolves on exit even if close never fires (pipe grandchild)", async () => {
  const spawnImpl = () => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter(); child.stderr = new EventEmitter();
    child.pid = 999999; child.kill = () => {};
    setTimeout(() => child.emit("exit", 0), 10); // no "close" ever
    return child;
  };
  const r = await runTirion(
    { rule: "javascript:S5443", component: "src/reports.js", line: 150, message: "x" },
    { dryRun: false, cwd: "target-seed/standalone", spawnImpl, timeoutMs: 60000 });
  assert.equal(r.exitCode, 0);
});

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runNight } from "../src/core/janitor.js";

test("absolute endsAt persisted from startedAt, not reset on resume", async () => {
  const runsDir = mkdtempSync(join(tmpdir(), "afterhours-endsat-"));
  const queue = [{ issueKey: "k1", rule: "javascript:S5852", component: "src/a.js", line: 1, message: "x", status: "queued", attempts: 0, source: "test" }];
  const fixer = async () => ({ ok: true, exitCode: 0, files: [] });
  const verifier = async () => ({ tests: { pass: true }, gate: "green" });
  const fetchImpl = async () => { throw new Error("offline"); };
  const { state } = await runNight({ runId: "endsat", runsDir, queue, fixer, verifier, fetchImpl,
    dryRun: false, durationMs: 60, paceMs: 10,
    env: { SONAR_TOKEN: "x", SONAR_ORG: "x", SONAR_PROJECT: "x" } });
  assert.equal(Date.parse(state.endsAt) - Date.parse(state.startedAt), 60);
});
