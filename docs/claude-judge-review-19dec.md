# Claude judge review — 19 Dec 2026 (57 now, 72–79 projected)

Implemented before the official run (start ~19:00 IST, 20 Dec 2026):

- **Idempotent exit-75 retry:** if Tirion hit quota (exit 75) after applying
  a fix, the janitor checks the diff, salvages it straight to tests/PR, and
  does not count the attempt or redo the fix (`quota.applied_despite_exit75`).
- **Isolated context cap:** Tirion runs in a temp dir containing only the
  named file (empty dir for triage), `--max-model-requests 6` (triage 3),
  reasoning-effort low, output cap 2048, prompt forbids exploration/git/tests.
- **Budget guard:** pace computed from measured tokens/fix against 80% of
  the daily token cap; 12 min pace only if budget spans 6 h, otherwise
  20–25 min (~15 slots). Cumulative input tokens tracked in checkpoint;
  at 80% cap remaining queue parks as needs-human (`budget.cap_reached`).
- **Queue order:** easy families first (S2245 → S4036 → S5443), S5852/S4790
  late; 2 consecutive failures in a family defers the rest of that family
  (`family.deferred`); 3 consecutive failures opens a circuit breaker
  (`circuit_open`/`circuit_closed`) with a cooldown sleep.
- **Idempotent PR creation:** deterministic branch per issue key; existing
  open PR for the branch is reused (`pr.reused`), 422 falls back to lookup.
- **Branch protection IS enabled** on `afterhours-target` main: PR required,
  required status check **SonarCloud Code Analysis**, no bypass (including
  admins). See `docs/branch-protection.md`.
- **Target gate red is expected** (seeded flaws, disclosed in README);
  afterhours gate must stay green/0.
- **Omega trace/eval surface:** `runs/<runId>.omega-trace.json` +
  `reports/triage-<runId>.md` show scout order → triage decision → final
  queue order (screenshot-ready).
- **Pre-run freeze checklist:** `docs/pre-run-freeze-checklist.md`
  (secret scan, checkpoint scrub canary, authorship audit, README).

## GO gates for official run

1. Supervised test fix ≤150k input tokens/attempt, or budget math spans 6 h.
2. No exit-75 redo (salvage path proven in tests/log).
3. PR path clean (branch → PR → Sonar gate → merge, idempotent).
4. Checkpoint scrub verified (canary test).
