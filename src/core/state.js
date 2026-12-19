import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, openSync, writeSync, fsyncSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { createHash } from "node:crypto";
import { scrubValue } from "./scrub.js";

export const nowIso = () => new Date().toISOString();
export function makeRunId(date = new Date()) {
  return "night-" + date.toISOString().replace(/[:.]/g, "-").replace("T", "_").slice(0, 24);
}

export function computeHash(prevHash, objClean) {
  const h = createHash("sha256");
  h.update(String(prevHash) + JSON.stringify(objClean));
  return h.digest("hex");
}

export class RunStore {
  constructor({ runsDir = "runs", runId = makeRunId() } = {}) {
    // Sanitize CLI-supplied runId: no path separators / traversal (S8707)
    const safeRunId = String(runId).replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.{2,}/g, ".");
    this.runsDir = runsDir; this.runId = safeRunId || makeRunId();
    this.logPath = join(runsDir, `${this.runId}.jsonl`);
    this.checkpointPath = join(runsDir, `${this.runId}.checkpoint.json`);
    for (const p of [this.logPath, this.checkpointPath]) {
      if (!resolve(p).startsWith(resolve(runsDir) + sep)) throw new Error("run path escapes runsDir");
    }
    mkdirSync(runsDir, { recursive: true });
  }

  getLastHash() {
    const lines = this.readLog();
    if (lines.length === 0) return "0".repeat(64);
    return lines[lines.length - 1].hash ?? "0".repeat(64);
  }

  log(event, fields = {}) {
    const prevHash = this.getLastHash();
    const scrubbedFields = scrubValue(fields);
    const entryData = { ts: nowIso(), run: this.runId, event, ...scrubbedFields };
    const hash = computeHash(prevHash, entryData);
    const lineObj = { prevHash, ...entryData, hash };
    const lineStr = JSON.stringify(lineObj) + "\n";

    try {
      const fd = openSync(this.logPath, "a");
      writeSync(fd, lineStr);
      fsyncSync(fd);
      import("node:fs").then(fs => fs.closeSync(fd)).catch(() => {});
    } catch {
      appendFileSync(this.logPath, lineStr);
    }
    return lineObj;
  }

  saveCheckpoint(state) {
    mkdirSync(dirname(this.checkpointPath), { recursive: true });
    const scrubbedState = scrubValue(state);
    const tmp = this.checkpointPath + ".tmp";
    const data = JSON.stringify({ ...scrubbedState, savedAt: nowIso() }, null, 2);
    try {
      const fd = openSync(tmp, "w");
      writeSync(fd, data);
      fsyncSync(fd);
      import("node:fs").then(fs => fs.closeSync(fd)).catch(() => {});
    } catch {
      writeFileSync(tmp, data);
    }
    try {
      renameSync(tmp, this.checkpointPath);
      const dirFd = openSync(dirname(this.checkpointPath), "r");
      fsyncSync(dirFd);
      import("node:fs").then(fs => fs.closeSync(dirFd)).catch(() => {});
    } catch {}

    this.log("checkpoint", { current: scrubbedState.currentIssueKey ?? null,
      done: scrubbedState.queue.filter(i => ["fixed","skipped","needs-human"].includes(i.status)).length,
      queue: scrubbedState.queue.length });
  }

  loadCheckpoint() {
    if (!existsSync(this.checkpointPath)) return null;
    return JSON.parse(readFileSync(this.checkpointPath, "utf8"));
  }

  readLog() {
    if (!existsSync(this.logPath)) return [];
    return readFileSync(this.logPath, "utf8").split("\n").filter(Boolean).map(l => {
      try { return JSON.parse(l); } catch { return null; }
    }).filter(Boolean);
  }
}

export function verifyLogChain(lines) {
  let prev = "0".repeat(64);
  for (const line of lines) {
    if (line.prevHash !== prev) return false;
    const { prevHash, hash, ...rest } = line;
    const expectedHash = computeHash(prev, rest);
    if (hash !== expectedHash) return false;
    prev = hash;
  }
  return true;
}

export function newState({ runId, queue, maxItems = 40, spendCapUsd = 0, mode = "dry-run" }) {
  return { runId, startedAt: nowIso(), finishedAt: null, mode, queue: queue.slice(0, maxItems),
    currentIssueKey: null, gateBefore: null, gateAfter: null, slot: 0, familyDeferredUntil: {}, rpdRequestsEstimate: 0, inputTokensTotal: 0,
    coverageBefore: null, coverageAfter: null, spendCapUsd, maxItems, modelRequests: 0 };
}
export const DONE = ["fixed", "skipped", "needs-human"];
export const counts = q => ({
  fixed: q.filter(i => i.status === "fixed").length,
  skipped: q.filter(i => i.status === "skipped").length,
  needsHuman: q.filter(i => i.status === "needs-human").length,
  queued: q.filter(i => !DONE.includes(i.status)).length, total: q.length });
