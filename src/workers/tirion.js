import { execFile, spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { scrubSecrets } from "../core/scrub.js";

export function buildPrompt(issue) {
  const msg = scrubSecrets(issue.message ?? "");
  const truncatedMsg = msg.length > 300 ? msg.slice(0, 300) : msg;
  return [
    "Fix exactly one SonarQube issue and nothing else.",
    `Rule: ${issue.rule}  File: ${issue.component}${issue.line ? ":" + issue.line : ""}`,
    `Issue: ${truncatedMsg}`,
    "Keep behaviour identical, add/adjust tests if needed, do not weaken lint/gate config.",
    "Work on a branch for this issue, never commit directly to main.",
  ].join("\n");
}

/** Tirion headless worker. dryRun=true (default without a model key):
 *  returns the exact plan/command, changes nothing, claims no fix. */
export async function runTirion(issue, { dryRun = true, resultFile = "runs/tirion-result.json",
    timeoutMs = 8 * 60_100, cwd = process.cwd(), spawnImpl = spawn } = {}) {
  const prompt = buildPrompt(issue);
  const binPath = "tirion";

  const argv = [
    "--build-provider-profile", "google",
    "--build-base-model", "gemini-flash-lite-latest",
    "--max-model-requests", "25",
    "--prompt", prompt,
    "--prompt-permission-mode", "fail-on-ask",
    "--format", "result-json",
    "--result-file", resultFile,
    ...(dryRun ? ["--dry-run"] : [])
  ];

  if (dryRun) {
    return { ok: true, dryRun: true, exitCode: 0, resultFile,
      command: [binPath, ...argv], prompt, findings: null,
      note: "dry-run: no model called, no files changed" };
  }

  return new Promise(resolve => {
    let stdoutData = "";
    let stderrData = "";
    const child = spawnImpl(binPath, argv, {
      timeout: timeoutMs,
      cwd,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    const timer = setTimeout(() => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        try { child.kill("SIGKILL"); } catch {}
      }
    }, timeoutMs);

    child.stdout.on("data", d => { stdoutData += d.toString(); });
    child.stderr.on("data", d => { stderrData += d.toString(); });

    child.on("error", err => {
      clearTimeout(timer);
      const exitCode = typeof err.code === "number" ? err.code : 1;
      const combined = stdoutData + "\n" + stderrData + "\n" + err.message;
      const isRateLimit = /429|quota|rate-limit/i.test(combined);
      const detail = scrubSecrets(combined.slice(-500));
      resolve({
        ok: false,
        dryRun: false,
        exitCode: isRateLimit ? 75 : exitCode,
        resultFile,
        command: [binPath, ...argv],
        prompt,
        findings: null,
        retryLater: isRateLimit || exitCode === 75,
        detail,
        usage: null
      });
    });

    child.on("close", code => {
      clearTimeout(timer);
      const exitCode = code ?? 0;
      let result = null;
      if (existsSync(resultFile)) {
        try { result = JSON.parse(readFileSync(resultFile, "utf8")); } catch {}
      }
      const combined = stdoutData + "\n" + stderrData + (result ? JSON.stringify(result) : "");
      const isRateLimit = /429|quota|rate-limit/i.test(combined);
      const findings = result?.findings?.length ?? result?.vortex?.findings ?? null;
      const phase = result?.vortex?.phase ?? result?.phase ?? null;
      const finalExit = isRateLimit ? 75 : exitCode;
      const detail = scrubSecrets(combined.slice(-500));
      const totalTokens = result?.usage?.totalTokens ?? result?.usage?.total_tokens ?? result?.tokens ?? null;
      const usage = totalTokens != null ? { totalTokens } : null;

      resolve({
        ok: finalExit === 0 && phase !== "blocked" && (findings === null || findings === 0),
        dryRun: false,
        exitCode: finalExit,
        resultFile,
        command: [binPath, ...argv],
        prompt,
        findings,
        phase,
        retryLater: isRateLimit || finalExit === 75,
        detail,
        usage
      });
    });
  });
}
