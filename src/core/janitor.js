import { RunStore, newState, counts, DONE, nowIso } from "./state.js";
import { randomInt } from "node:crypto";
import { scoutLocal, scoutSonar } from "./scout.js";
import { verify } from "./verifier.js";
import { runTirion, buildPrompt } from "../workers/tirion.js";
import { checkDiff } from "./diff-guard.js";
import { TokenLimiter, estimateTokens } from "./token-limiter.js";
import { openSync, writeSync, fsyncSync, readFileSync, existsSync, unlinkSync } from "node:fs";
import { execFile } from "node:child_process";
import { join } from "node:path";
import { fileNeedsHuman } from "./needs-human.js";
import { applyTriage } from "./triage.js";

function resetWorktree(store, issueKey, gitReset) {
  if (gitReset && existsSync(".git")) {
    try {
      execFile("/usr/bin/git", ["reset", "--hard"], () => {});
      execFile("/usr/bin/git", ["clean", "-fd", "-e", "runs", "-e", "reports"], () => {});
      store.log("git.reset", { issue: issueKey });
    } catch {}
  }
}
function verifyWithFixed(verifier, queue, issueKey) {
  const qmap = queue.map(q => q.issueKey === issueKey ? { ...q, status: "fixed" } : q);
  return verifier({ queue: qmap });
}

class JanitorLock {
  constructor(lockPath = "runs/.janitor.lock") {
    this.lockPath = lockPath;
    this.acquired = false;
  }
  acquire() {
    try {
      const pid = process.pid;
      if (existsSync(this.lockPath)) {
        try {
          const content = readFileSync(this.lockPath, "utf8");
          const oldPid = Number(content);
          if (oldPid) {
            try {
              process.kill(oldPid, 0); // throws if dead
            } catch {
              // Stale lock
              unlinkSync(this.lockPath);
            }
          }
        } catch {
          try { unlinkSync(this.lockPath); } catch {}
        }
      }
      const fd = openSync(this.lockPath, "wx");
      writeSync(fd, String(process.pid));
      fsyncSync(fd);
      import("node:fs").then(fs => fs.closeSync(fd)).catch(() => {});
      this.acquired = true;
      return true;
    } catch {
      return false;
    }
  }
  release() {
    if (this.acquired) {
      try { unlinkSync(this.lockPath); } catch {}
      this.acquired = false;
    }
  }
}

/** Core loop. Checkpoint after every issue; resume skips finished work.
 *  dryRun (default): Tirion plan only, item ends skipped/dry-run — never
 *  claimed fixed. Live: max 2 attempts, verify after each, gate decides. */
