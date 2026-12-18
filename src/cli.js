#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { scoutLocal } from "./core/scout.js";
import { runNight } from "./core/janitor.js";
import { renderReport } from "./core/reporter.js";
import { RunStore, counts } from "./core/state.js";
import { runOmegaNight } from "./agents/omega-workflow.js";

const [cmd = "doctor", ...args] = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const has = n => args.includes("--" + n);

if (cmd === "doctor") {
  console.log("node", process.version);
  try { console.log("git", execFileSync("git", ["--version"]).toString().trim()); } catch { console.log("git MISSING"); }
  for (const bin of ["tirion", "omega"]) {
    try { execFileSync(bin, ["--version"], { stdio: "pipe" }); console.log(bin, "installed"); }
    catch { console.log(bin, "not installed (CLI) — Omega SDK is in node_modules; Tirion install pending"); }
  }
  console.log("sonar", process.env.SONAR_TOKEN ? "configured" : "NOT configured (SONAR_TOKEN/ORG/PROJECT)");
  console.log("model key", process.env.GEMINI_API_KEY || process.env.OMEGA_MODEL ? "present" : "NOT present — dry-run only");
  console.log("seeded queue", scoutLocal().length, "issues");
} else if (cmd === "scout") {
  for (const i of scoutLocal()) console.log(i.severity, i.rule, i.component + ":" + i.line, i.message);
} else if (cmd === "night") {
  const opts = { runId: flag("run-id"), maxItems: Number(flag("max-items", 40)),
    paceMs: Number(flag("pace-ms", 0)), dryRun: !has("live") };
  if (has("live") && !process.env.GEMINI_API_KEY && !process.env.OMEGA_MODEL) {
    console.error("Refusing --live without a model key (GEMINI_API_KEY). Use dry-run."); process.exit(2);
  }
  if (has("omega")) {
    const out = await runOmegaNight(opts);
    console.log("omega workflow status:", out.status ?? out);
  } else {
    const { state, store, resumed } = await runNight(opts);
    console.log(JSON.stringify({ runId: state.runId, resumed, mode: state.mode,
      gate: `${state.gateBefore}->${state.gateAfter}`, ...counts(state.queue),
      log: store.logPath, checkpoint: store.checkpointPath }, null, 2));
  }
} else if (cmd === "report") {
  const runsDir = "runs";
  const runId = flag("run-id") ?? readdirSync(runsDir).filter(f => f.endsWith(".checkpoint.json"))
    .sort().at(-1)?.replace(".checkpoint.json", "");
  if (!runId) { console.error("no checkpoint in runs/"); process.exit(1); }
  const store = new RunStore({ runsDir, runId });
  const state = store.loadCheckpoint();
  mkdirSync("reports", { recursive: true });
  const path = join("reports", `${runId}-morning-report.md`);
  writeFileSync(path, renderReport(state, store.readLog()));
  console.log(path);
} else { console.error("usage: cli.js doctor|scout|night [--omega] [--live] [--run-id ID] [--max-items N] [--pace-ms N]|report [--run-id ID]"); process.exit(1); }
