#!/usr/bin/env node
// Post-run offline eval (no model spend): per-family outcomes from log+checkpoint.
// Usage: node scripts/eval-run.mjs official-20dec
import { readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
const runId = (process.argv[2] ?? "official-20dec").replace(/[^A-Za-z0-9-]/g, "");
const cp = JSON.parse(readFileSync(`runs/${runId}.checkpoint.json`, "utf8"));
const log = existsSync(`runs/${runId}.jsonl`)
  ? readFileSync(`runs/${runId}.jsonl`, "utf8").trim().split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
const fam = {};
for (const q of cp.queue ?? []) {
  const f = (q.rule ?? "unknown").split(":").pop();
  fam[f] ??= { fixed: 0, needsHuman: 0, skipped: 0, attempts: 0 };
  if (q.status === "fixed") fam[f].fixed++;
  else if (q.status === "needs-human") fam[f].needsHuman++;
  else fam[f].skipped++;
  fam[f].attempts += q.attempts ?? 0;
}
mkdirSync("reports", { recursive: true });
writeFileSync(`reports/eval-${runId}.json`, JSON.stringify({ runId, mode: cp.mode, gate: `${cp.gateBefore}->${cp.gateAfter}`,
  inputTotal: cp.inputTokensTotal ?? null, modelRequests: cp.modelRequests ?? null,
  perFamily: fam, reviewDecisions: log.filter(l => l.event === "omega.review").map(l => l.decision) }, null, 2));
console.log(`reports/eval-${runId}.json`);
