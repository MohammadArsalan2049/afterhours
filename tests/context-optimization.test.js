import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { EventEmitter } from "node:events";
import { runTirion, buildPrompt } from "../src/workers/tirion.js";
import { rankQueue } from "../src/core/scout.js";
import { computePace, runNight } from "../src/core/janitor.js";
import { runPrGateFlow } from "../src/core/pr-gate.js";

test("isolated tirion: only named file in cwd, cap 6, copy-back on exit75", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "ah-test-"));
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(join(cwd, "src/a.js"), "const x = Math.random();\n");
  writeFileSync(join(cwd, "src/b.js"), "secret other file\n");
  let seenCwd, seenArgv, seenFiles;
  const spawnImpl = (bin, argv, opts) => {
    seenArgv = argv; seenCwd = opts.cwd;
    seenFiles = readdirSync(join(opts.cwd, "src"));
    writeFileSync(join(opts.cwd, "src/a.js"), "const x = 1;\n");
    const child = new EventEmitter();
    child.stdout = new EventEmitter(); child.stderr = new EventEmitter();
    child.pid = 999999;
    setImmediate(() => { child.stdout.emit("data", Buffer.from("429 quota 40000 input and 300 output tokens")); child.emit("close", 75); });
    return child;
  };
  const res = await runTirion(
    { rule: "javascript:S2245", component: "src/a.js", line: 1, message: "weak random" },
    { dryRun: false, cwd, spawnImpl });
  assert.deepEqual(seenFiles, ["a.js"]);
  assert.notEqual(seenCwd, cwd);
  assert.equal(seenArgv[seenArgv.indexOf("--max-model-requests") + 1], "6");
  assert.equal(res.exitCode, 75);
  assert.equal(res.retryLater, true);
  assert.equal(res.copiedBack, true);
  assert.equal(readFileSync(join(cwd, "src/a.js"), "utf8"), "const x = 1;\n");
  assert.equal(res.usage.inputTokens, 40000);
  assert.equal(res.usage.totalTokens, 40300);
});

test("prompt forbids exploration", () => {
  assert.match(buildPrompt({ rule: "r", component: "src/a.js", message: "m" }), /ONLY this file/);
});

test("queue: easy families first, S5852/S4790 late", () => {
  const q = rankQueue([
    { issueKey: "1", rule: "javascript:S4790", severity: "CRITICAL", effortMinutes: 5 },
    { issueKey: "2", rule: "javascript:S2245", severity: "MINOR", effortMinutes: 30 },
    { issueKey: "3", rule: "javascript:S5852", severity: "CRITICAL", effortMinutes: 5 },
    { issueKey: "4", rule: "javascript:S4036", severity: "MINOR", effortMinutes: 30 },
  ]);
  assert.deepEqual(q.map(i => i.issueKey), ["2", "4", "3", "1"]);
});

test("computePace: 12min when budget spans, slower when costly", () => {
  const cheap = computePace({ measuredTokensPerFix: 50000, dailyTokenCap: 2000000, durationMs: 21600000, paceMs: 720000 });
  assert.equal(cheap.paceMs, 720000);
  const costly = computePace({ measuredTokensPerFix: 200000, dailyTokenCap: 2000000, durationMs: 21600000, paceMs: 720000 });
  assert.ok(costly.paceMs > 720000 && costly.paceMs <= 25 * 60000);
});

test("pr-gate reuses existing open PR (idempotent)", async () => {
  let created = 0;
  const github = {
    createBranch: async () => {}, pushFiles: async () => {},
    listPullRequests: async () => [{ number: 42, head: { ref: "afterhours/key1" } }],
    createPullRequest: async () => { created++; return { number: 99 }; },
    mergePullRequest: async () => {}, closePullRequest: async () => {},
    getPullRequestUrl: n => `https://example.test/pull/${n}`,
  };
  const res = await runPrGateFlow({ issue: { issueKey: "key1", rule: "javascript:S2245" },
    github, sonar: { project: "p", poll: async () => ({ status: "OK" }) }, files: [] });
  assert.equal(created, 0);
  assert.equal(res.prNumber, 42);
  assert.equal(res.merged, true);
});

test("janitor salvages exit75 applied fix without counting attempt", async () => {
  const runsDir = mkdtempSync(join(tmpdir(), "ah-runs-"));
  const targetDir = mkdtempSync(join(tmpdir(), "ah-target-"));
  mkdirSync(join(targetDir, "src"), { recursive: true });
  writeFileSync(join(targetDir, "src/a.js"), "const x = Math.random();\n");
  const fixer = async () => {
    writeFileSync(join(targetDir, "src/a.js"), "const x = 1;\n");
    return { ok: false, exitCode: 75, retryLater: true, dryRun: false,
      usage: { inputTokens: 40000, outputTokens: 300, totalTokens: 40300 } };
  };
  const { state } = await runNight({
    runId: "salvage-test", runsDir, dryRun: false, targetDir, fixer,
    verifier: async () => ({ tests: { pass: true }, gate: "green" }),
    queue: [{ issueKey: "k1", rule: "javascript:S2245", severity: "MAJOR",
      component: "src/a.js", line: 1, message: "m", status: "queued", attempts: 0 }],
    sleepImpl: async () => {},
  });
  assert.equal(state.queue[0].status, "fixed");
  assert.equal(state.queue[0].attempts, 0);
  assert.equal(state.inputTokensTotal, 40000);
});

