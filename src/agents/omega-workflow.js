// Omega workflow wiring (pinned @future-agi/omega-core 1.4.2).
// Steps: input -> scout -> janitor -> report -> output.
// Scout tool reads Sonar public API itself (scoutSonar defaults) with fallback fixture labeled.
// Triage tool: real model ranking via Tirion headless prompt asking rank top issues JSON;
// in dryRun mode triage returns deterministic ranking labeled mode:'dry-run-deterministic', never fake model.
import { createOmega, defineWorkflow, inputStep, outputStep, toolStep } from "@future-agi/omega-core";
import { scoutSonar, scoutLocal, rankQueue } from "../core/scout.js";
import { runNight } from "../core/janitor.js";
import { renderReport } from "../core/reporter.js";
import { RunStore } from "../core/state.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { runTirion } from "../workers/tirion.js";

const tool = (name, description, execute) => ({
  name, description, mutating: name !== "afterhours_scout" && name !== "afterhours_triage",
  inputSchema: { type: "object", properties: {}, additionalProperties: true }, execute });

export function buildOmegaWorkflow(opts = {}) {
  const scout = tool("afterhours_scout", "Rank the Sonar issue queue (Sonar public API with fixture fallback)",
    async () => {
      const issues = await scoutSonar({ token: opts.token, org: opts.org, project: opts.project, fetchImpl: opts.fetchImpl });
      return { queueLength: issues.length, top: issues.slice(0, 5).map(i => i.issueKey) };
    });

  const triage = tool("afterhours_triage", "Triage Sonar issues via Tirion headless prompt or deterministic dry-run",
    async (input = {}) => {
      const issues = input.issues || [];
      const dryRun = opts.dryRun !== false;
      if (dryRun) {
        const ranked = [...issues].sort((a, b) =>
          ((a.effortMinutes ?? 30) - (b.effortMinutes ?? 30)) ||
          a.issueKey.localeCompare(b.issueKey)
        ).map(i => i.issueKey);
        return { mode: "dry-run-deterministic", ranked };
      }
      const prompt = `Rank the following issues in priority order:\n${JSON.stringify(issues, null, 2)}`;
      const res = await runTirion({ rule: "triage", component: "workflow", message: prompt }, { dryRun: false, ...opts });
      return { mode: "live", res };
    });

  const janitor = tool("afterhours_janitor",
    "Run checkpointed fix/verify loop (Tirion per issue; dry-run without key)",
    async () => {
      const { state } = await runNight(opts);
      return { runId: state.runId, mode: state.mode, gateAfter: state.gateAfter,
        queue: state.queue.length };
    });

  const report = tool("afterhours_report", "Render morning report from checkpoint + log",
    async () => {
      const store = new RunStore({ runsDir: opts.runsDir ?? "runs", runId: opts.runId });
      const state = store.loadCheckpoint();
      if (!state) return { error: "no checkpoint found" };
      mkdirSync("reports", { recursive: true });
      const path = join("reports", `${state.runId}-morning-report.md`);
      writeFileSync(path, renderReport(state, store.readLog()));
      return { report: path };
    });

  return defineWorkflow({
    id: "afterhours-night-janitor",
    name: "AfterHours Night Janitor",
    description: "Scout -> Janitor (Tirion+Verifier, checkpoint per issue) -> Reporter",
    steps: [
      inputStep("input"),
      toolStep("scout", scout),
      toolStep("triage", triage),
      toolStep("janitor", janitor),
      toolStep("report", report),
      outputStep("output")
    ]
  });
}

export async function runOmegaNight(opts = {}) {
  const app = createOmega();
  const workflow = buildOmegaWorkflow(opts);
  return app.runWorkflow(workflow, { runId: opts.runId ?? "night" },
    { nodeCache: false,
      onEvent: async e => { if (opts.onOmegaEvent) opts.onOmegaEvent(e); } });
}
