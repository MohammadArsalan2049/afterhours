import { execFile, spawn } from "node:child_process";
import { existsSync, readFileSync, mkdirSync, mkdtempSync, rmSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir, tmpdir } from "node:os";
import { scrubSecrets } from "../core/scrub.js";

export function buildPrompt(issue) {
  if (issue.rawPrompt) {
    return issue.rawPrompt + "\nAnswer directly from the prompt. Do not explore files or run commands.";
  }
  const msg = scrubSecrets(issue.message ?? "");
  const truncatedMsg = msg.length > 300 ? msg.slice(0, 300) : msg;
  return [
    "Fix exactly one SonarQube issue and nothing else.",
    `Rule: ${issue.rule}  File: ${issue.component}${issue.line ? ":" + issue.line : ""}`,
    `Issue: ${truncatedMsg}`,
    "edit ONLY named file, minimal diff <40 lines, no rewrite/reformat, no commit/push, no NOSONAR",
    "Workspace has ONLY this file. No exploring/git/tests/shell. Edit, then stop.",
    ...(issue.feedback ? [`Previous attempt rejected: ${scrubSecrets(issue.feedback).slice(0,300)}. Make a much smaller diff: change only the flagged lines, preserve all other formatting exactly.`] : [])
  ].join("\n");
}

/** Tirion headless worker. dryRun=true (default without a model key):
 *  returns the exact plan/command, changes nothing, claims no fix. */
