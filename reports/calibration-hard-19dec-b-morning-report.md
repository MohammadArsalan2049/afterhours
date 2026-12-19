# 🌙 Night Report — calibration-hard-19dec-b
**Fixed 1 · Skipped 0 · Needs human 0 · Still queued 0**
Mode: live · Gate: red → green · Runtime: 0.01h (from run log timestamps)
Model requests: 1 · Spend cap: $0

## Fixed tonight
| Issue | File | Fix | Status |
|---|---|---|---|
| AaKLux9HadCyEqbCssBI | src/auth.js | Fix this regular expression that is vulnerable to exponential backtracking, as it can lead to denial of service. | fixed |

## Skipped / needs human / queued (honest)
| Issue | File | Why | Status |
|---|---|---|---|
| — | — | — | — |

## Per-family outcomes and cost
| Family | Attempted | Fixed | Needs-human/skipped | Attempts sum | Input tokens sum |
|---|---|---|---|---|---|
| S5852 | 1 | 1 | 0 | 1 | 34660 |

## What broke / what we'd do differently
Sonar before/after: see docs/sonar-proof.md API re-pull with timestamps
See run log for per-issue attempts; failures are listed above, not hidden.
