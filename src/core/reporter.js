import { counts } from "./state.js";

export function renderReport(state, log = []) {
  const c = counts(state.queue);
  const start = log.find(e => e.event === "run.start");
  const end = [...log].reverse().find(e => e.event === "run.end");
  const hours = start && end ? ((Date.parse(end.ts) - Date.parse(start.ts)) / 3.6e6).toFixed(2) : "—";
  const row = i => `| ${i.issueKey} | ${i.component} | ${i.message} | ${i.status} |`;
  const fixed = state.queue.filter(i => i.status === "fixed");
  const rest = state.queue.filter(i => i.status !== "fixed");

  // Per-family outcomes and cost grouped by rule suffix (after colon)
  const familyMap = {};
  for (const item of state.queue) {
    const parts = (item.rule || item.issueKey || "").split(":");
    const family = parts.length > 1 ? parts[parts.length - 1] : (item.rule || "unknown");
    if (!familyMap[family]) {
      familyMap[family] = { attempted: 0, fixed: 0, rest: 0, attempts: 0, inputTokens: 0 };
    }
    familyMap[family].attempted += 1;
    if (item.status === "fixed") {
      familyMap[family].fixed += 1;
    } else {
      familyMap[family].rest += 1;
    }
    familyMap[family].attempts += (item.attempts || 1);
  }

  for (const entry of log) {
    if (entry.event === "tirion.done" && (entry.issue ?? entry.issueKey) && entry.usage && entry.usage.inputTokens) {
      const match = state.queue.find(i => i.issueKey === (entry.issue ?? entry.issueKey));
      if (match) {
        const parts = (match.rule || match.issueKey || "").split(":");
        const family = parts.length > 1 ? parts[parts.length - 1] : (match.rule || "unknown");
        if (familyMap[family]) {
          familyMap[family].inputTokens += entry.usage.inputTokens;
        }
      }
    }
  }

  const resumes = log.filter(e => e.event === "run.resume");
  const resumeGaps = resumes.reduce((sum, e) => sum + (Number(e.gapSec) || 0), 0);
  const mergedPrs = fixed.filter(i => i.prUrl).map(i => `[PR #${i.prNumber ?? "?"}](${i.prUrl})`);
  const reasonGroups = {};
  for (const item of rest.filter(i => i.status === "needs-human")) {
    const reason = item.reason ?? item.message ?? "unspecified";
    const group = /diff-guard/i.test(reason) ? "diff guard" : /quota|RPD|exit 75|provider/i.test(reason) ? "quota/provider" : /gate/i.test(reason) ? "Sonar gate" : /tests failed/i.test(reason) ? "tests failed" : /tirion exit/i.test(reason) ? "Tirion failed" : "other";
    reasonGroups[group] = (reasonGroups[group] || 0) + 1;
  }
  const reasonSummary = Object.entries(reasonGroups).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${v}`).join(", ") || "none";
  const families = Object.keys(familyMap).sort((a, b) => a.localeCompare(b));
  const familyRows = families.map(f => {
    const data = familyMap[f];
    return `| ${f} | ${data.attempted} | ${data.fixed} | ${data.rest} | ${data.attempts} | ${data.inputTokens} |`;
  });
  return `# 🌙 Night Report — ${state.runId}
**Fixed ${c.fixed} · Skipped ${c.skipped} · Needs human ${c.needsHuman} · Still queued ${c.queued}**
Mode: ${state.mode} · Gate: ${state.gateBefore ?? "?"} → ${state.gateAfter ?? "?"} · Runtime: ${hours}h (from run log timestamps)
Model requests: ${state.modelRequests} · RPD estimate: ${state.rpdRequestsEstimate ?? "—"}/500 (guard parks at 400; ≤6 requests/attempt cap, triage ≤3 reserved separately) · Spend cap: $${state.spendCapUsd}

## One-screen summary
- Run window: ${start?.ts ?? "—"} → ${end?.ts ?? "—"} (${hours}h from log timestamps)
- Queue: ${state.queue.length} triaged → ${c.fixed} fixed, ${c.needsHuman} needs-human, ${c.skipped} skipped, ${c.queued} still queued
- Merged PRs: ${mergedPrs.length ? mergedPrs.join(", ") : "none in this run"}
- Sonar target: ${state.sonarBefore ?? "?"} → ${state.sonarAfter ?? "?"} open issues; gate ${state.gateBefore ?? "?"} → ${state.gateAfter ?? "?"}
- Needs-human reasons: ${reasonSummary}
- Resumes: ${resumes.length} (logged gaps total ${resumeGaps}s)
- Human next: review needs-human explanations below; merge nothing that bypasses tests + Sonar gate.

## Fixed tonight
| Issue | File | Fix | Status |
|---|---|---|---|
${fixed.length ? fixed.map(row).join("\n") : "| — | — | nothing claimed fixed | — |"}

## Skipped / needs human / queued (honest)
| Issue | File | Why | Status |
|---|---|---|---|
${rest.length ? rest.map(i => `| ${i.issueKey} | ${i.component} | ${i.reason ?? i.message} | ${i.status} |`).join("\n") : "| — | — | — | — |"}

## Needs-human explanations (what a human should do next)
${rest.filter(i=>i.status==="needs-human").length ? rest.filter(i=>i.status==="needs-human").map(i=>`- **${i.issueKey}** (${i.rule ?? "rule?"}, ${i.component}${i.line?":"+i.line:""}, attempts ${i.attempts ?? 0}): ${i.reason ?? i.message}. Next: ${/gate/i.test(i.reason??"")?"inspect the closed PR/Sonar new-code issues; fix manually on a branch, never force-merge.":/diff-guard/i.test(i.reason??"")?"review the rejected diff against guard rules; a human may split/approve it manually.":/quota|RPD|exit 75|provider/i.test(i.reason??"")?"retry after the Pacific-midnight (13:30 IST) quota reset; no code change implied.":/tests failed/i.test(i.reason??"")?"reproduce target tests locally; the fix was reverted, so start from clean main.":/omega diff-review/i.test(i.reason??"")?"read the reviewer reason in the log; human decides whether the diff was actually safe.":"inspect log + Sonar issue, then fix manually or requeue for a later run."}`).join("\n") : "- none"}

## Per-family outcomes and cost
| Family | Attempted | Fixed | Needs-human/skipped | Attempts sum | Input tokens sum |
|---|---|---|---|---|---|
${familyRows.length ? familyRows.join("\n") : "| — | 0 | 0 | 0 | 0 | 0 |"}

## What broke / what we'd do differently
Sonar before/after: ${state.sonarBefore && state.sonarAfter ? `${state.sonarBefore} → ${state.sonarAfter}` : 'see docs/sonar-proof.md API re-pull with timestamps'}
${state.mode === "dry-run"
  ? "Dry-run: Scout, checkpoint/resume, Verifier and Reporter ran for real; no model was called and no code was changed, so nothing is claimed fixed. Live fixes need Tirion + a model key, and the gate needs SonarQube Cloud connected."
  : "See run log for per-issue attempts; failures are listed above, not hidden."}
`;
}
