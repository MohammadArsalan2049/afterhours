# Freeze + smoke — 20 Dec 2026 (afternoon IST)

- Zero-Gemini changes pushed: `3f46941` (demo assets/voiceover,
  feedback draft, Observe prep, preflight note, README/.env.example).
  Sonar rescanned that revision: gate OK, 0 open.
- Preflight: ALL PASS (home perms had regressed to 770, fixed
  `chmod go-w ~` → 750; recheck before 19:00, launcher also does it).
- Zero-token kill/resume: resumed, hash chain valid, 0 model calls.
- Tests: 52/52.
- Smoke attempt 1 caught a real bug before any model spend on the
  target: `src/cli.js` called `runNight` without importing it
  (non-Omega path). Tirion fixed it (sess_7e2071b8d04ae053,
  62,631 input tokens incl. step-limit resume), pushed `a08338e`,
  tests 52/52 again.
- Freeze tag `pre-official-20dec` → commit `a08338e`
  (tag object 69cefc2). Rollback = revert main to this tag.
- Smoke fix (one only, after 13:30 RPD reset): run `smoke-20dec`,
  1/1 fixed, PR #21 merged on afterhours-target, 46,426 input
  tokens, tests pass, hash chain valid
  (`runs/smoke-20dec.jsonl`, `reports/smoke-20dec-morning-report.md`).
- Sonar after smoke: afterhours gate OK / 0 open;
  target 22 → 21 open (queue ≥18 preserved), gate ERROR expected.
- Gemini spend today so far: cli-fix ~62.6k + smoke 46.4k input
  tokens, ~7 model requests. No more Gemini until official start.
- Official run NOT started. Next: Arsalan go-ahead 18:30 IST,
  no-touch freeze, 19:00 start `scripts/run-official.sh`
  (6.5 h, diff-review OFF). Observe still OFF (no keys) — ship off.
