export function branchNameFor(issueKey, suffix) {
  const sanitized = String(issueKey ?? "issue").toLowerCase().replace(/[^a-z0-9-_]/g, "-");
  const base = `afterhours/${sanitized}`;
  return suffix ? `${base}-${suffix}` : base;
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
  title,
  body,
  message,
  pollIntervalMs = 15000,
  pollTimeoutMs = 600000,
  log = () => {}
} = {}) {
  const branch = branchNameFor(issue?.issueKey ?? issue);
  log("pr.branch", { branch });

  if (github.createBranch) {
    await github.createBranch(branch);
  }
  if (github.pushFiles) {
    await github.pushFiles(branch, files, message || title);
  }

  let prNumber = 1;
  if (github.createPullRequest) {
    const prTitle = title || `Fix ${issue?.issueKey ?? issue}: ${issue?.rule ?? "issue"}`;
    const prBody = body || "";
    if (typeof github.listPullRequests === "function") {
      try {
        const openPrs = await github.listPullRequests({ head: branch, state: "open" });
        if (Array.isArray(openPrs) && openPrs.length > 0) {
          prNumber = openPrs[0].number;
          log("pr.reused", { prNumber, branch });
        }
      } catch {}
    }
    if (prNumber === 1 || !prNumber) {
      try {
        const pr = await github.createPullRequest({
          title: prTitle,
          head: branch,
          base: "main",
          body: prBody
        });
        prNumber = pr?.number ?? pr?.prNumber ?? 1;
      } catch (err) {
        const msg = String(err?.message || "");
        if (msg.includes("422") || /already exists/i.test(msg)) {
          if (typeof github.listPullRequests === "function") {
            try {
              const openPrs = await github.listPullRequests({ head: branch, state: "open" });
              if (Array.isArray(openPrs) && openPrs.length > 0) {
                prNumber = openPrs[0].number;
                log("pr.reused", { prNumber, branch });
              }
            } catch {}
          }
        } else {
          throw err;
        }
      }
    }
  }

  const gateResult = await (sonar?.poll ?? pollPrGate)({
    project: sonar?.project ?? sonar,
    prNumber,
    fetchImpl: sonar?.fetchImpl,
    intervalMs: pollIntervalMs,
    timeoutMs: pollTimeoutMs,
    sleepImpl: sonar?.sleepImpl
  });

  const prUrl = typeof github.getPullRequestUrl === "function" ? github.getPullRequestUrl(prNumber) : `https://github.com/pull/${prNumber}`;

  if (gateResult.status === "OK") {
    if (github.mergePullRequest) {
      const commitTitle = title || `Fix ${issue?.issueKey ?? issue}: ${issue?.rule ?? "issue"}`;
      const issueRef = issue?.issueKey ? `Issue: ${issue.issueKey}` : "";
      const commitMessage = [message || "", issueRef].filter(Boolean).join("\n\n");
      await github.mergePullRequest(prNumber, { title: commitTitle, message: commitMessage });
    }
    log("pr.merged", { prNumber });
    return { merged: true, gate: gateResult, prNumber, prUrl };
  } else {
    if (github.closePullRequest) {
      await github.closePullRequest(prNumber, "Quality gate failed or timed out — needs human review");
    }
    log("pr.closed", { prNumber, reason: gateResult.status });
    return { merged: false, needsHuman: true, gate: gateResult, prNumber, prUrl };
  }
}
