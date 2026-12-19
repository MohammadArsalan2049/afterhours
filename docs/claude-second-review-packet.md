# AfterHours — second review packet (19 Dec 2026, after Claude review fixes)

Ask: re-review after fixes. Say GO or NO-GO for (a) live shakedown 1–2h,
(b) official ≥6h unattended run. List remaining blockers ranked. Tight.

## Changes made since first review (all src/ written by Tirion headless)
1. cli.js: live-key check accepts Tirion protected store; S4036 PATH exec
   removed (absolute /usr/bin/git + ~/.local/bin/tirion); --duration-ms,
   live --pace-ms default 720000; doctor reads public Sonar project (1 issue).
2. Diff guard (src/core/diff-guard.js): rejects NOSONAR, sonar/gate/.github
   config, test edits/skips/deletions, >3 files, >60 lines, non-whitelisted rule.
3. PR gate (src/core/pr-gate.js): branch per issue, poll Sonar
   qualitygates/project_status?pullRequest=N, merge only OK else close +
   needs-human. Fake-client unit tested. Real PR creation via GitHub
   connector not yet exercised live.
4. Janitor hardening: single-instance lock (stale-pid reclaim verified),
   daemon re-poll/idle to durationMs, 429 backoff+jitter, diff-guard hook,
   verifier rerun-once, optional git reset per step.
5. State: hash-chained append-only fsynced log + verifyLogChain, atomic
   checkpoint tmp+fsync+rename.
6. Tirion worker: absolute path, detached process group, 8-min hard timeout
   killing group, max 25 model requests, 429/quota => retryLater exit 75.
   Observed real quota: Flash-Lite free tier 250k input tokens/min; Tirion
   sessions are context-heavy (60k–330k input tokens/session observed),
   rate-limit retries seen. Pacing 12 min/fix planned.
7. Scout: Sonar public API without token (org mohammadarsalan2049, project
   MohammadArsalan2049_afterhours), fixture labelled fixture-local.
8. Omega: input→scout→triage→janitor→report→output; scout reads Sonar
   itself; triage live = Tirion headless ranking, dry-run deterministic
   labelled, never faked.
9. README: honest AI tools (Tirion main, Omega runtime, Gemini model,
   Claude review-only, Muse orchestration/docs/tests), fixture disclosure,
   log verification, modules skipped.
10. Target repo: standalone seeded app prepared + setup doc; creating repo /
    Sonar authorization still needs Arsalan (not done).

## Evidence
- Tests 21/21 (core+hardening+new modules), target 6/6.
- Omega dry rehearsal succeeded: runs/dry-rehearsal-19dec.jsonl
- Pull-the-plug DRY rehearsal: real kill -9 mid-run, restart resumed,
  zero redo, hash chain verifies: runs/pull-plug-dry-19dec.jsonl,
  reports/pull-plug-dry-19dec-morning-report.md
- Sonar gate OK on main; 1 minor S4036 open on GitHub main until cli.js
  push lands + re-scan (push partially blocked on approval timeout;
  commits b5ece93/e832aa8 landed, first chunk pending re-approval).
- NO live shakedown/official run started, per instruction.

## Questions
1. GO/NO-GO shakedown tonight? Official run after?
2. Is target-repo separation mandatory before official run, or can official
   run use afterhours' own real Sonar issues + daemon idle?
3. Quota: given 250k input TPM and Tirion context size, safe pace/budget?
4. Anything still DQ-risky?
