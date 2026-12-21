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
