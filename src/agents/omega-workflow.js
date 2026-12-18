// Omega wiring (pinned @future-agi/omega-core 1.4.2, real API checked in
// node_modules types): defineWorkflow + toolStep + createOmega().runWorkflow.
// Deterministic tools do Scout/Janitor/Report — zero model quota. The Janitor
// tool checkpoints per issue; Omega checkpoints per workflow step and its
// events are mirrored into the run log. No agent/model step runs without a key.
import { createOmega, defineWorkflow, inputStep, outputStep, toolStep } from "@future-agi/omega-core";
import { scoutLocal } from "../core/scout.js";
import { runNight } from "../core/janitor.js";
import { renderReport } from "../core/reporter.js";
import { RunStore } from "../core/state.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const tool = (name, description, execute) => ({
  name, description, mutating: name !== "afterhours_scout",
  inputSchema: { type: "object", properties: {}, additionalProperties: true }, execute });

export function buildOmegaWorkflow(opts = {}) {
  const scout = tool("afterhours_scout", "Rank the Sonar-style issue queue (read-only)",
    async () => ({ queue: scoutLocal(opts.targetDir).length,
      top: scoutLocal(opts.targetDir).slice(0, 5).map(i => i.issueKey) }));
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
  return defineWorkflow({ id: "afterhours-night-janitor", name: "AfterHours Night Janitor",
    description: "Scout -> Janitor (Tirion+Verifier, checkpoint per issue) -> Reporter",
    steps: [inputStep("input"), toolStep("scout", scout), toolStep("janitor", janitor),
      toolStep("report", report), outputStep("output")] });
}
export async function runOmegaNight(opts = {}) {
  const app = createOmega();
  const workflow = buildOmegaWorkflow(opts);
  return app.runWorkflow(workflow, { runId: opts.runId ?? "night" },
    { nodeCache: false,
      onEvent: async e => { if (opts.onOmegaEvent) opts.onOmegaEvent(e); } });
}
