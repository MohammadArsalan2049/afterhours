// Claude second-review fixes: triage wiring, needs-human issues,
// token limiter, secret scrub. All fakes — no live PR/issue/model calls.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { applyTriage, deterministicTriage } from "../src/core/triage.js";
import { formatNeedsHumanIssue, fileNeedsHuman } from "../src/core/needs-human.js";
import { TokenLimiter, estimateTokens } from "../src/core/token-limiter.js";
import { scrubSecrets, scrubValue } from "../src/core/scrub.js";
import { RunStore, verifyLogChain } from "../src/core/state.js";
import { runNight } from "../src/core/janitor.js";
import { buildPrompt } from "../src/workers/tirion.js";
import { evaluateGate } from "../src/core/verifier.js";

const tmp = () => mkdtempSync(join(tmpdir(), "afterhours-"));
const fakeVerify = async ({ queue }) => ({ tests: { pass: true },
  ...evaluateGate({ testsPass: true, queue }) });
const item = (issueKey, effortMinutes, extra = {}) => ({
  issueKey, rule: "javascript:S1481", severity: "MINOR",
  component: "src/app.js", line: 1, message: "unused var",
  effortMinutes, status: "queued", attempts: 0, source: "test", ...extra });

// --- 1. Omega triage changes behavior -------------------------------------

test("applyTriage: reorders vs scout order, skip removes with reason", () => {
  const queue = [item("a", 5), item("b", 45), item("c", 10)];
  const { queue: out, skipped } = applyTriage(queue, ["c", "a"],
    [{ issueKey: "b", reason: "too big" }]);
  assert.deepEqual(out.map(i => i.issueKey), ["c", "a"]);
  assert.equal(skipped.length, 1);
  assert.equal(skipped[0].status, "skipped");
  assert.match(skipped[0].reason, /triage: too big/);
  assert.equal(queue[1].status, "queued"); // input not mutated
});

test("deterministicTriage: effort cap skips, rest ranked by effort", () => {
  const t = deterministicTriage([item("a", 20), item("b", 45), item("c", 5)]);
  assert.deepEqual(t.rankedKeys, ["c", "a"]);
  assert.deepEqual(t.skipKeys.map(s => s.issueKey), ["b"]);
  assert.match(t.skipKeys[0].reason, /45min exceeds/);
});

test("janitor uses triage queue: order changes, skip never processed, logged", async () => {
  const queue = [item("a", 5), item("b", 45), item("c", 10)]; // scout order a,b,c
  const triage = { mode: "dry-run-deterministic", rankedKeys: ["c", "a"],
    skipKeys: [{ issueKey: "b", reason: "effort 45min exceeds overnight cap 30min" }] };
  const { state, store } = await runNight({ runId: "triage-night",
    runsDir: tmp(), queue, triage, verifier: fakeVerify });
  const log = store.readLog();
  const triageLog = log.find(e => e.event === "triage");
  assert.ok(triageLog, "log must contain triage decision");
  assert.deepEqual(triageLog.order, ["c", "a"]);
  assert.deepEqual(triageLog.skipped.map(s => s.issue), ["b"]);
  assert.match(triageLog.skipped[0].reason, /triage:/);
  const started = log.filter(e => e.event === "issue.start").map(e => e.issue);
  assert.deepEqual(started, ["c", "a"]); // not scout order a,b,c; b never started
  const b = state.queue.find(i => i.issueKey === "b");
  assert.equal(b.status, "skipped");
  assert.match(b.reason, /triage:/);
});

// --- 2. Needs-human GitHub issues (injected client only) ------------------

test("formatNeedsHumanIssue + fileNeedsHuman via fake client", async () => {
  const it = item("k1", 10, { rule: "javascript:S2068", severity: "CRITICAL",
    attempts: 2, reason: "tests failed after fix" });
  const issue = formatNeedsHumanIssue(it,
    { rule: it.rule, attempts: 2, reason: it.reason });
  assert.match(issue.title, /javascript:S2068/);
  assert.match(issue.body, /attempts: 2/);
  assert.match(issue.body, /tests failed after fix/);
  assert.ok(issue.labels.includes("needs-human"));

  const captured = [];
  const fakeClient = { createIssue: async (payload) => {
    captured.push(payload); return { number: 7, html_url: "https://example.invalid/7" }; } };
  const res = await fileNeedsHuman(fakeClient, it,
    { rule: it.rule, attempts: 2, reason: it.reason });
  assert.equal(res.number, 7);
  assert.equal(captured.length, 1);
  assert.match(captured[0].body, /javascript:S2068/);
  assert.equal(await fileNeedsHuman(null, it), null); // no client, no-op
});

test("janitor files needs-human issue once when client provided", async () => {
  const captured = [];
  const githubClient = { createIssue: async (p) => {
    captured.push(p); return { number: 42, url: "https://example.invalid/42" }; } };
  const badFixer = async () => ({ ok: false, dryRun: false, exitCode: 1, findings: null });
  const { state, store } = await runNight({ runId: "nh-night", runsDir: tmp(),
    queue: [item("x", 5)], dryRun: false, fixer: badFixer,
    verifier: fakeVerify, githubClient });
  assert.equal(state.queue[0].status, "needs-human");
  assert.equal(captured.length, 1);
  assert.match(captured[0].title, /Needs human/);
  assert.match(captured[0].body, /attempts: 2/);
  const log = store.readLog();
  const filed = log.find(e => e.event === "needs-human.issue");
  assert.ok(filed && filed.number === 42);
});

