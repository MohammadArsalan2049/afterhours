# Architecture — core-first

## Judging target: Best tier (25 Tirion + 25 Omega + 20 together)
Omega reads SonarQube and acts (Better) AND every code change goes through
Tirion, nothing merges until SonarQube gate passes (Best).

## Core: Sonar Debt Night Janitor (build first, end-to-end)
Omega `defineWorkflow` deterministic graph, checkpoint after every step:
1. **Scout** (read-only, tools:[]) — SonarQube API issue queue, rank
   severity/effort, emit work items with idempotency key = Sonar issue key.
2. **Fixer** — one issue at a time → Tirion headless worker
   (`src/workers/tirion-worker.ts`, Recipe 52 CommandSubagentRunner pattern).
   Branch per issue, never direct to main.
3. **Verifier** — tests + coverage, SonarQube re-scan; gate green → merge,
   gate red / tests fail → revert branch, mark needs-human, move on.
   Max 2 attempts/issue, then skip honestly.
4. **Reporter** — morning report from run log (fixed/skipped/needs-human,
   gate before→after, coverage before→after).

Checkpoint/resume: Recipe 39 pattern — atomic checkpoint write on
`workflow.checkpointed`, `runner.resume()` on restart, same step ids.
In-flight step may rerun → every side effect idempotent (key: epoch+issue+action).
Pull-the-plug demo: kill mid-issue → restart → resumes same issue,
finished issues never redo.

## Module A: PR Babysitter (only after core passes kill test)
Watcher polls open PR checks → Diagnoser classifies failure → Tirion patch
on PR branch → Verifier CI + SonarQube PR analysis. Max 3 attempts/PR,
no force-push to main, comment status on PR.

## Module B: Flaky Test Hunter (only after Module A or if time)
Runner reruns suite N×, records pass/fail matrix → Statistician flake rate →
Tirion fix/quarantine → Verifier reruns fixed test 100×. Seeded flakes
disclosed in README/target-seed.

## Guardrails (unattended = trustworthy, 20 pts)
- Spend cap + max items/retries/timeouts set before any overnight run
- Tool allowlists per agent; Scout/Reporter read-only
- Secrets never in logs/checkpoints; `.env` gitignored
- Heartbeat log line every 5 min even when idle-waiting on a fix
- Honest failures in report; faked/staged anything = DQ

## Build order (locked 17 Dec, Arsalan delegated pick)
17 setup · 18 one issue end-to-end + kill test · 19 first 6h run ·
20 fix/rehearse · 21 modules polish + 2nd run · 22 demo · 23 submit evening.
Modules never block the core 6h log.
