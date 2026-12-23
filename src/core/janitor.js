import { RunStore, newState, counts, DONE, nowIso } from "./state.js";
import { randomInt } from "node:crypto";
import { scoutLocal, scoutSonar } from "./scout.js";
import { verify, runTargetTests } from "./verifier.js";
import { runTirion, buildPrompt } from "../workers/tirion.js";
import { checkDiff } from "./diff-guard.js";
import { TokenLimiter, estimateTokens } from "./token-limiter.js";
import { openSync, writeSync, fsyncSync, readFileSync, existsSync, unlinkSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import { execFile } from "node:child_process";
import { join, dirname, relative } from "node:path";
import { fileNeedsHuman } from "./needs-human.js";
import { applyTriage } from "./triage.js";
import { runPrGateFlow } from "./pr-gate.js";

export function computePace({ measuredTokensPerFix, dailyTokenCap, durationMs, paceMs }) {
  const budgetSlots = Math.floor(0.8 * dailyTokenCap / Math.max(measuredTokensPerFix, 1));
  const timeSlots = paceMs > 0 ? Math.floor(durationMs / paceMs) : Infinity;
  if (budgetSlots >= timeSlots) {
    return { paceMs, slots: timeSlots, budgetSlots };
  }
  const pace = Math.min(25 * 60_000, Math.ceil(durationMs / Math.max(budgetSlots, 1)));
  const effectivePace = Math.max(paceMs || 0, pace);
  return { paceMs: effectivePace, slots: Math.floor(durationMs / effectivePace), budgetSlots };
}

function resetWorktree(store, issueKey, gitReset, targetDir) {
  if (gitReset && existsSync(".git")) {
    try {
      execFile("/usr/bin/git", ["reset", "--hard"], () => {});
      execFile("/usr/bin/git", ["clean", "-fd", "-e", "runs", "-e", "reports"], () => {});
      store.log("git.reset", { issue: issueKey });
    } catch {}
  }
  if (targetDir) {
    try {
      const fsMod = import("node:fs");
      const pathMod = import("node:path");
      // If snapshotFiles / restore snapshot is available or we restore snapshot
    } catch {}
  }
}
function restoreSnapshot(targetDir, snapshotFiles) {
  if (!targetDir || !snapshotFiles?.length) return;
  const snap = new Map(snapshotFiles.map(f => [f.path, f.content]));
  const walk = dir => { for (const e of readdirSync(dir, { withFileTypes: true })) { const full = join(dir, e.name); if (e.isDirectory()) { if (!["node_modules",".git","runs"].includes(e.name)) walk(full); } else if (e.isFile()) { const rel = relative(targetDir, full); if (!snap.has(rel)) { try { unlinkSync(full); } catch {} } } } };
  try { walk(targetDir); } catch {}
  for (const f of snapshotFiles) { const full = join(targetDir, f.path); mkdirSync(dirname(full), { recursive: true }); writeFileSync(full, f.content); }
}
function verifyWithFixed(verifier, queue, issueKey, targetDir) {
  const qmap = queue.map(q => q.issueKey === issueKey ? { ...q, status: "fixed" } : q);
  return verifier({ queue: qmap, testRunner: targetDir ? () => runTargetTests({ cwd: targetDir }) : undefined });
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
  sonarProject = null,
  pollImpl = null,
  queue: queueOverride = null,
  triage = null,
  dailyTokenCap = 2000000,
  measuredTokensPerFix = 60000,
  diffReviewer = null,
  familyCooldownSlots = 3,
  rpdCap = 500,
  rpdGuardFraction = 0.8,
  requestsPerAttemptCap = 6
} = {}) {
  const lock = new JanitorLock(join(runsDir, ".janitor.lock"));
  if (!lock.acquire()) {
    throw new Error("Janitor lock is already held by another live process");
  }

  const store = new RunStore({ runsDir, runId });

  const effectiveDailyTokenCap = Number(env.NIGHT_DAILY_TOKEN_CAP ?? dailyTokenCap ?? 2000000);
  const effectiveMeasuredTokensPerFix = Number(env.NIGHT_MEASURED_TOKENS_PER_FIX ?? measuredTokensPerFix ?? 60000);
  let effectivePaceMs = paceMs;
  let computedSlots = 0;
  let computedBudgetSlots = 0;
  let state = store.loadCheckpoint();
  const resumed = Boolean(state && !state.finishedAt);
  if (!state || state.finishedAt) {
    let queue = [];
    if (queueOverride) {
      queue = queueOverride.map(i => ({ ...i }));
    } else if (sonarProject) {
      try {
        queue = await scoutSonar({ token: env.SONAR_TOKEN, org: env.SONAR_ORG, project: sonarProject, fetchImpl });
      } catch {
        queue = scoutLocal(targetDir);
      }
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
    // A crash/kill mid-issue must not burn an attempt: requeue in-flight issue.
    const inflight = state.queue.find(q => q.issueKey === state.currentIssueKey && q.status === "fixing");
    if (inflight) { inflight.status = "queued"; inflight.attempts = Math.max(0, inflight.attempts - 1); }
    state.currentIssueKey = null;
    const prev = store.readLog().at(-1);
    let bootId = null; try { bootId = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(); } catch {}
    store.log("run.resume", { fromCheckpoint: inflight?.issueKey ?? null,
      done: counts(state.queue), bootId,
      prevEvent: prev?.event ?? null,
      gapSec: prev?.ts ? Math.round((Date.now() - Date.parse(prev.ts)) / 1000) : null,
      rssMB: Math.round(process.memoryUsage().rss / 1048576) });
    store.saveCheckpoint(state);
  }
  // Absolute window end persisted in checkpoint: a restart/resume must
  // neither extend nor shorten the official window (Claude final GO #5).
  if (durationMs > 0 && !state.endsAt) {
    state.endsAt = new Date(Date.parse(state.startedAt) + durationMs).toISOString();
    store.log("run.window", { startedAt: state.startedAt, endsAt: state.endsAt, durationMs });
    store.saveCheckpoint(state);
  }
  if (!dryRun && durationMs > 0) {
    const pRes = computePace({ measuredTokensPerFix: effectiveMeasuredTokensPerFix, dailyTokenCap: effectiveDailyTokenCap, durationMs, paceMs });
    effectivePaceMs = pRes.paceMs;
    computedSlots = pRes.slots;
    computedBudgetSlots = pRes.budgetSlots;
    store.log("budget.guard", { dailyTokenCap: effectiveDailyTokenCap, measuredTokensPerFix: effectiveMeasuredTokensPerFix, budgetSlots: computedBudgetSlots, slots: computedSlots, paceMs: effectivePaceMs });
  }
  let bootId = null; try { bootId = readFileSync("/proc/sys/kernel/random/boot_id", "utf8").trim(); } catch {}
  const heartbeat = setInterval(() =>
    store.log("heartbeat", { current: state.currentIssueKey, bootId,
      rssMB: Math.round(process.memoryUsage().rss / 1048576) }), heartbeatMs);
  // Heartbeat stays ref'd: an unref'd heartbeat lets Node exit silently
  // if a pending fixer promise loses its last ref'd handle (20 Dec stall).

  let consecutiveFailures = 0;
  const familyFailures = new Map();
  const suffixOf = q => q.rule ? (q.rule.includes(":") ? q.rule.split(":").pop() : q.rule) : "unknown";
  let slot = Number(state.slot ?? 0);
  const familyDeferredUntil = new Map(Object.entries(state.familyDeferredUntil ?? {}).map(([k,v])=>[k,Number(v)]));
  if (!state.rpdRequestsEstimate) state.rpdRequestsEstimate = Number(env.NIGHT_RPD_ALREADY_USED ?? 0);
  store.log("rpd.guard", { cap: rpdCap, guardAt: Math.floor(rpdCap*rpdGuardFraction), alreadyUsedEstimate: state.rpdRequestsEstimate, requestsPerAttemptCap });

  try {
      while (true) {
        while (true) {
          const pending = state.queue.filter(q => !DONE.includes(q.status));
          if (!pending.length) break;
          let item = pending.find(q => (familyDeferredUntil.get(suffixOf(q)) ?? 0) <= slot);
          if (!item) { // all remaining in cooldown: earliest resumes, never permanent/deadlocked
            item = [...pending].sort((a,b)=>(familyDeferredUntil.get(suffixOf(a))??0)-(familyDeferredUntil.get(suffixOf(b))??0))[0];
            store.log("family.cooldown_expired", { rule: suffixOf(item), slot, resumeSlot: familyDeferredUntil.get(suffixOf(item)) ?? slot, forced: true });
            familyDeferredUntil.delete(suffixOf(item));
          }
          slot += 1; state.slot = slot;
          state.currentIssueKey = item.issueKey;
          while (item.attempts < maxAttempts && !DONE.includes(item.status)) {
            item.attempts += 1; item.status = "fixing";
            store.log("issue.start", { issue: item.issueKey, attempt: item.attempts });
            store.saveCheckpoint(state);
            if (onIssue) await onIssue(item, state); // test hook: simulate kill here

            if (!dryRun && state.inputTokensTotal >= 0.8 * effectiveDailyTokenCap) {
              store.log("budget.cap_reached", { inputTokensTotal: state.inputTokensTotal, cap: 0.8 * effectiveDailyTokenCap });
              for (const qItem of state.queue) {
                if (qItem.status === "queued" || qItem.status === "fixing") {
                  qItem.status = "needs-human";
                  qItem.reason = "daily token budget guard (80% cap) — deferred";
                }
              }
              break;
            }

            if (!dryRun && (state.rpdRequestsEstimate ?? 0) + requestsPerAttemptCap > Math.floor(rpdCap * rpdGuardFraction)) {
              store.log("rpd.cap_reached", { rpdRequestsEstimate: state.rpdRequestsEstimate, guardAt: Math.floor(rpdCap*rpdGuardFraction), cap: rpdCap });
              for (const qItem of state.queue) if (!DONE.includes(qItem.status)) { qItem.status = "needs-human"; qItem.reason = `RPD guard: estimated ${state.rpdRequestsEstimate}/${rpdCap} requests used — parked before provider ceiling, retry next Pacific day`; }
              break;
            }
            const estimate = Math.max(estimateTokens(buildPrompt(item)) + 1024, dryRun ? 0 : 40000);
            const w = tokenLimiter.waitMs(estimate);
            if (w > 0) {
              store.log('quota_wait', { issue: item.issueKey, waitMs: w, usage: tokenLimiter.usageInWindow(), effectiveLimit: tokenLimiter.effectiveLimit });
            }
            await tokenLimiter.acquire(estimate);

            let fix;
            if (dryRun) {
              fix = await fixer(item, { dryRun, cwd: targetDir });
              store.log("tirion.done", { issue: item.issueKey, exit: fix.exitCode,
                dryRun: fix.dryRun, findings: fix.findings ?? null,
                detail: fix.detail ? fix.detail.slice(-300) : null });

              const actual = fix.usage?.totalTokens ?? fix.tokens ?? null;
              if (actual != null && actual > estimate) {
                tokenLimiter.record(actual - estimate);
              }

              item.status = "skipped";
              item.reason = "dry-run: Tirion plan generated, no model key yet — not claimed fixed";
              break;
            }

            // Live target flow when !dryRun
            let changedFiles = [];
            let snapshotFiles = [];
            if (targetDir) {
              try {
                const fsMod = await import("node:fs");
                const pathMod = await import("node:path");
                function walk(dir) {
                  for (const entry of fsMod.readdirSync(dir, { withFileTypes: true })) {
                    const full = pathMod.join(dir, entry.name);
                    if (entry.isDirectory()) {
                      if (entry.name !== "node_modules" && entry.name !== ".git" && entry.name !== "runs") {
                        walk(full);
                      }
                    } else if (entry.isFile()) {
                      try {
                        const content = fsMod.readFileSync(full, "utf8");
                        snapshotFiles.push({ path: pathMod.relative(targetDir, full), content });
                      } catch {}
                    }
                  }
                }
                walk(targetDir);
              } catch {}
            }

            fix = await fixer(item, { dryRun: false, cwd: targetDir });
            state.modelRequests += 1;
            state.rpdRequestsEstimate = (state.rpdRequestsEstimate ?? 0) + Number(fix.usage?.requests ?? fix.requests ?? fix.maxModelRequests ?? requestsPerAttemptCap);
            state.inputTokensTotal = (state.inputTokensTotal ?? 0) + (fix.usage?.inputTokens ?? 0);
            store.log('tirion.done', {issue:item.issueKey, exit:fix.exitCode, dryRun:fix.dryRun, findings:fix.findings??null, usage:fix.usage??null, copiedBack:fix.copiedBack??null, detail:fix.detail?fix.detail.slice(-300):null});

            const actualLive = fix.usage?.totalTokens ?? fix.tokens ?? null;
            if (actualLive != null && actualLive > estimate) {
              tokenLimiter.record(actualLive - estimate);
            }

            if (!dryRun && targetDir) {
              try {
                const fsMod = await import("node:fs");
                const pathMod = await import("node:path");
                const currentFiles = [];
                function walkCurr(dir) {
                  for (const entry of fsMod.readdirSync(dir, { withFileTypes: true })) {
                    const full = pathMod.join(dir, entry.name);
                    if (entry.isDirectory()) {
                      if (entry.name !== "node_modules" && entry.name !== ".git" && entry.name !== "runs") {
                        walkCurr(full);
                      }
                    } else if (entry.isFile()) {
                      try {
                        const content = fsMod.readFileSync(full, "utf8");
                        currentFiles.push({ path: pathMod.relative(targetDir, full), content });
                      } catch {}
                    }
                  }
                }
                walkCurr(targetDir);

                const snapMap = new Map(snapshotFiles.map(f => [f.path, f.content]));
                const currMap = new Map(currentFiles.map(f => [f.path, f.content]));

                for (const [p, content] of currMap.entries()) {
                  const oldContent = snapMap.get(p);
                  if (oldContent !== content) {
                    const oldLines = oldContent ? oldContent.split("\n") : [];
                    const newLines = content.split("\n");
                    let start = 0;
                    while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) {
                      start++;
                    }
                    let endOld = oldLines.length - 1;
                    let endNew = newLines.length - 1;
                    while (endOld >= start && endNew >= start && oldLines[endOld] === newLines[endNew]) {
                      endOld--;
                      endNew--;
                    }
                    const removed = Math.max(0, endOld - start + 1);
                    const added = Math.max(0, endNew - start + 1);
                    changedFiles.push({ path: p, content, added, removed });
                  }
                }
                for (const p of snapMap.keys()) {
                  if (!currMap.has(p)) {
                    changedFiles.push({ path: p, content: "", added: 0, removed: snapMap.get(p).split("\n").length });
                  }
                }
              } catch {}

              fix.files = changedFiles;
            }

            // Diff guard check if files present
            if (guardDiff && fix.files) {
              const dg = guardDiff({ files: fix.files, rule: item.rule });
              if (!dg.ok) {
                item.feedback = `diff-guard rejected: ${dg.reasons.join(", ")}`;
                item.status = item.attempts >= maxAttempts ? "needs-human" : "queued";
                item.reason = item.feedback;
                store.log("diff-guard.rejected", { issue: item.issueKey, reasons: dg.reasons });
                if (targetDir) {
                  try {
                    const fsMod = await import("node:fs");
                    const pathMod = await import("node:path");
                    const currMapSet = new Set();
                    function walkCurr(dir) {
                      for (const entry of fsMod.readdirSync(dir, { withFileTypes: true })) {
                        const full = pathMod.join(dir, entry.name);
                        if (entry.isDirectory()) {
                          if (entry.name !== "node_modules" && entry.name !== ".git" && entry.name !== "runs") {
                            walkCurr(full);
                          }
                        } else if (entry.isFile()) {
                          currMapSet.add(pathMod.relative(targetDir, full));
                        }
                      }
                    }
                    walkCurr(targetDir);
                    const snapMap = new Map(snapshotFiles.map(f => [f.path, f.content]));
                    for (const sf of snapshotFiles) {
                      fsMod.writeFileSync(pathMod.join(targetDir, sf.path), sf.content, "utf8");
                    }
                    for (const p of currMapSet) {
                      if (!snapMap.has(p)) {
                        try { fsMod.unlinkSync(pathMod.join(targetDir, p)); } catch {}
                      }
                    }
                  } catch {}
                }
                if (gitReset && existsSync(".git")) {
                  resetWorktree(store, item.issueKey, gitReset);
                }
                if (item.attempts < maxAttempts) continue;
                break;
              }
            }

            if (diffReviewer && !dryRun && changedFiles.length > 0) {
              const review = await diffReviewer(item, changedFiles);
              store.log("omega.review", { issue: item.issueKey, decision: review.decision, reason: review.reason, fallback: !!review.fallback });
              if (review.decision === "reject") {
                item.status = "needs-human";
                item.reason = "omega diff-review rejected: " + review.reason;
                restoreSnapshot(targetDir, snapshotFiles);
                if (gitReset && existsSync(".git")) {
                  resetWorktree(store, item.issueKey, gitReset);
                }
                break;
              }
            }

            let salvaged = false;
            if (!fix.ok && fix.retryLater && changedFiles.length > 0) {
              salvaged = true;
              store.log("quota.applied_despite_exit75", { issue: item.issueKey });
            }

            if (salvaged) {
              item.attempts = Math.max(0, item.attempts - 1);
            }

            if (!fix.ok && !salvaged) {
              if (fix.retryLater) {
                const attemptNum = item.attempts;
                const backoffSec = Math.min(900, 60 * Math.pow(2, Math.max(0, attemptNum - 1)));
                const jitter = randomInt(0, 10000) / 1000;
                const sleepMs = (backoffSec + jitter) * 1000;
                store.log("quota.backoff", { issue: item.issueKey, attempt: attemptNum, backoffSec });
                await sleepImpl(effectivePaceMs ? Math.max(effectivePaceMs, sleepMs) : sleepMs);
              }
              item.reason = fix.retryLater ? "provider error (exit 75), retry later" : `tirion exit ${fix.exitCode}`;
              if (item.attempts >= maxAttempts) item.status = "needs-human";
              restoreSnapshot(targetDir, snapshotFiles);
              if (gitReset && existsSync(".git") && item.status === "needs-human") {
                resetWorktree(store, item.issueKey, gitReset);
              }
              continue;
            }

            item.status = "verifying";
            const testRunnerFn = targetDir ? () => runTargetTests({ cwd: targetDir }) : undefined;
            let v = await verifier({ queue: state.queue, testRunner: testRunnerFn });

            // Rerun once if verifier tests fail on first try
            if (!v.tests.pass) {
              store.log("verifier.rerun", { issue: item.issueKey });
              v = await verifier({ queue: state.queue, testRunner: testRunnerFn });
            }

            store.log("verify", { issue: item.issueKey, tests: v.tests.pass ? "pass" : "fail", gate: v.gate });
            if (v.tests.pass) {
              if (!dryRun && targetDir && githubClient) {
                const prResult = await runPrGateFlow({
                  issue: item,
                  github: githubClient,
                  sonar: {
                    project: sonarProject,
                    poll: pollImpl
                  },
                  files: fix.files,
                  title: `Fix ${item.rule} in ${item.component}:${item.line}`,
                  body: `Issue: ${item.issueKey}`,
                  message: `Fix rule ${item.rule} in component:line`,
                  branchSuffix: `${store.runId}-${item.attempts}`,
                  log: (e, f) => store.log(e, f)
                });
                if (prResult.merged) {
                  item.status = "fixed";
                  item.prNumber = prResult.prNumber;
                  item.prUrl = prResult.prUrl;
                  item.reason = "tirion fix + tests pass + PR merged";
                } else {
                  item.status = "needs-human";
                  item.reason = `PR gate failed (${prResult.gate?.status ?? "unknown"}) — restore & needs human`;
                  restoreSnapshot(targetDir, snapshotFiles);
                  if (gitReset && existsSync(".git")) {
                    resetWorktree(store, item.issueKey, gitReset);
                  }
                }
              } else {
                item.status = "fixed";
                item.reason = "tirion fix + tests pass";
              }
            } else {
              item.reason = "tests failed after fix — revert branch, needs human";
              if (targetDir && existsSync(".git") && gitReset) {
                resetWorktree(store, item.issueKey, gitReset);
              }
              if (item.attempts >= maxAttempts) item.status = "needs-human";
              if (gitReset && existsSync(".git") && item.status === "needs-human") {
                resetWorktree(store, item.issueKey, gitReset);
              }
            }
          }
            const ruleSuffix = item.rule ? (item.rule.includes(":") ? item.rule.split(":").pop() : item.rule) : "unknown";
            if (item.status === "fixed") {
              familyFailures.set(ruleSuffix, 0);
            } else if (!dryRun && item.status === "needs-human") {
              const fails = (familyFailures.get(ruleSuffix) || 0) + 1;
              familyFailures.set(ruleSuffix, fails);
              consecutiveFailures++;
              if (fails >= 2) {
                const resumeSlot = slot + familyCooldownSlots;
                familyDeferredUntil.set(ruleSuffix, resumeSlot);
                state.familyDeferredUntil = Object.fromEntries(familyDeferredUntil);
                store.log("family.deferred", { rule: ruleSuffix, count: fails, slot, cooldownSlots: familyCooldownSlots, resumeSlot, permanent: false });
                familyFailures.set(ruleSuffix, 0);
              }
              if (!dryRun && consecutiveFailures >= 3) {
                const cooldown = effectivePaceMs || 300000;
                store.log("circuit_open", { consecutiveFailures, cooldownMs: cooldown });
                await sleepImpl(cooldown);
                consecutiveFailures = 0;
                store.log("circuit_closed", {});
              }
            }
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
          if (effectivePaceMs) await sleepImpl(effectivePaceMs);
        }

        const elapsed = Date.now() - Date.parse(state.startedAt);
        const allDone = state.queue.every(i => DONE.includes(i.status));
        if (durationMs > 0 && elapsed < durationMs && allDone) {
          store.log("daemon.idle", { elapsed, durationMs });
          await sleepImpl(effectivePaceMs > 0 ? effectivePaceMs : 30000);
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
      lock.release();
    }
  }