// --- 3. Token limiter ------------------------------------------------------

test("token limiter: 250k TPM, 30% headroom, rolling window, fake clock", async () => {
  let t = 1_000_000;
  const sleeps = [];
  const lim = new TokenLimiter({ now: () => t,
    sleep: async (ms) => { sleeps.push(ms); t += ms; } });
  assert.equal(lim.effectiveLimit, 175_000);
  lim.record(174_000);
  assert.equal(lim.usageInWindow(), 174_000);
  assert.equal(lim.waitMs(500), 0);          // fits under effective limit
  assert.equal(lim.waitMs(2_000), 60_000);   // must wait for window to clear
  const waited = await lim.acquire(2_000);   // waits instead of failing
  assert.equal(waited, 60_000);
  assert.deepEqual(sleeps, [60_000]);
  assert.equal(lim.usageInWindow(), 2_000);  // old entry expired
  t += 61_000;
  assert.equal(lim.usageInWindow(), 0);
  assert.equal(estimateTokens("x".repeat(401)), 101);
});

test("janitor logs quota_wait and waits instead of failing", async () => {
  let t = 5_000_000;
  const tokenLimiter = new TokenLimiter({ now: () => t,
    sleep: async (ms) => { t += ms; } });
  tokenLimiter.record(174_900); // next fix estimate will not fit
  let fixerCalls = 0;
  const fixer = async () => { fixerCalls++;
    return { ok: true, dryRun: false, exitCode: 0, findings: 0,
      usage: { totalTokens: 5000 } }; };
  const { state, store } = await runNight({ runId: "quota-night",
    runsDir: tmp(), queue: [item("q", 5)], dryRun: false, fixer,
    verifier: fakeVerify, tokenLimiter });
  assert.equal(fixerCalls, 1);
  assert.equal(state.queue[0].status, "fixed");
  const wait = store.readLog().find(e => e.event === "quota_wait");
  assert.ok(wait, "quota_wait must be logged");
  assert.ok(wait.waitMs > 0 && wait.effectiveLimit === 175_000);
  assert.ok(tokenLimiter.usageInWindow() >= 5000); // actual usage recorded
});

test("buildPrompt caps context: one file/rule/line, message truncated", () => {
  const prompt = buildPrompt(item("p", 5, { message: "m".repeat(1000) }));
  assert.match(prompt, /Rule: javascript:S1481 {2}File: src\/app\.js:1/);
  assert.ok(prompt.length < 600, `prompt too long: ${prompt.length}`);
  assert.ok(!prompt.includes("m".repeat(301)));
});

// --- 4. Secret scrub --------------------------------------------------------

const CANARY = "AIzaCANARY1234567890abcdef";

test("scrubSecrets redacts API-key-like patterns", () => {
  const dirty = `key ${CANARY} gh ghp_abcdefghijklmnop pat github_pat_abcdefghijklmnop ` +
    `sk sk-abcdefghijklmnop auth Bearer abcdefghij.klmnop password=hunter2 api_key: xyz123`;
  const clean = scrubSecrets(dirty);
  for (const secret of [CANARY, "ghp_abcdefghijklmnop", "github_pat_abcdefghijklmnop",
    "sk-abcdefghijklmnop", "abcdefghij.klmnop", "hunter2", "xyz123"]) {
    assert.ok(!clean.includes(secret), `leaked: ${secret}`);
  }
  assert.match(clean, /\[REDACTED\]/);
  assert.equal(scrubSecrets(42), 42);
  assert.deepEqual(scrubValue({ a: [CANARY], n: 1 }),
    { a: ["[REDACTED]"], n: 1 });
});

test("canary never appears in run log file; hash chain still valid", () => {
  const store = new RunStore({ runsDir: tmp(), runId: "canary-test" });
  store.log("run.start", { note: `leaked ${CANARY}`,
    nested: { detail: `Bearer ${CANARY}` } });
  store.log("run.end", { fixed: 0 });
  const raw = readFileSync(store.logPath, "utf8");
  assert.ok(!raw.includes(CANARY), "canary leaked into log file");
  assert.ok(!raw.includes("CANARY"));
  assert.match(raw, /\[REDACTED\]/);
  assert.ok(verifyLogChain(store.readLog()));
});

test("canary never appears in checkpoint file; load round-trips scrubbed", () => {
  const store = new RunStore({ runsDir: tmp(), runId: "canary-checkpoint" });
  store.saveCheckpoint({ runId: "canary-checkpoint", currentIssueKey: "k1",
    note: `leaked ${CANARY}`,
    queue: [{ issueKey: "k1", status: "queued",
      detail: `Bearer ${CANARY}`, nested: { api_key: CANARY } }] });
  const raw = readFileSync(store.checkpointPath, "utf8");
  assert.ok(!raw.includes(CANARY), "canary leaked into checkpoint file");
  assert.ok(!raw.includes("CANARY"));
  assert.match(raw, /\[REDACTED\]/);
  const loaded = store.loadCheckpoint();
  assert.equal(loaded.currentIssueKey, "k1");
  assert.equal(loaded.queue.length, 1);
  assert.ok(loaded.savedAt);
  const logRaw = readFileSync(store.logPath, "utf8");
  assert.ok(!logRaw.includes(CANARY), "canary leaked into log via checkpoint");
});