test("reporter per-family outcomes and cost", async () => {
  const { renderReport } = await import("../src/core/reporter.js");
  const state = { runId: "t", mode: "live", gateBefore: "red", gateAfter: "red", modelRequests: 2, spendCapUsd: 0,
    queue: [
      { issueKey: "A", rule: "javascript:S5852", component: "src/auth.js", message: "m", status: "fixed", attempts: 1 },
      { issueKey: "B", rule: "javascript:S4790", component: "src/users.js", message: "m", status: "needs-human", attempts: 2, reason: "x" }
    ] };
  const log = [{ event: "tirion.done", issue: "A", usage: { inputTokens: 34660 } }, { event: "tirion.done", issue: "B", usage: { inputTokens: 50000 } }];
  const md = renderReport(state, log);
  assert.match(md, /Per-family outcomes and cost/);
  assert.match(md, /\| S5852 \| 1 \| 1 \| 0 \| 1 \| 34660 \|/);
  assert.match(md, /\| S4790 \| 1 \| 0 \| 1 \| 2 \| 50000 \|/);
  assert.match(md, /Sonar before\/after/);
  assert.match(md, /One-screen summary/);
  assert.match(md, /Queue: 2 triaged/);
});

test("family defer is cooldown, not permanent: retries after slots", async () => {
  const runsDir = mkdtempSync(join(tmpdir(), "ah-runs-"));
  const order = [];
  const mk = (k, rule) => ({ issueKey: k, rule, severity: "MAJOR", component: "src/a.js", line: 1, message: "m", status: "queued", attempts: 0 });
  const queue = [mk("A1","javascript:S4790"), mk("A2","javascript:S4790"), mk("A3","javascript:S4790"),
    mk("B1","javascript:S2245"), mk("B2","javascript:S2245"), mk("B3","javascript:S2245")];
  const fixer = async item => { order.push(item.issueKey);
    return item.rule.endsWith("S4790")
      ? { ok: false, exitCode: 1, dryRun: false, usage: { inputTokens: 1000 } }
      : { ok: true, exitCode: 0, dryRun: false, usage: { inputTokens: 1000 } }; };
  const { state, store } = await runNight({ runId: "cooldown-test", runsDir, dryRun: false, fixer,
    verifier: async () => ({ tests: { pass: true }, gate: "green" }), queue,
    maxAttempts: 1, familyCooldownSlots: 3, sleepImpl: async () => {}, tokenLimiter: { waitMs: () => 0, acquire: async () => 0, record: () => {}, usageInWindow: () => 0, effectiveLimit: 175000 } });
  // A1,A2 fail -> S4790 deferred 3 slots -> B1,B2,B3 run before A3 retries
  assert.deepEqual(order, ["A1","A2","B1","B2","B3","A3"]);
  assert.equal(state.queue.find(q=>q.issueKey==="A3").status, "needs-human");
  const def = store.readLog().find(e => e.event === "family.deferred");
  assert.equal(def.permanent, false); assert.equal(def.cooldownSlots, 3);
  assert.equal(state.rpdRequestsEstimate, 36); // 6 attempts x <=6 cap
});

test("RPD guard parks queue before ceiling; reporter explains needs-human", async () => {
  const runsDir = mkdtempSync(join(tmpdir(), "ah-runs-"));
  const { state, store } = await runNight({ runId: "rpd-test", runsDir, dryRun: false,
    fixer: async () => { throw new Error("must not call model past RPD guard"); },
    verifier: async () => ({ tests: { pass: true }, gate: "green" }),
    queue: [{ issueKey: "K", rule: "javascript:S1523", severity: "CRITICAL", component: "src/a.js", line: 1, message: "m", status: "queued", attempts: 0 }],
    env: { NIGHT_RPD_ALREADY_USED: "398" }, sleepImpl: async () => {} });
  assert.equal(state.queue[0].status, "needs-human");
  assert.match(state.queue[0].reason, /RPD guard/);
  assert.ok(store.readLog().some(e => e.event === "rpd.cap_reached"));
  const { renderReport } = await import("../src/core/reporter.js");
  const md = renderReport(state, store.readLog());
  assert.match(md, /Needs-human explanations/);
  assert.match(md, /retry after the Pacific-midnight/);
  assert.match(md, /RPD estimate: 398\/500/);
});
