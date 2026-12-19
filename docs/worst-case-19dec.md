# Worst-case zero-token simulations — 19 Dec 2026

Gemini RPD exhausted tonight, so worst cases are simulated with fake fixers (0 model spend). All scenarios must terminate, park needs-human with explanations, and keep the hash chain valid.

| Scenario | Fixed | Needs-human | Queued left | Chain | RPD est |
|---|---|---|---|---|---|
| all-fail | 0 | 12 | 0 | true | 144 |
| quota-exit75-nodiff | 0 | 2 | 0 | true | 24 |
| tests-always-fail | 0 | 1 | 0 | true | 12 |
| rpd-exhausted | 0 | 1 | 0 | true | 499 |
| only-deferred-family | 0 | 3 | 0 | true | 18 |
| crash-resume | — | — | 0 | true | 0 |

Crash-resume: resumed=true, statuses=skipped,skipped, modelRequests=0.

Conclusion: PASS — even if every fix fails / quota dies / tests fail / RPD exhausts, the run terminates honestly with explained needs-human queue; it cannot infinite-loop or silently claim fixes.
Raw: docs/worst-case-19dec.json · Reproduce: node scripts/worst-case-sim.mjs
