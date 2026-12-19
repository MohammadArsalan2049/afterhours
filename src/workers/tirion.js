import { execFile, spawn } from "node:child_process";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir } from "node:os";
import { scrubSecrets } from "../core/scrub.js";

export function buildPrompt(issue) {
  if (issue.rawPrompt) return issue.rawPrompt;
  const msg = scrubSecrets(issue.message ?? "");
  const truncatedMsg = msg.length > 300 ? msg.slice(0, 300) : msg;
  return [
    "Fix exactly one SonarQube issue and nothing else.",
    `Rule: ${issue.rule}  File: ${issue.component}${issue.line ? ":" + issue.line : ""}`,
    `Issue: ${truncatedMsg}`,
    "edit ONLY named file, keep behaviour, do NOT commit/branch/push, no test/config edits, no NOSONAR",
  ].join("\n");
}

/** Tirion headless worker. dryRun=true (default without a model key):
 *  returns the exact plan/command, changes nothing, claims no fix. */
export async function runTirion(issue, { dryRun = true, resultFile = "runs/tirion-result.json",
    timeoutMs = 8 * 60_100, cwd = process.cwd(), spawnImpl = spawn } = {}) {
  const prompt = buildPrompt(issue);
  const binPath = join(homedir(), ".local", "bin", "tirion");
  const resultPath = !resultFile || resultFile.startsWith("/") ? resultFile : join(cwd, resultFile);
  mkdirSync(dirname(resultPath), { recursive: true });

  const argv = [
    "--build-provider-profile", "google",
    "--build-base-model", "gemini-flash-lite-latest",
    "--max-model-requests", "25",
    "--prompt", prompt,
    "--prompt-permission-mode", "auto-approve-ask",
    "--format", "result-json",
    "--result-file", resultPath,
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
      if (existsSync(resultPath)) {
        try { result = JSON.parse(readFileSync(resultPath, "utf8")); } catch {}
      }
      const combined = stdoutData + "\n" + stderrData + (result ? JSON.stringify(result) : "");
      const isRateLimit = /429|quota|rate-limit/i.test(combined);
      const findings = result?.findings?.length ?? result?.vortex?.findings ?? null;
      const phase = result?.vortex?.phase ?? result?.phase ?? null;
      const finalExit = isRateLimit ? 75 : exitCode;
      const detailRaw = scrubSecrets(combined.slice(-4000));
      const detail = detailRaw.length > 4000 ? detailRaw.slice(0, 4000) : detailRaw;
      
      const extractUsage = obj => {
        if (!obj || typeof obj !== "object") return null;
        for (const [k, v] of Object.entries(obj)) {
          if (/usage/i.test(k) && v && typeof v === "object") {
            const u = v;
            const inputTokens = u.inputTokens ?? u.input_tokens ?? u.promptTokens ?? u.prompt_tokens ?? null;
            const outputTokens = u.outputTokens ?? u.output_tokens ?? u.completionTokens ?? u.completion_tokens ?? null;
            const totalTokens = u.totalTokens ?? u.total_tokens ?? u.tokens ?? (inputTokens != null && outputTokens != null ? inputTokens + outputTokens : null);
            if (inputTokens != null || outputTokens != null || totalTokens != null) {
              return { ...(inputTokens != null ? { inputTokens } : {}), ...(outputTokens != null ? { outputTokens } : {}), ...(totalTokens != null ? { totalTokens } : {}) };
            }
          }
          if (v && typeof v === "object") {
            const nested = extractUsage(v);
            if (nested) return nested;
          }
        }
        return null;
      };

      const usage = extractUsage(result) || extractUsage({ stdoutData, stderrData }) || (() => {
        const inMatch = combined.match(/(?:input[_\s]?tokens?|prompt[_\s]?tokens?)[^\d]*(\d+)/i);
        const outMatch = combined.match(/(?:output[_\s]?tokens?|completion[_\s]?tokens?)[^\d]*(\d+)/i);
        const totMatch = combined.match(/(?:total[_\s]?tokens?|tokens?)[^\d]*(\d+)/i);
        if (inMatch || outMatch || totMatch) {
          return {
            ...(inMatch ? { inputTokens: Number(inMatch[1]) } : {}),
            ...(outMatch ? { outputTokens: Number(outMatch[1]) } : {}),
            ...(totMatch ? { totalTokens: Number(totMatch[1]) } : {})
          };
        }
        return null;
      })();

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
