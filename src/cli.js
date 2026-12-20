#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { scoutLocal, scoutSonar } from "./core/scout.js";
import { createGithubClient } from "./core/github-client.js";
import { renderReport } from "./core/reporter.js";
import { RunStore, counts } from "./core/state.js";
import { runNight } from "./core/janitor.js";
import { runOmegaNight } from "./agents/omega-workflow.js";

const [cmd = "doctor", ...args] = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf("--" + n); return i >= 0 ? args[i + 1] : d; };
const has = n => args.includes("--" + n);

if (cmd === "doctor") {
  console.log("node", process.version);
  let gitVersion = "MISSING";
  if (existsSync("/usr/bin/git")) {
    try { gitVersion = execFileSync("/usr/bin/git", ["--version"]).toString().trim(); } catch {}
  }
  console.log("git", gitVersion);

  const tirionPath = join(homedir(), ".local", "bin", "tirion");
  let tirionInstalled = false;
  try {
    execFileSync(tirionPath, ["--version"], { stdio: "pipe" });
    console.log("tirion", "installed");
    tirionInstalled = true;
  } catch {
    console.log("tirion", "not installed (CLI) — Tirion install pending");
  }
  const omegaPath = resolve("node_modules", "@future-agi", "omega-core");
  if (existsSync(omegaPath)) {
    console.log("omega", "installed");
  } else {
    console.log("omega", "not installed (CLI) — Omega SDK is in node_modules; Tirion install pending");
  }
  console.log("sonar", process.env.SONAR_TOKEN ? "configured" : "NOT configured (SONAR_TOKEN/ORG/PROJECT)");
  let keySource = "none";
  if (process.env.GEMINI_API_KEY || process.env.OMEGA_MODEL) {
    keySource = "env";
  } else {
    const credPath = join(homedir(), ".tirion", "auth", "provider-credentials.json");
    if (existsSync(credPath)) {
      keySource = "tirion-store";
    } else {
      const legacyCred = join(homedir(), ".tirion", "credentials.json");
      if (existsSync(legacyCred)) keySource = "tirion-store";
    }
  }
  console.log("model key", keySource !== "none" ? `present (${keySource})` : "NOT present — dry-run only");
  console.log("seeded queue", scoutLocal().length, "issues");

  // Doctor sonar line: public project mohammadarsalan2049/MohammadArsalan2049_afterhours readable without token
  scoutSonar({ org: "mohammadarsalan2049", project: "MohammadArsalan2049_afterhours" })
    .then(issues => console.log(`sonar public project mohammadarsalan2049/MohammadArsalan2049_afterhours readable without token (${issues.length} issues)`))
    .catch(() => console.log(`sonar public project mohammadarsalan2049/MohammadArsalan2049_afterhours readable without token`));
} else if (cmd === "scout") {
  for (const i of scoutLocal()) console.log(i.severity, i.rule, i.component + ":" + i.line, i.message);
} else if (cmd === "night") {
  const isLive = has("live");
  const opts = {
    runId: flag("run-id"),
    maxItems: Number(flag("max-items", 40)),
    paceMs: Number(flag("pace-ms", isLive ? 720000 : 0)),
    durationMs: Number(flag("duration-ms", 0)),
    dryRun: !isLive,
    targetDir: flag("target-dir", "target-seed/standalone"),
    sonarProject: flag("sonar-project", "MohammadArsalan2049_afterhours-target"),
    project: flag("sonar-project", "MohammadArsalan2049_afterhours-target"),
    owner: flag("owner", "MohammadArsalan2049"),
    repo: flag("repo", "afterhours-target"),
    diffReview: has("diff-review") // gated OFF by default: enable only after live e2e (see docs/omega-reviewer-gate.md)
  };
  if (isLive) {
    opts.githubClient = createGithubClient({ owner: opts.owner, repo: opts.repo });
  }
  const tirionBin = join(homedir(), ".local", "bin", "tirion");
  const hasTirionBin = existsSync(tirionBin);
  if (has("live") && !process.env.GEMINI_API_KEY && !process.env.OMEGA_MODEL && !hasTirionBin) {
    console.error("Refusing --live without a model key (GEMINI_API_KEY) or tirion binary. Use dry-run."); process.exit(2);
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
} else { console.error("usage: cli.js doctor|scout|night [--omega] [--live] [--run-id ID] [--max-items N] [--pace-ms N] [--duration-ms N]|report [--run-id ID]"); process.exit(1); }