export async function runNight({
  runId, runsDir = "runs", maxItems = 40, maxAttempts = 2, dryRun = true,
  paceMs = 0, durationMs = 0, heartbeatMs = 5 * 60_000, targetDir, env = process.env,
  fixer = runTirion, verifier = verify, onIssue = null,
  guardDiff = checkDiff, gitReset = false,
  fetchImpl = fetch,
  tokenLimiter = new TokenLimiter(),
  sleepImpl = ms => new Promise(r => setTimeout(r, ms)),
  githubClient = null,
  queue: queueOverride = null,
  triage = null
} = {}) {
  const lock = new JanitorLock(join(runsDir, ".janitor.lock"));
  if (!lock.acquire()) {
    throw new Error("Janitor lock is already held by another live process");
  }

  const startTime = Date.now();
  const store = new RunStore({ runsDir, runId });
  try {
    let state = store.loadCheckpoint();
    const resumed = Boolean(state && !state.finishedAt);
    if (!state || state.finishedAt) {
      let queue = [];
      if (queueOverride) {
        queue = queueOverride.map(i => ({ ...i }));
      } else {
        try {
          queue = (env.SONAR_TOKEN && env.SONAR_ORG && env.SONAR_PROJECT)
            ? await scoutSonar({ token: env.SONAR_TOKEN, org: env.SONAR_ORG, project: env.SONAR_PROJECT, fetchImpl })
            : scoutLocal(targetDir);
        } catch {
          queue = scoutLocal(targetDir);
        }
      }
      if (triage) {
        const applied = applyTriage(queue, triage.rankedKeys, triage.skipKeys);
        queue = [...applied.queue, ...applied.skipped];
        state = newState({ runId: store.runId, queue, maxItems,
          spendCapUsd: Number(env.NIGHT_SPEND_CAP_USD ?? 0), mode: dryRun ? "dry-run" : "live" });
        const before = await verifier({ queue: state.queue });
        state.gateBefore = before.gate;
        store.log("run.start", { mode: state.mode, gate: state.gateBefore, queue: state.queue.length,
          source: state.queue[0]?.source ?? "none" });
        store.log("triage", { mode: triage.mode ?? "unknown", order: applied.queue.map(i => i.issueKey), skipped: applied.skipped.map(i => ({ issue: i.issueKey, reason: i.reason })) });
        store.saveCheckpoint(state);
      } else {
        state = newState({ runId: store.runId, queue, maxItems,
          spendCapUsd: Number(env.NIGHT_SPEND_CAP_USD ?? 0), mode: dryRun ? "dry-run" : "live" });
        const before = await verifier({ queue: state.queue });
        state.gateBefore = before.gate;
        store.log("run.start", { mode: state.mode, gate: state.gateBefore, queue: state.queue.length,
          source: state.queue[0]?.source ?? "none" });
        store.saveCheckpoint(state);
      }
    } else {
      store.log("run.resume", { fromCheckpoint: state.currentIssueKey,
        done: counts(state.queue) });
    }
    const heartbeat = setInterval(() =>
      store.log("heartbeat", { current: state.currentIssueKey }), heartbeatMs);
    heartbeat.unref?.();

    try {
      while (true) {
        for (const item of state.queue) {
          if (DONE.includes(item.status)) continue; // resume: never redo finished
          state.currentIssueKey = item.issueKey;
          while (item.attempts < maxAttempts && !DONE.includes(item.status)) {
            item.attempts += 1; item.status = "fixing";
            store.log("issue.start", { issue: item.issueKey, attempt: item.attempts });
            store.saveCheckpoint(state);
            if (onIssue) await onIssue(item, state); // test hook: simulate kill here

            const estimate = estimateTokens(buildPrompt(item)) + 1024;
            const w = tokenLimiter.waitMs(estimate);
            if (w > 0) {
              store.log('quota_wait', { issue: item.issueKey, waitMs: w, usage: tokenLimiter.usageInWindow(), effectiveLimit: tokenLimiter.effectiveLimit });
            }
            await tokenLimiter.acquire(estimate);

            let fix = await fixer(item, { dryRun });
            if (!dryRun) state.modelRequests += 1;
            store.log("tirion.done", { issue: item.issueKey, exit: fix.exitCode,
              dryRun: fix.dryRun, findings: fix.findings ?? null });

            const actual = fix.usage?.totalTokens ?? fix.tokens ?? null;
            if (actual != null && actual > estimate) {
              tokenLimiter.record(actual - estimate);
            }

            if (fix.retryLater) {
              const attemptNum = item.attempts;
              const backoffSec = Math.min(900, 60 * Math.pow(2, Math.max(0, attemptNum - 1)));
              const jitter = randomInt(0, 10000) / 1000;
              const sleepMs = (backoffSec + jitter) * 1000;
              store.log("quota.backoff", { issue: item.issueKey, attempt: attemptNum, backoffSec });
              await sleepImpl(paceMs ? Math.max(paceMs, sleepMs) : sleepMs);
            }

            if (dryRun) {
              item.status = "skipped";
              item.reason = "dry-run: Tirion plan generated, no model key yet — not claimed fixed";
              break;
            }

            // Diff guard check if files present
            if (guardDiff && fix.files) {
              const dg = guardDiff({ files: fix.files, rule: item.rule });
              if (!dg.ok) {
                item.status = "needs-human";
                item.reason = `diff-guard rejected: ${dg.reasons.join(", ")}`;
                store.log("diff-guard.rejected", { issue: item.issueKey, reasons: dg.reasons });
                if (gitReset && existsSync(".git")) {
                  resetWorktree(store, item.issueKey, gitReset);
                  break;
                }
              }
            }

            if (!fix.ok) {
              item.reason = fix.retryLater ? "provider error (exit 75), retry later" : `tirion exit ${fix.exitCode}`;
              if (item.attempts >= maxAttempts) item.status = "needs-human";
              if (gitReset && existsSync(".git") && item.status === "needs-human") {
                resetWorktree(store, item.issueKey, gitReset);
              }
              continue;
            }

            item.status = "verifying";
            let v = await verifyWithFixed(verifier, state.queue, item.issueKey);

            // Rerun once if verifier tests fail on first try
            if (!v.tests.pass) {
              store.log("verifier.rerun", { issue: item.issueKey });
              v = await verifyWithFixed(verifier, state.queue, item.issueKey);
            }

            store.log("verify", { issue: item.issueKey, tests: v.tests.pass ? "pass" : "fail", gate: v.gate });
            if (v.tests.pass) {
              item.status = "fixed";
              item.reason = "tirion fix + tests pass";
            } else {
              item.reason = "tests failed after fix — revert branch, needs human";
              if (item.attempts >= maxAttempts) item.status = "needs-human";
              if (gitReset && existsSync(".git") && item.status === "needs-human") {
                resetWorktree(store, item.issueKey, gitReset);
              }
            }
          }
          if (!DONE.includes(item.status)) item.status = "needs-human";
          if (item.status === 'needs-human' && githubClient && !item.needsHumanIssueFiled) {
            try {
              const res = await fileNeedsHuman(githubClient, item, { rule: item.rule, attempts: item.attempts, reason: item.reason });
              item.needsHumanIssueFiled = true;
              store.log('needs-human.issue', { issue: item.issueKey, number: res?.number ?? null, url: res?.html_url ?? res?.url ?? null });
            } catch (err) {
              store.log('needs-human.issue_failed', { issue: item.issueKey, error: String(err?.message ?? err) });
            }
          }
          store.log(item.status === "fixed" ? "issue.fixed" : "issue.skipped",
            { issue: item.issueKey, status: item.status, reason: item.reason ?? null, attempts: item.attempts });
          state.currentIssueKey = null;
          store.saveCheckpoint(state);
          if (paceMs) await sleepImpl(paceMs);
        }

        const elapsed = Date.now() - startTime;
        const allDone = state.queue.every(i => DONE.includes(i.status));
        if (durationMs > 0 && elapsed < durationMs && allDone) {
          store.log("daemon.idle", { elapsed, durationMs });
          await sleepImpl(paceMs > 0 ? paceMs : 30000);
          try {
            const newQ = await scoutSonar({ token: env.SONAR_TOKEN, org: env.SONAR_ORG, project: env.SONAR_PROJECT, fetchImpl });
            // append new unqueued issues
            for (const ni of newQ) {
              if (!state.queue.some(q => q.issueKey === ni.issueKey)) {
                state.queue.push(ni);
              }
            }
          } catch {}
          continue;
        }
        break;
      }

      const after = await verifier({ queue: state.queue });
      state.gateAfter = after.gate; state.finishedAt = nowIso();
      store.saveCheckpoint(state);
      const c = counts(state.queue);
      store.log("run.end", { ...c, gate: state.gateAfter, resumed,
        durationH: +((Date.parse(state.finishedAt) - Date.parse(state.startedAt)) / 3.6e6).toFixed(4) });
      return { state, store, resumed };
    } finally {
      clearInterval(heartbeat);
    }
  } finally {
    lock.release();
  }
}
