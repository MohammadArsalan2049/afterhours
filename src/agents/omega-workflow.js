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
import { applyTriage, deterministicTriage } from "../core/triage.js";
import { reviewDiff } from "../core/diff-review.js";

export { applyTriage };

const tool = (name, description, execute) => ({
  name, description, mutating: name !== "afterhours_scout" && name !== "afterhours_triage",
  inputSchema: { type: "object", properties: {}, additionalProperties: true }, execute });

export function buildOmegaWorkflow(opts = {}) {
  const shared = { issues: null, triage: null };

  const scout = tool("afterhours_scout", "Rank the Sonar issue queue (Sonar public API with fixture fallback)",
    async () => {
      const issues = (opts.env?.SONAR_TOKEN && opts.env?.SONAR_ORG && opts.env?.SONAR_PROJECT)
        ? await scoutSonar({ token: opts.env.SONAR_TOKEN, org: opts.env.SONAR_ORG, project: opts.env.SONAR_PROJECT, fetchImpl: opts.fetchImpl })
        : await scoutSonar({ token: opts.token, org: opts.org, project: opts.project, fetchImpl: opts.fetchImpl });
      shared.issues = issues;
      return { queueLength: issues.length, top: issues.slice(0, 5).map(i => i.issueKey), issues };
    });

  const triage = tool("afterhours_triage", "Triage Sonar issues via Tirion headless prompt or deterministic dry-run",
    async (input = {}) => {
      const issues = shared.issues ?? input.issues ?? [];
      const dryRun = opts.dryRun !== false;
      if (dryRun) {
        shared.triage = deterministicTriage(issues);
        return { mode: shared.triage.mode, ranked: shared.triage.rankedKeys, skipped: shared.triage.skipKeys };
      }
      const compactIssues = issues.map(i => ({
        issueKey: i.issueKey,
        rule: i.rule,
        severity: i.severity,
        effortMinutes: i.effortMinutes
      }));
      const prompt = JSON.stringify({ instruction: "Rank and triage issues. Return JSON only in format {\"ranked\":[...],\"skip\":[...]}", issues: compactIssues });
      try {
        const res = await runTirion({ rawPrompt: prompt, rule: "triage", component: "workflow", message: prompt }, { dryRun: false, cwd: opts.targetDir ?? process.cwd(), ...opts, maxModelRequests: 3 });
        const text = res.detail ?? '';
        const start = text.indexOf('{');
        const end = text.lastIndexOf('}');
        if (start !== -1 && end !== -1 && end > start) {
          const parsed = JSON.parse(text.substring(start, end + 1));
          shared.triage = {
            mode: 'live',
            rankedKeys: parsed.ranked ?? [],
            skipKeys: parsed.skip ?? []
          };
        } else {
          throw new Error("No JSON block found");
        }
      } catch {
        shared.triage = {
          ...deterministicTriage(issues),
          mode: 'live-fallback-deterministic'
        };
      }
      const applied = applyTriage(issues, shared.triage.rankedKeys, shared.triage.skipKeys);
      const finalOrder = applied.queue.map(i => i.issueKey);
      shared.issues = [...applied.queue, ...applied.skipped];

      try {
        const runsDir = opts.runsDir ?? "runs";
        mkdirSync(runsDir, { recursive: true });
        const runId = opts.runId ?? "night";
        const traceObj = {
          runId,
          scoutOrder: issues.map(i => i.issueKey),
          triage: {
            mode: shared.triage.mode,
            ranked: shared.triage.rankedKeys,
            skipped: shared.triage.skipKeys
          },
          finalOrder,
          ts: new Date().toISOString()
        };
        writeFileSync(join(runsDir, `${runId}.omega-trace.json`), JSON.stringify(traceObj, null, 2), "utf8");

        mkdirSync("reports", { recursive: true });
        const scoutPosMap = new Map(issues.map((i, idx) => [i.issueKey, idx + 1]));
        const finalPosMap = new Map([...applied.queue, ...applied.skipped].map((i, idx) => [i.issueKey, idx + 1]));
        const skippedMap = new Map(applied.skipped.map(i => [i.issueKey, i.reason]));

        const mdLines = [
          `# Triage Report - ${runId}`,
          ``,
          `| Position | Issue Key | Rule | Severity | Scout Pos -> Final Pos | Skipped / Reason |`,
          `|---|---|---|---|---|---|`
        ];
        let pos = 1;
        for (const item of applied.queue) {
          const sPos = scoutPosMap.get(item.issueKey) ?? "-";
          mdLines.push(`| ${pos} | ${item.issueKey} | ${item.rule} | ${item.severity} | ${sPos} -> ${pos} | - |`);
          pos++;
        }
        for (const item of applied.skipped) {
          const sPos = scoutPosMap.get(item.issueKey) ?? "-";
          const reason = skippedMap.get(item.issueKey) ?? "skipped";
          mdLines.push(`| - | ${item.issueKey} | ${item.rule} | ${item.severity} | ${sPos} -> - | ${reason} |`);
        }
        writeFileSync(join("reports", `triage-${runId}.md`), mdLines.join("\n"), "utf8");
      } catch {}

      return { mode: shared.triage.mode, ranked: shared.triage.rankedKeys, skipped: shared.triage.skipKeys };
    });

  const janitor = tool("afterhours_janitor",
    "Run checkpointed fix/verify loop (Tirion per issue; dry-run without key)",
    async () => {
      const dryRun = opts.dryRun !== false;
      const diffReviewer = (opts.diffReview === true && !dryRun)
        ? (issue, files) => reviewDiff({ issue, files, runTirionImpl: (i, o) => runTirion(i, { ...o, cwd: opts.targetDir ?? process.cwd() }) })
        : null;
      const { state } = await runNight({
        ...opts,
        diffReviewer,
        project: opts.project ?? opts.sonarProject,
        queue: shared.issues ?? undefined,
        triage: shared.triage ?? undefined
      });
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
    description: "Scout -> Triage -> Janitor (with Diff-Review, Tirion + Verifier) -> Report",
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
