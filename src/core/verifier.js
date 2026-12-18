import { execFile } from "node:child_process";

/** Deterministic Verifier: target tests + gate rule.
 *  Gate green only if tests pass AND no BLOCKER/CRITICAL remain open.
 *  Live mode will also re-scan SonarQube; local mode is honest about that. */
export function evaluateGate({ testsPass, queue }) {
  const openSevere = queue.filter(i => ["BLOCKER","CRITICAL"].includes(i.severity) &&
    !["fixed"].includes(i.status)).length;
  return { gate: testsPass && openSevere === 0 ? "green" : "red", openSevere };
}
export function runTargetTests({ cwd = "target-seed/sample-app", timeoutMs = 120_000 } = {}) {
  return new Promise(resolve => {
    execFile(process.execPath, ["--test"], { cwd, timeout: timeoutMs },
      (err, stdout, stderr) => resolve({ pass: !err, exitCode: err?.code ?? 0,
        tail: String(stdout + stderr).trim().split("\n").slice(-5).join("\n") }));
  });
}
export async function verify({ queue, testRunner = runTargetTests } = {}) {
  const tests = await testRunner();
  return { tests, ...evaluateGate({ testsPass: tests.pass, queue }) };
}
