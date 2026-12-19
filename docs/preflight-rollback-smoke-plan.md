# Preflight / rollback tag / smoke plan — 20 Dec 2026 (Claude 9th review)

Score context: 78–80 now, 85–88 projected clean run+demo, ~90 with Observe.

## Timeline (IST)
- **11:00 code freeze.** Tag `pre-official-20dec` on afterhours at freeze
  commit (GitHub tag via scoped token / UI). Record tag + head SHA here.
- **11:00–13:00 zero-token checks only:** `node scripts/preflight.mjs`,
  `npm test` (52), `node scripts/kill-resume-rehearsal.mjs killresume-frozen-20dec`,
  branch-protection screenshot, demo fallback recording. No Gemini spend
  needed for any of these (kill/resume rehearsal is dry-run, 0 model calls).
- **Rollback rule:** if anything is red by 13:00, revert afterhours main to
  the `pre-official-20dec` tag commit and re-run preflight+tests. No new
  features after freeze. A boring run beats an ambitious failure.
- **13:30 RPD reset** (midnight Pacific). Fresh ~500 RPD pool.
- **Smoke fix (one only, after 13:30):** supervised single fix to prove the
  frozen tag live, e.g. `node src/cli.js night --live --max-items 1
  --pace-ms 0 --run-id smoke-20dec` (no --omega: saves triage requests).
  Cost cap: ≤6 model requests, ≤150k input tokens; queue 22→21 still ≥18.
  If smoke fails needs-human, read reason, do NOT keep retrying — decide
  rollback-to-tag vs proceed before 18:30.
- **After smoke: NO Gemini spend until 19:00 official start.**
- **18:30 freeze/no-touch statement; 19:00 official:**
  `scripts/run-official.sh` (6.5h, pace 12min, diff-review OFF).
  It exports `NIGHT_RPD_ALREADY_USED=9` (smoke ≤6 + Omega triage ≤3).

## RPD counting (in code)
- Each Tirion attempt counts `usage.requests ?? maxModelRequests(6)` into
  `state.rpdRequestsEstimate` (checkpointed, in morning report).
- Guard parks remaining queue as needs-human (explained) when estimate+6
  would exceed 400 = 80% of ~500 RPD — before the provider ceiling.
- Worst case official: 9 + 22 issues×2 attempts×6 = 273 < 400 guard.

## Family defer = cooldown, not permanent
- 2 consecutive needs-human in a family → `family.deferred` with
  `cooldownSlots:3, resumeSlot, permanent:false`; other families run for
  3 slots, then the family retries. If only deferred items remain, the
  earliest resumes (`family.cooldown_expired`) — no deadlock, no permanent
  park. Covered by test "family defer is cooldown, not permanent".
