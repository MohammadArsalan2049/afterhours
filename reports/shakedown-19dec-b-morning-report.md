# 🌙 Night Report — shakedown-19dec-b
**Fixed 3 · Skipped 0 · Needs human 3 · Still queued 0**
Mode: live · Gate: green → green · Runtime: 1.29h (from run log timestamps)
Model requests: 9 · Spend cap: $0

## Fixed tonight
| Issue | File | Fix | Status |
|---|---|---|---|
| AaKLux-cadCyEqbCssBV | src/reports.js | Make sure that using this pseudorandom number generator is safe here. | fixed |
| AaKLux-fadCyEqbCssBk | src/users.js | Make sure that using this pseudorandom number generator is safe here. | fixed |
| AaKLux-cadCyEqbCssBT | src/reports.js | Make sure the "PATH" variable only contains fixed, unwriteable directories. | fixed |

## Skipped / needs human / queued (honest)
| Issue | File | Why | Status |
|---|---|---|---|
| AaKLux-cadCyEqbCssBW | src/reports.js | PR gate failed (ERROR) — restore & needs human | needs-human |
| AaKLux-cadCyEqbCssBU | src/reports.js | provider error (exit 75), retry later | needs-human |
| AaKLux-dadCyEqbCssBe | src/orders.js | provider error (exit 75), retry later | needs-human |

## Per-family outcomes and cost
| Family | Attempted | Fixed | Needs-human/skipped | Attempts sum | Input tokens sum |
|---|---|---|---|---|---|
| S2245 | 3 | 2 | 1 | 5 | 1130558 |
| S4036 | 3 | 1 | 2 | 5 | 1266954 |

## What broke / what we'd do differently
Sonar before/after: see docs/sonar-proof.md API re-pull with timestamps
See run log for per-issue attempts; failures are listed above, not hidden.
