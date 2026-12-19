import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runNight } from "../src/core/janitor.js";

const tmp = () => mkdtempSync(join(tmpdir(), "live-pr-flow-"));

test("live target PR flow: OK merge keeps local fixed with prNumber, ERROR restore sets needs-human", async () => {
  const runsDir = tmp();
  const targetDir = tmp();
  const queue = [{ issueKey: "ISSUE-1", rule: "javascript:S1481", severity: "MAJOR", component: "src/index.js", status: "queued", attempts: 0, line: 1 }];

  let fixerCalled = 0;
  const fixer = async (item, opts) => {
    fixerCalled++;
    // Write a dummy file to simulate fix change
    const fs = await import("node:fs");
    const path = await import("node:path");
    fs.mkdirSync(path.join(opts.cwd, "src"), { recursive: true });
    fs.writeFileSync(path.join(opts.cwd, "src", "index.js"), "fixed code");
    return { ok: true, dryRun: false, exitCode: 0, files: [{ path: "src/index.js", added: 1, removed: 0 }] };
  };

  const verifier = async () => ({ tests: { pass: true, exitCode: 0, tail: "" }, gate: "green" });

  const githubClientOk = {
    createBranch: async () => {},
    pushFiles: async () => {},
    createPullRequest: async () => ({ number: 42 }),
    mergePullRequest: async () => {},
    createIssue: async () => ({ number: 99 }),
  };

  const githubClientErr = {
    createBranch: async () => {},
    pushFiles: async () => {},
    createPullRequest: async () => ({ number: 43 }),
    closePullRequest: async () => {},
    createIssue: async () => ({ number: 99 }),
  };

  // OK case
  const resOk = await runNight({
    runId: "live-ok",
    runsDir,
    targetDir,
    dryRun: false,
    queue,
    fixer,
    verifier,
    githubClient: githubClientOk,
    sonarProject: "proj",
    pollImpl: async () => ({ status: "OK" })
  });

  assert.equal(resOk.state.queue[0].status, "fixed");
  assert.equal(resOk.state.queue[0].prNumber, 42);
  assert.equal(fixerCalled, 1);

  // ERROR case
  const queue2 = [{ issueKey: "ISSUE-2", rule: "javascript:S1481", severity: "MAJOR", component: "src/index.js", status: "queued", attempts: 0, line: 1 }];
  const targetDir2 = tmp();
  const fsMod = await import("node:fs");
  const pathMod = await import("node:path");
  fsMod.mkdirSync(pathMod.join(targetDir2, "src"), { recursive: true });
  fsMod.writeFileSync(pathMod.join(targetDir2, "src", "index.js"), "original seed content");

  const resErr = await runNight({
    runId: "live-err",
    runsDir,
    targetDir: targetDir2,
    dryRun: false,
    queue: queue2,
    fixer,
    verifier,
    githubClient: githubClientErr,
    sonarProject: "proj",
    pollImpl: async () => ({ status: "ERROR" })
  });

  assert.equal(resErr.state.queue[0].status, "needs-human");
  const restoredContent = fsMod.readFileSync(pathMod.join(targetDir2, "src", "index.js"), "utf8");
  assert.equal(restoredContent, "original seed content");
});
