import { counts } from "./state.js";

export function renderReport(state, log = []) {
  const c = counts(state.queue);
  const start = log.find(e => e.event === "run.start");
  const end = [...log].reverse().find(e => e.event === "run.end");
  const hours = start && end ? ((Date.parse(end.ts) - Date.parse(start.ts)) / 3.6e6).toFixed(2) : "—";
  const row = i => `| ${i.issueKey} | ${i.component} | ${i.message} | ${i.status} |`;
  const fixed = state.queue.filter(i => i.status === "fixed");
  const rest = state.queue.filter(i => i.status !== "fixed");
  return `# 🌙 Night Report — ${state.runId}
**Fixed ${c.fixed} · Skipped ${c.skipped} · Needs human ${c.needsHuman} · Still queued ${c.queued}**
Mode: ${state.mode} · Gate: ${state.gateBefore ?? "?"} → ${state.gateAfter ?? "?"} · Runtime: ${hours}h (from run log timestamps)
Model requests: ${state.modelRequests} · Spend cap: $${state.spendCapUsd}

## Fixed tonight
| Issue | File | Fix | Status |
|---|---|---|---|
${fixed.length ? fixed.map(row).join("\n") : "| — | — | nothing claimed fixed | — |"}

## Skipped / needs human / queued (honest)
| Issue | File | Why | Status |
|---|---|---|---|
${rest.length ? rest.map(i => `| ${i.issueKey} | ${i.component} | ${i.reason ?? i.message} | ${i.status} |`).join("\n") : "| — | — | — | — |"}

## What broke / what we'd do differently
${state.mode === "dry-run"
  ? "Dry-run: Scout, checkpoint/resume, Verifier and Reporter ran for real; no model was called and no code was changed, so nothing is claimed fixed. Live fixes need Tirion + a model key, and the gate needs SonarQube Cloud connected."
  : "See run log for per-issue attempts; failures are listed above, not hidden."}
`;
}
