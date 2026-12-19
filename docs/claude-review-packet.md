# AfterHours — Claude architecture review packet (19 Dec 2026)

## Ask
Review this hackathon design before our first live 6-hour unattended run tonight. Be blunt. List: (1) top risks that could break the run or get us disqualified, (2) concrete fixes ranked by impact, (3) anything missing vs judging. Keep it tight — limited tokens.

## Constraints (official)
- WeMakeDevs Night Shift, submit by 23 Dec 2026 23:59 IST. Tirion (Sonar coding agent) must be MAIN build tool; Omega (Future AGI) must run agents; both mandatory to win. Other AI tools allowed if listed in README — you (Claude) are review/support only, Tirion writes every code change.
- Public GitHub repo + licence + README; SonarQube Cloud main branch quality gate passing, gate must not be weakened.
- Agents truly unattended >=6 consecutive hours, timestamped log; answering agents counts as touching; faked logs = DQ.
- Pull-the-plug: stop mid-job, restart, resume without redoing finished work; demo <=3 min showing Tirion + agents + pull-the-plug; feedback form.
- Judging: Tirion/Sonar 25, Omega 25, tools together 20 (best = Omega reads Sonar issues, every change via Tirion, merge only when gate green), would-a-real-team-leave-it 20, demo 10.

## Current state (verified 19 Dec ~02:15 IST)
- Repo github.com/MohammadArsalan2049/afterhours (public). Sonar org mohammadarsalan2049, project MohammadArsalan2049_afterhours, automatic analysis, gate PASSED, 1 minor issue left (src/cli.js PATH S4036).
- Core built: Scout (local seeded scan 25 issues + live Sonar API reader), Janitor loop (checkpoint after every issue, resume skips finished, max 2 attempts, pacing flag, spend cap), Verifier (seeded tests + no open BLOCKER/CRITICAL), Reporter (morning report from checkpoint/log), Tirion worker (headless tirion --prompt, dry-run plan mode), Omega workflow (real @future-agi 1.4.2 defineWorkflow: input->scout->janitor->report->output, deterministic steps, zero model quota).
- Tests 9/9, seeded target 6/6, dry-run night done, kill/resume zero-redo tested, Omega dry-run done (25 queued -> 25 skipped dry-run, gate red->red honest).
- Tirion CLI 0.5.0.983 installed on Muse VM; Gemini Flash-Lite free tier connected (key in Tirion protected store). First live Tirion fix done: 5 Sonar S8786 regex smells in scout.js fixed, tests pass, pushed, gate passed.
- NOT yet: full live loop Omega->Scout->Tirion->verify end-to-end; 6h pacing vs Gemini free quota (~500 req/day Flash-Lite) untested; PR Babysitter + Flaky Test Hunter modules not built (core first).

## Tonight plan
1. Wire live loop (fix cli.js live-key check: key is in Tirion store, not env). 2. Live kill/resume rehearsal. 3. Watch first fixes. 4. Start genuine 6h unattended run with pacing (e.g. --pace-ms 600000), heartbeats, per-issue attempt cap, needs-human queue. 5. Morning report.

## Specific questions
1. Pacing/quota: 25 seeded + 1 Sonar issue over 6h on Flash-Lite free tier — safe pace and request budget per fix?
2. Failure modes mid-run: Tirion hang, 429, test flake, VM restart — what guards are essential vs nice?
3. Gate safety: automatic analysis has no coverage; gate passed now — what could turn it red after night fixes, and how to merge safely?
4. Evidence: what exactly should log/report/demo show to max the 20+20 'together' and 'real team' points?
5. Modules: PR Babysitter / Flaky Hunter after core — worth it before 23rd, or polish core?

## Architecture doc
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
