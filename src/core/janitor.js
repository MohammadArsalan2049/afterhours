import { RunStore, newState, counts, DONE, nowIso } from "./state.js";
import { scoutLocal, scoutSonar } from "./scout.js";
import { verify } from "./verifier.js";
import { runTirion } from "../workers/tirion.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** Core loop. Checkpoint after every issue; resume skips finished work.
 *  dryRun (default): Tirion plan only, item ends skipped/dry-run — never
 *  claimed fixed. Live: max 2 attempts, verify after each, gate decides. */
export async function runNight({
  runId, runsDir = "runs", maxItems = 40, maxAttempts = 2, dryRun = true,
  paceMs = 0, heartbeatMs = 5 * 60_000, targetDir, env = process.env,
  fixer = runTirion, verifier = verify, onIssue = null,
} = {}) {
  const store = new RunStore({ runsDir, runId });
  let state = store.loadCheckpoint();
  const resumed = Boolean(state && !state.finishedAt);
  if (!state || state.finishedAt) {
    const queue = (env.SONAR_TOKEN && env.SONAR_ORG && env.SONAR_PROJECT)
      ? await scoutSonar({ token: env.SONAR_TOKEN, org: env.SONAR_ORG, project: env.SONAR_PROJECT })
      : scoutLocal(targetDir);
    state = newState({ runId: store.runId, queue, maxItems,
      spendCapUsd: Number(env.NIGHT_SPEND_CAP_USD ?? 0), mode: dryRun ? "dry-run" : "live" });
    const before = await verifier({ queue: state.queue });
    state.gateBefore = before.gate;
    store.log("run.start", { mode: state.mode, gate: state.gateBefore, queue: state.queue.length,
      source: state.queue[0]?.source ?? "none" });
    store.saveCheckpoint(state);
  } else {
    store.log("run.resume", { fromCheckpoint: state.currentIssueKey,
      done: counts(state.queue) });
  }
  const heartbeat = setInterval(() =>
    store.log("heartbeat", { current: state.currentIssueKey }), heartbeatMs);
  heartbeat.unref?.();
  try {
    for (const item of state.queue) {
      if (DONE.includes(item.status)) continue; // resume: never redo finished
      state.currentIssueKey = item.issueKey;
      while (item.attempts < maxAttempts && !DONE.includes(item.status)) {
        item.attempts += 1; item.status = "fixing";
        store.log("issue.start", { issue: item.issueKey, attempt: item.attempts });
        store.saveCheckpoint(state);
        if (onIssue) await onIssue(item, state); // test hook: simulate kill here
        const fix = await fixer(item, { dryRun });
        if (!dryRun) state.modelRequests += 1;
        store.log("tirion.done", { issue: item.issueKey, exit: fix.exitCode,
          dryRun: fix.dryRun, findings: fix.findings ?? null });
        if (dryRun) {
          item.status = "skipped";
          item.reason = "dry-run: Tirion plan generated, no model key yet — not claimed fixed";
          break;
        }
        if (!fix.ok) {
          item.reason = fix.retryLater ? "provider error (exit 75), retry later" : `tirion exit ${fix.exitCode}`;
          if (item.attempts >= maxAttempts) item.status = "needs-human";
          continue;
        }
        item.status = "verifying";
        const v = await verifier({ queue: state.queue.map(q =>
          q.issueKey === item.issueKey ? { ...q, status: "fixed" } : q) });
        store.log("verify", { issue: item.issueKey, tests: v.tests.pass ? "pass" : "fail", gate: v.gate });
        if (v.tests.pass) { item.status = "fixed"; item.reason = "tirion fix + tests pass"; }
        else { item.reason = "tests failed after fix — revert branch, needs human";
          if (item.attempts >= maxAttempts) item.status = "needs-human"; }
      }
      if (!DONE.includes(item.status)) item.status = "needs-human";
      store.log(item.status === "fixed" ? "issue.fixed" : "issue.skipped",
        { issue: item.issueKey, status: item.status, reason: item.reason ?? null, attempts: item.attempts });
      state.currentIssueKey = null;
      store.saveCheckpoint(state);
      if (paceMs) await sleep(paceMs);
    }
    const after = await verifier({ queue: state.queue });
    state.gateAfter = after.gate; state.finishedAt = nowIso();
    store.saveCheckpoint(state);
    const c = counts(state.queue);
    store.log("run.end", { ...c, gate: state.gateAfter, resumed,
      durationH: +((Date.parse(state.finishedAt) - Date.parse(state.startedAt)) / 3.6e6).toFixed(4) });
    return { state, store, resumed };
  } finally { clearInterval(heartbeat); }
}
