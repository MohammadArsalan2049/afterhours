#!/usr/bin/env node
// Judge fast-path: verify a run log hash chain + summarise, offline, no model.
// Usage: node scripts/verify-run.mjs runs/official-20dec.jsonl
import { readFileSync } from "node:fs";
import { verifyLogChain } from "../src/core/state.js";
const path = process.argv[2];
if (!path) { console.error("usage: node scripts/verify-run.mjs runs/<runId>.jsonl"); process.exit(2); }
const safe = path.replace(/[^A-Za-z0-9._/-]/g, "");
if (safe.includes("..") || !safe.startsWith("runs/")) { console.error("path must be runs/<file>.jsonl"); process.exit(2); }
const lines = readFileSync(safe, "utf8").trim().split("\n").filter(Boolean).map(l => JSON.parse(l));
const ok = verifyLogChain(lines);
const ts = lines.map(l => l.ts).filter(Boolean).sort();
const count = ev => lines.filter(l => l.event === ev).length;
console.log(JSON.stringify({
  log: safe, lines: lines.length, hashChainValid: ok,
  firstTs: ts[0] ?? null, lastTs: ts.at(-1) ?? null,
  spanHours: ts.length > 1 ? +((Date.parse(ts.at(-1)) - Date.parse(ts[0])) / 3.6e6).toFixed(2) : 0,
  fixed: count("issue.fixed"), reviews: count("omega.review"),
  quotaWaits: count("quota_wait"), heartbeats: count("heartbeat"),
  events: [...new Set(lines.map(l => l.event))]
}, null, 2));
process.exit(ok ? 0 : 1);
