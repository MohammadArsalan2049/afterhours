import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

export function buildPrompt(issue) {
  return [
    "Fix exactly one SonarQube issue and nothing else.",
    `Rule: ${issue.rule}  File: ${issue.component}${issue.line ? ":" + issue.line : ""}`,
    `Issue: ${issue.message}`,
    "Keep behaviour identical, add/adjust tests if needed, do not weaken lint/gate config.",
    "Work on a branch for this issue, never commit directly to main.",
  ].join("\n");
}
/** Tirion headless worker. dryRun=true (default without a model key):
 *  returns the exact plan/command, changes nothing, claims no fix. */
export async function runTirion(issue, { dryRun = true, resultFile = "runs/tirion-result.json",
    timeoutMs = 15 * 60_000, cwd = process.cwd(), execImpl = execFile } = {}) {
  const prompt = buildPrompt(issue);
  const argv = ["--prompt", prompt, "--prompt-permission-mode", "fail-on-ask",
    "--format", "result-json", "--result-file", resultFile];
  if (dryRun) return { ok: true, dryRun: true, exitCode: 0, resultFile,
    command: ["tirion", ...argv], prompt, findings: null,
    note: "dry-run: no model called, no files changed" };
  return new Promise(resolve => {
    execImpl("tirion", argv, { timeout: timeoutMs, cwd }, (err) => {
      const exitCode = err ? (typeof err.code === "number" ? err.code : 1) : 0;
      let result = null;
      if (existsSync(resultFile)) { try { result = JSON.parse(readFileSync(resultFile, "utf8")); } catch {} }
      const findings = result?.findings?.length ?? result?.vortex?.findings ?? null;
      const phase = result?.vortex?.phase ?? result?.phase ?? null;
      resolve({ ok: exitCode === 0 && phase !== "blocked" && (findings === null || findings === 0),
        dryRun: false, exitCode, resultFile, command: ["tirion", ...argv], prompt, findings, phase,
        retryLater: exitCode === 75 });
    });
  });
}
