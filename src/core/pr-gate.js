export function branchNameFor(issueKey) {
  const sanitized = String(issueKey ?? "issue").toLowerCase().replace(/[^a-z0-9-_]/g, "-");
  return `afterhours/${sanitized}`;
}

export async function pollPrGate({
  project,
  prNumber,
  fetchImpl = fetch,
  intervalMs = 30000,
  timeoutMs = 900000,
  sleepImpl = ms => new Promise(r => setTimeout(r, ms))
} = {}) {
  const start = Date.now();
  const projKey = project ?? "MohammadArsalan2049_afterhours";
  const url = prNumber
    ? `https://sonarcloud.io/api/qualitygates/project_status?projectKey=${encodeURIComponent(projKey)}&pullRequest=${encodeURIComponent(prNumber)}`
    : `https://sonarcloud.io/api/qualitygates/project_status?projectKey=${encodeURIComponent(projKey)}`;

  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetchImpl(url);
      if (res.ok) {
        const data = await res.json();
        const status = data?.projectStatus?.status;
        if (status === "OK") {
          return { status: "OK", data };
        }
        if (status === "ERROR") {
          return { status: "ERROR", data };
        }
      }
    } catch {}
    await sleepImpl(intervalMs);
  }
  return { status: "TIMEOUT" };
}

export async function runPrGateFlow({
  issue,
  github,
  sonar,
  files = [],
  log = () => {}
} = {}) {
  const branch = branchNameFor(issue.issueKey);
  log("pr.branch", { branch });

  if (github.createBranch) {
    await github.createBranch(branch);
  }
  if (github.pushFiles) {
    await github.pushFiles(branch, files);
  }

  let prNumber = 1;
  if (github.createPullRequest) {
    const pr = await github.createPullRequest({
      title: `Fix ${issue.issueKey}: ${issue.rule}`,
      head: branch,
      base: "main"
    });
    prNumber = pr?.number ?? 1;
  }

  const gateResult = await (sonar?.poll ?? pollPrGate)({
    project: sonar?.project ?? sonar,
    prNumber,
    fetchImpl: sonar?.fetchImpl,
    intervalMs: 100,
    timeoutMs: 1000,
    sleepImpl: async ms => {}
  });

  if (gateResult.status === "OK") {
    if (github.mergePullRequest) {
      await github.mergePullRequest(prNumber);
    }
    log("pr.merged", { prNumber });
    return { merged: true, gate: gateResult };
  } else {
    if (github.closePullRequest) {
      await github.closePullRequest(prNumber, "Quality gate failed or timed out — needs human review");
    }
    log("pr.closed", { prNumber, reason: gateResult.status });
    return { merged: false, needsHuman: true, gate: gateResult };
  }
}
