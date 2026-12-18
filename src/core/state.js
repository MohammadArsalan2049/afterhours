import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const nowIso = () => new Date().toISOString();
export function makeRunId(date = new Date()) {
  return "night-" + date.toISOString().replace(/[:.]/g, "-").replace("T", "_").slice(0, 24);
}
export class RunStore {
  constructor({ runsDir = "runs", runId = makeRunId() } = {}) {
    this.runsDir = runsDir; this.runId = runId;
    this.logPath = join(runsDir, `${runId}.jsonl`);
    this.checkpointPath = join(runsDir, `${runId}.checkpoint.json`);
    mkdirSync(runsDir, { recursive: true });
  }
  log(event, fields = {}) {
    const line = { ts: nowIso(), run: this.runId, event, ...fields };
    appendFileSync(this.logPath, JSON.stringify(line) + "\n");
    return line;
  }
  saveCheckpoint(state) {
    mkdirSync(dirname(this.checkpointPath), { recursive: true });
    const tmp = this.checkpointPath + ".tmp";
    writeFileSync(tmp, JSON.stringify({ ...state, savedAt: nowIso() }, null, 2));
    renameSync(tmp, this.checkpointPath); // atomic on same filesystem
    this.log("checkpoint", { current: state.currentIssueKey ?? null,
      done: state.queue.filter(i => ["fixed","skipped","needs-human"].includes(i.status)).length,
      queue: state.queue.length });
  }
  loadCheckpoint() {
    if (!existsSync(this.checkpointPath)) return null;
    return JSON.parse(readFileSync(this.checkpointPath, "utf8"));
  }
  readLog() {
    if (!existsSync(this.logPath)) return [];
    return readFileSync(this.logPath, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l));
  }
}
export function newState({ runId, queue, maxItems = 40, spendCapUsd = 0, mode = "dry-run" }) {
  return { runId, startedAt: nowIso(), finishedAt: null, mode, queue: queue.slice(0, maxItems),
    currentIssueKey: null, gateBefore: null, gateAfter: null,
    coverageBefore: null, coverageAfter: null, spendCapUsd, maxItems, modelRequests: 0 };
}
export const DONE = ["fixed", "skipped", "needs-human"];
export const counts = q => ({
  fixed: q.filter(i => i.status === "fixed").length,
  skipped: q.filter(i => i.status === "skipped").length,
  needsHuman: q.filter(i => i.status === "needs-human").length,
  queued: q.filter(i => !DONE.includes(i.status)).length, total: q.length });