export async function runTirion(issue, { dryRun = true, resultFile = "runs/tirion-result.json",
    timeoutMs = 5 * 60_000, cwd = process.cwd(), spawnImpl = spawn,
    maxModelRequests = 6, isolated = true } = {}) {
  const prompt = buildPrompt(issue);
  const binPath = join(homedir(), ".local", "bin", "tirion");

  const isRelFile = !issue.rawPrompt && typeof issue.component === "string" && issue.component.includes("/") && /\.(js|ts|json|md)$/i.test(issue.component) && !issue.component.includes("..");
  let tempDir = null;
  let runCwd = cwd;
  let actualResultFile = resultFile;

  if (isolated && !dryRun) {
    try {
      tempDir = mkdtempSync(join(tmpdir(), "afterhours-fix-"));
      runCwd = tempDir;
      if (isRelFile) {
        const srcFile = join(cwd, issue.component);
        const destFile = join(tempDir, issue.component);
        if (existsSync(srcFile)) {
          mkdirSync(dirname(destFile), { recursive: true });
          copyFileSync(srcFile, destFile);
        }
      }
      actualResultFile = !resultFile || resultFile.startsWith("/") ? resultFile : join(tempDir, resultFile);
    } catch {
      runCwd = cwd;
      tempDir = null;
      actualResultFile = resultFile;
    }
  }

  const resultPath = !actualResultFile || actualResultFile.startsWith("/") ? actualResultFile : join(runCwd, actualResultFile);
  mkdirSync(dirname(resultPath), { recursive: true });

  const argv = [
    "--build-provider-profile", "google",
    "--build-base-model", "gemini-flash-lite-latest",
    "--max-model-requests", String(maxModelRequests),
    "--reasoning-effort", "low",
    "--max-output-tokens", "2048",
    "--prompt", prompt,
    "--prompt-permission-mode", "auto-approve-ask",
    "--format", "result-json",
    "--result-file", resultPath,
    ...(dryRun ? ["--dry-run"] : [])
  ];

  if (dryRun) {
    return { ok: true, dryRun: true, exitCode: 0, resultFile,
      maxModelRequests, isolated,
      command: [binPath, ...argv], prompt, findings: null,
      note: "dry-run: no model called, no files changed",
      copiedBack: false, fileChanged: false };
  }

  const cleanupAndCopyBack = () => {
    let copiedBack = false;
    let fileChanged = false;
    if (tempDir && isRelFile) {
      const tempFilePath = join(tempDir, issue.component);
      const origFilePath = join(cwd, issue.component);
      if (existsSync(tempFilePath)) {
        let tempContent = "";
        let origContent = "";
        try { tempContent = readFileSync(tempFilePath, "utf8"); } catch {}
        try { origContent = existsSync(origFilePath) ? readFileSync(origFilePath, "utf8") : ""; } catch {}
        if (tempContent !== origContent) {
          try {
            mkdirSync(dirname(origFilePath), { recursive: true });
            copyFileSync(tempFilePath, origFilePath);
            copiedBack = true;
            fileChanged = true;
          } catch {}
        }
      }
      try { rmSync(tempDir, { recursive: true, force: true }); } catch {}
    }
    return { copiedBack, fileChanged };
  };

  return new Promise(resolve => {
    let stdoutData = "";
    let stderrData = "";
    const child = spawnImpl(binPath, argv, {
      timeout: timeoutMs,
      cwd: runCwd,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let finishRef = null;
    const timer = setTimeout(() => {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        try { child.kill("SIGKILL"); } catch {}
      }
      // Even if neither exit nor close ever fires, never hang the night.
      setTimeout(() => finishRef?.(75), 10000);
    }, timeoutMs);

    // Cap buffers (tail only): unbounded accumulation risks OOM on this VM.
    const cap = s => s.length > 262144 ? s.slice(-262144) : s;
    child.stdout.on("data", d => { stdoutData = cap(stdoutData + d.toString()); });
    child.stderr.on("data", d => { stderrData = cap(stderrData + d.toString()); });

    child.on("error", err => {
      clearTimeout(timer);
      const { copiedBack, fileChanged } = cleanupAndCopyBack();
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
        usage: null,
        copiedBack,
        fileChanged
      });
    });

    let finished = false;
    const finish = finishRef = (code, signal = null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      // SIGKILL (OOM/external) => 137, retryable like quota (Claude 12th review)
      const exitCode = code ?? (signal === "SIGKILL" ? 137 : signal ? 1 : 0);
      let result = null;
      if (existsSync(resultPath)) {
        try { result = JSON.parse(readFileSync(resultPath, "utf8")); } catch {}
      }
      const { copiedBack, fileChanged } = cleanupAndCopyBack();
      const combined = stdoutData + "\n" + stderrData + (result ? JSON.stringify(result) : "");
      const isRateLimit = /429|quota|rate-limit/i.test(combined);
      const findings = result?.findings?.length ?? result?.vortex?.findings ?? null;
      const phase = result?.vortex?.phase ?? result?.phase ?? null;
      const finalExit = isRateLimit ? 75 : exitCode;
      const detailRaw = scrubSecrets(combined.slice(-4000));
      const detail = detailRaw.length > 4000 ? detailRaw.slice(0, 4000) : detailRaw;

      const extractUsage = obj => {
        if (!obj || typeof obj !== "object") return null;
        if (obj.turn && typeof obj.turn === "object") {
          const u = obj.turn;
          const inputTokens = u.inputTokens ?? u.input_tokens ?? u.promptTokens ?? u.prompt_tokens ?? null;
          const outputTokens = u.outputTokens ?? u.output_tokens ?? u.completionTokens ?? u.completion_tokens ?? null;
          const totalTokens = (inputTokens != null && outputTokens != null) ? (inputTokens + outputTokens) : (u.totalTokens ?? u.total_tokens ?? u.tokens ?? null);
          if (inputTokens != null || outputTokens != null || totalTokens != null) {
            return { ...(inputTokens != null ? { inputTokens } : {}), ...(outputTokens != null ? { outputTokens } : {}), ...(totalTokens != null ? { totalTokens: totalTokens ?? (inputTokens + outputTokens) } : (inputTokens != null && outputTokens != null ? { totalTokens: inputTokens + outputTokens } : {})) };
          }
        }
        if (obj.session && typeof obj.session === "object") {
          const u = obj.session;
          const inputTokens = u.inputTokens ?? u.input_tokens ?? u.promptTokens ?? u.prompt_tokens ?? null;
          const outputTokens = u.outputTokens ?? u.output_tokens ?? u.completionTokens ?? u.completion_tokens ?? null;
          const totalTokens = (inputTokens != null && outputTokens != null) ? (inputTokens + outputTokens) : (u.totalTokens ?? u.total_tokens ?? u.tokens ?? null);
          if (inputTokens != null || outputTokens != null || totalTokens != null) {
            return { ...(inputTokens != null ? { inputTokens } : {}), ...(outputTokens != null ? { outputTokens } : {}), ...(totalTokens != null ? { totalTokens: totalTokens ?? (inputTokens + outputTokens) } : (inputTokens != null && outputTokens != null ? { totalTokens: inputTokens + outputTokens } : {})) };
          }
        }
        if (obj.usage && typeof obj.usage === "object" && obj.usage.turn && typeof obj.usage.turn === "object") {
          const u = obj.usage.turn;
          const inputTokens = u.inputTokens ?? u.input_tokens ?? u.promptTokens ?? u.prompt_tokens ?? null;
          const outputTokens = u.outputTokens ?? u.output_tokens ?? u.completionTokens ?? u.completion_tokens ?? null;
          const totalTokens = (inputTokens != null && outputTokens != null) ? (inputTokens + outputTokens) : (u.totalTokens ?? u.total_tokens ?? u.tokens ?? null);
          if (inputTokens != null || outputTokens != null || totalTokens != null) {
            return { ...(inputTokens != null ? { inputTokens } : {}), ...(outputTokens != null ? { outputTokens } : {}), ...(totalTokens != null ? { totalTokens: totalTokens ?? (inputTokens + outputTokens) } : (inputTokens != null && outputTokens != null ? { totalTokens: inputTokens + outputTokens } : {})) };
          }
        }
        for (const [k, v] of Object.entries(obj)) {
          if (/usage|turn|session/i.test(k) && v && typeof v === "object") {
            const u = v;
            const inputTokens = u.inputTokens ?? u.input_tokens ?? u.promptTokens ?? u.prompt_tokens ?? null;
            const outputTokens = u.outputTokens ?? u.output_tokens ?? u.completionTokens ?? u.completion_tokens ?? null;
            const totalTokens = (inputTokens != null && outputTokens != null)
              ? (inputTokens + outputTokens)
              : (u.totalTokens ?? u.total_tokens ?? u.tokens ?? null);
            if (inputTokens != null || outputTokens != null || totalTokens != null) {
              return { ...(inputTokens != null ? { inputTokens } : {}), ...(outputTokens != null ? { outputTokens } : {}), ...(totalTokens != null ? { totalTokens: totalTokens ?? (inputTokens + outputTokens) } : (inputTokens != null && outputTokens != null ? { totalTokens: inputTokens + outputTokens } : {})) };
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
        // trailingNumber(text) walks backwards skipping spaces/commas, collects digits 0-9 via charCode checks, returns Number or null.
        const trailingNumber = (text) => {
          let i = text.length - 1;
          // skip trailing whitespace or commas
          while (i >= 0 && (text.charCodeAt(i) === 32 || text.charCodeAt(i) === 44 || text.charCodeAt(i) === 9 || text.charCodeAt(i) === 10 || text.charCodeAt(i) === 13)) {
            i--;
          }
          if (i < 0) return null;
          let end = i;
          // collect digits 0-9 (charCode 48 to 57)
          while (i >= 0) {
            const code = text.charCodeAt(i);
            if (code >= 48 && code <= 57) {
              i--;
            } else {
              break;
            }
          }
          if (i === end) return null;
          const numStr = text.slice(i + 1, end + 1);
          return Number(numStr);
        };

        let inputTokens = null;
        let outputTokens = null;

        const phraseInAndOut = " input and ";
        const idxIO = combined.indexOf(phraseInAndOut);
        if (idxIO !== -1) {
          let leftSub = combined.slice(0, idxIO);
          inputTokens = trailingNumber(leftSub);

          let rightSub = combined.slice(idxIO + phraseInAndOut.length);
          const phraseOut = " output tokens";
          const idxOut = rightSub.indexOf(phraseOut);
          if (idxOut !== -1) {
            let outNumSub = rightSub.slice(0, idxOut);
            outputTokens = trailingNumber(outNumSub);
          }
        }

        if (inputTokens == null) {
          const phrase = " input tokens";
          const idx = combined.indexOf(phrase);
          if (idx !== -1) {
            let sub = combined.slice(0, idx);
            inputTokens = trailingNumber(sub);
          }
        }

        if (outputTokens == null) {
          const phrase = " output tokens";
          const idx = combined.indexOf(phrase);
          if (idx !== -1) {
            let sub = combined.slice(0, idx);
            outputTokens = trailingNumber(sub);
          }
        }

        if (inputTokens != null || outputTokens != null) {
          const totalTokens = (inputTokens != null && outputTokens != null)
            ? (inputTokens + outputTokens)
            : (inputTokens != null ? inputTokens : outputTokens);
          return {
            ...(inputTokens != null ? { inputTokens } : {}),
            ...(outputTokens != null ? { outputTokens } : {}),
            ...(totalTokens != null ? { totalTokens } : {})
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
        retryLater: isRateLimit || finalExit === 75 || finalExit === 137,
        signal,
        detail,
        usage,
        copiedBack,
        fileChanged
      });
    };
    child.on("close", (code, signal) => finish(code, signal));
    // 'close' can never fire if a grandchild inherits the stdout pipe.
    // After main exit, give pipes a short grace, then finish anyway.
    child.on("exit", (code, signal) => { setTimeout(() => finish(code, signal), 2000); });
  });
}
